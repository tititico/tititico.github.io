import {modes,idPattern,namePattern,plausible,duration,since,ranking,post,OPEN_DAYS} from './rules.mjs';

const hex = bytes => Array.from(new Uint8Array(bytes), b=>b.toString(16).padStart(2,'0')).join('');
const playerId = async token => hex(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(token)));

export default {
  async fetch(request, env) {
    const path = new URL(request.url).pathname;
    if (request.headers.get('Origin') !== env.GAME_ORIGIN) return new Response(null,{status:403});
    const headers = {
      'Access-Control-Allow-Origin': env.GAME_ORIGIN,
      'Access-Control-Allow-Methods': 'POST, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type',
      'Access-Control-Max-Age': '3600',
      'Cache-Control': 'no-store',
      'Vary': 'Origin'
    };
    const send = (body,status=200) => Response.json(body,{status,headers});
    const route = {'/v1/start':'start','/v1/score':'score','/v1/rank':'rank'}[path];
    if (!route) return send({error:'path'},404);
    if (request.method === 'OPTIONS') return new Response(null,{status:204,headers});
    if (request.method !== 'POST') return send({error:'method'},405);
    if (request.headers.get('Content-Type')?.split(';')[0] !== 'application/json') return send({error:'type'},415);
    const length = Number(request.headers.get('Content-Length'));
    if (length > 2048 || length <= 0) return send({error:'size'},413);
    try {
      const limiter = route === 'rank' ? env.READS : env.WRITES;
      const {success} = await limiter.limit({key:request.headers.get('CF-Connecting-IP') || 'local'});
      if (!success) return send({error:'slow'},429);
      const data = await request.json().catch(()=>null);
      if (!data || !modes.includes(data.mode)) return send({error:'mode'},400);
      const now = Date.now();
      if (route === 'start') {
        const run = hex(crypto.getRandomValues(new Uint8Array(16)));
        await env.DB.batch([
          env.DB.prepare('DELETE FROM runs WHERE posted IS NULL AND started < ?').bind(now - OPEN_DAYS*86400000),
          env.DB.prepare('INSERT INTO runs (run,mode,started) VALUES (?,?,?)').bind(run,data.mode,now)
        ]);
        return send({run});
      }
      const {token} = data;
      if ((route === 'score' || token !== undefined) && (typeof token !== 'string' || !idPattern.test(token))) {
        return send({error:'player'},400);
      }
      const player = token ? await playerId(token) : '';
      if (route === 'score') {
        const {run,nickname,score,frames} = data;
        if (typeof run !== 'string' || !idPattern.test(run)) return send({error:'run'},400);
        if (typeof nickname !== 'string' || !namePattern.test(nickname)) return send({error:'name'},400);
        if (!plausible(data)) return send({error:'score'},422);
        const result = await env.DB.prepare(post)
          .bind(player,nickname,score,frames,now,run,data.mode,now - duration(frames))
          .run();
        if (!result.meta.changes) return send({error:'run'},409);
        return send({ok:true});
      }
      if (!['day','week','all'].includes(data.period)) return send({error:'period'},400);
      const {results} = await env.DB.prepare(ranking).bind(data.mode,since(data.period,now),player).all();
      return send({top:results.filter(row=>row.rank<=20), me:results.find(row=>row.mine) || null});
    } catch {
      return send({error:'unavailable'},503);
    }
  }
};
