// Ratings, spaced repetition and the daily plan. No DOM in here, so test.mjs can run it.
export const DAYS = 60, FROM = 200, GOAL = 1500;
export const GAPS = [1, 3, 7, 16, 35]; // days until a card comes back, by how often you have got it right
export const today = (d = new Date()) => Math.floor((d.getTime() - d.getTimezoneOffset() * 6e4) / 864e5);
export const dayLabel = n => new Date(n * 864e5).toLocaleDateString(undefined, { timeZone: 'UTC', month: 'short', day: 'numeric' });
export const target = day => Math.round(FROM + (GOAL - FROM) * Math.min(1, Math.max(0, day / DAYS)));

export const newRating = (mine, theirs, result, k) => Math.max(100, Math.round(mine + k * (result - 1 / (1 + 10 ** ((theirs - mine) / 400)))));

export function schedule(deck, card, ok, now) {
  const rest = deck.filter(c => c.id !== card.id), box = ok ? (card.box ?? -1) + 1 : 0;
  return box >= GAPS.length ? rest : [...rest, { ...card, box, due: now + GAPS[box] }];
}
export const due = (deck, now) => deck.filter(c => c.due <= now).sort((a, b) => a.due - b.due);

// log: what was done today; returns today's tasks as {id, name, have, need}.
export function tasks({ log = {}, lessonsLeft, dueCount }) {
  const { l = 0, p = 0, g = 0, r = 0 } = log;
  return [
    { id: 'review', name: 'Repeat what you got wrong', have: r, need: Math.min(20, r + dueCount) },
    { id: 'lesson', name: 'Lessons', have: l, need: Math.min(2, l + lessonsLeft) },
    { id: 'puzzles', name: 'Puzzles', have: p, need: 20 },
    { id: 'play', name: 'Play a full game', have: g, need: 1 },
  ].filter(t => t.need);
}
export const allDone = list => list.every(t => t.have >= t.need);
export function streak(hist, now) {
  let n = 0, d = hist[now]?.all ? now : now - 1;
  while (hist[d]?.all) { n++; d--; }
  return n;
}
// An unseen puzzle near the wanted rating, a random one among the closest few.
export function choose(puzzles, rating, seen, theme, rnd = Math.random) {
  const pool = puzzles.filter(p => !theme || p.theme === theme), fresh = pool.filter(p => !seen.has(p.id));
  const near = (fresh.length ? fresh : pool).map(p => [Math.abs(p.rating - rating), p]).sort((a, b) => a[0] - b[0]).slice(0, 25);
  return near[Math.floor(rnd() * near.length)]?.[1];
}
export const FOCUS = [
  [500, 'Stop giving pieces away', 'Before every move, check what your opponent can capture. Nothing else matters as much yet.'],
  [800, 'Win what others leave behind', 'Look for forks, pins and free pieces on every move, yours and theirs.'],
  [1100, 'See two moves ahead', 'Solve puzzles in your head first, including the reply, and only then move. Play the same openings every game.'],
  [1300, 'Turn good positions into wins', 'Trade when ahead, learn the basic endgames, and always give your worst piece a job.'],
  [9999, 'Calculate longer lines', 'Spend real time on hard puzzles, and go over every loss before you play again.'],
];

// Joins progress from two devices that both moved on since they last agreed.
// shortcut: the same day on both devices keeps the higher count, not the sum; store each action if that ever matters.
export function merge(a, b) {
  const both = k => [a[k], b[k]].filter(v => v != null), out = {};
  for (const k of ['done', 'seen']) if (both(k).length) out[k] = [...new Set(both(k).flat())];
  if (both('start').length) out.start = Math.min(...both('start'));
  const played = x => (x.rating?.puzzles || 0) + (x.rating?.games || 0), lead = played(b) > played(a) ? b : a, other = lead === a ? b : a;
  if (both('rating').length) out.rating = lead.rating || other.rating;
  if (both('hist').length) {
    out.hist = {};
    for (const h of both('hist')) for (const [d, day] of Object.entries(h)) {
      const o = out.hist[d] ||= {};
      for (const [k, v] of Object.entries(day)) o[k] = v === true || o[k] === true || Math.max(o[k] || 0, v);
    }
    for (const [d, day] of Object.entries(lead.hist || {})) for (const k of ['pr', 'gr']) if (day[k]) out.hist[d][k] = day[k]; // ratings go down too
  }
  if (both('themes').length) { out.themes = {}; for (const t of both('themes')) for (const [k, v] of Object.entries(t)) if (v[1] > (out.themes[k]?.[1] ?? -1)) out.themes[k] = v; }
  if (both('deck').length) { const m = new Map(); for (const c of both('deck').flat()) if (!m.has(c.id) || c.due > m.get(c.id).due) m.set(c.id, c); out.deck = [...m.values()]; }
  if (both('online').length) out.online = [...new Map(both('online').flat())].sort((x, y) => x[0] - y[0]);
  if (both('game').length) out.game = a.game?.moves?.length >= (b.game?.moves?.length || 0) ? a.game : b.game;
  return out;
}
