// Checks every lesson: positions legal, answers legal, and Stockfish agrees they are the best moves.
import assert from 'assert';
import { readFileSync } from 'node:fs';
import { Chess } from './vendor/chess.js';
import { UNITS } from './src/lessons.js';
import { score, winPct, pickMove } from './src/engine.js';
import * as P from './src/plan.js';
import { explain } from './src/coach.js';
import { nodeEngine } from './tools/node-engine.mjs';
const eng = await nodeEngine();
let bad = 0, n = 0; const say = (...a) => { bad++; console.log('✗', ...a); };
const ids = new Set();
for (const u of UNITS) for (const L of u.lessons) {
  assert(!ids.has(L.id)); ids.add(L.id);
  if (process.argv[2] && !L.id.match(process.argv[2])) continue;
  for (const [i, s] of L.steps.entries()) {
    n++; const at = `${L.id}[${i}]`;
    const g = new Chess(s.fen, { skipValidation: s.t !== 'line' && s.t !== 'play' });
    if (s.t === 'play') { const a = (await eng.analyse(s.fen, { depth: 18, ms: 1e5 })).lines[0]; console.log(at, s.goal, JSON.stringify([a.cp, a.mate])); }
    if (s.t !== 'line') continue;
    for (const [k, m] of s.line.entries()) {
      const alts = m.split('|');
      const legal = alts.filter(a => { try { const x = g.move(a).san; g.undo(); if (x !== a && a === alts[0]) say(at, 'write', a, 'as', x); return true; } catch { return false; } });
      if (!legal.length || (k === 0 && legal.length < alts.length)) { say(at, k, 'illegal', m, g.fen()); break; }
      if (k % 2 === 0 && !s.free) {
        const { lines } = await eng.analyse(g.fen(), { depth: 16, ms: 1e5, multipv: 5 });
        const sans = lines.map(l => { const r = g.move(l.pv[0]).san; g.undo(); return { san: r, l }; });
        const top = sans[0].l;
        for (const a of k ? legal.slice(0, 1) : legal) {
          g.move(a); const over = g.isGameOver(), r = over ? null : (await eng.analyse(g.fen(), { depth: 15, ms: 1e5 })).lines[0]; g.undo();
          if (r && winPct(top) - (100 - winPct(r)) > (s.book ? 6 : 3)) say(at, k, a, 'loses ground', top, r);
        }
        // A puzzle needs one clear answer; a slower mate does not count as a second one.
        if (!s.book) for (const { san, l } of sans) if (!alts.includes(san) && (top.mate != null ? l.mate === top.mate : score(top) - score(l) < 30)) say(at, k, 'other good move', san, score(top), score(l));
      }
      g.move(legal[0]);
    }
    if (s.say) assert.equal(s.say.length, Math.ceil(s.line.length / 2) - 1, at + ' say count');
  }
}
// Coach: hanging the queen must be called a blunder and name the reply.
{
  const before = 'rnbqkbnr/pppp1ppp/8/4p3/4P3/8/PPPP1PPP/RNBQKBNR w KQkq - 0 2';
  const g = new Chess(before), b = await eng.analyse(before); g.move('Ba6');
  const r = explain(before, 'f1a6', b, await eng.analyse(g.fen()));
  console.log(r); assert(r.better); assert.equal(r.tag, 'blunder'); 
  const r2 = explain(before, 'g1f3', b, await eng.analyse('rnbqkbnr/pppp1ppp/8/4p3/4P3/5N2/PPPP1PPP/RNBQKB1R b KQkq - 1 2'));
  console.log(r2); assert(['best', 'good'].includes(r2.tag));
  for (const lv of [1, 6, 11, 12]) { const m = await pickMove(eng, before, lv); g.load(before); assert(g.move(m)); }
}
// Plan: ratings, repetition and streaks.
{
  assert(P.newRating(400, 400, 1, 40) === 420 && P.newRating(100, 900, 0, 40) === 100);
  let deck = P.schedule([], { id: 'a' }, false, 10);
  assert.deepEqual(deck, [{ id: 'a', box: 0, due: 11 }]); assert.equal(P.due(deck, 10).length, 0);
  for (let i = 1; i < P.GAPS.length; i++) { deck = P.schedule(deck, deck[0], true, 11); assert.equal(deck[0].due, 11 + P.GAPS[i]); }
  assert.deepEqual(P.schedule(deck, deck[0], true, 50), []); // learned
  assert.equal(P.streak({ 5: { all: true }, 6: { all: true } }, 7), 2); assert.equal(P.streak({ 5: { all: true } }, 7), 0);
  const t = P.tasks({ log: { l: 2, p: 20, g: 1 }, lessonsLeft: 0, dueCount: 0 }); assert(P.allDone(t) && t.length === 3);
}
// Puzzles: every move legal, "checkmate in N" really ends in mate, and Stockfish agrees with a random sample.
{
  const all = JSON.parse(readFileSync('data/puzzles.json', 'utf8')); let off = 0; const every = Math.floor(all.length / 40);
  assert.equal(new Set(all.map(p => p[0])).size, all.length);
  for (const [i, [fen, last, line, r, theme]] of all.entries()) {
    const g = new Chess(fen), ms = line.split(' '); assert(ms.length % 2 && r >= 250 && r <= 2000 && g.get(last.slice(2, 4)));
    for (const m of ms) g.move(m);
    assert.equal(g.isCheckmate(), theme.startsWith('mate'), fen);
    if (i % every === 0 && (!process.argv[2] || process.argv[2] === 'puzzles')) {
      const { lines: [a, b] } = await eng.analyse(fen, { depth: 18, ms: 1e5, multipv: 2 });
      if (a.pv[0] !== ms[0] || (b && a.mate == null && winPct(a) - winPct(b) < 8)) { off++; console.log('? puzzle', fen, ms[0], score(a), a.pv[0], b && score(b)); }
    }
  }
  console.log(`${all.length} puzzles, ${off} doubtful in the deeper sample`); if (off > 2) bad++;
}
console.log(`${ids.size} lessons, ${n} steps, ${bad} problems`);
process.exit(bad ? 1 : 0);
