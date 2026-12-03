# Engine patterns

Theme-agnostic skeletons distilled from HEARTBEAT (`theme/main.html`,
`docs/css/heartbeat.css`, `docs/js/heartbeat.js`, MIT licensed). Start from these
mechanisms, then re-skin every value: shapes, physics, palette, tempo, timbre.
They are a floor for richness, not a ceiling. Plain HTML, CSS and JavaScript; no
dependencies.

## 1. One scene model drives everything

Keep a single ordered list that the scroll story, living world, HUD, sound cues
and pitch mode all read. Nothing else may hold its own copy of scene order.

```js
// Single source of truth: every system reads from SCENES.
const SCENES = [
  // id       title         seconds  world state the backdrop eases toward     sound cue
  { id: "s1", title: "Cold",  dur: 35, world: { energy: 1.6, hue: 350, density: 1 },  cue: "open" },
  { id: "s2", title: "Turn",  dur: 40, world: { energy: 1.2, hue: 200, density: .8 }, cue: "turn" },
  { id: "s3", title: "Heal",  dur: 25, world: { energy: .8,  hue: 160, density: .6 }, cue: "finale" },
];
```

Mirror `world` values onto each `<section>` with `data-*` attributes so the
page still reads correctly without JavaScript.

## 2. Audio engine with space, not bare beeps

HEARTBEAT synthesises every sound live (zero audio files). Add a reverb send so
tones sit in a space; this single change makes synthesis sound designed.

```js
const Sound = {
  ctx: null, master: null, wet: null, on: false, bed: null,

  init() {
    if (this.ctx) return;
    const ctx = this.ctx = new (window.AudioContext || window.webkitAudioContext)();
    // Compressor glues layers together and prevents harsh peaks.
    const comp = ctx.createDynamicsCompressor();
    this.master = ctx.createGain(); this.master.gain.value = .55;
    this.master.connect(comp).connect(ctx.destination);
    // Synthetic impulse response: decaying noise gives a believable room/space.
    const len = ctx.sampleRate * 3, ir = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let c = 0; c < 2; c++) {
      const d = ir.getChannelData(c);
      for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len) ** 2.5;
    }
    const verb = ctx.createConvolver(); verb.buffer = ir;
    this.wet = ctx.createGain(); this.wet.gain.value = .35;
    this.wet.connect(verb).connect(this.master);
  },

  // Enveloped voice: the building block for every cue. `send` = reverb amount.
  tone(freq, dur, { type = "sine", vol = .2, attack = .005, at = 0, glideTo, send = .3 } = {}) {
    if (!this.on) return;
    const t = this.ctx.currentTime + at, o = this.ctx.createOscillator(), g = this.ctx.createGain();
    o.type = type; o.frequency.setValueAtTime(freq, t);
    if (glideTo) o.frequency.exponentialRampToValueAtTime(glideTo, t + dur);
    g.gain.setValueAtTime(.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + attack);
    g.gain.exponentialRampToValueAtTime(.0001, t + dur);
    o.connect(g); g.connect(this.master);
    const s = this.ctx.createGain(); s.gain.value = send; g.connect(s).connect(this.wet);
    o.start(t); o.stop(t + dur + .05);
  },

  // Filtered noise burst: splashes, wind gusts, static, impacts, bubbles popping.
  noise(dur, { freq = 800, q = 1, vol = .15, at = 0, type = "bandpass" } = {}) {
    if (!this.on) return;
    const ctx = this.ctx, t = ctx.currentTime + at;
    const buf = ctx.createBuffer(1, ctx.sampleRate * dur, ctx.sampleRate);
    buf.getChannelData(0).forEach((_, i, d) => (d[i] = Math.random() * 2 - 1));
    const src = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
    src.buffer = buf; f.type = type; f.frequency.value = freq; f.Q.value = q;
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.0001, t + dur);
    src.connect(f).connect(g).connect(this.master); src.start(t);
  },

  // Ambient bed: detuned oscillators + slowly breathing filter (LFO) + recurring motif.
  startBed({ notes = [55, 55.4, 82.5], cutoff = 260, pulseMs = 833, pulse = () => {} } = {}) {
    if (!this.on || this.bed) return;
    const ctx = this.ctx, g = ctx.createGain(), lp = ctx.createBiquadFilter();
    lp.type = "lowpass"; lp.frequency.value = cutoff;
    const lfo = ctx.createOscillator(), depth = ctx.createGain();
    lfo.frequency.value = .07; depth.gain.value = cutoff * .4; // slow "breathing"
    lfo.connect(depth).connect(lp.frequency); lfo.start();
    g.gain.value = .0001; g.gain.exponentialRampToValueAtTime(.05, ctx.currentTime + 3);
    const oscs = notes.map(f => { const o = ctx.createOscillator(); o.type = "sawtooth"; o.frequency.value = f; o.connect(lp); o.start(); return o; });
    lp.connect(g).connect(this.master);
    const loop = setInterval(() => !document.hidden && pulse(), pulseMs);
    this.bed = { g, oscs: [...oscs, lfo], loop };
  },
  stopBed() {
    if (!this.bed) return;
    clearInterval(this.bed.loop); this.bed.oscs.forEach(o => o.stop()); this.bed = null;
  },
  // Duck the bed under narration so the voice always sits in front.
  duck(on) { this.bed?.g.gain.setTargetAtTime(on ? .015 : .05, this.ctx.currentTime, .3); },

  // Resolved closing chord: staggered, slow attack, rich reverb.
  chord(freqs = [220, 277.18, 329.63, 440, 493.88, 659.25]) {
    freqs.forEach((f, i) => this.tone(f, 5.5, { type: i % 2 ? "triangle" : "sine", vol: .07, attack: 1.2, at: i * .18, send: .6 }));
  },
};
```

Minimum cue palette (re-voice per world): opening motif, disruption/turn,
ambient bed with a pulse, quiet scene-change accent, interaction feedback,
finale resolution. HEARTBEAT's: monitor beep, flatline, low "lub-dub" thump
(two pitch-dropping sines), space drone, sonar ping, A major add9 chord.

## 3. Cold open: a timed, synchronised transformation

A cue sheet keeps text, drawing and sound locked together. The drawn motif
morphs into the world's shape (HEARTBEAT: ECG trace bends into an orbit).

```js
// Cue sheet: [seconds, action]. Each action fires once.
const OPEN = [
  [0.2, () => say("A first line that sets the stakes.")],
  [0.7, () => Sound.tone(1000, .13)],                 // motif sound, in sync with the drawing
  [2.9, () => { Sound.tone(1000, 2.2); setPhase("break"); }],
  [5.2, () => say("The line that lands the premise.")],
];
function runOpen(ctx, W, H) {
  const t0 = performance.now(); let fired = 0;
  (function frame(now) {
    if (introDone) return;
    const t = Math.max(0, (now - t0) / 1000);
    while (fired < OPEN.length && t >= OPEN[fired][0]) OPEN[fired++][1]();
    // morph: 0 = motif position, 1 = world shape. smoothstep for an organic ease.
    const m = Math.min(1, Math.max(0, (t - 4.6) / 1.6)), e = m * m * (3 - 2 * m);
    ctx.clearRect(0, 0, W, H);
    drawMotif(ctx, t, e);                              // lerp each point from motif to world shape
    if (t > 8) return endIntro();
    requestAnimationFrame(frame);
  })(t0);
}
```

Gate it with "Enter with sound" / "Enter silently" (the click unlocks audio),
show "Skip intro" immediately, and jump straight to the end state under
`prefers-reduced-motion`.

## 4. Living world: depth layers that respond to the story

A fixed full-viewport canvas behind all content. Particles carry a depth `z`
that sets size, speed, opacity and parallax, so the world reads as volume.

```js
const world = { energy: 1.6, hue: 350, density: 1 };   // current, eased each frame
const target = { ...world };                           // set by the scroll driver
const P = Array.from({ length: innerWidth < 700 ? 600 : 1500 }, () => ({
  x: Math.random(), y: Math.random(), z: Math.random() ** 2, // more far particles than near
  phase: Math.random() * 6.28, u: Math.random(),
}));
let last = performance.now();
function draw(now) {
  const dt = Math.min(.05, (now - last) / 1000); last = now;  // time-based, not frame-based
  for (const k in world) world[k] += (target[k] - world[k]) * Math.min(1, dt * 2); // ease toward story state
  const W = innerWidth, H = innerHeight, scrollY = window.scrollY;
  ctx.clearRect(0, 0, W, H);
  for (const p of P) {
    if (p.u > world.density) continue;                 // density thins as the story resolves
    const depth = .3 + p.z * .7;
    // World physics goes here: orbit, current, wind, buoyancy, rain, data flow...
    p.y = (p.y - dt * .01 * depth * world.energy + 1) % 1;
    const x = p.x * W + Math.sin(now / 1000 + p.phase) * 8 * depth;
    const y = p.y * H - scrollY * .05 * depth;         // parallax: near layers move more
    ctx.globalAlpha = .25 + .6 * depth;
    ctx.fillStyle = `hsl(${world.hue} 90% ${55 + 25 * depth}%)`;
    ctx.fillRect(x, (y % H + H) % H, 1 + 2 * depth, 1 + 2 * depth);
  }
  if (!document.hidden && !reduced) requestAnimationFrame(draw);
}
```

Add story events on top: HEARTBEAT spawns collision sparks from red "carriers"
while R > 1 and turns the ring teal below 1. Equivalents: plankton blooms,
lightning, glitch tears, bubbles merging. Clamp device pixel ratio to 1.5–2.

## 5. Scroll driver: progress, interpolation, reveals, cues

```js
function onScroll() {
  const mid = innerHeight / 2;
  let i = 0;
  acts.forEach((a, k) => { if (a.getBoundingClientRect().top < mid) i = k; });
  const r = acts[i].getBoundingClientRect(), p = Math.min(1, Math.max(0, (mid - r.top) / r.height));
  const a = SCENES[i].world, b = (SCENES[i + 1] || SCENES[i]).world;
  for (const k in a) target[k] = a[k] + (b[k] - a[k]) * p;   // smooth between scenes
  document.documentElement.style.setProperty("--p", (i + p) / (acts.length - 1)); // CSS can react too
  if (i !== activeIdx) { activeIdx = i; setNavCurrent(i); playCue(SCENES[i].cue); }
}
addEventListener("scroll", onScroll, { passive: true });
// Staggered reveals: add .is-in once; CSS handles the choreography.
new IntersectionObserver(es => es.forEach(e => e.isIntersecting && e.target.classList.add("is-in")),
  { threshold: .25 }).observe(/* each .act */);
```

## 6. Scene finishing (CSS)

```css
/* Full-bleed hero: artwork masked into the world, slow camera drift, fade to page. */
.hero__bg { position: absolute; inset: 0 0 0 35%; background-size: cover;
  mask-image: linear-gradient(90deg, transparent, #000 30%);
  animation: drift 30s ease-in-out infinite alternate; }
.hero__bg::after { content: ""; position: absolute; inset: 0; background: linear-gradient(transparent 60%, var(--bg)); }
@keyframes drift { to { transform: scale(1.06) translate(-1%, -1%); } }

/* Staggered entrance of each act's children. */
.act__text > * { opacity: 0; transform: translateY(24px); transition: opacity .8s var(--ease), transform .8s var(--ease); }
.act.is-in .act__text > * { opacity: 1; transform: none; }
.act.is-in .act__text > :nth-child(2) { transition-delay: .08s; }
.act.is-in .act__text > :nth-child(3) { transition-delay: .16s; }

/* Artwork card: depth shadow, glow, sheen sweep, pointer tilt via --rx/--ry. */
.art { border-radius: 18px; overflow: hidden; position: relative;
  box-shadow: 0 30px 80px -20px #000, 0 0 60px -10px var(--accent-glow);
  transform: perspective(1200px) rotateX(var(--rx, 0deg)) rotateY(var(--ry, 0deg)); }
.art::after { content: ""; position: absolute; inset: 0; transform: translateX(-100%);
  background: linear-gradient(105deg, transparent 40%, #ffffff14 50%, transparent 60%);
  animation: sheen 7s ease-in-out infinite; }
@keyframes sheen { 70% { transform: translateX(-100%); } 100% { transform: translateX(100%); } }

/* Live effect pinned to a point in the artwork (HEARTBEAT: impact ripple, ion plume). */
.art--ripple::before { content: ""; position: absolute; left: 59%; top: 86%; width: 20px; height: 20px;
  border: 2px solid var(--accent-2); border-radius: 50%; animation: ripple 2.4s ease-out infinite; }
@keyframes ripple { from { transform: translate(-50%,-50%) scale(.3); opacity: 1; } to { transform: translate(-50%,-50%) scale(9); opacity: 0; } }

/* Motif drawn as a travelling stroke; pulses on the story's tempo. */
.motif path { stroke-dasharray: 900; stroke-dashoffset: 900; filter: drop-shadow(0 0 6px var(--accent));
  animation: draw 2.5s linear infinite; }
@keyframes draw { to { stroke-dashoffset: -900; } }

@media (prefers-reduced-motion: reduce) {
  *, *::before, *::after { animation: none !important; transition: none !important; }
  .act__text > * { opacity: 1; transform: none; }
}
```

## 7. Pitch mode, compact

HEARTBEAT's whole pitch engine is about 150 lines. Keep it that size; spend the
saved effort on visuals and sound.

- `<dialog>` with full-bleed slide image, caption (kicker, title, script), thin
  glowing progress bar, and controls: prev, play/pause, next, Narrate, Voice
  select, Script toggle, `n / total`, close. Arrow keys, PageUp/Down, Space.
- `show(i)`: cancel narration, swap image (restart its entrance animation), set
  caption, reset progress, fire the scene's sound cue, narrate if playing.
- `tick()`: progress = elapsed / scene duration; advance only when the timer
  is done **and** speech has ended. A `narrationVersion` counter invalidates
  stale `onend` callbacks after pause, navigation, voice change or close.
- Narration: strip stage directions `(like this)` before speaking, rate ≈ .9,
  natural pitch, rank voices by quality markers (`natural|premium|enhanced`) and
  the user's accent preference, show status text for missing or failed voices.
- Close: stop playback and speech, exit fullscreen, restore focus.
