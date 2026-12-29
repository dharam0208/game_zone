const $ = id => document.getElementById(id);
let timer, frame, keyHandler, level = 1;
const pending = {};
function player() { try { return localStorage.getItem('name') || 'Player'; } catch (e) { return 'Player'; } }
function send(board, score) {
  clearTimeout(pending[board]);
  pending[board] = setTimeout(() => fetch('/api/scores', { method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name: player(), board, score }) }).catch(() => {}), 1000);
}
const LEVELS = ['Easy', 'Medium', 'Hard'];

function say(text) { $('info').textContent = text; }
function save(key, value) { try { localStorage.setItem(key, value); } catch (e) {} }
function best(key) { try { return +localStorage.getItem(key) || 0; } catch (e) { return 0; } }
function record(key, score) { const old = best(key), b = Math.max(old, score);
  if (b > old) { save(key, b); send(key, b); }
  return b; }
function button(text, action, parent) {
  const b = document.createElement('button');
  b.textContent = text; b.onclick = action; parent.append(b); return b;
}
function grid(n, size, click) {
  const g = document.createElement('div');
  g.className = 'grid'; g.style.gridTemplateColumns = `repeat(${n}, 1fr)`;
  const cells = Array.from({ length: size }, (_, i) => {
    const b = button('', () => click(i), g); b.className = 'cell'; return b;
  });
  $('stage').append(g);
  return cells;
}
function canvas() {
  const c = document.createElement('canvas');
  c.width = c.height = 400; $('stage').append(c);
  return c;
}
function swipe(node, move) {
  let x, y;
  node.style.touchAction = 'none';
  node.onpointerdown = e => { x = e.clientX; y = e.clientY; };
  node.onpointerup = e => {
    const dx = e.clientX - x, dy = e.clientY - y;
    if (Math.max(Math.abs(dx), Math.abs(dy)) < 25) return;
    move(Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 1 : 3) : (dy > 0 ? 2 : 0));
  };
}
// directions: 0 up, 1 right, 2 down, 3 left
function controls(move, node) {
  keyHandler = e => {
    const d = ['ArrowUp', 'ArrowRight', 'ArrowDown', 'ArrowLeft'].indexOf(e.key);
    if (d >= 0) { e.preventDefault(); move(d); }
  };
  swipe(node, move);
  ['↑', '→', '↓', '←'].forEach((t, d) => button(t, () => move(d), $('pad')));
}

function merge() {
  const n = level ? 4 : 5, v = Array(n * n).fill(0);
  let score = 0;
  const add = () => {
    const free = v.flatMap((n, i) => n ? [] : [i]);
    v[free[Math.random() * free.length | 0]] = Math.random() < (level === 2 ? .6 : .9) ? 2 : 4;
  };
  const cells = grid(n, n * n, () => {});
  const draw = () => {
    cells.forEach((c, i) => {
      c.classList.toggle('pop', !!v[i] && c.textContent !== String(v[i]));
      c.textContent = v[i] || '';
      c.style.background = v[i] ? `hsl(${330 + Math.log2(v[i]) * 28} 70% 45%)` : '';
    });
    say(`Score ${score}, best ${record(`merge-${level}`, score)}`);
  };
  const row = [...Array(n).keys()];
  const lines = d => row.map(a => row.map(b =>
    [b * n + a, a * n + n - 1 - b, (n - 1 - b) * n + a, a * n + b][d]));
  controls(d => {
    let moved = false;
    lines(d).forEach(line => {
      const nums = line.map(i => v[i]).filter(Boolean), out = [];
      for (let i = 0; i < nums.length; i++) {
        if (nums[i] === nums[i + 1]) { out.push(nums[i] * 2); score += nums[i] * 2; i++; }
        else out.push(nums[i]);
      }
      line.forEach((i, k) => { if (v[i] !== (out[k] || 0)) moved = true; v[i] = out[k] || 0; });
    });
    if (moved) { add(); draw(); }
    const stuck = v.every((t, i) => t && (i % n === n - 1 || t !== v[i + 1]) && t !== v[i + n]);
    if (stuck) say(`No moves left. Score ${score}`);
  }, $('stage'));
  add(); add(); draw();
}

function snake() {
  const c = canvas(), g = c.getContext('2d');
  const body = [[10, 10]], moves = [[0, -1], [1, 0], [0, 1], [-1, 0]];
  let dir = 1, nextDir = 1, food = [15, 10], score = 0;
  controls(d => { if ((d + 2) % 4 !== dir) nextDir = d; }, c);
  let prev = body.map(p => [...p]), stamp = performance.now();
  const speed = [300, 220, 140][level];
  const dot = (x, y, r, color, glow) => {
    g.fillStyle = color; g.shadowColor = color; g.shadowBlur = glow;
    g.beginPath(); g.arc(x * 20 + 10, y * 20 + 10, r, 0, 7); g.fill();
  };
  const paint = now => {
    const t = Math.min(1, (now - stamp) / speed);
    g.clearRect(0, 0, 400, 400); g.shadowBlur = 0; g.fillStyle = '#ffffff08';
    for (let i = 0; i < 400; i++) if ((i % 20 + (i / 20 | 0)) % 2) g.fillRect(i % 20 * 20, (i / 20 | 0) * 20, 20, 20);
    dot(food[0], food[1], 7 + Math.sin(now / 150) * 2, '#ff4f81', 18);
    for (let i = body.length - 1; i >= 0; i--) {
      const p = body[i], q = prev[i] || p;
      dot(q[0] + (p[0] - q[0]) * t, q[1] + (p[1] - q[1]) * t, i ? 9 : 11, `hsl(${150 + i * 4} 75% ${i ? 52 : 70}%)`, i ? 4 : 16);
    }
    frame = requestAnimationFrame(paint);
  };
  const draw = () => say(`Score ${score}, best ${record(`snake-${level}`, score)}`);
  timer = setInterval(() => {
    dir = nextDir;
    const head = [body[0][0] + moves[dir][0], body[0][1] + moves[dir][1]];
    const hit = p => p[0] === head[0] && p[1] === head[1];
    if (head.some(n => n < 0 || n > 19) || body.some(hit)) {
      clearInterval(timer); say(`Game over. Score ${score}`); return;
    }
    prev = body.map(p => [...p]); stamp = performance.now();
    body.unshift(head);
    if (hit(food)) {
      score++;
      do { food = [Math.random() * 20 | 0, Math.random() * 20 | 0]; }
      while (body.some(p => p[0] === food[0] && p[1] === food[1]));
    } else body.pop();
    draw();
  }, speed);
  draw();
  frame = requestAnimationFrame(paint);
}

function ticTacToe() {
  const b = Array(9).fill('');
  const wins = [[0,1,2],[3,4,5],[6,7,8],[0,3,6],[1,4,7],[2,5,8],[0,4,8],[2,4,6]];
  const won = p => wins.some(w => w.every(i => b[i] === p));
  let over = false;
  const put = (i, p) => {
    b[i] = p; cells[i].textContent = p; cells[i].classList.add('pop', p === 'X' ? 'x' : 'o');
    const line = wins.find(w => w.every(k => b[k] === p));
    if (line) line.forEach(k => cells[k].classList.add('win'));
    if (won(p)) { over = true; if (p === 'X') record(`ttt-${level}`, best(`ttt-${level}`) + 1); say(p === 'X' ? 'You win!' : 'Computer wins.'); }
    else if (b.every(Boolean)) { over = true; say('Draw.'); }
  };
  const cells = grid(3, 9, i => {
    if (over || b[i]) return;
    put(i, 'X');
    if (over) return;
    const free = b.flatMap((v, k) => v ? [] : [k]);
    const finds = p => free.find(k => { b[k] = p; const w = won(p); b[k] = ''; return w; });
    const random = free[Math.random() * free.length | 0];
    const rate = p => {
      if (won(p === 'O' ? 'X' : 'O')) return p === 'O' ? -1 : 1;
      const open = b.flatMap((v, k) => v ? [] : [k]);
      if (!open.length) return 0;
      const all = open.map(k => { b[k] = p; const r = rate(p === 'O' ? 'X' : 'O'); b[k] = ''; return r; });
      return p === 'O' ? Math.max(...all) : Math.min(...all);
    };
    const perfect = () => free.map(k => { b[k] = 'O'; const r = rate('X'); b[k] = ''; return [r, k]; })
      .sort((x, y) => y[0] - x[0])[0][1];
    put(level === 0 ? random : level === 1 ? finds('O') ?? finds('X') ?? random : perfect(), 'O');
  });
  cells[0].parentNode.classList.add('ttt');
  say('You are X. Tap a square.');
}

function memory() {
  const icons = ['🍎', '🚀', '🐶', '⚽', '🎸', '🌙', '🍕', '🐳', '🌵', '🎲'].slice(0, [6, 8, 10][level]);
  const deck = [...icons, ...icons].map(v => [Math.random(), v]).sort((a, b) => a[0] - b[0]).map(a => a[1]);
  let open = [], found = 0, tries = 0;
  const cells = grid(level ? 4 : 3, icons.length * 2, i => {
    if (open.length === 2 || cells[i].textContent) return;
    cells[i].textContent = deck[i]; cells[i].classList.add('flip'); open.push(i);
    if (open.length < 2) return;
    tries++;
    const [a, c] = open;
    if (deck[a] === deck[c]) { [a, c].forEach(k => cells[k].classList.add('matched')); open = []; found++; }
    else timer = setTimeout(() => { [a, c].forEach(k => { cells[k].textContent = ''; cells[k].classList.remove('flip'); }); open = []; }, 700);
    if (found === icons.length) { const k = `memory-${level}`; save(k, Math.min(best(k) || 999, tries)); send(k, tries); }
    say(found === icons.length ? `You matched all pairs in ${tries} tries!` : `Tries ${tries}`);
  });
  cells[0].parentNode.classList.add('memory');
  say(`Find all ${icons.length} pairs.`);
}

const GAMES = {
  merge: ['Merge 2048', '🔢', merge, 'Swipe or use arrows to join equal tiles.', 'Easy uses a 5×5 board. Hard drops more 4s.', 'High score'],
  snake: ['Snake', '🐍', snake, 'Eat food and avoid the walls and yourself.', 'Higher levels move faster.', 'High score'],
  ttt: ['Tic tac toe', '❌', ticTacToe, 'Get three in a row before the computer.', 'Easy is random. Hard never loses.', 'Wins'],
  memory: ['Memory cards', '🃏', memory, 'Flip two cards at a time to find pairs.', 'Easy 6, Medium 8, Hard 10 pairs.', 'Fewest tries'],
  chess: ['Chess', '♞', chess, 'Checkmate the black king. You play white.', 'The computer looks further ahead on higher levels.', 'Wins']
};
let current = 'merge';

function stop() { cancelAnimationFrame(frame); clearInterval(timer); clearTimeout(timer); keyHandler = null; }
function play() {
  stop();
  $('stage').replaceChildren(); $('pad').replaceChildren();
  $('stage').onpointerdown = $('stage').onpointerup = null;
  $('stage').style.touchAction = '';
  $('stage').classList.remove('enter'); void $('stage').offsetWidth; $('stage').classList.add('enter');
  $('title').textContent = GAMES[current][0];
  [...$('menu').children].forEach(b => b.className = b.dataset.id === current ? 'on' : '');
  [...$('levels').children].forEach((b, i) => b.className = i === level ? 'on' : '');
  GAMES[current][2]();
}
function card(html, href) {
  const a = document.createElement(href ? 'a' : 'div');
  a.className = 'card'; a.innerHTML = html; if (href) a.href = href;
  return a;
}
function route() {
  const [page, game] = location.hash.slice(1).split('-');
  const view = ['play', 'guide', 'scores', 'about'].includes(page) ? page : 'home';
  stop();
  document.querySelectorAll('section').forEach(s => s.hidden = s.id !== view);
  document.querySelectorAll('header a').forEach(a => a.classList.toggle('on', a.hash === '#' + view));
  if (view === 'play') { if (GAMES[game]) current = game; play(); }
  if (view === 'scores') $('table').replaceChildren(...Object.entries(GAMES).map(([id, g]) =>
    card(`<h3>${g[1]} ${g[0]}</h3><p>${g[5]}</p>` + LEVELS.map((l, i) => `<p>${l}: <b>${best(`${id}-${i}`) || '–'}</b></p>`).join(''))));
  if (view === 'scores') leaders();
  scrollTo(0, 0);
}
Object.entries(GAMES).forEach(([id, g]) => {
  $('cards').append(card(`<span class="icon">${g[1]}</span><h3>${g[0]}</h3><p>${g[3]}</p>`, `#play-${id}`));
  $('rules').append(card(`<h3>${g[1]} ${g[0]}</h3><p>${g[3]}</p><p>${g[4]}</p>`));
  button(`${g[1]} ${g[0]}`, () => location.hash = `play-${id}`, $('menu')).dataset.id = id;
});
LEVELS.forEach((l, i) => button(l, () => { level = i; play(); }, $('levels')));
$('restart').onclick = play;
$('random').onclick = () => { const k = Object.keys(GAMES); location.hash = 'play-' + k[Math.random() * k.length | 0]; };
addEventListener('keydown', e => keyHandler && keyHandler(e));
addEventListener('hashchange', route);
route();

function leaders() {
  $('name').value = player();
  fetch('/api/scores').then(r => { if (!r.ok) throw 0; return r.json(); }).then(data => {
    $('leaders').replaceChildren(...Object.entries(GAMES).map(([id, g]) => card(`<h3>${g[1]} ${g[0]}</h3>` + LEVELS.map((l, i) => {
      const top = Object.entries(data).filter(([k]) => k.startsWith(`${id}-${i}|`))
        .sort((a, b) => id === 'memory' ? a[1] - b[1] : b[1] - a[1]).slice(0, 3);
      return `<p><b>${l}</b><br>${top.map(([k, v]) => `${k.split('|')[1].replace(/[^A-Za-z0-9 ]/g, '')}: ${Number(v)}`).join('<br>') || '–'}</p>`;
    }).join(''))));
  }).catch(() => { $('leaders').textContent = 'The leaderboard works once the app runs on your server.'; });
}
$('name').onchange = e => save('name', e.target.value.replace(/[^A-Za-z0-9 ]/g, '').slice(0, 16) || 'Player');
