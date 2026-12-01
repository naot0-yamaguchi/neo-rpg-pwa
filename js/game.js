/* ネオクエスト — UI / 画面遷移 */
(function () {
  'use strict';
  const D = window.NeoData;
  const E = window.NeoEngine;
  const S = window.NeoSfx;
  const P = window.NeoPix;
  const M = window.NeoBgm;
  const { CLASSES, SKILLS, STATUS, RELICS, ITEMS, ROOMS, UPGRADES } = D;

  const app = document.getElementById('app');
  const fxLayer = document.getElementById('fx');
  const modalRoot = document.getElementById('modal-root');

  // ───────── 保存
  const store = {
    get(k, d) { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch (e) { return d; } },
    set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* noop */ } },
    del(k) { try { localStorage.removeItem(k); } catch (e) { /* noop */ } },
  };
  const DEFAULT_META = { souls: 0, upgrades: {}, best: 0, clears: 0, runs: 0, maxAsc: 0, kills: 0, settings: { sound: true, bgm: true, speed: 1 } };
  let meta = Object.assign({}, DEFAULT_META, store.get('neo_meta', {}));
  meta.upgrades = meta.upgrades || {};
  meta.settings = Object.assign({ sound: true, bgm: true, speed: 1 }, meta.settings || {});
  let run = store.get('neo_run', null);
  if (run && run.v !== 1) run = null;
  let B = null; // 戦闘中の状態
  let busy = false;
  S.setEnabled(meta.settings.sound);
  if (M) M.setEnabled(meta.settings.bgm);
  P.installFrames();

  const saveMeta = () => store.set('neo_meta', meta);
  const saveRun = () => {
    if (run && B && !B.over) run.hp = Math.max(1, B.p.hp); // 戦闘中断時はHPを保持
    return run ? store.set('neo_run', run) : store.del('neo_run');
  };

  // ───────── ユーティリティ
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const nl2br = (s) => esc(s).replace(/\n/g, '<br>');
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms / (meta.settings.speed || 1)));
  const $ = (id) => document.getElementById(id);

  function show(html, cls) {
    app.innerHTML = P.pix(`<div class="screen ${cls || ''}">${html}</div>`);
    app.scrollTop = 0;
  }

  function zoneOf(floor) {
    const t = E.tierOf(Math.max(1, floor));
    return [null, { name: '第一層・獣の洞窟', key: 'z1' }, { name: '第二層・亡者の墓所', key: 'z2' }, { name: '第三層・竜の頂', key: 'z3' }][t];
  }
  const bgEl = document.getElementById('bg');
  function setZone(floor) {
    const z = floor ? zoneOf(floor).key : 'title';
    if (document.body.dataset.zone === z && bgEl.style.backgroundImage) return;
    document.body.dataset.zone = z;
    bgEl.style.backgroundImage = `url(${P.bg(z)})`;
  }
  const clsSpr = (id, px) => P.sprite(id, px || 2);
  function music(name) { if (M) M.play(name); }

  function bar(kind, v, max) {
    const pct = Math.max(0, Math.min(100, (v / max) * 100));
    return `<div class="bar ${kind}"><i style="width:${pct}%"></i><span>${v}/${max}</span></div>`;
  }

  function toast(text, ms) {
    const old = document.querySelector('.toast');
    if (old) old.remove();
    const t = document.createElement('div');
    t.className = 'toast';
    t.innerHTML = P.pix(nl2br(text));
    document.body.appendChild(t);
    setTimeout(() => t.classList.add('out'), ms || 2000);
    setTimeout(() => t.remove(), (ms || 2000) + 400);
  }

  function modal(html, cls) {
    closeModal();
    const m = document.createElement('div');
    m.className = 'modal ' + (cls || '');
    m.innerHTML = `<div class="modal-bg" data-act="closeModal"></div><div class="modal-card">${P.pix(html)}</div>`;
    modalRoot.appendChild(m);
    requestAnimationFrame(() => m.classList.add('in'));
    return m;
  }
  function closeModal() { modalRoot.innerHTML = ''; }

  let confirmResolve = null;
  function confirmBox(text, ok, danger) {
    return new Promise((res) => {
      confirmResolve = res;
      modal(`<p class="confirm-text">${nl2br(text)}</p>
        <div class="row2"><button class="btn ghost" data-act="confirmNo">やめる</button><button class="btn ${danger ? 'danger' : 'primary'}" data-act="confirmYes">${esc(ok || 'OK')}</button></div>`, 'center');
    });
  }

  const relicTip = (id) => `${RELICS[id].icon} ${RELICS[id].name}\n${RELICS[id].desc}`;
  const statusTip = (k) => `${STATUS[k].icon} ${STATUS[k].name}\n${STATUS[k].desc}`;

  function stsHtml(st) {
    return Object.keys(st).filter((k) => st[k] > 0 && STATUS[k]).map((k) => {
      const s = STATUS[k];
      return `<span class="st ${s.bad ? 'bad' : 'good'}" data-act="tip" data-arg="st:${k}">${s.icon}${st[k] >= 99 ? '' : `<b>${st[k]}</b>`}</span>`;
    }).join('');
  }

  // ───────── 進行
  function resume() {
    closeModal();
    if (!run) return renderTitle();
    if (run.hp <= 0) return gameOver(false);
    if (run.pendingLevel > 0) return renderLevelUp();
    if (run.pendingRelics) return renderRelicChoice();
    const r = run.room;
    if (r) {
      if (r.result != null && !['battle', 'elite', 'boss'].includes(r.type)) return renderRoomResult();
      switch (r.type) {
        case 'battle': case 'elite': case 'boss': return startBattle();
        case 'event': return renderEvent();
        case 'shop': return renderShop();
        case 'rest': return renderRest();
        case 'treasure': return renderTreasure();
      }
    }
    if (run.floor >= E.MAX_FLOOR || !run.choices) return gameOver(true);
    renderMap();
  }

  // ───────── タイトル
  function renderTitle() {
    setZone(0);
    music('title');
    B = null;
    const isIOS = /iPhone|iPad|iPod/.test(navigator.userAgent);
    const standalone = window.navigator.standalone === true || window.matchMedia('(display-mode: standalone)').matches;
    show(`
      <div class="title-wrap">
        <div class="logo">
          <div class="logo-sub">NEO QUEST</div>
          <h1>ネオクエスト</h1>
          <div class="logo-tag">― 深淵の塔 ―</div>
        </div>
        <div class="heroes">${clsSpr('knight', 4)}${clsSpr('mage', 4)}${clsSpr('rogue', 4)}</div>
        <div class="title-btns">
          ${run ? `<button class="btn primary big" data-act="continue">つづきから<small>${CLASSES[run.cls].name} Lv${run.level}・${run.floor}F</small></button>` : ''}
          <button class="btn ${run ? '' : 'primary'} big" data-act="newGame">あたらしく挑む</button>
          <div class="row2">
            <button class="btn" data-act="upgrades">祝福<small>👻 ${meta.souls}</small></button>
            <button class="btn" data-act="help">遊び方</button>
          </div>
          <button class="btn ghost" data-act="settings">設定・記録</button>
        </div>
        ${isIOS && !standalone ? `<div class="install-hint">Safariの<b>共有ボタン</b>→<b>「ホーム画面に追加」</b>で<br>全画面アプリとして遊べます（オフライン対応）</div>` : ''}
        <div class="records">最高到達 ${meta.best}F ・ 制覇 ${meta.clears}回 ・ 挑戦 ${meta.runs}回</div>
      </div>`, 'title');
  }

  function renderClassSelect() {
    setZone(0);
    if (!window._sel) window._sel = { cls: 'knight', asc: Math.min(meta.maxAsc, meta.lastAsc || 0) };
    const sel = window._sel;
    const cards = Object.keys(CLASSES).map((id) => {
      const c = CLASSES[id];
      return `<button class="cls-card ${sel.cls === id ? 'on' : ''}" data-act="pickCls" data-arg="${id}" style="--c:${c.color}">
        <div class="cls-ic">${clsSpr(id, 4)}</div>
        <div class="cls-body">
          <div class="cls-name">${c.name}</div>
          <div class="cls-desc">${c.desc}</div>
          <div class="cls-stats"><span>HP ${c.hp + 8 * (meta.upgrades.hp || 0)}</span><span>MP ${c.mp}</span><span>攻 ${c.atk}</span><span>魔 ${c.mag}</span><span>防 ${c.def}</span></div>
          <div class="cls-skills">${c.skills.map((s) => `${SKILLS[s].icon}${SKILLS[s].name}`).join('　')}</div>
        </div>
      </button>`;
    }).join('');
    let ascHtml = '';
    if (meta.maxAsc > 0) {
      const btns = [];
      for (let i = 0; i <= meta.maxAsc; i++) btns.push(`<button class="asc-btn ${sel.asc === i ? 'on' : ''}" data-act="pickAsc" data-arg="${i}">${i}</button>`);
      ascHtml = `<div class="asc"><div class="asc-label">深度 <small>（数値が高いほど敵が強く、魂が多い）</small></div><div class="asc-row">${btns.join('')}</div></div>`;
    }
    show(`
      <header class="simple-head"><button class="icon-btn" data-act="toTitle">◀</button><h2>職業を選べ</h2><span></span></header>
      <div class="cls-list">${cards}</div>
      ${ascHtml}
      <div class="sticky-bottom"><button class="btn primary big" data-act="startRun">塔へ挑む</button></div>
    `, 'clsel');
  }

  // ───────── マップ
  function hud() {
    const c = CLASSES[run.cls];
    return `<header class="hud">
      <button class="hud-l" data-act="sheet">
        <span class="hud-ic">${clsSpr(run.cls, 2)}</span>
        <span class="hud-mid"><span class="hud-name">${c.name}<small>Lv${run.level}</small></span>${bar('hp', run.hp, run.base.maxHp)}</span>
      </button>
      <div class="hud-r"><div class="gold">🪙${run.gold}</div><div class="floor-badge">${run.floor}F</div></div>
    </header>`;
  }
  function relicRow() {
    if (!run.relics.length) return '';
    return `<div class="relic-row">${run.relics.map((id) => `<span class="relic" data-act="tip" data-arg="relic:${id}">${RELICS[id].icon}</span>`).join('')}</div>`;
  }

  function renderMap() {
    B = null;
    const next = run.floor + 1;
    setZone(next);
    music('map');
    const tower = [];
    for (let f = E.MAX_FLOOR; f >= 1; f--) {
      const boss = E.BOSS_FLOORS.includes(f);
      const cls = f <= run.floor ? 'done' : f === next ? 'now' : '';
      const label = boss ? '👑' : f <= run.floor ? (ROOMS[run.history[f - 1]] || {}).icon || '・' : f;
      tower.push(`<div class="tw ${cls} ${boss ? 'boss' : ''}">${label}</div>`);
    }
    const cards = run.choices.map((t, i) => {
      const r = ROOMS[t];
      return `<button class="choice k-${t}" data-act="room" data-arg="${i}" style="animation-delay:${i * 70}ms">
        <span class="ch-ic">${r.icon}</span><span class="ch-txt"><b>${r.name}</b><small>${r.desc}</small></span><span class="ch-go">▶</span></button>`;
    }).join('');
    show(`${hud()}
      <div class="map-body">
        <div class="tower-col"><div class="tower">${tower.join('')}</div></div>
        <div class="map-main">
          <div class="zone-name">${zoneOf(next).name}</div>
          <h2 class="pick-title"><span class="fl">${next}F</span><small>進む道を選べ</small></h2>
          <div class="choices">${cards}</div>
          ${relicRow()}
        </div>
      </div>
      <div class="bottom-bar">
        <button class="btn" data-act="sheet">ステータス</button>
        <button class="btn ghost" data-act="runMenu">メニュー</button>
      </div>`, 'map');
  }

  // ───────── ステータスシート
  function openSheet() {
    if (!run) return;
    const b = run.base;
    const need = E.xpNeed(run.level);
    const skills = run.skills.map((id) => {
      const s = SKILLS[id];
      return `<div class="li"><span class="li-ic">${s.icon}</span><div><b>${s.name}</b> <small class="mpc">MP${s.mp}</small><div class="li-d">${s.desc}</div></div></div>`;
    }).join('');
    const items = Object.keys(run.items).filter((k) => run.items[k] > 0).map((id) => {
      const it = ITEMS[id];
      return `<div class="li"><span class="li-ic">${it.icon}</span><div><b>${it.name}</b> ×${run.items[id]}<div class="li-d">${it.desc}</div></div></div>`;
    }).join('') || '<div class="empty">なし</div>';
    const relics = run.relics.map((id) => {
      const r = RELICS[id];
      return `<div class="li"><span class="li-ic">${r.icon}</span><div><b>${r.name}</b><div class="li-d">${r.desc}</div></div></div>`;
    }).join('') || '<div class="empty">なし</div>';
    const hp = B ? B.p.hp : run.hp;
    modal(`
      <div class="sheet-head"><span class="big-ic">${clsSpr(run.cls, 3)}</span><div><b>${CLASSES[run.cls].name}</b> Lv${run.level}${run.asc ? ` <small class="ascb">深度${run.asc}</small>` : ''}
      <div class="xpbar"><i style="width:${(run.xp / need) * 100}%"></i></div><small>EXP ${run.xp}/${need}</small></div><button class="icon-btn" data-act="closeModal">×</button></div>
      <div class="stat-grid">
        <div>❤️ HP<b>${hp}/${b.maxHp}</b></div><div>💧 MP<b>${b.maxMp}</b></div>
        <div>⚔️ 攻撃<b>${b.atk}</b></div><div>✨ 魔力<b>${b.mag}</b></div>
        <div>🛡️ 防御<b>${b.def}</b></div><div>🎯 会心<b>${b.crit}%</b></div>
      </div>
      <h3>スキル <small>${run.skills.length}/${E.MAX_SKILLS}</small></h3>${skills}
      <h3>どうぐ</h3>${items}
      <h3>レリック</h3>${relics}
    `, 'sheet');
  }

  // ───────── 戦闘
  function startBattle() {
    B = E.newBattle(run);
    const a = E.alive(B);
    B.target = a.length ? a[0].idx : 0;
    setZone(run.floor);
    renderBattle();
    const boss = B.kind === 'boss';
    music(boss ? 'boss' : 'battle');
    busy = true;
    lockCmds(true);
    (async () => {
      if (boss) {
        S.play('boss');
        document.querySelector('.battle').classList.add('boss-intro');
        banner(`${B.enemies[0].name} が立ちはだかる！`, 'boss');
        await sleep(1300);
      } else {
        banner(B.kind === 'elite' ? '強敵が あらわれた！' : 'まものが あらわれた！', B.kind === 'elite' ? 'elite' : '');
        await sleep(500);
      }
      busy = false;
      lockCmds(false);
    })();
  }

  function renderBattle() {
    const c = CLASSES[run.cls];
    const kindLabel = B.kind === 'boss' ? '<span class="tag boss">BOSS</span>' : B.kind === 'elite' ? '<span class="tag elite">強敵</span>' : '';
    show(`
      <header class="bhud"><div class="bhud-l">${run.floor}F ${kindLabel}</div><div id="turn" class="turn">ターン 1</div><button class="icon-btn sm" data-act="sheet">🎒</button></header>
      <div class="field" id="field"><div class="enemies" id="enemies"></div></div>
      <div class="banner-wrap"><div class="banner" id="banner"></div></div>
      <div class="pbox" id="pbox">
        <div class="prow"><span class="pic">${clsSpr(run.cls, 2)}</span><span class="pname">${c.name}<small>Lv${run.level}</small></span><span class="pshield" id="pshield"></span><span class="sts" id="psts"></span></div>
        <div id="php"></div><div id="pmp"></div>
      </div>
      <div class="cmds" id="cmds"></div>
    `, 'battle');
    buildEnemies();
    applySnap(E.snapshot(B));
    renderCmds();
  }

  function buildEnemies() {
    const wrap = $('enemies');
    if (!wrap) return;
    const n = Math.max(1, Math.min(4, B.enemies.filter((e) => e.alive).length));
    wrap.dataset.n = n;
    const px = (e) => (e.boss ? (n > 1 ? 4 : 5) : [0, 6, 5, 4, 3][n]);
    wrap.innerHTML = B.enemies.map((e, i) => `
      <div class="enemy ${e.boss ? 'is-boss' : ''} ${e.elite ? 'is-elite' : ''} ${e.alive ? '' : 'dead gone'}" data-act="target" data-arg="${i}">
        <div class="intent"></div>
        <div class="sprite">${P.sprite(e.id, px(e))}</div>
        <div class="ename">${e.name}</div>
        <div class="ebar"><div class="bar hp"><i></i><span></span></div><span class="eshield"></span></div>
        <div class="sts"></div>
      </div>`).join('');
  }

  function applySnap(s) {
    if (!B) return;
    const wrap = $('enemies');
    if (!wrap) return;
    if (wrap.children.length !== s.en.length) buildEnemies();
    const aliveCount = s.en.filter((e) => e.alive).length;
    s.en.forEach((e, i) => {
      const el = wrap.children[i];
      if (!el) return;
      if (!e.alive && !el.classList.contains('dead')) el.classList.add('dead');
      el.querySelector('.bar i').style.width = `${Math.max(0, (e.hp / e.maxHp) * 100)}%`;
      el.querySelector('.bar span').textContent = `${Math.max(0, e.hp)}/${e.maxHp}`;
      const sh = el.querySelector('.eshield');
      sh.textContent = e.shield > 0 ? `${e.shield}` : '';
      sh.classList.toggle('on', e.shield > 0);
      el.querySelector('.sts').innerHTML = P.pix(stsHtml(e.st));
      const it = e.intent;
      const ie = el.querySelector('.intent');
      if (it && e.alive) {
        ie.className = `intent k-${it.kind} ${it.danger ? 'danger' : ''}`;
        ie.innerHTML = P.pix(`<span class="ii">${it.icon}${it.icon2 || ''}</span>${it.text ? `<b>${it.text}</b>` : ''}<span class="iname">${esc(it.name)}</span>`);
      } else {
        ie.className = 'intent empty';
        ie.innerHTML = '';
      }
      el.classList.toggle('targeted', e.alive && i === B.target && aliveCount > 1);
    });
    const p = s.p;
    $('php').innerHTML = bar('hp', p.hp, p.maxHp);
    $('pmp').innerHTML = bar('mp', p.mp, p.maxMp);
    const ps = $('pshield');
    ps.textContent = p.shield > 0 ? `盾${p.shield}` : '';
    ps.classList.toggle('on', p.shield > 0);
    $('psts').innerHTML = P.pix(stsHtml(p.st));
    $('pbox').classList.toggle('danger', p.hp <= p.maxHp * 0.25);
    $('turn').textContent = `ターン ${s.turn}`;
  }

  function renderCmds() {
    const cmds = $('cmds');
    if (!cmds || !B) return;
    const p = B.p;
    const itemCount = Object.values(run.items).reduce((a, b) => a + b, 0);
    const btn = (act, arg, icon, name, sub, disabled, tip, cls) =>
      `<button class="cmd ${cls || ''}" data-act="${act}" data-arg="${arg}" ${disabled ? 'disabled' : ''} ${tip ? `data-tip="${esc(tip)}"` : ''}>
        <span class="c-ic">${icon}</span><span class="c-nm">${name}</span>${sub ? `<span class="c-sub">${sub}</span>` : ''}</button>`;
    let h = btn('attack', '', '🗡', 'こうげき', 'MP+2', false, '通常攻撃（攻撃×1.0）\nMPが2回復する', 'basic');
    h += btn('defend', '', '🛡️', 'ぼうぎょ', 'MP+4', false, `シールド${8 + p.def * 3}を得て、MPが4回復する\n（シールドは次の自分のターン開始時に消える）`, 'basic');
    h += btn('items', '', '🎒', 'どうぐ', itemCount ? `${itemCount}個` : (B.kind === 'battle' ? 'にげる' : 'なし'), !itemCount && B.kind !== 'battle', '', 'basic');
    run.skills.forEach((id) => {
      const s = SKILLS[id];
      h += btn('skill', id, s.icon, s.name, `MP ${s.mp}`, p.mp < s.mp, `${s.icon} ${s.name}（MP${s.mp}）\n${s.desc}`, 'skill');
    });
    cmds.innerHTML = P.pix(h);
    cmds.dataset.n = run.skills.length;
  }
  function lockCmds(v) { const c = $('cmds'); if (c) c.classList.toggle('locked', v); }

  function openItems() {
    if (!B || busy) return;
    const list = Object.keys(run.items).filter((k) => run.items[k] > 0).map((id) => {
      const it = ITEMS[id];
      return `<button class="li li-btn" data-act="useItem" data-arg="${id}"><span class="li-ic">${it.icon}</span><div><b>${it.name}</b> ×${run.items[id]}<div class="li-d">${it.desc}</div></div><span class="use">使う</span></button>`;
    }).join('') || '<div class="empty">アイテムを持っていない</div>';
    modal(`<div class="sheet-head"><b>どうぐ</b><button class="icon-btn" data-act="closeModal">×</button></div>${list}
      ${B.kind === 'battle' ? '<button class="btn ghost full" data-act="flee">にげる（50%）</button>' : ''}`, 'sheet');
  }

  async function doTurn(action) {
    if (busy || !B || B.over) return;
    if (!E.canUse(B, action)) {
      if (action.type === 'skill') toast('MPが足りない！', 1200);
      return;
    }
    closeModal();
    busy = true;
    lockCmds(true);
    S.play('tap');
    const evs = E.takeTurn(B, action);
    await playEvents(evs);
    busy = false;
    if (B.over) return endBattle();
    renderCmds();
    lockCmds(false);
  }

  function targetEl(ref) {
    if (ref === 'p') return $('pbox');
    const wrap = $('enemies');
    const el = wrap && wrap.children[ref];
    return el ? el.querySelector('.sprite') : null;
  }

  function floatText(ref, text, cls) {
    const el = targetEl(ref);
    if (!el) return;
    const r = el.getBoundingClientRect();
    const d = document.createElement('div');
    d.className = 'float ' + cls;
    d.innerHTML = P.pix(esc(text));
    d.style.left = `${r.left + r.width / 2 + (Math.random() * 36 - 18)}px`;
    d.style.top = `${r.top + Math.min(r.height * 0.35, 40)}px`;
    fxLayer.appendChild(d);
    setTimeout(() => d.remove(), 1200);
  }

  function pulse(el, cls, ms) {
    if (!el) return;
    el.classList.remove(cls);
    void el.offsetWidth;
    el.classList.add(cls);
    setTimeout(() => el.classList.remove(cls), ms || 400);
  }

  function banner(text, cls) {
    const b = $('banner');
    if (!b) return;
    b.className = 'banner ' + (cls || '');
    b.innerHTML = P.pix(esc(text));
    void b.offsetWidth;
    b.classList.add('show');
  }

  async function playEvents(evs) {
    for (const ev of evs) {
      switch (ev.type) {
        case 'act': {
          if (ev.who === 'p') {
            banner(`${ev.icon || ''} ${ev.name}`, 'p');
            pulse($('pbox'), 'acting', 400);
            const sk = Object.values(SKILLS).find((s) => s.name === ev.name);
            if (sk && sk.stat === 'mag') S.play('magic');
            await sleep(260);
          } else {
            const e = B.enemies[ev.who];
            banner(`${e.name}${ev.name ? '「' + ev.name + '」' : ''}`, 'e');
            const wrap = $('enemies');
            pulse(wrap && wrap.children[ev.who], 'lunge', 450);
            await sleep(380);
          }
          break;
        }
        case 'hit': {
          applySnap(ev.snap);
          const el = targetEl(ev.tgt);
          if (ev.dot) {
            floatText(ev.tgt, `${ev.amount}`, ev.dot);
            S.play('status');
          } else if (ev.blocked) {
            floatText(ev.tgt, `🛡${ev.amount}`, 'blocked');
            S.play('block');
          } else {
            floatText(ev.tgt, `${ev.amount}${ev.crit ? '!' : ''}`, ev.crit ? 'crit' : ev.tgt === 'p' ? 'hurt' : 'dmg');
            if (ev.tgt === 'p') {
              S.play('hurt');
              pulse(document.querySelector('.battle'), 'shake', 350);
              pulse($('pbox'), 'hurt', 400);
            } else S.play(ev.crit ? 'crit' : 'hit');
          }
          if (ev.tgt !== 'p') pulse(el && el.parentElement, 'hit', 350);
          if (ev.crit) pulse(document.querySelector('.battle'), 'flash', 250);
          await sleep(ev.crit ? 380 : 240);
          break;
        }
        case 'miss':
          applySnap(ev.snap);
          floatText(ev.tgt, 'MISS', 'miss');
          S.play('miss');
          await sleep(260);
          break;
        case 'heal':
          applySnap(ev.snap);
          if (ev.amount > 0) { floatText(ev.tgt, `+${ev.amount}`, 'heal'); S.play('heal'); await sleep(240); }
          break;
        case 'shield':
          applySnap(ev.snap);
          floatText(ev.tgt, `🛡+${ev.amount}`, 'shield');
          S.play('shield');
          await sleep(220);
          break;
        case 'status': {
          applySnap(ev.snap);
          const s = STATUS[ev.k];
          floatText(ev.tgt, ev.text ? `${s.name}${ev.text}` : `${s.icon}${s.name}${ev.k === 'stun' || ev.k === 'evade' ? '' : '+' + ev.n}`, s.bad ? 'debuff' : 'buff');
          S.play('status');
          await sleep(200);
          break;
        }
        case 'death': {
          applySnap(ev.snap);
          const wrap = $('enemies');
          const el = wrap && wrap.children[ev.tgt];
          if (el) { el.classList.add('dying'); setTimeout(() => el.classList.add('gone'), 600); }
          S.play('death');
          await sleep(420);
          break;
        }
        case 'gold':
          floatText(ev.tgt, `+${ev.amount}G`, 'goldf');
          S.play('coin');
          await sleep(220);
          break;
        case 'summon':
          buildEnemies();
          applySnap(ev.snap);
          banner(ev.text, 'e');
          await sleep(500);
          break;
        case 'revive':
          applySnap(ev.snap);
          banner(ev.text, 'p');
          S.play('level');
          pulse($('pbox'), 'revive', 900);
          await sleep(900);
          break;
        case 'log':
          applySnap(ev.snap);
          banner(ev.text, ev.who !== undefined ? 'e' : '');
          if (/溜め/.test(ev.text)) S.play('charge');
          await sleep(450);
          break;
        case 'phase':
          await sleep(220);
          break;
        case 'round':
        case 'mp':
        case 'end':
        default:
          applySnap(ev.snap);
          break;
      }
    }
  }

  async function endBattle() {
    const b = B;
    if (b.fled) {
      E.finishRoom(run);
      saveRun();
      B = null;
      toast('うまく にげきった！');
      return resume();
    }
    if (!b.won) {
      run.hp = 0;
      S.play('lose');
      document.querySelector('.battle').classList.add('defeat');
      banner('力尽きた……', 'e');
      await sleep(1400);
      return gameOver(false);
    }
    S.play('win');
    banner('VICTORY!', 'win');
    await sleep(700);
    const rw = E.battleRewards(b);
    const finalWin = b.kind === 'boss' && run.floor >= E.MAX_FLOOR;
    E.finishRoom(run);
    saveRun();
    B = null;
    renderReward(rw, b, finalWin);
  }

  function renderReward(rw, b, finalWin) {
    const need = E.xpNeed(run.level);
    const lines = [];
    if (rw.gold) lines.push(`<div class="rw"><span>🪙</span><b>+${rw.gold} G</b></div>`);
    if (b.goldStolen) lines.push(`<div class="rw"><span>💰</span><b>盗んだ ${b.goldStolen} G</b></div>`);
    if (rw.xp) lines.push(`<div class="rw"><span>⭐</span><b>+${rw.xp} EXP</b></div>`);
    if (rw.heal) lines.push(`<div class="rw"><span>💚</span><b>HP +${rw.heal}</b></div>`);
    rw.items.forEach((id) => lines.push(`<div class="rw"><span>${ITEMS[id].icon}</span><b>${ITEMS[id].name}</b></div>`));
    if (rw.relic) lines.push(`<div class="rw relic-get" data-act="tip" data-arg="relic:${rw.relic}"><span>${RELICS[rw.relic].icon}</span><b>${RELICS[rw.relic].name}</b><small>${RELICS[rw.relic].desc}</small></div>`);
    if (rw.levels) lines.push(`<div class="rw lv"><span>🆙</span><b>レベルアップ！ Lv${run.level}</b></div>`);
    if (rw.relicChoice) lines.push(`<div class="rw"><span>👑</span><b>ボスの秘宝を選べる！</b></div>`);
    show(`
      <div class="center-wrap">
        <div class="victory-title">${finalWin ? 'DRAGON SLAIN' : 'VICTORY'}</div>
        <div class="victory-sub">${b.kind === 'boss' ? '階層の主を打ち倒した！' : b.kind === 'elite' ? '強敵を撃破！' : '魔物を倒した！'}</div>
        <div class="rw-list">${lines.join('')}</div>
        <div class="lv-row">Lv${run.level}<div class="xpbar"><i style="width:${(run.xp / need) * 100}%"></i></div><small>${run.xp}/${need}</small></div>
        <div class="hp-row">${bar('hp', run.hp, run.base.maxHp)}</div>
        <button class="btn primary big" data-act="${finalWin ? 'ending' : 'next'}">${finalWin ? 'エンディングへ' : 'つぎへ'}</button>
      </div>`, 'reward');
    if (rw.levels) setTimeout(() => S.play('level'), 500);
  }

  // ───────── レベルアップ / レリック選択
  function optCard(o, i, act) {
    if (o.kind === 'skill') {
      const s = SKILLS[o.id];
      return `<button class="opt-card skill" data-act="${act}" data-arg="${i}" style="animation-delay:${i * 80}ms"><span class="oc-ic">${s.icon}</span>
        <span class="oc-body"><span class="oc-tag">新スキル</span><b>${s.name}</b> <small class="mpc">MP${s.mp}</small><span class="oc-d">${s.desc}</span></span></button>`;
    }
    if (o.kind === 'stat') {
      const so = E.STAT_OPTS[o.k];
      const cur = run.base[o.k];
      return `<button class="opt-card stat" data-act="${act}" data-arg="${i}" style="animation-delay:${i * 80}ms"><span class="oc-ic">${so.icon}</span>
        <span class="oc-body"><span class="oc-tag">能力強化</span><b>${so.label}</b><span class="oc-d">${cur} → ${cur + so.v}${o.k === 'crit' ? '%' : ''}</span></span></button>`;
    }
    const r = RELICS[o.id];
    return `<button class="opt-card relic" data-act="${act}" data-arg="${i}" style="animation-delay:${i * 80}ms"><span class="oc-ic">${r.icon}</span>
      <span class="oc-body"><span class="oc-tag">レリック</span><b>${r.name}</b><span class="oc-d">${r.desc}</span></span></button>`;
  }

  function renderLevelUp() {
    if (!run.lvOpts) { run.lvOpts = E.levelOptions(run); saveRun(); }
    const lv = run.level - run.pendingLevel + 1;
    show(`
      <div class="center-wrap">
        <div class="lvup-title">LEVEL UP!</div>
        <div class="lvup-sub">Lv${lv} — 恩恵をひとつ選べ${run.pendingLevel > 1 ? `<small>（残り${run.pendingLevel}回）</small>` : ''}</div>
        <div class="opt-list">${run.lvOpts.map((o, i) => optCard(o, i, 'lvPick')).join('')}</div>
      </div>`, 'lvup');
  }

  function renderRelicChoice() {
    show(`
      <div class="center-wrap">
        <div class="lvup-title gold">BOSS TREASURE</div>
        <div class="lvup-sub">秘宝をひとつ選べ</div>
        <div class="opt-list">${run.pendingRelics.map((id, i) => optCard({ kind: 'relic', id }, i, 'relicPick')).join('')}</div>
      </div>`, 'lvup');
  }

  // ───────── イベント / 宝箱 / 商人 / 焚き火
  function roomHead(icon, title) {
    return `${hud()}<div class="room-head"><div class="room-ic">${icon}</div><h2>${title}</h2></div>`;
  }

  function renderEvent() {
    setZone(run.floor);
    const ev = E.EVENTS[run.room.event];
    const opts = ev.options.map((o, i) => {
      const ok = !o.cond || o.cond(run);
      return `<button class="opt" data-act="evPick" data-arg="${i}" ${ok ? '' : 'disabled'}><b>${o.label}</b>${o.hint ? `<small>${o.hint}</small>` : ''}</button>`;
    }).join('');
    show(`${roomHead(ev.icon, ev.title)}<div class="room-text">${nl2br(ev.text)}</div><div class="opt-col">${opts}</div>`, 'room');
  }

  function renderRoomResult() {
    setZone(run.floor);
    const r = run.room;
    let icon = '✨', title = '';
    if (r.type === 'event') { const ev = E.EVENTS[r.event]; icon = ev.icon; title = ev.title; }
    if (r.type === 'rest') { icon = '🔥'; title = '焚き火'; }
    if (r.type === 'treasure') { icon = '🎁'; title = '宝箱'; }
    show(`${roomHead(icon, title)}<div class="room-text result">${nl2br(r.result)}</div>
      <div class="opt-col"><button class="btn primary big" data-act="roomDone">つぎへ</button></div>`, 'room');
  }

  function renderTreasure() {
    setZone(run.floor);
    show(`${roomHead('🎁', '宝箱')}<div class="room-text">古びた宝箱がある。</div>
      <div class="chest-wrap"><button class="chest" data-act="openChest">${P.sprite('chest', 9)}</button><small>タップして開ける</small></div>`, 'room');
  }

  function renderRest() {
    setZone(run.floor);
    const heal = Math.min(run.base.maxHp - run.hp, Math.round(run.base.maxHp * 0.35));
    if (run.room.training) {
      const opts = E.restTrainOptions(run);
      show(`${roomHead('🔥', '焚き火')}<div class="room-text">どの力を鍛える？</div>
        <div class="opt-list">${opts.map((o, i) => optCard(o, i, 'trainPick')).join('')}</div>
        <div class="opt-col"><button class="btn ghost" data-act="trainBack">もどる</button></div>`, 'room');
      return;
    }
    show(`${roomHead('🔥', '焚き火')}<div class="room-text">揺らめく炎が心を落ち着かせる。ひと息つこう。</div>
      <div class="opt-col">
        <button class="opt" data-act="restHeal"><b>💤 休む</b><small>HPを${heal}回復（最大HPの35%）</small></button>
        <button class="opt" data-act="restTrain"><b>💪 鍛える</b><small>能力をひとつ強化</small></button>
      </div>`, 'room');
  }

  function renderShop() {
    setZone(run.floor);
    const rows = run.room.shop.map((it, i) => {
      let icon, name, desc;
      if (it.kind === 'item') { icon = ITEMS[it.id].icon; name = ITEMS[it.id].name; desc = ITEMS[it.id].desc; }
      else if (it.kind === 'relic') { icon = RELICS[it.id].icon; name = RELICS[it.id].name; desc = RELICS[it.id].desc; }
      else if (it.kind === 'skill') { icon = '📜'; name = `技の書「${SKILLS[it.id].name}」`; desc = `${SKILLS[it.id].icon} MP${SKILLS[it.id].mp}：${SKILLS[it.id].desc}`; }
      else { icon = '💆'; name = '治療サービス'; desc = '最大HPの40%回復'; }
      const cant = it.sold || run.gold < it.price;
      return `<div class="shop-row ${it.sold ? 'sold' : ''} k-${it.kind}"><span class="li-ic">${icon}</span><div class="sr-body"><b>${name}</b><div class="li-d">${desc}</div></div>
        <button class="price" data-act="buy" data-arg="${i}" ${cant ? 'disabled' : ''}>${it.sold ? '売切' : `🪙${it.price}`}</button></div>`;
    }).join('');
    show(`${roomHead('🛒', '旅の商人')}<div class="room-text">「いらっしゃい！ゆっくり見ていきな」</div>
      <div class="shop">${rows}</div>
      <div class="opt-col"><button class="btn primary" data-act="roomDone">店を出る</button></div>`, 'room');
  }

  // ───────── ゲームオーバー / クリア
  function gameOver(won) {
    if (!run) return renderTitle();
    const souls = E.soulsFor(run, won);
    const r = run;
    let unlocked = false;
    if (!r.ended) {
      r.ended = true;
      meta.souls += souls;
      meta.runs += 1;
      meta.kills = (meta.kills || 0) + r.kills;
      meta.best = Math.max(meta.best, r.floor);
      if (won) {
        meta.clears += 1;
        if (r.asc >= meta.maxAsc && meta.maxAsc < 10) { meta.maxAsc = r.asc + 1; unlocked = true; }
      }
      saveMeta();
    }
    run = null;
    saveRun();
    B = null;
    setZone(0);
    music(won ? 'title' : 'over');
    if (won) S.play('win');
    show(`
      <div class="center-wrap ${won ? 'won' : 'lost'}">
        <div class="end-ic">${won ? '🏆' : '🪦'}</div>
        <div class="end-title">${won ? '塔を制覇した！' : '力尽きた……'}</div>
        <div class="end-sub">${won ? '古竜ネオドラグは倒れ、塔に光が戻った。\nあなたの名は伝説として語り継がれるだろう。' : `${r.floor}F にて ${CLASSES[r.cls].name} の冒険は終わった。`}</div>
        <div class="end-stats">
          <div><small>職業</small><b>${CLASSES[r.cls].name}</b></div>
          <div><small>到達</small><b>${r.floor}F</b></div>
          <div><small>レベル</small><b>${r.level}</b></div>
          <div><small>撃破数</small><b>${r.kills}</b></div>
          <div><small>総ダメージ</small><b>${r.dmgDealt}</b></div>
          <div><small>深度</small><b>${r.asc}</b></div>
        </div>
        <div class="souls-get">👻 魂を <b>${souls}</b> 獲得<small>（所持 ${meta.souls}）</small></div>
        ${unlocked ? `<div class="unlock">🔓 深度 ${meta.maxAsc} が解放された！</div>` : ''}
        <div class="opt-col">
          <button class="btn primary big" data-act="upgrades">祝福で強化する</button>
          <button class="btn" data-act="toTitle">タイトルへ</button>
        </div>
      </div>`, 'end');
  }

  // ───────── 祝福（永続強化）
  function upgradeCost(id) {
    const u = UPGRADES[id];
    const lv = meta.upgrades[id] || 0;
    return u.cost * (lv + 1);
  }
  function renderUpgrades() {
    setZone(0);
    const rows = Object.keys(UPGRADES).map((id) => {
      const u = UPGRADES[id];
      const lv = meta.upgrades[id] || 0;
      const maxed = lv >= u.max;
      const cost = upgradeCost(id);
      const pips = Array.from({ length: u.max }, (_, i) => `<i class="${i < lv ? 'on' : ''}"></i>`).join('');
      return `<div class="up-row"><span class="li-ic">${u.icon}</span><div class="sr-body"><b>${u.name}</b><div class="li-d">${u.desc}</div><div class="pips">${pips}</div></div>
        <button class="price" data-act="buyUp" data-arg="${id}" ${maxed || meta.souls < cost ? 'disabled' : ''}>${maxed ? 'MAX' : `👻${cost}`}</button></div>`;
    }).join('');
    show(`
      <header class="simple-head"><button class="icon-btn" data-act="toTitle">◀</button><h2>祝福</h2><span class="souls">👻 ${meta.souls}</span></header>
      <p class="hint">冒険で得た「魂」を捧げ、次の挑戦を有利にする。効果は永続。</p>
      <div class="shop">${rows}</div>
      <div class="opt-col"><button class="btn primary big" data-act="newGame">あたらしく挑む</button></div>`, 'upgrades');
  }

  // ───────── ヘルプ / 設定
  function openHelp() {
    modal(`<div class="sheet-head"><b>遊び方</b><button class="icon-btn" data-act="closeModal">×</button></div>
      <div class="help">
        <h3>目的</h3><p>全15階の塔を登り、頂上の古竜を倒せ。5F・10F・15Fにはボスが待つ。</p>
        <h3>進路</h3><p>各階で進む部屋を選ぶ。⚔️戦闘・💀強敵・❓イベント・🎁宝箱・🛒商人・🔥焚き火。</p>
        <h3>戦闘</h3><p>敵の頭上には<b>次の行動</b>が表示される。⚔️の数字は予想ダメージ。☄️や⚡溜めは大技の合図。<b>ぼうぎょ</b>や防御スキルでシールドを張って耐えよう。</p>
        <p>シールドは次の自分のターンまで有効。<b>MPは毎ターン+3</b>、こうげきで+2、ぼうぎょで+4回復。MPは戦闘ごとに全快するが、<b>HPは持ち越し</b>。</p>
        <p>敵が複数いるときは、敵をタップして狙いを変更できる。スキルボタンを<b>長押し</b>で説明を表示。</p>
        <h3>成長</h3><p>レベルアップのたびに新スキルか能力強化を選ぶ。強敵やボスはレリック（永続パッシブ）を落とす。</p>
        <h3>周回</h3><p>倒れても「魂」が手に入る。祝福で永続強化して再挑戦しよう。制覇すると敵が強くなる「深度」が解放される。</p>
        <h3>状態異常</h3>${Object.keys(STATUS).map((k) => `<p class="sl">${STATUS[k].icon} <b>${STATUS[k].name}</b>：${STATUS[k].desc}</p>`).join('')}
      </div>`, 'sheet');
  }

  function openSettings(inRun) {
    modal(`<div class="sheet-head"><b>${inRun ? 'メニュー' : '設定・記録'}</b><button class="icon-btn" data-act="closeModal">×</button></div>
      <div class="set-row"><span>効果音</span><button class="toggle ${meta.settings.sound ? 'on' : ''}" data-act="toggleSound">${meta.settings.sound ? 'ON' : 'OFF'}</button></div>
      <div class="set-row"><span>BGM</span><button class="toggle ${meta.settings.bgm ? 'on' : ''}" data-act="toggleBgm">${meta.settings.bgm ? 'ON' : 'OFF'}</button></div>
      <div class="set-row"><span>戦闘速度</span><div class="seg">${[1, 1.5, 2].map((v) => `<button class="${meta.settings.speed === v ? 'on' : ''}" data-act="setSpeed" data-arg="${v}">×${v}</button>`).join('')}</div></div>
      ${inRun ? `
        <button class="btn full" data-act="help">遊び方</button>
        <button class="btn full" data-act="saveQuit">中断してタイトルへ</button>
        <button class="btn danger full" data-act="giveUp">冒険をあきらめる</button>` : `
        <div class="rec-grid">
          <div><small>挑戦回数</small><b>${meta.runs}</b></div><div><small>制覇回数</small><b>${meta.clears}</b></div>
          <div><small>最高到達</small><b>${meta.best}F</b></div><div><small>累計撃破</small><b>${meta.kills || 0}</b></div>
          <div><small>解放深度</small><b>${meta.maxAsc}</b></div><div><small>所持魂</small><b>${meta.souls}</b></div>
        </div>
        <button class="btn danger full" data-act="resetAll">全データを消去</button>`}
      <p class="ver">NEO QUEST v2.0</p>`, 'sheet');
  }

  // ───────── アクション
  const ACT = {
    closeModal,
    confirmYes() { closeModal(); if (confirmResolve) confirmResolve(true); confirmResolve = null; },
    confirmNo() { closeModal(); if (confirmResolve) confirmResolve(false); confirmResolve = null; },
    tip(arg) {
      const [kind, id] = arg.split(':');
      toast(kind === 'relic' ? relicTip(id) : statusTip(id), 2400);
    },
    continue() { S.play('select'); resume(); },
    async newGame() {
      if (run) {
        const ok = await confirmBox('進行中の冒険は失われます。\n新しく挑みますか？', '新しく挑む', true);
        if (!ok) return;
        run = null;
        saveRun();
      }
      S.play('select');
      renderClassSelect();
    },
    pickCls(id) { window._sel.cls = id; S.play('tap'); renderClassSelect(); },
    pickAsc(v) { window._sel.asc = +v; S.play('tap'); renderClassSelect(); },
    startRun() {
      const sel = window._sel;
      meta.lastAsc = sel.asc;
      saveMeta();
      run = E.newRun(sel.cls, meta, sel.asc);
      saveRun();
      S.play('select');
      resume();
    },
    toTitle() { S.play('tap'); renderTitle(); },
    upgrades() { S.play('tap'); renderUpgrades(); },
    buyUp(id) {
      const cost = upgradeCost(id);
      if (meta.souls < cost) return;
      meta.souls -= cost;
      meta.upgrades[id] = (meta.upgrades[id] || 0) + 1;
      saveMeta();
      S.play('level');
      renderUpgrades();
    },
    help() { S.play('tap'); openHelp(); },
    settings() { S.play('tap'); openSettings(false); },
    runMenu() { S.play('tap'); openSettings(true); },
    sheet() { S.play('tap'); openSheet(); },
    toggleSound() {
      meta.settings.sound = !meta.settings.sound;
      S.setEnabled(meta.settings.sound);
      saveMeta();
      S.play('tap');
      openSettings(!!run && !document.querySelector('.title'));
    },
    toggleBgm() {
      meta.settings.bgm = !meta.settings.bgm;
      if (M) M.setEnabled(meta.settings.bgm);
      saveMeta();
      S.play('tap');
      openSettings(!!run && !document.querySelector('.title'));
    },
    setSpeed(v) { meta.settings.speed = +v; saveMeta(); S.play('tap'); openSettings(!!run && !document.querySelector('.title')); },
    saveQuit() { saveRun(); closeModal(); B = null; renderTitle(); },
    async giveUp() {
      const ok = await confirmBox('冒険をあきらめますか？\n（魂は獲得できます）', 'あきらめる', true);
      if (!ok) return;
      if (B) run.hp = 0;
      gameOver(false);
    },
    async resetAll() {
      const ok = await confirmBox('全てのデータ（祝福・記録・進行中の冒険）を消去します。\n本当によろしいですか？', '消去する', true);
      if (!ok) return;
      store.del('neo_meta');
      store.del('neo_run');
      meta = JSON.parse(JSON.stringify(DEFAULT_META));
      run = null;
      renderTitle();
      toast('データを消去しました');
    },

    room(i) {
      if (!run || !run.choices) return;
      const type = run.choices[+i];
      S.play('select');
      E.enterRoom(run, type);
      saveRun();
      resume();
    },
    next() { S.play('tap'); resume(); },
    ending() { gameOver(true); },
    roomDone() { S.play('tap'); E.finishRoom(run); saveRun(); resume(); },

    // 戦闘
    target(i) {
      if (!B || B.over) return;
      const e = B.enemies[+i];
      if (!e || !e.alive) return;
      B.target = +i;
      S.play('tap');
      applySnap(E.snapshot(B));
    },
    attack() { doTurn({ type: 'attack', target: B && B.target }); },
    defend() { doTurn({ type: 'defend' }); },
    skill(id) { doTurn({ type: 'skill', id, target: B && B.target }); },
    items() {
      if (!B || busy) return;
      S.play('tap');
      openItems();
    },
    useItem(id) { doTurn({ type: 'item', id }); },
    flee() { doTurn({ type: 'flee' }); },

    lvPick(i) {
      const o = run.lvOpts && run.lvOpts[+i];
      if (!o) return;
      E.applyOption(run, o);
      run.lvOpts = null;
      run.pendingLevel -= 1;
      saveRun();
      S.play('select');
      toast(o.kind === 'skill' ? `${SKILLS[o.id].icon} ${SKILLS[o.id].name} を習得！` : `${E.STAT_OPTS[o.k].icon} ${E.STAT_OPTS[o.k].label}`, 1400);
      resume();
    },
    relicPick(i) {
      const id = run.pendingRelics && run.pendingRelics[+i];
      if (!id) return;
      E.gainRelic(run, id);
      run.pendingRelics = null;
      saveRun();
      S.play('open');
      toast(`${RELICS[id].icon} ${RELICS[id].name} を手に入れた！`, 1600);
      resume();
    },
    evPick(i) {
      const res = E.resolveEvent(run, +i);
      if (!res) return;
      S.play('select');
      const ev = E.EVENTS[run.room.event];
      if (res.battle) {
        saveRun();
        show(`${roomHead(ev.icon, ev.title)}<div class="room-text result">${nl2br(res.text)}</div>
          <div class="opt-col"><button class="btn danger big" data-act="next">⚔️ 戦闘開始</button></div>`, 'room');
        return;
      }
      run.room.result = res.text;
      saveRun();
      renderRoomResult();
    },
    openChest() {
      const t = run.room.treasure;
      E.takeTreasure(run);
      const parts = [`🪙 ${Math.round(t.gold * (E.has(run, 'coin') ? 1.4 : 1))}G を手に入れた！`];
      if (t.relic) parts.push(`${RELICS[t.relic].icon} ${RELICS[t.relic].name}\n「${RELICS[t.relic].desc}」`);
      if (t.item) parts.push(`${ITEMS[t.item].icon} ${ITEMS[t.item].name} を手に入れた！`);
      run.room.result = parts.join('\n\n');
      saveRun();
      S.play('open');
      const c = document.querySelector('.chest');
      if (c) { c.classList.add('opening'); c.innerHTML = P.sprite('sparkle', 9); }
      setTimeout(renderRoomResult, 650);
    },
    restHeal() {
      const h = E.restHeal(run);
      run.room.result = `ぐっすり眠った。\nHPが ${h} 回復した。`;
      saveRun();
      S.play('heal');
      renderRoomResult();
    },
    restTrain() { run.room.training = true; S.play('tap'); renderRest(); },
    trainBack() { run.room.training = false; S.play('tap'); renderRest(); },
    trainPick(i) {
      const o = E.restTrainOptions(run)[+i];
      E.applyOption(run, o);
      run.room.result = `汗を流して鍛錬した。\n${E.STAT_OPTS[o.k].icon} ${E.STAT_OPTS[o.k].label}`;
      saveRun();
      S.play('level');
      renderRoomResult();
    },
    buy(i) {
      const it = run.room.shop[+i];
      if (it && it.kind === 'skill' && run.skills.length >= E.MAX_SKILLS) return toast('これ以上スキルを覚えられない');
      if (it && it.kind === 'service' && run.hp >= run.base.maxHp) return toast('HPは満タンだ');
      if (E.buy(run, +i)) {
        S.play('coin');
        saveRun();
        renderShop();
      }
    },
  };

  // ───────── 入力
  let lpTimer = null;
  let lpFired = false;
  let lpStart = null;
  document.addEventListener('pointerdown', (e) => {
    S.init();
    if (M) M.init();
    lpFired = false;
    const el = e.target.closest('[data-tip]');
    if (!el) return;
    lpStart = { x: e.clientX, y: e.clientY };
    lpTimer = setTimeout(() => {
      lpFired = true;
      toast(el.dataset.tip, 2600);
    }, 450);
  }, { passive: true });
  const cancelLp = () => { clearTimeout(lpTimer); lpTimer = null; };
  document.addEventListener('pointerup', cancelLp, { passive: true });
  document.addEventListener('pointercancel', cancelLp, { passive: true });
  document.addEventListener('pointermove', (e) => {
    if (lpTimer && lpStart && Math.hypot(e.clientX - lpStart.x, e.clientY - lpStart.y) > 12) cancelLp();
  }, { passive: true });
  document.addEventListener('contextmenu', (e) => e.preventDefault());
  document.addEventListener('touchstart', () => {}, { passive: true });

  document.addEventListener('click', (e) => {
    if (lpFired) { lpFired = false; e.preventDefault(); e.stopPropagation(); return; }
    const el = e.target.closest('[data-act]');
    if (!el || el.disabled) return;
    const fn = ACT[el.dataset.act];
    if (fn) fn(el.dataset.arg, el);
  });

  // ダブルタップズーム防止（iOS）
  let lastTouch = 0;
  document.addEventListener('touchend', (e) => {
    const now = Date.now();
    if (now - lastTouch < 320 && e.target.closest('button, .enemy')) e.preventDefault();
    lastTouch = now;
  }, { passive: false });

  // ───────── 起動
  if ('serviceWorker' in navigator && location.protocol !== 'file:') {
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('sw.js').catch(() => {});
    });
  }
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') { saveRun(); saveMeta(); if (M) M.pause(); }
    else if (M) M.resume();
  });

  renderTitle();
})();
