/* ネオクエスト — ゲームデータ定義 */
(function (root) {
  'use strict';

  const CLASSES = {
    knight: {
      name: '剣士', icon: '🛡️', color: '#5ee7ff',
      desc: '高い耐久力と堅実な物理攻撃。シールドで攻撃を受け止める。初心者向け。',
      hp: 78, mp: 20, atk: 9, mag: 3, def: 3, crit: 5,
      skills: ['power', 'ironwall'],
      pool: ['power', 'ironwall', 'whirl', 'warcry', 'execute', 'bash', 'counter', 'firstaid', 'meditate'],
      favor: ['maxHp', 'atk', 'def'],
    },
    mage: {
      name: '魔導士', icon: '🔮', color: '#c77dff',
      desc: '打たれ弱いが強力な魔法を操る。MP管理が勝負の鍵。上級者向け。',
      hp: 50, mp: 40, atk: 5, mag: 11, def: 1, crit: 5,
      skills: ['fire', 'heal'],
      pool: ['fire', 'heal', 'blizzard', 'thunder', 'manashield', 'meteor', 'drain', 'curse', 'meditate'],
      favor: ['mag', 'maxMp', 'maxHp'],
    },
    rogue: {
      name: '盗賊', icon: '🗡️', color: '#7dffb0',
      desc: '連撃・毒・会心で敵を翻弄する。ゴールドも盗める。テクニカル。',
      hp: 64, mp: 26, atk: 8, mag: 4, def: 2, crit: 18,
      skills: ['double', 'venom'],
      pool: ['double', 'venom', 'steal', 'smoke', 'backstab', 'flurry', 'toxic', 'firstaid', 'meditate'],
      favor: ['atk', 'crit', 'maxHp'],
    },
  };

  /*
   * スキル定義
   * target: one | all | random | self
   * stat/mult/hits: ダメージ計算
   * status: 対象に付与 [[key, n, chance?]]
   * self: 自分に付与 [[key, n]]
   */
  const SKILLS = {
    // 剣士
    power:    { name: '強打', icon: '💥', mp: 5, target: 'one', stat: 'atk', mult: 2.0, desc: '力を込めた一撃（攻撃×2.0）' },
    ironwall: { name: '鉄壁', icon: '🛡️', mp: 4, target: 'self', shield: { base: 10, def: 3 }, desc: 'シールド 10＋防御×3' },
    whirl:    { name: '旋風斬', icon: '🌀', mp: 7, target: 'all', stat: 'atk', mult: 1.0, desc: '敵全体に攻撃×1.0' },
    warcry:   { name: '雄叫び', icon: '📣', mp: 5, target: 'self', self: [['str', 3]], desc: 'この戦闘中、攻撃力+3（重ねがけ可）' },
    execute:  { name: '処刑', icon: '⚰️', mp: 6, target: 'one', stat: 'atk', mult: 1.4, execute: { below: 0.4, mult: 2.2 }, desc: '攻撃×1.4。HP40%以下の敵には2.2倍' },
    bash:     { name: '盾撃', icon: '🔨', mp: 4, target: 'one', stat: 'atk', mult: 0.6, fromShield: 1.0, status: [['stun', 1, 0.35]], desc: '攻撃×0.6＋現在のシールド値。35%で気絶' },
    counter:  { name: '反撃の構え', icon: '⚔️', mp: 5, target: 'self', shield: { base: 6, def: 2 }, self: [['thorns', 4]], desc: 'シールド6＋防御×2。この戦闘中、被弾時に4反撃' },
    // 魔導士
    fire:     { name: 'ファイア', icon: '🔥', mp: 5, target: 'one', stat: 'mag', mult: 1.4, status: [['burn', 3]], desc: '魔力×1.4＋火傷3ターン' },
    heal:     { name: 'ヒール', icon: '💚', mp: 6, target: 'self', heal: { base: 10, mag: 1.5 }, desc: 'HP回復 10＋魔力×1.5' },
    blizzard: { name: 'ブリザド', icon: '❄️', mp: 9, target: 'all', stat: 'mag', mult: 0.9, status: [['stun', 1, 0.25]], desc: '敵全体に魔力×0.9。25%で凍結' },
    thunder:  { name: 'サンダー', icon: '⚡', mp: 7, target: 'one', stat: 'mag', mult: 2.2, desc: '雷の一撃（魔力×2.2）' },
    manashield:{ name: 'マナシールド', icon: '🔷', mp: 5, target: 'self', shield: { base: 5, mag: 1.4 }, desc: 'シールド 5＋魔力×1.4' },
    meteor:   { name: 'メテオ', icon: '☄️', mp: 16, target: 'all', stat: 'mag', mult: 1.9, desc: '敵全体に魔力×1.9の大魔法' },
    drain:    { name: 'ドレイン', icon: '🩸', mp: 6, target: 'one', stat: 'mag', mult: 1.2, drain: 0.6, desc: '魔力×1.2。与えたダメージの60%回復' },
    curse:    { name: 'カース', icon: '🌑', mp: 4, target: 'one', status: [['weak', 2], ['vuln', 2]], desc: '敵に弱体2・脆弱2を付与' },
    // 盗賊
    double:   { name: '二連撃', icon: '✌️', mp: 3, target: 'one', stat: 'atk', mult: 0.8, hits: 2, desc: '攻撃×0.8の2回攻撃' },
    venom:    { name: '毒刃', icon: '🐍', mp: 4, target: 'one', stat: 'atk', mult: 0.8, status: [['poison', 6]], desc: '攻撃×0.8＋毒6' },
    steal:    { name: '盗む', icon: '💰', mp: 2, target: 'one', stat: 'atk', mult: 0.6, steal: [6, 14], desc: '攻撃×0.6＋ゴールドを盗む' },
    smoke:    { name: '煙玉', icon: '💨', mp: 4, target: 'self', self: [['evade', 2]], desc: '次の敵の攻撃2回を回避' },
    backstab: { name: '急所突き', icon: '🎯', mp: 6, target: 'one', stat: 'atk', mult: 1.4, crit: 'always', desc: '攻撃×1.4。必ず会心' },
    flurry:   { name: '乱れ斬り', icon: '🌪️', mp: 8, target: 'random', stat: 'atk', mult: 0.6, hits: 5, desc: 'ランダムな敵に攻撃×0.6を5回' },
    toxic:    { name: '毒霧', icon: '🧪', mp: 6, target: 'all', status: [['poison', 5]], desc: '敵全体に毒5' },
    // 共通
    firstaid: { name: '応急手当', icon: '🩹', mp: 4, target: 'self', heal: { base: 12, maxHp: 0.08 }, desc: 'HP回復 12＋最大HP×8%' },
    meditate: { name: '瞑想', icon: '🧘', mp: 0, target: 'self', mpGain: 10, cleanse: true, desc: 'MP+10、弱体系の状態異常を解除' },
  };

  const STATUS = {
    poison: { name: '毒', icon: '☠️', bad: true, desc: 'ターン開始時、数値分ダメージ。毎ターン1減少' },
    burn:   { name: '火傷', icon: '🔥', bad: true, desc: 'ターン開始時ダメージ。数値＝残りターン' },
    stun:   { name: '気絶', icon: '💫', bad: true, desc: '行動できない' },
    weak:   { name: '弱体', icon: '🥀', bad: true, desc: '与ダメージ-25%' },
    vuln:   { name: '脆弱', icon: '💔', bad: true, desc: '被ダメージ+50%' },
    str:    { name: '筋力', icon: '💪', bad: false, desc: '攻撃のダメージ増加' },
    evade:  { name: '回避', icon: '💨', bad: false, desc: '次の攻撃を回避' },
    thorns: { name: '反撃', icon: '🌵', bad: false, desc: '攻撃を受けると反撃ダメージ' },
    regen:  { name: '再生', icon: '🌿', bad: false, desc: 'ターン開始時HP回復' },
  };

  const RELICS = {
    fang:    { name: '吸血の牙', icon: '🦷', desc: '攻撃が命中するたびHP+2' },
    stone:   { name: '賢者の石', icon: '💎', desc: '毎ターンのMP回復量+2' },
    heart:   { name: '鋼の心臓', icon: '🫀', desc: '最大HP+16', stat: { maxHp: 16 } },
    mask:    { name: '怒りの仮面', icon: '🎭', desc: 'HP50%以下のとき与ダメージ+30%' },
    coin:    { name: '幸運のコイン', icon: '🪙', desc: '獲得ゴールド+40%' },
    thorn:   { name: '棘の鎧', icon: '🌵', desc: '攻撃を受けると攻撃者に3ダメージ' },
    amulet:  { name: '守護の護符', icon: '🧿', desc: '戦闘開始時シールド+14' },
    vial:    { name: '毒の小瓶', icon: '🧪', desc: '通常攻撃で毒2を付与' },
    phoenix: { name: '不死鳥の羽', icon: '🪶', desc: '一度だけ、倒れたときHP50%で復活' },
    axe:     { name: '狂戦士の斧', icon: '🪓', desc: '与ダメージ+25%、被ダメージ+15%' },
    ring:    { name: '炎の指輪', icon: '💍', desc: 'スキル攻撃で火傷2を付与' },
    glasses: { name: '学者の眼鏡', icon: '👓', desc: '獲得EXP+30%' },
    star:    { name: '星のかけら', icon: '⭐', desc: '会心率+12%', stat: { crit: 12 } },
    crown:   { name: '覇者の冠', icon: '👑', desc: '戦闘開始時、敵全体に脆弱2' },
    nut:     { name: '命の木の実', icon: '🌰', desc: '戦闘勝利時HP+7' },
    tome:    { name: '古の魔導書', icon: '📕', desc: '魔力+3', stat: { mag: 3 } },
    gauntlet:{ name: '剛力の籠手', icon: '🥊', desc: '攻撃力+3', stat: { atk: 3 } },
    hourglass:{ name: '時の砂時計', icon: '⏳', desc: '3ターン毎にMP+8' },
    cloak:   { name: '影のマント', icon: '🧥', desc: '戦闘開始時、回避1' },
    potionbelt:{ name: '薬師のベルト', icon: '🎒', desc: 'ポーションの回復量+50%' },
  };

  const ITEMS = {
    potion:   { name: 'ポーション', icon: '🍶', price: 30, desc: 'HPを最大値の40%回復' },
    ether:    { name: 'エーテル', icon: '💧', price: 25, desc: 'MPを20回復' },
    bomb:     { name: '爆弾', icon: '💣', price: 40, desc: '敵全体に20＋階層×2ダメージ' },
    antidote: { name: '万能薬', icon: '🌿', price: 25, desc: '状態異常を全て解除しHP+10' },
    elixir:   { name: 'エリクサー', icon: '🍾', price: 95, desc: 'HPとMPを全回復' },
  };

  /*
   * 敵の行動
   * t: atk | block | buff | debuff | heal | charge | summon
   */
  const A = (p, extra) => Object.assign({ t: 'atk', p: p, w: 2 }, extra || {});
  const ENEMIES = {
    // ── 第1層 (1-5F)
    rat:     { name: '大ネズミ', icon: '🐀', tier: 1, hp: 16, atk: 5, def: 0, xp: 6, gold: [4, 8],
      moves: [A(1, { w: 3, name: 'かみつき' }), A(0.6, { h: 2, name: 'ひっかき' })] },
    bat:     { name: '吸血コウモリ', icon: '🦇', tier: 1, hp: 12, atk: 4, def: 0, xp: 5, gold: [3, 7],
      moves: [A(1, { w: 3, drain: 1, name: '吸血' }), A(0.8, { st: [['weak', 1]], name: '超音波' })] },
    shroom:  { name: '毒キノコ', icon: '🍄', tier: 1, hp: 24, atk: 4, def: 1, xp: 7, gold: [5, 9],
      moves: [{ t: 'debuff', st: [['poison', 3]], w: 2, name: '胞子' }, A(1, { w: 2, name: '体当たり' }), { t: 'block', v: 6, w: 1, name: '硬化' }] },
    snake:   { name: '毒ヘビ', icon: '🐍', tier: 1, hp: 20, atk: 5, def: 0, xp: 7, gold: [5, 9],
      moves: [A(0.8, { st: [['poison', 2]], name: '毒牙' }), A(1.2, { name: 'しめつけ' })] },
    goblin:  { name: 'ゴブリン', icon: '👺', tier: 1, hp: 28, atk: 6, def: 1, xp: 9, gold: [8, 14],
      moves: [A(1, { w: 3, name: 'こん棒' }), { t: 'buff', v: 2, w: 1, name: '雄叫び' }, { t: 'block', v: 6, w: 1, name: '身構える' }] },
    spider:  { name: '大蜘蛛', icon: '🕷️', tier: 1, hp: 62, atk: 7, def: 2, xp: 24, gold: [25, 35], elite: true,
      moves: [A(1, { st: [['weak', 2]], name: '粘糸' }), A(0.5, { h: 3, name: '連続噛みつき' }), { t: 'debuff', st: [['poison', 4]], w: 1, name: '毒液' }] },
    wolf:    { name: '銀牙の狼', icon: '🐺', tier: 1, hp: 66, atk: 8, def: 1, xp: 24, gold: [25, 35], elite: true,
      moves: [A(0.7, { h: 2, name: '連牙' }), A(1.4, { name: '飛びかかり' }), { t: 'buff', v: 3, w: 1, name: '遠吠え' }] },
    mimic:   { name: 'ミミック', icon: '📦', tier: 1, hp: 70, atk: 9, def: 3, xp: 30, gold: [50, 70], elite: true,
      moves: [A(1.3, { name: 'かぶりつき' }), A(0.6, { h: 3, name: '乱暴' }), { t: 'block', v: 10, w: 1, name: '蓋を閉じる' }] },
    ogre:    { name: 'オーガキング', icon: '👹', tier: 1, hp: 125, atk: 10, def: 2, xp: 60, gold: [80, 100], boss: true,
      seq: [A(1.1, { name: '殴りつけ' }), { t: 'block', v: 8, self: [['str', 2]], name: '咆哮' }, A(0.6, { h: 3, name: '地団駄' }), { t: 'charge', name: '力を溜めている…' }],
      release: A(2.1, { name: '大地割り' }) },

    // ── 第2層 (6-10F)
    skeleton:{ name: '骸骨兵', icon: '💀', tier: 2, hp: 36, atk: 8, def: 3, xp: 14, gold: [10, 16],
      moves: [A(1, { w: 3, name: '斬りつけ' }), { t: 'block', v: 8, w: 1, name: '盾を構える' }, A(0.6, { h: 2, name: '二段斬り' })] },
    ghost:   { name: '亡霊', icon: '👻', tier: 2, hp: 28, atk: 7, def: 0, xp: 14, gold: [10, 16], st: { evade: 1 },
      moves: [A(1, { st: [['weak', 2]], name: '呪いの手' }), { t: 'debuff', st: [['vuln', 2]], w: 1, name: '恐怖' }, A(1.2, { name: '憑依' })] },
    zombie:  { name: 'ゾンビ', icon: '🧟', tier: 2, hp: 50, atk: 8, def: 1, xp: 15, gold: [9, 15], st: { regen: 99 }, regenPow: 3,
      moves: [A(1.1, { w: 3, name: '噛みつき' }), A(0.8, { st: [['poison', 3]], name: '腐敗の爪' })] },
    scorpion:{ name: '大サソリ', icon: '🦂', tier: 2, hp: 36, atk: 7, def: 2, xp: 15, gold: [10, 16],
      moves: [A(0.9, { st: [['poison', 4]], name: '毒針' }), A(0.6, { h: 2, w: 1, name: 'はさみ' })] },
    darkmage:{ name: '闇の魔術師', icon: '🧙', tier: 2, hp: 32, atk: 9, def: 1, xp: 16, gold: [12, 18],
      moves: [A(1.3, { name: 'ダークボール' }), { t: 'heal', v: 16, w: 1, name: '闇の癒し' }, { t: 'debuff', st: [['weak', 2]], w: 1, name: '呪詛' }] },
    golem:   { name: 'ストーンゴーレム', icon: '🗿', tier: 2, hp: 120, atk: 11, def: 5, xp: 45, gold: [35, 50], elite: true,
      seq: [{ t: 'block', v: 15, name: '岩の守り' }, A(1.4, { name: '岩拳' }), A(1, { name: '踏みつけ' }), { t: 'charge', name: 'エネルギー充填…' }],
      release: A(2.4, { name: 'ギガプレス' }) },
    minotaur:{ name: 'ミノタウロス', icon: '🐂', tier: 2, hp: 92, atk: 11, def: 3, xp: 45, gold: [35, 50], elite: true,
      moves: [A(1.2, { w: 3, name: '大斧' }), { t: 'buff', v: 4, w: 1, name: '狂乱' }, A(0.7, { h: 3, w: 1, name: '猛突進' })] },
    vampire: { name: 'ヴァンパイア卿', icon: '🧛', tier: 2, hp: 215, atk: 12, def: 3, xp: 120, gold: [120, 150], boss: true,
      seq: [A(1.2, { drain: 0.5, name: '吸血' }), { t: 'summon', id: 'bat', name: '眷属召喚' }, A(0.6, { h: 3, name: '血の刃' }), { t: 'debuff', st: [['weak', 2], ['vuln', 2]], name: '血の呪縛' }, A(1.7, { name: 'ブラッドクロー' })] },

    // ── 第3層 (11-15F)
    troll:   { name: 'トロール', icon: '🧌', tier: 3, hp: 85, atk: 12, def: 3, xp: 26, gold: [16, 24], st: { regen: 99 }, regenPow: 6,
      moves: [A(1.1, { w: 3, name: '棍棒' }), A(1.7, { w: 1, name: '叩き潰し' })] },
    flame:   { name: '炎の精霊', icon: '🔥', tier: 3, hp: 55, atk: 11, def: 1, xp: 24, gold: [15, 22],
      moves: [A(1, { st: [['burn', 3]], name: '灼熱' }), A(0.5, { h: 4, name: '火の粉' })] },
    wyvern:  { name: 'ワイバーン', icon: '🐲', tier: 3, hp: 72, atk: 13, def: 2, xp: 27, gold: [16, 24],
      moves: [A(0.7, { h: 2, name: '爪撃' }), A(1.4, { name: '急降下' }), A(1, { st: [['vuln', 2]], name: '咆哮' })] },
    imp:     { name: 'インプ', icon: '😈', tier: 3, hp: 48, atk: 11, def: 1, xp: 22, gold: [14, 20],
      moves: [{ t: 'debuff', st: [['weak', 2]], w: 1, name: '悪戯' }, A(1.2, { w: 3, name: '三叉槍' }), { t: 'buff', v: 3, all: true, w: 1, name: '悪魔の囁き' }] },
    reaper:  { name: '死神', icon: '☠️', tier: 3, hp: 170, atk: 15, def: 3, xp: 70, gold: [50, 70], elite: true,
      moves: [A(1.2, { st: [['vuln', 2]], name: '魂刈り' }), A(0.55, { h: 4, name: '死の舞' }), { t: 'debuff', st: [['weak', 2], ['poison', 5]], w: 1, name: '冥府の霧' }] },
    chimera: { name: 'キマイラ', icon: '🦁', tier: 3, hp: 180, atk: 14, def: 4, xp: 70, gold: [50, 70], elite: true,
      moves: [A(0.7, { h: 3, name: '三首の牙' }), A(1, { st: [['burn', 3]], name: '火炎' }), { t: 'buff', v: 3, w: 1, name: '咆哮' }] },
    dragon:  { name: '古竜ネオドラグ', icon: '🐉', tier: 3, hp: 400, atk: 16, def: 5, xp: 0, gold: [0, 0], boss: true, final: true,
      seq: [A(1.2, { name: '竜爪' }), { t: 'block', v: 22, self: [['str', 3]], name: '竜鱗の守り' }, A(0.7, { h: 3, name: '尾撃' }), { t: 'debuff', st: [['vuln', 2], ['weak', 2]], name: '竜の威圧' }, { t: 'charge', name: '口に炎が満ちていく…' }],
      release: A(2.3, { st: [['burn', 4]], name: 'ネオ・ブレス' }) },
  };

  const ENCOUNTERS = {
    1: {
      easy: [['rat'], ['bat'], ['shroom'], ['snake']],
      battle: [['rat', 'bat'], ['shroom', 'bat'], ['goblin'], ['snake', 'rat'], ['bat', 'bat', 'bat'], ['goblin', 'rat']],
      elite: [['spider'], ['wolf']],
      boss: ['ogre'],
    },
    2: {
      battle: [['skeleton', 'bat'], ['ghost', 'ghost'], ['zombie', 'scorpion'], ['darkmage', 'skeleton'], ['scorpion', 'scorpion'], ['zombie', 'ghost'], ['darkmage', 'zombie']],
      elite: [['golem'], ['minotaur']],
      boss: ['vampire'],
    },
    3: {
      battle: [['troll', 'imp'], ['flame', 'flame'], ['wyvern', 'imp'], ['imp', 'imp', 'flame'], ['troll', 'flame'], ['wyvern', 'flame']],
      elite: [['reaper'], ['chimera']],
      boss: ['dragon'],
    },
  };

  const ROOMS = {
    battle:   { name: '戦闘', icon: '⚔️', desc: '魔物の群れ' },
    elite:    { name: '強敵', icon: '💀', desc: '手強い敵。レリックを落とす' },
    event:    { name: '？？？', icon: '❓', desc: '何かが起こる' },
    treasure: { name: '宝箱', icon: '🎁', desc: 'お宝の気配' },
    shop:     { name: '商人', icon: '🛒', desc: 'アイテムやレリックを購入' },
    rest:     { name: '焚き火', icon: '🔥', desc: '休息か修練' },
    boss:     { name: 'ボス', icon: '👑', desc: '階層の主' },
  };

  const UPGRADES = {
    hp:     { name: '生命の祝福', icon: '❤️', desc: '初期最大HP+8', max: 5, cost: 15 },
    power:  { name: '力の祝福', icon: '💪', desc: '初期攻撃力・魔力+1', max: 3, cost: 30 },
    gold:   { name: '富の祝福', icon: '💰', desc: '初期ゴールド+25', max: 4, cost: 12 },
    potion: { name: '薬草の祝福', icon: '🍶', desc: '初期ポーション+1', max: 2, cost: 25 },
    xp:     { name: '知恵の祝福', icon: '📘', desc: '獲得EXP+10%', max: 3, cost: 20 },
    relic:  { name: '遺物の祝福', icon: '🏺', desc: 'ランダムなレリックを1つ持って開始', max: 1, cost: 80 },
  };

  root.NeoData = { CLASSES, SKILLS, STATUS, RELICS, ITEMS, ENEMIES, ENCOUNTERS, ROOMS, UPGRADES };
  if (typeof module !== 'undefined') module.exports = root.NeoData;
})(typeof window !== 'undefined' ? window : globalThis);
