import { Chess } from '../vendor/chess.js';
import { winPct } from './engine.js';
export const NAME = { p: 'pawn', n: 'knight', b: 'bishop', r: 'rook', q: 'queen', k: 'king' };
const VAL = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 };
const san = (fen, uci) => new Chess(fen).move(uci);

// Material won (+) or lost (-) by the side to move over the first plies of a line, stopping after an even exchange.
function swing(fen, pv, plies = 6) {
  const g = new Chess(fen); let s = 0;
  for (const [i, u] of pv.slice(0, plies).entries()) {
    const m = g.move(u), v = (m.captured ? VAL[m.captured] : 0) + (m.promotion ? VAL[m.promotion] - 1 : 0);
    s += i % 2 ? -v : v;
  }
  return s;
}
// What a move does, in words.
export function describe(fen, uci) {
  const g = new Chess(fen), m = g.move(uci), out = [];
  if (g.isCheckmate()) return 'is checkmate';
  if (m.captured) out.push(`takes the ${NAME[m.captured]} on ${m.to}`);
  if (m.promotion) out.push(`promotes to a ${NAME[m.promotion]}`);
  if (m.san.startsWith('O-O')) out.push('gets your king safe');
  if (g.isCheck()) out.push('gives check');
  if (!out.length) {
    const hits = g.isCheck() ? [] : attacks(g.fen(), m.to, m.color).filter(p => VAL[p.type] > VAL[m.piece] || !g.attackers(p.square, p.color).length).filter(p => p.type !== 'k');
    if (hits.length) out.push(`attacks the ${NAME[hits[0].type]} on ${hits[0].square}`);
    else if ('nb'.includes(m.piece) && m.from[1] === (m.color === 'w' ? '1' : '8')) out.push(`brings out your ${NAME[m.piece]}`);
    else if (m.piece === 'p' && 'de'.includes(m.to[0]) && '45'.includes(m.to[1])) out.push('takes space in the centre');
  }
  return out.join(' and ');
}
function attacks(fen, sq, color) {
  const g = new Chess(fen);
  return g.board().flat().filter(p => p && p.color !== color && g.attackers(p.square, color).includes(sq));
}
export function verdict(fen, line) { // plain words, White's view
  const w = fen.split(' ')[1] === 'w' ? winPct(line) : 100 - winPct(line);
  if (line.mate != null) return `${w > 50 ? 'White' : 'Black'} has a forced mate`;
  const d = Math.abs(w - 50), who = w > 50 ? 'White' : 'Black';
  return d < 5 ? 'About even' : d < 15 ? `${who} is a little better` : d < 35 ? `${who} is clearly better` : `${who} is winning`;
}
// before/after are analyse() results for the position before and after the player's move.
export function explain(fen, uci, before, after) {
  const g = new Chess(fen), m = g.move(uci), best = before.best;
  if (g.isCheckmate()) return { tag: 'best', loss: 0, text: 'Checkmate. Well played!' };
  if (g.isGameOver()) return { tag: winPct(before.lines[0]) > 70 ? 'blunder' : 'good', loss: Math.max(0, winPct(before.lines[0]) - 50), text: 'That ends the game in a draw.' };
  const b = before.lines[0], a = after.lines[0], loss = Math.max(0, winPct(b) - (100 - winPct(a)));
  const isBest = best === m.lan;
  const tag = isBest ? 'best' : loss < 5 ? 'good' : loss < 10 ? 'inaccuracy' : loss < 15 ? 'mistake' : 'blunder';
  const did = describe(fen, uci);
  if (tag === 'best' || tag === 'good') return { tag, loss, text: `${m.san} ${tag === 'best' ? 'is the best move' : 'is a good move'}.${did && did !== 'is checkmate' ? ` It ${did}.` : ''}` };
  const reply = san(g.fen(), after.best), won = swing(g.fen(), a.pv), parts = [];
  if (a.mate > 0) parts.push(`${m.san} lets your opponent force checkmate${a.mate === 1 ? ` with ${reply.san}` : ` in ${a.mate}, starting with ${reply.san}`}.`);
  else if (reply.captured && won >= 1) parts.push(`${m.san} allows ${reply.san}, and you lose ${reply.captured === 'p' || won < VAL[reply.captured] ? 'material' : `your ${NAME[reply.captured]}`}.`);
  else if (won >= 2) parts.push(`${m.san} runs into ${reply.san}, which wins material.`);
  else if (b.mate > 0) parts.push(`You had a forced checkmate${b.mate === 1 ? '' : ` in ${b.mate}`}.`);
  else if (swing(fen, b.pv) >= 2) parts.push(`${m.san} misses a chance to win material.`);
  else {
    const r = describe(g.fen(), reply.lan);
    parts.push(`${m.san} gives your opponent an easier game. The likely reply is ${reply.san}${/^(takes|attacks|gives|promotes)/.test(r) ? `, which ${r}` : ''}.`);
  }
  const bs = san(fen, best), why = describe(fen, best);
  const better = `Better was ${bs.san}${why ? `, which ${why}` : ''}.`;
  return { tag, loss, text: parts.join(' '), better, best, reply: reply.lan };
}
