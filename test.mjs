// Checks every lesson: positions legal, answers legal, and Stockfish agrees they are the best moves.
import assert from 'assert';
import { readFileSync } from 'node:fs';
import { Chess } from './vendor/chess.js';
import { UNITS } from './src/lessons.js';
import { score, winPct, pickMove } from './src/engine.js';
import * as P from './src/plan.js';
import { Account } from './src/account.js';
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
// Account: two devices, a clash, going offline and an expired login, against a small stand-in for Supabase.
{
  const db = { row: null, down: false, access: 'a1', refresh: 'r1' };
  const reply = (status, body) => ({ ok: status < 300, status, json: async () => structuredClone(body) });
  const fetch = async (url, { method = 'GET', headers, body } = {}) => {
    if (db.down) throw new TypeError('offline');
    const u = new URL(url), b = body && JSON.parse(body); assert.equal(headers.apikey, 'pub');
    if (u.pathname === '/auth/v1/token') {
      const ok = u.searchParams.get('grant_type') === 'password' ? b.password === 'right' : b.refresh_token === db.refresh;
      return ok ? reply(200, { access_token: db.access, refresh_token: db.refresh, expires_in: 3600, user: { id: 'me', email: 'e@x.y' } }) : reply(400, {});
    }
    if (headers.authorization !== 'Bearer ' + db.access) return reply(401, {});
    if (method === 'GET') return reply(200, db.row ? [db.row] : []);
    if (method === 'POST') { if (db.row) return reply(409, {}); db.row = b; return reply(201, [b]); }
    if (u.searchParams.get('rev') !== 'eq.' + db.row.rev) return reply(200, []);
    db.row = b; return reply(200, [b]);
  };
  const device = data => {
    const kv = new Map(), d = { data }, storage = { getItem: k => kv.get(k) ?? null, setItem: (k, v) => kv.set(k, v), removeItem: k => kv.delete(k) };
    d.acc = new Account({ url: 'https://x.test', key: 'pub' }, { storage, fetch, local: { get: () => d.data, put: v => { d.data = v; } } });
    d.edit = v => { Object.assign(d.data, v); d.acc.changed(); clearTimeout(d.acc.timer); };
    return d;
  };
  const quiet = console.error; console.error = () => {};
  const pc = device({ done: ['rook'], start: 5, hist: { 5: { l: 1 } } }), phone = device({});
  await assert.rejects(pc.acc.signIn('e@x.y', 'wrong'), { refused: true }); assert.equal(pc.acc.session, null);
  assert.equal(await pc.acc.signIn('e@x.y', 'right'), false); assert.deepEqual(db.row.data.done, ['rook']); assert.equal(pc.acc.status, 'saved'); // existing progress goes up
  assert.equal(await phone.acc.signIn('e@x.y', 'right'), true); assert.deepEqual(phone.data.done, ['rook']);                                    // and comes down
  phone.edit({ done: ['rook', 'pawn'] }); await phone.acc.sync();
  pc.edit({ done: ['rook', 'king'] });                                                                                                        // both changed: keep both
  assert.equal(await pc.acc.sync(), true); assert.equal(await pc.acc.sync(), false); assert.deepEqual(new Set(db.row.data.done), new Set(['rook', 'pawn', 'king']));
  assert.equal(await phone.acc.sync(), true); assert.equal(phone.data.done.length, 3);
  db.down = true; phone.edit({ start: 4 }); await phone.acc.sync(); assert.equal(phone.acc.status, 'offline'); assert(phone.acc.mark.dirty);
  db.down = false; await phone.acc.sync(); assert.equal(db.row.data.start, 4); assert.equal(phone.acc.status, 'saved');
  db.access = 'a2'; phone.edit({ start: 3 }); await phone.acc.sync(); assert.equal(db.row.data.start, 3);                                       // access token renewed
  db.access = 'a3'; db.refresh = 'r3'; phone.edit({ start: 2 }); await phone.acc.sync(); assert.equal(phone.acc.status, 'expired'); assert.equal(phone.data.start, 2);
  await phone.acc.signIn('e@x.y', 'right'); assert.equal(db.row.data.start, 2);                                                                // nothing lost
  console.error = quiet;
  const m = P.merge({ rating: { play: 300, puzzles: 1, games: 1 }, deck: [{ id: 'a', due: 3 }], hist: { 1: { p: 5, pr: 420, all: true } } }, { rating: { play: 280, puzzles: 5, games: 2 }, deck: [{ id: 'a', due: 9 }, { id: 'b', due: 1 }], hist: { 1: { p: 3, pr: 390 }, 2: { l: 1 } }, game: { moves: [1] } });
  assert.deepEqual(m, { rating: { play: 280, puzzles: 5, games: 2 }, hist: { 1: { p: 5, pr: 390, all: true }, 2: { l: 1 } }, deck: [{ id: 'a', due: 9 }, { id: 'b', due: 1 }], game: { moves: [1] } });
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
