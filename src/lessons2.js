// The second half of the course, roughly 800 to 1500. Same step types as lessons.js.
const START = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
const AFTER_E4 = 'rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq - 0 1';
const info = (fen, text, o = {}) => ({ t: 'info', fen, text, ...o });
const line = (fen, moves, text, o = {}) => ({ t: 'line', fen, line: moves, text, ...o });
const play = (fen, goal, text, o = {}) => ({ t: 'play', fen, goal, text, ...o });

export const MORE_UNITS = [
  { name: 'Sharper tactics', lessons: [
    { id: 'patterns', name: 'Mating patterns to know by heart', steps: [
      info('6k1/5ppp/8/8/8/3Q4/2B2PPP/6K1 w - - 0 1', 'Strong players do not work out most checkmates. They recognise the shape. Here are five shapes that come up in real games.', { arrows: ['c2h7'] }),
      line('5rk1/5ppp/8/8/8/3Q4/2B2PPP/6K1 w - - 0 1', ['Qxh7#'], 'Queen and bishop on one diagonal, pointing at h7. The queen goes in front. Checkmate in one.'),
      line('7k/1R6/5N2/8/8/8/8/6K1 w - - 0 1', ['Rh7#'], 'A knight on f6 guards g8 and h7 together. Finish with the rook.'),
      line('5r2/4Nppk/8/8/8/4R3/5PPP/6K1 w - - 0 1', ['Rh3#'], 'The knight on e7 takes away g8 and g6. Bring the rook to the open edge.'),
      line('4kb1r/5ppp/8/6B1/8/8/8/3R2K1 w - - 0 1', ['Rd8#'], 'The king never left the centre. The bishop guards e7 and protects your rook.'),
      line('2kr4/3p4/p1p5/8/5B2/8/4B3/6K1 w - - 0 1', ['Bxa6#'], 'Two bishops cross their diagonals around a king castled on the queen\u2019s side.'),
    ] },
    { id: 'backrank', name: 'Back-rank combinations', steps: [
      info('3r2k1/2q2ppp/8/8/8/4Q3/5PPP/3RR1K1 w - - 0 1', 'Black\u2019s king has no escape square. When you see that, check every way to reach the back row, even ones that look like they lose a piece.', { marks: ['f7', 'g7', 'h7'] }),
      line('3r2k1/2q2ppp/8/8/8/4Q3/5PPP/3RR1K1 w - - 0 1', ['Qe8+', 'Rxe8', 'Rxe8#'], 'Mate in two. Give up something big.'),
      line('3q2k1/5ppp/8/8/3r4/8/2Q2PPP/3R2K1 w - - 0 1', ['Rxd4', 'Qxd4', 'Qc8+', 'Qd8', 'Qxd8#'], 'The rook on d4 is protected by the queen. Is it really?', { say: ['The queen left the back row to take. Use it.', 'One more.'] }),
      line('6k1/5ppp/8/8/8/8/r4PPP/1R4K1 w - - 0 1', ['Rb8#'], 'This works against you as well, so make a flight square early. For now, punish Black for forgetting.'),
    ] },
    { id: 'trapped', name: 'Trapping pieces', steps: [
      info('6k1/pp3ppp/8/8/8/8/bPP2PPP/2K5 w - - 0 1', 'A piece with no safe square is as good as lost, even if nothing attacks it yet. This bishop grabbed a pawn on a2. Look at its way out.', { marks: ['a2'], arrows: ['a2b3'] }),
      line('6k1/pp3ppp/8/8/8/8/bPP2PPP/2K5 w - - 0 1', ['b3', 'a5', 'Kb2', 'a4', 'Kxa2'], 'Shut the door first. Then go and collect it.', { book: true, say: ['It cannot leave. Now attack it.', 'Take it.'] }),
      info('r1bqkbnr/1ppp1ppp/p1n5/4p3/B3P3/5N2/PPPP1PPP/RNBQK2R b KQkq - 1 4', 'Queens get trapped too, usually after grabbing pawns early. Before a piece goes deep into enemy territory, find its way home.', { side: 'white' }),
    ] },
    { id: 'greek', name: 'The bishop sacrifice on h7', steps: [
      info('rnbq1rk1/pppn1ppp/4p3/3pP3/1b1P4/2NB1N2/PPP2PPP/R1BQK2R w KQ - 0 1', 'You need three things: a bishop aimed at h7, a knight that can reach g5, and a queen that can reach h5. It also matters that no black knight can reach f6.', { arrows: ['d3h7', 'f3g5', 'd1h5'] }),
      line('rnbq1rk1/pppn1ppp/4p3/3pP3/1b1P4/2NB1N2/PPP2PPP/R1BQK2R w KQ - 0 1', ['Bxh7+', 'Kxh7', 'Ng5+', 'Kg8', 'Qh5'], 'All three are there. Start the attack.', { book: true, say: ['Now the knight, with check.', 'Bring the queen. The threat is mate on h7.'] }),
      info('rnbqr1k1/pppn1pp1/4p3/3pP1NQ/1b1P4/2N5/PPP2PPP/R1B1K2R w KQ - 2 4', 'Black\u2019s king is alone and White is winning. In your own games, count the attackers near the king first. Three attackers against one defender is usually enough.', { arrows: ['h5f7', 'h5h7'] }),
    ] },
  ] },
  { name: 'Openings you will meet', lessons: [
    { id: 'e5-black', name: 'Black: answering the king pawn', steps: [
      line(AFTER_E4, ['e5', 'Nf3', 'Nc6', 'Bc4', 'Bc5', 'c3', 'Nf6', 'd3', 'd6', 'O-O', 'O-O'], 'White opened with e4. Take your share of the centre.', { book: true, say: [
        'White attacks e5. Protect it with a knight.', 'Bring your bishop to its best diagonal.', 'Attack e4 with your other knight.', 'Support the centre and open your other bishop.', 'Get your king safe.',
      ] }),
    ] },
    { id: 'ng5', name: 'Black: stopping the f7 knight attack', steps: [
      info('r1bqkb1r/pppp1ppp/2n2n2/4p1N1/2B1P3/8/PPPP1PPP/RNBQK2R b KQkq - 5 4', 'White moved the same knight twice to gang up on f7. It is a real threat, and you cannot protect f7 a second time.', { arrows: ['g5f7', 'c4f7'], side: 'black' }),
      line('r1bqkb1r/pppp1ppp/2n2n2/4p1N1/2B1P3/8/PPPP1PPP/RNBQK2R b KQkq - 5 4', ['d5', 'exd5', 'Na5', 'Bb5+', 'c6', 'dxc6', 'bxc6'], 'Block the bishop with a pawn in the centre.', { book: true, say: [
        'Do not take back with the knight. That walks into a sacrifice on f7. Hit the bishop instead.', 'Block, and offer another pawn to gain time.', 'Take back. You are a pawn down, but you will chase both white pieces.',
      ] }),
      line('r1bqkb1r/ppp2ppp/2n5/3np1N1/2B5/8/PPPP1PPP/RNBQK2R w KQkq - 0 6', ['Nxf7', 'Kxf7', 'Qf3+', 'Ke6', 'Nc3'], 'And this is why. You are White, and Black did take with the knight. Sacrifice on f7.', { book: true, say: ['Check, and attack the knight on d5 again.', 'The king is stuck in the open. Add another attacker to d5.'] }),
    ] },
    { id: 'sicilian', name: 'White: against the Sicilian', steps: [
      line(START, ['e4', 'c5', 'c3', 'Nf6', 'e5', 'Nd5', 'd4', 'cxd4', 'Nf3', 'Nc6', 'cxd4'], 'Black\u2019s most popular reply is the c-pawn. This plan avoids most of the theory. Start as usual.', { book: true, say: [
        'Prepare to put two pawns in the centre.', 'Black hits e4. Push past and chase the knight.', 'Now build your centre.', 'Do not rush to take back. Develop first.', 'Take back with the pawn.',
      ] }),
    ] },
    { id: 'french-caro', name: 'White: against the French and Caro-Kann', steps: [
      line(START, ['e4', 'e6', 'd4', 'd5', 'exd5', 'exd5', 'Nf3', 'Nf6', 'Bd3'], 'The French starts with the pawn to e6. Trade in the centre and get your pieces out.', { book: true, say: ['Take the whole centre.', 'Trade pawns to keep it simple.', 'Bring out a knight.', 'Now the bishop, and castle next.'] }),
      line(START, ['e4', 'c6', 'd4', 'd5', 'exd5', 'cxd5', 'Bd3', 'Nc6', 'c3', 'Nf6', 'Bf4'], 'The Caro-Kann starts with the pawn to c6. The same trade works.', { book: true, say: ['Take the centre.', 'Trade.', 'Bishop to d3, which stops Black\u2019s bishop from taking f5.', 'Back up your d4 pawn.', 'And the other bishop.'] }),
    ] },
    { id: 'scandi', name: 'White: against the early queen', steps: [
      line(START, ['e4', 'd5', 'exd5', 'Qxd5', 'Nc3', 'Qa5', 'd4', 'Nf6', 'Nf3'], 'Some players answer e4 with the d-pawn straight away.', { book: true, say: ['Take it.', 'The queen is out early. Attack her while bringing out a piece.', 'You gained a move. Take the centre with it.', 'Keep developing.'] }),
    ] },
  ] },
  { name: 'Endgames that win points', lessons: [
    { id: 'square', name: 'Can the king catch the pawn?', steps: [
      info('8/8/8/P3k3/8/8/8/K7 w - - 0 1', 'Picture a square whose side is the pawn\u2019s path to the last row, here a5 to a8 and across to d8. If it is Black\u2019s move and his king can step into that square, he catches the pawn. Here it is your move.', { marks: ['a5', 'a8', 'd8', 'd5'] }),
      line('8/8/8/P3k3/8/8/8/K7 w - - 0 1', ['a6', 'Kd6', 'a7', 'Kc7', 'a8=Q'], 'Run now, before the king steps into the square.'),
      line('8/8/8/8/P4k2/8/8/K7 b - - 0 1', ['Ke5|Ke4', 'a5', 'Kd6|Kd5', 'a6', 'Kc7|Kc6', 'a7', 'Kb7'], 'You are Black and it is your move. Step into the square and catch the pawn.', { say: ['Keep going.', 'Closer.', 'Cut it off.'] }),
    ] },
    { id: 'passed', name: 'Making a passed pawn', steps: [
      info('8/8/1p1k4/8/PP1K4/8/8/8 w - - 0 1', 'A passed pawn has no enemy pawn in front of it or beside its path. In endgames it is often worth more than a piece, because someone has to stop it.', { arrows: ['a4a5'] }),
      line('7k/ppp5/8/PPP5/8/8/8/7K w - - 0 1', ['b6', 'axb6', 'c6', 'bxc6', 'a6'], 'Three against three, and White is closer to promoting. Give up two pawns to get one through.', { book: true, say: ['Now the other side.', 'Nothing can stop this one.'] }),
    ] },
    { id: 'trade', name: 'Trading when you are ahead', steps: [
      info('3r2k1/5pp1/7p/8/8/2B5/5PPP/3R2K1 w - - 0 1', 'You are a bishop up. Every trade of equal pieces makes that bishop count for more. Trade pieces when ahead and pawns when behind.'),
      line('3r2k1/5pp1/7p/8/8/2B5/5PPP/3R2K1 w - - 0 1', ['Rxd8+'], 'Make the trade.', { book: true }),
      play('4k3/pp3ppp/8/8/8/8/PP3PPP/R3K3 w Q - 0 1', 'mate', 'Win this with a whole extra rook. Bring your king up, win pawns, promote, and mate.', { level: 7 }),
    ] },
    { id: 'lucena', name: 'Rook endings: building a bridge', steps: [
      info('1K1k4/1P6/8/8/8/8/r7/2R5 w - - 0 1', 'The most useful winning position in rook endings. Your pawn is one step from promoting, but your own king is in the way. You need shelter from the checks when he steps out.', { arrows: ['c1d1', 'd1d4'] }),
      line('1K1k4/1P6/8/8/8/8/r7/2R5 w - - 0 1', ['Rd1+', 'Ke7', 'Rd4', 'Ra1', 'Kc7', 'Rc1+', 'Kb6', 'Rb1+', 'Kc6', 'Rc1+', 'Kb5', 'Rb1+', 'Rb4'], 'First, push the black king further away.', { book: true, say: ['Now the key move: rook to the fourth row. You will see why.', 'Step out.', 'Stay beside your pawn.', 'Work your way down.', 'Down once more.', 'Here is the bridge. Block with the rook, and the pawn promotes.'] }),
    ] },
    { id: 'philidor', name: 'Rook endings: holding the draw', steps: [
      info('4k3/R7/6r1/3KP3/8/8/8/8 b - - 0 1', 'You are Black and a pawn down. Keep your rook on the row in front of the pawn, so the white king cannot come forward.', { side: 'black', marks: ['a6', 'b6', 'c6', 'd6', 'e6', 'f6', 'g6', 'h6'] }),
      line('4k3/R7/6r1/3KP3/8/8/8/8 b - - 0 1', ['Rh6|Rb6', 'e6', 'Rh1|Rb1', 'Kd6', 'Rd1+'], 'Just wait along that row.', { book: true, say: ['The pawn moved up, so the king has lost his shelter. Go far behind him.', 'Now check from behind, and keep checking.'] }),
      play('4k3/R7/6r1/3KP3/8/8/8/8 b - - 0 1', 'draw', 'Hold it against full-strength Stockfish.', { side: 'black' }),
    ] },
  ] },
  { name: 'Plans and good habits', lessons: [
    { id: 'outpost', name: 'Strong squares and open files', steps: [
      info('2rr2k1/pp3ppp/3p4/4p3/4P3/2N5/PPP2PPP/3R1RK1 w - - 0 1', 'No black pawn can ever attack d5. A square like that is called an outpost, and it is the best home for a knight.', { marks: ['d5'] }),
      line('2rr2k1/pp3ppp/3p4/4p3/4P3/2N5/PPP2PPP/3R1RK1 w - - 0 1', ['Nd5'], 'Take the square.', { book: true }),
      line('r5k1/pp3ppp/8/8/8/8/PP3PPP/3R2K1 w - - 0 1', ['Rd7'], 'Rooks love the seventh row, where the pawns still stand. Go there.', { book: true }),
      info('6k1/pp3ppp/2p1b3/3p4/3P4/2PB4/PP3PPP/6K1 w - - 0 1', 'Bishops want open diagonals. Black\u2019s bishop is blocked by its own pawns, while yours is free. Put your pawns on the opposite colour from your bishop.', { arrows: ['d3h7', 'd3a6'] }),
    ] },
    { id: 'attack', name: 'Attacking a castled king', steps: [
      info('r2q1rk1/pp1bppbp/2np1np1/8/3NP3/2N1BP2/PPPQ2PP/2KR1B1R w - - 5 9', 'The kings are on opposite sides, so you can throw your pawns at his without weakening your own. Whoever is faster usually wins.', { arrows: ['h2h4', 'h4h5', 'e3h6'] }),
      line('r2q1rk1/pp1bppbp/2np1np1/8/3NP3/2N1BP2/PPPQ2PP/2KR1B1R w - - 5 9', ['h4|g4'], 'Start the pawn storm.', { book: true }),
      info('r1bq1rk1/ppp2ppp/2np1n2/2b1p3/2B1P3/2NP1N2/PPP2PPP/R1BQ1RK1 w - - 0 7', 'When both kings are on the same side, be careful. Pushing the pawns in front of your own king opens him up too. Attack with pieces instead.', { marks: ['f2', 'g2', 'h2'] }),
    ] },
    { id: 'online', name: 'Playing people online', steps: [
      info(START, 'Your real rating only moves when you play people. Play slow games, 10 minutes or longer each. In fast games you repeat your habits, good and bad, instead of building new ones.'),
      info('r4rk1/ppp2ppp/8/8/6nq/5N2/PPP2PPP/R2Q1RK1 w - - 0 1', 'Before you let go of a piece, picture it on its new square and ask what can take it. This one habit removes more losses under 1000 than any opening.'),
      info(START, 'Stop after two losses in a row. After each game, open the Play page here and paste it in. Your mistakes become exercises, so you stop repeating them.'),
      play(START, 'finish', 'Finish with a full game against an opponent of about 1000. Use the checklist on every move.', { level: 6 }),
    ] },
  ] },
];
