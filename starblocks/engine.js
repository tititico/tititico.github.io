// Rules and state shared by both modes. Rows are numbered from the top.
const Engine = (() => {
  const W = 12, H = 8;
  // 1-6 are colors. Boosters (BOLT and above) never join a group, they go off next to one.
  const WILD = 7, BOLT = 8, BOMB = 9, X2 = 10, X3 = 11;
  const LIVES = 30, WILDS = 2, MAX_WILDS = 5, WILD_EVERY = 3000;
  const TIME = 90000, GOAL = 1000, STEP = 400, CHARGE = 120, MAX_CHARGE = 4;
  const index = (x,y) => y * W + x;
  const inside = (x,y) => x >= 0 && x < W && y >= 0 && y < H;
  const xOf = i => i % W, yOf = i => Math.floor(i / W);
  const neighbors = Array.from({length: W * H}, (_,i) => {
    const x = xOf(i), y = yOf(i);
    return [[x-1,y], [x+1,y], [x,y+1], [x,y-1]]
      .filter(([a,b]) => inside(a,b)).map(([a,b]) => index(a,b));
  });
  const isColor = v => v >= 1 && v <= WILD;
  const matches = (a,b) => isColor(a) && isColor(b) && (a === b || a === WILD || b === WILD);
  const hasMoves = board => board.some((a,i) =>
    a && neighbors[i].some(j => matches(a,board[j])));
  const count = board => board.reduce((n,c) => n + !!c, 0);
  const width = board => board.slice(-W).filter(Boolean).length;

  // Lightning sweeps its whole row. A bomb clears everything within two steps.
  function blast(i, type) {
    const x = xOf(i), y = yOf(i), out = [];
    if (type === BOLT) for (let k = 0; k < W; k++) out.push(index(k,y));
    if (type === BOMB) {
      for (let dy = -2; dy <= 2; dy++) {
        for (let dx = -2; dx <= 2; dx++) {
          if (Math.abs(dx) + Math.abs(dy) <= 2 && inside(x+dx,y+dy)) out.push(index(x+dx,y+dy));
        }
      }
    }
    return out;
  }

  function group(board, start) {
    if (!isColor(board[start])) return null;
    const cells = new Set([start]), stack = [start], fired = [], queued = new Set();
    const queue = j => { if (!queued.has(j)) { queued.add(j); fired.push(j); } };
    while (stack.length) {
      const i = stack.pop();
      for (const j of neighbors[i]) {
        if (cells.has(j)) continue;
        if (board[j] >= BOLT) queue(j);
        else if (matches(board[i],board[j])) { cells.add(j); stack.push(j); }
      }
    }
    if (cells.size < 2) return null;
    const base = cells.size, colors = [0,0,0];
    for (const i of cells) if (board[i] <= 3) colors[board[i]-1]++;
    const effects = new Map(), bombs = [], bolts = [];
    let factor = 1;
    // Boosters hit by a blast go off as well.
    for (let k = 0; k < fired.length; k++) {
      const i = fired[k], type = board[i];
      cells.add(i);
      if (type === X2 || type === X3) { factor *= type === X2 ? 2 : 3; continue; }
      (type === BOLT ? bolts : bombs).push(i);
      for (const j of blast(i,type)) {
        if (!board[j] || cells.has(j)) continue;
        if (board[j] >= BOLT) queue(j);
        else { cells.add(j); effects.set(j,type); }
      }
    }
    const points = (base * (base - 1) + effects.size * 5) * factor;
    return {cells, effects, bombs, bolts, colors, factor, base, points};
  }

  // Tiles fall down and empty columns close up to the left.
  // Return origin -> destination pairs too, so the UI animates the same moves.
  function compact(board, removed) {
    const result = Array(W*H).fill(0), moves = [];
    let col = 0;
    for (let x = 0; x < W; x++) {
      let row = H - 1;
      for (let y = H - 1; y >= 0; y--) {
        const from = index(x,y);
        if (!board[from] || removed.has(from)) continue;
        const to = index(col, row--);
        result[to] = board[from];
        moves.push({from, to});
      }
      if (row < H - 1) col++;
    }
    return {board: result, moves};
  }

  function boosters(s) {
    const level = s.level, extras = [];
    if (s.mode === 'speed') {
      const [red,yellow,green] = s.charge.map(v => Math.floor(v/CHARGE));
      for (let i = 0; i < red; i++) extras.push(BOMB);
      for (let i = 0; i < yellow; i++) extras.push(BOLT);
      for (let i = 0; i < green; i++) extras.push(X2);
      s.charge = s.charge.map(v => v % CHARGE);
      return extras;
    }
    if (level >= 2) extras.push(X2);
    if (level >= 3 && level % 2) extras.push(BOLT);
    if (level >= 4 && level % 2 === 0) extras.push(BOMB);
    if (level >= 6 && level % 3 === 0) extras.push(X3);
    return extras;
  }

  // A saved sfc32 state lets the Worker reproduce every refill from the run ID.
  function next(rng) {
    const [a,b,c,d] = rng;
    const n = (a + b + d) | 0;
    rng[0] = b ^ (b >>> 9);
    rng[1] = (c + (c << 3)) | 0;
    rng[2] = (((c << 21) | (c >>> 11)) + n) | 0;
    rng[3] = (d + 1) | 0;
    return (n >>> 0) / 4294967296;
  }

  // Speed keeps the tiles that are left and tops the board up around them.
  function fill(s, random = s.rng ? () => next(s.rng) : Math.random) {
    const speed = s.mode === 'speed';
    const n = speed ? 4 : Math.min(6, 3 + Math.floor((s.level+1)/4));
    const carry = s.board, fresh = [], extras = boosters(s);
    s.board = Array.from({length: W*H}, (_,i) => {
      if (speed && carry[i]) return carry[i];
      fresh.push(i);
      return Math.floor(random()*n) + 1;
    });
    for (const type of extras) {
      if (!fresh.length) break;
      const [i] = fresh.splice(Math.floor(random()*fresh.length),1);
      s.board[i] = type;
    }
    if (!hasMoves(s.board)) s.board[0] = s.board[1] = 1;
    s.status = 'playing';
    s.summary = null;
    return s;
  }

  function create(mode, random, run) {
    const s = {
      mode, board:Array(W*H).fill(0), score:0, level:1, hearts:LIVES, wilds:WILDS,
      charge:[0,0,0], time:TIME, goal:GOAL, left:GOAL, best:0, perfect:0,
      turns:0, status:'playing', summary:null
    };
    if (run) {
      s.run = run;
      s.rng = run.match(/.{8}/g).map(word => parseInt(word,16));
      for (let i=0;i<12;i++) next(s.rng);
      s.moves = [];
    }
    return fill(s, random);
  }

  function place(s,i) {
    if (s.status !== 'playing' || s.mode !== 'marathon' || !s.wilds ||
        !isColor(s.board[i]) || s.board[i] === WILD) return false;
    s.board[i] = WILD;
    s.moves?.push(i + W*H);
    s.wilds--;
    s.turns++;
    return true;
  }

  function clear(s,i) {
    if (s.status !== 'playing') return null;
    const match = group(s.board,i);
    if (!match) return null;
    // Speed stores the elapsed active milliseconds within the current goal.
    s.moves?.push(i + (s.mode === 'speed' ? Math.floor(TIME - s.time) * W*H : 0));
    const {board,moves} = compact(s.board,match.cells);
    const before = s.score, old = s.board;
    s.board = board;
    s.turns++;
    s.best = Math.max(s.best,match.points);
    const remaining = count(board);
    const finished = !hasMoves(board), speed = s.mode === 'speed';
    const bonus = remaining ? 0 : speed ? Math.floor(s.goal/4) : s.level*500;
    if (!remaining) s.perfect++;
    s.score += match.points + bonus;
    let earned = 0, reset = false;
    if (speed) {
      s.charge = s.charge.map((v,c) =>
        Math.min(MAX_CHARGE*CHARGE, v + match.colors[c] * 10 * match.factor));
      s.left -= s.score - before;
      if (s.left <= 0) {
        reset = true;
        s.time = TIME;
        s.left = s.goal = Math.min(99999,s.goal+STEP);
      }
      if (finished) {
        s.level++;
        fill(s);
      }
    } else {
      earned = Math.max(0, Math.min(MAX_WILDS-s.wilds,
        Math.floor(s.score/WILD_EVERY) - Math.floor(before/WILD_EVERY)));
      s.wilds += earned;
      if (finished) {
        s.hearts = Math.max(0,s.hearts-remaining);
        s.status = s.hearts ? 'level' : 'over';
        s.summary = {remaining,bonus};
      }
    }
    return {...match,old,board,moves,finished,bonus,earned,reset};
  }

  function advance(s) {
    if (s.status === 'level') {
      s.level++;
      fill(s);
    }
  }

  function tick(s, elapsed) {
    if (s.status !== 'playing' || s.mode !== 'speed') return;
    s.time = Math.max(0,s.time-elapsed);
    if (!s.time) s.status = 'over';
  }
  return {W,H,WILD,BOLT,BOMB,X2,X3,LIVES,WILDS,MAX_WILDS,WILD_EVERY,TIME,GOAL,STEP,CHARGE,MAX_CHARGE,
    index,xOf,yOf,count,width,hasMoves,group,compact,create,clear,advance,place,tick};
})();
if (typeof module !== 'undefined') module.exports = Engine;
