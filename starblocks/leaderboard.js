const Leaderboard = (() => {
  'use strict';
  const api = 'https://starblocks-leaderboard.shannimu.workers.dev/v1/';
  const key = 'starblocks-rank-v1';
  const number = n => n.toLocaleString('zh-CN');
  const randomId = () => Array.from(crypto.getRandomValues(new Uint8Array(16)),
    n=>n.toString(16).padStart(2,'0')).join('');
  const $ = id => document.getElementById(id);
  const profile = {nickname:'',token:'',pending:[],sent:{}};
  let stored = true;
  try {
    const saved = JSON.parse(localStorage.getItem(key));
    if (saved?.token && Array.isArray(saved.pending) && saved.sent) Object.assign(profile,saved);
  } catch { stored = false; }

  function remember() {
    try { localStorage.setItem(key,JSON.stringify(profile)); }
    catch { stored = false; }
  }

  async function request(path,body) {
    const cancel = new AbortController();
    const timeout = setTimeout(()=>cancel.abort(),8500);
    try {
      const response = await fetch(api+path,{
        method:'POST', credentials:'omit', referrerPolicy:'no-referrer',
        headers:{'Content-Type':'application/json'},
        body:JSON.stringify(body),signal:cancel.signal
      });
      if (!response.ok) throw Object.assign(new Error('rank'),{status:response.status});
      return await response.json();
    } finally {
      clearTimeout(timeout);
    }
  }

  // Keep failed uploads separate from the game save, so restarting doesn't lose a result.
  let sending = false, failure = '', retryTimer;
  let refresh = null;
  function status(game) {
    if (!game.run) return '旧存档仅保留本机纪录，新开一局即可参榜';
    if (!game.score) return '本局未得分';
    if (profile.sent[game.mode] === game.run) return '本局成绩已提交';
    if (!profile.nickname) return '设置昵称，提交本局成绩';
    return failure || '正在提交成绩…';
  }
  function notify() {
    if (refresh) refresh();
  }
  async function flush() {
    if (sending || !profile.pending.length || !profile.nickname) return;
    clearTimeout(retryTimer);
    sending = true;
    failure = '';
    notify();
    try {
      while (profile.pending.length && profile.nickname) {
        const item = profile.pending[0];
        try {
          await request('score',{...item,token:profile.token});
          profile.sent[item.mode] = item.run;
        } catch (err) {
          if ([400,409,413,422].includes(err.status)) {
            failure = '对局未通过校验，仅保留本机纪录';
          } else {
            failure = err.status === 429 ? '提交频繁，请稍后重试' : '成绩待上传，联网后自动重试';
            if (navigator.onLine) retryTimer = setTimeout(flush,65000);
            break;
          }
        }
        if (profile.pending[0] === item) profile.pending.shift();
        remember();
      }
    } finally {
      sending = false;
      notify();
    }
  }
  function submit(game) {
    if (!profile.nickname || !game.run || game.status !== 'over' || !game.score ||
        profile.sent[game.mode] === game.run) return;
    if (!profile.pending.some(item=>item.run===game.run)) {
      const {run,mode,moves,score} = game;
      profile.pending.push({run,mode,moves,score,nickname:profile.nickname});
      remember();
    }
    flush();
  }
  window.addEventListener('online',flush);
  function attachResult(game,open) {
    const button = $('rankResult');
    button.onclick = open;
    refresh = () => {
      if (button.isConnected) button.textContent = '排行榜 · '+status(game);
    };
    submit(game);
    notify();
  }

  function mount(game) {
    const panel = document.querySelector('.rankPanel');
    panel.querySelectorAll('[data-art]').forEach(el=>Pixel.icon(el,el.dataset.art));
    const form = $('rankForm'), input = $('nickname'), list = $('rankList');
    const info = $('rankStatus'), profileBox = panel.querySelector('.rankProfile');
    let mode = game.mode, period = 'all', sequence = 0;
    function updateProfile() {
      $('myName').textContent = profile.nickname || '我的排名';
      $('editName').textContent = profile.nickname ? '编辑昵称' : '设置昵称';
      $('stopRank').hidden = !profile.nickname;
      profileBox.hidden = !form.hidden;
      const messages = [];
      if (!stored) messages.push('当前浏览器无法保存参榜身份');
      if (failure) messages.push(failure);
      else if (sending) messages.push('正在提交成绩…');
      else if (game.mode === mode && (game.status === 'over' || !game.run)) messages.push(status(game));
      info.textContent = messages.join(' · ');
      if (failure && profile.pending.length && !sending) {
        const retry = document.createElement('button');
        retry.textContent = '重试';
        retry.onclick = flush;
        info.append(retry);
      }
    }
    function empty(text,retry=false) {
      const row = document.createElement('div');
      row.className = 'rankEmpty';
      row.textContent = text;
      if (retry) {
        const button = document.createElement('button');
        button.textContent = '重新加载';
        button.onclick = load;
        row.append(button);
      }
      list.replaceChildren(row);
    }
    function render({top,me}) {
      $('myRank').textContent = me ? '第 '+me.rank+' 名 · '+number(me.score)+' 分' :
        profile.nickname ? '暂未上榜' : '尚未参榜';
      if (!top.length) return empty('还没人上榜，来拿第一名吧！');
      const rows = top.map(entry=>{
        const row = document.createElement('div');
        row.className = 'rankRow'+(entry.mine ? ' isMe' : '');
        for (const value of [entry.rank,entry.nickname,number(entry.score)]) {
          const cell = document.createElement('span');
          cell.textContent = value;
          row.append(cell);
        }
        return row;
      });
      list.replaceChildren(...rows);
    }
    async function load() {
      const ticket = ++sequence;
      panel.querySelectorAll('[data-mode]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.mode===mode));
      panel.querySelectorAll('[data-period]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.period===period));
      updateProfile();
      $('myRank').textContent = '—';
      empty('正在加载…');
      list.scrollTop = 0;
      try {
        const result = await request('rank',{mode,period,token:profile.token||undefined});
        if (panel.isConnected && ticket===sequence) render(result);
      } catch (err) {
        if (panel.isConnected && ticket===sequence) {
          empty(err.status===429 ? '切换太快，请稍后重试' : '暂时连不上排行榜，本机游戏不受影响',true);
        }
      }
    }
    panel.querySelectorAll('[data-mode]').forEach(b=>b.onclick=()=>{mode=b.dataset.mode; load();});
    panel.querySelectorAll('[data-period]').forEach(b=>b.onclick=()=>{period=b.dataset.period; load();});
    $('editName').onclick = () => {
      input.value = profile.nickname;
      form.hidden = false;
      updateProfile();
      input.focus();
    };
    $('cancelName').onclick = () => {
      form.hidden = true;
      updateProfile();
      $('editName').focus();
    };
    $('stopRank').onclick = () => {
      profile.nickname = '';
      profile.pending = [];
      clearTimeout(retryTimer);
      failure = '';
      remember();
      form.hidden = true;
      load();
    };
    input.oninput = () => input.setCustomValidity('');
    form.onsubmit = e => {
      e.preventDefault();
      const nickname = input.value.trim().normalize('NFC');
      if (!/^[\p{L}\p{N}_-]{1,10}$/u.test(nickname)) {
        input.setCustomValidity('请输入 1–10 个字，只能用文字、数字、下划线或短横线');
        return input.reportValidity();
      }
      profile.nickname = nickname;
      profile.token ||= randomId();
      remember();
      form.hidden = true;
      submit(game);
      updateProfile();
      if (!sending) load();
    };
    refresh = () => {
      if (!panel.isConnected) return;
      updateProfile();
      if (!sending) load();
    };
    flush();
    load();
  }
  return {
    create: mode=>Engine.create(mode,undefined,randomId()),
    mount, attachResult, flush, detach:()=>{refresh=null;}
  };
})();
