const radius = 6371;
const radians = Math.PI / 180;

// Coordinates are [latitude, longitude] in degrees.
export function distance([lat, lon], [otherLat, otherLon]) {
  const h = Math.sin((lat - otherLat) * radians / 2) ** 2
    + Math.cos(lat * radians) * Math.cos(otherLat * radians)
    * Math.sin((lon - otherLon) * radians / 2) ** 2;
  return 2 * radius * Math.asin(Math.sqrt(Math.min(1, h)));
}

export function scoreTrip(points) {
  const legs = points.map((point, i) => {
    const next = points[(i + 1) % points.length];
    return point && next ? distance(point, next) : null;
  });
  return { legs, total: legs.reduce((sum, leg) => sum + (leg ?? 0), 0) };
}

function vector([lat, lon]) {
  const x = lon * radians, y = lat * radians;
  return [Math.cos(y) * Math.cos(x), Math.cos(y) * Math.sin(x), Math.sin(y)];
}

// Keep longitude continuous across the date line. Neighboring copies of the
// world show the rest of the same arc as it crosses the viewport boundary.
export function arc(from, to) {
  const a = vector(from), b = vector(to);
  const dot = a.reduce((sum, v, i) => sum + v * b[i], 0);
  let tangent = b.map((v, i) => v - dot * a[i]);
  let length = Math.hypot(...tangent);
  const angle = Math.atan2(length, dot);
  if (length < 1e-12) {
    if (dot > 0) return [];
    // Exactly opposite points admit many shortest paths. Head east.
    tangent = [-Math.sin(from[1] * radians), Math.cos(from[1] * radians), 0];
    length = 1;
  }
  let previous = 180 + from[1];
  const points = [];
  for (let i = 0; i <= 120; i++) {
    const t = angle * i / 120;
    const [x, y, z] = a.map((v, j) => v * Math.cos(t) + tangent[j] / length * Math.sin(t));
    let px = 180 + Math.atan2(y, x) / radians;
    while (px - previous > 180) px -= 360;
    while (px - previous < -180) px += 360;
    previous = px;
    points.push([px, 90 - Math.atan2(z, Math.hypot(x, y)) / radians]);
  }
  return points;
}
