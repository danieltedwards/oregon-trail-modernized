import { defineConfig } from 'vite';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { join, relative } from 'node:path';

/** Emit sw.js with a precache list of every built file, versioned by their content hash. */
function serviceWorker() {
  return {
    name: 'westbound-service-worker',
    apply: 'build',
    generateBundle(_, bundle) {
      const files = new Set(['./', './index.html']);
      for (const name of Object.keys(bundle)) if (!/\.(map|woff)$/.test(name)) files.add('./' + name);
      const walk = (dir) => readdirSync(dir).forEach((f) => {
        const p = join(dir, f);
        if (statSync(p).isDirectory()) walk(p);
        else files.add('./' + relative('public', p).split('\\').join('/'));
      });
      walk('public');
      const list = [...files].sort();
      const template = readFileSync('sw-template.js', 'utf8');
      const hash = createHash('sha256').update(template);
      for (const name of Object.keys(bundle).sort()) {
        const item = bundle[name];
        hash.update(name).update(item.type === 'chunk' ? item.code : item.source);
      }
      const source = template
        .replace('__VERSION__', hash.digest('hex').slice(0, 12))
        .replace('__PRECACHE__', JSON.stringify(list, null, 2));
      this.emitFile({ type: 'asset', fileName: 'sw.js', source });
    },
  };
}

// Relative base so the same build works at a domain root or under a GitHub Pages project path.
export default defineConfig({
  base: './',
  build: { target: 'es2020' },
  plugins: [serviceWorker()],
  test: { environment: 'node' },
});
