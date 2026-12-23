import Engine from '../engine.js';

export const idPattern = /^[0-9a-f]{32}$/;
export const namePattern = /^[\p{L}\p{N}_-]{1,10}$/u;
const cells = Engine.W * Engine.H;

// Recalculate the entire run. A seed and action log are enough, no saved board is trusted.
export function verify({mode, run, moves, score}) {
  if (!idPattern.test(run) || typeof run !== 'string' || !Array.isArray(moves) ||
      moves.length < 1 || moves.length > 2500 || !Number.isSafeInteger(score) || score <= 0) return false;
  const game = Engine.create(mode,undefined,run);
  const speed = mode === 'speed';
  for (const move of moves) {
    if (!Number.isSafeInteger(move) || move < 0 || game.status === 'over') return false;
    if (game.status === 'level') Engine.advance(game);
    if (speed) {
      const elapsed = Math.floor(move / cells);
      if (elapsed < Engine.TIME - game.time || elapsed >= Engine.TIME) return false;
      game.time = Engine.TIME - elapsed;
    } else if (move >= cells) {
      if (move >= 2*cells || !Engine.place(game,move-cells)) return false;
      continue;
    }
    if (!Engine.clear(game,move % cells)) return false;
  }
  if (speed) Engine.tick(game,game.time);
  return game.status === 'over' && game.score === score;
}

// UTC+8 midnight, Monday through Sunday. Count by the server's receipt time.
export function since(period,now) {
  if (period === 'all') return 0;
  const day = 86400000, offset = 8*3600000;
  const today = Math.floor((now+offset)/day)*day;
  const days = period === 'week' ? (new Date(today).getUTCDay()+6)%7 : 0;
  return today - offset - days*day;
}

export const ranking = `
  WITH best AS (
    SELECT nickname, score, player, posted, rowid AS seq,
           ROW_NUMBER() OVER (PARTITION BY player ORDER BY score DESC, posted, rowid) AS choice
    FROM runs WHERE mode = ?1 AND posted >= ?2
  ), ranked AS (
    SELECT nickname, score, player = ?3 AS mine,
           ROW_NUMBER() OVER (ORDER BY score DESC, posted, seq) AS rank
    FROM best WHERE choice = 1
  )
  SELECT rank, nickname, score, mine FROM ranked WHERE rank <= 100 OR mine ORDER BY rank`;
