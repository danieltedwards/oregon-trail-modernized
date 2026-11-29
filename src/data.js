// Static game content: professions, landmarks, the route, diseases, goods and game animals.

export const PROFS = [
  { id: 'merchant', name: 'Merchant', from: 'Philadelphia', cash: 1500, mult: 1, perk: 'The deepest purse. No special trail skills.' },
  { id: 'doctor', name: 'Doctor', from: 'Boston', cash: 1100, mult: 1.5, perk: 'Sick travelers lose health about half as fast.' },
  { id: 'smith', name: 'Blacksmith', from: 'Ohio', cash: 850, mult: 2, perk: 'Can usually mend a broken wheel, axle or tongue without a spare.' },
  { id: 'farmer', name: 'Farmer', from: 'Illinois', cash: 550, mult: 3, perk: 'Knows livestock. Oxen stay stronger on poor grass.' },
];

export const FIRST = ['Abigail', 'Amos', 'Clara', 'Eli', 'Hannah', 'Jonah', 'Lydia', 'Silas', 'Martha', 'Caleb', 'Ruth', 'Thaddeus', 'Eliza', 'Asa', 'Mercy', 'Josiah', 'Nell', 'Gideon', 'Polly', 'Ezra', 'Temperance', 'Levi', 'Orpha', 'Micah'];
export const SURN = ['Whitcomb', 'Harlan', 'Pruitt', 'Ashby', 'Calloway', 'Merritt', 'Booker', 'Lindqvist', 'Tolliver', 'Haskins', 'Overby', 'Fenwick'];

export const DEPART = [
  { m: 2, label: 'March', note: 'Grass is thin and the rivers are cold. Oxen will struggle early.' },
  { m: 3, label: 'April', note: 'Early. Muddy roads, but plenty of time to beat the snow.' },
  { m: 4, label: 'May', note: 'The classic choice. Good grass, high rivers.' },
  { m: 5, label: 'June', note: 'Late. You will be racing the mountain snows.' },
  { m: 6, label: 'July', note: 'Very late. Few trains leave this late, and for good reason.' },
];

/** Pounds of food per person per day, indexed by ration level (1 bare bones, 2 meager, 3 filling). */
export const RATION_LBS = [0, 1, 1.5, 2];

export const LM = {
  independence: { name: 'Independence, Missouri', kind: 'town', store: 1,
    desc: 'The jumping-off town on the Missouri River. Outfitters, wheelwrights and land agents crowd the square, and every spring the prairie west of town fills with wagons waiting for the grass to come up.',
    tips: ['Hollis Penrose, outfitter: "Folks bring the parlor piano and run short of flour. Oxen don\'t care about your furniture."', 'A trapper heading east: "Leave by May if you can. The Blue Mountains and the Cascades can close with snow by October."', 'A wheelwright: "One spare of each part. A wheel, an axle, a tongue. You\'ll thank me in the mountains."'] },
  kansas: { name: 'Kansas River Crossing', kind: 'river', river: { depth: [2.6, 5], width: [580, 700], ferry: 5 },
    desc: 'A wide, muddy river and the first real test of the trail. A ferry run by local families takes wagons across for a fee, when the line is not too long.',
    tips: ['A ferry hand: "Over three feet and it\'s over your wagon bed. Don\'t ford that."', 'A Kansa trader: "Rain upstream raises the river overnight. One day\'s wait can drop it again."'] },
  bigblue: { name: 'Big Blue River Crossing', kind: 'river', river: { depth: [1.8, 4.2], width: [180, 280] },
    desc: 'A smaller, quicker river with no ferry. Nearby Alcove Spring pours clean water over a rock ledge, and emigrants carve their names in the stone.',
    tips: ['An emigrant woman: "Fill every barrel at Alcove Spring. The Platte water ahead is gritty."', 'A teamster: "No ferry here. If the current\'s slow, caulk the wagon box and float it."'] },
  kearny: { name: 'Fort Kearny', kind: 'fort', store: 1.25,
    desc: 'A new Army post on the Platte River, built this very year to watch over the trail. The Platte runs wide and shallow, braided with sandbars.',
    tips: ['A private: "The Platte\'s a mile wide and an inch deep. Boil what you drink."', 'The post surgeon: "Cholera follows the crowds. Camp upstream of other trains when you can."'] },
  ashhollow: { name: 'Ash Hollow', kind: 'spring',
    desc: 'A shady ravine of ash trees and cold springs, reached by dropping down the steep face of Windlass Hill. Wagons are let down the slope on ropes, wheels locked.',
    tips: ['A teamster: "Lock every wheel on Windlass Hill and hold the ropes tight. I watched a wagon run away down it yesterday."', 'A woman filling buckets: "Best water since the Missouri. Drink your fill."'] },
  courthouse: { name: 'Courthouse Rock', kind: 'rock', shape: 'courthouse',
    desc: 'Two great clay and sandstone buttes, Courthouse Rock and Jail Rock, rising from the North Platte valley. From the top you can see Chimney Rock to the west.',
    tips: ['A boy: "It looks close, but it took Pa three hours to walk out to it!"', 'A scout: "Climb it and you can see the trail for a day ahead."'] },
  chimney: { name: 'Chimney Rock', kind: 'rock', shape: 'chimney',
    desc: 'A clay and sandstone spire rising about 300 feet above the North Platte valley. Travelers see it for days before they reach it, and many sketch it in their diaries.',
    tips: ['A diarist: "Three days I watched it grow. Distances out here lie to you."', 'A scout: "Scotts Bluff is just past here. The road climbs through Mitchell Pass."'] },
  scotts: { name: 'Scotts Bluff', kind: 'rock', shape: 'bluff',
    desc: 'A massive bluff over the North Platte. The trail climbs through Robidoux Pass, where a French trader keeps a blacksmith shop and a store of sorts.',
    tips: ['Joseph Robidoux\'s smith: "Bring me your broken iron. Five dollars and I\'ll have you rolling."', 'A traveler: "The bluffs are named for a fur trader left behind to die here, years back."'] },
  laramie: { name: 'Fort Laramie', kind: 'fort', store: 1.5,
    desc: 'An adobe-walled fur-trading post where the Laramie River meets the North Platte. Lakota and Cheyenne families camp nearby to trade. The plains end here and the hills begin.',
    tips: ['A trader: "Lighten your load before the mountains. You\'ll see stoves and trunks dumped along the road from here on."', 'A clerk: "Buy what you need here. Prices only climb from Laramie west."'] },
  indrock: { name: 'Independence Rock', kind: 'rock', shape: 'dome',
    desc: 'A great granite dome beside the Sweetwater River, covered in names painted and carved by emigrants. Trains hope to reach it by the Fourth of July to stay on schedule.',
    tips: ['A trail captain: "Here by the Fourth? Then you\'re on time. Carve your name and keep moving."', 'A traveler: "The Sweetwater is good water, but the nights up high get cold. Keep warm clothes handy."'] },
  iceslough: { name: 'Ice Slough', kind: 'spring',
    desc: 'A marshy hollow where a layer of ice lies under the sod even in July. Dig down a foot or two and you can chip out ice for your water barrels.',
    tips: ['A child: "Ice! In summer! Papa says it\'s a miracle."', 'A guide: "Dig through the turf. The ice keeps under the peat all year."'] },
  southpass: { name: 'South Pass', kind: 'pass', branch: true,
    desc: 'A broad, gentle saddle over the Continental Divide, about 7,400 feet up. It hardly looks like a mountain pass, but from here the streams run toward the Pacific.',
    tips: ['A guide: "The Sublette Cutoff saves near a week, but it\'s fifty miles without water. Fill everything you own."', 'A blacksmith\'s helper: "Fort Bridger has a forge and a store, if your wagon needs mending."'] },
  green: { name: 'Green River Crossing', kind: 'river', river: { depth: [5, 11], width: [340, 450], ferry: 10 },
    desc: 'Deep, fast and cold. Mountain men run ferries here and charge what the water will bear.',
    tips: ['A ferryman: "I\'ve pulled wagons out of here that tried to swim it. Pay the toll."', 'A trapper: "The river drops in late summer. In June it\'s a killer."'] },
  bridger: { name: 'Fort Bridger', kind: 'fort', store: 1.6,
    desc: 'A trading post and blacksmith shop built by mountain man Jim Bridger on Black\'s Fork. Wagons stop to mend iron and rest their teams.',
    tips: ['A smith: "I can mend anything with iron in it. Everything else costs double out here."', 'A traveler: "The road from here bends north to the Bear River. Good grass along it."'] },
  soda: { name: 'Soda Springs', kind: 'spring',
    desc: 'Naturally carbonated springs bubble from the ground in the Bear River valley. One, called Steamboat Spring, hisses and puffs like an engine.',
    tips: ['A child in another wagon: "Mama mixes the water with sugar and it tastes like lemonade!"', 'A guide: "Fort Hall is a few days on. The California road splits off past there."'] },
  hall: { name: 'Fort Hall', kind: 'fort', store: 1.75,
    desc: 'A Hudson\'s Bay Company post on the Snake River. Some trains turn south for California here. The Oregon road follows the Snake west across dry lava country.',
    tips: ['The clerk: "The Snake country is dry and the grass is poor. Spare your oxen."', 'A guide: "Oregon is the right-hand road. California is the left. Don\'t mix them up."'] },
  salmonfalls: { name: 'Salmon Falls', kind: 'falls',
    desc: 'The Snake River tumbles over ledges here, and Shoshone families spear salmon from the rocks. They trade dried fish to travelers.',
    tips: ['A Shoshone fisherman: "Salmon for cloth or a shirt. Good fish, dried in the sun."', 'A traveler: "Buy all the salmon you can carry. The country ahead is hungry country."'] },
  snake: { name: 'Snake River Crossing', kind: 'river', river: { depth: [4, 8], width: [880, 1100], guide: true },
    desc: 'Three islands split the river into channels here, but the current between them is strong. Shoshone guides lead wagons across for trade goods.',
    tips: ['A Shoshone guide: "The middle channel is deeper than it looks. For three sets of clothing I will lead your wagon across."', 'A teamster: "Some trains skip this crossing and stay on the south bank. Longer and drier, but no swimming."'] },
  boise: { name: 'Fort Boise', kind: 'fort', store: 2,
    desc: 'A small Hudson\'s Bay Company post near the mouth of the Boise River. Supplies are scarce and dear this far west.',
    tips: ['The trader: "The Blue Mountains are next. Steep up and steeper down. Check your ropes."', 'A traveler: "The Grande Ronde valley is beautiful. Rest your team there before the climb."'] },
  granderonde: { name: 'Grande Ronde Valley', kind: 'meadow',
    desc: 'A round, green valley ringed by mountains, with deep grass and clear streams. Trains rest their teams here before the climb over the Blue Mountains.',
    tips: ['A Cayuse horseman: "Let your animals eat. The mountains ahead have little grass."', 'A traveler: "Prettiest country since Missouri. Wish we could stay."'] },
  bluemts: { name: 'Blue Mountains', kind: 'mountain',
    desc: 'Steep, timbered ridges. Men cut trees to clear the road, and wagons are lowered down the worst slopes with ropes wrapped around stumps.',
    tips: ['A road crew foreman: "Snow comes early up here. Don\'t linger."', 'A traveler: "From the top you can see Mount Hood on a clear day. That\'s nearly Oregon."'] },
  deschutes: { name: 'Deschutes River Crossing', kind: 'river', river: { depth: [3, 6], width: [180, 300], ferry: 3 },
    desc: 'A swift, cold river running north into the Columbia between rock walls. Local men ferry wagons across in canoes lashed together.',
    tips: ['A canoe man: "Three dollars and we take your wagon across. The current is too strong for oxen."', 'A traveler: "One more river, then The Dalles."'] },
  dalles: { name: 'The Dalles', kind: 'town', store: 2.2, finalChoice: true,
    desc: 'The wagon road ends at the Columbia River. From here you can raft through the gorge, or take the Barlow Road around the south shoulder of Mount Hood.',
    tips: ['A boatman: "The gorge is fast and full of rocks. Keep your raft off the banks."', 'A settler: "Barlow charges five dollars a wagon for his road. It\'s steep, but it\'s dry land."'] },
  valley: { name: 'Willamette Valley', kind: 'end', desc: 'Oregon City and the green Willamette Valley. The end of the trail.', tips: [] },
};

export const REGION_OF = {
  independence: 'plains', kansas: 'plains', bigblue: 'plains', kearny: 'plains', ashhollow: 'plains', courthouse: 'plains', chimney: 'plains', scotts: 'plains',
  laramie: 'highplains', indrock: 'highplains', iceslough: 'highplains', southpass: 'highplains', salmonfalls: 'desert', granderonde: 'forest', deschutes: 'forest',
  green: 'rockies', bridger: 'rockies', soda: 'rockies', hall: 'rockies',
  snake: 'desert', boise: 'desert', bluemts: 'forest', dalles: 'forest', valley: 'cascades',
};

// [landmark id, miles from the previous landmark, dry stretch?]
const ROUTE_PRE = [['independence', 0], ['kansas', 102], ['bigblue', 83], ['kearny', 119], ['ashhollow', 160], ['courthouse', 70], ['chimney', 20], ['scotts', 22], ['laramie', 64], ['indrock', 190], ['iceslough', 62], ['southpass', 40]];
const BRANCH_A = [['green', 125, true], ['soda', 130]]; // Sublette Cutoff
const BRANCH_B = [['green', 90], ['bridger', 55], ['soda', 195]]; // by Fort Bridger
const ROUTE_POST = [['hall', 57], ['salmonfalls', 140], ['snake', 42], ['boise', 113], ['granderonde', 120], ['bluemts', 40], ['deschutes', 110], ['dalles', 15], ['valley', 100]];

/** The full route with cumulative miles. Branch 'A' is the Sublette Cutoff, 'B' the Fort Bridger road. */
export function buildRoute(branch) {
  let m = 0;
  return [...ROUTE_PRE, ...(branch === 'A' ? BRANCH_A : BRANCH_B), ...ROUTE_POST].map(([id, d, dry]) => {
    m += d;
    return { id, mile: m, dry: !!dry };
  });
}

export const DISEASES = [
  { name: 'dysentery', sev: 7, days: [4, 9], w: 4 }, { name: 'cholera', sev: 20, days: [2, 5], w: 2 },
  { name: 'typhoid fever', sev: 8, days: [6, 12], w: 2 }, { name: 'measles', sev: 6, days: [5, 9], w: 1.5 },
  { name: 'mountain fever', sev: 7, days: [4, 9], w: 1.5 }, { name: 'exhaustion', sev: 4, days: [2, 5], w: 2.5 },
];
export const INJURIES = [
  { name: 'a snakebite', sev: 6, days: [3, 6] }, { name: 'a broken arm', sev: 2, days: [10, 18] },
  { name: 'a broken leg', sev: 3, days: [14, 24] }, { name: 'a bad burn', sev: 3, days: [5, 10] },
];
export const TRADERS = ['A Missouri family', 'A trapper with a mule string', 'A returning emigrant', 'A Shoshone family', 'A German family', 'A Mormon freighter', 'A Cayuse horse trader', 'An Army teamster', 'A widow traveling with her brother'];

export const GOODS = [
  { id: 'oxen', label: 'Oxen', sub: 'per yoke of 2', price: 40, step: 1 },
  { id: 'food', label: 'Food', sub: 'flour, bacon, coffee, beans, per lb', price: 0.2, step: 50 },
  { id: 'clothing', label: 'Clothing', sub: 'per set', price: 10, step: 1 },
  { id: 'ammo', label: 'Ammunition', sub: 'per box of 20 rounds', price: 2, step: 1 },
  { id: 'medicine', label: 'Medicine', sub: 'per bottle: laudanum, quinine, salts', price: 3, step: 1 },
  { id: 'wheel', label: 'Wagon wheel', sub: 'spare part', price: 10, step: 1, cap: 3 },
  { id: 'axle', label: 'Wagon axle', sub: 'spare part', price: 10, step: 1, cap: 3 },
  { id: 'tongue', label: 'Wagon tongue', sub: 'spare part', price: 10, step: 1, cap: 3 },
];

export const ANIMALS = {
  bison: { name: 'bison', lbs: 420, speed: 46, w: 64, h: 34, col: '#4a3424', hump: true },
  pronghorn: { name: 'pronghorn', lbs: 55, speed: 200, w: 34, h: 15, col: '#c08a4e', belly: '#efe3cc' },
  rabbit: { name: 'jackrabbit', lbs: 3, speed: 175, w: 14, h: 9, col: '#9b8a76', ears: true },
  deer: { name: 'deer', lbs: 90, speed: 150, w: 36, h: 17, col: '#9a6a3e', belly: '#e8dcc4' },
  elk: { name: 'elk', lbs: 320, speed: 96, w: 50, h: 25, col: '#7a5232', antlers: true },
  grouse: { name: 'sage grouse', lbs: 3, speed: 110, w: 13, h: 9, col: '#7d7466', bird: true },
  squirrel: { name: 'squirrel', lbs: 1, speed: 150, w: 9, h: 6, col: '#7c5a3a', ears: true },
};
export const HUNT_BY = {
  plains: [['bison', 3], ['pronghorn', 2], ['rabbit', 3], ['deer', 1]],
  highplains: [['pronghorn', 3], ['bison', 2], ['rabbit', 3], ['grouse', 1]],
  rockies: [['elk', 2], ['deer', 3], ['rabbit', 2], ['grouse', 2]],
  desert: [['rabbit', 4], ['grouse', 3], ['pronghorn', 2]],
  forest: [['deer', 3], ['elk', 2], ['squirrel', 3]],
  cascades: [['deer', 3], ['elk', 2], ['squirrel', 3]],
  valley: [['deer', 3], ['squirrel', 3]],
};
