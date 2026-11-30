import { createIris } from './iris.js';

const sections = [...document.querySelectorAll('main section[id]')];
const links = [...document.querySelectorAll('nav a[href^="#"]')];
const stage = document.querySelector('.instrument');
const canvas = document.querySelector('#iris');
const phase = document.querySelector('#optic-phase');
const caption = document.querySelector('#optic-caption');
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const coarse = matchMedia('(pointer: coarse)');
const chapters = [
  ['PAIRED VIEW', 'Same scenario. Two versions.'],
  ['SESSION SCAN', 'Look for changes over time.'],
  ['EVIDENCE RECORD', 'Preserve what the reviewer needs.'],
];
const clamp = value => Math.max(0, Math.min(1, value));
const smooth = value => value * value * (3 - 2 * value);
let iris;
let stops = [], frame = 0, visible = true, chapter = -1;
let targetX = 0, targetY = 0, x = 0, y = 0;

function initialize() {
  try { iris = createIris(canvas); }
  catch { iris = null; }
  measure();
}
function measure() {
  stops = sections.map(section => section.getBoundingClientRect().top + scrollY);
  iris?.resize();
  schedule();
}
function schedule() {
  if (!frame) frame = requestAnimationFrame(draw);
}
function draw() {
  frame = 0;
  const readingLine = scrollY + Math.min(innerHeight * .38, 330);
  const index = readingLine >= stops[3] ? 3 : readingLine >= stops[2] ? 2 : readingLine >= stops[1] ? 1 : 0;
  if (index !== chapter) {
    chapter = index;
    links.forEach((link, i) => i === index ? link.setAttribute('aria-current', 'location') : link.removeAttribute('aria-current'));
    [phase.textContent, caption.textContent] = chapters[Math.min(index, chapters.length - 1)];
  }
  if (!iris || !visible || document.hidden) return;
  const scrollProgress = clamp((readingLine - stops[0]) / Math.max(1, stops[2] - stops[0]));
  const morph = smooth(clamp((scrollProgress - .16) / .84));
  const scan = 2 - clamp((scrollProgress - .31) / .6) * 4;
  x += (targetX - x) * .16;
  y += (targetY - y) * .16;
  const ready = reduced.matches ? iris.draw(0, 2, 0, 0) : iris.draw(morph, scan, x, y);
  if (ready) stage.classList.add('has-iris');
  if (!reduced.matches && Math.abs(targetX - x) + Math.abs(targetY - y) > .003) schedule();
}

window.addEventListener('pointermove', event => {
  if (coarse.matches || reduced.matches || event.pointerType === 'touch') return;
  targetX = event.clientX / innerWidth * 2 - 1;
  targetY = event.clientY / innerHeight * 2 - 1;
  schedule();
}, { passive: true });
document.addEventListener('pointerleave', () => { targetX = 0; targetY = 0; schedule(); });
document.addEventListener('visibilitychange', schedule);
window.addEventListener('scroll', schedule, { passive: true });
reduced.addEventListener('change', schedule);
canvas.addEventListener('webglcontextlost', event => {
  event.preventDefault();
  iris = null;
  stage.classList.remove('has-iris');
});
canvas.addEventListener('webglcontextrestored', initialize);
new IntersectionObserver(([entry]) => {
  visible = entry.isIntersecting;
  schedule();
}).observe(stage);
new ResizeObserver(measure).observe(document.querySelector('main'));
document.fonts.ready.then(measure);
initialize();
