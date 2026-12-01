/* ネオクエスト — 効果音（WebAudioで合成） */
(function () {
  'use strict';
  let ctx = null;
  let master = null;
  let enabled = true;

  function init() {
    if (ctx) {
      if (ctx.state === 'suspended') ctx.resume();
      return;
    }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = 0.35;
    master.connect(ctx.destination);
  }

  function tone(freq, dur, opts) {
    if (!ctx || !enabled) return;
    opts = opts || {};
    const t0 = ctx.currentTime + (opts.delay || 0);
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = opts.type || 'square';
    osc.frequency.setValueAtTime(freq, t0);
    if (opts.to) osc.frequency.exponentialRampToValueAtTime(Math.max(20, opts.to), t0 + dur);
    const v = opts.vol || 0.3;
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(v, t0 + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(g);
    g.connect(master);
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
  }

  function noise(dur, opts) {
    if (!ctx || !enabled) return;
    opts = opts || {};
    const t0 = ctx.currentTime + (opts.delay || 0);
    const len = Math.floor(ctx.sampleRate * dur);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const f = ctx.createBiquadFilter();
    f.type = opts.filter || 'lowpass';
    f.frequency.value = opts.freq || 1200;
    const g = ctx.createGain();
    g.gain.value = opts.vol || 0.4;
    src.connect(f);
    f.connect(g);
    g.connect(master);
    src.start(t0);
  }

  const arp = (notes, step, opts) => notes.forEach((n, i) => tone(n, opts.dur || 0.12, Object.assign({}, opts, { delay: i * step })));

  const SOUNDS = {
    tap: () => tone(880, 0.05, { type: 'square', vol: 0.12 }),
    select: () => { tone(660, 0.06, { vol: 0.15 }); tone(990, 0.08, { vol: 0.15, delay: 0.05 }); },
    hit: () => { noise(0.12, { freq: 1800, vol: 0.5 }); tone(220, 0.1, { type: 'square', to: 80, vol: 0.2 }); },
    crit: () => { noise(0.2, { freq: 3000, vol: 0.6 }); tone(880, 0.15, { type: 'sawtooth', to: 110, vol: 0.25 }); },
    hurt: () => { noise(0.18, { freq: 700, vol: 0.6 }); tone(160, 0.2, { type: 'sawtooth', to: 50, vol: 0.25 }); },
    block: () => tone(1200, 0.08, { type: 'triangle', to: 600, vol: 0.2 }),
    miss: () => tone(600, 0.15, { type: 'sine', to: 1400, vol: 0.15 }),
    heal: () => arp([523, 659, 784, 1046], 0.06, { type: 'triangle', vol: 0.2 }),
    shield: () => arp([392, 523], 0.05, { type: 'triangle', vol: 0.22, dur: 0.15 }),
    magic: () => { tone(300, 0.35, { type: 'sawtooth', to: 1500, vol: 0.12 }); noise(0.3, { freq: 4000, filter: 'highpass', vol: 0.15 }); },
    status: () => tone(300, 0.18, { type: 'sine', to: 200, vol: 0.18 }),
    death: () => { tone(400, 0.4, { type: 'square', to: 40, vol: 0.2 }); noise(0.4, { freq: 500, vol: 0.3 }); },
    coin: () => { tone(1318, 0.06, { type: 'square', vol: 0.12 }); tone(1760, 0.12, { type: 'square', vol: 0.12, delay: 0.06 }); },
    level: () => arp([523, 659, 784, 1046, 1318], 0.08, { type: 'square', vol: 0.15, dur: 0.18 }),
    win: () => arp([523, 523, 523, 659, 784, 1046], 0.09, { type: 'square', vol: 0.15, dur: 0.16 }),
    lose: () => arp([392, 330, 262, 196], 0.18, { type: 'triangle', vol: 0.22, dur: 0.3 }),
    boss: () => { arp([110, 117, 110, 104], 0.18, { type: 'sawtooth', vol: 0.2, dur: 0.25 }); noise(0.8, { freq: 300, vol: 0.3 }); },
    charge: () => tone(200, 0.5, { type: 'sawtooth', to: 600, vol: 0.12 }),
    open: () => arp([392, 523, 659, 784, 1046, 1318], 0.05, { type: 'triangle', vol: 0.2, dur: 0.2 }),
  };

  window.NeoSfx = {
    init,
    play(name) { try { if (SOUNDS[name]) SOUNDS[name](); } catch (e) { /* noop */ } },
    setEnabled(v) { enabled = !!v; },
  };
})();
