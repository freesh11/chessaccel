// One Stockfish worker; searches run strictly one after another.
export class Engine {
  constructor(worker) {
    this.w = worker; this.tail = Promise.resolve(); this.onLine = null;
    this.failed = new Promise((_, rej) => { worker.onerror = e => rej(new Error(e.message || 'Stockfish could not start')); });
    this.failed.catch(() => {});
    worker.onmessage = e => { for (const l of String(e.data).split('\n')) this.onLine?.(l); };
    this.ready = this.#run(['uci'], 'uciok');
  }
  #run(cmds, until, each) {
    const job = () => Promise.race([this.failed, new Promise(res => {
      this.onLine = l => { each?.(l); if (l.startsWith(until)) { this.onLine = null; res(l); } };
      for (const c of cmds) this.w.postMessage(c);
    })]);
    const p = this.tail.then(job);
    this.tail = p.catch(() => {});
    return p;
  }
  // Returns {best, lines:[{cp, mate, pv}]}; scores are from the side to move's view.
  async analyse(fen, { depth = 14, ms = 1500, multipv = 1, elo = 0 } = {}) {
    const lines = [];
    const best = await this.#run([
      `setoption name MultiPV value ${multipv}`,
      `setoption name UCI_LimitStrength value ${!!elo}`,
      ...(elo ? [`setoption name UCI_Elo value ${elo}`] : []),
      `position fen ${fen}`, `go depth ${depth} movetime ${ms}`,
    ], 'bestmove', l => {
      const m = l.match(/ multipv (\d+) .*?score (cp|mate) (-?\d+)(?! \w*bound).*? pv (.+)/);
      if (m) lines[m[1] - 1] = { cp: m[2] === 'cp' ? +m[3] : null, mate: m[2] === 'mate' ? +m[3] : null, pv: m[4].trim().split(' ') };
    });
    return { best: best.split(' ')[1], lines: lines.filter(Boolean) };
  }
}

// Ratings are estimates: noise was matched to typical centipawn loss at each rating, so read them as "about".
export const LEVELS = [
  { name: 'Pip', piece: 'pawn', elo: 250, noise: 2500 }, { name: 'Wren', piece: 'pawn', elo: 400, noise: 1500 }, { name: 'Otto', piece: 'pawn', elo: 550, noise: 1000 },
  { name: 'Nell', piece: 'knight', elo: 700, noise: 700 }, { name: 'Hugo', piece: 'knight', elo: 850, noise: 500 }, { name: 'Mira', piece: 'knight', elo: 1000, noise: 350 },
  { name: 'Felix', piece: 'bishop', elo: 1150, noise: 250 }, { name: 'Ida', piece: 'bishop', elo: 1300, noise: 170 }, { name: 'Rune', piece: 'rook', elo: 1500, noise: 100 },
  { name: 'Vera', piece: 'rook', elo: 1700, noise: 50 }, { name: 'Anders', piece: 'queen', elo: 2000, uci: 1700 }, { name: 'Stockfish', piece: 'king', elo: 3000 },
];
export const levelName = i => i === LEVELS.length ? 'Stockfish, full strength' : `${LEVELS[i - 1].name}, about ${LEVELS[i - 1].elo}`;
// Stockfish's own limiter bottoms out at 1320, so easier levels pick loosely among its candidate moves.
export async function pickMove(engine, fen, level, rnd = Math.random) {
  const L = LEVELS[level - 1];
  if (!L.noise) return (await engine.analyse(fen, { depth: 16, ms: 700, elo: L.uci })).best;
  const { lines, best } = await engine.analyse(fen, { depth: 5, ms: 500, multipv: 30 });
  if (!lines.length) return best;
  const val = l => Math.max(-1500, Math.min(1500, score(l))) + (l.mate === 1 ? 400 : 0) - L.noise * -Math.log(1 - rnd());
  return lines.map(l => [val(l), l.pv[0]]).sort((a, b) => b[0] - a[0])[0][1];
}
export const score = l => l.mate == null ? l.cp : l.mate > 0 ? 10000 - l.mate : -10000 - l.mate;
// Win chance in percent, using Lichess's published curve.
export const winPct = l => l.mate != null ? (l.mate > 0 ? 100 : 0) : 50 + 50 * (2 / (1 + Math.exp(-0.00368208 * l.cp)) - 1);
// Lichess's published accuracy curve, averaged over your moves. loss is win chance given up, in percent.
export const accuracy = losses => losses.length ? Math.round(losses.reduce((n, l) => n + Math.max(0, Math.min(100, 103.1668 * Math.exp(-0.04354 * l) - 3.1669)), 0) / losses.length) : null;
