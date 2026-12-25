import { sidePattern } from './grid.js';

// Search by spelling. Two cities with the same name have identical crossings.
export function hintSearch(sides, fixed, {names,places,matching}) {
  const masks=new Map();
  function candidates(words,side,tier) {
    const mask=sidePattern(sides,fixed,words,side);
    if(!masks.has(mask)){
      const seen=new Set();
      const ids=matching(mask).filter(id=>{
        if(seen.has(names[id])) return false;
        seen.add(names[id]);
        return true;
      });
      masks.set(mask,ids);
    }
    return masks.get(mask).filter(id=>places[id][6]<=tier && !words.includes(names[id]));
  }

  function possible(words,tier) {
    let choices, next;
    for(let i=0;i<4;i++){
      if(words[i]!==null) continue;
      const options=candidates(words,i,tier);
      if(!options.length) return false;
      if(!choices || options.length<choices.length){
        choices=options;
        next=i;
      }
    }
    if(!choices) return true;
    return choices.some(id=>{
      const attempt=[...words];
      attempt[next]=names[id];
      return possible(attempt,tier);
    });
  }

  function suggestions(route,side) {
    const words=route.map(id=>id===null?null:names[id]);
    const previous=words[side];
    words[side]=null;
    const found=[];
    // Favor a familiar remaining trip over a familiar first stop with obscure crossings.
    for(let tier=0;tier<=2;tier++){
      for(const id of candidates(words,side,tier)){
        if(names[id]===previous || found.includes(id)) continue;
        const attempt=[...words];
        attempt[side]=names[id];
        if(possible(attempt,tier)) found.push(id);
        if(found.length===5) return found;
      }
    }
    return found;
  }
  return {suggestions,canFinish:route=>possible(route.map(id=>id===null?null:names[id]),2)};
}
