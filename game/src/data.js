// LANTERN TIDE — original species, spots, baits and shop data.
// Every name, fish and flavour line below was invented for this game.

export const SPECIES = [
  { id:'emberfin',  name:'Emberfin Darter',   rarity:'Common',    kg:[0.2,1.1],  coins:6,   fight:0.55, hue:18,  body:'#e8763a', belly:'#ffd9a0', fin:'#b34a1e', spots:0, pattern:'stripe',
    note:'Darts like a coal spat from the cook-fire. Tastes of smoke and river pepper.' },
  { id:'silt',      name:'Siltwhisker',       rarity:'Common',    kg:[0.4,2.0],  coins:8,   fight:0.65, hue:40,  body:'#9a7b4f', belly:'#e8d9b0', fin:'#6e5636', spots:0, pattern:'whisker',
    note:'Reads the riverbed with its whiskers and never once looks up.' },
  { id:'mooneye',   name:'Mooneye Minnow',    rarity:'Common',    kg:[0.1,0.6],  coins:5,   fight:0.45, hue:210, body:'#7fb2d9', belly:'#eaf6ff', fin:'#4a7ba6', spots:0, pattern:'eye',
    note:'One huge silver eye, always open, always watching the moon back.' },
  { id:'reed',      name:'Reedrunner',        rarity:'Common',    kg:[0.5,2.6],  coins:11,  fight:0.8,  hue:130, body:'#4f9e63', belly:'#d9f0c2', fin:'#2e6b3e', spots:6, pattern:'spots',
    note:'Threads the reed beds at sprint speed. The reeds applaud, quietly.' },
  { id:'copper',    name:'Copper Koi',        rarity:'Uncommon',  kg:[0.8,3.4],  coins:18,  fight:0.9,  hue:28,  body:'#c96f2e', belly:'#ffe3b8', fin:'#8f4a16', spots:4, pattern:'patch',
    note:'Scales like beaten coins. Old ferrymen swear it brings exact change.' },
  { id:'velvet',    name:'Velvet Eel',        rarity:'Uncommon',  kg:[0.6,2.8],  coins:20,  fight:1.05, hue:270, body:'#5b4a8a', belly:'#c9b8e8', fin:'#3a2d5e', spots:0, pattern:'eel',
    note:'Slips through knots, nets and most apologies. Handle with both hands.' },
  { id:'lantern',   name:'Lanternfish',       rarity:'Uncommon',  kg:[0.3,1.4],  coins:22,  fight:0.75, hue:48,  body:'#3a5a7a', belly:'#ffe9a3', fin:'#24405c', spots:0, pattern:'glow',
    note:'Carries its own small lamp. Other fish follow it home after dark.' },
  { id:'tiger',     name:'Tiger Barb-King',   rarity:'Rare',      kg:[1.2,5.2],  coins:38,  fight:1.25, hue:36,  body:'#e8a33a', belly:'#fff0d0', fin:'#1e1e24', spots:0, pattern:'bars',
    note:'Wears its stripes like a crown it stole. Fights like it means to keep it.' },
  { id:'ghost',     name:'Ghost Arowana',     rarity:'Rare',      kg:[1.5,6.0],  coins:52,  fight:1.35, hue:190, body:'#bfe3e0', belly:'#ffffff', fin:'#7ab5b0', spots:0, pattern:'scales',
    note:'Pale as river mist. For a second after the catch, you can see through it.' },
  { id:'ironjaw',   name:'Ironjaw Pike',      rarity:'Rare',      kg:[2.0,8.5],  coins:64,  fight:1.5,  hue:160, body:'#3f7a6b', belly:'#d8ecd9', fin:'#26503f', spots:10, pattern:'spots',
    note:'Its jaw rings faintly when it bites. Anglers count the rings for luck.' },
  { id:'sunset',    name:'Sunset Gourami',    rarity:'Epic',      kg:[1.0,4.2],  coins:95,  fight:1.2,  hue:330, body:'#d94f7a', belly:'#ffd0a3', fin:'#8a2a52', spots:0, pattern:'gradient',
    note:'Painted in the exact colours of the last minute of daylight.' },
  { id:'bell',      name:'Bellkeeper Carp',   rarity:'Epic',      kg:[3.0,11.0], coins:130, fight:1.7,  hue:45,  body:'#b8912e', belly:'#f7e7b8', fin:'#7a5c14', spots:0, pattern:'scales',
    note:'Legend says it tolls, once, from under the sunken chapel. Nobody agrees why.' },
  { id:'riverking', name:'Old Riverking',     rarity:'Legendary', kg:[6.0,18.0], coins:260, fight:2.1,  hue:200, body:'#2e4a6b', belly:'#a8c8e0', fin:'#16283e', spots:14, pattern:'crown',
    note:'Older than the jetty, older than the village. It allows itself to be caught.' },
  { id:'starfall',  name:'Starfall Sturgeon', rarity:'Legendary', kg:[4.0,14.0], coins:320, fight:1.9,  hue:250, body:'#2a2a5e', belly:'#c8c8f0', fin:'#17173a', spots:22, pattern:'stars',
    note:'Its back is a map of a sky that has not happened yet.' },
];

export const RARITY_COLOR = {
  Common:'#c8d6c0', Uncommon:'#7fd98f', Rare:'#5ec8e6', Epic:'#e67fd9', Legendary:'#ffc93a',
};

export const SPOTS = [
  { id:'jetty', name:'Moonlit Jetty', key:'1', depth:'Shallow · 2 m',
    desc:'Lantern light, easy casts, honest fish. A fine place to learn the water.',
    sky:['#1b2a4a','#3a4a7a','#e88a5a'], water:['#1e4a6b','#0d2a44'], hill:'#14263e',
    table:[['emberfin',30],['silt',26],['mooneye',24],['reed',14],['copper',6]] },
  { id:'reeds', name:'Reed Hollow', key:'2', depth:'Weedy · 4 m',
    desc:'Fireflies in the reeds. Stranger shapes move under the green.',
    sky:['#12283a','#2a5a5e','#f0a35e'], water:['#17504e','#0a2e30'], hill:'#0e2e2a',
    table:[['reed',24],['silt',16],['velvet',16],['lantern',16],['copper',14],['tiger',9],['sunset',5]] },
  { id:'chapel', name:'Sunken Chapel', key:'3', depth:'Deep · 9 m',
    desc:'A drowned bell tower. The deep water keeps its oldest promises here.',
    sky:['#0d1430','#2a2a5e','#c95a7a'], water:['#14304e','#081a30'], hill:'#0c1830',
    table:[['lantern',16],['ghost',18],['ironjaw',18],['tiger',14],['bell',14],['sunset',10],['riverking',6],['starfall',4]] },
];

export const BAITS = [
  { id:'worm',    name:'River Worm',    cost:0,  lure:1.0,  rare:1.0, desc:'Free. The river provides.' },
  { id:'firefly', name:'Firefly Paste', cost:4,  lure:1.35, rare:1.15, desc:'Bites come faster, and glow a little.' },
  { id:'gold',    name:'Golden Grub',   cost:12, lure:1.15, rare:1.8,  desc:'Rare fish cannot resist the shine.' },
];

export const UPGRADES = [
  { id:'rod',     name:'Bamboo Rod',      icon:'🎣', max:5, base:40,  desc:'+12% reel power per level. Bends, never breaks.' },
  { id:'line',    name:'Silk Line',       icon:'🧵', max:5, base:35,  desc:'+15% line strength per level. Forgives hot tension.' },
  { id:'lantern', name:'Bright Lantern',  icon:'🏮', max:3, base:60,  desc:'Wider strike window, +8% rare chance per level.' },
  { id:'basket',  name:'Woven Basket',    icon:'🧺', max:4, base:45,  desc:'+10% sale price per level. Keeps the day fresh.' },
  { id:'charm',   name:'River Charm',     icon:'🪬', max:3, base:90,  desc:'+1 streak coin bonus, calmer fish per level.' },
];

export const WEATHERS = [
  { id:'clear', name:'Clear night',   icon:'🌙', bite:1.0,  rare:1.0 },
  { id:'mist',  name:'River mist',    icon:'🌫', bite:0.85, rare:1.35 },
  { id:'rain',  name:'Warm rain',     icon:'🌧', bite:1.3,  rare:1.1 },
  { id:'gold',  name:'Golden hour',   icon:'🌇', bite:1.15, rare:1.5 },
];

export const DAY_GOALS = [
  { coins:60,  label:'Earn 60 coins in a day' },
  { coins:150, label:'Earn 150 coins in a day' },
  { coins:300, label:'Earn 300 coins in a day' },
];
