export const clean = text => text.normalize('NFD').toLowerCase().replace(/[^a-z]/g,'');

export function indexPlaces(records) {
  const places = Object.create(null), names = Object.create(null);
  const byName = new Map(), byLength = new Map(), byCorners = new Map();
  function add(index, key, id) {
    if (!index.has(key)) index.set(key, []);
    index.get(key).push(id);
  }
  for (const record of records) {
    const [display,,,,id,key] = record;
    if (places[id] || clean(display) !== key) throw new Error('Invalid place '+id);
    places[id] = record;
    names[id] = key;
    add(byName,key,id);
    add(byLength,key.length,id);
    add(byCorners,key.length+key[0]+key.at(-1),id);
  }
  function matching(mask) {
    const pool = mask[0] !== '.' && mask.at(-1) !== '.'
      ? byCorners.get(mask.length+mask[0]+mask.at(-1)) : byLength.get(mask.length);
    const test = new RegExp('^'+mask+'$');
    return (pool ?? []).filter(id=>test.test(names[id])).sort((a,b)=>places[a][6]-places[b][6]);
  }
  return {places,names,byName,matching};
}
