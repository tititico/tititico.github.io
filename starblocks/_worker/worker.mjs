import {idPattern,namePattern,verify,since,ranking} from './rules.mjs';

async function playerId(token) {
  const bytes = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(token));
  return Array.from(new Uint8Array(bytes), b=>b.toString(16).padStart(2,'0')).join('');
}

export default {
  async fetch(request, env) {
    const path = new URL(request.url).pathname;
    const write = path === '/v1/score';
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
    if (!write && path !== '/v1/rank') return send({error:'path'},404);
    if (request.method === 'OPTIONS') return new Response(null,{status:204,headers});
    if (request.method !== 'POST') return send({error:'method'},405);
    if (request.headers.get('Content-Type')?.split(';')[0] !== 'application/json') return send({error:'type'},415);
    const length = Number(request.headers.get('Content-Length'));
    if (length > 32768 || length <= 0) return send({error:'size'},413);
    try {
      const limiter = write ? env.SUBMITS : env.READS;
      const {success} = await limiter.limit({key:request.headers.get('CF-Connecting-IP') || 'local'});
      if (!success) return send({error:'slow'},429);
      const data = await request.json().catch(()=>null);
      if (!data || !['speed','marathon'].includes(data.mode)) return send({error:'mode'},400);
      const {token,mode,nickname,period} = data;
      if ((write || token !== undefined) && (typeof token !== 'string' || !idPattern.test(token))) {
        return send({error:'player'},400);
      }
      const player = token ? await playerId(token) : '';
      if (write) {
        if (typeof nickname !== 'string' || !namePattern.test(nickname)) return send({error:'name'},400);
        if (!verify(data)) return send({error:'replay'},422);
        const result = await env.DB.prepare(
          'INSERT INTO runs (run,mode,player,nickname,score,posted) VALUES (?,?,?,?,?,?) ON CONFLICT(run) DO NOTHING'
        ).bind(data.run,mode,player,nickname,data.score,Date.now()).run();
        if (!result.meta.changes) {
          const previous = await env.DB.prepare(
            'SELECT 1 FROM runs WHERE run = ? AND player = ? AND mode = ? AND score = ?'
          ).bind(data.run,player,mode,data.score).first();
          if (!previous) return send({error:'duplicate'},409);
        }
        return send({ok:true});
      }
      if (!['day','week','all'].includes(period)) return send({error:'period'},400);
      const {results} = await env.DB.prepare(ranking).bind(mode,since(period,Date.now()),player).all();
      return send({top:results.slice(0,100), me:results.find(row=>row.mine) || null});
    } catch {
      return send({error:'unavailable'},503);
    }
  }
};
