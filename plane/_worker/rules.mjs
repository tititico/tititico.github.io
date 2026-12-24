export const modes = ['story','endless'];
export const idPattern = /^[0-9a-f]{32}$/;
export const namePattern = /^[\p{L}\p{N}_-]{1,12}$/u;
export const TOP = 20;
export const OPEN_DAYS = 7;

// The game runs at 60 frames a second. Every score source is a multiple of 50
// (enemies 100-2000, doubled on the second lap, upgrades past max give 500).
// 30 points a frame is far above anything the waves can produce.
export function plausible({score, frames}) {
  return Number.isSafeInteger(score) && Number.isSafeInteger(frames) &&
    score > 0 && score % 50 === 0 && frames >= 300 && frames <= 60*60*60*6 &&
    score <= 30*frames + 5000;
}

// Shortest real time a run of this many frames can take, allowing for timer jitter.
export function duration(frames) {
  return Math.floor(frames/60*1000*0.9) - 2000;
}

// UTC+8 midnight, Monday through Sunday, counted by the server's receipt time.
export function since(period, now) {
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
    FROM runs WHERE mode = ?1 AND posted IS NOT NULL AND posted >= ?2
  ), ranked AS (
    SELECT nickname, score, player = ?3 AS mine,
           ROW_NUMBER() OVER (ORDER BY score DESC, posted, seq) AS rank
    FROM best WHERE choice = 1
  )
  SELECT rank, nickname, score, mine FROM ranked WHERE rank <= ${TOP} OR mine ORDER BY rank`;

// First post sets the time used by daily and weekly boards. The same player may
// raise the score of their own run later (finishing the second lap).
// ?8 is the latest start time that allows this many frames to have been played.
export const post = `
  UPDATE runs SET player = ?1, nickname = ?2, score = ?3, frames = ?4, posted = COALESCE(posted, ?5)
  WHERE run = ?6 AND mode = ?7 AND started <= ?8 AND
        (posted IS NULL OR (player = ?1 AND score <= ?3 AND frames <= ?4))`;
