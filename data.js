// Barista City — game data: cups, shots, milks, drinks, equipment, quests.
'use strict';

const CUPS = {
  demi:  { name: 'Demitasse', size: '3 oz', ml: 90,  w: 0.62, h: 0.50 },
  glass: { name: 'Gibraltar glass', size: '4.5 oz', ml: 135, w: 0.62, h: 0.70, glass: true },
  cap:   { name: 'Cappuccino cup', size: '6 oz', ml: 180, w: 0.86, h: 0.62 },
  tulip: { name: 'Tulip cup', size: '8 oz', ml: 240, w: 0.86, h: 0.78 },
  latte: { name: 'Latte mug', size: '12 oz', ml: 350, w: 0.88, h: 1.0 },
  iced:  { name: 'Iced glass', size: '16 oz', ml: 470, w: 0.78, h: 1.15, glass: true }
};
const CUP_ORDER = ['demi', 'glass', 'cap', 'tulip', 'latte', 'iced'];

// Shot targets: yield in grams, time in seconds (including pre-infusion).
const SHOTS = {
  double:    { name: 'Double espresso', yield: [34, 38], time: [25, 31], tip: '18 g in, 36 g out (1:2), 25–30 s' },
  ristretto: { name: 'Ristretto',       yield: [18, 22], time: [15, 22], tip: '18 g in, ~20 g out (1:1), stop early' },
  lungo:     { name: 'Lungo',           yield: [54, 60], time: [30, 40], tip: '18 g in, ~57 g out (1:3), grind a touch coarser' }
};
const DOSE = { target: 18, perfect: 0.5, ok: 1.5 };

const MILKS = {
  whole:  { name: 'Whole milk',   color: '#fbf7ef', foamy: 1.0 },
  skim:   { name: 'Skim milk',    color: '#f4f6f7', foamy: 1.15 },
  oat:    { name: 'Oat milk',     color: '#f3e6cf', foamy: 0.9 },
  almond: { name: 'Almond milk',  color: '#f1e4d4', foamy: 0.75 },
  soy:    { name: 'Soy milk',     color: '#f6edd6', foamy: 0.95 },
  half:   { name: 'Half & half',  color: '#fff8e6', foamy: 0.8 }
};
const PLANT_MILKS = ['oat', 'almond', 'soy'];

// Foam = volume growth while steaming (percent).
const FOAMS = {
  none:   { name: 'No foam',        range: [0, 8] },
  thin:   { name: 'Thin microfoam', range: [8, 16] },
  med:    { name: 'Silky foam',     range: [18, 28] },
  thick:  { name: 'Thick foam',     range: [33, 48] },
  dollop: { name: 'Foam dollop',    range: [40, 70] }
};

const SYRUPS = {
  vanilla:   { name: 'Vanilla',      color: '#e9d6a7', lvl: 1, kind: 'syrup' },
  caramel:   { name: 'Caramel',      color: '#c9822f', lvl: 1, kind: 'syrup' },
  hazelnut:  { name: 'Hazelnut',     color: '#9c6a3c', lvl: 2, kind: 'syrup' },
  lavender:  { name: 'Lavender',     color: '#a995cf', lvl: 5, kind: 'syrup' },
  brownsugar:{ name: 'Brown sugar',  color: '#7a4a24', lvl: 7, kind: 'syrup' },
  pumpkin:   { name: 'Pumpkin spice',color: '#d9772f', lvl: 9, kind: 'syrup' },
  choc:      { name: 'Chocolate sauce', color: '#4a2717', lvl: 1, kind: 'sauce' },
  white:     { name: 'White chocolate', color: '#efe3c8', lvl: 1, kind: 'sauce' },
  condensed: { name: 'Condensed milk',  color: '#f2e2b6', lvl: 1, kind: 'sauce' }
};
const PUMP_ML = 8;

const TOPPINGS = {
  cocoa:    { name: 'Cocoa powder',      color: '#5a3320', lvl: 1 },
  cinnamon: { name: 'Cinnamon',          color: '#a0522d', lvl: 1 },
  nutmeg:   { name: 'Nutmeg',            color: '#8a5a33', lvl: 4 },
  drizzle:  { name: 'Caramel drizzle',   color: '#c07a26', lvl: 1 },
  shavings: { name: 'Chocolate shavings',color: '#3b2014', lvl: 6 }
};

// Drinks. milk/water in ml. pumps = default sauce or syrup pumps that define the drink.
const DRINKS = [
  { id: 'espresso', name: 'Espresso', lvl: 1, cup: 'demi', shot: 'double', price: 3,
    info: 'The base of everything. A double shot pulled at about a 1:2 ratio.' },
  { id: 'americano', name: 'Americano', lvl: 1, cup: 'tulip', shot: 'double', water: 150, price: 3.5,
    info: 'Espresso first, then hot water on top. Lighter body, same flavour.' },
  { id: 'macchiato', name: 'Macchiato', lvl: 2, cup: 'demi', shot: 'double', milk: 20, foam: 'dollop', price: 3.5,
    info: 'Espresso "stained" with a spoonful of thick foam. Small and strong.' },
  { id: 'conpanna', name: 'Espresso con panna', lvl: 2, cup: 'demi', shot: 'double', whip: true, price: 3.5,
    info: 'A double shot crowned with whipped cream.' },
  { id: 'cortado', name: 'Cortado', lvl: 3, cup: 'glass', shot: 'double', milk: 60, foam: 'thin', price: 4,
    info: 'Equal-ish parts espresso and steamed milk with very little foam.' },
  { id: 'longblack', name: 'Long black', lvl: 3, cup: 'cap', shot: 'double', water: 100, waterFirst: true, price: 3.5,
    info: 'Hot water first, then the shot on top so the crema stays.' },
  { id: 'cappuccino', name: 'Cappuccino', lvl: 3, cup: 'cap', shot: 'double', milk: 100, foam: 'thick', art: true, price: 4.5,
    info: 'A third espresso, a third milk, a third foam. Stretch long for a thick cap.' },
  { id: 'latte', name: 'Caffè latte', lvl: 4, cup: 'latte', shot: 'double', milk: 220, foam: 'med', art: true, price: 5,
    info: 'Lots of silky milk with about 1 cm of foam. The latte art canvas.' },
  { id: 'ristretto', name: 'Ristretto', lvl: 4, cup: 'demi', shot: 'ristretto', price: 3.5,
    info: 'A short, sweet shot. Same dose, half the yield.' },
  { id: 'flatwhite', name: 'Flat white', lvl: 5, cup: 'cap', shot: 'double', milk: 110, foam: 'thin', art: true, price: 4.5,
    info: 'Strong and velvety. Thin microfoam so the coffee shines.' },
  { id: 'lungo', name: 'Lungo', lvl: 5, cup: 'demi', shot: 'lungo', price: 3.5,
    info: 'A long pull, about 1:3. Grind slightly coarser so it does not over-extract.' },
  { id: 'mocha', name: 'Caffè mocha', lvl: 6, cup: 'latte', shot: 'double', milk: 190, foam: 'med', pumps: { choc: 3 }, toppings: ['cocoa'], price: 5.5,
    info: 'Chocolate sauce, espresso and steamed milk, dusted with cocoa.' },
  { id: 'piccolo', name: 'Piccolo latte', lvl: 6, cup: 'glass', shot: 'ristretto', milk: 70, foam: 'thin', art: true, price: 4,
    info: 'A ristretto topped with silky milk in a small glass.' },
  { id: 'icedlatte', name: 'Iced latte', lvl: 7, cup: 'iced', shot: 'double', milk: 200, cold: true, ice: true, price: 5,
    info: 'Ice, cold milk, then the shot on top. Never steam milk for iced drinks.' },
  { id: 'caramelmac', name: 'Caramel macchiato', lvl: 8, cup: 'latte', shot: 'double', milk: 210, foam: 'med', pumps: { vanilla: 3 }, toppings: ['drizzle'], shotLast: true, price: 5.5,
    info: 'Vanilla and steamed milk first, shots poured on top, caramel drizzle to finish.' },
  { id: 'breve', name: 'Breve latte', lvl: 9, cup: 'tulip', shot: 'double', milk: 160, foam: 'med', milkType: 'half', art: true, price: 5,
    info: 'A latte made with steamed half & half. Rich and creamy.' },
  { id: 'whitemocha', name: 'White mocha', lvl: 9, cup: 'latte', shot: 'double', milk: 190, foam: 'med', pumps: { white: 3 }, whip: true, price: 5.5,
    info: 'White chocolate sauce, espresso, steamed milk and whipped cream.' },
  { id: 'spanish', name: 'Spanish latte', lvl: 10, cup: 'tulip', shot: 'double', milk: 150, foam: 'med', pumps: { condensed: 2 }, art: true, price: 5,
    info: 'Sweetened with condensed milk. Popular across Southeast Asia.' },
  { id: 'affogato', name: 'Affogato', lvl: 11, cup: 'cap', shot: 'double', iceCream: true, price: 5,
    info: 'A scoop of vanilla ice cream "drowned" in a hot double shot.' },
  // The cold bar (Dev build 135): cold water and cold brew from the fridge, the bar spoon, the milk frother and the blender.
  { id: 'icedamericano', name: 'Iced americano', lvl: 7, cup: 'iced', shot: 'double', coldWater: 200, cold: true, ice: true, price: 4,
    info: 'Ice and cold water from the cold bar fridge, then the shot on top. Bold and refreshing.' },
  { id: 'coldbrew', name: 'Cold brew', lvl: 8, cup: 'iced', coldBrew: 240, cold: true, ice: true, price: 4.5,
    info: 'Coffee steeped in cold water for hours, poured over ice. Smooth, sweet and low in bitterness. No espresso.' },
  { id: 'icedmocha', name: 'Iced mocha', lvl: 8, cup: 'iced', shot: 'double', milk: 180, cold: true, ice: true, pumps: { choc: 3 }, stir: true, whip: true, price: 5.5,
    info: 'Chocolate sauce, cold milk and a shot over ice. Stir it with the bar spoon so the chocolate does not sink.' },
  { id: 'icedcap', name: 'Iced cappuccino', lvl: 9, cup: 'iced', shot: 'double', milk: 140, cold: true, ice: true, coldFoam: true, price: 5,
    info: 'Cold milk and a shot over ice, crowned with cold foam whipped in the milk frother.' },
  { id: 'icedspanish', name: 'Iced Spanish latte', lvl: 10, cup: 'iced', shot: 'double', milk: 180, cold: true, ice: true, pumps: { condensed: 2 }, stir: true, price: 5.5,
    info: 'Condensed milk, cold milk and a shot over ice, stirred smooth. A café favourite in the Philippines.' },
  { id: 'cfcoldbrew', name: 'Cold foam cold brew', lvl: 11, cup: 'iced', coldBrew: 200, cold: true, ice: true, pumps: { vanilla: 2 }, stir: true, coldFoam: true, foamMilk: 'skim', price: 5.5,
    info: 'Vanilla cold brew over ice, stirred, then a cap of cold foam. Skim milk froths stiffest when cold.' },
  { id: 'caramelfrappe', name: 'Caramel frappé', lvl: 12, cup: 'iced', shot: 'double', milk: 150, cold: true, ice: true, pumps: { caramel: 3 }, blend: true, whip: true, toppings: ['drizzle'], price: 6,
    info: 'Ice, caramel, cold milk and a shot, spun in the blender until smooth. Whipped cream and caramel drizzle on top.' },
  { id: 'mochafrappe', name: 'Mocha frappé', lvl: 13, cup: 'iced', shot: 'double', milk: 150, cold: true, ice: true, pumps: { choc: 3 }, blend: true, whip: true, toppings: ['shavings'], price: 6,
    info: 'Chocolate, cold milk, a shot and ice blended smooth, topped with whipped cream and chocolate shavings.' }
];
const DRINK = Object.fromEntries(DRINKS.map(d => [d.id, d]));

const LATTE_ART = {
  heart:   { name: 'Heart',   lvl: 1 },
  tulip:   { name: 'Tulip',   lvl: 5 },
  rosetta: { name: 'Rosetta', lvl: 8 },
  free:    { name: 'Free pour', lvl: 1 }
};

// Equipment. Each line has tiers; tier 0 is what you start with.
const GEAR = [
  { id: 'machine', group: 'Espresso', name: 'Espresso machine', tiers: [
    { name: 'Single-group machine', cost: 0, text: 'One group: one shot at a time. One steam wand.', textNew: 'One group and one steam wand. Steams milk in 7 s, pulls a shot in 9.5 s. Foam and temperature wander a little.' },
    { name: 'Two-group commercial machine', cost: 260, text: 'Two groups and two steam wands: two shots and two milks at once. +3% shot quality.', textNew: 'Two groups and two steam wands: two shots and two milks at once. Steams in 5.8 s, shots in 8.2 s. Steadier foam and temperature, +3% shot quality.' },
    { name: 'Spring lever machine', cost: 720, text: 'Two groups with lever pulls. Thick crema: +6% shot quality, faster shots.', textNew: 'Two groups with lever pulls. Steams in 4.8 s, shots in 7 s. Thick crema and even steadier milk and shots, +6% shot quality.' },
    { name: 'Multi-boiler pro machine', cost: 1500, text: 'Three groups, the fastest shots and steam, +9% shot quality.', textNew: 'Three groups. Steams in 4 s, shots in 6 s. The most consistent milk and shots, +9% shot quality. Smart screens on the drip tray show each shot\'s weight and time and whether a cup is there, empty or full.' }
  ]},
  { id: 'grinder', group: 'Espresso', name: 'Grinder', tiers: [
    { name: 'Conical burr grinder', cost: 0, text: 'Grinds and tamps in about 3 seconds. Dose can be a little off 18 g.' },
    { name: 'Large flat burr grinder', cost: 220, text: 'Faster (about 2 seconds) and closer to 18 g.' },
    { name: 'Grind-by-weight grinder', cost: 640, text: 'Exactly 18.0 g in under 2 seconds.' }
  ]},
  { id: 'portafilter', group: 'Espresso', name: 'Portafilter', tiers: [
    { name: 'Spouted portafilter', cost: 0, text: 'The classic double spout.' },
    { name: 'Bottomless portafilter', cost: 240, text: 'You see the shot flow out of the basket, so channeling shows early: +3% shot quality.' }
  ]},
  { id: 'scale', group: 'Espresso', name: 'Scale', tiers: [
    { name: 'Drip-tray scale', cost: 0, text: 'Shots land within about 2 g of target.' },
    { name: 'Barista scale with timer', cost: 100, text: 'Shots land within about 1 g of target.' },
    { name: 'Smart scale with auto-stop', cost: 420, text: 'Stops the pump right at the target yield.' }
  ]},
  // Prep tools (Dev build 126, his ask: WDT, spray and puck screen in basic, advanced and premium). Used in order at the bar:
  // mist the beans, grind, stir with the WDT, level with the distributor, tamp, lay the puck screen on, brew.
  { id: 'spray', group: 'Prep', name: 'Bean mist spray', tiers: [
    { name: 'No spray', cost: 0, text: 'Static makes grounds cling to the grinder: the dose comes out a little light and clumpy.' },
    { name: 'Mist spray bottle', cost: 40, text: 'Drag it onto the grinder before you grind. One mist cuts most of the static: fuller dose, fewer clumps.' },
    { name: 'Fine-mist glass atomizer', cost: 120, text: 'An even, fine mist. Almost no static, no clumps from the grinder and a cleaner bar.' },
    { name: 'Auto-mist grinder nozzle', cost: 360, text: 'Fitted on the grinder and mists the beans by itself on every grind. No static at all, and one less step.' }
  ]},
  { id: 'wdt', group: 'Prep', name: 'WDT tool', tiers: [
    { name: 'No WDT tool', cost: 0, text: 'Clumps stay in the coffee bed. Some shots channel.' },
    { name: 'WDT needle tool', cost: 90, text: 'Four needles stir out most clumps. Fewer channeled shots.' },
    { name: 'Fine-needle WDT with stand', cost: 220, text: 'Ten thin needles break every clump, faster, for a more even bed.' },
    { name: 'Spinning WDT', cost: 480, text: 'Needles spin in circles in half a second. A perfectly fluffy, even bed every time.' }
  ]},
  { id: 'dist', group: 'Prep', name: 'Distributor', tiers: [
    { name: 'Finger leveling', cost: 0, text: 'The top of the bed is leveled by hand.' },
    { name: 'Palm distributor', cost: 200, text: 'Spins the top of the bed perfectly flat after the WDT. Faster tamping.' }
  ]},
  { id: 'tamper', group: 'Prep', name: 'Tamper', tiers: [
    { name: 'Basic tamper', cost: 0, text: 'Tamps somewhere between 12 and 18 kg.' },
    { name: 'Calibrated click tamper', cost: 130, text: 'Always exactly 15 kg.' }
  ]},
  { id: 'screen', group: 'Prep', name: 'Puck screen', tiers: [
    { name: 'No puck screen', cost: 0, text: 'Water hits the puck straight from the group, so some spots get more than others.' },
    { name: 'Steel puck screen', cost: 80, text: 'Lay it on the tamped puck. Spreads the water: fewer channeled shots, steadier shot times, +1% shot quality.' },
    { name: 'Sintered puck screen', cost: 200, text: 'Spreads the water evenly across the whole puck: channeling is rare, shot times very steady, +2% shot quality.' },
    { name: 'Magnetic group screen', cost: 450, text: 'Clicks into the group head and stays there, so every shot gets it with no step. Almost no channeling, +3% shot quality.' }
  ]},
  { id: 'pitcher', group: 'Milk', name: 'Milk pitcher', tiers: [
    { name: 'Steel pitcher 350 ml', cost: 0, text: 'Wide spout. Simple latte art.' },
    { name: 'Latte art pitcher', cost: 160, text: 'Sharp spout for finer lines: better latte art.' },
    { name: 'Competition pitcher 600 ml', cost: 420, text: 'The best latte art, and a second pitcher so you can steam two milks at once.' }
  ]},
  { id: 'thermo', group: 'Milk', name: 'Thermometer', tiers: [
    { name: 'Hand on the pitcher', cost: 0, text: 'Milk temperature can be a few degrees off.' },
    { name: 'Clip-on thermometer', cost: 70, text: 'Milk temperature within 2 °C. Milk stays fresh a little longer.' },
    { name: 'Auto-stop steam wand', cost: 520, text: 'Perfect temperature every time. Steamed milk stays fresh twice as long.' }
  ]},
  { id: 'counter', group: 'Café', name: 'Counter space', tiers: [
    { name: '3 spots at the counter', cost: 0, text: 'Up to 3 guests and 3 cups on your counter.' },
    { name: '4 spots', cost: 150, text: 'One more guest and cup.' },
    { name: '5 spots', cost: 420, text: 'Busy café energy.' },
    { name: '6 spots', cost: 950, text: 'A full house.' }
  ]},
  { id: 'decor', group: 'Café', name: 'Cozy decor', tiers: [
    { name: 'Bare walls', cost: 0, text: '' },
    { name: 'Hanging plants', cost: 120, text: 'Guests wait 10% longer.' },
    { name: 'Plants + art wall', cost: 320, text: 'Guests wait 20% longer.' },
    { name: 'Plants, art and a velvet sofa', cost: 750, text: 'Guests wait 30% longer.' }
  ]},
  // Waiting area (Dev build 136, Gameplay update): seats for guests when the counter is full, and things to hand to waiting guests (src/lounge.js)
  { id: 'lounge', group: 'Café', name: 'Waiting area', tiers: [
    { name: 'No waiting area', cost: 0, text: 'When every counter spot is taken, new guests walk past.' },
    { name: 'Bench and magazine rack', cost: 200, text: '2 seats for guests when the counter is full. They move up when a spot opens. Drag a magazine onto any waiting guest: +30% patience.' },
    { name: 'Longer bench and a board game', cost: 450, text: '3 seats, plus a board game: drag it onto a waiting guest and they stop losing patience for 20 seconds.' },
    { name: 'Sofa bench, games and a selfie wall', cost: 900, text: '4 seats, plus a selfie wall: drag it onto a waiting guest for +15% patience and +1 fame from their post.' }
  ]},
  // Inside and outside tables (Dev build 138, Gameplay update): for-here guests seat themselves and leave table tips (src/tables.js)
  { id: 'tables', group: 'Café', name: 'Tables inside', tiers: [
    { name: 'No tables', cost: 0, text: 'Every guest takes the drink to go.' },
    { name: 'One café table', cost: 240, text: '2 seats. Some guests order for here: after you serve them, they carry the drink to a table themselves and leave a table tip when they go. Tap the empty cup (or drag it to the tub) so the next guest can sit.' },
    { name: 'Two café tables', cost: 520, text: '4 seats inside. Every guest sitting down makes the café look busy, so new guests come in a little faster.' },
    { name: 'Three tables by the window', cost: 1000, text: '6 seats inside. A full dining room brings guests in up to 40% faster.' }
  ]},
  { id: 'patio', group: 'Café', name: 'Patio outside', tiers: [
    { name: 'No patio', cost: 0, text: 'No seats outside.' },
    { name: 'One bistro table outside', cost: 300, text: '2 seats outside. People walking by see guests on the patio, so more walk in than for a table inside. Each shift has weather: sunny days fill the patio and bring iced orders, rain closes it.' },
    { name: 'Two tables with umbrellas', cost: 650, text: '4 seats outside, and the umbrellas keep the patio open in the rain.' },
    { name: 'Three tables under an awning', cost: 1200, text: '6 seats outside, open in any weather. Guests on the terrace tip 50% more.' }
  ]},
  // Trainee helpers (Dev build 140, Gameplay update): you hand them orders; they set up cups and make simple drinks, never milk or art (src/helpers.js)
  { id: 'helpers', group: 'Café', name: 'Trainee helpers', tiers: [
    { name: 'No helpers', cost: 0, text: 'You do every drink and every chore yourself.' },
    { name: 'One trainee', cost: 380, text: 'Toto joins your bar. Drag an order card onto Toto to hand it over: espresso, americano and long black come back made, other orders come back as the right cup with the syrup, ice and cold milk in. Toto never steams milk or pours art, and you always serve, so the stars and tips are yours. Free helpers clear table cups, knock out used pucks and pour out old milk. Helpers level up as you train them: Junior pulls shots and suggests orders, Senior makes the simple drinks by itself. Tap a busy helper to take the order back, and at most two helper cups wait on your counter at a time.' },
    { name: 'Two trainees', cost: 850, text: 'Ning joins Toto: two orders at once, and more chores done while you pour.' },
    { name: 'Three trainees', cost: 1500, text: 'Jojo makes three. A full team keeps the bar calm while you focus on great milk and latte art.' }
  ]},
  { id: 'tipjar', group: 'Café', name: 'Tip jar', tiers: [
    { name: 'No tip jar', cost: 0, text: '' },
    { name: 'Glass tip jar', cost: 60, text: '+20% tips.' }
  ]},
  { id: 'pastry', group: 'Café', name: 'Pastry case', tiers: [
    { name: 'No pastries', cost: 0, text: '' },
    { name: 'Pastry case', cost: 260, text: '+2 coins from every happy guest.' }
  ]},
  { id: 'sign', group: 'Café', name: 'Street sign', tiers: [
    { name: 'Chalk sandwich board', cost: 0, text: '' },
    { name: 'Neon window sign', cost: 520, text: '20% more guests walk in.' }
  ]}
];
const GEAR_BY = Object.fromEntries(GEAR.map(g => [g.id, g]));

const RANKS = [
  [1, 'Trainee'], [3, 'Junior barista'], [6, 'Barista'], [10, 'Senior barista'],
  [14, 'Head barista'], [18, 'Master barista'], [21, 'Coffee legend']
];
const GOAL_LEVEL = 18;

const GUEST_TYPES = {
  regular: { name: 'Regular',          patience: 1.0, tip: 1.0, strict: 0,    w: 5 },
  rush:    { name: 'Office rush',      patience: 0.7, tip: 1.4, strict: 0,    w: 3 },
  student: { name: 'Student',          patience: 1.35, tip: 0.6, strict: -0.04, w: 3 },
  snob:    { name: 'Coffee snob',      patience: 0.9, tip: 1.8, strict: 0.08, w: 1.5, lvl: 4 },
  critic:  { name: 'Food critic',      patience: 0.85, tip: 2.5, strict: 0.1, w: 0.5, lvl: 7 }
};

const NAMES = ['Mara','Jun','Ana','Theo','Lia','Rafa','Noor','Ben','Kai','Iris','Paolo','Mina','Diego','Ella','Sam',
  'Bea','Omar','Tess','Leo','Yuki','Grace','Nico','Ava','Ravi','Joy','Hugo','Pia','Ezra','Luz','Max','Ines','Toby'];

// Quest templates. make(level) returns a quest.
const QUESTS = [
  lv => { const d = pickUnlocked(lv); const n = 2 + (lv > 6 ? 1 : 0);
    return { kind: 'drink', drink: d.id, need: n, text: `Serve ${n} × ${d.name}`, coins: 30 + d.lvl * 6, xp: 25 }; },
  lv => ({ kind: 'shot', need: 3, text: 'Pull 3 perfect shots', coins: 40, xp: 30 }),
  lv => ({ kind: 'five', need: 3, text: 'Serve 3 five-star drinks', coins: 50, xp: 35 }),
  lv => lv >= 3 ? ({ kind: 'art', need: 2, text: 'Pour 2 latte arts scoring 75%+', coins: 55, xp: 40 }) : null,
  lv => lv >= 2 ? ({ kind: 'plant', need: 2, text: 'Serve 2 drinks with plant milk', coins: 35, xp: 25 }) : null,
  lv => ({ kind: 'clean', need: 1, text: 'Finish a shift with no walkouts', coins: 60, xp: 40 }),
  lv => ({ kind: 'rush', need: 3, text: 'Serve 3 guests during the rush', coins: 40, xp: 30 }),
  lv => lv >= 2 ? ({ kind: 'milk', need: 3, text: 'Steam 3 perfect milks', coins: 45, xp: 30 }) : null,
  lv => ({ kind: 'coins', need: 60 + lv * 10, text: `Earn ${60 + lv * 10} coins in one shift`, coins: 50, xp: 35 })
];

function unlockedDrinks(lv) { return DRINKS.filter(d => d.lvl <= lv); }
function pickUnlocked(lv) { const u = unlockedDrinks(lv); return u[Math.floor(Math.random() * u.length)]; }
function rankName(lv) { let r = RANKS[0][1]; for (const [l, n] of RANKS) if (lv >= l) r = n; return r; }
function xpNeed(lv) { return 90 + (lv - 1) * 55; }
