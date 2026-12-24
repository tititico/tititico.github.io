import {test} from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import {plausible,duration,since,ranking,post} from './rules.mjs';

const schema = readFileSync(new URL('schema.sql',import.meta.url),'utf8');
const db = () => { const d = new DatabaseSync(':memory:'); d.exec(schema); return d; };

test('scores must be multiples of 50 and within the per-frame ceiling',()=>{
  assert.equal(plausible({score:12350,frames:3600}),true);
  assert.equal(plausible({score:12345,frames:3600}),false);
  assert.equal(plausible({score:0,frames:3600}),false);
  assert.equal(plausible({score:100,frames:200}),false);
  assert.equal(plausible({score:30*3600+5050,frames:3600}),false);
  assert.equal(plausible({score:'100',frames:3600}),false);
});

test('a run must have lasted about as long as its frames',()=>{
  assert.equal(duration(3600),52000);
  assert.ok(duration(300) < 5000);
});

test('posting needs an open ticket, enough time, and only the owner can raise it',()=>{
  const d = db(), q = d.prepare(post), started = 1_000_000;
  d.prepare('INSERT INTO runs (run,mode,started) VALUES (?,?,?)').run('r1','story',started);
  const at = (now,frames) => now - duration(frames);
  // Too soon: 60 seconds of frames after 10 real seconds.
  assert.equal(q.run('p1','Ace',5000,3600,started+10000,'r1','story',at(started+10000,3600)).changes,0);
  // Wrong mode.
  assert.equal(q.run('p1','Ace',5000,3600,started+60000,'r1','endless',at(started+60000,3600)).changes,0);
  assert.equal(q.run('p1','Ace',5000,3600,started+60000,'r1','story',at(started+60000,3600)).changes,1);
  // Second lap: same player raises the score; posted time stays.
  assert.equal(q.run('p1','Ace',9000,7200,started+130000,'r1','story',at(started+130000,7200)).changes,1);
  // Someone else, or a lower score, can't overwrite it.
  assert.equal(q.run('p2','Bob',99000,7300,started+140000,'r1','story',at(started+140000,7300)).changes,0);
  assert.equal(q.run('p1','Ace',100,7300,started+140000,'r1','story',at(started+140000,7300)).changes,0);
  const row = d.prepare('SELECT score,posted,nickname FROM runs').get();
  assert.deepEqual({...row},{score:9000,posted:started+60000,nickname:'Ace'});
  assert.equal(q.run('p1','Ace',500,3600,started+60000,'missing','story',at(started+60000,3600)).changes,0);
});

test('UTC+8 midnight and Monday boundaries',()=>{
  const monday = Date.parse('2026-12-20T16:00:00Z');
  for (const key of ['week','day']) {
    assert.equal(since(key,monday),monday);
    assert.equal(since(key,monday-1),monday-(key==='week'?7:1)*86400000);
  }
  assert.equal(since('all',monday),0);
});

test('top 20 plus personal best, open tickets ignored, modes kept apart',()=>{
  const d = db();
  const insert = d.prepare('INSERT INTO runs VALUES (?,?,?,?,?,?,?,?)');
  for (let n=1;n<=25;n++) insert.run('r'+n,'story',1,'p'+n,'N'+n,n*100,600,200);
  insert.run('x','story',1,'p25','Again',1000,600,201);
  insert.run('y','story',1,'p1','Early',2600,600,150);
  insert.run('open','story',1,null,null,null,null,null);
  insert.run('z','endless',1,'p1','Solo',500,600,220);
  const list = d.prepare(ranking);
  const today = list.all('story',200,'p1');
  assert.equal(today.length,21);
  assert.equal(today[0].nickname,'N25');
  assert.equal(today.at(-1).rank,25);
  assert.equal(today.at(-1).mine,1);
  const all = list.all('story',0,'p1');
  assert.equal(all[0].nickname,'Early');
  assert.equal(all.length,20);
  assert.equal(list.all('endless',0,'').length,1);
});
