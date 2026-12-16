const $ = (q, r = document) => r.querySelector(q), $$ = (q, r = document) => [...r.querySelectorAll(q)];
const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
const play = v => { if (!still) v.play().catch(() => {}); };
const press = (group, b) => $$('button', group).forEach(x => x.setAttribute('aria-pressed', x === b));
const choose = (group, act) => group.addEventListener('click', e => { const b = e.target.closest('button'); if (b) { press(group, b); act(b.value); } });

// Clips load and play only while they are on screen.
const onScreen = new IntersectionObserver(list => list.forEach(({ target, isIntersecting }) => isIntersecting ? play(target) : target.pause()), { threshold: 0.25 });
$$('video.clip').forEach(v => { if (still) v.controls = true; onScreen.observe(v); });

// Aligned pictures cut from one clip, with a divider that wipes between two of its rows.
class Tiles {
  constructor(id, { width, height, step, left, rows, names, under, over, bar }) {
    Object.assign(this, { width, height, step, left, rows, under, over, bar, split: 0.5, shown: false });
    this.box = document.getElementById(id); const n = +this.box.dataset.columns; this.box.style.gridTemplateColumns = `repeat(${n},1fr)`;
    this.video = Object.assign(document.createElement('video'), { muted: true, loop: true, playsInline: true, preload: 'auto' });
    this.views = Array.from({ length: n }, (_, i) => {
      const f = document.createElement('figure'), label = document.createElement('figcaption'), c = document.createElement('canvas');
      c.width = width; c.height = height + (bar ? 40 : 0); f.append(label, c); this.box.append(f); this.hold(c); return { c, g: c.getContext('2d'), label };
    });
    this.name(names); const bars = this.box.previousElementSibling;
    this.video.addEventListener('seeked', () => this.draw()); this.video.addEventListener('loadeddata', () => this.draw());
    new IntersectionObserver(([e]) => { this.shown = e.isIntersecting; if (this.shown) { if (!this.video.src) this.load($('[data-clip] [aria-pressed=true]', bars).value); play(this.video); requestAnimationFrame(() => this.loop()); } else this.video.pause(); }, { rootMargin: '120px' }).observe(this.box);
    choose($('[data-clip]', bars), v => this.load(v)); choose($('[data-row]', bars), v => this.compare(+v));
  }
  name(list) { this.views.forEach((v, i) => v.label.textContent = list[i]); }
  load(clip) { this.video.src = `media/${clip}.mp4`; if (this.change) this.change(clip); if (this.shown) play(this.video); }
  hold(c) {
    let what = null;
    const move = e => {
      const r = c.getBoundingClientRect(), x = Math.min(1, Math.max(0, (e.clientX - r.left) / r.width));
      if (what === 'time') { const d = this.video.duration; if (d) this.video.currentTime = Math.min(x * d, d - 0.04); } else { this.split = x; this.draw(); }
    };
    c.addEventListener('pointerdown', e => { const r = c.getBoundingClientRect(); what = this.bar && (e.clientY - r.top) / r.height > (this.height + 4) / c.height ? 'time' : 'wipe'; if (what === 'time') this.video.pause(); c.setPointerCapture(e.pointerId); move(e); });
    c.addEventListener('pointermove', e => { if (what) move(e); });
    for (const end of ['pointerup', 'pointercancel']) c.addEventListener(end, () => { if (what === 'time') play(this.video); what = null; });
  }
  draw() {
    if (this.video.readyState < 2) return;
    const { width: w, height: h, split } = this, at = Math.round(split * w);
    this.views.forEach(({ c, g }, i) => {
      const x = this.left + i * this.step, part = (row, a, b) => { if (b > a) g.drawImage(this.video, x + a, this.rows[row], b - a, h, a, 0, b - a, h); };
      g.fillStyle = '#fbf9f7'; g.fillRect(0, 0, c.width, c.height);
      part(this.under, 0, at); part(this.over, at, w);
      if (this.bar) g.drawImage(this.video, x + this.bar.x, this.bar.y, this.bar.w, 28, 0, h + 8, w, 28);
      g.fillStyle = '#a02c72'; g.fillRect(at - 1, 0, 2, h); g.beginPath(); g.arc(at, h / 2, 8, 0, 7); g.fill();
    });
  }
  loop() { if (!this.shown) return; this.draw(); requestAnimationFrame(() => this.loop()); }
}
const predict = new Tiles('predict', { width: 428, height: 212, step: 460, left: 5, rows: [6, 234, 462], under: 0, over: 2, bar: { x: -4, y: 684, w: 436 }, names: ['package', 'plush sloth, stretched', 'plush zebra, stretched'] });
predict.change = clip => predict.name(clip === 'predict_a' ? ['package', 'plush sloth, stretched', 'plush zebra, stretched'] : ['rope, two hands', 'cloth, lifted', 'cloth, two hands']);
predict.compare = row => { predict.over = row; predict.draw(); };
const control = new Tiles('control', { width: 365, height: 244, step: 381, left: 0, rows: [0, 250, 500], under: 1, over: 2, names: ['Stretch', 'Cut', 'Twist', 'Squash'] });
control.compare = row => { control.under = row; control.draw(); };

// The robot loop: one object at a time.
const loop = $('#loop'), starts = $$('#objects button').map(b => +b.value); let part = 0;
choose($('#objects'), v => { part = starts.indexOf(+v); const go = () => { loop.currentTime = +v + 0.35; play(loop); }; if (loop.readyState) go(); else { loop.addEventListener('loadedmetadata', go, { once: true }); loop.load(); } });
loop.addEventListener('timeupdate', () => { const end = (starts[part + 1] || 20.2) - 0.25; if (loop.currentTime >= end || loop.currentTime < starts[part] - 0.1) loop.currentTime = starts[part] + 0.35; });

$('#copy').addEventListener('click', async e => { const b = e.currentTarget; await navigator.clipboard.writeText($('pre').textContent); b.textContent = 'Copied'; setTimeout(() => b.textContent = 'Copy', 1500); });
