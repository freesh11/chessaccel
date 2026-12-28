// Names, rates and de-duplicates mined puzzles.  node tools/build-puzzles.mjs raw1.jsonl raw2.jsonl ...  -> data/puzzles.json
// Ratings are a rule of thumb, not measured from players: longer, quieter and sacrificial solutions count as harder.
import { readFileSync, writeFileSync } from 'node:fs';
import { Chess } from '../vendor/chess.js';
const VAL = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 100 };
const DIRS = { r: [[0, 1], [0, -1], [1, 0], [-1, 0]], b: [[1, 1], [1, -1], [-1, 1], [-1, -1]] }; DIRS.q = [...DIRS.r, ...DIRS.b];
const enemies = (g, color) => g.board().flat().filter(p => p && p.color !== color);

export function lined(g, sq, type, color) { // first two enemy pieces on one line from sq
  for (const [dx, dy] of DIRS[type] || []) {
    const hit = [];
    for (let x = sq.charCodeAt(0) + dx, y = +sq[1] + dy; x >= 97 && x <= 104 && y >= 1 && y <= 8 && hit.length < 2; x += dx, y += dy) {
      const p = g.get(String.fromCharCode(x) + y);
      if (p && p.color === color) break;
      if (p) hit.push(String.fromCharCode(x) + y);
    }
    if (hit.length === 2 && hit.every(h => VAL[g.get(h).type] >= 3) && hit.some(h => VAL[g.get(h).type] > VAL[type] || !g.attackers(h, color === 'w' ? 'b' : 'w').length)) return hit;
  }
}
export function classify({ fen, line, mate }) {
  const g = new Chess(fen), me = g.turn(), them = me === 'w' ? 'b' : 'w', options = g.moves().length, men = g.board().flat().filter(Boolean).length;
  const ms = []; let net = 0, afterReply = 0, spots = [], disc = false, noRecapture = false, line2;
  for (const [i, u] of line.entries()) {
    const m = g.move(u); ms.push(m);
    const v = (m.captured ? VAL[m.captured] : 0) + (m.promotion ? VAL[m.promotion] - 1 : 0); net += i % 2 ? -v : v;
    if (i === 1) afterReply = net;
    if (i === 0) {
      noRecapture = !g.moves({ verbose: true }).some(x => x.to === m.to);
      spots = enemies(g, me).filter(p => VAL[p.type] >= 3 && g.attackers(p.square, me).includes(m.to) && (VAL[p.type] > VAL[m.piece] || !g.attackers(p.square, them).length)).map(p => p.square);
      disc = g.isCheck() && g.attackers(enemies(g, me).find(p => p.type === 'k').square, me).some(s => s !== m.to) && !m.isKingsideCastle();
      line2 = lined(g, m.to, m.promotion || m.piece, me);
    }
  }
  const mine = ms.filter((_, i) => i % 2 === 0), n = mine.length, sac = n > 1 && afterReply <= -2;
  const theme = mate ? 'mate' + Math.min(3, mate)
    : mine.some(m => m.promotion) ? 'promotion' : sac ? 'sacrifice' : disc ? 'discovered'
    : ms[0].captured && VAL[ms[0].captured] >= 3 && noRecapture ? 'free'
    : spots.length > 1 && (n === 1 || spots.includes(mine[1].to)) ? 'fork'
    : line2 && (n === 1 || line2.includes(mine[1].to)) ? 'pin'
    : ms[0].captured ? 'capture' : 'quiet';
  const base = { mate1: 500, mate2: 1000, mate3: 1450, free: 450, capture: 700, fork: 850, pin: 950, discovered: 1000, promotion: 800, sacrifice: 1150, quiet: 1200 }[theme];
  const check = ms[0].san.includes('+') || ms[0].san.includes('#');
  const rating = base + (mate ? (mate > 3 ? 250 : 0) + (sac ? 150 : 0) + (n > 1 && !check ? 200 : 0) : (n - 1) * 150)
    + Math.max(-120, Math.min(140, (options - 30) * 5)) + (men - 16) * 7;
  return { theme, rating: Math.round(Math.max(250, Math.min(2000, rating))), options, ok: options > 1 && (mate || Math.abs(net) > 0 || n > 1 || theme !== 'quiet') };
}
if (process.argv[1].endsWith('build-puzzles.mjs')) {
  const byPos = new Map(), count = {}, CAP = { mate1: 500, free: 600, capture: 700 };
  for (const f of process.argv.slice(2)) for (const l of readFileSync(f, 'utf8').split('\n').filter(Boolean)) { const p = JSON.parse(l); byPos.set(p.fen.split(' ').slice(0, 2).join(' '), p); }
  const out = [];
  for (const p of byPos.values()) {
    const c = classify(p);
    if (!c.ok || count[c.theme] >= CAP[c.theme]) continue;
    count[c.theme] = (count[c.theme] || 0) + 1;
    out.push([p.fen, p.last, p.line.join(' '), c.rating, c.theme]);
  }
  out.sort((a, b) => a[3] - b[3]);
  writeFileSync('data/puzzles.json', '[\n' + out.map(r => JSON.stringify(r)).join(',\n') + '\n]\n');
  const hist = {}; for (const r of out) hist[Math.floor(r[3] / 200) * 200] = (hist[Math.floor(r[3] / 200) * 200] || 0) + 1;
  console.log(out.length, count, hist);
}
