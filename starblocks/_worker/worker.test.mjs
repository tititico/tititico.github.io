import {test} from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import {verify,since,ranking} from './rules.mjs';
import Engine from '../engine.js';

const run = '81c8f2bdbb88de056f4cebbe9d582c72';
function play(mode) {
  let game = Engine.create(mode,undefined,run);
  if (mode === 'marathon') assert.ok(Engine.place(game,0));
  for(let i=0; i<240 && game.status !== 'over'; i++) {
    if (game.status === 'level') Engine.advance(game);
    if (i===10) game = JSON.parse(JSON.stringify(game));
    const cell = game.board.findIndex((_,j) => Engine.group(game.board,j));
    if (mode === 'speed') Engine.tick(game,357.28);
    assert.ok(Engine.clear(game,cell));
  }
  if (mode === 'speed') Engine.tick(game,Engine.TIME);
  assert.equal(game.status,'over');
  assert.ok(game.level>1);
  return game;
}

for(const mode of ['marathon','speed']) {
  test('Replay after a save and refills: '+mode,()=>{
    const game = play(mode);
    assert.equal(verify(game),true);
    assert.equal(verify({...game,score:game.score+1}),false);
    assert.equal(verify({...game,moves:[-1,...game.moves]}),false);
    assert.equal(verify({...game,moves:[...game.moves,999999999]}),false);
    if (mode==='speed') assert.equal(verify({...game,moves:[...game.moves.slice(0,1),0]}),false);
    else assert.equal(verify({...game,moves:game.moves.slice(0,-1)}),false);
  });
}

test('UTC+8 midnight and Monday boundaries',()=>{
  const monday = Date.parse('2026-12-20T16:00:00Z');
  for(const key of ['week','day']) {
    assert.equal(since(key,monday),monday);
    assert.equal(since(key,monday-1),monday-(key==='week'?7:1)*86400000);
  }
  assert.equal(since('all',monday),0);
});

test('top 100 plus personal best, earlier ties first, mode and date isolation',()=>{
  const db = new DatabaseSync(':memory:');
  db.exec(readFileSync(new URL('schema.sql',import.meta.url),'utf8'));
  const insert = db.prepare('INSERT INTO runs VALUES (?,?,?,?,?,?)');
  for(let n=1;n<=102;n++) insert.run('r'+n,'speed','p'+n,'Name'+n,n,200);
  insert.run('x','speed','p102','Other',58,202);
  insert.run('y','speed','p1','First',102,150);
  insert.run('z','marathon','p1','Solo',500,220);
  const list = db.prepare(ranking);
  const today = list.all('speed',200,'p1');
  assert.equal(today.length,101);
  assert.equal(today[0].nickname,'Name102');
  assert.equal(today.at(-1).rank,102);
  assert.equal(today.at(-1).mine,1);
  const all = list.all('speed',0,'p1');
  assert.equal(all.length,100);
  assert.equal(all[0].nickname,'First');
  assert.equal(list.all('marathon',0,'').length,1);
  db.close();
});
