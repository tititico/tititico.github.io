(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const {W,H,WILD,BOLT,BOMB,X2,X3,TIME,CHARGE,MAX_CHARGE,LIVES,MAX_WILDS,WILD_EVERY,GOAL,STEP,
    xOf,yOf,index,width,count} = Engine;
  const board = $('board'), ctx = board.getContext('2d'), pitch = board.width / W;
  const dialog = $('popup'), reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const initialTip = $('tip').textContent;
  const colors = Tiles.colors;
  const storeKey = 'starblocks-v1';
  const pad = (value,digits=2) => String(value).padStart(digits,'0');
  const timeText = ms => Math.floor(Math.ceil(ms/1000)/60)+':'+pad(Math.ceil(ms/1000)%60);
  const fast = () => state.mode === 'speed';
  let data = {mode:'marathon',scores:{marathon:0,speed:0},games:{},muted:false,music:false};
  let canSave = true;
  try {
    const saved = JSON.parse(localStorage.getItem(storeKey));
    if (saved && ['speed','marathon'].includes(saved.mode) && saved.games && saved.scores) data = saved;
  } catch { canSave = false; }
  function save() {
    data.games[state.mode] = state;
    data.mode = state.mode;
    if (canSave) {
      try { localStorage.setItem(storeKey,JSON.stringify(data)); }
      catch { canSave = false; }
    }
  }
  let state = data.games[data.mode] || Leaderboard.create(data.mode);
  data.records ||= {};
  function updateRecords() {
    const m = state.mode;
    const best = data.records[m] ||= {level:0,clear:0,perfect:0};
    data.scores[m] = Math.max(data.scores[m],state.score);
    best.clear = Math.max(best.clear,state.best);
    best.level = Math.max(best.level,state.level);
    best.perfect = Math.max(best.perfect,state.perfect);
  }
  let ready = false, popup = '', cursor = -1, placement = false;
  let animation = null, toast, tickStart = 0, countdown = 0, lastTone = 0;
  let selected = null, particles = [], message = null, pointerId = null;
  let dirty = true, spriteFrame = -1, cursorFrame = -1, drawDemo = null;
  const frameMs = 250;

  function announce(text) {
    $('live').textContent = text;
  }
  function say(text, duration=1300) {
    clearTimeout(toast);
    $('notice').textContent = text;
    $('notice').hidden = !text;
    if (text) toast = setTimeout(() => $('notice').hidden = true,duration);
  }

  const tileIcon = type => Tiles.icon(type);
  function buildIcons() {
    document.querySelectorAll('[data-art]').forEach(el => Pixel.icon(el,el.dataset.art));
    [BOMB,BOLT,X2].forEach((type,i) => {
      const box = document.createElement('div');
      box.className = 'energy';
      box.innerHTML = '<span><b></b></span><div class="meter"><div></div></div>';
      box.firstChild.prepend(tileIcon(type));
      box.lastChild.firstChild.style.background = colors[i+1];
      $('boosters').append(box);
    });
  }

  function displaySound() {
    const on = !data.muted;
    Sound.mute(!on);
    $('audio').title = (on ? '关闭' : '开启')+'声音 (M)';
    $('audio').setAttribute('aria-pressed',String(on));
    Pixel.icon($('audio').firstChild,on?'volume':'mute');
    Sound.background(on && data.music && !dialog.open && !document.hidden && state.status === 'playing');
  }
  function toggleSound() {
    data.muted = !data.muted;
    displaySound();
    if (!data.muted) Sound.play('toggle');
    save();
  }
  function updateClock() {
    const value = Math.ceil(state.time/1000);
    Pixel.digits($('timer'),timeText(state.time));
    $('seconds').style.width = state.time/TIME*100+'%';
    $('timed').classList.toggle('urgent',value <= 15);
  }
  function hud() {
    const speed = fast();
    document.body.dataset.mode = state.mode;
    for (const mode of ['marathon','speed']) {
      const active = mode === state.mode;
      $(mode).setAttribute('aria-pressed',String(active));
      Pixel.icon($(mode).firstChild,mode === 'speed' ? 'bolt' : 'infinity',active ? '#181f46' : '#cae5ff');
    }
    $('timed').hidden = $('boosters').hidden = !speed;
    $('regular').hidden = $('wild').hidden = speed;
    Pixel.digits($('score'),pad(state.score,6),true);
    Pixel.digits($('record'),data.scores[state.mode]);
    if (!speed) {
      Pixel.digits($('level'),pad(state.level));
      Pixel.digits($('count'),count(state.board));
      Pixel.digits($('health'),state.hearts);
      $('lives').style.width = state.hearts / LIVES * 100 + '%';
      Pixel.digits($('stock'),'×'+state.wilds);
      $('wild').disabled = !state.wilds;
    } else {
      updateClock();
      Pixel.digits($('goal'),state.left);
      $('target').style.width = (1-state.left/state.goal)*100+'%';
      Array.from($('boosters').children).forEach((box,c) => {
        const v = state.charge[c], n = Math.floor(v/CHARGE);
        box.firstChild.lastChild.textContent = '×'+n;
        box.lastChild.firstChild.style.width = (n===MAX_CHARGE ? 100 : (v%CHARGE)/CHARGE*100)+'%';
        box.title = ['红色 → 炸弹','黄色 → 闪电','绿色 → ×2'][c]+'：已蓄能 '+v+'/'+CHARGE*MAX_CHARGE+'，补盘时加入 '+n+' 个';
      });
    }
    displaySound();
  }
  function choose(i) {
    dirty = true;
    cursor = i;
    selected = !placement && i >= 0 ? Engine.group(state.board,i) : null;
    const power = selected && (selected.bolts.length ? '闪电' : selected.bombs.length ? '爆破' : '');
    $('tip').textContent = placement ? '点击一个方块放置万能块' :
      selected ? (power ? power+'消除 ' : '消除 ')+selected.cells.size+' 块  ·  +'+selected.points+' 分'+
        (selected.factor > 1 ? '（×'+selected.factor+'）' : '') :
      state.board[i] >= BOLT ? '消除它旁边的一组方块来触发道具' : initialTip;
  }
  function arm(on) {
    placement = on && state.wilds>0 && !fast();
    board.classList.toggle('placing',placement);
    $('wild').setAttribute('aria-pressed',String(placement));
    choose(cursor);
  }

  function burst(i,result) {
    if (reduced.matches) return;
    const now = performance.now();
    message = {x: Math.min(W-2,Math.max(2,xOf(i)+.5)), y: Math.max(1.6,yOf(i)+.35),
               text:'+'+result.points,start:now};
    const n = Math.min(8,Math.ceil(260/result.cells.size));
    for (const j of result.cells) {
      for (let k = 0; k < n; k++) {
        particles.push({x:xOf(j)+.5,y:yOf(j)+.5,start:now,
          vx:(Math.random()-.5)*4,vy:-Math.random()*4.6,
          color:k%3 ? colors[result.old[j]] || '#b19eff' : '#fff9d2',
          life:240+Math.random()*360, size:7+Math.floor(Math.random()*12)});
      }
    }
  }
  function effects(now) {
    particles = particles.filter(p => now-p.start < p.life);
    for (const p of particles) {
      const t = (now-p.start)/1000, size = p.size*(1-t*1000/p.life);
      ctx.fillStyle = p.color;
      ctx.fillRect((p.x+p.vx*t)*pitch,(p.y+p.vy*t+8*t*t)*pitch,size,size);
    }
    if (message) {
      const p = (now-message.start)/780;
      if (p>1) { message=null; return; }
      ctx.save();
      ctx.globalAlpha = Math.min(1,(1-p)*3);
      ctx.textAlign = 'center';
      ctx.lineJoin = 'round';
      ctx.lineWidth = 14;
      ctx.strokeStyle = '#10153e';
      ctx.fillStyle = '#fff7a3';
      ctx.font = '1000 70px Arial, sans-serif';
      const x = pitch*message.x, y = pitch*(message.y - p);
      ctx.strokeText(message.text,x,y);
      ctx.fillText(message.text,x,y);
      ctx.restore();
    }
  }

  function drawCell(type,x,y,scale=1,i=-1) {
    const size = Math.round(pitch*14/15 * scale);
    const px = Math.round(pitch*(x+.5)-size/2), py = Math.round(pitch*(y+.5)-size/2);
    paintTile(ctx,type,px,py,size,selected,i,spriteFrame);
  }
  function paintTile(g,type,px,py,size,match,i,step) {
    const look = !match?.cells.has(i) ? 'idle' : match.effects.has(i) ? 'hit' : 'on';
    Tiles.draw(g,type,px,py,size,look,step);
  }
  // Corner brackets; they blink faster and turn red as speed time runs out.
  const cursorColors = ['#ffffff','#bfe6ff','#ffd34d','#ffad2e','#ff5a5a','#ff2d55'];
  function brackets(g,x,y,size,color,u) {
    const arm = Math.round(size*.3);
    g.fillStyle = color;
    for (const [cx,cy] of [[0,0],[1,0],[0,1],[1,1]]) {
      const ox = x + cx*(size-u), oy = y + cy*(size-u);
      g.fillRect(cx ? x+size-arm : x, oy, arm, u);
      g.fillRect(ox, cy ? y+size-arm : y, u, arm);
    }
  }
  function drawCursor() {
    if (cursor<0) return;
    const x = xOf(cursor), y = yOf(cursor);
    if (placement && state.board[cursor]) drawCell(WILD,x,y,.84);
    brackets(ctx,x*pitch-4,y*pitch-4,pitch+8,cursorColors[cursorFrame],8);
  }
  function blastFx(anim,t) {
    if (t >= .8) return;
    const fade = 1 - t/.8;
    ctx.save();
    for (const i of anim.bolts) {
      ctx.globalAlpha = fade*.75;
      ctx.fillStyle = '#fff38a';
      ctx.fillRect(0,yOf(i)*pitch+pitch*.2,board.width,pitch*.6);
      ctx.globalAlpha = fade;
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0,yOf(i)*pitch+pitch*.44,board.width,pitch*.12);
    }
    for (const i of anim.bombs) {
      const cx = (xOf(i)+.5)*pitch, cy = (yOf(i)+.5)*pitch, r = (.6+t*2.4)*pitch;
      ctx.globalAlpha = fade;
      ctx.lineWidth = 16;
      ctx.strokeStyle = t < .3 ? '#fff38a' : '#ff8a2a';
      ctx.beginPath();
      ctx.moveTo(cx,cy-r); ctx.lineTo(cx+r,cy); ctx.lineTo(cx,cy+r); ctx.lineTo(cx-r,cy); ctx.closePath();
      ctx.stroke();
    }
    ctx.restore();
  }

  function draw(now) {
    const clock = reduced.matches ? 0 : now;
    const step = Math.floor(clock/frameMs);
    if (drawDemo) drawDemo(step);
    const urgency = !fast() ? 0 : state.time<=30000 ? 2 : state.time<=60000 ? 1 : 0;
    const blink = !fast() ? 350 : [500,350,250][urgency];
    const nextCursor = cursor < 0 ? -1 : urgency*2 + Math.floor(clock/blink)%2;
    if (!dirty && !animation && !message && !particles.length) {
      if (nextCursor === cursorFrame && (spriteFrame === step ||
          (!selected && !placement && !state.board.includes(WILD)))) return;
    }
    spriteFrame = step;
    cursorFrame = nextCursor;
    dirty = false;
    ctx.clearRect(0,0,board.width,board.height);
    const cells = state.board;
    const anim = animation;
    if (anim) {
      const t = Math.min(1,Math.max(0,(now-anim.start)/anim.duration));
      const falling = Math.min(1, Math.max(0, (t-.13)/.56))**2;
      const sliding = Math.min(1, Math.max(0, (t-.64)/.36));
      const horizontal = sliding*sliding*(3-2*sliding);
      for (const {from,to} of anim.moves) {
        const x = xOf(from), y = yOf(from);
        drawCell(anim.old[from], x+(xOf(to)-x)*horizontal, y+(yOf(to)-y)*falling);
      }
      if (t<.36) {
        for (const i of anim.cells) drawCell(anim.old[i],xOf(i),yOf(i),1-t/.36);
      }
      blastFx(anim,t);
      if (t>=1) {
        animation=null;
        finish(anim);
        dirty = true;
      }
    } else {
      for (let i=0; i<cells.length; i++) {
        if (cells[i]) drawCell(cells[i],xOf(i),yOf(i),1,i);
      }
      drawCursor();
    }
    effects(now);
  }

  function available() {
    return ready && !animation && !dialog.open && !countdown && state.status === 'playing';
  }
  function act(i) {
    if (!available() || !state.board[i]) return;
    if (placement) {
      if (Engine.place(state,i)) {
        arm(false);
        Sound.play('place');
        hud();
        save();
      } else say('这里已经有万能块了');
      return;
    }
    const result = Engine.clear(state,i);
    if (!result) {
      say(state.board[i]>=BOLT ? '消除它旁边的一组方块来触发道具' : '至少需要两个相连的同色方块',1000);
      return;
    }
    say('');
    burst(i,result);
    const n = result.cells.size;
    Sound.play('pop',n);
    if (result.bombs.length || result.bolts.length) Sound.play('blast');
    updateRecords();
    const blast = result.bombs.length || result.bolts.length;
    animation = {...result,start:performance.now(),duration:reduced.matches ? 1 : blast?520:340};
    choose(-1);
    save();
    hud();
    announce('消除'+n+'块，获得'+result.points+'分，当前得分'+state.score);
  }
  function finish(result) {
    if (state.status !== 'playing') {
      endRound();
      return;
    }
    if (result.earned) {
      say('获得 '+result.earned+' 个万能块！');
      Sound.play('earn');
    } else if (result.reset) {
      say('目标达成！时间重置为 '+timeText(TIME));
      Sound.play('go');
    } else if (result.finished) {
      say(result.bonus ? '完美清盘！奖励 '+result.bonus+' 分' : '没有可消除的组合，已补满棋盘');
    }
    if (lastKey >= 0) {
      lastKey = index(Math.min(width(state.board)-1,xOf(lastKey)),yOf(lastKey));
      choose(lastKey);
    }
  }

  function hideDialog() {
    Leaderboard.detach();
    drawDemo = null;
    popup = '';
    if (dialog.open) dialog.close();
    tickStart = performance.now();
    displaySound();
  }
  function show(kind,heading,icon,content,options,closable=true) {
    Leaderboard.detach();
    drawDemo = null;
    countdown = 0;
    popup = kind;
    pointerId = null;
    arm(false);
    choose(-1);
    say('');
    Sound.background(false);
    $('heading').textContent = heading;
    $('description').innerHTML = content;
    $('close').hidden = !closable;
    Pixel.icon($('symbol'),icon);
    $('actions').replaceChildren();
    for (const [name,action] of options) {
      const button = document.createElement('button');
      button.textContent = name;
      button.onclick = action;
      $('actions').append(button);
    }
    const primary = $('actions').lastChild;
    primary.className = 'primary';
    if (!dialog.open) dialog.showModal();
    dialog.scrollTop = 0;
    primary.focus({preventScroll:true});
  }
  function resultRow(text,value) {
    return '<div class="result"><span>'+text+'</span><strong>'+value+'</strong></div>';
  }
  function endRound(silent=false) {
    const over = state.status === 'over', bonus = state.summary?.bonus || 0;
    const text = fast() ? '时间到！' : over ? '生命已用完' : bonus ? '完美清盘！' : '第 '+state.level+' 关结束';
    const rows = (fast() ? resultRow('完成棋盘',state.level-1) :
      bonus ? resultRow('清盘奖励','+'+bonus+' 分') :
        resultRow('未消除方块',state.summary.remaining+' 块')+resultRow('剩余生命',state.hearts)) +
      resultRow('单次最高',state.best+' 分') + resultRow('总得分',state.score+' 分');
    const next = () => {
      Engine.advance(state);
      hideDialog();
      startView();
      Sound.play('go');
    };
    const alternate = () => switchMode(fast()?'marathon':'speed');
    const actions = over ? [[fast()?'玩马拉松':'玩竞速',alternate],['再玩一局',newGame]] : [['下一关',next]];
    const ranking = over ? '<button id="rankResult"></button>' : '';
    show('end',text,over?'cup':bonus?'wild':'flag',rows+ranking,actions,false);
    if (over) Leaderboard.attachResult(state,ranks);
    if (!silent) Sound.play(over ? 'over' : bonus ? 'perfect' : 'level');
  }
  function boltExample() {
    // Use the real group and tile logic on a small, isolated example.
    const sample = Array(W*H).fill(0);
    const tiles = [3,2,3,2,3, 2,1,1,BOLT,4, 3,2,3,2,3];
    tiles.forEach((type,j) => sample[index(j%5,Math.floor(j/5))] = type);
    const match = Engine.group(sample,index(1,1));
    const [before,after] = document.querySelectorAll('.bolt-demo canvas');
    function render(canvas, selection, step) {
      const g = canvas.getContext('2d');
      g.clearRect(0,0,80,48);
      tiles.forEach((type,j) => {
        const x = j%5, y = Math.floor(j/5);
        paintTile(g,type,x*16+1,y*16+1,14,selection,index(x,y),step);
      });
      if (selection) brackets(g,16,16,16,'#ffffff',1);
    }
    render(before,null,0);
    let previous = -1;
    drawDemo = step => {
      if (step === previous) return;
      render(after,match,step);
      previous = step;
    };
    drawDemo(0);
  }
  function help() {
    const basic = '<p>点击上下或左右相连的 <strong>2 个以上</strong>同色方块。上方方块会落下，空列向左合拢。一次消除 n 块得 <strong>n × (n − 1)</strong> 分，越大越划算。</p>';
    const marathon = '<p>每关尽量清空棋盘。没有组合可消时，每个剩余方块扣 1 点生命。初始 '+LIVES+' 点生命，耗尽时游戏结束。清空奖励 <strong>关卡数 × 500</strong> 分。颜色会随关卡从 3 种逐渐增加到 6 种。</p>'+
      '<p><span id="wildIcon"></span><strong>万能块</strong>可以连接任何颜色。先点万能块按钮，再点要替换的方块。每得 '+WILD_EVERY+' 分补充 1 个，最多持有 '+MAX_WILDS+' 个。</p>';
    const speed = '<p>在 <strong>'+timeText(TIME)+'</strong> 内拿到目标分数，计时就会重置，下一个目标提高 '+STEP+' 分。没有组合时自动补满棋盘，剩下的方块保留。清盘可额外获得当前目标的 25%。</p>'+
      '<p>消除<strong>红、黄、绿</strong>色方块会给对应道具蓄能，蓄满一格后，下次补盘时加入一个道具，每种最多 '+MAX_CHARGE+' 个。</p>';
    const extras = '<p><span id="boltIcon"></span><strong>闪电块</strong>'+(fast()?'由黄色蓄能。':'从第 3 关开始出现。')+
      '消除它旁边的一组方块，它就会清掉<strong>整整一行</strong>。</p>'+
      '<div class="bolt-demo" role="img" aria-label="瞄准闪电块左边的两个红块，闪电所在的一整行都会被消除">'+
      '<canvas width="80" height="48"></canvas>→<canvas width="80" height="48"></canvas></div>'+
      '<p><span id="bombIcon"></span><strong>炸弹</strong>'+(fast()?'由红色蓄能，':'从第 4 关开始出现，')+'会炸掉周围两步以内的方块。被波及的道具也会一起触发。</p>'+
      '<p><span id="doubleIcon"></span><strong>倍率块</strong>贴着被消除的组时生效，本次得分 ×2 或 ×3，多个倍率相乘。</p>';
    const keys = '<details><summary>键盘操作与存档</summary><p>方向键或 2、4、6、8 移动，空格、回车或 5 消除。1 在光标处放置万能块。P 暂停，R 重开，M 切换声音，H 查看玩法。</p>'+
      '<p>'+(canSave?'两种模式分别在此浏览器自动存档。':'浏览器已禁用本地存储，本次进度仅在此页面保留。')+'</p></details>';
    const ranking = '<details><summary>联网排行榜</summary><p>两种模式分开排名。设置昵称后，游戏结束时会提交成绩和操作记录供校验。每位玩家每个时段只显示最高分，同分时先提交的在前。断网时可继续玩，恢复联网后自动重试。</p>'+
      '<p>参榜身份保存在当前浏览器。换设备或清除网站数据会获得新身份。点击「编辑昵称」可以关闭自动提交，已上榜的成绩保留原昵称。</p></details>';
    show('help',(fast()?'竞速':'马拉松')+'玩法','help',
      '<div class="rules">'+basic+(fast()?speed:marathon)+extras+ranking+keys+'</div>',[['知道了',hideDialog]]);
    if (!fast()) $('wildIcon').append(tileIcon(WILD));
    $('boltIcon').append(tileIcon(BOLT));
    $('bombIcon').append(tileIcon(BOMB));
    $('doubleIcon').append(tileIcon(X2), tileIcon(X3));
    boltExample();
  }
  function records() {
    if (state.status !== 'playing') return;
    const best = data.records[state.mode];
    const rows = resultRow('最高分',data.scores[state.mode]+' 分') +
      resultRow('单次最高',best.clear+' 分') +
      resultRow(fast()?'单局最多完成棋盘':'最高关卡',fast()?best.level-1:best.level) +
      resultRow('单局最多清盘',best.perfect+' 次');
    show('records',(fast()?'竞速':'马拉松')+'纪录','cup',rows,[['排行榜',ranks],['返回游戏',hideDialog]]);
  }
  function ranks() {
    if (animation || state.status === 'level') return;
    const over = state.status === 'over';
    const buttons = over ? [['返回结算',()=>endRound(true)]] : [['本机纪录',records],['返回游戏',hideDialog]];
    show('ranks','排行榜','cup',$('rankTemplate').innerHTML,buttons);
    Leaderboard.mount(state);
  }
  function pause() {
    if (dialog.open || state.status !== 'playing') return;
    save();
    const resume = () => hideDialog();
    const settings = resultRow(fast()?'竞速 · 剩余时间':'马拉松 · 当前关卡',
      fast()?timeText(state.time):state.level)+resultRow('当前得分',state.score)+
      resultRow('单次最高',state.best) + '<p><label><input type="checkbox" id="music"> 播放背景音乐</label></p>';
    show('paused','游戏暂停','pause',settings,[['重新开始',restart],['继续游戏',resume]]);
    $('music').checked = data.music;
    $('music').onchange = () => {
      data.music = $('music').checked;
      if (data.music) data.muted=false;
      save();
      displaySound();
    };
  }
  function restart() {
    if (state.status !== 'playing') return;
    const prev = popup;
    show('restart','重新开始？','retry','本局进度将被重置，最高分会保留。',
      [['取消',() => { hideDialog(); if (prev === 'paused') pause(); }],['重新开始',newGame]]);
  }
  function newGame() {
    state = Leaderboard.create(state.mode);
    hideDialog();
    startView();
    if (!fast()) Sound.play('start');
  }
  function switchMode(mode) {
    if (state.mode === mode) return;
    save();
    state = data.games[mode] || Leaderboard.create(mode);
    hideDialog();
    startView();
  }
  function startView() {
    animation = message = null;
    particles = [];
    countdown = 0;
    lastKey = -1;
    choose(-1);
    arm(false);
    say('');
    updateRecords();
    hud();
    save();
    if (state.status !== 'playing') return endRound(true);
    if (fast()) {
      if (state.time < TIME || state.turns) pause();
      else {
        countdown = performance.now()+2100;
        lastTone = 0;
      }
    }
  }
  function closePopup() {
    if (popup === 'end') return;
    if (popup === 'ranks' && state.status === 'over') return endRound(true);
    if (popup === 'restart') $('actions').firstChild.click();
    else hideDialog();
  }
  function frame(now) {
    if (!dialog.open && !document.hidden) {
      if (countdown) {
        const value = Math.ceil((countdown-now)/700);
        if (value !== lastTone) {
          lastTone = value;
          if (value > 0) {
            say(String(value));
            Sound.play('tick');
          } else {
            countdown = 0;
            say('开始！',480);
            Sound.play('go');
          }
        }
      } else if (fast() && available()) {
        const t = Math.ceil(state.time/1000);
        Engine.tick(state,Math.max(0,now-tickStart));
        const left = Math.ceil(state.time/1000);
        if (left !== t) {
          updateClock();
          if (left % 3 === 0) save();
          if (left <= 5) Sound.play('hurry');
          else if ([60,30,15,10].includes(left)) Sound.play('alarm');
        }
        if (!state.time) {
          save();
          endRound();
        }
      }
    }
    tickStart = now;
    if (!document.hidden) draw(now);
    requestAnimationFrame(frame);
  }

  let lastKey = -1;
  function at(event) {
    const rect = board.getBoundingClientRect();
    const x = Math.floor((event.clientX - rect.left)/rect.width * W);
    const y = Math.floor((event.clientY - rect.top)/rect.height * H);
    return x>=0 && x<width(state.board) && y>=0 && y<H ? index(x,y) : -1;
  }
  function hover(event) {
    if (!available()) return;
    if (event.pointerType !== 'mouse' && pointerId !== event.pointerId) return;
    lastKey = -1;
    const i = at(event);
    if (cursor !== i) choose(i);
  }
  board.onpointerdown = e => {
    if (e.button || pointerId !== null || !available()) return;
    board.setPointerCapture(e.pointerId);
    pointerId = e.pointerId;
    hover(e);
  };
  board.onpointermove = hover;
  board.onpointerup = e => {
    if (pointerId !== e.pointerId) return;
    pointerId = null;
    act(at(e));
    if (e.pointerType !== 'mouse') choose(-1);
  };
  board.onpointercancel = () => { pointerId = null; choose(-1); };
  board.onpointerleave = () => { if (pointerId === null && lastKey < 0) choose(-1); };
  board.oncontextmenu = e => e.preventDefault();
  $('wild').onclick = () => { if (available()) arm(!placement); };
  $('marathon').onclick = () => switchMode('marathon');
  $('speed').onclick = () => switchMode('speed');
  $('pause').onclick = pause;
  $('restart').onclick = restart;
  $('audio').onclick = toggleSound;
  $('help').onclick = help;
  $('records').onclick = records;
  $('ranks').onclick = ranks;
  $('close').onclick = closePopup;
  dialog.oncancel = e => { e.preventDefault(); closePopup(); };
  dialog.onclick = e => { if (e.target === dialog) closePopup(); };

  const directions = {ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1],
    4:[-1,0],6:[1,0],2:[0,-1],8:[0,1]};
  document.addEventListener('keydown',e => {
    if (e.altKey || e.metaKey || e.ctrlKey) return;
    const k = e.key.length===1 ? e.key.toLowerCase() : e.key;
    if (dialog.open) {
      if (k==='p' && popup==='paused') closePopup();
      if (k==='Enter' && popup==='end' && !e.repeat && !e.target.matches('button')) {
        e.preventDefault(); $('actions').lastChild.click();
      }
      return;
    }
    if (e.repeat && !directions[k]) { e.preventDefault(); return; }
    if (k==='Escape' && placement) { arm(false); return; }
    if (k==='p' || k==='Escape') return pause();
    if (k==='h' || k==='?') return help();
    if (k==='m') return toggleSound();
    if (k==='r') return restart();
    if (!available()) return;
    if ((k==='Enter' || k===' ') && e.target.matches('button:focus-visible') && cursor<0) return;
    if (!directions[k] && !['1','5',' ','Enter'].includes(k)) return;
    e.preventDefault();
    board.focus({preventScroll:true});
    const cols = width(state.board);
    if (cursor<0) choose(index(Math.floor(cols/2),H-1));
    lastKey = cursor;
    if (directions[k]) {
      const [dx,dy] = directions[k];
      const x = xOf(cursor)+dx, y = yOf(cursor)+dy;
      if (x>=0 && x<cols && y>=0 && y<H) choose(index(x,y));
      lastKey = cursor;
      announce('第'+(xOf(cursor)+1)+'列，第'+(yOf(cursor)+1)+'行，'+(selected ? '可得'+selected.points+'分':'无法消除'));
    } else if (k==='1') {
      if (!fast() && state.wilds && state.board[cursor] && state.board[cursor] !== WILD) {
        arm(true);
        act(cursor);
      }
    } else act(cursor);
  });
  function away() {
    save();
    if (fast() && !dialog.open && state.status === 'playing') pause();
    Sound.background(false);
  }
  document.addEventListener('visibilitychange',() => document.hidden ? away() : displaySound());
  window.addEventListener('blur',away);
  window.addEventListener('focus',displaySound);
  window.addEventListener('pagehide',save);
  function unlock() {
    Sound.unlock();
    Sound.background(!data.muted && data.music && !dialog.open);
  }
  window.addEventListener('pointerdown',unlock,{once:true,capture:true});
  window.addEventListener('keydown',unlock,{once:true,capture:true});
  ctx.imageSmoothingEnabled = false;
  paintSky(document.querySelector('.sky'));
  buildIcons();
  ready = true;
  startView();
  Leaderboard.flush();
  tickStart = performance.now();
  requestAnimationFrame(frame);
})();
