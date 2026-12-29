// White = uppercase (you), black = lowercase (computer). Square 0 is a8.
const Chess = (() => {
  const N = [[1,2],[2,1],[-1,2],[-2,1],[1,-2],[2,-1],[-1,-2],[-2,-1]];
  const D = [[1,1],[1,-1],[-1,1],[-1,-1]], R = [[1,0],[-1,0],[0,1],[0,-1]], A = [...D, ...R];
  const isWhite = p => p !== '' && p === p.toUpperCase();
  const at = (s, dx, dy) => {
    const x = s % 8 + dx, y = (s >> 3) + dy;
    return x < 0 || x > 7 || y < 0 || y > 7 ? -1 : y * 8 + x;
  };
  const start = () => ({
    b: [...'rnbqkbnr', ...'pppppppp', ...Array(32).fill(''), ...'PPPPPPPP', ...'RNBQKBNR'],
    white: true, castle: 'KQkq', ep: -1
  });
  function attacked(b, s, byWhite) {
    const is = (t, types) => t >= 0 && b[t] && isWhite(b[t]) === byWhite && types.includes(b[t].toLowerCase());
    const dy = byWhite ? 1 : -1;
    if (is(at(s, -1, dy), 'p') || is(at(s, 1, dy), 'p')) return true;
    if (N.some(d => is(at(s, ...d), 'n')) || A.some(d => is(at(s, ...d), 'k'))) return true;
    return [[D, 'bq'], [R, 'rq']].some(([dirs, types]) => dirs.some(d => {
      let t = at(s, ...d);
      while (t >= 0 && !b[t]) t = at(t, ...d);
      return is(t, types);
    }));
  }
  const inCheck = (b, white) => attacked(b, b.indexOf(white ? 'K' : 'k'), !white);
  function apply(g, [f, t, flag]) {
    const b = [...g.b], p = b[f];
    b[t] = p; b[f] = '';
    if (flag === 'ep') b[t + (g.white ? 8 : -8)] = '';
    if (flag === 'castle') {
      const short = t > f, from = short ? f + 3 : f - 4, to = short ? f + 1 : f - 1;
      b[to] = b[from]; b[from] = '';
    }
    if (p.toLowerCase() === 'p' && (t < 8 || t > 55)) b[t] = g.white ? 'Q' : 'q';
    let castle = g.castle;
    for (const [sq, lost] of [[60, 'KQ'], [4, 'kq'], [63, 'K'], [56, 'Q'], [7, 'k'], [0, 'q']])
      if (f === sq || t === sq) castle = [...castle].filter(c => !lost.includes(c)).join('');
    return { b, white: !g.white, castle, ep: flag === 'double' ? (f + t) / 2 : -1 };
  }
  function moves(g) {
    const out = [], b = g.b, w = g.white;
    const free = t => t >= 0 && (!b[t] || isWhite(b[t]) !== w);
    b.forEach((p, f) => {
      if (!p || isWhite(p) !== w) return;
      const type = p.toLowerCase();
      if (type === 'p') {
        const dy = w ? -1 : 1, one = at(f, 0, dy);
        if (one >= 0 && !b[one]) {
          out.push([f, one]);
          if ((f >> 3) === (w ? 6 : 1) && !b[at(f, 0, 2 * dy)]) out.push([f, at(f, 0, 2 * dy), 'double']);
        }
        for (const dx of [-1, 1]) {
          const t = at(f, dx, dy);
          if (t < 0) continue;
          if (b[t] && isWhite(b[t]) !== w) out.push([f, t]);
          else if (t === g.ep) out.push([f, t, 'ep']);
        }
      } else if (type === 'n' || type === 'k') {
        for (const d of type === 'n' ? N : A) { const t = at(f, ...d); if (free(t)) out.push([f, t]); }
      } else {
        for (const d of type === 'b' ? D : type === 'r' ? R : A)
          for (let t = at(f, ...d); free(t); t = at(t, ...d)) { out.push([f, t]); if (b[t]) break; }
      }
      if (type === 'k' && !inCheck(b, w)) {
        const [k, q] = w ? ['K', 'Q'] : ['k', 'q'];
        if (g.castle.includes(k) && !b[f + 1] && !b[f + 2] && !attacked(b, f + 1, !w)) out.push([f, f + 2, 'castle']);
        if (g.castle.includes(q) && !b[f - 1] && !b[f - 2] && !b[f - 3] && !attacked(b, f - 1, !w)) out.push([f, f - 2, 'castle']);
      }
    });
    return out.filter(m => !inCheck(apply(g, m).b, w));
  }
  const value = { p: 1, n: 3, b: 3.1, r: 5, q: 9, k: 0 };
  const material = b => b.reduce((s, p) => p ? s + (isWhite(p) ? -1 : 1) * value[p.toLowerCase()] : s, 0);
  // Computer (black). Level 0: random. 1: one reply ahead. 2: two plies deeper with pruning.
  function search(g, depth, alpha, beta) {
    if (!depth) return material(g.b);
    const list = moves(g);
    if (!list.length) return inCheck(g.b, g.white) ? (g.white ? 1000 + depth : -1000 - depth) : 0;
    list.sort((x, y) => (g.b[y[1]] ? 1 : 0) - (g.b[x[1]] ? 1 : 0));
    let top = g.white ? Infinity : -Infinity;
    for (const m of list) {
      const s = search(apply(g, m), depth - 1, alpha, beta);
      if (g.white) { top = Math.min(top, s); beta = Math.min(beta, s); }
      else { top = Math.max(top, s); alpha = Math.max(alpha, s); }
      if (alpha >= beta) break;
    }
    return top;
  }
  function best(g, level) {
    const list = moves(g);
    if (level === 0) return list[Math.random() * list.length | 0];
    let pick, top = -Infinity;
    for (const m of list) {
      const s = search(apply(g, m), level, top - .2, Infinity) + Math.random() * .1;
      if (s > top) { top = s; pick = m; }
    }
    return pick;
  }
  return { start, moves, apply, best, inCheck, isWhite };
})();

function chess() {
  let game = Chess.start(), picked = -1, last = [];
  const glyph = { k: '♚', q: '♛', r: '♜', b: '♝', n: '♞', p: '♟' };
  const cells = grid(8, 64, tap);
  cells[0].parentNode.classList.add('board');
  const list = document.createElement('ol');
  list.className = 'moves';
  $('stage').append(list);
  const names = { k: 'King', q: 'Queen', r: 'Rook', b: 'Bishop', n: 'Knight', p: 'Pawn' };
  const square = s => 'abcdefgh'[s % 8] + (8 - (s >> 3));
  let spoken = '';
  function describe([f, t, flag]) {
    const piece = game.b[f].toLowerCase(), taken = flag === 'ep' ? 'p' : game.b[t].toLowerCase();
    if (flag === 'castle') return t > f ? 'King castles kingside' : 'King castles queenside';
    let text = `${names[piece]} ${square(f)} to ${square(t)}`;
    if (taken) text += `, takes ${names[taken]}`;
    if (piece === 'p' && (t < 8 || t > 55)) text += ', becomes Queen';
    return text;
  }
  function draw(note) {
    const targets = Chess.moves(game).filter(m => m[0] === picked).map(m => m[1]);
    cells.forEach((c, i) => {
      const p = game.b[i];
      c.className = 'cell ' + ((i % 8 + (i >> 3)) % 2 ? 'dark' : 'light') +
        (i === picked ? ' picked' : '') + (targets.includes(i) ? ' target' : '') + (last.includes(i) ? ' last' : '');
      c.innerHTML = p ? `<span class="${Chess.isWhite(p) ? 'w' : 'bl'}">${glyph[p.toLowerCase()]}\uFE0E</span>` : '';
    });
    if (last.length && note !== undefined && game.b[last[1]] && picked < 0) {
      const el = cells[last[1]].firstElementChild, size = cells[0].offsetWidth;
      if (el && el.animate) el.animate([{ transform: `translate(${(last[0] % 8 - last[1] % 8) * size}px, ${((last[0] >> 3) - (last[1] >> 3)) * size}px)` }, { transform: 'none' }], { duration: 300, easing: 'ease-out' });
    }
    say(spoken ? `${spoken}. ${note}` : note);
  }
  function move(m) {
    const white = game.white;
    let text = describe(m);
    game = Chess.apply(game, m);
    if (Chess.inCheck(game.b, game.white)) text += Chess.moves(game).length ? ', check' : ', checkmate';
    spoken = `${white ? 'White' : 'Black'}: ${text}`;
    if (white) list.append(document.createElement('li'));
    const entry = document.createElement('span');
    entry.textContent = spoken;
    list.lastChild.append(entry);
    list.scrollTop = list.scrollHeight;
    last = [m[0], m[1]]; picked = -1;
    const check = Chess.inCheck(game.b, game.white);
    if (check && !game.white && !Chess.moves(game).length) record(`chess-${level}`, best(`chess-${level}`) + 1);
    if (!Chess.moves(game).length)
      return draw(check ? (game.white ? 'Checkmate. Computer wins.' : 'Checkmate. You win!') : 'Stalemate.');
    draw(game.white ? (check ? 'Check! Your move.' : 'Your move.') : 'Computer is thinking…');
    if (!game.white) timer = setTimeout(() => move(Chess.best(game, level)), 450);
  }
  function tap(i) {
    if (!game.white) return;
    const m = Chess.moves(game).find(m => m[0] === picked && m[1] === i);
    if (m) return move(m);
    picked = game.b[i] && Chess.isWhite(game.b[i]) ? i : -1;
    draw('Your move.');
  }
  draw('You play white. Tap a piece, then a square.');
}
