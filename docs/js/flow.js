/* =========================================================================
   FROM FRICTION TO FLOW · companion site engine
   One dependency-free file: sound, cold open, living world, scroll story,
   interactive set pieces and the full-screen "Replay the talk" mode.
   ========================================================================= */
(() => {
  "use strict";

  // ---------- Small helpers ----------
  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const lerp = (a, b, t) => a + (b - a) * t;
  const smooth = (t) => t * t * (3 - 2 * t);
  // Hue interpolation that always takes the short way round the colour wheel
  const lerpHue = (a, b, t) => (a + ((((b - a) % 360) + 540) % 360 - 180) * t + 360) % 360;
  const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const small = matchMedia("(max-width: 700px)").matches;
  // Clamp device pixel ratio: crisp enough, without melting phone GPUs
  const DPR = Math.min(window.devicePixelRatio || 1, small ? 1.5 : 1.75);
  // Site root, derived from this script's URL so it works under the GitHub Pages sub-path
  const BASE = new URL("../", (document.currentScript && document.currentScript.src) || location.href).href;
  const store = {
    get: (k) => { try { return localStorage.getItem(k); } catch { return null; } },
    set: (k, v) => { try { v == null ? localStorage.removeItem(k) : localStorage.setItem(k, v); } catch { /* private mode */ } },
  };

  /* =======================================================================
     SOUND · Web Audio, generated live. No audio files.
     Chain: voices -> master -> compressor -> speakers, plus a reverb send.
     Voices: motif, ping, crash, swell, drop, bubble, tick, alarm, chord,
     and an ocean bed (filtered noise + soft pad + distant breaking waves).
     ======================================================================= */
  const Sound = {
    ctx: null,
    on: false,

    init() {
      if (this.ctx) return true;
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return false;
      const c = (this.ctx = new AC());
      this.comp = c.createDynamicsCompressor();
      this.comp.threshold.value = -18;
      this.comp.knee.value = 24;
      this.comp.ratio.value = 4;
      this.comp.attack.value = 0.005;
      this.comp.release.value = 0.25;
      this.master = c.createGain();
      this.master.gain.value = 0.0001;
      this.master.connect(this.comp).connect(c.destination);
      // Synthetic impulse response: decaying stereo noise gives every voice a room to sit in
      this.verb = c.createConvolver();
      this.verb.buffer = this.impulse(3.2, 2.6);
      this.wet = c.createGain();
      this.wet.gain.value = 0.9;
      this.wet.connect(this.verb).connect(this.master);
      this.noiseBuf = this.makeNoise(2);
      return true;
    },

    impulse(seconds, decay) {
      const c = this.ctx, len = Math.floor(c.sampleRate * seconds);
      const buf = c.createBuffer(2, len, c.sampleRate);
      for (let ch = 0; ch < 2; ch++) {
        const d = buf.getChannelData(ch);
        for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, decay);
      }
      return buf;
    },

    makeNoise(seconds) {
      const c = this.ctx, len = Math.floor(c.sampleRate * seconds);
      const buf = c.createBuffer(1, len, c.sampleRate);
      const d = buf.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
      return buf;
    },

    // Route a voice to the dry master and (optionally) the reverb send
    out(node, wet) {
      node.connect(this.master);
      if (wet > 0) {
        const g = this.ctx.createGain();
        g.gain.value = wet;
        node.connect(g).connect(this.wet);
      }
    },

    setOn(on) {
      if (on && !this.init()) return false;
      this.on = on;
      const c = this.ctx;
      if (!c) return false;
      clearTimeout(this.sleepTimer);
      if (on) {
        c.resume();
        this.master.gain.setTargetAtTime(0.9, c.currentTime, 0.4);
        this.startBed();
      } else {
        this.master.gain.setTargetAtTime(0.0001, c.currentTime, 0.25);
        this.sleepTimer = setTimeout(() => !this.on && c.suspend(), 900);
      }
      return on;
    },

    // An oscillator note with an exponential envelope; `to` glides the pitch
    tone(freq, { t = 0, dur = 0.6, type = "sine", vol = 0.12, attack = 0.01, wet = 0.3, to = 0 } = {}) {
      if (!this.on) return;
      const c = this.ctx, at = c.currentTime + t;
      const o = c.createOscillator(), g = c.createGain();
      o.type = type;
      o.frequency.setValueAtTime(freq, at);
      if (to) o.frequency.exponentialRampToValueAtTime(to, at + dur);
      g.gain.setValueAtTime(0.0001, at);
      g.gain.exponentialRampToValueAtTime(vol, at + attack);
      g.gain.exponentialRampToValueAtTime(0.0001, at + dur);
      o.connect(g);
      this.out(g, wet);
      o.start(at);
      o.stop(at + dur + 0.05);
    },

    // Filtered noise with a sweeping cutoff: surf, spray and swells
    noise({ t = 0, dur = 1, vol = 0.1, type = "lowpass", from = 2000, to = 300, q = 0.8, wet = 0.3, attack = 0.02 } = {}) {
      if (!this.on) return;
      const c = this.ctx, at = c.currentTime + t;
      const src = c.createBufferSource();
      src.buffer = this.noiseBuf;
      src.loop = true;
      const f = c.createBiquadFilter();
      f.type = type;
      f.Q.value = q;
      f.frequency.setValueAtTime(from, at);
      f.frequency.exponentialRampToValueAtTime(to, at + dur);
      const g = c.createGain();
      g.gain.setValueAtTime(0.0001, at);
      g.gain.exponentialRampToValueAtTime(vol, at + attack);
      g.gain.exponentialRampToValueAtTime(0.0001, at + dur);
      src.connect(f).connect(g);
      this.out(g, wet);
      src.start(at, Math.random());
      src.stop(at + dur + 0.05);
    },

    // The ambient bed: night ocean that brightens with flow and dulls under water
    startBed() {
      if (this.bedBus || !this.ctx) return;
      const c = this.ctx;
      const bus = (this.bedBus = c.createGain());
      bus.gain.value = 0.0001;
      bus.connect(this.master);
      const send = c.createGain();
      send.gain.value = 0.35;
      bus.connect(send).connect(this.wet);

      const sea = c.createBufferSource();
      sea.buffer = this.noiseBuf;
      sea.loop = true;
      const lp = (this.bedFilter = c.createBiquadFilter());
      lp.type = "lowpass";
      lp.frequency.value = 520;
      lp.Q.value = 0.4;
      // A slow LFO on the cutoff makes the sea breathe in and out
      const lfo = c.createOscillator(), depth = c.createGain();
      lfo.frequency.value = 0.09;
      depth.gain.value = 240;
      lfo.connect(depth).connect(lp.frequency);
      const seaGain = c.createGain();
      seaGain.gain.value = 0.5;
      sea.connect(lp).connect(seaGain).connect(bus);

      // Soft A major pad, gently detuned for width
      const pad = (this.padGain = c.createGain());
      pad.gain.value = 0.04;
      const padLp = c.createBiquadFilter();
      padLp.type = "lowpass";
      padLp.frequency.value = 900;
      pad.connect(padLp).connect(bus);
      [110, 164.81, 220, 277.18].forEach((f, i) => {
        const o = c.createOscillator();
        o.type = i % 2 ? "triangle" : "sine";
        o.frequency.value = f;
        o.detune.value = (i - 1.5) * 4;
        o.connect(pad);
        o.start();
      });
      sea.start();
      lfo.start();
      bus.gain.setTargetAtTime(0.55, c.currentTime, 1.5);

      // Every six to nine seconds, a distant wave breaks
      const breakWave = () => {
        if (this.on && !document.hidden) {
          this.noise({ dur: 3.2, vol: 0.05 + Math.random() * 0.03, type: "bandpass", from: 260, to: 900, q: 0.6, attack: 1.4, wet: 0.6 });
        }
        this.breakTimer = setTimeout(breakWave, 6000 + Math.random() * 3000);
      };
      this.breakTimer = setTimeout(breakWave, 2500);
    },

    setMood(s) {
      if (!this.bedFilter) return;
      const now = this.ctx.currentTime;
      const cutoff = Math.max(180, 360 + s.flow * 650 + s.chaos * 420 + s.dawn * 380 - s.under * 220);
      this.bedFilter.frequency.setTargetAtTime(cutoff, now, 1.2);
      this.padGain.gain.setTargetAtTime(0.03 + s.flow * 0.03 + s.dawn * 0.03, now, 1.5);
    },

    // Narration ducks the bed so the voice sits on top
    duck(down) {
      if (this.bedBus) this.bedBus.gain.setTargetAtTime(down ? 0.16 : 0.55, this.ctx.currentTime, 0.3);
    },

    // ----- Voices -----
    // The motif: a rising A major phrase that settles, like a wave
    motif(t = 0, vol = 0.08, full = true) {
      const notes = full ? [440, 554.37, 659.25, 880, 739.99, 659.25] : [440, 554.37, 659.25];
      notes.forEach((f, i) => this.tone(f, { t: t + i * 0.17, dur: 1.4, vol, type: "triangle", wet: 0.5 }));
    },
    ping(t = 0, vol = 0.07) {
      this.tone(1567.98, { t, dur: 0.22, vol, wet: 0.2 });
      this.tone(2093, { t: t + 0.07, dur: 0.28, vol: vol * 0.8, wet: 0.2 });
    },
    crash(t = 0, vol = 0.22) {
      this.noise({ t, dur: 1.8, vol, from: 4200, to: 250, attack: 0.03, wet: 0.45 });
      this.tone(70, { t, dur: 0.9, vol: vol * 0.6, to: 40 });
    },
    swell(t = 0, vol = 0.16) {
      this.noise({ t, dur: 3, vol, type: "bandpass", from: 220, to: 1500, q: 0.7, attack: 1.3, wet: 0.6 });
      this.tone(55, { t, dur: 3, vol: vol * 0.5, attack: 1.2 });
    },
    drop(t = 0, vol = 0.08) {
      this.tone(330, { t, dur: 0.9, vol, to: 165, wet: 0.5 });
      this.tone(1318.5, { t: t + 0.02, dur: 0.5, vol: vol * 0.35, wet: 0.6 });
    },
    bubble(t = 0, vol = 0.06) {
      this.tone(260 + Math.random() * 200, { t, dur: 0.16, vol, to: 900 + Math.random() * 400, wet: 0.35 });
    },
    tick(t = 0, vol = 0.035) {
      this.tone(2400, { t, dur: 0.05, vol, type: "square", wet: 0.1 });
    },
    alarm(t = 0) {
      [0, 0.32, 0.64].forEach((d) => {
        this.tone(880, { t: t + d, dur: 0.16, vol: 0.045, type: "square", wet: 0.15 });
        this.tone(660, { t: t + d + 0.16, dur: 0.14, vol: 0.045, type: "square", wet: 0.15 });
      });
    },
    // The resolved chord: A add9, the sound of sunrise
    chord(t = 0, vol = 0.045, dur = 5.5) {
      [220, 277.18, 329.63, 440, 493.88, 659.25].forEach((f, i) =>
        this.tone(f, { t: t + i * 0.06, dur, vol, attack: 0.9, type: i % 2 ? "triangle" : "sine", wet: 0.7 }));
    },

    // One short cue per act, played when the story moves into it
    cue(name) {
      if (!this.on) return;
      const cues = {
        open: () => this.motif(0, 0.06, false),
        paddle: () => { this.crash(0, 0.12); this.swell(0.6, 0.08); },
        friction: () => { [0, 0.28, 0.5, 0.86].forEach((d) => this.ping(d, 0.06)); this.crash(1.05, 0.18); },
        evidence: () => { this.drop(); this.motif(0.4, 0.04, false); },
        wave: () => { this.swell(0, 0.18); this.motif(0.9, 0.07); },
        leash: () => { this.drop(0, 0.07); this.tone(659.25, { t: 0.25, dur: 2, vol: 0.05, wet: 0.7 }); },
        rise: () => [440, 554.37, 659.25, 880, 1108.73].forEach((f, i) =>
          this.tone(f, { t: i * 0.12, dur: 1.2, vol: 0.045, type: "triangle", wet: 0.6 })),
        shimmer: () => [1760, 2217.46, 2637, 3520].forEach((f, i) =>
          this.tone(f, { t: i * 0.09, dur: 0.9, vol: 0.025, wet: 0.8 })),
        dummy: () => { this.tone(98, { dur: 1.2, vol: 0.12, to: 60 }); this.tick(0.5); this.tick(0.9); },
        surge: () => { this.swell(0, 0.1); for (let i = 0; i < 4; i++) this.bubble(0.3 + i * 0.25, 0.03); },
        gear: () => { this.tick(0); this.tick(0.12); this.drop(0.25, 0.05); },
        guard: () => {
          this.tone(110, { dur: 3, vol: 0.06, attack: 1, wet: 0.8 });
          for (let i = 0; i < 5; i++) this.bubble(0.4 + i * 0.22, 0.04);
        },
        go: () => {
          this.alarm(0);
          this.tone(440, { t: 1.2, dur: 1.6, vol: 0.06, type: "triangle", wet: 0.6 });
          this.tone(659.25, { t: 1.36, dur: 1.8, vol: 0.06, type: "triangle", wet: 0.6 });
        },
        lull: () => {
          this.tone(174.61, { dur: 4, vol: 0.05, attack: 1.2, wet: 0.9 });
          this.tone(261.63, { t: 0.8, dur: 3.5, vol: 0.035, attack: 1.2, type: "triangle", wet: 0.9 });
        },
        finale: () => { this.chord(0); this.motif(0.6, 0.06); },
      };
      (cues[name] || cues.evidence)();
    },
  };

  /* =======================================================================
     COLD OPEN CANVAS · a calm focus line, broken by pings into white water,
     then gathered into one smooth wave. ~9 seconds, skippable at any time.
     ======================================================================= */
  const IntroFx = (() => {
    const cv = $("#intro-canvas");
    if (!cv) return null;
    const cx = cv.getContext("2d");
    const N = small ? 110 : 200;
    const pts = Array.from({ length: N }, (_, i) => ({ u: i / (N - 1), x: 0, y: 0, vx: 0, vy: 0, j: Math.random() * 6.283 }));
    const stars = Array.from({ length: small ? 40 : 90 }, () => ({ x: Math.random(), y: Math.random() * 0.7, r: Math.random() * 1.2 + 0.3, ph: Math.random() * 6.283 }));
    const rings = [], foam = [];
    const st = { chaos: 0.06, wave: 0 }, goal = { chaos: 0.06, wave: 0 };
    let W = 0, H = 0, raf = 0, on = false, flowGrad, waterGrad;

    function resize() {
      W = innerWidth; H = innerHeight;
      cv.width = Math.round(W * DPR); cv.height = Math.round(H * DPR);
      cx.setTransform(DPR, 0, 0, DPR, 0, 0);
      flowGrad = cx.createLinearGradient(0, 0, W, 0);
      flowGrad.addColorStop(0, "#ff5fd2"); flowGrad.addColorStop(0.45, "#8d8bff"); flowGrad.addColorStop(1, "#4ff0ff");
      waterGrad = cx.createLinearGradient(0, H * 0.55, 0, H);
      waterGrad.addColorStop(0, "rgba(79,240,255,0.35)"); waterGrad.addColorStop(1, "rgba(79,240,255,0)");
      pts.forEach((p) => { p.x = p.u * W; p.y = H * 0.8; });
    }

    // Height of the line at position u (0..1): ripple when calm, swell when riding
    function lineY(u, t) {
      const ripple = Math.sin(u * 9 + t * 1.4) * H * 0.012 * (1 - st.wave);
      const swell = Math.sin(u * Math.PI * 2.3 - t * 1.7) * H * 0.1 * st.wave;
      const jag = Math.sin(u * 97 + t * 13) * Math.sin(u * 31 - t * 7) * H * 0.11 * st.chaos;
      return H * (0.8 - st.wave * 0.08) + ripple + swell + jag;
    }

    function frame(now) {
      const t = now / 1000;
      st.chaos += (goal.chaos - st.chaos) * 0.07;
      st.wave += (goal.wave - st.wave) * 0.035;
      cx.clearRect(0, 0, W, H);
      cx.globalCompositeOperation = "lighter";

      // Stars
      cx.fillStyle = "#cfd3ff";
      for (const s of stars) {
        cx.globalAlpha = 0.25 + 0.55 * Math.abs(Math.sin(t * 0.8 + s.ph));
        cx.fillRect(s.x * W, s.y * H, s.r, s.r);
      }
      cx.globalAlpha = 1;

      // Springs pull each point to the line; pings push them away
      for (const p of pts) {
        const ty = lineY(p.u, t) + Math.sin(p.u * 151 + t * 5 + p.j) * H * 0.025 * st.chaos;
        p.vx += (p.u * W - p.x) * 0.09;
        p.vy += (ty - p.y) * 0.09;
        for (const r of rings) {
          const dx = p.x - r.x, dy = p.y - r.y, d = Math.hypot(dx, dy) || 1;
          if (Math.abs(d - r.r) < 30) { p.vx += (dx / d) * 3 * r.a; p.vy += (dy / d) * 3 * r.a; }
        }
        p.vx *= 0.8; p.vy *= 0.8;
        p.x += p.vx; p.y += p.vy;
        if (st.chaos > 0.35 &&         Math.random() < st.chaos * 0.012 && foam.length < 600) {
                  foam.push({ x: p.x, y: p.y, vx: (Math.random() - 0.5) * 1.8, vy: -0.6 - Math.random() * 2, a: 1, c: 0 });
        }
        if (st.wave > 0.5 && Math.random() < st.wave * 0.012 && foam.length < 600) {
          foam.push({ x: p.x, y: p.y, vx: 0.6 + Math.random(), vy: -0.3 - Math.random(), a: 1, c: 1 });
        }
      }

      // The line itself: flow colours fade out as white water takes over
      cx.lineJoin = "round";
      cx.lineWidth = 2 + st.wave * 2.5;
      cx.beginPath();
      pts.forEach((p, i) => (i ? cx.lineTo(p.x, p.y) : cx.moveTo(p.x, p.y)));
      cx.shadowBlur = 16;
      cx.globalAlpha = 1 - st.chaos * 0.85;
      cx.shadowColor = "#4ff0ff"; cx.strokeStyle = flowGrad; cx.stroke();
      cx.globalAlpha = st.chaos;
      cx.shadowColor = "#ff3d7f"; cx.strokeStyle = "#ffd0e4"; cx.stroke();
      cx.shadowBlur = 0;
      // Water body under the wave
      cx.lineTo(W, H); cx.lineTo(0, H); cx.closePath();
      cx.globalAlpha = 0.06 + st.wave * 0.3;
      cx.fillStyle = waterGrad; cx.fill();
      cx.globalAlpha = 1;

      // Foam (white water) and spray (sparkles off the wave)
      for (let i = foam.length - 1; i >= 0; i--) {
        const f = foam[i];
        f.x += f.vx; f.y += f.vy; f.vy += f.c ? -0.01 : 0.09; f.a -= 0.02;
        if (f.a <= 0) { foam.splice(i, 1); continue; }
        cx.globalAlpha = f.a;
        cx.fillStyle = f.c ? "#9ffcff" : "#ffffff";
        cx.fillRect(f.x - 1, f.y - 1, 2.2, 2.2);
      }

      // Notification pings: expanding hot pink rings
      cx.lineWidth = 2;
      for (let i = rings.length - 1; i >= 0; i--) {
        const r = rings[i];
        r.r += 7; r.a *= 0.93;
        if (r.a < 0.03) { rings.splice(i, 1); continue; }
        cx.globalAlpha = r.a;
        cx.strokeStyle = "#ff3d7f";
        cx.beginPath(); cx.arc(r.x, r.y, r.r, 0, 6.283); cx.stroke();
        cx.fillStyle = "#ff7aa8";
        cx.beginPath(); cx.arc(r.x, r.y, 5, 0, 6.283); cx.fill();
      }
      cx.globalAlpha = 1;
      cx.globalCompositeOperation = "source-over";
      if (on) raf = requestAnimationFrame(frame);
    }

    return {
      start() {
        resize();
        addEventListener("resize", resize);
        if (reduced) { frame(performance.now()); return; }
        if (on) return;
        on = true;
        raf = requestAnimationFrame(frame);
      },
      stop() { on = false; cancelAnimationFrame(raf); removeEventListener("resize", resize); },
      set(o) { Object.assign(goal, o); },
      ping() {
        const u = 0.1 + Math.random() * 0.8;
        rings.push({ x: u * W, y: lineY(u, performance.now() / 1000), r: 3, a: 1 });
      },
    };
  })();

  /* =======================================================================
     THE WORLD · one fixed canvas behind the story, driven by story state.
     Sky, stars, aurora ribbons (jagged with friction, smooth with flow),
     1500 particles on three depth layers, notification pings, underwater
     light shafts and bubbles, and the sunrise glow at the end.
     ======================================================================= */
  const World = (() => {
    const cv = $("#world");
    const cx = cv.getContext("2d");
    const N = small ? 600 : 1500;
    const S = { hue: 255, energy: 0.8, chaos: 0.25, flow: 0.2, under: 0, dawn: 0 }; // current, eased
    const T = { ...S };                                                                   // target
    const parts = [], stars = [], pings = [];
    // Glow pools: cyan, magenta and violet, pulled towards the act's hue. Speeds are radians per second.
    const GLOW = [
      { x: 0.22, y: 0.3, r: 0.55, s: 0.05, p: 0, hue: 188 },
      { x: 0.78, y: 0.45, r: 0.6, s: -0.04, p: 2, hue: 315 },
      { x: 0.5, y: 0.78, r: 0.5, s: 0.035, p: 4, hue: 255 },
    ];
    let W = 0, H = 0, lastScroll = scrollY;

    function seed() {
      for (let i = 0; i < N; i++) {
        const z = [0.35, 0.65, 1][i % 3];
        parts.push({ x: Math.random() * W, y: Math.random() * H, z, s: (0.6 + Math.random() * 1.1) * (0.5 + z), ph: Math.random() * 6.283, ring: Math.random() < 0.18, warm: Math.random() < 0.3 });
      }
      for (let i = 0; i < (small ? 70 : 160); i++) {
        stars.push({ x: Math.random(), y: Math.random() * 0.75, r: Math.random() * 1.3 + 0.2, ph: Math.random() * 6.283, sp: 0.5 + Math.random() * 2 });
      }
    }

    function resize() {
      W = innerWidth; H = innerHeight;
      cv.width = Math.round(W * DPR); cv.height = Math.round(H * DPR);
      cx.setTransform(DPR, 0, 0, DPR, 0, 0);
      if (!parts.length) seed();
      if (reduced) draw(0, 0);
    }

    function draw(t, dt) {
      // Ease every state value towards its target (about 1.6 per second)
      const k = reduced ? 1 : clamp(dt * 1.6);
      S.hue = lerpHue(S.hue, T.hue, k);
      for (const key of ["energy", "chaos", "flow", "under", "dawn"]) S[key] = lerp(S[key], T[key], k);
      const { hue, chaos, flow, under, dawn, energy } = S;

      // 1. Sky: indigo night, warming to gold at the horizon as dawn arrives
      cx.globalCompositeOperation = "source-over";
      const g = cx.createLinearGradient(0, 0, 0, H);
      g.addColorStop(0, `hsl(${hue},62%,${5 + dawn * 6}%)`);
      g.addColorStop(0.55, `hsl(${lerpHue(hue, 300, dawn * 0.6)},${50 + dawn * 10}%,${8 + dawn * 10}%)`);
      g.addColorStop(1, `hsl(${lerpHue(hue + 20, 28, dawn)},${55 + dawn * 30}%,${10 + dawn * 20 + under * 5}%)`);
      cx.fillStyle = g;
      cx.fillRect(0, 0, W, H);
      if (under > 0.01) {
        cx.fillStyle = `hsla(192,85%,16%,${under * 0.55})`;
        cx.fillRect(0, 0, W, H);
      }

      // 2. Stars fade with dawn and disappear under water
      const starA = (1 - dawn * 0.85) * (1 - under);
      if (starA > 0.02) {
        cx.fillStyle = "#dfe2ff";
        for (const s of stars) {
          cx.globalAlpha = starA * (0.3 + 0.7 * Math.pow(Math.sin(t * s.sp + s.ph), 2));
          cx.fillRect(s.x * W, s.y * H, s.r, s.r);
        }
        cx.globalAlpha = 1;
      }

      cx.globalCompositeOperation = "lighter";

      // 3. Under water: slow, swaying light shafts from the surface
      if (under > 0.02) {
        for (let i = 0; i < 4; i++) {
          const x = W * (0.12 + i * 0.25) + Math.sin(t * 0.3 + i * 1.7) * 50;
          const sg = cx.createLinearGradient(0, 0, 0, H);
          sg.addColorStop(0, `rgba(170,245,255,${0.11 * under})`);
          sg.addColorStop(1, "rgba(170,245,255,0)");
          cx.fillStyle = sg;
          cx.beginPath();
          cx.moveTo(x - 30, 0); cx.lineTo(x + 34, 0); cx.lineTo(x + 170, H); cx.lineTo(x - 70, H);
          cx.fill();
        }
      }

      // 4. Sunrise glow rising from the bottom of the screen
      if (dawn > 0.02) {
        const rg = cx.createRadialGradient(W * 0.5, H * 1.08, 0, W * 0.5, H * 1.08, H * 0.95);
        rg.addColorStop(0, `rgba(255,190,110,${0.42 * dawn})`);
        rg.addColorStop(0.45, `rgba(255,110,170,${0.16 * dawn})`);
        rg.addColorStop(1, "rgba(255,110,170,0)");
        cx.fillStyle = rg;
        cx.fillRect(0, 0, W, H);
      }

      // 5. Bioluminescent glow: huge, soft pools of light that drift and breathe very slowly.
      //    No lines at all. Friction only cools and dims them; it never makes them move faster.
      const glowA = (1 - under * 0.6) * (0.5 + energy * 0.3) * (1 - chaos * 0.35);
      GLOW.forEach((r, i) => {
        let gh = lerpHue(r.hue, hue, 0.3);
        gh = lerpHue(gh, 338, chaos * 0.4);
        gh = lerpHue(gh, 30 + i * 15, dawn * 0.5);
        const x = W * (r.x + Math.sin(t * r.s + r.p) * 0.07);
        const y = H * (r.y + Math.cos(t * r.s * 0.8 + r.p * 1.3) * 0.05);
        const rad = Math.max(W, H) * r.r * (1 + Math.sin(t * 0.09 + r.p) * 0.06);
        const breathe = 0.75 + 0.25 * Math.sin(t * 0.11 + r.p * 2);
        const gg = cx.createRadialGradient(x, y, 0, x, y, rad);
        gg.addColorStop(0, `hsla(${gh},85%,62%,${(0.07 + flow * 0.07) * glowA * breathe})`);
        gg.addColorStop(1, `hsla(${gh},85%,62%,0)`);
        cx.fillStyle = gg;
        cx.fillRect(0, 0, W, H);
      });
      // 6. Particles: drift with the current, jitter with friction, rise as bubbles under water.
      //    Each depth layer also parallaxes against the page scroll.
      const sp = (0.15 + flow * 1.1) * energy;
      const scrollDy = reduced ? 0 : scrollY - lastScroll;
      lastScroll = scrollY;
      const f60 = dt * 60;
      const cool = `hsla(${lerpHue(hue, 190, flow * 0.6)},90%,74%,`;
      const warm = `hsla(${lerpHue(lerpHue(hue, 320, 0.6), 35, dawn)},95%,72%,`;
      cx.lineWidth = 1;
      for (const p of parts) {
        if (f60) {
          const ang = Math.sin(p.y * 0.004 + t * 0.25 + p.ph * 0.2) * (0.6 - flow * 0.45);
          p.x += (Math.cos(ang) * sp +           (Math.random() - 0.5) * chaos * 1.3) * p.z * f60;
          p.y += (Math.sin(ang) * sp * 0.6 + Math.sin(t * 0.9 + p.ph + p.x * 0.01) * 0.25 * flow +
                      (Math.random() - 0.5) * chaos * 1.3 - under * (0.5 + p.z * 1.4)) * p.z * f60 - scrollDy * p.z * 0.3;
          if (p.x > W + 10) p.x -= W + 20; else if (p.x < -10) p.x += W + 20;
          if (p.y < -10) p.y += H + 20; else if (p.y > H + 10) p.y -= H + 20;
        }
        const a = (0.25 + p.z * 0.55) * (0.6 + 0.4 * Math.sin(t * 1.3 + p.ph));
        if (p.ring && under > 0.3) {
          cx.strokeStyle = `rgba(200,250,255,${a * under})`;
          cx.beginPath(); cx.arc(p.x, p.y, p.s * 2.2, 0, 6.283); cx.stroke();
        } else {
          cx.fillStyle = (p.warm ? warm : cool) + a + ")";
          cx.fillRect(p.x, p.y, p.s, p.s);
        }
      }

      // 7. Friction: notification pings bloom across the sky
      if (!reduced && chaos > 0.55 && Math.random() < dt * 0.9 * chaos) {
        pings.push({ x: Math.random() * W, y: H * (0.1 + Math.random() * 0.75), r: 2, a: 1 });
      }
      cx.lineWidth = 1.6;
      for (let i = pings.length - 1; i >= 0; i--) {
        const q = pings[i];
        q.r += 55 * dt; q.a -= 0.5 * dt;
        if (q.a <= 0) { pings.splice(i, 1); continue; }
        cx.strokeStyle = `rgba(255,61,127,${q.a * 0.8})`;
        cx.beginPath(); cx.arc(q.x, q.y, q.r, 0, 6.283); cx.stroke();
        cx.fillStyle = `rgba(255,140,180,${q.a})`;
        cx.beginPath(); cx.arc(q.x, q.y, 3.5, 0, 6.283); cx.fill();
      }
      cx.globalCompositeOperation = "source-over";
    }

    return {
      S,
      resize,
      draw,
      setTarget(o) { Object.assign(T, o); },
      snap() { Object.assign(S, T); draw(0, 0); },
    };
  })();

  /* =======================================================================
     STORY STATE · each act declares its mood in data-* attributes.
     Scroll position blends between neighbouring acts; the HUD, meter,
     world and sound all read from the same state.
     ======================================================================= */
  const acts = $$("main .act, main .appendix");
  const SCENES = acts.map((el) => {
    const d = el.dataset;
    return {
      el, id: el.id, title: d.title, slides: d.slides.split(",").map(Number), cue: d.cue,
      same: "same" in d,
      word: d.word, phase: d.phase, note: d.note,
      meter: +d.meter, sky: +d.sky, hue: +d.hue, energy: +d.energy,
      chaos: +d.chaos, flow: +d.flow, under: +d.under, dawn: +d.dawn,
    };
  });
  const dots = $$("#dots a");
  const hud = {
    phase: $("#sky-phase"), note: $("#sky-note"), dot: $("#sky-dot"),
    meter: $("#meter"), path: $("#meter-path"), val: $("#meter-val"), word: $("#meter-word"),
  };
  const view = { meter: SCENES[0].meter, sky: 0, meterGoal: SCENES[0].meter, skyGoal: 0, shown: -1 };
  let active = -1;
  let introDone = false;
  let leashMods = {};

  function onScroll() {
    // The act whose top has passed the middle of the screen is "current"
    const ref = innerHeight * 0.5;
    let i = 0, f = 0;
    for (let k = 0; k < acts.length; k++) {
      const r = acts[k].getBoundingClientRect();
      if (r.top <= ref) { i = k; f = clamp((ref - r.top) / r.height); }
    }
    const a = SCENES[i], b = SCENES[Math.min(i + 1, SCENES.length - 1)];
    // Hold each act's mood, then blend into the next over the last 30% of the act
    const m = smooth(clamp((f - 0.7) / 0.3));
    const mix = (key) => lerp(a[key], b[key], m);
    const target = {
      hue: lerpHue(a.hue, b.hue, m), energy: mix("energy"), chaos: mix("chaos"),
      flow: mix("flow"), under: mix("under"), dawn: mix("dawn"),
    };
    // The Flow x Trust switches bend the world (and the meter) while you're in the leash act
    const leashOn = a.id === "leash" && leashMods.word;
    if (leashOn) {
      for (const key of ["energy", "chaos", "flow"]) {
        if (leashMods[key]) target[key] = clamp(target[key] + leashMods[key] * (1 - m), 0, 1.8);
      }
    }
    World.setTarget(target);
    view.meterGoal = leashOn ? lerp(leashMods.meter, b.meter, m) : mix("meter");
    view.skyGoal = mix("sky");
    document.documentElement.style.setProperty("--p", ((i + f) / SCENES.length).toFixed(4));
    if (i !== active) setActive(i);
    if (reduced) { World.snap(); hudFrame(0, 1); }
  }

  // HUD words and meter mood for a scene (the leash act listens to the switches)
  function hudText(s) {
    const duoState = s.id === "leash" && leashMods.word ? leashMods : null;
    hud.phase.textContent = s.phase;
    hud.note.textContent = s.note;
    hud.word.textContent = duoState ? duoState.word : s.word;
    hud.meter.dataset.mood = (duoState ? duoState.hot : s.chaos > 0.6) ? "hot" : s.dawn > 0.6 ? "gold" : "";
  }

  function setActive(i) {
    const first = active === -1;
    const prevCue = first ? null : SCENES[active].cue;
    active = i;
    const s = SCENES[i];
    const dotIdx = SCENES.slice(0, i + 1).filter((x) => !x.same).length - 1;
    dots.forEach((d, k) => (k === dotIdx ? d.setAttribute("aria-current", "step") : d.removeAttribute("aria-current")));
    hudText(s);
    Sound.setMood(s);
    if (!first && introDone && s.cue !== prevCue) Sound.cue(s.cue);
  }

  // Meter line: a smooth swell when flowing, a jagged scribble in white water
  function meterPath(t, chaos, val) {
    const amp = 4 + (val / 100) * 7;
    let d = "";
    for (let x = 0; x <= 120; x += 4) {
      const calm = Math.sin(x * 0.09 - t * 2.2) * amp * (1 - chaos * 0.7);
      const jag = (Math.sin(x * 1.7 + t * 17) * 0.6 + Math.sin(x * 0.63 - t * 9) * 0.4) * 11 * chaos;
      d += (x ? " L" : "M") + x + " " + (17 + calm + jag).toFixed(1);
    }
    return d;
  }

  function hudFrame(t, dt) {
    const k = clamp(dt * 2.5);
    view.meter = lerp(view.meter, view.meterGoal, k);
    view.sky = lerp(view.sky, view.skyGoal, k);
    const shown = Math.round(view.meter);
    if (shown !== view.shown) { hud.val.textContent = shown; view.shown = shown; }
    hud.path.setAttribute("d", meterPath(t, clamp(World.S.chaos), view.meter));
    // The moon (later the sun) travels the sky arc: centre (24,23), radius 20
    const ang = Math.PI * view.sky;
    hud.dot.setAttribute("cx", (24 - 20 * Math.cos(ang)).toFixed(2));
    hud.dot.setAttribute("cy", (23 - 20 * Math.sin(ang)).toFixed(2));
    hud.dot.style.fill = view.sky > 0.8 ? "#ffb35c" : view.sky > 0.55 ? "#ffd6f0" : "#cfd3ff";
  }

  // One animation loop for the world and HUD; paused in hidden tabs and during replay
  const loop = { raf: 0, running: false, last: 0 };
  function frame(now) {
    const t = now / 1000;
    const dt = Math.min(0.05, t - loop.last || 0.016);
    loop.last = t;
    World.draw(t, dt);
    hudFrame(t, dt);
    loop.raf = requestAnimationFrame(frame);
  }
  function startLoop() {
    if (loop.running || reduced || document.hidden) return;
    loop.running = true;
    loop.last = performance.now() / 1000;
    loop.raf = requestAnimationFrame(frame);
  }
  function stopLoop() { loop.running = false; cancelAnimationFrame(loop.raf); }

  /* =======================================================================
     REVEALS · text rises in, numbers count up, tests run, code types itself
     ======================================================================= */
  function countUp(el) {
    if (reduced) return;
    const to = +el.dataset.to, suffix = el.dataset.suffix || "", t0 = performance.now();
    const step = (now) => {
      const k = clamp((now - t0) / 1600);
      el.textContent = Math.round(to * (1 - Math.pow(1 - k, 3))) + suffix;
      if (k < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  }

  function sequence(items, gap, each) {
    if (reduced) { items.forEach((it) => it.classList.add("on")); return; }
    items.forEach((it, k) => setTimeout(() => { it.classList.add("on"); if (each) each(it, k); }, 300 + k * gap));
  }

  function onReveal(el) {
    if (el.classList.contains("count")) countUp(el);
    else if (el.classList.contains("tests")) {
      sequence($$(".t-line", el), 480, (it) => (it.classList.contains("t-pass") ? Sound.tick(0, 0.03) : Sound.bubble(0, 0.025)));
    } else if (el.classList.contains("ghost")) {
      const lines = $$(".g", el);
      sequence(lines, 120, (it, k) => {
        if (k) lines[k - 1].classList.remove("caret");
        it.classList.add("caret");
      });
    }
  }

  let storyStarted = false;
  function startStory() {
    if (storyStarted) return;
    storyStarted = true;
    const targets = $$(".act, .appendix, .calc, .act__coda, .finale, .count, .tests, .ghost");
    if (!("IntersectionObserver" in window)) {
      targets.forEach((el) => { el.classList.add("is-in"); onReveal(el); });
    } else {
      const io = new IntersectionObserver((entries) => {
        for (const e of entries) {
          if (!e.isIntersecting) continue;
          e.target.classList.add("is-in");
          io.unobserve(e.target);
          onReveal(e.target);
        }
      }, { rootMargin: "0px 0px -12% 0px", threshold: 0 });
      targets.forEach((el) => io.observe(el));
    }
    startLoop();
    onScroll();
  }

  // Artwork leans towards the pointer (fine pointers only, never with reduced motion)
  if (!reduced && matchMedia("(hover: hover) and (pointer: fine)").matches) {
    $$("[data-tilt]").forEach((el) => {
      el.addEventListener("pointermove", (e) => {
        const r = el.getBoundingClientRect();
        const x = (e.clientX - r.left) / r.width - 0.5, y = (e.clientY - r.top) / r.height - 0.5;
        el.style.transition = "transform .25s ease-out, box-shadow .6s, opacity 1.1s";
        el.style.setProperty("--ry", (x * 7).toFixed(2) + "deg");
        el.style.setProperty("--rx", (-y * 7).toFixed(2) + "deg");
      });
      el.addEventListener("pointerleave", () => {
        el.style.setProperty("--rx", "0deg");
        el.style.setProperty("--ry", "0deg");
      });
    });
  }

  /* =======================================================================
     SET PIECE · "How long is your paddle?"
     An eight-hour day with n evenly spaced interruptions. Each one costs the
     23-minute average refocus time (or the whole gap, if the gap is shorter).
     ======================================================================= */
  const DAY = 480, REFOCUS = 23;
  const WORDS = ["no", "one", "two", "three", "four"];
  const fmtMin = (m) => {
    m = Math.round(m);
    const h = Math.floor(m / 60), r = m % 60;
    return h ? (r ? `${h} h ${r} min` : `${h} h`) : `${r} min`;
  };

  function paddleModel(n) {
    const segs = [];
    let prev = 0, paddle = 0;
    const edges = Array.from({ length: n }, (_, i) => (DAY * (i + 1)) / (n + 1)).concat(DAY);
    edges.forEach((edge, i) => {
      let start = prev;
      if (i > 0) {
        const rec = Math.min(REFOCUS, edge - prev);
        segs.push({ type: "paddle", a: prev, b: prev + rec });
        paddle += rec;
        start = prev + rec;
      }
      if (edge > start) segs.push({ type: "wave", a: start, b: edge });
      prev = edge;
    });
    const waves = segs.filter((s) => s.type === "wave").map((s) => s.b - s.a);
    const longest = Math.max(0, ...waves);
    const blocks = waves.reduce((sum, w) => sum + Math.floor(w / 120), 0);
    return { segs, paddle, longest, blocks, marks: edges.slice(0, n) };
  }

  const calc = {
    n: $("#calc-n"), out: $("#calc-n-out"), cv: $("#calc-canvas"),
    paddle: $("#calc-paddle"), longest: $("#calc-longest"), blocks: $("#calc-blocks"), text: $("#calc-text"),
  };

  function drawCalc(m) {
    const cx = calc.cv.getContext("2d"), W = 960, H = 150, base = 112;
    cx.clearRect(0, 0, W, H);
    // Hour grid
    cx.strokeStyle = "rgba(255,255,255,.07)";
    cx.lineWidth = 1;
    for (let h = 1; h < 8; h++) { const x = (h * 60 / DAY) * W; cx.beginPath(); cx.moveTo(x, 8); cx.lineTo(x, H - 8); cx.stroke(); }
    for (const s of m.segs) {
      const x0 = (s.a / DAY) * W, x1 = (s.b / DAY) * W, len = s.b - s.a;
      cx.beginPath();
      cx.moveTo(x0, base);
      if (s.type === "wave") {
        // Focus time is a clean swell: the longer the stretch, the bigger the wave
        const hgt = Math.min(92, 14 + len * 0.3), gold = len >= 120;
        for (let x = x0; x <= x1; x += 3) cx.lineTo(x, base - Math.sin(((x - x0) / (x1 - x0 || 1)) * Math.PI) * hgt);
        cx.lineTo(x1, base);
        cx.closePath();
        const g = cx.createLinearGradient(0, base - hgt, 0, base);
        g.addColorStop(0, gold ? "rgba(255,179,92,.55)" : "rgba(79,240,255,.45)");
        g.addColorStop(1, "rgba(79,240,255,0)");
        cx.fillStyle = g;
        cx.fill();
        cx.strokeStyle = gold ? "#ffb35c" : "#4ff0ff";
        cx.lineWidth = 2.5;
        cx.shadowColor = cx.strokeStyle;
        cx.shadowBlur = 10;
        cx.stroke();
        cx.shadowBlur = 0;
        if (gold && x1 - x0 > 90) {
          cx.fillStyle = "#ffd59a";
          cx.font = "600 15px 'JetBrains Mono', monospace";
          cx.textAlign = "center";
          cx.fillText(len >= 240 ? `${Math.floor(len / 120)} × 2 h` : "2 h wave", (x0 + x1) / 2, base - hgt - 8);
        }
      } else {
        // Refocus time is jagged white water
        for (let x = x0; x <= x1; x += 4) cx.lineTo(x, base - 6 - Math.abs(Math.sin(x * 1.3) * 12 + Math.sin(x * 0.37) * 5));
        cx.lineTo(x1, base);
        cx.closePath();
        cx.fillStyle = "rgba(255,61,127,.28)";
        cx.fill();
        cx.strokeStyle = "#ff6f9f";
        cx.lineWidth = 1.6;
        cx.stroke();
      }
    }
    // The pings themselves
    for (const mk of m.marks) {
      const x = (mk / DAY) * W;
      cx.strokeStyle = "rgba(255,61,127,.55)";
      cx.setLineDash([3, 4]);
      cx.beginPath(); cx.moveTo(x, 14); cx.lineTo(x, base); cx.stroke();
      cx.setLineDash([]);
      cx.fillStyle = "#ff3d7f";
      cx.shadowColor = "#ff3d7f";
      cx.shadowBlur = 12;
      cx.beginPath(); cx.arc(x, 12, 5, 0, 6.283); cx.fill();
      cx.shadowBlur = 0;
    }
    // Sea level
    cx.strokeStyle = "rgba(190,185,255,.25)";
    cx.beginPath(); cx.moveTo(0, base + 0.5); cx.lineTo(W, base + 0.5); cx.stroke();
  }

  function updateCalc(fromUser) {
    if (!calc.n) return;
    const n = +calc.n.value, m = paddleModel(n);
    const longestText = m.longest < 120 ? `${Math.round(m.longest)} min` : fmtMin(m.longest);
    calc.out.textContent = n;
    calc.n.setAttribute("aria-valuetext", `${n} interruption${n === 1 ? "" : "s"}`);
    calc.paddle.textContent = fmtMin(m.paddle);
    calc.longest.textContent = longestText;
    calc.blocks.textContent = m.blocks;
    const blockText = m.blocks === 0 ? "so there is no two-hour wave left to catch."
      : m.blocks === 1 ? "so there is room for one two-hour wave."
      : `so there is room for ${WORDS[m.blocks] || m.blocks} two-hour waves.`;
    calc.text.textContent = n === 0
      ? "With no interruptions, nothing goes on finding your way back. The whole day is one long wave, with room for four two-hour blocks of deep work."
      : `With ${n} interruption${n === 1 ? "" : "s"}, about ${fmtMin(m.paddle)} of the day goes on finding your way back. The longest uninterrupted stretch is ${m.longest < 120 ? Math.round(m.longest) + " minutes" : fmtMin(m.longest)}, ${blockText}`;
    drawCalc(m);
    if (fromUser) {
      if (n > calc.last) Sound.ping(0, 0.04); else Sound.bubble(0, 0.05);
    }
    calc.last = n;
  }
  if (calc.n) {
    calc.last = +calc.n.value;
    calc.n.addEventListener("input", () => updateCalc(true));
  }

  /* =======================================================================
     SET PIECE · Flow x Trust. Toggle each and watch the world respond.
     ======================================================================= */
  const duo = { box: $("#duo"), flow: $("#sw-flow"), trust: $("#sw-trust"), out: $("#duo-out"), art: $(".art--leash") };
  // Each state: headline, explanation, and how it bends the world and the Flow meter
  const DUO = {
    governed: ["Governed speed.", "The leash is on, so you paddle out further.", { meter: 80, word: "leashed" }],
    risk: ["Risk.", "All speed, no leash. One wipeout and you're swimming after your board.", { chaos: 0.6, energy: 0.5, meter: 64, word: "no leash", hot: true }],
    drag: ["Drag.", "Safe on the sand, watching other people catch the waves.", { flow: -0.65, energy: -0.5, meter: 22, word: "on the sand" }],
    stuck: ["Stuck.", "No speed and no safety. Just white water.", { chaos: 0.75, flow: -0.7, meter: 8, word: "white water", hot: true }],
  };
  function updateDuo(fromUser) {
    if (!duo.box) return;
    const f = duo.flow.getAttribute("aria-pressed") === "true";
    const tr = duo.trust.getAttribute("aria-pressed") === "true";
    const state = f && tr ? "governed" : f ? "risk" : tr ? "drag" : "stuck";
    const [head, body, mods] = DUO[state];
    duo.box.dataset.state = state;
    const b = document.createElement("b");
    b.textContent = head;
    duo.out.replaceChildren(b, " " + body);
    if (duo.art) {
      duo.art.classList.toggle("no-leash", !tr);
      duo.art.dataset.state = state;
    }
    leashMods = mods;
    if (active >= 0) hudText(SCENES[active]);
    if (fromUser) {
      ({ governed: () => Sound.motif(0, 0.05, false), risk: () => { Sound.ping(0, 0.05); Sound.crash(0.15, 0.12); },
         drag: () => Sound.drop(0, 0.07), stuck: () => Sound.crash(0, 0.14) })[state]();
      onScroll();
    }
  }
  [duo.flow, duo.trust].forEach((btn) => btn && btn.addEventListener("click", () => {
    btn.setAttribute("aria-pressed", String(btn.getAttribute("aria-pressed") !== "true"));
    updateDuo(true);
  }));

  /* =======================================================================
     SET PIECE · pick your Monday move. Remembered on this device only.
     ======================================================================= */
  const MOVE_KEY = "fff-monday-move";
  const MOVES = { 1: "Write the rules down", 2: "Delegate one issue", 3: "Protect the lull" };
  const picks = $$(".move__pick");
  const movesOut = $("#moves-out");
  function setMove(n, fromUser) {
    picks.forEach((btn) => {
      const on = btn.dataset.move === String(n);
      btn.setAttribute("aria-pressed", String(on));
      btn.closest(".move").classList.toggle("is-chosen", on);
    });
    $$(".board-glow").forEach((g) => g.classList.toggle("on", g.dataset.board === String(n)));
    if (movesOut) movesOut.textContent = n ? `Your Monday move: ${MOVES[n]}. Saved on this device, so it's waiting when you come back.` : "";
    store.set(MOVE_KEY, n ? String(n) : null);
    if (fromUser && n) { Sound.chord(0, 0.03, 3); Sound.bubble(0.05); }
  }
  picks.forEach((btn) => btn.addEventListener("click", () =>
    setMove(btn.getAttribute("aria-pressed") === "true" ? 0 : +btn.dataset.move, true)));

  /* =======================================================================
     THEME TOGGLE · light (dawn) / dark (night)
     ======================================================================= */
  const themeBtn = $("#theme-toggle");
  const themeMeta = document.querySelector('meta[name="theme-color"]');
  function setTheme(t, save) {
    document.documentElement.dataset.theme = t;
    const light = t === "light";
    themeBtn.setAttribute("aria-pressed", String(light));
    themeBtn.setAttribute("aria-label", light ? "Switch to dark mode" : "Switch to light mode");
    if (themeMeta) themeMeta.setAttribute("content", light ? "#eaf6fb" : "#06051f");
    if (save) store.set("fff-theme", t);
  }
  setTheme(document.documentElement.dataset.theme === "light" ? "light" : "dark", false);
  themeBtn.addEventListener("click", () =>
    setTheme(document.documentElement.dataset.theme === "light" ? "dark" : "light", true));

  /* =======================================================================
     SOUND TOGGLE
     ======================================================================= */
  const soundBtn = $("#sound-toggle");
  function setSound(on) {
    const ok = on ? Sound.setOn(true) : (Sound.setOn(false), false);
    soundBtn.setAttribute("aria-pressed", String(ok));
    soundBtn.setAttribute("aria-label", ok ? "Sound is on. Turn sound off" : "Sound is off. Turn sound on");
    if (ok && active >= 0) Sound.setMood(SCENES[active]);
    return ok;
  }
  soundBtn.addEventListener("click", () => {
    const on = setSound(soundBtn.getAttribute("aria-pressed") !== "true");
    if (on && introDone && active >= 0) Sound.cue(SCENES[active].cue);
  });

  /* =======================================================================
     COLD OPEN · cue sheet. Text, picture and sound land on the same beats.
     ======================================================================= */
  const intro = $("#intro");
  const introTimers = [];

  function endIntro() {
    if (introDone) return;
    introDone = true;
    introTimers.forEach(clearTimeout);
    try { sessionStorage.setItem("fff-intro", "1"); } catch { /* ignore */ }
    document.body.style.overflow = "";
    if (intro) {
      intro.classList.add("is-done");
      setTimeout(() => { if (IntroFx) IntroFx.stop(); intro.hidden = true; }, 1300);
    }
    startStory();
    // Hand focus to the story so keyboard and screen reader users land at the start
    const h = $("#night-h");
    if (h && intro) { h.setAttribute("tabindex", "-1"); h.focus({ preventScroll: true }); }
  }

  function runIntro(withSound) {
    if (withSound) setSound(true);
    if (reduced) { endIntro(); return; }
    intro.classList.add("is-running");
    const line = $("#intro-line");
    const say = (txt) => {
      line.classList.add("is-swap");
      setTimeout(() => { line.textContent = txt; line.classList.remove("is-swap"); }, 260);
    };
    let chaos = 0.06;
    const ping = () => { chaos = Math.min(0.85, chaos + 0.14); IntroFx.set({ chaos }); IntroFx.ping(); Sound.ping(0, 0.06); };
    const cues = [
      [0, () => { say("Late at night. Finally, a clear run at the problem."); Sound.motif(0, 0.05, false); }],
      [2000, () => { say("Ping. Switch. Ping. Start again."); ping(); }],
      [2350, ping], [2650, ping], [3000, ping], [3250, ping], [3550, ping], [3800, ping],
      [4300, () => { say("Twenty-three minutes to find your way back. Every time."); IntroFx.set({ chaos: 1 }); Sound.crash(0, 0.22); }],
      [6100, () => { say("Then, once in a while, the paddling stops."); IntroFx.set({ chaos: 0, wave: 1 }); Sound.swell(0, 0.2); }],
      [7700, () => {
        intro.classList.add("show-title");
        say("Catch more waves without wiping out.");
        Sound.motif(0, 0.08);
        Sound.chord(0.4, 0.035, 4.5);
      }],
      [9800, endIntro],
    ];
    cues.forEach(([ms, fn]) => introTimers.push(setTimeout(fn, ms)));
  }

  /* =======================================================================
     REPLAY THE TALK · every slide, full screen, with a companion recap and
     optional narration through the browser's own speech voices.
     ======================================================================= */
  const SLIDES = [
    ["From Friction to Flow", "Hi, DDD Brisbane! Brisbane after dark. The Story Bridge glows, a laptop hums, and Coda is asleep on the windowsill, waiting. Today is about how to catch more waves without wiping out. That means flow, it means trust, and it means looking after the human doing the work."],
    ["Typing was never the bottleneck", "When AI coding tools first turned up, the pitch was: code what you were going to code anyway, just faster. But typing was never the bottleneck. Most of a surf session is the paddle out: white water, duck-diving, getting pushed back, paddling again. A workday can feel the same. All paddle, hardly any waves."],
    ["Michelle Sandford", "I'm Michelle Sandford, Azure Developer Engagement Lead at Microsoft ANZ. Surfer, builder, and Coda's human. I help developers go from \"I wonder if\" to \"look what I built\", and Coda, chief morale officer, is the reason I take breaks. We'll look at friction, at flow, at what changed when AI stopped being about typing faster, and at what it asks of us, the humans."],
    ["Interruptions kill focus", "Gloria Mark's research at UC Irvine found it takes around twenty-three minutes, on average, to get back on task after an interruption. A thirty-second interruption can cost you twenty-three minutes. That's not a ping. It's a wave you missed. And nobody measures the paddle."],
    ["It's not speed. It's focus.", "So did AI help with the paddle, or just the ride? In GitHub's research, 73 percent of developers said Copilot helped them stay in the flow, and 87 percent said it preserved mental effort on repetitive tasks. And yes, developers with Copilot built an HTTP server in JavaScript 55 percent faster. But it's not speed. It's focus."],
    ["Flow is the goal", "Flow is when you stop fighting the water and start riding it. No jumping between tools, tabs or contexts: just the outcome. Focus, momentum and confidence, plus one more thing to hold onto: governed speed."],
    ["Speed needs trust", "Flow without trust becomes risk. Trust without flow becomes drag. We need both. Governed speed has a surfing name: the leash. Nobody thinks the leash slows them down. It's the reason you're willing to paddle out into bigger surf. Remember the leash. It's coming back."],
    ["Tasks, not keystrokes", "From autocomplete in 2021, to chat in 2023, to repo-aware in 2024, to an agentic teammate that plans, edits, tests and opens the pull request. It's not faster typing. It's task compression: whole chunks of work, and room to explore an idea before sinking a day into it. Hold on to that word, compression."],
    ["Grow the ambition", "If compression gives you your time back, what do you do with it? Say the business wants ten projects and you've only got the people for two. Now we can do all ten, same team. Some companies will keep two developers out of every five, and I think they'll be out of business in five years. If you want developers to lead squads of agents, invest in training and tokens. Don't shrink the team. Grow the ambition."],
    ["Start from intent", "Coding starts from intent instead of a blank file. Debugging gets a shorter path to root cause. Documentation gets written while the code is still fresh. And collaboration means handing a well-scoped issue to the coding agent, then reviewing its pull request like anyone else's."],
    ["Who did your tests miss?", "For decades, crash-test dummies were built around the average man. The tests passed, just not for everyone. The person on a slow connection. The screen reader user. The weird data from the legacy system. A passing test only covers the people you thought of."],
    ["From stuck to shipped", "An unfamiliar repo and a change I'd been avoiding became one loop: explore, clarify, generate, validate, ship. Copilot explained the code, drafted the change and the tests, and wrote the pull request description. I still owned the architecture, the review, and security. Copilot didn't replace my expertise. It changed where I spend it."],
    ["Write the rules down", "Enough talking. Let's paddle out. A repository instructions file teaches Copilot your stack, conventions, test style and no-go zones once, so it follows them every time. I add the file, ask agent mode for a small, real change, watch it follow the rules, then review the diff like a pull request. Copilot can only follow the rules you write down."],
    ["Guardrails make speed safe", "Surfers don't paddle out because they're fearless. They paddle out because they trust the system that brings them back. Check your gear, swim between the flags, never paddle out alone. In an organisation, that means security, compliance, governance and quality stay on. Copilot is powerful, but it isn't accountable. I am. Why do cars have brakes? So they can go fast."],
    ["Humans make the call", "July 1969. Apollo 11 is descending to the Moon when alarm 1202 fires. Margaret Hamilton's team had built software that shed low-priority work to protect the landing, and a 26-year-old guidance officer, Steve Bales, called Go. Nobody lands on the Moon alone. It took a whole team. Agents can do the work. A human still says Go."],
    ["Rest on purpose", "If a human still says Go, then all day, every day, I'm the one saying Go. AI took the boring work, and the boring work was where my brain rested. Removing friction is great, but it puts more of the responsibility on us to look after our own heads. Don't eat all the dopamine. Copilot gave you back the time. Give some of it back to yourself."],
    ["Three moves for Monday", "Write the rules down. Delegate one issue. Protect the lull. And ask your team two questions: when did you last get two hours of focus, and when did you last take a real break? Responsible adoption creates more value than speed alone."],
    ["Developers with AI", "Sunrise on the river, laptop in the bag, and Coda finally getting that walk. That walk isn't the reward for finishing. It's part of the job now. The future isn't AI replacing developers. It's developers with AI, and teams that are more ambitious, not smaller.     Paddle less. Ride more. Rest between sets. Thank you, DDD Brisbane. You can find everything again at aka.ms/DDDBrisbane."],
        ["Please give me feedback", "If this was useful, please leave feedback at dddbrisbane.com/feedback. Everyone who does goes in the prize draw."],
        ["Thank you to our sponsors", "DDD Brisbane wouldn't happen without its sponsors: Octopus Deploy, Pinch, Umbraco, VALD, Arinco, Everything Open, Seq, SixPivot, Twilio and Vale Partners. Thank you."],
      ].map(([title, text], i) => ({ n: i + 1, title, text, act: i >= 18 ? "Thank you" : (SCENES.find((s) => s.slides.includes(i + 1)) || SCENES[0]).title }));

  const R = {
    dlg: $("#replay"), img: $("#replay-img"), meta: $("#replay-meta"), title: $("#replay-title"),
    text: $("#replay-text"), bar: $("#replay-progress"), prev: $("#r-prev"), play: $("#r-play"),
    next: $("#r-next"), narrate: $("#r-narrate"), voice: $("#r-voice"), recap: $("#r-recap"),
    count: $("#r-count"), close: $("#r-close"), status: $("#r-voice-status"),
  };
  const synth = "speechSynthesis" in window ? window.speechSynthesis : null;
  const rp = { i: 0, playing: false, open: false, timer: 0, raf: 0, t0: 0, dur: 0, ver: 0, opener: null, voices: [] };
  const pad2 = (n) => String(n).padStart(2, "0");
  const slideSrc = (n) => `${BASE}img/slide-${pad2(n)}${innerWidth <= 900 ? "-800" : ""}.webp`;

  // Rank the browser's voices: English first, Australian accents and natural voices preferred
  function rankVoice(v) {
    let s = 0;
    const lang = v.lang.toLowerCase(), name = v.name.toLowerCase();
    if (lang.startsWith("en-au")) s += 40;
    else if (lang.startsWith("en-gb")) s += 26;
    else if (lang.startsWith("en-nz") || lang.startsWith("en-ie")) s += 20;
    else if (lang.startsWith("en-us")) s += 10;
    if (/natural|neural|premium|enhanced|online/.test(name)) s += 30;
    if (/natasha|catherine|karen|libby|sonia|maisie|hollie|jenny|aria|samantha|serena|kate|moira|tessa|fiona|female|zira|hazel|susan/.test(name)) s += 14;
    if (v.localService) s += 2;
    return s;
  }

  function loadVoices() {
    if (!synth) return noVoices();
    const list = synth.getVoices().filter((v) => /^en/i.test(v.lang)).sort((a, b) => rankVoice(b) - rankVoice(a));
    if (!list.length) return noVoices();
    const keep = R.voice.value;
    rp.voices = list;
    R.voice.replaceChildren(...list.map((v, k) => {
      const o = document.createElement("option");
      o.value = String(k);
      o.dataset.name = v.name;
      o.textContent = `${v.name.replace(/^(Microsoft|Google) /, "")} (${v.lang})`;
      return o;
    }));
    const again = $$("option", R.voice).find((o) => o.dataset.name === keep);
    if (again) R.voice.value = again.value;
    R.narrate.disabled = R.voice.disabled = false;
    R.voice.closest("label").hidden = false;
    R.status.textContent = "";
  }
  function noVoices() {
    rp.voices = [];
    R.narrate.checked = false;
    R.narrate.disabled = R.voice.disabled = true;
    // An empty voice picker is just noise, so hide it until the browser offers a voice
    R.voice.closest("label").hidden = true;
    R.status.textContent = "Narration needs a speech voice, and this browser doesn't offer one. The recaps are all here to read.";
  }
  if (synth && "onvoiceschanged" in synth) synth.addEventListener("voiceschanged", loadVoices);

  function setPlayButton() {
    R.play.textContent = rp.playing ? "❚❚" : "▶";
    R.play.setAttribute("aria-label", rp.playing ? "Pause" : "Play");
  }

  function clearSchedule() {
    clearTimeout(rp.timer);
    cancelAnimationFrame(rp.raf);
    rp.ver++;
    if (synth) synth.cancel();
    Sound.duck(false);
  }

  // Progress bar for the current slide
  function tick() {
    const k = rp.dur ? clamp((performance.now() - rp.t0) / rp.dur) : 0;
    R.bar.style.transform = `scaleX(${k.toFixed(4)})`;
    if (rp.playing && k < 1) rp.raf = requestAnimationFrame(tick);
  }

  function schedule() {
    clearSchedule();
    if (!rp.playing) { R.bar.style.transform = "scaleX(0)"; return; }
    const s = SLIDES[rp.i];
    const words = s.text.split(/\s+/).length;
    rp.dur = (words / 2.5 + 3) * 1000;
    rp.t0 = performance.now();
    const advance = () => { if (rp.playing) next(true); };
    const voice = rp.voices[+R.voice.value];
    if (R.narrate.checked && synth && voice) {
      // Narration sets the pace: advance shortly after the voice finishes
      const ver = rp.ver;
      const u = new SpeechSynthesisUtterance(`${s.title}. ${s.text}`.replace(/1202/g, "twelve oh two"));
      u.voice = voice;
      u.lang = voice.lang;
      u.rate = 1;
      u.onstart = () => Sound.duck(true);
      u.onend = () => {
        if (ver !== rp.ver) return;
        Sound.duck(false);
        clearTimeout(rp.timer);
        rp.timer = setTimeout(advance, 900);
      };
      synth.speak(u);
      rp.dur *= 1.8;
      rp.timer = setTimeout(advance, rp.dur); // safety net if the voice never reports back
    } else {
      rp.timer = setTimeout(advance, rp.dur);
    }
    rp.raf = requestAnimationFrame(tick);
  }

  function show(i) {
    rp.i = clamp(i, 0, SLIDES.length - 1);
    const s = SLIDES[rp.i];
    R.img.src = slideSrc(s.n);
    R.img.alt = `Slide ${s.n} of ${SLIDES.length}: ${s.title}`;
    // Restart the slow push-in on every slide
    R.img.style.animation = "none";
    void R.img.offsetWidth;
    R.img.style.animation = "";
    R.meta.textContent = `Slide ${pad2(s.n)} / ${SLIDES.length} · ${s.act}`;
    R.title.textContent = s.title;
    R.text.textContent = s.text;
    R.count.textContent = `${pad2(s.n)} / ${SLIDES.length}`;
    R.prev.disabled = rp.i === 0;
    R.next.disabled = rp.i === SLIDES.length - 1;
    if (rp.i < SLIDES.length - 1) new Image().src = slideSrc(s.n + 1);
    if (!R.narrate.disabled) R.status.textContent = "";
    schedule();
  }

  function next(auto) {
    if (rp.i >= SLIDES.length - 1) {
      if (auto) {
        rp.playing = false;
        setPlayButton();
        clearSchedule();
        R.bar.style.transform = "scaleX(1)";
        R.status.textContent = "That's the whole talk. Thanks for paddling out.";
        Sound.chord(0, 0.04, 4);
      }
      return;
    }
    show(rp.i + 1);
  }

  function openReplay(e) {
    if (rp.open) return;
    rp.open = true;
    rp.opener = (e && e.currentTarget) || document.activeElement;
    stopLoop();
    R.dlg.showModal();
    const root = document.documentElement;
    if (root.requestFullscreen && !document.fullscreenElement) root.requestFullscreen().catch(() => {});
    loadVoices();
    rp.playing = !reduced;
    setPlayButton();
    show(0);
    R.play.focus();
  }

  function closeReplay() {
    if (!rp.open) return;
    rp.open = false;
    rp.playing = false;
    clearSchedule();
    if (R.dlg.open) R.dlg.close();
    if (document.fullscreenElement && document.exitFullscreen) document.exitFullscreen().catch(() => {});
    if (introDone) startLoop();
    if (rp.opener && rp.opener.focus) rp.opener.focus({ preventScroll: true });
  }

  if (R.dlg && typeof R.dlg.showModal === "function") {
    $$("#replay-open, #replay-open-2").forEach((b) => b.addEventListener("click", openReplay));
    R.close.addEventListener("click", closeReplay);
    R.dlg.addEventListener("cancel", (e) => { e.preventDefault(); closeReplay(); });
    R.dlg.addEventListener("close", closeReplay);
    R.prev.addEventListener("click", () => show(rp.i - 1));
    R.next.addEventListener("click", () => next(false));
    R.play.addEventListener("click", () => {
      rp.playing = !rp.playing;
      if (rp.playing && rp.i === SLIDES.length - 1) { setPlayButton(); show(0); return; }
      setPlayButton();
      schedule();
    });
    R.narrate.addEventListener("change", schedule);
    R.voice.addEventListener("change", schedule);
    R.recap.addEventListener("change", () => R.dlg.classList.toggle("no-recap", !R.recap.checked));
    R.dlg.addEventListener("keydown", (e) => {
      const tag = e.target.tagName;
      if (tag === "SELECT" && /Arrow|Page|Home|End/.test(e.key)) return;
      if (e.key === "ArrowRight" || e.key === "PageDown") { e.preventDefault(); next(false); }
      else if (e.key === "ArrowLeft" || e.key === "PageUp") { e.preventDefault(); show(rp.i - 1); }
      else if (e.key === "Home") { e.preventDefault(); show(0); }
      else if (e.key === "End") { e.preventDefault(); show(SLIDES.length - 1); }
      else if (e.key === " " && !/BUTTON|INPUT|SELECT/.test(tag)) { e.preventDefault(); R.play.click(); }
    });
  } else {
    // Very old browsers: no modal dialog support, so hide the replay entry points
    $$("#replay-open, #replay-open-2").forEach((b) => (b.hidden = true));
  }

  /* =======================================================================
     BOOT
     ======================================================================= */
  World.resize();
  updateCalc(false);
  updateDuo(false);
  const savedMove = +store.get(MOVE_KEY) || 0;
  if (MOVES[savedMove]) setMove(savedMove, false);

  let scrollQueued = false;
  addEventListener("scroll", () => {
    if (scrollQueued) return;
    scrollQueued = true;
    requestAnimationFrame(() => { scrollQueued = false; onScroll(); });
  }, { passive: true });
  addEventListener("resize", () => { World.resize(); onScroll(); });

  document.addEventListener("visibilitychange", () => {
    if (document.hidden) {
      stopLoop();
      if (Sound.ctx) Sound.ctx.suspend();
    } else {
      if (introDone && !rp.open) startLoop();
      if (Sound.ctx && Sound.on) Sound.ctx.resume();
    }
  });

  // The cold open plays once per visit, and never when arriving at a deep link
  let seen = false;
  try { seen = sessionStorage.getItem("fff-intro") === "1"; } catch { /* ignore */ }
  // Fit: on desktop, any frame taller than the screen is scaled down (CSS zoom) until it fits on one screen.
  const FZ_MIN = 0.55;
  const fitSections = () => $$("main > section");
  function fit() {
    const root = document.documentElement;
    const secs = fitSections();
    if (innerWidth <= 900) {
      root.classList.remove("fit-on");
      secs.forEach((s) => { s.classList.remove("fit"); s.style.removeProperty("--fz"); s.style.marginBottom = ""; });
      return;
    }
    const vh = innerHeight;
    root.classList.add("fit-on");
    secs.forEach((s) => {
      s.classList.add("fit", "measuring");
      s.style.marginBottom = "";
      s.style.setProperty("--fz", "1");
      const h1 = s.offsetHeight;
      let fz = 1;
      if (h1 > vh) {
        let lo = FZ_MIN, hi = 1;
        fz = FZ_MIN;
        for (let n = 0; n < 8; n++) {
          const mid = (lo + hi) / 2;
          s.style.setProperty("--fz", mid.toFixed(4));
          if (s.offsetHeight * mid <= vh - 1) { fz = mid; lo = mid; } else hi = mid;
        }
        fz = Math.floor(fz * 1000) / 1000;
      }
      s.classList.remove("measuring");
      s.style.setProperty("--fz", String(fz));
      // The scaled box still occupies its unscaled height in layout, so pull the following frame up
      if (fz < 1) s.style.marginBottom = -(s.offsetHeight * (1 - fz)).toFixed(2) + "px";
    });
  }
  let fitTimer = 0;
  const refit = (snap) => {
    clearTimeout(fitTimer);
    fitTimer = setTimeout(() => {
      const y = scrollY;
      const cur = fitSections().find((s) => s.getBoundingClientRect().bottom > innerHeight * 0.5);
      fit();
      if (snap && cur) window.scrollTo({ top: cur.getBoundingClientRect().top + scrollY, behavior: "auto" });
      else window.scrollTo({ top: y, behavior: "auto" });
      onScroll();
    }, 120);
  };
  fit();
  addEventListener("load", () => refit(true));
  addEventListener("resize", () => refit(true));
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => refit(false));
  $$("main img").forEach((im) => { if (!im.complete) im.addEventListener("load", () => refit(false), { once: true }); });

  // Space / arrows / PageUp / PageDown move one frame at a time, landing exactly on each frame's top.
  // A frame still taller than the screen (very small windows) gets evenly spaced extra stops.
  (function pager() {
    const topOf = (el) => el.getBoundingClientRect().top + window.scrollY;
    const stops = () => {
      const view = window.innerHeight;
      const max = document.documentElement.scrollHeight - window.innerHeight;
      const out = [0];
      fitSections().forEach((s) => {
        const top = topOf(s), h = s.getBoundingClientRect().height;
        const n = h > view * 1.04 ? Math.ceil(h / view) : 1;
        const step = n > 1 ? (h - view) / (n - 1) : 0;
        for (let k = 0; k < n; k++) out.push(Math.round(top + k * step));
      });
      out.push(Math.round(max));
      return [...new Set(out.map((v) => Math.min(Math.max(v, 0), max)))].sort((x, y) => x - y);
    };
    const NATIVE = new Set(["BUTTON", "INPUT", "SELECT", "TEXTAREA", "A", "SUMMARY"]);
    document.addEventListener("keydown", (e) => {
      if (!introDone || e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey) return;
      if (document.querySelector("dialog[open]")) return;
      const tag = document.activeElement ? document.activeElement.tagName : "";
      if (NATIVE.has(tag) && (e.key === " " || e.key.startsWith("Arrow"))) return;
      const k = e.key;
      let dir = 0;
      if ((k === " " && !e.shiftKey) || k === "PageDown" || k === "ArrowDown") dir = 1;
      else if ((k === " " && e.shiftKey) || k === "PageUp" || k === "ArrowUp") dir = -1;
      else return;
      const y = window.scrollY, s = stops(), slack = 8;
      const target = dir > 0 ? s.find((v) => v > y + slack) : [...s].reverse().find((v) => v < y - slack);
      if (target === undefined) return;
      e.preventDefault();
      window.scrollTo({ top: target, behavior: reduced ? "auto" : "smooth" });
    });
  })();
  onScroll();
  if (!intro || seen || location.hash || reduced) {
    if (intro) intro.hidden = true;
    introDone = true;
    startStory();
  } else {
    document.body.style.overflow = "hidden";
    IntroFx.start();
    $("#enter-sound").addEventListener("click", () => runIntro(true));
    $("#enter-silent").addEventListener("click", () => runIntro(false));
    $("#intro-skip").addEventListener("click", endIntro);
    intro.addEventListener("keydown", (e) => { if (e.key === "Escape") endIntro(); });
    $("#enter-sound").focus({ preventScroll: true });
  }
})();
