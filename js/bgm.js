/* ネオクエスト — BGM（WebAudioによるチップチューン・シーケンサ） */
(function () {
  'use strict';
  const CH = {
    Am: ['A', 'C', 'E'], F: ['F', 'A', 'C'], C: ['C', 'E', 'G'], G: ['G', 'B', 'D'], E: ['E', 'G#', 'B'],
    Em: ['E', 'G', 'B'], D: ['D', 'F#', 'A'], B: ['B', 'D#', 'F#'], Dm: ['D', 'F', 'A'], Bb: ['Bb', 'D', 'F'], A: ['A', 'C#', 'E'],
  };
  // 1トークン＝8分音符。'-'＝伸ばす、'.'＝休符
  const SONGS = {
    title: {
      bpm: 84, chords: 'Am F C G Am F E E', arp: true, drums: '',
      lead: 'E5 - - - C5 - D5 E5 | F5 - E5 - D5 - C5 - | E5 - - - G5 - - - | D5 - - - - - . . | E5 - - - C5 - D5 E5 | F5 - A5 - G5 - F5 - | E5 - - - G#5 - B5 - | B5 - - - - - . .',
      bass: 'half',
    },
    map: {
      bpm: 112, chords: 'C G Am F C G F G', drums: 'k . h . s . h .',
      lead: 'G4 - C5 - E5 - D5 C5 | D5 - - - B4 - G4 - | C5 - E5 - A5 - G5 E5 | F5 - - - - - E5 F5 | G5 - E5 - C5 - E5 G5 | D5 - - - B4 - D5 - | C5 - A4 - F5 - E5 D5 | D5 - - - - - . .',
      bass: 'walk',
    },
    battle: {
      bpm: 150, chords: 'Em Em C D Em Em C B', drums: 'k h s h k k s h',
      lead: 'E5 - B4 - E5 - G5 - | F#5 - E5 - D5 - B4 - | C5 - E5 - G5 - E5 - | F#5 - - - A5 - F#5 - | E5 - B4 - E5 - G5 - | B5 - A5 - G5 - F#5 - | G5 - E5 - C5 - E5 - | D#5 - - - B4 - - -',
      bass: 'drive',
    },
    boss: {
      bpm: 162, chords: 'Dm Dm Bb A Dm Dm Bb A', drums: 'k h s h k k s s',
      lead: 'D5 - F5 - E5 - D5 - | C#5 - - - A4 - - - | D5 - F5 - G5 - F5 - | E5 - - - C#5 - E5 - | A5 - G5 - F5 - E5 - | F5 - E5 - D5 - C#5 - | D5 - - - Bb4 - D5 - | A4 - - - - - - -',
      bass: 'drive',
    },
  };

  const SEMI = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
  function midi(n) {
    const m = /^([A-G])(#|b)?(\d)?$/.exec(n);
    if (!m) return null;
    return 12 * ((m[3] ? +m[3] : 4) + 1) + SEMI[m[1]] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0);
  }
  const hz = (m) => 440 * Math.pow(2, (m - 69) / 12);

  // 曲データを「ステップごとのイベント」に展開
  function compile(song) {
    const chords = song.chords.split(' ');
    const steps = chords.length * 8;
    const ev = Array.from({ length: steps }, () => []);
    // メロディ
    const toks = song.lead.replace(/\|/g, ' ').split(/\s+/).filter(Boolean);
    for (let i = 0; i < toks.length; i++) {
      const t = toks[i];
      if (t === '-' || t === '.') continue;
      let len = 1;
      while (toks[i + len] === '-') len++;
      ev[i].push({ ch: 'lead', m: midi(t), len });
    }
    chords.forEach((c, bar) => {
      const tones = CH[c].map((n) => midi(n + '3'));
      const root = midi(CH[c][0] + '2');
      const fifth = midi(CH[c][2] + '2');
      for (let k = 0; k < 8; k++) {
        const s = bar * 8 + k;
        if (song.bass === 'half' && k % 4 === 0) ev[s].push({ ch: 'bass', m: root, len: 4 });
        if (song.bass === 'walk' && k % 2 === 0) ev[s].push({ ch: 'bass', m: k % 4 === 0 ? root : fifth + (fifth < root ? 12 : 0), len: 2 });
        if (song.bass === 'drive') ev[s].push({ ch: 'bass', m: root + (k % 2 ? 12 : 0), len: 1 });
        if (song.arp) {
          const seq = [0, 1, 2, 1, 0, 1, 2, 1];
          ev[s].push({ ch: 'arp', m: tones[seq[k]] + 12, len: 1 });
        }
      }
      if (song.drums) song.drums.split(' ').forEach((d, k) => { if (d !== '.') ev[bar * 8 + k].push({ ch: d }); });
    });
    return { ev, steps, dur: 60 / song.bpm / 2 };
  }
  const COMPILED = {};
  Object.keys(SONGS).forEach((k) => { COMPILED[k] = compile(SONGS[k]); });

  let ctx = null, out = null, pulse25 = null, pulse12 = null, noiseBuf = null;
  let enabled = true, want = null, cur = null, step = 0, nextT = 0, timer = null, songGain = null;

  function wave(duty) {
    const n = 32, re = new Float32Array(n), im = new Float32Array(n);
    for (let i = 1; i < n; i++) re[i] = (2 / (i * Math.PI)) * Math.sin(i * Math.PI * duty);
    return ctx.createPeriodicWave(re, im);
  }

  function init() {
    if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    ctx = new AC();
    out = ctx.createGain();
    out.gain.value = 0.22;
    out.connect(ctx.destination);
    pulse25 = wave(0.25);
    pulse12 = wave(0.125);
    noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 0.5, ctx.sampleRate);
    const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    if (want) start(want);
  }

  function note(dest, t, m, len, kind) {
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    if (kind === 'bass') o.type = 'triangle';
    else o.setPeriodicWave(kind === 'arp' ? pulse12 : pulse25);
    o.frequency.setValueAtTime(hz(m), t);
    const v = kind === 'bass' ? 0.5 : kind === 'arp' ? 0.12 : 0.26;
    const end = t + len * 0.98;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(v, t + 0.008);
    g.gain.setValueAtTime(v, Math.max(t + 0.01, end - 0.05));
    if (kind === 'lead') g.gain.linearRampToValueAtTime(v * 0.6, Math.max(t + 0.02, end - 0.04));
    g.gain.linearRampToValueAtTime(0.0001, end);
    o.connect(g); g.connect(dest);
    o.start(t); o.stop(end + 0.02);
  }

  function drum(dest, t, k) {
    if (k === 'k') {
      const o = ctx.createOscillator(), g = ctx.createGain();
      o.type = 'sine';
      o.frequency.setValueAtTime(140, t);
      o.frequency.exponentialRampToValueAtTime(40, t + 0.12);
      g.gain.setValueAtTime(0.7, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.14);
      o.connect(g); g.connect(dest); o.start(t); o.stop(t + 0.16);
      return;
    }
    const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
    s.buffer = noiseBuf;
    f.type = 'highpass';
    f.frequency.value = k === 'h' ? 7000 : 1800;
    const len = k === 'h' ? 0.04 : 0.12;
    g.gain.setValueAtTime(k === 'h' ? 0.18 : 0.4, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + len);
    s.connect(f); f.connect(g); g.connect(dest);
    s.start(t, Math.random() * 0.3); s.stop(t + len + 0.01);
  }

  function tick() {
    if (!ctx || !cur) return;
    const song = COMPILED[cur];
    while (nextT < ctx.currentTime + 0.25) {
      song.ev[step].forEach((e) => {
        if (e.ch === 'lead' || e.ch === 'bass' || e.ch === 'arp') note(songGain, nextT, e.m, e.len * song.dur, e.ch);
        else drum(songGain, nextT, e.ch);
      });
      nextT += song.dur;
      step = (step + 1) % song.steps;
    }
  }

  function stop() {
    if (timer) clearInterval(timer);
    timer = null;
    if (songGain && ctx) {
      const g = songGain;
      g.gain.setValueAtTime(g.gain.value, ctx.currentTime);
      g.gain.linearRampToValueAtTime(0.0001, ctx.currentTime + 0.25);
      setTimeout(() => g.disconnect(), 400);
    }
    songGain = null;
    cur = null;
  }

  function start(name) {
    stop();
    if (!ctx || !enabled || !COMPILED[name]) return;
    cur = name;
    songGain = ctx.createGain();
    songGain.connect(out);
    step = 0;
    nextT = ctx.currentTime + 0.08;
    tick();
    timer = setInterval(tick, 60);
  }

  window.NeoBgm = {
    init,
    play(name) {
      if (want === name && cur === name) return;
      want = name;
      if (ctx && enabled) start(name);
      else if (!COMPILED[name]) stop();
    },
    setEnabled(v) {
      enabled = !!v;
      if (!enabled) stop();
      else if (ctx && want) start(want);
    },
    pause() { if (ctx && ctx.state === 'running') ctx.suspend(); },
    resume() { if (ctx && ctx.state === 'suspended' && enabled) ctx.resume(); },
  };
})();
