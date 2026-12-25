import { arc } from './route.js';

function routeLayer(points, kind, leg) {
  const paths = [], arrows = [];
  points.forEach((point, i) => {
    if (leg !== undefined && i !== leg) return;
    const line = arc(point, points[(i + 1) % points.length]);
    if (!line.length) return;
    const d = line.map(([x,y]) => x.toFixed(2)+' '+y.toFixed(2)).join('L');
    paths.push(`<path d="M${d}"/>`);
    const middle = Math.floor(line.length / 2);
    const [x,y] = line[middle], [u,v] = line[middle+1];
    if (Math.hypot(x-line[0][0], y-line[0][1]) > 8) {
      const angle = Math.atan2(v-y,u-x)*180/Math.PI;
      arrows.push(`<path transform="translate(${x} ${y}) rotate(${angle})" d="M-3 -3L4 0L-3 3Z"/>`);
    }
  });
  const stops = points.map(([lat,lon],i) =>
    leg !== undefined && i!==leg && i!==(leg+1)%points.length ? '' :
    `<circle cx="${180+lon}" cy="${90-lat}" r="${i===0?4:2.8}"/>`).join('');
  return `<g class="${kind}"><g class="track outline">${paths.join('')}</g>
    <g class="track">${paths.join('')}</g><g class="markers">${arrows.join('')}${stops}</g></g>`;
}

export function setupMap(svg, yours, best) {
  const layers = [routeLayer(yours,'yours'), routeLayer(best,'best')];
  // Use a single SVG definition for each route, repeated at 360° intervals.
  const copies = id => [-360,0,360,720].map(x => `<use href="#${id}" x="${x}"/>`).join('');
  svg.innerHTML = `<defs>
    <image id="world" href="/world.svg" width="360" height="180"/>
    <g id="playerRoute">${layers[0]}</g><g id="bestRoute">${layers[1]}</g>
    <g id="focusedRoute"></g></defs>${copies('world')}<g id="playerLayer">${copies('playerRoute')}</g>
    <g id="bestLayer">${copies('bestRoute')}</g>${copies('focusedRoute')}`;
  let offset = 0, drag;
  const views = document.querySelectorAll('[data-ocean]');
  function pan(value) {
    offset = ((value % 360) + 360) % 360;
    svg.setAttribute('viewBox', `${offset} 0 360 180`);
    views.forEach(button => button.setAttribute('aria-pressed', Number(button.dataset.ocean)===offset));
  }
  function clearFocus() {
    svg.classList.remove('focused');
    svg.querySelector('#focusedRoute').replaceChildren();
    document.querySelectorAll('.leg').forEach(b=>b.setAttribute('aria-pressed','false'));
  }
  views.forEach(button => button.onclick = () => {
    clearFocus();
    pan(Number(button.dataset.ocean));
  });
  function focus(button) {
    const selected=button.getAttribute('aria-pressed')==='true';
    clearFocus();
    if (selected) return;
    const points=button.dataset.trip==='0'?yours:best;
    const i=Number(button.dataset.leg);
    const line=arc(points[i],points[(i+1)%points.length]);
    const center=line.length ? (line[0][0]+line.at(-1)[0])/2-180 : points[i][1];
    pan(center);
    svg.classList.add('focused');
    svg.querySelector('#focusedRoute').innerHTML=routeLayer(points,points===yours?'yours':'best',i);
    button.setAttribute('aria-pressed','true');
    if(svg.getBoundingClientRect().top<0) svg.scrollIntoView({block:'center'});
  }
  svg.onpointerdown = event => {
    if (!event.isPrimary || event.button !== 0) return;
    drag = { x:event.clientX, offset };
    svg.setPointerCapture(event.pointerId);
  };
  svg.onpointermove = event => {
    if (drag && event.isPrimary) pan(drag.offset + (drag.x-event.clientX)*360/svg.clientWidth);
  };
  svg.onlostpointercapture = () => { drag = null; };
  svg.onkeydown = event => {
    if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
    event.preventDefault();
    pan(offset + (event.key==='ArrowRight' ? 30 : -30));
  };
  pan(0);
  function show(mode) {
    clearFocus();
    svg.querySelector('#playerLayer').style.display = mode===1 ? 'none' : '';
    svg.querySelector('#bestLayer').style.display = mode===0 ? 'none' : '';
  }
  return {show,focus};
}
