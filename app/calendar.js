import edition from './edition-v1.json' with { type: 'json' };

const dayLength = 86400000;
export const utcDay = (now=Date.now()) => Math.floor(now/dayLength);
export const firstDay = utcDay(Date.UTC(2026,11,21));
export const dateLabel = n => new Date(n*dayLength).toLocaleDateString('en-US',{
  month:'long',day:'numeric',year:'numeric',timeZone:'UTC'
});

// Keep edition 1 frozen. A new edition should have its own UTC effective date.
export function daily(n) {
  const index = ((n-firstDay)%edition.length+edition.length)%edition.length;
  const board = edition[index];
  const date = new Date(n*dayLength).toISOString().slice(0,10);
  return {...board, day:n, id:date+'-'+board.id};
}

export function history(today) {
  return Array.from({length:Math.max(2,today-firstDay+1)},(_,i)=>daily(today-i));
}

export function stats(days,read) {
  const results = days.map(p=>read(p)?.first);
  let streak=0;
  for (let i=results[0]?0:1;results[i] && results[i].day===days[i].day;i++) streak++;
  return {streak,completed:results.filter(Boolean).length};
}
