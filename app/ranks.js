export const ranks = [
  { name:'Traveler', minimum:0 },
  { name:'Explorer', minimum:20 },
  { name:'Pathfinder', minimum:40 },
  { name:'Navigator', minimum:60 },
  { name:'Voyager', minimum:80 },
  { name:'Globetrotter', minimum:100 }
];

export function standing(score, target) {
  // Tied routes can sum in a different order. Ignore sub-millimeter noise.
  const percent = score >= target - 1e-9 ? 100 : Math.floor(100 * score / target);
  const rank = ranks.findLast(r => percent >= r.minimum);
  return { percent, rank };
}
