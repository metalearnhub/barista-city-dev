
// ---------------- Workflow: the steps of each drink, in barista order ----------------
const STEP = {
  cup:      { name: 'Place cup',      icon: 'cup',    res: null },
  ice:      { name: 'Scoop ice',      icon: 'ice',    res: null },
  icecream: { name: 'Ice cream',      icon: 'ice',    res: null },
  syrup:    { name: 'Add syrup',      icon: 'syrup',  res: null },
  water:    { name: 'Hot water',      icon: 'water',  res: 'spout' },
  grind:    { name: 'Grind',          icon: 'grind',  res: 'grinder' },
  tamp:     { name: 'Tamp',           icon: 'tamp',   res: null },
  brew:     { name: 'Pull shot',      icon: 'brew',   res: 'group' },
  steam:    { name: 'Steam milk',     icon: 'milk',   res: 'wand' },
  coldmilk: { name: 'Cold milk',      icon: 'milk',   res: null },
  coldwater:{ name: 'Cold water',     icon: 'water',  res: null },
  coldbrew: { name: 'Cold brew',      icon: 'pour',   res: null },
  stir:     { name: 'Stir',           icon: 'syrup',  res: null },
  blend:    { name: 'Blend',          icon: 'grind',  res: 'blender' },
  froth:    { name: 'Cold foam',      icon: 'milk',   res: 'frother' },
  pour:     { name: 'Pour milk',      icon: 'pour',   res: null },
  whip:     { name: 'Whipped cream',  icon: 'top',    res: null },
  top:      { name: 'Topping',        icon: 'top',    res: null }
};
function buildSteps(s) {
  const k = ['cup'];
  if (s.ice) k.push('ice');
  if (s.iceCream) k.push('icecream');
  if (Object.keys(s.pumps).length) k.push('syrup');
  if (s.water && s.waterFirst) k.push('water');
  if (s.coldWater) k.push('coldwater');
  if (s.coldBrew) k.push('coldbrew');
  if (s.cold && s.milk) k.push('coldmilk');
  if (s.shotLast && s.milk) k.push('steam', 'pour');
  if (s.shot) k.push('grind', 'tamp', 'brew');
  if (s.water && !s.waterFirst) k.push('water');
  if (s.milk && !s.cold && !s.shotLast) k.push('steam', 'pour');
  if (s.stir) k.push('stir');
  if (s.blend) k.push('blend');
  if (s.coldFoam) k.push('froth');
  if (s.whip) k.push('whip');
  if (s.toppings.length) k.push('top');
  return k;
}
function deps(g, key) {
  const st = g.steps, has = k => st.includes(k), s = g.spec;
  const pre = ['ice', 'icecream', 'syrup'].filter(has);
  switch (key) {
    case 'cup': case 'grind': case 'steam': return [];
    case 'tamp': return ['grind'];
    case 'ice': case 'icecream': case 'syrup': return ['cup'];
    case 'water': return s.waterFirst ? ['cup', ...pre] : ['brew'];
    case 'coldmilk': return ['cup', ...pre];
    case 'brew': return ['tamp', 'cup', ...pre, ...(s.waterFirst ? ['water'] : []), ...(has('coldmilk') ? ['coldmilk'] : []), ...(s.shotLast && has('pour') ? ['pour'] : [])];
    case 'pour': return ['steam', 'cup', ...pre, ...(s.shotLast ? [] : has('brew') ? ['brew'] : [])];
    case 'whip': case 'top': return st.filter(k => !['whip', 'top'].includes(k));
  }
  return [];
}
const isDone = (g, k) => g.state_[k] === 'done';
const ready = g => g.steps.every(k => isDone(g, k));
function stepDetail(g, key) {
  const s = g.spec, sh = s.shot ? SHOTS[s.shot] : null;
  switch (key) {
    case 'cup': return `${CUPS[s.cup].name} ${CUPS[s.cup].size}`;
    case 'ice': return 'Ice goes in first';
    case 'icecream': return 'One scoop of vanilla';
    case 'syrup': return Object.entries(s.pumps).map(([k, n]) => `${SYRUPS[k].name} ×${n}`).join(', ');
    case 'water': return `${s.water} ml${s.waterFirst ? ', before the shot' : ''}`;
    case 'grind': return tier('spray') && !autoMist() ? 'Mist the beans, 18 g into the portafilter' : '18 g into the portafilter';
    case 'tamp': return [tier('wdt') ? 'WDT' : '', tier('dist') ? 'level' : tier('wdt') ? '' : 'level by hand', 'press 15 kg', tier('screen') && !autoScreen() ? 'puck screen on' : ''].filter(Boolean).join(', ').replace(/^./, c => c.toUpperCase());
    case 'brew': return `${sh.name}: ${Math.round((sh.yield[0] + sh.yield[1]) / 2)} g in ~${Math.round((sh.time[0] + sh.time[1]) / 2)} s`;
    case 'steam': return `${s.milk} ml ${MILKS[s.milkType].name.toLowerCase()}, ${FOAMS[s.foam].name.toLowerCase()}, ${Math.round((s.temp[0] + s.temp[1]) / 2)} °C`;
    case 'coldmilk': return `${s.milk} ml ${MILKS[s.milkType].name.toLowerCase()}, no steaming`;
    case 'pour': return s.artOk ? (s.art ? `${LATTE_ART[s.art].name} latte art` : 'with latte art') : s.shotLast ? 'Shots go on top after' : 'Into the cup';
    case 'coldwater': return `${s.coldWater} ml from the cold bar fridge`;
    case 'coldbrew': return `${s.coldBrew} ml from the cold bar fridge`;
    case 'stir': return 'Bar spoon, after the shot and milk are in';
    case 'blend': return 'Pour into the blender and blend until smooth';
    case 'froth': return `Froth ${MILKS[s.foamMilk || s.milkType].name.toLowerCase()} in the milk frother, spoon it on top`;
    case 'whip': return 'On top';
    case 'top': return s.toppings.map(k => TOPPINGS[k].name).join(', ');
  }
  return '';
}

