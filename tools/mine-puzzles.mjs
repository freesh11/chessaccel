// Plays games and keeps positions where a slip leaves one move that clearly wins.
// Usage: node tools/mine-puzzles.mjs <out.jsonl> <minutes>   (run several at once, then tools/build-puzzles.mjs)
import { appendFileSync } from 'node:fs';
import { Chess } from '../vendor/chess.js';
import { winPct } from '../src/engine.js';
import { nodeEngine } from './node-engine.mjs';
const [, , out, minutes] = process.argv, eng = await nodeEngine(), stop = Date.now() + minutes * 6e4;
const look = (fen, depth, multipv = 1) => eng.analyse(fen, { depth, ms: 3000, multipv }).then(r => r.lines);
const val = l => l.mate == null ? l.cp : l.mate > 0 ? 10000 - l.mate : -10000 - l.mate;

// One clear answer: the top move wins, and the runner-up is much worse (or, for a mate, no equally fast mate exists).
function unique([a, b]) {
  if (!a || (a.mate == null ? a.cp < 150 : a.mate < 1 || a.mate > 4)) return false;
  if (!b) return true;
  if (a.mate) return !(b.mate > 0 && b.mate <= a.mate);
  return b.mate == null ? winPct(a) - winPct(b) >= 17 : b.mate < 0;
}
async function build(fen) {
  const g = new Chess(fen), line = []; let first;
  for (let k = 0; k < 4; k++) {
    const l = await look(g.fen(), 16, 2);
    if (!unique(l) || (first?.mate && l[0].mate !== first.mate - k)) break;
    first ??= l[0];
    line.push(g.move(l[0].pv[0]).lan);
    if (g.isGameOver()) break;
    const r = await look(g.fen(), 14);
    line.push(g.move(r[0].pv[0]).lan);
    if (g.isGameOver()) break;
  }
  if (line.length % 2 === 0) line.pop();
  if (!line.length || (first.mate && line.length !== first.mate * 2 - 1)) return;
  return { line, cp: first.cp, mate: first.mate };
}
let games = 0, kept = 0;
while (Date.now() < stop) {
  // A fairly level game; at each turn we also try a couple of slips the player could have made, then carry on without them.
  const g = new Chess(), noise = 30 + Math.random() * 90;
  while (!g.isGameOver() && g.history().length < 120 && Date.now() < stop) {
    const lines = await look(g.fen(), 6, 30), top = val(lines[0]);
    if (Math.abs(top) > 700) break;
    const slips = lines.filter(l => top - val(l) > 130 && val(l) > -1500).sort(() => Math.random() - .5).slice(0, 4);
    if (g.history().length > 5) for (const s of slips) {
      const m = g.move(s.pv[0]), fen = g.fen(), l = g.isGameOver() ? [] : await look(fen, 9, 2);
      const recapture = m.captured && l[0]?.pv[0].slice(2, 4) === m.to;
      const plain = l[0] && g.get(l[0].pv[0].slice(2, 4)) && Math.random() < .75; // simple captures are common, so keep only some
      const p = !recapture && !plain && l[0]?.mate !== 1 && unique(l) && await build(fen);
      if (p) { kept++; appendFileSync(out, JSON.stringify({ fen, last: m.lan, ...p }) + '\n'); }
      g.undo();
    }
    g.move(lines.map(l => [val(l) - noise * -Math.log(1 - Math.random()), l.pv[0]]).sort((a, b) => b[0] - a[0])[0][1]);
  }
  if (++games % 20 === 0) console.log(games, 'games', kept, 'kept');
}
process.exit();
