// Small pixel icons share a palette. Each drawing is padded to a square at render time.
const Pixel = (() => {
  const ink = {
    w:'#f9f8ff', l:'#d5edff', v:'#90d4ff', d:'#2e6597', p:'#3380eb',
    k:'#122e50', r:'#fa245a', h:'#ff7e88', m:'#ae134c', a:'#ffb428',
    y:'#ffe050', o:'#fb7b18', c:'#fffab0', b:'#4781ff', t:'#26d8ff',
    i:'#93f8ff', f:'#2750c3', g:'#37e99b', e:'#119767'
  };
  const pictures = {
    infinity: [
      '.####.....####.',
      '######...######',
      '##..###.###..##',
      '##...#####...##',
      '##....###....##',
      '##...#####...##',
      '##..###.###..##',
      '######...######',
      '.####.....####.'
    ],
    bolt:[
      '.....#####','....#####.','....####..','...####...',
      '..#####...', '.#########','#########.', '....####..',
      '...####...', '...###....','..###.....','..##......','.#........'
    ],
    volume:[
      '......ww.......','.....www...w...','....wwww....w..',
      '...wwwww..w..w.','wwwwwwww...w..w','wwwwwwww...w..w',
      'wwwwwwww...w..w','wwwwwwww...w..w','...lwwww..w..w.',
      '....lwww....w..','.....lww...w...','......ll.......'
    ],
    mute:['......ww.......','.....www.......','....wwww.......','...wwwww..h...h',
      'wwwwwwww...h.h.','wwwwwwww....h..','wwwwwwww...h.h.','wwwwwwww..h...h',
      '...lwwww.......','....lwww.......','.....lww.......','......ll.......'],
    pause: Array.from({length:12},(_,i) => (i===11 ? 'llll...llll' : 'wwww...wwww')),
    retry:[
      '...wwwwww..ww','..wwwwwwww.ww','.www....wwwww',
      'ww.......wwww','ww......wwwww','ww...........','ww...........',
      'ww.........ww','www.......www','.www.....www.','..wwwwwwwww..','....wwwww....'
    ],
    help:[
      '...wwwwww...','.wwwwwwwwww.','www......www','ww..wwww..ww',
      'ww.....w..ww','ww....ww..ww','ww...ww...ww','ww........ww',
      'ww...ww...ww','www......www','.wwwwwwwwww.','...wwwwww...'
    ],
    close:['ww.......ww','www.....www','.www...www.','..www.www..','...wwwww...',
      '....www....','...wwwww...','..www.www..','.www...www.','www.....www','ww.......ww'],
    flag:[
      'll..rrrrr.......','ll.rrhhhhrr...rr','llrrhhhhhhhrrrrr','llrhhhhrrrrrrrrm',
      'llrrrrrrrrrrrrmm','llrrrmmmrrrrrmmm','llrmm...mmmrrmmm','ll.........mmm..',
      'll..............','ll..............','ll..............','ll..............',
      'll..............','ll..............','vvvvvv..........','dddddd..........'
    ],
    cup:[
      '...cccccccccc...','...cyyyyyyyaa...','yyycyyyyyyyaayyy',
      'y..cyycyyyyaa..y','y..cyycyyyyaa..y','ay.ayycyyyyaa.ya',
      '.ay.ayyyyyaa.ya.','..aaayyyyyaaaa..','....oyyyyaao....',
      '.....oyyaao.....','.......ya.......','.......ya.......',
      '.....ayyyya.....','....ccccccca....','....aaaaaaao....'
    ],
    heart:[
      '..hhhh....hhhh..','.hwwhhr..hhhhhr.','hwwhhhhhhrhhrrrr',
      'hwhhhhhhrrrrrrrr','hhhhhhrrrrrrrrrm','hhrrrrrrrrrrrrrm',
      '.rrrrrrrrrrrrrm.','.rrrrrrrrrrrrmm.','..rrrrrrrrrrmm..',
      '...rrrrrrrrmm...','....rrrrrrmm....','.....rrrrmm.....',
      '......rrmm......','.......mm.......'
    ],
    blocks:[
      '....iiiiiii.....','....iwwtttb.....','....iwtittb.....',
      '....ititttb.....','....itttttb.....','....ittttbb.....',
      '....bbbbbbf.....','................','iiiiiii..llllllv',
      'iwwtttb..lwwvvvp','iwttttb..lwvvvvp','itttttb..lvvvvvp',
      'itttttb..lvvvvvp','ittttbb..lvvvvpp','bbbbbbf..ppppppd'
    ],
    clock:[
      '.....wwwwww.....','.......vv.......','....tttttttt..t.',
      '...tiwwwwwwittt.','..tiwkkwwkkwit..','.tiwkkkwwkkkwit.',
      '.twkkkkwwkkkkwt.','.twkkkkwwkkkkwt.','.twkkkkwwwwkkwt.',
      '.twkkkkkwwwkkwt.','.twkkkkkkkkkkwt.','.btwkkkkkkkkwtb.',
      '..btwkkkkkkwtb..','...btwwwwwwtb...','....bbbbbbbb....'
    ],
    hand:[
      '...kkk.........','..kwwwk........','..kwwwk........','..kwwwk........',
      '..kwwwkkk......','..kwwwkwwkkk...','..kwwwkwwkwwkk.','..kwwwkwwkwwkwk',
      'kkkwwwwwwwwwkwk','kwwwwwwwwwwwwwk','kwwwwwwwwwwwwlk','.kwwwwwwwwwwllk',
      '..kwwwwwwwwllk.','...kwwwwwwllk..','....klllllllk..','....kkkkkkkkk..'
    ],
    star:[
      '......c......','.....cyy.....','.....cya.....','....cyyya....',
      'cccccyyyyyyya','.cyyyyyyyyaa.','..cyyyyyyya..','...yyyyyya...',
      '..cyyyaayya..','..cyya..yaa..','.cya.....ya..','.ca.......a..'
    ],
    wild:[
      '...tttttbbbbb...', '..iiiiiitttbbb..','.iwwwwwwwwwwttb.',
      'giwtttttbbbbwtbp','giwtittbbbbpwtbp','giwttbbbbpppwbpp',
      'ggwbbbbwwwppwbpp','ggwbbpwwwwwpwppp','ggwbppwwwwwrwppp',
      'ggwppppwwwrrwprr','yewppprrrrhhwrrr','yywprrrrhhhrwrrr',
      'yywrrrhhhrhrwrrm','.aywwwwwwwwwrrm.','..aayyaaorrrmm..',
      '...oaoooommmm...'
    ]
  };
  // Each entry holds the nine rows of a seven-pixel glyph, high bit first.
  const font = {
    '0':[62,127,99,99,99,99,99,127,62],
    '1':[12,28,60,12,12,12,12,63,63],
    '2':[62,127,99,3,14,56,96,127,127],
    '3':[126,127,3,3,30,3,3,127,126],
    '4':[6,14,30,54,102,127,127,6,6],
    '5':[127,127,96,126,127,3,3,127,126],
    '6':[30,62,96,126,127,99,99,127,62],
    '7':[127,127,3,6,12,24,24,24,24],
    '8':[62,127,99,99,62,99,99,127,62],
    '9':[62,127,99,99,127,63,3,62,60],
    ':':[0,96,96,0,0,0,96,96,0],
    '×':[0,0,99,54,28,54,99,0,0]
  };
  function sprite(name, color) {
    const rows = pictures[name];
    const c = document.createElement('canvas');
    const size = Math.max(...rows.map(r => r.length), rows.length);
    c.width = c.height = size;
    const ctx = c.getContext('2d');
    rows.forEach((row, y) => [...row].forEach((ch,x) => {
      if (ch === '.') return;
      ctx.fillStyle = ink[ch] || color || ink.w;
      ctx.fillRect(x + Math.floor((size - row.length)/2),y + Math.floor((size-rows.length)/2),1,1);
    }));
    c.setAttribute('aria-hidden','true');
    return c;
  }
  function icon(el,name,color) {
    el.replaceChildren(sprite(name,color));
  }

  function digits(el,number,gold) {
    const text = String(number);
    if (el.getAttribute('aria-label') === text) return;
    el.setAttribute('aria-label',text);
    const c = document.createElement('canvas');
    c.width = [...text].reduce((sum,ch) => sum + (ch === ':' ? 4 : 9), -2);
    c.height = 9;
    const ctx = c.getContext('2d');
    let pos = 0;
    for (const ch of text) {
      font[ch].forEach((row,y) => {
        ctx.fillStyle = gold ? (y===0?'#fff69d':y<5?'#ffdf4c':'#ffbf27') : (y<6?'#fbfaff':'#dbeeff');
        for (let x=0; x<7; x++) {
          if (row & (64>>x)) ctx.fillRect(pos+x,y,1,1);
        }
      });
      pos += ch === ':' ? 4 : 9;
    }
    el.replaceChildren(c);
  }
  return {sprite,icon,digits};
})();

// Board tiles are drawn on a 14 x 14 pixel grid and cached for each look and frame.
const Tiles = (() => {
  const S = 14;
  // [shade, body, light] for each color, with a shape so colors never rely on hue alone.
  const tones = {
    1:['#8c1235','#ff4f6e','#ffb0bf'], 2:['#9a5a00','#ffc02e','#fff0a6'],
    3:['#0b6e47','#2fe39c','#bfffe3'], 4:['#0f4c9e','#40a0ff','#c4e6ff'],
    5:['#55239a','#a970ff','#e6d6ff'], 6:['#8f2a6c','#ff78c6','#ffd4ee']
  };
  const shapes = {
    1:['.####.','######','######','######','######','.####.'],
    2:['..##..','..##..','.####.','.####.','######','######'],
    3:['######','#....#','#.##.#','#.##.#','#....#','######'],
    4:['..##..','.####.','######','######','.####.','..##..'],
    5:['..##..','..##..','######','######','..##..','..##..'],
    6:['##..##','######','######','.####.','..##..','......']
  };
  const marks = {
    star:['..##..','.####.','######','.####.','.#..#.','......'],
    bolt:['....###.','...###..','..###...','.######.','...###..','..###...','.##.....','.#......'],
    times2:['....###','#.#...#','.#..###','#.#.#..','....###'],
    times3:['....###','#.#...#','.#..###','#.#...#','....###'],
    bomb:['..####..','.######.','########','########','########','########','.######.','..####..']
  };
  const OUTLINE = '#081426';
  const cache = new Map();
  const inTile = (x,y) => {
    const cx = Math.min(x, S-1-x), cy = Math.min(y, S-1-y);
    return cx + cy >= 2;
  };
  function stamp(g, rows, ox, oy, color) {
    g.fillStyle = color;
    rows.forEach((row,y) => [...row].forEach((ch,x) => { if (ch === '#') g.fillRect(ox+x,oy+y,1,1); }));
  }
  function base(g, [shade, body, light], fill) {
    for (let y = 0; y < S; y++) {
      for (let x = 0; x < S; x++) {
        if (!inTile(x,y)) continue;
        const edge = !inTile(x-1,y) || !inTile(x+1,y) || !inTile(x,y-1) || !inTile(x,y+1);
        g.fillStyle = edge ? OUTLINE : y <= 2 || x <= 1 ? light : y >= S-3 || x >= S-2 ? shade : fill ? fill(x,y) : body;
        g.fillRect(x,y,1,1);
      }
    }
  }
  // look: 'idle', 'on' (part of the aimed group) or 'hit' (caught by a blast).
  function render(type, look, frame) {
    const c = document.createElement('canvas');
    c.width = c.height = S;
    const g = c.getContext('2d');
    if (type <= 6) {
      const [shade, body, light] = tones[type];
      if (look === 'on') {
        base(g, [body, light, '#ffffff']);
        stamp(g, shapes[type], 4, 4, shade);
      } else {
        base(g, tones[type]);
        stamp(g, shapes[type], 4, 4, look === 'hit' && frame ? '#ffffff' : shade);
        if (look === 'hit') {
          // Caught by a blast: a flashing inner frame.
          g.fillStyle = frame ? '#fff38a' : '#ffffff';
          g.fillRect(2,1,S-4,1); g.fillRect(2,S-2,S-4,1); g.fillRect(1,2,1,S-4); g.fillRect(S-2,2,1,S-4);
        }
      }
    } else if (type === 7) {
      const rainbow = [1,2,3,4,5,6].map(k => tones[k][1]);
      base(g, ['#3d2a70','#ffffff','#ffffff'], (x,y) => rainbow[(Math.floor((x+y)/2)+frame) % 6]);
      stamp(g, marks.star, 4, 4, '#ffffff');
    } else if (type === 8) {
      base(g, ['#0b1736','#1d3366','#35589c']);
      stamp(g, marks.bolt, 3, 3, look === 'on' && frame ? '#ffffff' : '#ffe14d');
    } else if (type === 9) {
      base(g, ['#1a1d2c','#3a3f58','#5d6584']);
      stamp(g, marks.bomb, 3, 3, '#11131f');
      g.fillStyle = '#7f88aa'; g.fillRect(5,5,2,1); g.fillRect(5,6,1,1);
      g.fillStyle = look === 'on' && frame ? '#fff38a' : '#ff8a2a';
      g.fillRect(10,2,2,2);
    } else {
      base(g, look === 'on' && frame ? ['#c27a00','#fff3a0','#ffffff'] : ['#b36b00','#ffcf3a','#fff6b0']);
      stamp(g, type === 10 ? marks.times2 : marks.times3, 4, 5, '#6d3500');
    }
    return c;
  }
  function sprite(type, look = 'idle', frame = 0) {
    const animated = type === 7 || look === 'hit' || (look === 'on' && type >= 8);
    const f = type === 7 ? frame % 6 : animated ? frame % 2 : 0;
    const key = type + look + f;
    if (!cache.has(key)) cache.set(key, render(type, look, f));
    return cache.get(key);
  }
  function draw(g, type, x, y, size, look, frame) {
    g.imageSmoothingEnabled = false;
    g.drawImage(sprite(type, look, frame), Math.round(x), Math.round(y), size, size);
  }
  function icon(type) {
    const c = document.createElement('canvas');
    c.width = c.height = S;
    c.getContext('2d').drawImage(sprite(type), 0, 0);
    c.setAttribute('aria-hidden','true');
    return c;
  }
  const colors = ['', ...[1,2,3,4,5,6].map(k => tones[k][1]), '#ffffff'];
  return {draw, icon, colors, size: S};
})();

// A night sky of pixel stars, generated once with a fixed seed.
function paintSky(el) {
  const c = document.createElement('canvas');
  c.width = 480; c.height = 270;
  const g = c.getContext('2d');
  const sky = g.createLinearGradient(0,0,0,270);
  sky.addColorStop(0,'#04101f'); sky.addColorStop(.6,'#0a2440'); sky.addColorStop(1,'#123a5c');
  g.fillStyle = sky;
  g.fillRect(0,0,480,270);
  let seed = 20261218;
  const rand = () => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648;
  for (let k = 0; k < 220; k++) {
    const x = Math.floor(rand()*480), y = Math.floor(rand()*270), r = rand();
    g.fillStyle = r > .93 ? '#fff4b0' : r > .6 ? '#d8ecff' : '#6f8fb8';
    g.fillRect(x,y,1,1);
    if (r > .97) {
      g.fillStyle = '#fff4b080';
      g.fillRect(x-1,y,1,1); g.fillRect(x+1,y,1,1); g.fillRect(x,y-1,1,1); g.fillRect(x,y+1,1,1);
    }
  }
  el.style.backgroundImage = 'url(' + c.toDataURL() + ')';
}
