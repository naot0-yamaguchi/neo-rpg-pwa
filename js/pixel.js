/* ネオクエスト — ドット絵スプライト（文字列で定義し、canvasで描画） */
(function (root) {
  'use strict';

  // 共通パレット（'.'＝透明、'K'＝自動アウトライン）
  const PAL = {
    0: '#160f22', 1: '#2f2a42', 2: '#5b5674', 3: '#9b98b3', 4: '#eeecf6',
    r: '#7a1c2e', R: '#d63c41', p: '#f59a8e',
    o: '#a8501b', O: '#ee8a2c', y: '#f7cb47', Y: '#fff4b5',
    g: '#22603a', G: '#4bab4f', l: '#a9e271',
    b: '#21367a', B: '#3c70d8', c: '#6ec8ef', C: '#d0f2ff',
    v: '#46266f', V: '#8a4ccc', m: '#d890f0',
    n: '#4c2c1c', N: '#8c5831', t: '#d49e62', s: '#f6caa2',
    K: '#0a0710',
  };

  /*
   * スプライト定義：{ m: 1|2, d: [行...] }
   *   m:1 → 左半分を左右反転して連結（偶数幅）
   *   m:2 → 中央列を共有して反転（奇数幅）
   */
  const S = {
    // ─────────────── 職業
    knight: { m: 1, d: [
      '.......c', '......cC', '.....cCc', '....3443', '...34444', '..334444', '..333333', '..300000',
      '..333303', '..233333', 'BBB23333', 'BcBB2333', 'BBBB3y33', '.BB23333', '..222333', '..111222',
    ] },
    mage: { m: 1, d: [
      '.......v', '......vV', '.....vVV', '.....VVm', '....vVVV', '....yyyy', '.vvvVVVV', 'vVVVVVVV',
      '....ssss', '....s0ss', '....ssss', '...44444', '..VV4444', '.VVVV444', '.VVVVV44', 'VVVVVVVy',
    ] },
    rogue: { m: 1, d: [
      '........', '.....ggg', '....gGGG', '...gGGGG', '..gGG000', '..gG0sss', '..gGsy0s', '..gG1111',
      '..gG1111', '..gGG111', '.gGGGGGG', 'gGGGNGGG', 'gGGGGNGG', 'gGGGGGNG', 'gGGGGGGN', '.ggggggg',
    ] },

    // ─────────────── 第一層
    rat: { d: [
      '................', '................', '................', '................',
      '................', '....33..........', '...3pp3.........', '..32223333......',
      '.3022222223.....', 'p2222222222223..', '.22222222222233.', '..222222222222.3',
      '...22.2222.22..3', '...tt..tt..tt.3.', '..............3.', '................',
    ] },
    bat: { m: 1, d: [
      '........', '........', '........', 'v.......', 'vv....v.', 'vVv...vv', 'vVVv.vvv', 'vVVVvvRv',
      'vVVVVvvv', 'vVVVVvv4', 'vV.VVVvv', 'v..VV.vv', 'v..V...v', '........',
    ] },
    shroom: { m: 1, d: [
      '........', '........', '.....VVV', '...VVmmV', '..VVmmVV', '.VVVVVVV', '.VmmVVVV', 'VVVVVVVV',
      'vvvvvvvv', '....tsss', '....t0ss', '....tsss', '....tss0', '....tsss', '...ttsss', '........',
    ] },
    snake: { d: [
      '................', '................', '....GGG.........', '...GlGGG........',
      '...G0GGGG.......', '....GGGGG.......', '.R...GGGG.......', '..RR..GGG.......',
      '.......GGG......', '....gggGGGGG....', '...gGGGGGGGGG...', '..gGGllllllGGG..',
      '..gGGGGGGGGGGG..', '...gGGllllGGGg..', '....gggggggggg..', '................',
    ] },
    goblin: { m: 1, d: [
      '........', '........', '......GG', '....GGGG', 'GG.GGGGG', '.GGGGGGG', '..GGy0GG', '...GGGGG',
      '...GG400', '....GGGG', '....NNNN', '...NnNNN', '...GNNNN', '....NNNN', '.....nn.', '....nnn.',
    ] },
    spider: { m: 1, d: [
      '........', '.1......', '..1.....', '...1..vv', '....1vRv', '......vv', '.1111vvv', '1....vVV',
      '....1vVV', '...1.vVv', '..1..vvv', '.1..1.vv', '1..1....', '...1....',
    ] },
    wolf: { m: 1, d: [
      '........', '.3......', '.33.....', '.3p3....', '.3pp3333', '..333333', '.3333333', '.33y0333',
      '.3333344', '..333440', '...33444', '....3444', '.....344', '....3333', '...23333', '..2.2333',
    ] },
    mimic: { m: 1, d: [
      '........', '........', '.nNNNNNN', 'nNttNNNy', 'nNNNNNNy', 'n4040404', 'n000y000', 'n00000RR',
      'n0000RRR', 'n0404040', 'nNNNNNNN', 'nNttNNNy', 'nNNNNNNN', '.nnnnnnn',
    ] },
    ogre: { m: 1, d: [
      '............', '........y..y', '........yy.y', '........yyyR', '...3....yyyy', '...33.rRRRRR',
      '....33RRRRRR', '.....RRRRRRR', '.....RrrRRRR', '.....Ry0RRRR', '.....RRRRRrr', '.....RRRRrrr',
      '.....R4RRRRR', '.....R4R0000', '......RRRRRR', '..NNNNNRRRRR', '.NNtNNNRRRRR', 'RRNNNNRRRRrR',
      'RRR.RRRRRRrR', 'RRR.RRRRRRRR', 'RRR.nnnnnnnn', 'rrr.NNNNNNNy', '....NNNN.NNN', '....nnnn.nnn',
    ] },

    // ─────────────── 第二層
    skeleton: { m: 1, d: [
      '........', '.....444', '....4444', '...44444', '...40044', '...40044', '...44440', '....4444',
      '....4040', '.....444', '......33', '...33333', '......33', '...33333', '......33', '....3333',
    ] },
    ghost: { m: 1, d: [
      '........', '........', '.....CCC', '...CCCCC', '..CCCCCC', '..CC0CCC', '.CCC0CCC', '.CCCCCCC',
      '.CCCCCC0', '.CCCCCC0', 'cCCCCCCC', 'cCCCCCCC', '.cCCCCCC', '.cCcCCcC', '.c.c.cc.',
    ] },
    zombie: { m: 1, d: [
      '........', '....nnnn', '...nnlll', '...lllll', '...lR0ll', '...lllll', '...llG00', '....llll',
      '..bBBBBB', '.bBBBBBB', 'lbBBbBBB', 'l.BBBBBB', 'l.bBB.BB', '..nnnnnn', '...nn..n', '...00.00',
    ] },
    scorpion: { d: [
      '................', '........OOOO....', '.......O....O...', '......R.....O...',
      '............O...', '...........OO...', '.........OOO....', '.OO.....OOo.....',
      'O..O..OOOO......', 'OO.OOOOOOOO.....', '.OOOOyOOOOOOO...', '...OOOOOOOOOOO..',
      '...o.o.o.o.o....', '..o.o.o.o.o.....', '................',
    ] },
    darkmage: { d: [
      '................', '......VVV.......', '.....VVVVV......', '....VVVVVVV.....',
      '....V00000V..y..', '....V0y0y0V.yYy.', '....VV000VV..y..', '...VVVVVVVVV.N..',
      '..VVVvVVVvVVVN..', '..VVvVVVVVvssN..', '..VVvVVVVVvVVN..', '..VvVVVVVVVvVN..',
      '.VVvVVVVVVVvVN..', '.VVVVVVVVVVVVN..', 'vvvvvvvvvvvvvN..', '.............N..',
    ] },
    golem: { m: 1, d: [
      '........', '....2222', '...23333', '...33333', '...3c333', '...33333', '.2222222', '23332333',
      '23332333', '2333233c', '2333233c', '22232333', '.22.2222', '....222.', '...2222.',
    ] },
    minotaur: { m: 1, d: [
      '........', '3.......', '33......', '.33..nnn', '..33NNNN', '...NNNNN', '...NNRNN', '...NNNNN',
      '....Nttt', '....Nt0t', '....Ntty', '..NNNNNN', '.NNNNNNN', 'NNNnNNNN', 'NN.nNNNN', 'N..nnnnn',
    ] },
    vampire: { m: 1, d: [
      '............', '............', '........1111', '.......11111', '......111111', '......111441',
      '.rr...144444', '.rRr..4R0444', '..rRr.444444', '..rRr.444434', '...rRr444444', '...rRr.44000',
      '...rRr..4404', '...vvrRv4444', '..vvvrRvv444', '.vvvvrRvv44R', 'vvvvvrRvv44R', 'vvvvvvrRv444',
      'vvVvvvvrRvvv', 'vvVvvvvvrRvv', 'vvVvvvvvrRvv', 'vvVvvvvvvvrv', 'vvvvvvvvvvvv', '.vvvvvvvvvv.',
    ] },

    // ─────────────── 第三層
    troll: { m: 1, d: [
      '........', '........', '....gggg', '...g3333', '...33333', '...33033', '...33322', '...33322',
      '...34333', '...34000', '.3333333', '33332333', '333.3333', '33..NNNN', '....33.3', '....22.2',
    ] },
    flame: { m: 1, d: [
      '........', '...R....', '...RO..R', '..ROO.RO', '..ROOROO', '.ROOOOOO', '.ROyOOOO', 'ROOyyyOO',
      'ROyy0yyy', 'ROyyyyyy', '.ROyy0yy', '.ROyyYYY', '..ROyYYY', '...ROOyy', '....RROO',
    ] },
    wyvern: { m: 1, d: [
      '........', 'g.......', 'gg......', 'gGg.....', 'gGGg..GG', 'gGGGgGGG', 'gGlGGGyG', 'gGllgGGG',
      'gGlGgGll', 'gG.GgGll', 'g..ggGll', 'g...gGll', '.....GGl', '.....G.G', '....RR..',
    ] },
    imp: { m: 1, d: [
      '........', '.....3..', '....3RRR', '....RRRR', '....RyRR', '....R040', '.....RRR', 'vv..RRRR',
      'vvvRRRRR', '.vvRrRRR', '..vRrRRR', '....RRRR', '....RR..', '....rr..',
    ] },
    reaper: { d: [
      '........3333333.', '......334.....N.', '.....34.......N.', '....3...111...N.',
      '......1111111.N.', '.....11444411.N.', '.....14R44R41.N.', '.....11444411.N.',
      '....11114411114.', '...1111111111.N.', '...1v111111111N.', '..11v1111v1111N.',
      '..1v11111v1111N.', '..1v1111v11111N.', '.11111111111111.', '.1.1.1.1.1.1..N.',
    ] },
    chimera: { m: 1, d: [
      '....3...', '..o.oo.o', '.ooOOoOO', '.oOOOOOO', 'oOOOtttt', 'oOOt0ttt', 'oOOttttt', 'oOOOttnn',
      'oOOtt000', 'oOOOt4tt', '.oOOtttt', '.oOOOOOO', '..oOOOOO', '...oo.oo',
    ] },
    dragon: { m: 1, d: [
      '............', 'R.......3...', 'Rr......33..', 'RrR......3..', 'RrrR.....RRR', 'RrrrR...RRRR',
      'RrrrrR.RRRRR', 'RrrrrrRRyRRR', 'RrrrrrRRRRRR', 'RrrrrR..RRRR', 'RrrrR...RpRR', 'RrrR....R0RR',
      'Rr......4R4R', 'R.....RRRRRR', '.....RRRRyyy', '....RRRRRyyy', '...RRRRRRyYy', '..RRrRRRRyyy',
      '..RRrRRRRyYy', '..rRRRRRRyyy', '...rRRRRRRyy', '...44rRRR.RR', '....rrr...rR', '............',
    ] },

    // ─────────────── アイコン
    sword: { d: ['......44', '.....4C4', '....4C4.', '.y.4C4..', '..y44...', '..Ny....', '.N..y...', 'N.......'] },
    xsword: { d: ['4.......4', '.4.....4.', '..4...4..', '...4.4...', '....4....', '...4.4...', '..y...y..', '.N.y.y.N.', 'N.......N'] },
    shield: { m: 2, d: ['ccccc', 'cBBBy', 'cByyy', 'cBBBy', '.cBBy', '.cBBB', '..cBB', '...cB', '....c'] },
    mshield: { m: 2, d: ['...c', '..cC', '.cCB', 'cCBB', '.cBB', '..cB', '...c'] },
    boom: { m: 2, d: ['....O', '.R.OO', '..OyY', '.OyYY', 'OOyYY', '.OyYY', '..OyY', '.R.OO', '....O'] },
    whirl: { d: ['..cccc..', '.c....c.', 'c..CC..c', 'c.C..C.c', 'c.C.C..c', 'c..C..c.', '.c...c..', '..ccc...'] },
    horn: { d: ['.......y', '......yy', '.y...yyy', '.yyyyyYy', '.yyyyyYy', '.y...yyy', '......yy', '.......y'] },
    coffin: { m: 2, d: ['..NN', '.NNN', 'NNNy', 'NNyy', 'NNNy', 'NNNy', '.NNN', '.NNN', '..NN'] },
    hammer: { d: ['.333333.', '.344443.', '.333333.', '....N...', '....N...', '....N...', '....N...', '...nNn..'] },
    fire: { m: 2, d: ['....R', '...RR', 'R..RO', 'R.ROO', 'RROOy', 'ROOyy', 'ROyyY', '.ROyY', '..ROO'] },
    heal: { m: 2, d: ['.GG..', 'GlGG.', 'GlGGG', 'GGGGG', '.GGGG', '..GGG', '...GG', '....G'] },
    heart: { m: 2, d: ['.RR..', 'RpRR.', 'RpRRR', 'RRRRR', '.RRRR', '..RRR', '...RR', '....R'] },
    snow: { m: 2, d: ['....c', '.c..c', '..c.c', '...cC', 'cccCC', '...cC', '..c.c', '.c..c', '....c'] },
    bolt: { d: ['.....yy.', '....yy..', '...yY...', '..yYyyy.', '....yy..', '...yy...', '..yy....', '.y......'] },
    meteor: { d: ['.......y.', '......O..', '....OOy..', '..ROOy...', '.ROyYy...', '.RyYYO...', '.ROyO....', '..RR.....'] },
    blood: { m: 2, d: ['...R', '...R', '..RR', '.RRR', 'RpRR', 'RpRR', 'RRRR', '.RRR', '..rr'] },
    drop: { m: 2, d: ['...B', '...B', '..BB', '.BBB', 'BcBB', 'BcBB', 'BBBB', '.BBB', '..bb'] },
    moon: { d: ['..vvv..', '.vVVVv.', 'vVmVVVv', 'vVVV0Vv', 'vVV00Vv', '.vVVVv.', '..vvv..'] },
    twin: { d: ['.4...4.', '.C...C.', '.4...4.', '.C...C.', '.4...4.', 'yyy.yyy', '.N...N.', '.N...N.'] },
    snakei: { d: ['...GGG..', '..G0GGR.', '..GGG...', '...GG...', '....GG..', '.....GG.', '.GG..GG.', '..GGGG..'] },
    moneybag: { m: 2, d: ['..NN', '...y', '.ttt', 'tttt', 'tttn', 'tttt', '.ttt'] },
    smoke: { d: ['...333...', '.3344333.', '334433333', '333333332', '.2333332.', '..22222..'] },
    target: { m: 2, d: ['..RRR', '.R444', 'R4RRR', 'R4R44', 'R4R4R', 'R4R44', 'R4RRR', '.R444', '..RRR'] },
    tornado: { d: ['ccccccccc', '.cCCCCCc.', '..ccccc..', '...CCCc..', '....ccc..', '...cCc...', '...cc....', '....c....'] },
    flask: { m: 2, d: ['..NN', '..34', '..34', '.3GG', '3GGl', '3GGG', '3GGG', '.333'] },
    potion: { m: 2, d: ['..NN', '..34', '..34', '.3RR', '3RRp', '3RRR', '3RRR', '.333'] },
    elixir: { m: 2, d: ['..yy', '..34', '..34', '.3yy', '3yyY', '3yyy', '3yyy', '.333'] },
    aid: { m: 2, d: ['.444', '4444', '444R', '44RR', '444R', '4444', '.444'] },
    lotus: { m: 2, d: ['....m', '...mm', '.m.mm', 'mmmmm', '.mmmm', 'GGmmm', '.GGGG'] },
    skull: { m: 2, d: ['.444', '4444', '4004', '4004', '4440', '.444', '.404'] },
    dizzy: { d: ['..y......', '.yYy.....', '..y...y..', '.....yYy.', '......y..', '.y.......', 'yYy......', '.y.......'] },
    weak: { m: 2, d: ['..mm', '..mm', '..mm', 'mmmm', '.mmm', '..mm', '...m'] },
    str: { m: 2, d: ['...R', '..RR', '.RRR', 'RRRR', '..RR', '..RR', '..RR'] },
    lvup: { m: 2, d: ['...c', '..cc', '.ccc', 'cccc', '..cc', '..cc', '..cc'] },
    vuln: { d: ['.RR...RR.', 'RpRR.RRRR', 'RpRR.RRRR', 'RRRRR.RRR', '.RRR.RRR.', '..RRR.R..', '...R.R...', '....R....'] },
    spikes: { d: ['...GG...', '...Gl.G.', 'G..Gl.G.', 'G..GlGG.', 'GGGGl...', '...Gl...', '...Gl...', '...GG...'] },
    leaf: { d: ['......GG', '....GGlG', '...GGlGG', '..GGlGG.', '.GGlGG..', '.GlGG...', '.lGG....', 'l.......'] },
    fang: { d: ['.4444.', '444443', '.4443.', '..443.', '..43..', '...3..'] },
    gem: { m: 2, d: ['..ccc', '.cCCc', 'ccccc', '.cBBB', '..cBB', '...cB', '....B'] },
    mask: { m: 2, d: ['.RRR', 'RRRR', 'R0RR', 'RRRR', 'RR00', '.RRR', '..RR'] },
    coin: { m: 2, d: ['..yy', '.yYY', 'yYyy', 'yYyo', 'yYyy', '.oyy', '..oo'] },
    amulet: { m: 2, d: ['..BB', '.BBB', 'BB44', 'B4c0', 'BB44', '.BBB', '..BB'] },
    feather: { d: ['.......O', '.....ROO', '....ROOy', '...ROOy.', '..ROOy..', '.ROyy...', '.Oy.....', 'N.......'] },
    axe: { d: ['.....N..', '.3333N..', '34443N..', '34443N..', '.3333N..', '.....N..', '.....N..', '.....n..'] },
    ring: { m: 2, d: ['..RR', '.yyR', 'y...', 'y...', 'y...', '.y..', '..yy'] },
    glasses: { d: ['.333.333.', '3cC333cC3', '3cc3.3cc3', '.333.333.'] },
    star: { m: 2, d: ['....y', '....y', '...yY', 'yyyyY', '.yyYY', '..yyy', '.yy.y', '.y...'] },
    crown: { m: 2, d: ['y...y', 'yy.yy', 'yyyyy', 'yRyyB', 'yyyyy', 'ooooo'] },
    nut: { m: 2, d: ['...n', '.NNN', 'NNNN', '.ott', '.ott', '..ot', '...o'] },
    book: { d: ['RRRRRRR.', 'rRRyyRR4', 'rRRRRRR4', 'rRRRRRR4', 'rRRRRRR4', 'rRRRRRR4', 'rrrrrrr4'] },
    bookb: { d: ['BBBBBBB.', 'bBByyBB4', 'bBBBBBB4', 'bBBBBBB4', 'bBBBBBB4', 'bBBBBBB4', 'bbbbbbb4'] },
    scroll: { d: ['tttttttt', '.ssssss.', '.s3333s.', '.ssssss.', '.s333ss.', '.ssssss.', 'tttttttt'] },
    fist: { d: ['.33333.', '3444443', '3242423', '3444443', '3333333', '.33333.', '..NNN..', '..NNN..'] },
    hourglass: { m: 2, d: ['NNNN', '.3yy', '..3y', '...3', '..3y', '.3yy', 'NNNN'] },
    cloak: { m: 2, d: ['..vv', '.vV0', '.vVV', 'vVVV', 'vVvV', 'vVvV', 'vvvv'] },
    pack: { m: 2, d: ['..n.', '.NNN', 'NNNN', 'NNtt', 'NNty', 'NNNN', '.nnn'] },
    bomb: { d: ['......y.', '.....Ny.', '..1111..', '.131111.', '.111111.', '.111111.', '..1111..'] },
    sparkle: { d: ['...y.....', '..yYy....', '...y...y.', '......yYy', '.y.....y.', 'yYy......', '.y.......'] },
    soul: { m: 2, d: ['...c', '..cC', '.cCC', 'cCCC', 'cC0C', 'cCCC', '.cCC', '..cc'] },
    question: { d: ['.yyyy.', 'yy..yy', '....yy', '...yy.', '..yy..', '......', '..yy..'] },
    chest: { m: 2, d: ['.nnnn', 'nNNNN', 'nNNNN', 'yyyyy', 'nNNy0', 'nNNNN', 'nNNNN', 'nnnnn'] },
    shop: { d: ['R4R4R4R4R', 'R4R4R4R4R', '.R.R.R.R.', '.N.....N.', '.N.yt..N.', '.NNNNNNN.', '.NnnnnnN.'] },
    urn: { m: 2, d: ['.ooo', '..oO', '.oOO', 'oOtt', 'oOOO', '.oOO', '..oo'] },
    boot: { d: ['.NNN...', '.NNN...', '.NtN...', '.NNN...', '.NNNNN.', 'NNNNNNN', 'nnnnnnn'] },
    fountain: { m: 2, d: ['....c', '.c..c', 'c...C', '...33', '33333', '3cCcc', '.3333', '...33', '.3333'] },
    helm: { m: 2, d: ['..33', '.344', '3333', '3300', '3333', '33..'] },
    dice: { d: ['4444444', '4044404', '4444444', '4440444', '4444444', '4044404', '4444444'] },
    statue: { m: 2, d: ['.333', '3333', '3133', '3332', '3333', '3311', '.333', '2222'] },
    devil: { m: 2, d: ['V...', '.VVV', 'VVVV', 'V0VV', 'VVVV', 'VV00', '.VVV'] },
    zzz: { d: ['cccc....', '..c.....', '.c......', 'cccc....', '.....ccc', '......c.', '.....ccc'] },
    trophy: { m: 2, d: ['yyyy', 'y.yY', '.yyY', '..yy', '...y', '..oo', '.ooo'] },
    grave: { m: 2, d: ['..33', '.333', '3332', '3222', '3332', '3333', 'GGGG'] },
    key: { d: ['.yyy.....', 'y...y....', 'y...yyyyy', 'y...y..y.', '.yyy...y.'] },
    cursor: { o: 0, d: ['4...', '44..', '444.', '4444', '444.', '44..', '4...'] },
  };

  // 絵文字 → アイコン
  const EMO = {
    '⚔': 'xsword', '🗡': 'sword', '🛡': 'shield', '🔷': 'mshield', '💥': 'boom', '🌀': 'whirl', '📣': 'horn', '📯': 'horn',
    '⚰': 'coffin', '🔨': 'hammer', '⚒': 'hammer', '🔥': 'fire', '💚': 'heal', '❤': 'heart', '🫀': 'heart', '❄': 'snow',
    '⚡': 'bolt', '☄': 'meteor', '🩸': 'blood', '💧': 'drop', '🌑': 'moon', '✌': 'twin', '🐍': 'snakei', '💰': 'moneybag',
    '💨': 'smoke', '🎯': 'target', '🌪': 'tornado', '🧪': 'flask', '🍶': 'potion', '🍾': 'elixir', '🩹': 'aid', '💆': 'aid',
    '🧘': 'lotus', '☠': 'skull', '💀': 'skull', '💫': 'dizzy', '🥀': 'weak', '💪': 'str', '🆙': 'lvup', '💔': 'vuln',
    '🌵': 'spikes', '🌿': 'leaf', '🦷': 'fang', '💎': 'gem', '🎭': 'mask', '🪙': 'coin', '🧿': 'amulet', '🪶': 'feather',
    '🪓': 'axe', '💍': 'ring', '👓': 'glasses', '⭐': 'star', '👑': 'crown', '🌰': 'nut', '📕': 'book', '📘': 'bookb',
    '📖': 'bookb', '📚': 'bookb', '📜': 'scroll', '🥊': 'fist', '🥋': 'fist', '⏳': 'hourglass', '🧥': 'cloak', '🎒': 'pack',
    '💣': 'bomb', '✨': 'sparkle', '👻': 'soul', '❓': 'question', '❔': 'question', '🎁': 'chest', '📦': 'chest',
    '🛒': 'shop', '🏺': 'urn', '🏃': 'boot', '⛲': 'fountain', '🧝': 'helm', '🎲': 'dice', '🗿': 'statue', '😈': 'devil',
    '💤': 'zzz', '🏆': 'trophy', '🪦': 'grave', '🔓': 'key',
  };

  // 文字列 → 色グリッド（反転・自動アウトライン込み）
  const gridCache = {};
  function grid(key) {
    if (gridCache[key]) return gridCache[key];
    const sp = S[key];
    if (!sp) return null;
    let rows = sp.d.map((r) => {
      if (sp.m === 1) return r + r.split('').reverse().join('');
      if (sp.m === 2) return r + r.slice(0, -1).split('').reverse().join('');
      return r;
    });
    const w0 = Math.max(...rows.map((r) => r.length));
    rows = rows.map((r) => r.padEnd(w0, '.'));
    const pad = sp.o === 0 ? 0 : 1;
    const w = w0 + pad * 2, h = rows.length + pad * 2;
    const g = [];
    for (let y = 0; y < h; y++) {
      g.push([]);
      for (let x = 0; x < w; x++) {
        const ry = y - pad, rx = x - pad;
        g[y].push(ry >= 0 && ry < rows.length && rx >= 0 && rx < w0 ? rows[ry][rx] : '.');
      }
    }
    if (pad) {
      const src = g.map((r) => r.slice());
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
        if (src[y][x] !== '.') continue;
        const n = [[0, 1], [1, 0], [0, -1], [-1, 0]].some(([dx, dy]) => (src[y + dy] || [])[x + dx] && src[y + dy][x + dx] !== '.');
        if (n) g[y][x] = 'K';
      }
    }
    return (gridCache[key] = { w, h, g });
  }

  // ───────── ブラウザ側
  const urlCache = {};
  function url(key, scale) {
    scale = scale || 4;
    const ck = key + '@' + scale;
    if (urlCache[ck]) return urlCache[ck];
    const gr = grid(key);
    if (!gr || typeof document === 'undefined') return '';
    const c = document.createElement('canvas');
    c.width = gr.w * scale;
    c.height = gr.h * scale;
    const x = c.getContext('2d');
    for (let j = 0; j < gr.h; j++) for (let i = 0; i < gr.w; i++) {
      const ch = gr.g[j][i];
      if (ch === '.') continue;
      x.fillStyle = PAL[ch] || '#f0f';
      x.fillRect(i * scale, j * scale, scale, scale);
    }
    return (urlCache[ck] = c.toDataURL());
  }
  const size = (key) => { const g = grid(key); return g ? [g.w, g.h] : [0, 0]; };

  // 小アイコン（文字の高さに合わせる）
  function ic(key, cls) {
    if (!S[key]) return '';
    return `<img class="ic ${cls || ''}" src="${url(key, 4)}" alt="" draggable="false">`;
  }
  // 大きなスプライト（px＝1ドットあたりのCSSピクセル）
  function sprite(key, px, cls) {
    if (!S[key]) return '';
    const [w, h] = size(key);
    return `<img class="spr ${cls || ''}" src="${url(key, 6)}" style="width:${w * px}px;height:${h * px}px" alt="" draggable="false">`;
  }

  const EMO_RE = /(\p{Extended_Pictographic})️?/gu;
  // HTML文字列のテキスト部分にある絵文字をドット絵アイコンへ
  function pix(html) {
    return String(html).split(/(<[^>]*>)/).map((part) => {
      if (part[0] === '<') return part;
      return part.replace(EMO_RE, (m, e) => {
        if (EMO[e]) return ic(EMO[e]);
        if (e === '▶' || e === '▷') return m;
        return '';
      });
    }).join('');
  }
  const strip = (s) => String(s).replace(EMO_RE, (m, e) => (e === '▶' ? m : '')).replace(/^\s+/, '');

  // ───────── 背景（低解像度で生成して拡大）
  const BAYER = [[0, 8, 2, 10], [12, 4, 14, 6], [3, 11, 1, 9], [15, 7, 13, 5]];
  function hex(h) { return [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)]; }
  function rnd(seed) { let s = seed >>> 0; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); }

  const SCENES = {
    title: { sky: ['#07051a', '#1a1046', '#3b1f5e', '#6a2c5c'], seed: 7 },
    z1: { sky: ['#0b0a10', '#161522', '#22202c', '#2c2830'], seed: 3, wall: '#3a3140', wall2: '#2a2433', moss: '#2f4a33' },
    z2: { sky: ['#05080f', '#0b1420', '#13202e', '#1a2a33'], seed: 5, wall: '#28363f', wall2: '#1c2830', moss: '#30485a' },
    z3: { sky: ['#12040a', '#2a0812', '#4a1014', '#7a2414'], seed: 9, wall: '#3a1a1a', wall2: '#2a1214', moss: '#7a3014' },
  };
  const bgCache = {};
  function bg(zone) {
    if (bgCache[zone]) return bgCache[zone];
    if (typeof document === 'undefined') return '';
    const sc = SCENES[zone] || SCENES.title;
    const W = 120, H = 240;
    const c = document.createElement('canvas');
    c.width = W; c.height = H;
    const x = c.getContext('2d');
    const img = x.createImageData(W, H);
    const cols = sc.sky.map(hex);
    const R = rnd(sc.seed);
    const put = (i, j, rgb) => { if (i < 0 || j < 0 || i >= W || j >= H) return; const k = (j * W + i) * 4; img.data[k] = rgb[0]; img.data[k + 1] = rgb[1]; img.data[k + 2] = rgb[2]; img.data[k + 3] = 255; };
    // ディザ付きグラデーション
    for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
      const t = (j / H) * (cols.length - 1);
      const a = Math.floor(t), f = t - a;
      const pick = f * 16 > BAYER[j % 4][i % 4] ? a + 1 : a;
      put(i, j, cols[Math.min(cols.length - 1, pick)]);
    }
    if (zone === 'title') {
      for (let n = 0; n < 90; n++) { const i = Math.floor(R() * W), j = Math.floor(R() * H * 0.7); put(i, j, R() < 0.2 ? [255, 255, 255] : [150, 140, 200]); }
      // 月
      for (let j = -8; j <= 8; j++) for (let i = -8; i <= 8; i++) if (i * i + j * j <= 40 && (i + 3) * (i + 3) + (j - 2) * (j - 2) > 40) put(100 + i, 14 + j, [255, 236, 190]);
      // 遠景の山
      for (let i = 0; i < W; i++) { const hgt = 200 - Math.abs(Math.sin(i * 0.05) * 18) - Math.abs(Math.sin(i * 0.13 + 1) * 8); for (let j = Math.floor(hgt); j < H; j++) put(i, j, [26, 16, 46]); }
      // 塔
      const tw = (y) => (y < 120 ? 4 : y < 130 ? 7 : 9);
      for (let j = 100; j < H; j++) {
        const w = tw(j);
        for (let i = 60 - w; i <= 60 + w; i++) put(i, j, (i === 60 - w) ? [40, 26, 70] : [14, 9, 28]);
      }
      for (let j = 90; j < 100; j++) for (let i = 60 - (j - 90) / 2.5; i <= 60 + (j - 90) / 2.5; i++) put(Math.round(i), j, [14, 9, 28]);
      for (let j = 110; j < 200; j += 14) { put(58 + (j % 3), j, [255, 200, 90]); put(58 + (j % 3), j + 1, [255, 200, 90]); }
      put(60, 88, [255, 120, 160]); put(60, 89, [255, 120, 160]);
      // 手前の丘
      for (let i = 0; i < W; i++) { const hgt = 222 - Math.sin(i * 0.04 + 2) * 6; for (let j = Math.floor(hgt); j < H; j++) put(i, j, [8, 5, 16]); }
    } else {
      const wall = hex(sc.wall), wall2 = hex(sc.wall2), moss = hex(sc.moss);
      // 石壁（下へ行くほど濃く）
      for (let j = 0; j < H; j++) {
        const row = Math.floor(j / 8), off = (row % 2) * 8;
        for (let i = 0; i < W; i++) {
          const mortar = j % 8 === 0 || (i + off) % 16 === 0;
          if (mortar) continue;
          const fade = j / H;
          if (BAYER[j % 4][i % 4] / 16 > 0.35 + fade * 0.5) continue;
          put(i, j, (i + off) % 16 === 1 || j % 8 === 1 ? wall : wall2);
        }
      }
      // 苔 / 燃えさし
      for (let n = 0; n < 70; n++) { const i = Math.floor(R() * W), j = Math.floor(R() * H); put(i, j, moss); put(i + 1, j, moss); }
      if (zone === 'z3') for (let n = 0; n < 40; n++) put(Math.floor(R() * W), Math.floor(R() * H), [255, 140, 60]);
      if (zone === 'z2') for (let n = 0; n < 30; n++) put(Math.floor(R() * W), Math.floor(R() * H), [120, 200, 220]);
      // 床
      for (let j = 196; j < H; j++) for (let i = 0; i < W; i++) {
        const t = (j - 196) / 44;
        if (BAYER[j % 4][i % 4] / 16 < 0.7 - t * 0.6) continue;
        put(i, j, j % 6 === 0 ? wall : [Math.round(wall2[0] * 0.6), Math.round(wall2[1] * 0.6), Math.round(wall2[2] * 0.6)]);
      }
      // 周辺減光
      for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
        const d = Math.max(Math.abs(i - W / 2) / (W / 2), Math.abs(j - H * 0.45) / (H * 0.55));
        if (d > 0.75 && BAYER[j % 4][i % 4] / 16 < (d - 0.75) * 3) put(i, j, [6, 4, 10]);
      }
    }
    x.putImageData(img, 0, 0);
    return (bgCache[zone] = c.toDataURL());
  }

  // ───────── ウィンドウ枠（9スライス用の画像を生成）
  function frame(edge, inner, fill) {
    if (typeof document === 'undefined') return '';
    const P = [
      '.KKKKKKKK.',
      'KEEEEEEEEK',
      'KEIIIIIIEK',
      'KEIFFFFIEK',
      'KEIFFFFIEK',
      'KEIFFFFIEK',
      'KEIFFFFIEK',
      'KEIIIIIIEK',
      'KEEEEEEEEK',
      '.KKKKKKKK.',
    ];
    const col = { K: '#0a0710', E: edge, I: inner, F: fill };
    const sc = 2;
    const c = document.createElement('canvas');
    c.width = c.height = 10 * sc;
    const x = c.getContext('2d');
    P.forEach((r, j) => r.split('').forEach((ch, i) => { if (ch === '.') return; x.fillStyle = col[ch]; x.fillRect(i * sc, j * sc, sc, sc); }));
    return c.toDataURL();
  }
  function installFrames() {
    const st = document.documentElement.style;
    const F = {
      win: ['#e6e2f4', '#3a3366', '#141030'],
      btn: ['#cfc9e8', '#3a3366', '#1d1842'],
      gold: ['#ffd65a', '#8a5a14', '#2e1c08'],
      red: ['#ff7a6a', '#7a1c2e', '#2e0a12'],
      skill: ['#c79bff', '#4a2a7a', '#1e1236'],
      cyan: ['#8fe0ff', '#1f4a7a', '#0c1a33'],
      dim: ['#6a6488', '#2a2548', '#120e28'],
      green: ['#9ff07a', '#2a6a3a', '#0c2414'],
    };
    Object.keys(F).forEach((k) => st.setProperty(`--f-${k}`, `url(${frame(...F[k])})`));
  }

  const api = { PAL, S, EMO, grid, url, size, ic, sprite, pix, strip, bg, installFrames };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.NeoPix = api;
})(typeof window !== 'undefined' ? window : globalThis);
