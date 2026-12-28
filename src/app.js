import { Chess } from '../vendor/chess.js';
import { Chessground } from '../vendor/chessground/chessground.min.js';
import { UNITS, LESSONS } from './lessons.js';
import { Engine, LEVELS, levelName, pickMove, winPct, accuracy } from './engine.js';
import { explain, verdict, NAME } from './coach.js';
import * as P from './plan.js';
import { Account } from './account.js';
import { ACCOUNT } from './account-config.js';
import { sound } from './sound.js';

const $ = id => document.getElementById(id);
const START = new Chess().fen();
const PRAISE = ['Correct.', 'That\u2019s it.', 'Well spotted.', 'Exactly right.'];
const TAGS = { best: ['Best move', 'good', ''], good: ['Good move', 'good', ''], inaccuracy: ['Slightly off', 'warn', '?!'], mistake: ['Mistake', 'warn', '?'], blunder: ['Blunder', 'bad', '??'] };
const BADGE = { best: ['★', '#4f8429'], good: ['✓', '#6f8f52'], inaccuracy: ['?!', '#d9a01f'], mistake: ['?', '#d9762a'], blunder: ['??', '#cf3b32'], right: ['✓', '#4f8429'], wrong: ['✕', '#cf3b32'] };
const LONG = { w: 'white', b: 'black' };
const wait = ms => new Promise(r => setTimeout(r, ms));
const store = {
  get(k, d) { try { return JSON.parse(localStorage.getItem('chessaccel:' + k)) ?? d; } catch { return d; } },
  set(k, v) { try { localStorage.setItem('chessaccel:' + k, JSON.stringify(v)); if (KEYS.includes(k)) account?.changed(); } catch (e) { console.error(e); feedback('bad', 'Your progress is not being saved', 'This browser is blocking storage. Leave private browsing, or allow storage for this site.'); } },
};
const KEYS = ['done', 'start', 'rating', 'hist', 'deck', 'seen', 'themes', 'online', 'game'];
const saved = () => Object.fromEntries(KEYS.map(k => [k, store.get(k, null)]).filter(([, v]) => v != null));
const account = ACCOUNT.url ? new Account(ACCOUNT, { storage: localStorage, onChange: showAccount, local: {
  get: saved,
  put(data) { for (const k of KEYS) data[k] == null ? localStorage.removeItem('chessaccel:' + k) : localStorage.setItem('chessaccel:' + k, JSON.stringify(data[k])); },
} }) : null;
const sync = async () => { if (await account?.sync()) location.reload(); };

const engine = new Engine(new Worker('vendor/stockfish/stockfish-19-lite-single.js'));
engine.ready.catch(engineDown);
function engineDown(e) { console.error(e); feedback('bad', 'Stockfish stopped working', 'Reload the page to start it again. Your progress is saved.'); }

const done = new Set(store.get('done', []));
const rating = store.get('rating', { puzzle: 400, puzzles: 0, play: 250, games: 0 });
const hist = store.get('hist', {});     // day number -> { l, p, ok, g, r, all, pr, gr }
const seen = new Set(store.get('seen', []));
const themes = store.get('themes', {}); // theme -> [solved, tried]
let deck = store.get('deck', []);       // things to repeat: missed puzzles and your own mistakes
let start = store.get('start', null);
let run = 0;         // goes up whenever the screen changes, so late engine answers are dropped
let onMove = null;   // (uci) => void, set by whichever screen is active
let onSquare = null; // same, for "click the square" steps
let browse = null;   // (step) => void, arrow keys while a game is on screen
let table = null;    // who sits at the board: { side, opp: {name, piece, elo}, me: elo }
const motion = !matchMedia('(prefers-reduced-motion: reduce)').matches;
const cg = Chessground($('board'), {
  animation: { enabled: motion, duration: 180 }, premovable: { enabled: false }, drawable: { enabled: true },
  movable: { free: false, events: { after: userMoved } },
});
new ResizeObserver(() => { if ($('board').offsetWidth) cg.redrawAll(); }).observe($('boardBox'));

/* ---------- board ---------- */
function show(game, { side = 'white', can = false, last, arrows = [], marks = [], star = [] } = {}) {
  const turn = LONG[game.turn()], dests = new Map();
  if (can) for (const m of game.moves({ verbose: true })) dests.set(m.from, [...(dests.get(m.from) || []), m.to]);
  cg.set({
    fen: game.fen().split(' ')[0], orientation: side, turnColor: turn, lastMove: last ? [last.slice(0, 2), last.slice(2, 4)] : [],
    check: game.isCheck() ? turn : false, selected: undefined, movable: { color: can ? turn : undefined, dests },
    highlight: { custom: new Map([...marks.map(k => [k, 'mark']), ...star.map(k => [k, 'star'])]) },
  });
  cg.setShapes([]);
  draw(arrows.map(a => [a, 'blue']));
  shown = game;
  players(game, side);
}
let shown = new Chess();
// badge: [square, name in BADGE], shown on the corner of the square just moved to
const draw = (list, badge) => cg.setAutoShapes([...list.map(([a, brush]) => ({ orig: a.slice(0, 2), dest: a.slice(2, 4) || undefined, brush })),
  ...(badge ? [{ orig: badge[0], label: { text: BADGE[badge[1]][0], fill: BADGE[badge[1]][1] } }] : [])]);

let muted = store.get('mute', false);
const play = name => { if (!muted) sound(name); };
const playMove = (game, m) => play(game.isGameOver() ? 'end' : game.isCheck() ? 'check' : m.captured ? 'capture' : 'move');
function soundButton() {
  const b = $('sound'), label = muted ? 'Sound off' : 'Sound on';
  b.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9.500v5h3.500l5 4v-13l-5 4z"/>${muted ? '<path d="M16 9.500l5 5M21 9.500l-5 5"/>' : '<path d="M16 9a4.500 4.500 0 0 1 0 6M18.500 6.500a8 8 0 0 1 0 11"/>'}</svg><span>${label}</span>`;
  b.ariaLabel = label;
}
$('sound').onclick = () => { muted = !muted; store.set('mute', muted); soundButton(); play('move'); };
soundButton();

const avatar = (piece, color) => el('span', { className: 'avatar cg-wrap' }, el('piece', { className: `${piece} ${color}` }));
const FULL = { q: 1, r: 2, b: 2, n: 2, p: 8 }, WORTH = { q: 9, r: 5, b: 3, n: 3, p: 1 };
function players(game, view) {
  for (const id of ['barTop', 'barBottom']) $(id).hidden = !table;
  if (!table) return;
  const men = { white: {}, black: {} }; let lead = 0; // lead: White's material minus Black's
  for (const p of game.board().flat().filter(Boolean)) { const c = LONG[p.color]; men[c][p.type] = (men[c][p.type] || 0) + 1; lead += (WORTH[p.type] || 0) * (p.color === 'w' ? 1 : -1); }
  const bar = (id, color) => {
    const other = color === 'white' ? 'black' : 'white', ahead = color === 'white' ? lead : -lead, mine = LONG[table.side] === color;
    const taken = Object.keys(FULL).flatMap(t => Array(Math.max(0, FULL[t] - (men[other][t] || 0))).fill(t)).reverse();
    $(id).replaceChildren(avatar(mine ? 'king' : table.opp.piece, color),
      el('div', {}, el('b', { textContent: mine ? 'You' : table.opp.name }), (mine ? table.me : table.opp.elo) && el('small', { textContent: `(${mine ? table.me : table.opp.elo})` }) || '',
        el('div', { className: 'taken cg-wrap', role: 'img', ariaLabel: taken.length ? `Captured: ${taken.map(t => NAME[t]).join(', ')}` : 'Nothing captured' }, ...taken.map(t => el('piece', { className: `${NAME[t]} ${other}` })), ahead > 0 ? el('small', { textContent: '+' + ahead }) : '')));
    $(id).classList.toggle('turn', !game.isGameOver() && LONG[game.turn()] === color);
  };
  bar('barTop', view === 'white' ? 'black' : 'white'); bar('barBottom', view);
}
addEventListener('keydown', e => {
  if (!browse || document.querySelector('dialog[open]') || /INPUT|SELECT|TEXTAREA/.test(e.target.tagName)) return;
  if (e.key === 'ArrowLeft') browse(-1); else if (e.key === 'ArrowRight') browse(1); else return;
  e.preventDefault();
});

async function userMoved(from, to) {
  const g = shown, options = g.moves({ square: from, verbose: true }).filter(m => m.to === to), t = run;
  let promo = '';
  if (options.some(m => m.promotion)) { promo = await askPromotion(g.turn()); if (t !== run) return; }
  onMove?.(from + to + promo);
}
function askPromotion(color) {
  const d = $('promo'), box = d.querySelector('div');
  box.replaceChildren(...['q', 'r', 'b', 'n'].map(p => {
    const b = el('button', { type: 'button', ariaLabel: NAME[p], onclick: () => d.close(p) });
    b.append(el('piece', { className: `${NAME[p]} ${LONG[color]}` }));
    return b;
  }));
  d.returnValue = '';
  d.showModal();
  return new Promise(r => d.addEventListener('close', () => r(d.returnValue || 'q'), { once: true }));
}
$('board').addEventListener('click', e => { const k = cg.getKeyAtDomPos([e.clientX, e.clientY]); if (k) onSquare?.(k); });
$('typed').onsubmit = e => {
  e.preventDefault();
  const v = $('moveIn').value.trim(); $('typedMsg').textContent = '';
  if (!v) return;
  if (onSquare) { $('moveIn').value = ''; return onSquare(v.toLowerCase()); }
  if (!onMove) { $('typedMsg').textContent = 'It is not your move right now.'; return; }
  try { const m = new Chess(shown.fen(), { skipValidation: true }).move(v); $('moveIn').value = ''; onMove(m.lan); }
  catch { $('typedMsg').textContent = `${v} is not a legal move here.`; }
};

/* ---------- side panel ---------- */
function el(tag, props = {}, ...kids) { const n = Object.assign(document.createElement(tag), props); n.append(...kids); return n; }
function feedback(kind, head, body = '') {
  $('fb').className = kind;
  $('fb').replaceChildren(...(head ? [el('b', { textContent: head })] : []), body);
  if (!head && !body) $('fb').replaceChildren();
}
function buttons(...list) {
  $('buttons').inert = false;
  $('buttons').replaceChildren(...list.filter(Boolean).map(([label, fn, primary]) => el('button', { type: 'button', textContent: label, onclick: fn, className: primary ? 'primary' : '' })));
}
const idle = () => { $('buttons').inert = true; }; // Stockfish's turn: buttons stay put but do nothing
const focusPrimary = () => $('buttons').querySelector('.primary')?.focus({ preventScroll: true });
function screen(title, text) {
  run++; onMove = onSquare = browse = table = null;
  for (const d of ['promo', 'over']) if ($(d).open) $(d).close();
  $('title').textContent = title; $('text').textContent = text; $('typedMsg').textContent = ''; $('moveIn').value = '';
  $('extra').replaceChildren(); $('steps').replaceChildren(); $('evalBar').hidden = true; $('typed').hidden = false;
  feedback(''); buttons();
  players(); $('page').hidden = true; $('view').hidden = false; cg.redrawAll(); scrollTo(0, 0);
  return run;
}
function page(...kids) {
  run++; onMove = onSquare = browse = table = null;
  for (const d of ['promo', 'over']) if ($(d).open) $(d).close();
  cg.setAutoShapes([]); $('view').hidden = true; $('page').hidden = false; $('page').replaceChildren(...kids.flat().filter(Boolean)); scrollTo(0, 0);
  return run;
}

/* ---------- moving between pages ---------- */
const ROUTES = { today: todayPage, lessons: lessonsPage, puzzles: () => puzzleScreen(), play: playScreen, progress: progressPage, review: reviewScreen };
function go(where) { location.hash === '#' + where ? route() : location.hash = where; }
function route() {
  const [name, arg] = location.hash.slice(1).split('/'), L = name === 'lesson' && LESSONS.find(l => l.id === arg);
  const tab = L ? 'lessons' : name === 'review' ? 'today' : ROUTES[name] ? name : 'today';
  for (const a of $('top').querySelectorAll('nav a')) a.hash === '#' + tab ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current');
  L ? openLesson(L) : (ROUTES[name] || todayPage)();
}
addEventListener('hashchange', route);
const nextLesson = () => LESSONS.find(l => !done.has(l.id));

/* ---------- today ---------- */
const now = () => P.today();
const dayNo = () => start == null ? 0 : now() - start + 1;
const todays = () => P.tasks({ log: hist[now()], lessonsLeft: LESSONS.filter(l => !done.has(l.id)).length, dueCount: P.due(deck, now()).length });
function log(what) { // adds to today's counts
  if (start == null) store.set('start', start = now());
  const d = hist[now()] ||= {};
  for (const [k, v] of Object.entries(what)) d[k] = (d[k] || 0) + v;
  d.pr = rating.puzzle; d.gr = rating.play;
  if (P.allDone(todays())) d.all = true;
  store.set('hist', hist); store.set('rating', rating);
}
function learn(card, ok) { deck = P.schedule(deck, card, ok, now()); store.set('deck', deck); }

function todayPage() {
  const list = todays(), next = nextLesson(), n = dayNo(), run = P.streak(hist, now());
  const first = list.find(t => t.have < t.need), focus = P.FOCUS.find(f => rating.play < f[0]);
  const note = { review: 'Missed puzzles and mistakes from your own games', lesson: next ? `Next: ${next.name}` : 'Course finished', puzzles: `Around your level, ${rating.puzzle}`, play: 'Then look at where it went wrong' };
  const open = { review: () => go('review'), lesson: () => go(next ? 'lesson/' + next.id : 'lessons'), puzzles: () => go('puzzles'), play: () => go('play') };
  const ratio = list.reduce((x, t) => x + Math.min(1, t.have / t.need), 0) / list.length, week = [...Array(7)].map((_, i) => now() - 6 + i);
  const ring = svg('svg', { viewBox: '0 0 100 100', role: 'img', 'aria-label': `${Math.round(ratio * 100)}% of today done` });
  ring.append(svg('circle', { cx: 50, cy: 50, r: 42 }), svg('circle', { class: 'on', cx: 50, cy: 50, r: 42, pathLength: 100, 'stroke-dasharray': `${ratio * 100} 100`, transform: 'rotate(-90 50 50)' }), svg('text', { x: 50, y: 58, 'text-anchor': 'middle' }, Math.round(ratio * 100) + '%'));
  const ICON = { review: 'rook', lesson: 'bishop', puzzles: 'knight', play: 'king' };
  page(
    el('section', { className: 'hero' }, ring, el('div', {},
      el('h1', { textContent: n ? `Day ${n} of ${P.DAYS}` : 'From 200 to 1500' }),
      el('p', { textContent: !first ? 'Everything is done for today. Come back tomorrow, or play a slow game online.' : n ? (run ? `${run} ${run === 1 ? 'day' : 'days'} in a row finished.` : 'Finish all of today\u2019s work to start a streak.') : 'About an hour a day for 60 days. Day 1 starts when you finish your first task.' }),
      el('ol', { className: 'week', ariaLabel: 'Last seven days' }, ...week.map(d => el('li', { className: hist[d]?.all ? 'yes' : '', ariaLabel: `${P.dayLabel(d)}, ${hist[d]?.all ? 'finished' : 'not finished'}` }, new Date(d * 864e5).toLocaleDateString(undefined, { timeZone: 'UTC', weekday: 'narrow' })))))),
    account && !account.session && el('section', { className: 'card row' }, el('p', { textContent: 'Sign in to save your progress to your account.' }), el('button', { type: 'button', textContent: 'Sign in', onclick: () => go('progress') })),
    el('ol', { id: 'plan' }, ...list.map(t => {
      const ok = t.have >= t.need, word = ok ? 'More' : t.have ? 'Continue' : 'Start';
      return el('li', { className: ok ? 'ok' : '' }, avatar(ICON[t.id], 'white'),
        el('div', {}, el('b', { textContent: t.name }), el('small', { textContent: note[t.id] }), el('progress', { max: t.need, value: Math.min(t.have, t.need), ariaLabel: t.name })),
        el('span', { className: 'count', textContent: ok ? '✓ Done' : `${t.have}/${t.need}` }),
        el('button', { type: 'button', onclick: open[t.id], className: t === first ? 'primary' : '', textContent: word, ariaLabel: `${word}: ${t.name}` }));
    })),
    el('div', { id: 'tiles' }, ...[[rating.play, 'playing rating'], [rating.puzzle, 'puzzle rating'], [`${LESSONS.filter(l => done.has(l.id)).length}/${LESSONS.length}`, 'lessons']].map(([v, x]) => el('div', {}, el('b', { textContent: v }), el('span', { textContent: x })))),
    el('section', { className: 'card' }, el('h2', { textContent: focus[1] }), el('p', { textContent: focus[2] })),
    el('p', { className: 'fine', textContent: '1500 in two months is very fast. Many people need a year or more. Doing the whole list every day gives you the best chance, and the Progress page shows how you are really doing.' }),
  );
}

function lessonsPage() {
  let n = 0;
  const next = nextLesson();
  page(el('h1', { textContent: 'Lessons' }), el('p', { className: 'lead', textContent: `${LESSONS.filter(l => done.has(l.id)).length} of ${LESSONS.length} done` }),
    el('div', { id: 'sheet' }, ...UNITS.map(u => el('section', { className: 'card' }, el('h2', { textContent: u.name }), el('progress', { max: u.lessons.length, value: u.lessons.filter(l => done.has(l.id)).length, ariaLabel: `${u.name}, lessons done` }),
      el('ol', {}, ...u.lessons.map(l => {
        const ok = done.has(l.id), a = el('a', { href: '#lesson/' + l.id }, el('span', { className: 'n', textContent: ++n }), el('span', { className: 'nm', textContent: l.name }), el('span', { className: 'ok', textContent: ok ? '✓' : '', ariaLabel: ok ? 'done' : '' }));
        if (l === next) a.classList.add('next');
        return el('li', {}, a);
      }))))));
}

/* ---------- lessons ---------- */
let skipped;
function openLesson(L) { skipped = 0; step(L, 0); }

function step(L, i) {
  if (i === L.steps.length) return finish(L);
  const s = L.steps[i], t = screen(L.name, s.text);
  $('steps').replaceChildren(...L.steps.map((_, k) => el('i', { className: k < i ? 'on' : k === i ? 'now' : '' })));
  const next = () => step(L, i + 1);
  const nav = (...mid) => buttons(...mid, i && ['Back', () => step(L, i - 1)], ['Skip', () => { skipped++; next(); }]);
  const solved = msg => { onMove = onSquare = null; feedback('good', msg || PRAISE[i % PRAISE.length]); play('good'); buttons(['Next', next, true], ['Do it again', () => step(L, i)]); focusPrimary(); };
  const game = new Chess(s.fen, { skipValidation: true });
  const side = s.side || (s.t === 'info' ? 'white' : LONG[game.turn()]);

  if (s.t === 'info') {
    $('typed').hidden = true;
    show(game, { side, arrows: s.arrows, marks: s.marks });
    buttons(['Next', next, true], i && ['Back', () => step(L, i - 1)]);
    focusPrimary();
  } else if (s.t === 'find') {
    let k = 0;
    const ask = () => { $('text').textContent = `${s.text} Find ${s.squares[k]}.`; };
    show(game); ask(); nav();
    onSquare = key => {
      if (key !== s.squares[k]) return feedback('warn', `That is ${key}`, `Go along to the ${s.squares[k][0]} column, then up to row ${s.squares[k][1]}.`);
      show(game, { marks: [key] });
      if (++k === s.squares.length) return solved('You know your way around the board.');
      feedback('good', `Yes, that is ${key}.`); ask();
    };
  } else if (s.t === 'stars') {
    let left = [...s.stars], count = 0;
    const best = 'Start over';
    show(game, { can: true, star: left });
    nav([best, () => step(L, i)]);
    onMove = uci => {
      playMove(game, game.move(uci)); count++;
      const f = game.fen().split(' '); f[1] = 'w'; f[3] = '-'; game.load(f.join(' '), { skipValidation: true });
      left = left.filter(q => q !== uci.slice(2, 4));
      show(game, { can: left.length > 0, star: left, last: uci });
      if (!left.length) solved(`Done in ${count} ${count === 1 ? 'move' : 'moves'}.`);
    };
  } else if (s.t === 'line') {
    lineStep(s, game, side, t, nav, solved);
  } else {
    const help = { mate: 'Goal: checkmate', draw: 'Goal: a draw', finish: `Opponent: ${levelName(s.level || LEVELS.length)}` }[s.goal];
    table = { side: side[0], opp: LEVELS[(s.level || LEVELS.length) - 1] };
    startGame({ t, fen: s.fen, side: side[0], level: s.level || LEVELS.length, moves: [], label: help,
      more: [['Restart', () => step(L, i)], i && ['Back', () => step(L, i - 1)], ['Skip', () => { skipped++; next(); }]],
      over: (g, won, msg) => {
        if (s.goal === 'finish' || (s.goal === 'mate' ? won : g.isDraw())) { solved(msg); }
        else { feedback('warn', msg, s.goal === 'mate' ? 'You needed checkmate here. Have another go.' : 'You needed a draw here. Have another go.'); buttons(['Try again', () => step(L, i), true], ['Skip', () => { skipped++; next(); }]); focusPrimary(); }
      } });
  }
}

function lineStep(s, game, side, t, nav, solved) {
  let k = 0, last, hints = 0;
  const wants = () => s.line[k].split('|');
  const right = m => wants().includes(m.san) || wants().includes(m.lan);
  const target = () => { for (const a of wants()) { try { const m = game.move(a); game.undo(); return m; } catch { /* only legal after the other choice */ } } };
  const turn = () => {
    hints = 0;
    show(game, { side, can: true, last: last || s.last, arrows: k ? [] : s.arrows });
    onMove = played;
    nav(['Hint', () => { const m = target(); s.fail?.(); draw([[++hints > 1 ? m.lan : m.from, 'green']]); feedback('', hints > 1 ? `Play ${m.san}` : `Look at your ${NAME[m.piece]} on ${m.from}`); }]);
  };
  async function played(uci) {
    const before = game.fen(), m = game.move(uci);
    onMove = null; show(game, { side, last: uci }); playMove(game, m);
    if (!right(m) && !game.isCheckmate()) return wrong(before, m, uci);
    last = uci; draw([], [m.to, 'right']);
    if (game.isCheckmate()) return solved('Checkmate!');
    if (++k >= s.line.length) return solved();
    idle(); await wait(450); if (t !== run) return;
    const back = game.move(s.line[k++]); last = back.lan; playMove(game, back);
    if (k >= s.line.length) { show(game, { side, last }); return solved(); }
    turn(); feedback('good', PRAISE[(k / 2) % PRAISE.length], s.say?.[k / 2 - 1] || 'Keep going.');
  }
  async function wrong(before, m, uci) {
    feedback('', 'Checking that with Stockfish'); buttons();
    let r;
    try { r = explain(before, uci, await engine.analyse(before), game.isGameOver() ? null : await engine.analyse(game.fen())); } catch (e) { return engineDown(e); }
    if (t !== run) return;
    if (r.loss < 5 && s.loose) return solved(`${m.san} works too.`);
    if (r.loss < 5) feedback('warn', `${m.san} is playable`, s.other || 'This lesson is after a different idea, though. Try to find it.');
    else { s.fail?.(); feedback('bad', 'Not this one', r.text); draw(r.reply ? [[r.reply, 'red']] : [], [m.to, 'wrong']); play('bad'); }
    buttons(['Try again', () => { game.undo(); feedback(''); turn(); }, true], s.show && ['Show the answer', () => { game.undo(); const b = target(); show(game, { side }); draw([[b.lan, 'green']]); s.show(b.san); }]); focusPrimary();
  }
  turn();
}

function finish(L) {
  const fresh = !skipped && !done.has(L.id);
  if (fresh) { done.add(L.id); store.set('done', [...done]); log({ l: 1 }); }
  const next = nextLesson(), all = !next;
  screen(L.name, skipped ? `You skipped ${skipped} ${skipped === 1 ? 'step' : 'steps'}, so this lesson is not ticked off yet.` : all ? 'That was the last one. You have finished the whole course.' : 'Lesson done.');
  $('typed').hidden = true;
  buttons(skipped && ['Do it properly', () => openLesson(L), true], next && next !== L && [`Next: ${next.name}`, () => go('lesson/' + next.id), !skipped], ['Back to today', () => go('today'), all], !skipped && ['Repeat lesson', () => openLesson(L)]);
  focusPrimary();
}

/* ---------- puzzles ---------- */
const THEMES = { mate1: 'Checkmate in one', mate2: 'Checkmate in two', mate3: 'Longer checkmates', free: 'Free pieces', fork: 'Forks', pin: 'Pins and skewers', discovered: 'Discovered attacks', sacrifice: 'Sacrifices', promotion: 'Promotion', capture: 'Winning captures', quiet: 'Quiet moves' };
let puzzles, theme = '';
const session = []; // puzzle results since the page was opened
const loadPuzzles = () => puzzles ||= fetch('data/puzzles.json').then(r => { if (!r.ok) throw new Error(r.status); return r.json(); })
  .then(list => list.map(([fen, last, line, rating, theme]) => ({ id: 'p:' + fen, fen, last, line: line.split(' '), rating, theme })))
  .catch(e => { puzzles = null; throw e; });

// Shows one exercise. onDone(ok) runs once, at the first mistake, hint or clean solve.
function exercise(t, card, onDone, next) {
  const game = new Chess(card.fen), side = LONG[game.turn()]; let result = null;
  const settle = ok => { if (result == null) { result = ok; onDone(ok); } };
  const end = msg => {
    onMove = null; settle(true);
    feedback(result ? 'good' : 'warn', msg || (result ? PRAISE[Math.random() * PRAISE.length | 0] : 'Solved, with help'), [card.theme && THEMES[card.theme] + '.', card.rating && `Puzzle rating ${card.rating}.`, !result && 'It will come back tomorrow.'].filter(Boolean).join(' '));
    buttons(['Next', next, true]); focusPrimary();
  };
  lineStep({ ...card, fail: () => settle(false), other: 'There is something stronger, though. Look again.',
    show: san => { onMove = null; feedback('warn', `The answer is ${san}`, 'It will come back tomorrow, so remember the idea.'); buttons(['Next', next, true]); focusPrimary(); } },
  game, side, t, buttons, end);
}

async function puzzleScreen() {
  const t = screen('Puzzles', 'Loading puzzles'); $('typed').hidden = true; show(new Chess());
  let list;
  try { list = await loadPuzzles(); } catch (e) { console.error(e); if (t === run) { $('text').textContent = ''; feedback('bad', 'The puzzles did not load', 'Check your connection and try again.'); buttons(['Try again', puzzleScreen, true]); } return; }
  if (t !== run) return;
  nextPuzzle(list);
}
function nextPuzzle(list) {
  const p = P.choose(list, rating.puzzle, seen, theme), n = LONG[p.fen.split(' ')[1]];
  const goal = p.theme.startsWith('mate') ? `Checkmate in ${(p.line.length + 1) / 2}.` : 'Find the best move.';
  const t = screen('Puzzles', `${n[0].toUpperCase() + n.slice(1)} to move. ${goal}`);
  const pick = el('select', { onchange: () => { theme = pick.value; nextPuzzle(list); } }, el('option', { value: '', textContent: 'Everything' }), ...Object.entries(THEMES).map(([v, x]) => el('option', { value: v, textContent: x })));
  pick.value = theme;
  const score = el('div', { className: 'score' }), tell = change => {
    const d = hist[now()] || {};
    score.replaceChildren(el('div', {}, el('b', { textContent: rating.puzzle }), change ? el('em', { className: change > 0 ? 'up' : 'down', textContent: (change > 0 ? '+' : '') + change }) : '', el('small', { textContent: 'puzzle rating' })),
      el('div', {}, el('b', { textContent: `${d.ok || 0}/${d.p || 0}` }), el('small', { textContent: 'solved first time today' })),
      el('ol', { ariaLabel: 'This session' }, ...session.slice(-10).map(ok => el('li', { className: ok ? 'yes' : 'no', textContent: ok ? '✓' : '✕', ariaLabel: ok ? 'solved' : 'missed' }))));
  };
  $('extra').replaceChildren(score, el('label', { className: 'row' }, 'Theme', pick)); tell();
  exercise(t, p, ok => {
    const was = rating.puzzle; session.push(ok);
    rating.puzzle = P.newRating(rating.puzzle, p.rating, +ok, rating.puzzles++ < 30 ? 40 : 20);
    const th = themes[p.theme] ||= [0, 0]; th[0] += +ok; th[1]++; store.set('themes', themes);
    seen.add(p.id); store.set('seen', [...seen]);
    if (!ok) learn(p, false);
    log({ p: 1, ok: +ok }); tell(rating.puzzle - was);
  }, () => nextPuzzle(list));
}

function reviewScreen() {
  const card = P.due(deck, now())[0];
  if (!card) {
    screen('Repeat what you got wrong', 'Nothing to repeat right now. Missed puzzles come back the next day, and mistakes from your games show up here as soon as the game ends.');
    $('typed').hidden = true; show(new Chess()); buttons(['Back to today', () => go('today'), true]); focusPrimary();
    return;
  }
  const t = screen('Repeat what you got wrong', card.mistake ? `From your own game. You played ${card.mistake} here. Find something better.` : `You missed this puzzle before. You are ${LONG[card.fen.split(' ')[1]]}.`);
  $('extra').replaceChildren(el('p', { className: 'fine', textContent: `${P.due(deck, now()).length} left today` }));
  exercise(t, card, ok => { learn(card, ok); log({ r: 1 }); }, reviewScreen);
}

/* ---------- playing against Stockfish ---------- */
// moves: [{uci, san, tag?, text?}]
// quiet: a test game, with no comments until it is over. ended: the result, for a game that is already finished.
function startGame({ t, fen, side, level, moves, label, more, over, save, quiet, ended }) {
  const game = new Chess(fen), view = LONG[side];
  for (const m of moves) game.move(m.uci);
  let before = null, at = null, hints = 0;
  $('evalBar').hidden = !!quiet; $('evalBar').className = side === 'b' ? 'flip' : '';
  const status = el('p', { style: 'margin:0' }), list = el('div', { id: 'moves' });
  $('extra').replaceChildren(status, list);
  const last = () => moves.at(-1)?.uci;
  const alive = () => t === run;

  function setBar(w, text) { const b = $('evalBar'); b.firstElementChild.style.height = w + '%'; b.lastElementChild.textContent = text; b.classList.toggle('low', w < 50); }
  function rate(f, l) {
    if (quiet || finished) return;
    const w = f.split(' ')[1] === 'w' ? winPct(l) : 100 - winPct(l);
    setBar(w, l.mate != null ? 'M' + Math.abs(l.mate) : (Math.abs(l.cp) / 100).toFixed(1));
    status.textContent = `${label ? label + '. ' : ''}${verdict(f, l)}.`;
  }
  function renderMoves() {
    const first = fen.split(' ')[1] === 'b' ? 1 : 0, cells = [];
    list.hidden = !moves.length;
    for (let i = -first; i < moves.length; i++) {
      if ((i + first) % 2 === 0) cells.push(el('span', { textContent: (i + first) / 2 + 1 + '.' }));
      if (i < 0) { cells.push(el('span', { textContent: '...' })); continue; }
      const m = moves[i], b = el('button', { type: 'button', textContent: m.san + (!quiet && TAGS[m.tag]?.[2] || ''), className: !quiet && m.tag || '', onclick: () => review(i) });
      if (i === (at ?? moves.length - 1)) b.setAttribute('aria-current', 'true');
      cells.push(b);
    }
    if ((moves.length + first) % 2) cells.push(el('span'));
    list.replaceChildren(...cells);
    if (at == null) list.scrollTop = list.scrollHeight;
  }
  let resume = () => {};
  function review(i) {
    at = i; onMove = null;
    const g = new Chess(fen); for (const m of moves.slice(0, i + 1)) g.move(m.uci);
    show(g, { side: view, last: moves[i].uci }); renderMoves();
    const m = moves[i]; if (m.text && !quiet) say(m); else feedback('', m.san, m.text ? '' : 'Your opponent\u2019s move.');
    if (m.tag && !quiet) draw(m.best && m.best !== m.uci && m.reply ? [[m.reply, 'red']] : [], badge(m));
    const live = () => { at = null; renderMoves(); feedback(''); resume(); }, more = i < moves.length - 1;
    buttons(i > 0 && ['‹ Back', () => review(i - 1)], more && ['Next ›', () => review(i + 1), finished], [finished ? 'Summary' : 'Back to game', live, !finished || !more]);
    if (finished) focusPrimary();
    list.querySelector('[aria-current]')?.scrollIntoView({ block: 'nearest' });
  }
  const badge = m => m?.tag && !quiet ? [m.uci.slice(2, 4), m.tag] : null;
  browse = d => { const i = (at ?? moves.length - 1) + d; if (i >= 0 && i < moves.length) review(i); };
  const say = m => feedback(TAGS[m.tag][1], TAGS[m.tag][0], [m.text, m.better].filter(Boolean).join(' '));
  // Every state change goes through here, so opening an old move and coming back lands in the same state.
  const state = fn => { resume = fn; if (at == null) fn(); };
  const persist = () => save?.(game.isGameOver() ? null : moves);

  function takeBack() {
    do { game.undo(); moves.pop(); } while (moves.length && game.turn() !== side);
    if (game.turn() !== side) return; // Stockfish opened the game; nothing of yours to undo
    persist(); renderMoves(); feedback(''); mine();
  }
  async function mine() {
    before = null; hints = 0;
    const f = game.fen(), pending = engine.analyse(f);
    state(() => {
      show(game, { side: view, can: true, last: last() }); onMove = played;
      buttons(quiet ? ['Resign', () => { if (confirmResign()) end('You resigned.'); }] : ['Hint', async () => {
        const b = (await pending).best; if (!alive() || game.fen() !== f || at != null) return;
        const m = new Chess(f).move(b);
        draw([[++hints > 1 ? b : m.from, 'green']]); feedback('', hints > 1 ? `Stockfish would play ${m.san}` : `Think about your ${NAME[m.piece]} on ${m.from}`);
      }], !quiet && moves.some((_, i) => i % 2 === (fen.split(' ')[1] === side ? 0 : 1)) && ['Take back', takeBack], ...more);
    });
    before = pending;
    try { const r = await pending; if (alive() && game.fen() === f) rate(f, r.lines[0]); } catch (e) { if (alive()) engineDown(e); }
  }
  async function played(uci) {
    const f = game.fen(), was = before, m = { uci };
    const made = game.move(uci); m.san = made.san; moves.push(m); at = null; persist(); renderMoves(); playMove(game, made);
    state(() => { onMove = null; show(game, { side: view, last: uci }); idle(); });
    feedback('', quiet ? '' : 'Let me look at that move.');
    try {
      const b = await was, a = game.isGameOver() ? null : await engine.analyse(game.fen());
      if (!alive()) return;
      const r = explain(f, uci, b, a);
      Object.assign(m, { tag: r.tag, text: r.text, better: r.better, best: r.best, reply: r.reply, loss: r.loss });
      if (a) rate(game.fen(), a.lines[0]);
      persist(); renderMoves(); if (at == null && !quiet) say(m);
      if (game.isGameOver()) return end();
      if (quiet || r.tag !== 'mistake' && r.tag !== 'blunder') return theirs();
      state(() => {
        show(game, { side: view, last: uci }); draw([[r.reply, 'red']], badge(m)); play('bad');
        feedback(TAGS[r.tag][1], TAGS[r.tag][0], r.text);
        buttons(['Take it back', takeBack, true], ['Show the better move', () => { const g = new Chess(f); show(g, { side: view }); draw([[r.best, 'green']]); feedback(TAGS[r.tag][1], TAGS[r.tag][0], `${r.text} ${r.better}`); }], ['Play on', () => { say(m); theirs(); }]);
        focusPrimary();
      });
    } catch (e) { if (alive()) engineDown(e); }
  }
  async function theirs() {
    state(() => { onMove = null; show(game, { side: view, last: last() }); draw([], badge(moves.at(-1))); idle(); });
    try {
      const [uci] = await Promise.all([pickMove(engine, game.fen(), level), wait(700)]);
      if (!alive()) return;
      const made = game.move(uci); moves.push({ uci, san: made.san }); persist(); renderMoves(); if (at == null) playMove(game, made);
      game.isGameOver() ? end() : mine();
    } catch (e) { if (alive()) engineDown(e); }
  }
  let asked = false, finished = false;
  function confirmResign() { if (asked) return true; asked = true; feedback('warn', 'Resign this game?', 'Press Resign again to give up. Below 1500, most lost positions can still be saved.'); return false; }
  function end(result) {
    finished = true;
    const mate = game.isCheckmate(), won = mate && game.turn() !== side;
    const why = game.isStalemate() ? 'stalemate' : game.isInsufficientMaterial() ? 'not enough pieces to checkmate' : game.isThreefoldRepetition() ? 'the position repeated three times' : 'fifty moves without progress';
    const msg = result || (won ? 'Checkmate. You win!' : mate ? 'Checkmate. Stockfish wins.' : `Draw: ${why}.`);
    quiet = false; $('evalBar').hidden = false; save?.(null); renderMoves();
    status.textContent = msg;
    if (mate) setBar(game.turn() === 'b' ? 100 : 0, game.turn() === 'b' ? '1-0' : '0-1');
    state(() => { show(game, { side: view, last: last() }); over(game, won, msg, moves, result, () => review(0)); });
  }
  renderMoves(); status.textContent = label && `${label}.`;
  ended || game.isGameOver() ? end(ended) : game.turn() === side ? mine() : theirs();
}

// Turns the worst mistakes of a finished game into cards to repeat.
function keepMistakes(moves, side, fen = START) {
  const g = new Chess(fen), found = [];
  let last;
  for (const m of moves) {
    if (m.best && m.best !== m.uci && g.turn() === side && (m.tag === 'mistake' || m.tag === 'blunder')) found.push({ id: 'm:' + g.fen(), fen: g.fen(), last, line: [m.best], loose: true, mistake: m.san, loss: m.loss, box: 0, due: now() });
    last = g.move(m.uci).lan;
  }
  const keep = found.sort((a, b) => b.loss - a.loss).slice(0, 5).filter(c => !deck.some(d => d.id === c.id));
  deck.push(...keep); store.set('deck', deck);
  return keep.length;
}
const recommended = () => LEVELS.reduce((b, l, i) => Math.abs(l.elo - rating.play) < Math.abs(LEVELS[b - 1].elo - rating.play) ? i + 1 : b, 1);

function playScreen() {
  const saved = store.get('game', null);
  if (saved?.moves?.length) return freeGame(saved);
  newGameForm();
}
function newGameForm() {
  screen('Play', 'Play Stockfish at a level that suits you, or bring in a game you played online.');
  $('typed').hidden = true; show(new Chess());
  const best = recommended();
  const bots = el('fieldset', { className: 'bots' }, el('legend', { textContent: 'Opponent' }), ...LEVELS.map((l, i) => el('label', { className: 'bot' },
    el('input', { type: 'radio', name: 'level', value: i + 1, checked: i + 1 === best }), avatar(l.piece, 'white'), el('b', { textContent: l.name }), el('small', { textContent: i + 1 === LEVELS.length ? 'Full strength' : l.elo }), i + 1 === best ? el('i', { textContent: 'Your level' }) : '')));
  const radio = (name, v, text, checked) => el('label', {}, el('input', { type: 'radio', name, value: v, checked }), text);
  const f = el('form', {}, bots,
    el('fieldset', { className: 'stack' }, el('legend', { textContent: 'Kind of game' }), radio('kind', 'test', 'Rated: no help, counts towards your rating', true), radio('kind', 'coach', 'Coached: a comment on every move, and take-backs')),
    el('fieldset', {}, el('legend', { textContent: 'Your pieces' }), radio('side', 'w', 'White', true), radio('side', 'b', 'Black'), radio('side', 'r', 'Random')),
    el('button', { className: 'primary', textContent: 'Start game' }), el('button', { type: 'button', textContent: 'Go over an online game', onclick: importForm }));
  f.onsubmit = e => {
    e.preventDefault();
    const s = f.elements.side.value;
    freeGame({ side: s === 'r' ? 'wb'[Math.random() * 2 | 0] : s, level: +f.elements.level.value, quiet: f.elements.kind.value === 'test', moves: [] });
  };
  $('extra').replaceChildren(f);
}
function freeGame({ side, level, moves, quiet }) {
  const t = screen(quiet ? 'Rated game' : 'Coached game', quiet ? 'No help this time. Look for checks, captures and threats before every move.' : ''), fresh = () => { store.set('game', null); newGameForm(); };
  table = { side, opp: LEVELS[level - 1], me: rating.play };
  let counted = false, kept;
  startGame({ t, fen: START, side, level, moves, quiet, label: '', more: [['New game', fresh]],
    save: m => store.set('game', m && { side, level, quiet, moves: m }),
    over: (g, won, msg, ms, resigned, review) => {
      const fresh1 = !counted; let extra = '';
      if (quiet && !counted) {
        const was = rating.play, score = won ? 1 : resigned || g.isCheckmate() ? 0 : .5;
        rating.play = P.newRating(was, LEVELS[level - 1].elo, score, rating.games++ < 10 ? 60 : 30);
        extra = `${was} → ${rating.play}`; table.me = rating.play; players(g, LONG[side]);
      }
      if (!counted) { counted = true; log({ g: 1 }); }
      kept ??= keepMistakes(ms, side); $('text').textContent = '';
      wrapUp({ won, msg, ms, kept, review, again: ['New game', fresh], pop: fresh1, change: extra, piece: LEVELS[level - 1].piece });
    } });
}
// The end of a game: a pop-up the first time, and the same choices in the side panel.
function wrapUp({ won, msg, ms, kept, review, again, pop, change, piece }) {
  const mine = ms.filter(m => m.tag), acc = accuracy(mine.map(m => m.loss || 0));
  const counts = () => el('ul', { className: 'counts' }, ...['best', 'good', 'inaccuracy', 'mistake', 'blunder'].map(k => el('li', { className: k }, el('i', { textContent: BADGE[k][0], ariaHidden: 'true' }), el('span', { textContent: TAGS[k][0] }), el('b', { textContent: mine.filter(m => m.tag === k).length }))));
  const list = [mine.length > 0 && ['Go over the game', review, true], kept > 0 && [`Practise ${kept} ${kept === 1 ? 'mistake' : 'mistakes'}`, () => go('review')], [again[0], again[1], !mine.length], ['Back to today', () => go('today')]];
  feedback(won ? 'good' : 'warn', msg, [acc != null && `Your accuracy was ${acc}%.`, change && `Your rating: ${change}.`].filter(Boolean).join(' '));
  buttons(...list);
  if (!pop) return focusPrimary();
  const d = $('over'), close = fn => () => { d.close(); fn(); };
  d.replaceChildren(el('button', { type: 'button', className: 'x', textContent: '✕', ariaLabel: 'Close', onclick: () => d.close() }),
    el('div', { className: 'head ' + (won ? 'won' : '') }, avatar(piece, 'white'), el('h2', { id: 'overTitle', textContent: msg })),
    el('div', { className: 'stats' }, el('div', {}, el('b', { textContent: acc == null ? '–' : acc + '%' }), 'accuracy'), change ? el('div', {}, el('b', { textContent: change }), 'rating') : ''),
    counts(), el('div', { className: 'acts' }, ...list.filter(Boolean).map(([t, fn, primary]) => el('button', { type: 'button', textContent: t, className: primary ? 'primary' : '', onclick: close(fn) }))));
  d.showModal(); d.querySelector('.primary')?.focus();
}

function importForm() {
  screen('Go over an online game', 'On Chess.com or Lichess, open a finished game, choose Share, copy the PGN and paste it here.');
  $('typed').hidden = true; show(new Chess());
  const box = el('textarea', { rows: 8, required: true, spellcheck: false });
  const radio = (v, text, checked) => el('label', {}, el('input', { type: 'radio', name: 'side', value: v, checked }), text);
  const f = el('form', {}, el('label', {}, 'PGN', box), el('fieldset', {}, el('legend', { textContent: 'You played' }), radio('w', 'White', true), radio('b', 'Black')),
    el('button', { className: 'primary', textContent: 'Go over it' }), el('button', { type: 'button', textContent: 'Back', onclick: newGameForm }));
  f.onsubmit = e => {
    e.preventDefault();
    const g = new Chess();
    try { g.loadPgn(box.value.trim()); if (!g.history().length) throw new Error('no moves'); if (g.getHeaders().FEN) throw new Error('custom start'); }
    catch { return feedback('bad', 'That is not a full game', 'Copy the whole PGN text, including the moves, from a normal game of chess.'); }
    goOver(g, f.elements.side.value);
  };
  $('extra').replaceChildren(f);
}
async function goOver(g, side) {
  const t = screen('Going over your game', ''), moves = g.history({ verbose: true }).map(m => ({ uci: m.lan, san: m.san })), h = g.getHeaders(), at = new Chess();
  $('typed').hidden = true;
  const mine = moves.filter((_, i) => (i % 2 ? 'b' : 'w') === side).length; let n = 0;
  try {
    let before = null;
    for (const m of moves) {
      const f = at.fen(), own = at.turn() === side;
      if (own) { $('text').textContent = `Checking your move ${++n} of ${mine}.`; before ??= await engine.analyse(f, { depth: 13, ms: 500 }); }
      at.move(m.uci); show(at, { side: LONG[side], last: m.uci });
      const after = own && !at.isGameOver() ? await engine.analyse(at.fen(), { depth: 13, ms: 500 }) : null;
      if (t !== run) return;
      if (own) { const r = explain(f, m.uci, before, after); Object.assign(m, { tag: r.tag, text: r.text, better: r.better, best: r.best, reply: r.reply, loss: r.loss }); }
      before = null;
    }
  } catch (e) { if (t === run) engineDown(e); return; }
  const elo = +h[side === 'w' ? 'WhiteElo' : 'BlackElo'], won = h.Result === (side === 'w' ? '1-0' : '0-1');
  $('text').textContent = [h.White, h.Black].map((n, i) => n && n !== '?' ? n : ['White', 'Black'][i]).join(' against ');
  let first = true, kept;
  table = { side, opp: { name: h[side === 'w' ? 'Black' : 'White'] || 'Opponent', piece: 'pawn', elo: +h[side === 'w' ? 'BlackElo' : 'WhiteElo'] || 0 }, me: elo || 0 };
  if (table.opp.name === '?') table.opp.name = 'Opponent';
  startGame({ t, fen: START, side, level: 1, moves, label: '', more: [], ended: won ? 'You won this one.' : h.Result === '1/2-1/2' ? 'A draw.' : h.Result === '*' || !h.Result ? 'Game loaded.' : 'You lost this one.',
    over: (_, __, msg, ms, ___, review) => {
      const pop = first;
      if (first) { first = false; log({ g: 1 }); if (elo >= 100) addOnline(elo, h.UTCDate || h.Date); }
      kept ??= keepMistakes(ms, side);
      wrapUp({ won, msg, ms, kept, review, again: ['Go over another', importForm], pop, piece: 'pawn' });
    } });
}
function addOnline(elo, date) {
  const m = /^(\d{4})\.(\d\d)\.(\d\d)$/.exec(date || ''), day = m ? Date.UTC(m[1], m[2] - 1, m[3]) / 864e5 : now();
  store.set('online', [...store.get('online', []).filter(([d]) => d !== day), [day, elo]].sort((a, b) => a[0] - b[0]));
}

/* ---------- account ---------- */
const ACCOUNT_SAYS = { saving: 'Saving your progress.', saved: 'Your progress is saved to your account.', offline: 'Your account can\u2019t be reached right now. Your progress is safe in this browser and will be saved when it can.', expired: 'You have been signed out. Sign in again to keep saving.' };
function showAccount() { const n = $('accountNote'); if (n) n.textContent = ACCOUNT_SAYS[account.status] || ''; if (!!$('signIn') === !!account.session && $('accountCard')) $('accountCard').replaceWith(accountCard()); }
function accountCard() {
  const note = el('p', { id: 'accountNote', role: 'status', textContent: ACCOUNT_SAYS[account.status] || '' }), card = (...kids) => el('section', { className: 'card', id: 'accountCard' }, el('h2', { textContent: 'Account' }), ...kids);
  if (account.session) return card(el('p', { className: 'fine', textContent: `Signed in as ${account.session.email}` }), note, el('div', { className: 'row' }, el('button', { type: 'button', textContent: 'Save now', onclick: sync }), el('button', { type: 'button', textContent: 'Sign out', onclick: () => account.signOut() })));
  const email = el('input', { type: 'email', required: true, autocomplete: 'username' }), pass = el('input', { type: 'password', required: true, autocomplete: 'current-password' }), go = el('button', { className: 'primary', textContent: 'Sign in' });
  return card(el('p', { textContent: 'Sign in to keep your progress in your account and pick it up on any device. What you have done in this browser comes with you.' }), note,
    el('form', { id: 'signIn', onsubmit: async e => {
      e.preventDefault(); go.disabled = true; note.textContent = 'Signing in.';
      try { if (await account.signIn(email.value.trim(), pass.value)) location.reload(); }
      catch (x) { console.error(x); note.textContent = x.refused ? 'That email and password don\u2019t match.' : 'Your account can\u2019t be reached right now. Try again in a moment.'; go.disabled = false; }
    } }, el('label', {}, 'Email', email), el('label', {}, 'Password', pass), go));
}

/* ---------- progress ---------- */
function progressPage() {
  const online = store.get('online', []), days = Object.keys(hist).map(Number).sort((a, b) => a - b), sum = k => days.reduce((n, d) => n + (hist[d][k] || 0), 0);
  const series = [
    { name: 'Puzzles', cls: 's1', pts: days.map(d => [d, hist[d].pr]) },
    { name: 'Rated games', cls: 's2', pts: days.map(d => [d, hist[d].gr]) },
    { name: 'Online', cls: 's3', pts: online },
  ];
  const tile = (v, name) => el('div', {}, el('b', { textContent: v }), el('span', { textContent: name }));
  const weak = Object.entries(themes).filter(([, [, n]]) => n >= 5).map(([k, [ok, n]]) => [k, ok / n, n]).sort((a, b) => a[1] - b[1]);
  const elo = el('input', { type: 'number', min: 100, max: 3500, required: true, inputMode: 'numeric' });
  const add = el('form', { className: 'row', onsubmit: e => { e.preventDefault(); addOnline(+elo.value); progressPage(); } }, el('label', { className: 'row' }, 'Your Chess.com or Lichess rating today', elo), el('button', { textContent: 'Save' }));
  const file = el('input', { type: 'file', accept: '.json,application/json', hidden: true, onchange: () => restore(file.files[0]) }), note = el('p', { role: 'status', id: 'backupNote' });
  page(
    el('h1', { textContent: 'Progress' }),
    el('div', { id: 'tiles' }, tile(rating.puzzle, 'puzzle rating'), tile(rating.play, 'playing rating'), tile(online.at(-1)?.[1] ?? '–', 'online rating'), tile(P.streak(hist, now()), 'days in a row'), tile(sum('p'), 'puzzles tried'), tile(sum('g'), 'games')),
    el('section', { className: 'card' }, el('h2', { textContent: 'Your ratings against the 60-day target' }), chart(series)),
    el('section', { className: 'card' }, el('p', { textContent: 'Your online rating is the one that counts. The other two are estimates from this app, useful for seeing which way you are heading.' }), add),
    weak.length > 0 && el('section', { className: 'card' }, el('h2', { textContent: 'Puzzles solved first time, weakest first' }), el('ul', { id: 'weak' }, ...weak.map(([k, r, n]) => el('li', {}, el('span', { textContent: THEMES[k] }), el('span', { textContent: `${Math.round(r * 100)}% of ${n}` }), el('button', { type: 'button', textContent: 'Practise', ariaLabel: 'Practise ' + THEMES[k], onclick: () => { theme = k; go('puzzles'); } }))))),
    account && accountCard(),
    el('section', { className: 'card' }, el('h2', { textContent: 'Backup' }), el('p', { textContent: account ? 'You can also keep your own copy as a file.' : 'Your progress lives only in this browser. Save a copy now and then, or to move to another device.' }),
      el('div', { className: 'row' }, el('button', { type: 'button', textContent: 'Save a copy', onclick: backup }), el('button', { type: 'button', textContent: 'Load a copy', onclick: () => file.click() }), file), note),
    el('p', { className: 'fine' }, 'Chess Accel is free software under the GPL. ', el('a', { href: 'https://github.com/freesh11/chessaccel', textContent: 'Source code' }), '. It runs ', el('a', { href: 'https://github.com/nmrugg/stockfish.js/tree/v19.0.2', textContent: 'Stockfish.js 19.0.2' }), ', and uses Chessground and chess.js.'),
  );
}
function svg(tag, attrs, text) { const n = document.createElementNS('http://www.w3.org/2000/svg', tag); for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, v); if (text != null) n.textContent = text; return n; }
function chart(series) {
  const W = 720, H = 300, small = innerWidth <= 860, L = small ? 68 : 44, R = small ? 136 : 92, T = 14, B = 28, from = start ?? now(), end = Math.max(from + P.DAYS, now()), lo = Math.min(from, ...series.flatMap(s => s.pts.map(p => p[0])));
  const top = Math.max(1600, ...series.flatMap(s => s.pts.map(p => p[1] + 100)));
  const x = d => L + (W - L - R) * (d - lo) / (end - lo), y = r => H - B - (H - T - B) * r / top;
  const s = svg('svg', { viewBox: `0 0 ${W} ${H}`, role: 'img', 'aria-label': 'Ratings over time. The same numbers are in the table below.' });
  for (let r = 0; r <= top; r += 500) s.append(svg('line', { class: 'grid', x1: L, x2: W - R, y1: y(r), y2: y(r) }), svg('text', { x: L - 8, y: y(r) + 4, 'text-anchor': 'end' }, r.toLocaleString()));
  for (const d of [from, from + 30, from + 60]) s.append(svg('text', { x: x(d), y: H - 6, 'text-anchor': 'middle' }, P.dayLabel(d)));
  s.append(svg('line', { class: 'aim', x1: x(from), y1: y(P.FROM), x2: x(from + P.DAYS), y2: y(P.GOAL) }), svg('text', { x: x(from + P.DAYS) + 8, y: y(P.GOAL) + 4 }, 'Target 1,500'));
  const used = series.filter(q => q.pts.length);
  for (const q of used) {
    s.append(svg('polyline', { class: q.cls, points: q.pts.map(([d, r]) => `${x(d)},${y(r)}`).join(' ') }));
    const [d, r] = q.pts.at(-1); s.append(svg('circle', { class: q.cls, cx: x(d), cy: y(r), r: 5 }));
  }
  let above = Infinity; // names at the line ends, pushed up when they would overlap
  for (const q of [...used].sort((a, b) => a.pts.at(-1)[1] - b.pts.at(-1)[1])) {
    const [d, r] = q.pts.at(-1); above = Math.min(y(r) + 4, above - (small ? 24 : 15));
    s.append(svg('text', { x: x(d) + 10, y: above }, q.name));
  }
  const all = [...new Set(used.flatMap(q => q.pts.map(p => p[0])))].sort((a, b) => a - b), at = (q, d) => q.pts.find(p => p[0] === d)?.[1];
  const tip = el('p', { className: 'tip', textContent: all.length ? 'Point at the chart to read a day.' : 'Your lines appear after your first puzzle or game.' }), cross = svg('line', { class: 'cross', y1: T, y2: H - B, visibility: 'hidden' });
  s.append(cross);
  s.addEventListener('pointermove', e => {
    if (!all.length) return;
    const box = s.getBoundingClientRect(), px = (e.clientX - box.left) * W / box.width, d = all.reduce((a, b) => Math.abs(x(b) - px) < Math.abs(x(a) - px) ? b : a);
    cross.setAttribute('x1', x(d)); cross.setAttribute('x2', x(d)); cross.setAttribute('visibility', 'visible');
    tip.textContent = [P.dayLabel(d), ...used.filter(q => at(q, d)).map(q => `${q.name} ${at(q, d)}`), `Target ${P.target(d - from)}`].join(', ');
  });
  const legend = el('ul', { className: 'legend' }, ...series.map(q => el('li', { className: q.cls, textContent: q.name })), el('li', { className: 'aim', textContent: 'Target' }));
  const row = (tag, cells) => el('tr', {}, ...cells.map(c => el(tag, { textContent: c })));
  const table = all.length > 0 && el('details', {}, el('summary', { textContent: 'Show as a table' }), el('table', {}, el('thead', {}, row('th', ['Day', ...series.map(q => q.name), 'Target'])), el('tbody', {}, ...all.map(d => row('td', [P.dayLabel(d), ...series.map(q => at(q, d) ?? '–'), P.target(d - from)])))));
  return el('div', { id: 'chart' }, legend, s, tip, ...(table ? [table] : []));
}
function backup() {
  const url = URL.createObjectURL(new Blob([JSON.stringify({ chessaccel: 1, ...saved() })], { type: 'application/json' }));
  el('a', { href: url, download: `chessaccel-${new Date().toISOString().slice(0, 10)}.json` }).click();
  setTimeout(() => URL.revokeObjectURL(url), 1e4);
}
async function restore(file) {
  try {
    const d = JSON.parse(await file.text());
    if (d.chessaccel !== 1 || !Array.isArray(d.deck ?? []) || !Array.isArray(d.done ?? [])) throw new Error('wrong file');
    for (const k of KEYS) d[k] == null ? localStorage.removeItem('chessaccel:' + k) : store.set(k, d[k]);
    location.reload();
  } catch (e) { console.error(e); $('backupNote').textContent = 'That file is not a Chess Accel copy. Nothing was changed.'; }
}

route();
sync();
addEventListener('online', sync);
document.addEventListener('visibilitychange', () => { if (!document.hidden) sync(); });
