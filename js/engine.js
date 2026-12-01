/* ネオクエスト — ゲームロジック（DOM非依存） */
(function (root) {
  'use strict';
  const D = root.NeoData || require('./data.js');
  const { CLASSES, SKILLS, RELICS, ITEMS, ENEMIES, ENCOUNTERS } = D;

  const MAX_FLOOR = 15;
  const BOSS_FLOORS = [5, 10, 15];
  const MAX_SKILLS = 6;

  // ───────── 乱数
  let rnd = Math.random;
  const R = {
    set(f) { rnd = f; },
    f: () => rnd(),
    int: (a, b) => a + Math.floor(rnd() * (b - a + 1)),
    pick: (arr) => arr[Math.floor(rnd() * arr.length)],
    chance: (p) => rnd() < p,
    shuffle(arr) {
      const a = arr.slice();
      for (let i = a.length - 1; i > 0; i--) {
        const j = Math.floor(rnd() * (i + 1));
        [a[i], a[j]] = [a[j], a[i]];
      }
      return a;
    },
    weighted(list, wf) {
      const total = list.reduce((s, x) => s + wf(x), 0);
      let r = rnd() * total;
      for (const x of list) { r -= wf(x); if (r <= 0) return x; }
      return list[list.length - 1];
    },
  };

  const tierOf = (floor) => (floor <= 5 ? 1 : floor <= 10 ? 2 : 3);
  const tierStart = (tier) => (tier - 1) * 5 + 1;
  const xpNeed = (lv) => 12 + (lv - 1) * 9;
  const has = (run, id) => run.relics.includes(id);

  // ───────── ラン（1回の挑戦）
  function newRun(clsId, meta, asc) {
    const c = CLASSES[clsId];
    const up = (meta && meta.upgrades) || {};
    const run = {
      v: 1,
      cls: clsId,
      asc: asc || 0,
      floor: 0,
      level: 1,
      xp: 0,
      gold: 30 + 25 * (up.gold || 0),
      base: {
        maxHp: c.hp + 8 * (up.hp || 0),
        maxMp: c.mp,
        atk: c.atk + (up.power || 0),
        mag: c.mag + (up.power || 0),
        def: c.def,
        crit: c.crit,
      },
      hp: 0,
      skills: c.skills.slice(),
      items: { potion: 1 + (up.potion || 0) },
      relics: [],
      xpBonus: 0.1 * (up.xp || 0),
      phoenixUsed: false,
      kills: 0,
      turns: 0,
      dmgDealt: 0,
      choices: null,
      room: null, // 進行中の部屋
      pendingLevel: 0,
      pendingRelics: null,
      history: [],
      seed: Date.now(),
    };
    run.hp = run.base.maxHp;
    if (up.relic) gainRelic(run, R.pick(relicPool(run)));
    run.choices = genChoices(run, 1);
    return run;
  }

  function relicPool(run) {
    return Object.keys(RELICS).filter((id) => !run.relics.includes(id));
  }
  function randomRelics(run, n) {
    return R.shuffle(relicPool(run)).slice(0, n);
  }
  function gainRelic(run, id) {
    if (!id || run.relics.includes(id)) return;
    run.relics.push(id);
    const st = RELICS[id].stat;
    if (st) {
      for (const k in st) run.base[k] += st[k];
      if (st.maxHp) run.hp += st.maxHp;
    }
  }
  function addItem(run, id, n) {
    run.items[id] = (run.items[id] || 0) + (n || 1);
  }
  function healRun(run, amt) {
    const before = run.hp;
    run.hp = Math.min(run.base.maxHp, run.hp + Math.round(amt));
    return run.hp - before;
  }

  // ───────── 部屋の選択肢
  function genChoices(run, floor) {
    if (BOSS_FLOORS.includes(floor)) return ['boss'];
    if (floor === 1) return ['battle'];
    if (floor === 2) return R.shuffle(['battle', 'event', 'treasure']);
    const weights = { battle: 36, elite: floor >= 3 ? 14 : 0, event: 20, treasure: 9, shop: floor >= 3 ? 11 : 0, rest: 10 };
    const out = [];
    const preBoss = BOSS_FLOORS.includes(floor + 1);
    if (preBoss) out.push('rest');
    let guard = 0;
    while (out.length < 3 && guard++ < 50) {
      const keys = Object.keys(weights).filter((k) => weights[k] > 0);
      const k = R.weighted(keys, (x) => weights[x]);
      if (k !== 'battle' && out.includes(k)) continue;
      if (k === 'battle' && out.filter((x) => x === 'battle').length >= 2) continue;
      out.push(k);
    }
    return R.shuffle(out);
  }

  // 次の階層へ（部屋を選んだ時）
  function enterRoom(run, type) {
    run.floor += 1;
    run.room = { type: type, floor: run.floor };
    if (type === 'battle' || type === 'elite' || type === 'boss') {
      run.room.group = pickEncounter(run, type);
    } else if (type === 'event') {
      run.room.event = pickEvent(run);
    } else if (type === 'shop') {
      run.room.shop = genShop(run);
    } else if (type === 'treasure') {
      run.room.treasure = genTreasure(run);
    }
    run.history.push(type);
    return run.room;
  }

  function finishRoom(run) {
    run.room = null;
    if (run.floor >= MAX_FLOOR) { run.choices = null; return; }
    run.choices = genChoices(run, run.floor + 1);
  }

  function pickEncounter(run, type) {
    const tier = tierOf(run.floor);
    const enc = ENCOUNTERS[tier];
    if (type === 'boss') return enc.boss.slice();
    if (type === 'elite') return R.pick(enc.elite).slice();
    if (tier === 1 && run.floor <= 2) return R.pick(enc.easy).slice();
    return R.pick(enc.battle).slice();
  }

  // ───────── 戦闘
  let uid = 1;
  function makeEnemy(id, floor, asc) {
    const t = ENEMIES[id];
    const off = t.boss ? 0 : Math.max(0, floor - tierStart(t.tier));
    const hpMul = (1 + 0.09 * off) * (1 + 0.12 * (asc || 0));
    const atkMul = (1 + 0.05 * off) * (1 + 0.08 * (asc || 0));
    const hp = Math.round(t.hp * hpMul);
    return {
      uid: uid++,
      id: id,
      name: t.name,
      icon: t.icon,
      boss: !!t.boss,
      elite: !!t.elite,
      hp: hp,
      maxHp: hp,
      atk: Math.round(t.atk * atkMul),
      def: t.def + (asc >= 3 ? 1 : 0),
      pw: atkMul,
      shield: 0,
      st: Object.assign({}, t.st || {}),
      regenPow: t.regenPow ? Math.round(t.regenPow * hpMul) : 0,
      burnPow: 0,
      moveIdx: 0,
      last: [],
      charged: false,
      intent: null,
      alive: true,
    };
  }

  function newBattle(run) {
    const room = run.room;
    const kind = room.type;
    const enemies = room.group.map((id) => makeEnemy(id, run.floor, run.asc));
    const p = {
      isP: true,
      name: CLASSES[run.cls].name,
      hp: run.hp,
      maxHp: run.base.maxHp,
      mp: run.base.maxMp,
      maxMp: run.base.maxMp,
      atk: run.base.atk,
      mag: run.base.mag,
      def: run.base.def,
      crit: run.base.crit,
      shield: 0,
      st: {},
      burnPow: 0,
      regenPow: 0,
    };
    const b = { run, kind, enemies, p, turn: 0, over: false, won: false, fled: false, events: [], target: 0, goldStolen: 0 };
    enemies.forEach((e, i) => (e.idx = i));
    if (has(run, 'crown')) enemies.forEach((e) => (e.st.vuln = (e.st.vuln || 0) + 2));
    if (has(run, 'cloak')) p.st.evade = 1;
    startRound(b);
    b.events = [];
    return b;
  }

  function emit(b, ev) {
    ev.snap = snapshot(b);
    b.events.push(ev);
  }
  const ref = (u) => (u.isP ? 'p' : u.idx);

  function snapshot(b) {
    return {
      turn: b.turn,
      p: { hp: b.p.hp, maxHp: b.p.maxHp, mp: b.p.mp, maxMp: b.p.maxMp, shield: b.p.shield, st: Object.assign({}, b.p.st) },
      en: b.enemies.map((e) => ({ hp: e.hp, maxHp: e.maxHp, shield: e.shield, st: Object.assign({}, e.st), alive: e.alive, intent: e.alive ? intentInfo(b, e) : null })),
    };
  }

  const alive = (b) => b.enemies.filter((e) => e.alive);

  function critRate(b) { return b.p.crit / 100; }

  function dealDamage(b, src, tgt, raw, opts) {
    opts = opts || {};
    if (!tgt.alive && !tgt.isP) return 0;
    if (opts.isAttack && tgt.st.evade > 0) {
      tgt.st.evade -= 1;
      if (!tgt.st.evade) delete tgt.st.evade;
      emit(b, { type: 'miss', tgt: ref(tgt) });
      return 0;
    }
    let dmg = raw - (opts.noDef ? 0 : tgt.def);
    dmg = Math.max(1, dmg);
    if (src && src.st.weak) dmg *= 0.75;
    if (tgt.st.vuln) dmg *= 1.5;
    const run = b.run;
    if (src && src.isP) {
      if (has(run, 'axe')) dmg *= 1.25;
      if (has(run, 'mask') && src.hp <= src.maxHp / 2) dmg *= 1.3;
    }
    if (tgt.isP && has(run, 'axe')) dmg *= 1.15;
    if (opts.crit) dmg *= 1.6;
    if (!opts.noVar) dmg *= 0.9 + R.f() * 0.2;
    dmg = Math.max(1, Math.round(dmg));
    const absorbed = Math.min(tgt.shield, dmg);
    tgt.shield -= absorbed;
    const loss = dmg - absorbed;
    tgt.hp -= loss;
    if (src && src.isP) run.dmgDealt += loss;
    emit(b, { type: 'hit', tgt: ref(tgt), amount: dmg, loss: loss, crit: !!opts.crit, blocked: absorbed > 0 && loss === 0, dot: opts.dot });
    // 吸血の牙
    if (src && src.isP && opts.isAttack && has(run, 'fang')) healUnit(b, src, 2, true);
    // 反撃
    if (opts.isAttack && src && src.alive !== false && src.hp > 0) {
      let th = tgt.st.thorns || 0;
      if (tgt.isP && has(run, 'thorn')) th += 3;
      if (th > 0) dealDamage(b, null, src, th, { noDef: true, noVar: true, thorns: true });
    }
    checkDeath(b, tgt);
    return loss;
  }

  function checkDeath(b, u) {
    if (u.hp > 0) return;
    if (u.isP) {
      if (has(b.run, 'phoenix') && !b.run.phoenixUsed) {
        b.run.phoenixUsed = true;
        u.hp = Math.round(u.maxHp * 0.5);
        emit(b, { type: 'revive', tgt: 'p', text: '不死鳥の羽が燃え上がり、蘇った！' });
        return;
      }
      u.hp = 0;
      return;
    }
    if (!u.alive) return;
    u.hp = 0;
    u.alive = false;
    u.shield = 0;
    b.run.kills += 1;
    emit(b, { type: 'death', tgt: u.idx, text: `${u.name}を倒した！` });
    if (b.target === u.idx) {
      const a = alive(b)[0];
      if (a) b.target = a.idx;
    }
  }

  function healUnit(b, u, amt, quiet) {
    amt = Math.round(amt);
    const before = u.hp;
    u.hp = Math.min(u.maxHp, u.hp + amt);
    const got = u.hp - before;
    if (got > 0 || !quiet) emit(b, { type: 'heal', tgt: ref(u), amount: got });
    return got;
  }

  function applyStatus(b, u, k, n, pow) {
    if (!u.isP && !u.alive) return;
    if (u.boss && k === 'stun') {
      emit(b, { type: 'status', tgt: ref(u), k: k, n: 0, text: '無効' });
      return;
    }
    u.st[k] = (u.st[k] || 0) + n;
    if (k === 'burn') u.burnPow = Math.max(u.burnPow || 0, pow || 4);
    emit(b, { type: 'status', tgt: ref(u), k: k, n: n });
  }

  const DEBUFFS = ['poison', 'burn', 'stun', 'weak', 'vuln'];
  function cleanse(u) { DEBUFFS.forEach((k) => delete u.st[k]); }

  // ターン開始時の継続効果
  function tickStart(b, u) {
    if (u.st.regen > 0 && u.regenPow) {
      healUnit(b, u, u.regenPow, true);
    }
    if (u.st.poison > 0) {
      dealDamage(b, null, u, u.st.poison, { noDef: true, noVar: true, dot: 'poison' });
      u.st.poison -= 1;
      if (!u.st.poison) delete u.st.poison;
    }
    if ((u.isP || u.alive) && u.hp > 0 && u.st.burn > 0) {
      dealDamage(b, null, u, u.burnPow || 4, { noDef: true, noVar: true, dot: 'burn' });
      u.st.burn -= 1;
      if (!u.st.burn) delete u.st.burn;
    }
  }
  function tickEnd(u) {
    ['weak', 'vuln'].forEach((k) => {
      if (u.st[k] > 0) { u.st[k] -= 1; if (!u.st[k]) delete u.st[k]; }
    });
  }

  function startRound(b) {
    b.turn += 1;
    b.run.turns += 1;
    const p = b.p;
    p.shield = 0;
    if (b.turn === 1 && has(b.run, 'amulet')) p.shield += 14;
    if (b.turn > 1) p.mp = Math.min(p.maxMp, p.mp + 3 + (has(b.run, 'stone') ? 2 : 0));
    if (has(b.run, 'hourglass') && b.turn % 3 === 0) p.mp = Math.min(p.maxMp, p.mp + 8);
    tickStart(b, p);
    if (p.hp <= 0) { checkDeath(b, p); }
    if (p.hp <= 0) { b.over = true; b.won = false; return; }
    alive(b).forEach((e) => chooseIntent(b, e));
    emit(b, { type: 'round' });
  }

  function chooseIntent(b, e) {
    const t = ENEMIES[e.id];
    if (e.charged) {
      e.intent = t.release || A2(2.5);
      return;
    }
    if (t.seq) {
      e.intent = t.seq[e.moveIdx % t.seq.length];
      e.moveIdx++;
      return;
    }
    let cands = t.moves.filter((m) => {
      if (m.t === 'heal') return alive(b).some((x) => x.hp < x.maxHp * 0.7);
      if (m.t === 'summon') return alive(b).length < 4;
      return true;
    });
    // 同じ行動の3連続を避ける
    if (e.last.length >= 2 && e.last[0] === e.last[1]) {
      const alt = cands.filter((m) => m !== e.last[0]);
      if (alt.length) cands = alt;
    }
    const m = R.weighted(cands, (x) => x.w || 1);
    e.last.unshift(m);
    e.last.length = Math.min(e.last.length, 2);
    e.intent = m;
  }
  function A2(p) { return { t: 'atk', p: p, name: '渾身の一撃' }; }

  function enemyRaw(e, m) { return e.atk * m.p + (e.st.str || 0); }

  function previewDmg(b, e, m) {
    let d = Math.max(1, enemyRaw(e, m) - b.p.def);
    if (e.st.weak) d *= 0.75;
    if (b.p.st.vuln) d *= 1.5;
    if (has(b.run, 'axe')) d *= 1.15;
    return Math.max(1, Math.round(d));
  }

  function intentInfo(b, e) {
    const m = e.intent;
    if (!m) return null;
    const out = { name: m.name || '', kind: m.t, icon: '❔', text: '' };
    switch (m.t) {
      case 'atk': {
        const d = previewDmg(b, e, m);
        out.icon = m.p >= 2 ? '☄️' : '⚔️';
        out.text = m.h > 1 ? `${d}×${m.h}` : `${d}`;
        if (m.st) out.icon2 = '🌀';
        out.danger = d * (m.h || 1) >= b.p.maxHp * 0.25;
        break;
      }
      case 'block': out.icon = '🛡️'; out.text = ''; if (m.self) out.icon2 = '💪'; break;
      case 'buff': out.icon = '💪'; break;
      case 'debuff': out.icon = '🌀'; break;
      case 'heal': out.icon = '💚'; break;
      case 'charge': out.icon = '⚡'; out.text = '溜め'; break;
      case 'summon': out.icon = '📯'; break;
    }
    return out;
  }

  function enemyAct(b, e) {
    const m = e.intent;
    const p = b.p;
    if (!m) return;
    emit(b, { type: 'act', who: e.idx, name: m.name || '' });
    switch (m.t) {
      case 'atk': {
        const hits = m.h || 1;
        for (let i = 0; i < hits; i++) {
          if (p.hp <= 0 || !e.alive) break;
          const loss = dealDamage(b, e, p, enemyRaw(e, m), { isAttack: true });
          if (m.drain && loss > 0 && e.alive) healUnit(b, e, loss * m.drain);
        }
        if (m.st && p.hp > 0) m.st.forEach(([k, n]) => applyStatus(b, p, k, n, k === 'burn' ? Math.round(3 + e.atk * 0.3) : 0));
        if (e.charged && m === ENEMIES[e.id].release) e.charged = false;
        break;
      }
      case 'block':
        e.shield += Math.round(m.v * e.pw);
        emit(b, { type: 'shield', tgt: e.idx, amount: Math.round(m.v * e.pw) });
        break;
      case 'buff': {
        const tg = m.all ? alive(b) : [e];
        tg.forEach((x) => applyStatus(b, x, 'str', m.v));
        break;
      }
      case 'debuff':
        m.st.forEach(([k, n]) => applyStatus(b, p, k, n, k === 'burn' ? Math.round(3 + e.atk * 0.3) : 0));
        break;
      case 'heal': {
        const tg = alive(b).sort((x, y) => x.hp / x.maxHp - y.hp / y.maxHp)[0];
        if (tg) healUnit(b, tg, m.v * e.pw);
        break;
      }
      case 'charge':
        e.charged = true;
        emit(b, { type: 'log', text: `${e.name}は力を溜めている！` });
        break;
      case 'summon': {
        if (alive(b).length < 4) {
          const ne = makeEnemy(m.id, b.run.floor, b.run.asc);
          ne.idx = b.enemies.length;
          ne.summoned = true;
          b.enemies.push(ne);
          chooseIntent(b, ne);
          ne.intent = null; // 召喚ターンは行動しない
          emit(b, { type: 'summon', tgt: ne.idx, text: `${ne.name}が現れた！` });
        }
        break;
      }
    }
    if (m.self) m.self.forEach(([k, n]) => applyStatus(b, e, k, n));
  }

  // ───────── プレイヤー行動
  function canUse(b, action) {
    if (b.over) return false;
    if (action.type === 'skill') {
      const sk = SKILLS[action.id];
      return !!sk && b.p.mp >= sk.mp;
    }
    if (action.type === 'item') return (b.run.items[action.id] || 0) > 0;
    if (action.type === 'flee') return b.kind === 'battle';
    return true;
  }

  function targetOf(b, idx) {
    const e = b.enemies[idx];
    if (e && e.alive) return e;
    return alive(b)[0];
  }

  function performAttack(b, def, tidx) {
    const p = b.p;
    let targets;
    if (def.target === 'all') targets = alive(b);
    else if (def.target === 'one') targets = [targetOf(b, tidx)].filter(Boolean);
    else targets = [];
    const hits = def.hits || 1;
    const statVal = def.stat === 'mag' ? p.mag : p.atk + (p.st.str || 0);
    const burnPow = Math.round(2 + p.mag * 0.3);
    const ringed = new Set();
    const hitOnce = (tgt) => {
      if (!tgt || !tgt.alive) return;
      let raw = statVal * def.mult;
      if (def.fromShield) raw += p.shield * def.fromShield;
      if (def.execute && tgt.hp / tgt.maxHp <= def.execute.below) raw *= def.execute.mult;
      const crit = def.crit === 'always' || R.chance(critRate(b));
      const loss = dealDamage(b, p, tgt, raw, { isAttack: true, crit: crit });
      if (def.drain && loss > 0) healUnit(b, p, loss * def.drain);
      if (tgt.alive && def.status) def.status.forEach(([k, n, ch]) => { if (ch === undefined || R.chance(ch)) applyStatus(b, tgt, k, n, burnPow); });
      if (tgt.alive && def.isSkill && has(b.run, 'ring') && !ringed.has(tgt)) { ringed.add(tgt); applyStatus(b, tgt, 'burn', 2, burnPow); }
      if (tgt.alive && def.basic && has(b.run, 'vial')) applyStatus(b, tgt, 'poison', 2);
    };
    if (def.target === 'random') {
      for (let i = 0; i < hits; i++) {
        const a = alive(b);
        if (!a.length) break;
        hitOnce(R.pick(a));
      }
    } else {
      for (const tgt of targets) for (let i = 0; i < hits; i++) hitOnce(tgt);
    }
  }

  function doPlayer(b, action) {
    const p = b.p;
    const run = b.run;
    if (action.type === 'attack') {
      emit(b, { type: 'act', who: 'p', name: 'こうげき', icon: '⚔️' });
      performAttack(b, { target: 'one', stat: 'atk', mult: 1, basic: true }, action.target);
      p.mp = Math.min(p.maxMp, p.mp + 2);
      emit(b, { type: 'mp' });
    } else if (action.type === 'defend') {
      emit(b, { type: 'act', who: 'p', name: 'ぼうぎょ', icon: '🛡️' });
      const s = 8 + p.def * 3;
      p.shield += s;
      emit(b, { type: 'shield', tgt: 'p', amount: s });
      p.mp = Math.min(p.maxMp, p.mp + 4);
      emit(b, { type: 'mp' });
    } else if (action.type === 'skill') {
      const sk = SKILLS[action.id];
      p.mp -= sk.mp;
      emit(b, { type: 'act', who: 'p', name: sk.name, icon: sk.icon });
      if (sk.mult) performAttack(b, Object.assign({ isSkill: true }, sk), action.target);
      else if (sk.status) {
        const tg = sk.target === 'all' ? alive(b) : [targetOf(b, action.target)].filter(Boolean);
        tg.forEach((t) => sk.status.forEach(([k, n, ch]) => { if (ch === undefined || R.chance(ch)) applyStatus(b, t, k, n); }));
      }
      if (sk.shield) {
        const s = Math.round(sk.shield.base + (sk.shield.def || 0) * p.def + (sk.shield.mag || 0) * p.mag);
        p.shield += s;
        emit(b, { type: 'shield', tgt: 'p', amount: s });
      }
      if (sk.heal) healUnit(b, p, sk.heal.base + (sk.heal.mag || 0) * p.mag + (sk.heal.maxHp || 0) * p.maxHp);
      if (sk.self) sk.self.forEach(([k, n]) => applyStatus(b, p, k, n));
      if (sk.cleanse) cleanse(p);
      if (sk.mpGain) { p.mp = Math.min(p.maxMp, p.mp + sk.mpGain); emit(b, { type: 'mp', amount: sk.mpGain }); }
      if (sk.steal) {
        const g = R.int(sk.steal[0], sk.steal[1]) + run.floor;
        run.gold += g;
        b.goldStolen += g;
        emit(b, { type: 'gold', tgt: 'p', amount: g });
      }
    } else if (action.type === 'item') {
      const it = ITEMS[action.id];
      run.items[action.id] -= 1;
      if (run.items[action.id] <= 0) delete run.items[action.id];
      emit(b, { type: 'act', who: 'p', name: it.name, icon: it.icon });
      switch (action.id) {
        case 'potion': healUnit(b, p, p.maxHp * 0.4 * (has(run, 'potionbelt') ? 1.5 : 1)); break;
        case 'ether': p.mp = Math.min(p.maxMp, p.mp + 20); emit(b, { type: 'mp', amount: 20 }); break;
        case 'bomb': alive(b).forEach((e) => dealDamage(b, p, e, 20 + run.floor * 2, { noDef: true })); break;
        case 'antidote': cleanse(p); healUnit(b, p, 10); break;
        case 'elixir': p.mp = p.maxMp; healUnit(b, p, p.maxHp); break;
      }
    } else if (action.type === 'flee') {
      emit(b, { type: 'act', who: 'p', name: 'にげる', icon: '🏃' });
      if (R.chance(0.5)) {
        b.fled = true;
        b.over = true;
        emit(b, { type: 'log', text: 'うまく逃げ切った！' });
        return;
      }
      emit(b, { type: 'log', text: '逃げられなかった！' });
    }
  }

  function checkEnd(b) {
    if (b.p.hp <= 0) { b.over = true; b.won = false; return true; }
    if (!alive(b).length) { b.over = true; b.won = true; return true; }
    return b.over;
  }

  function takeTurn(b, action) {
    b.events = [];
    if (!canUse(b, action)) return b.events;
    if (action.target !== undefined) b.target = action.target;
    doPlayer(b, action);
    tickEnd(b.p);
    if (checkEnd(b)) return finish(b);
    emit(b, { type: 'phase', who: 'enemy' });
    for (const e of b.enemies.slice()) {
      if (!e.alive || !e.intent) continue;
      e.shield = 0;
      tickStart(b, e);
      if (!e.alive) { if (checkEnd(b)) return finish(b); continue; }
      if (e.st.stun > 0) {
        e.st.stun -= 1;
        if (!e.st.stun) delete e.st.stun;
        emit(b, { type: 'log', text: `${e.name}は動けない！`, who: e.idx });
        tickEnd(e);
        continue;
      }
      enemyAct(b, e);
      tickEnd(e);
      if (checkEnd(b)) return finish(b);
    }
    // 召喚されたばかりの敵の意図を準備
    startRound(b);
    if (checkEnd(b)) return finish(b);
    return b.events;
  }

  function finish(b) {
    b.run.hp = Math.max(0, b.p.hp);
    emit(b, { type: 'end', won: b.won, fled: b.fled });
    return b.events;
  }

  // ───────── 報酬
  function battleRewards(b) {
    const run = b.run;
    run.hp = b.p.hp;
    const rw = { gold: 0, xp: 0, items: [], relic: null, relicChoice: null, levels: 0, heal: 0 };
    if (!b.won) return rw;
    let gold = 0, xp = 0;
    b.enemies.forEach((e) => {
      const t = ENEMIES[e.id];
      if (e.summoned) return;
      gold += R.int(t.gold[0], t.gold[1]);
      xp += t.xp * (1 + 0.04 * Math.max(0, run.floor - tierStart(t.tier)));
    });
    if (has(run, 'coin')) gold *= 1.4;
    xp *= (run.room && run.room.bonusXp) || 1;
    xp *= 1 + run.xpBonus + (has(run, 'glasses') ? 0.3 : 0);
    rw.gold = Math.round(gold);
    rw.xp = Math.round(xp);
    run.gold += rw.gold;
    if (has(run, 'nut')) rw.heal += healRun(run, 7);
    if (b.kind === 'battle' && R.chance(0.3)) rw.items.push(R.pick(['potion', 'potion', 'ether', 'bomb', 'antidote']));
    if (b.kind === 'elite') {
      rw.relic = R.pick(relicPool(run));
      gainRelic(run, rw.relic);
      if (R.chance(0.5)) rw.items.push(R.pick(['potion', 'ether', 'bomb']));
    }
    if (b.kind === 'boss' && run.floor < MAX_FLOOR) {
      rw.heal += healRun(run, run.base.maxHp * 0.5);
      rw.relicChoice = randomRelics(run, 3);
      run.pendingRelics = rw.relicChoice;
      rw.items.push('potion');
    }
    rw.items.forEach((id) => addItem(run, id));
    rw.levels = gainXp(run, rw.xp);
    return rw;
  }

  function gainXp(run, xp) {
    run.xp += xp;
    let lv = 0;
    while (run.xp >= xpNeed(run.level)) {
      run.xp -= xpNeed(run.level);
      run.level += 1;
      run.base.maxHp += 5;
      run.base.maxMp += 2;
      run.hp += 5;
      healRun(run, run.base.maxHp * 0.1);
      lv++;
    }
    run.pendingLevel += lv;
    return lv;
  }

  const STAT_OPTS = {
    maxHp: { label: '最大HP +12', icon: '❤️', v: 12 },
    atk:   { label: '攻撃力 +2', icon: '⚔️', v: 2 },
    mag:   { label: '魔力 +2', icon: '✨', v: 2 },
    def:   { label: '防御力 +1', icon: '🛡️', v: 1 },
    maxMp: { label: '最大MP +6', icon: '💧', v: 6 },
    crit:  { label: '会心率 +6%', icon: '🎯', v: 6 },
  };

  function levelOptions(run) {
    const c = CLASSES[run.cls];
    const out = [];
    const unowned = c.pool.filter((s) => !run.skills.includes(s));
    if (run.skills.length < MAX_SKILLS && unowned.length) {
      R.shuffle(unowned).slice(0, R.chance(0.45) ? 2 : 1).forEach((id) => out.push({ kind: 'skill', id }));
    }
    const statKeys = R.shuffle(Object.keys(STAT_OPTS));
    const fav = R.shuffle(c.favor);
    const ordered = fav.concat(statKeys.filter((k) => !fav.includes(k)));
    let i = 0;
    while (out.length < 3 && i < ordered.length) {
      const k = ordered[i++];
      if (R.chance(0.15) && i <= 2) continue;
      out.push({ kind: 'stat', k: k });
    }
    return R.shuffle(out).slice(0, 3);
  }

  function applyOption(run, opt) {
    if (opt.kind === 'skill') {
      if (!run.skills.includes(opt.id) && run.skills.length < MAX_SKILLS) run.skills.push(opt.id);
    } else if (opt.kind === 'stat') {
      const so = STAT_OPTS[opt.k];
      run.base[opt.k] += so.v;
      if (opt.k === 'maxHp') run.hp += so.v;
    } else if (opt.kind === 'relic') {
      gainRelic(run, opt.id);
    }
  }

  // ───────── 宝箱・商人・焚き火
  function genTreasure(run) {
    const t = { gold: R.int(25, 45) + run.floor * 3, relic: null, item: null };
    if (R.chance(0.55)) t.relic = R.pick(relicPool(run));
    else t.item = R.pick(['potion', 'ether', 'bomb', 'elixir', 'potion']);
    return t;
  }
  function takeTreasure(run) {
    const t = run.room.treasure;
    run.gold += Math.round(t.gold * (has(run, 'coin') ? 1.4 : 1));
    if (t.relic) gainRelic(run, t.relic);
    if (t.item) addItem(run, t.item);
  }

  function genShop(run) {
    const c = CLASSES[run.cls];
    const items = R.shuffle(['potion', 'potion', 'ether', 'bomb', 'antidote', 'elixir']).slice(0, 4)
      .map((id) => ({ kind: 'item', id, price: Math.round(ITEMS[id].price * (0.9 + R.f() * 0.25)) }));
    const relics = randomRelics(run, 2).map((id) => ({ kind: 'relic', id, price: R.int(110, 150) }));
    const out = items.concat(relics);
    const unowned = c.pool.filter((s) => !run.skills.includes(s));
    if (unowned.length && run.skills.length < MAX_SKILLS) out.push({ kind: 'skill', id: R.pick(unowned), price: R.int(80, 100) });
    out.push({ kind: 'service', id: 'heal', price: 35 });
    return out;
  }
  function buy(run, idx) {
    const it = run.room.shop[idx];
    if (!it || it.sold || run.gold < it.price) return false;
    if (it.kind === 'skill' && run.skills.length >= MAX_SKILLS) return false;
    if (it.kind === 'service' && run.hp >= run.base.maxHp) return false;
    run.gold -= it.price;
    if (it.kind === 'item') addItem(run, it.id);
    if (it.kind === 'relic') gainRelic(run, it.id);
    if (it.kind === 'skill') run.skills.push(it.id);
    if (it.kind === 'service') healRun(run, run.base.maxHp * 0.4);
    it.sold = true;
    return true;
  }

  function restHeal(run) { return healRun(run, run.base.maxHp * 0.35); }
  function restTrainOptions(run) {
    const c = CLASSES[run.cls];
    return c.favor.map((k) => ({ kind: 'stat', k }));
  }

  // ───────── イベント
  const EVENTS = {
    spring: {
      title: '謎の泉', icon: '⛲',
      text: '淡く光る泉が湧いている。水面に自分の顔が揺れて映る…',
      options: [
        { label: '飲む', hint: '何かが起こる', fn: (run) => {
          if (R.chance(0.6)) { healRun(run, run.base.maxHp); return '体の奥から力が湧く。HPが全回復した！'; }
          run.base.maxHp += 6; run.hp = Math.max(1, run.hp - 8);
          return '苦い…！HP-8。しかし体が頑丈になった気がする。最大HP+6';
        } },
        { label: '瓶に汲む', hint: 'ポーション+1', fn: (run) => { addItem(run, 'potion'); return 'ポーションを手に入れた。'; } },
        { label: '立ち去る', fn: () => '何もせず先へ進んだ。' },
      ],
    },
    adventurer: {
      title: '倒れた冒険者', icon: '🧝',
      text: '傷ついた冒険者がうずくまっている。「水を…いや、薬を…」',
      options: [
        { label: 'ポーションを渡す', hint: 'ポーション-1', cond: (run) => (run.items.potion || 0) > 0, fn: (run) => {
          run.items.potion -= 1; if (!run.items.potion) delete run.items.potion;
          const r = R.pick(relicPool(run)); gainRelic(run, r);
          return `「ありがとう…これを持っていってくれ」\n${RELICS[r].icon} ${RELICS[r].name}を手に入れた！`;
        } },
        { label: '荷物を漁る', hint: 'ゴールド入手？', fn: (run) => {
          run.gold += 40;
          if (R.chance(0.4)) { run.hp = Math.max(1, run.hp - 12); return '40G手に入れた。だが冒険者に斬りつけられた！HP-12'; }
          return '40G手に入れた。…少し後ろめたい。';
        } },
        { label: '立ち去る', fn: () => '冒険者を背に先へ進んだ。' },
      ],
    },
    devil: {
      title: '悪魔の囁き', icon: '😈',
      text: '「力が欲しいか？代償は少しの命だけだ…」影から声が響く。',
      options: [
        { label: '契約する', hint: '最大HP-10 / レリック入手', fn: (run) => {
          run.base.maxHp -= 10; run.hp = Math.min(run.hp, run.base.maxHp);
          const r = R.pick(relicPool(run)); gainRelic(run, r);
          return `命が削られる感覚…最大HP-10。\n${RELICS[r].icon} ${RELICS[r].name}を手に入れた！`;
        } },
        { label: '断る', fn: () => '「…つまらん」声は消えた。' },
      ],
    },
    gamble: {
      title: '博打ゴブリン', icon: '🎲',
      text: '「ヒヒッ、勝負しようぜ！サイコロで偶数が出たら倍返しだ！」',
      options: [
        { label: '40G賭ける', hint: '50%で+40G', cond: (run) => run.gold >= 40, fn: (run) => {
          if (R.chance(0.5)) { run.gold += 40; return 'サイコロは…偶数！40G勝った！'; }
          run.gold -= 40; return 'サイコロは…奇数。40G取られた…';
        } },
        { label: 'ゴブリンを襲う', hint: '戦闘', fn: (run) => { run.room.group = ['goblin', 'goblin']; return { battle: 'battle', text: '「な、なにすんだ！」ゴブリンたちが襲いかかってきた！' }; } },
        { label: '立ち去る', fn: () => '「ケッ、腰抜けめ」' },
      ],
    },
    altar: {
      title: '古の祭壇', icon: '🗿',
      text: '血の跡が残る石の祭壇。何かを捧げれば力を得られそうだ。',
      options: [
        { label: '血を捧げる', hint: 'HP-15% / 能力上昇', fn: (run) => {
          run.hp = Math.max(1, run.hp - Math.round(run.base.maxHp * 0.15));
          const k = run.base.mag > run.base.atk ? 'mag' : 'atk';
          run.base[k] += 3;
          return `祭壇が赤く輝く。${k === 'mag' ? '魔力' : '攻撃力'}+3！`;
        } },
        { label: '祈る', hint: 'HP回復', fn: (run) => { const h = healRun(run, 20); return `心が安らぐ。HP+${h}`; } },
      ],
    },
    library: {
      title: '忘れられた書庫', icon: '📚',
      text: '埃をかぶった魔導書が並んでいる。読めば何か学べるかもしれない。',
      options: [
        { label: '読みふける', hint: 'スキル習得', cond: (run) => run.skills.length < MAX_SKILLS && CLASSES[run.cls].pool.some((s) => !run.skills.includes(s)), fn: (run) => {
          const id = R.pick(CLASSES[run.cls].pool.filter((s) => !run.skills.includes(s)));
          run.skills.push(id);
          return `新たな技「${SKILLS[id].icon} ${SKILLS[id].name}」を習得した！`;
        } },
        { label: '流し読み', hint: 'EXP獲得', fn: (run) => { const lv = gainXp(run, 20 + run.floor * 3); return `知識を得た。EXP+${20 + run.floor * 3}${lv ? '\nレベルアップ！' : ''}`; } },
        { label: '本を売る', hint: '+35G', fn: (run) => { run.gold += 35; return '古書を売り払った。35G手に入れた。'; } },
      ],
    },
    mimic: {
      title: '怪しい宝箱', icon: '🎁',
      text: 'ぽつんと置かれた宝箱。…今、少し動いたような？',
      options: [
        { label: '開ける', hint: 'レリック？', fn: (run) => {
          if (R.chance(0.5)) { const r = R.pick(relicPool(run)); gainRelic(run, r); return `中身は本物のお宝だった！\n${RELICS[r].icon} ${RELICS[r].name}を手に入れた！`; }
          run.room.group = ['mimic'];
          return { battle: 'elite', text: '宝箱が牙をむいた！ミミックだ！' };
        } },
        { label: '立ち去る', fn: () => '触らぬ神に祟りなし。' },
      ],
    },
    smith: {
      title: '旅の鍛冶屋', icon: '⚒️',
      text: '「いい装備だ。少し手を入れてやろうか？40Gでいいぜ」',
      options: [
        { label: '武器を鍛える', hint: '40G / 攻撃力+2', cond: (run) => run.gold >= 40, fn: (run) => { run.gold -= 40; run.base.atk += 2; return '武器が鋭くなった。攻撃力+2'; } },
        { label: '杖を調律する', hint: '40G / 魔力+2', cond: (run) => run.gold >= 40, fn: (run) => { run.gold -= 40; run.base.mag += 2; return '杖が澄んだ音を立てる。魔力+2'; } },
        { label: '鎧を補強する', hint: '40G / 防御力+1', cond: (run) => run.gold >= 40, fn: (run) => { run.gold -= 40; run.base.def += 1; return '鎧が頑丈になった。防御力+1'; } },
        { label: '断る', fn: () => '「また来な」' },
      ],
    },
    master: {
      title: '修行者', icon: '🥋',
      text: '「若いの、腕試しをしていかんか？勝てば教えを授けよう」',
      options: [
        { label: '手合わせする', hint: '戦闘 / EXP多め', fn: (run) => {
          const t = tierOf(run.floor);
          run.room.group = R.pick(ENCOUNTERS[t].battle).slice();
          run.room.bonusXp = 1.5;
          return { battle: 'battle', text: '「では、この者たちの相手をしてもらおう！」' };
        } },
        { label: '瞑想を教わる', hint: '最大MP+5', fn: (run) => { run.base.maxMp += 5; return '心が澄み渡る。最大MP+5'; } },
      ],
    },
  };

  function pickEvent(run) {
    const recent = run.history.slice(-6);
    const keys = Object.keys(EVENTS).filter((k) => !(run.seenEvents || []).slice(-4).includes(k));
    const k = R.pick(keys.length ? keys : Object.keys(EVENTS));
    run.seenEvents = (run.seenEvents || []).concat(k);
    void recent;
    return k;
  }

  function resolveEvent(run, optIdx) {
    const ev = EVENTS[run.room.event];
    const opt = ev.options[optIdx];
    if (!opt || (opt.cond && !opt.cond(run))) return null;
    const r = opt.fn(run);
    const res = typeof r === 'string' ? { text: r } : r;
    if (res.battle) run.room.type = res.battle;
    return res;
  }

  // ───────── メタ
  function soulsFor(run, won) {
    return Math.round(run.floor * 4 + run.kills * 1 + (won ? 60 : 0) + run.asc * 10);
  }

  root.NeoEngine = {
    R, MAX_FLOOR, BOSS_FLOORS, MAX_SKILLS, STAT_OPTS, EVENTS,
    tierOf, xpNeed, has,
    newRun, genChoices, enterRoom, finishRoom,
    newBattle, takeTurn, canUse, intentInfo, snapshot, alive,
    battleRewards, levelOptions, applyOption, gainRelic, addItem, healRun, gainXp,
    takeTreasure, buy, restHeal, restTrainOptions,
    resolveEvent, soulsFor, relicPool, randomRelics,
  };
  if (typeof module !== 'undefined') module.exports = root.NeoEngine;
})(typeof window !== 'undefined' ? window : globalThis);
