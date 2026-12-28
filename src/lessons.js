// Step types:
//  info   read and continue                     {fen, text, arrows?, marks?}
//  find   click the named square                {squares}
//  stars  move one side's piece onto each star  {fen, stars}
//  line   play the right move(s)                {fen, line:[user, reply, user...], say?}
//         'A|B' accepts either; free:true skips the "is it best?" check in test.mjs; book:true = opening theory
//  play   play it out against Stockfish         {fen, goal:'mate'|'draw'|'finish', level?}
const START = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
const info = (fen, text, o = {}) => ({ t: 'info', fen, text, ...o });
const stars = (fen, list, text) => ({ t: 'stars', fen, stars: list, text });
const line = (fen, moves, text, o = {}) => ({ t: 'line', fen, line: moves, text, ...o });
const play = (fen, goal, text, o = {}) => ({ t: 'play', fen, goal, text, ...o });

import { MORE_UNITS } from './lessons2.js';
export const UNITS = [
  { name: 'How the pieces move', lessons: [
    { id: 'board', name: 'The board and the goal', steps: [
      info(START, 'White and Black take turns, one move each, and White always goes first. You win by trapping the enemy king so it cannot escape. That is called checkmate.', { marks: ['e1', 'e8'] }),
      info(START, 'Every square has a name: its letter along the bottom, then its number up the side. The marked square is e4. Names let you read and write down moves.', { marks: ['e4'], arrows: ['e1e4', 'a4e4'] }),
      { t: 'find', fen: '8/8/8/8/8/8/8/8 w - - 0 1', squares: ['e4', 'c6', 'g3', 'b7'], text: 'Your turn. Click the square I name.' },
    ] },
    { id: 'rook', name: 'The rook', steps: [
      info('8/8/8/8/3R4/8/8/8 w - - 0 1', 'The rook moves in straight lines, any distance: up, down, left or right.', { arrows: ['d4d8', 'd4d1', 'd4a4', 'd4h4'] }),
      stars('8/8/8/8/8/8/8/R7 w - - 0 1', ['a6', 'f6'], 'Move the rook onto both stars. Two moves is enough.'),
      info('8/8/3p4/8/3R1P2/8/8/8 w - - 0 1', 'Pieces cannot jump over each other. This rook is stopped by its own pawn on f4. It can capture the black pawn on d6 by landing on it, but it cannot go past.', { arrows: ['d4d6', 'd4e4'] }),
      stars('8/8/2p5/8/8/2R4p/8/8 w - - 0 1', ['c6', 'h3'], 'Capture both black pawns.'),
    ] },
    { id: 'bishop', name: 'The bishop', steps: [
      info('8/8/8/8/3B4/8/8/8 w - - 0 1', 'The bishop moves diagonally, any distance. A bishop that starts on a dark square stays on dark squares for the whole game.', { arrows: ['d4h8', 'd4a7', 'd4a1', 'd4g1'] }),
      stars('8/8/8/8/8/8/8/2B5 w - - 0 1', ['e3', 'c5', 'f8'], 'Collect all three stars with the bishop.'),
      stars('8/6p1/8/8/1p6/8/8/2B5 w - - 0 1', ['b4', 'g7'], 'Capture both pawns. You will need a stop along the way.'),
    ] },
    { id: 'queen', name: 'The queen', steps: [
      info('8/8/8/8/3Q4/8/8/8 w - - 0 1', 'The queen moves like a rook and a bishop combined. She is the strongest piece, so losing her usually loses the game.', { arrows: ['d4d8', 'd4d1', 'd4a4', 'd4h4', 'd4h8', 'd4a7', 'd4a1', 'd4g1'] }),
      stars('8/8/8/8/8/8/8/3Q4 w - - 0 1', ['d5', 'h5', 'e8'], 'Collect the stars. Three moves will do it.'),
      stars('8/p6p/8/8/8/8/8/Q7 w - - 0 1', ['a7', 'h7'], 'Capture both pawns in two moves.'),
    ] },
    { id: 'king', name: 'The king', steps: [
      info('8/8/8/8/3K4/8/8/8 w - - 0 1', 'The king moves one square in any direction. He is slow, but he is the piece you must never lose.', { arrows: ['d4d5', 'd4e5', 'd4e4', 'd4e3', 'd4d3', 'd4c3', 'd4c4', 'd4c5'] }),
      stars('8/8/8/8/4K3/8/8/8 w - - 0 1', ['e5', 'f6'], 'Walk the king onto both stars.'),
      line('k2r1r2/8/8/8/4K3/8/8/8 w - - 0 1', ['Ke5|Ke3'], 'The king may never step onto a square the enemy attacks. The two rooks guard the whole d-file and f-file. Make a move that is allowed.', { free: true, arrows: ['d8d1', 'f8f1'] }),
    ] },
    { id: 'knight', name: 'The knight', steps: [
      info('8/8/8/8/3N4/8/8/8 w - - 0 1', 'The knight moves in an L: two squares one way, then one square to the side. It always lands on the opposite colour from where it started.', { marks: ['c6', 'e6', 'f5', 'f3', 'e2', 'c2', 'b3', 'b5'] }),
      stars('8/8/8/8/8/8/8/6N1 w - - 0 1', ['f3', 'e5', 'f7'], 'Hop to each star.'),
      line(START, ['Nf3|Nc3|Nh3|Na3'], 'The knight is the only piece that can jump over others. Bring out either knight from the starting position.', { free: true }),
      stars('8/8/3p4/8/2p5/8/8/2N5 w - - 0 1', ['c4', 'd6'], 'Trickier: capture both pawns. Try working backwards from the pawn.'),
    ] },
    { id: 'pawn', name: 'The pawn', steps: [
      info('8/8/8/8/8/8/P3P3/8 w - - 0 1', 'Pawns move forward one square and never backwards. On its first move a pawn may go two squares.', { arrows: ['e2e4', 'a2a3'] }),
      line(START, ['e4'], 'Push the pawn in front of your king two squares.', { free: true }),
      line('4k3/8/8/3p4/4P3/8/8/4K3 w - - 0 1', ['exd5'], 'Pawns capture differently from how they move: one square diagonally forward. Capture the black pawn.', { free: true }),
      line('8/P6k/8/8/8/8/8/K7 w - - 0 1', ['a8=Q'], 'A pawn that reaches the far end becomes any piece you like. That is called promotion, and it is nearly always a queen. Promote it.'),
    ] },
    { id: 'special', name: 'Castling and en passant', steps: [
      info('r3k2r/pppq1ppp/2npbn2/2b1p3/2B1P3/2NPBN2/PPPQ1PPP/R3K2R w KQkq - 0 1', 'Castling moves two pieces at once: the king goes two squares towards a rook, and the rook jumps to his other side. It tucks the king away safely.', { arrows: ['e1g1', 'h1f1'] }),
      line('r3k2r/pppq1ppp/2npbn2/2b1p3/2B1P3/2NPBN2/PPPQ1PPP/R3K2R w KQkq - 0 1', ['O-O|O-O-O'], 'Castle by moving your king two squares sideways.', { free: true }),
      info('4kr2/8/8/8/8/8/8/4K2R w K - 0 1', 'You cannot castle if the king or that rook has already moved, if pieces are in between, or if the king is in check, passes through an attacked square, or lands on one. Here the rook on f8 guards f1, so White cannot castle.', { arrows: ['f8f1'] }),
      line('4k3/8/8/3pP3/8/8/8/4K3 w - d6 0 2', ['exd6'], 'One odd rule: Black just pushed this pawn two squares, landing beside yours. For one move only, you may capture it as if it had moved one square. This is en passant. Capture onto d6.', { free: true, arrows: ['d7d5'] }),
    ] },
  ] },
  { name: 'Check and checkmate', lessons: [
    { id: 'check', name: 'Getting out of check', steps: [
      info('4k3/8/8/8/8/8/8/4RK2 b - - 0 1', 'When a king is attacked, he is in check, and it must be dealt with right away. There are three ways: capture the attacker, block the attack, or move the king.', { arrows: ['e1e8'] }),
      line('4k3/8/8/8/8/4r3/3P4/4K3 w - - 0 1', ['dxe3'], 'You are in check from the rook. Capture it.'),
      line('6k1/5ppp/8/8/8/3B4/5PPP/4r1K1 w - - 0 1', ['Bf1'], 'Your king has nowhere to go this time. Block the check.'),
      line('6k1/8/8/8/7b/8/8/4K3 w - - 0 1', ['Kd1|Kd2|Ke2|Kf1'], 'Nothing can capture or block here. Move the king to a safe square.', { free: true }),
    ] },
    { id: 'mate', name: 'Checkmate', steps: [
      info('R5k1/5ppp/8/8/8/8/8/6K1 b - - 0 1', 'This is checkmate. The rook gives check along the back row. The king cannot move out, nothing can block, and nothing can capture the rook. The game is over.', { arrows: ['a8g8'] }),
      line('6k1/5ppp/8/8/8/8/8/R5K1 w - - 0 1', ['Ra8#'], 'Now you do it. Checkmate in one move.'),
      line('7k/8/5K2/8/8/8/8/6Q1 w - - 0 1', ['Qg7#'], 'A queen next to the king is mate if something protects her. Your king is close enough to help. Checkmate in one.'),
      line('7k/R7/8/8/8/8/8/1R4K1 w - - 0 1', ['Rb8#'], 'One rook already guards the seventh row. Use the other to finish.'),
    ] },
    { id: 'mate-practice', name: 'Mate in one practice', steps: [
      line('r1bqkb1r/pppp1ppp/2n2n2/4p2Q/2B1P3/8/PPPP1PPP/RNB1K1NR w KQkq - 4 4', ['Qxf7#'], 'The f7 pawn is guarded only by the king. Your queen and bishop both aim at it. Checkmate in one.'),
      line('6rk/6pp/8/6N1/8/8/8/6K1 w - - 0 1', ['Nf7#'], 'The king is boxed in by his own pieces. Only one piece can reach him.'),
      line('rnbqkbnr/pppp1ppp/8/4p3/6P1/5P2/PPPPP2P/RNBQKBNR b KQkq - 0 2', ['Qh4#'], 'You are Black now. White has opened the diagonal to their own king. Punish it.'),
      line('6k1/5ppp/8/8/8/8/3Q1PPP/6K1 w - - 0 1', ['Qd8#'], 'The queen can do the back-row mate too.'),
    ] },
    { id: 'stalemate', name: 'Stalemate', steps: [
      info('7k/5Q2/6K1/8/8/8/8/8 b - - 0 1', 'Black is not in check but has no legal move. That is stalemate, and the game is a draw. White was completely winning and threw it away.', { marks: ['g8', 'g7', 'h7'] }),
      line('7k/8/6K1/8/8/8/5Q2/8 w - - 0 1', ['Qf8#'], 'The same position, one move earlier. Qf7 would be stalemate. Find checkmate instead.'),
      info('7k/5Q2/6K1/8/8/8/8/8 b - - 0 1', 'When you are far ahead, ask one question before every move: after this, can my opponent still move? If not, make sure it is check.'),
    ] },
  ] },
  { name: 'Keep your pieces safe', lessons: [
    { id: 'values', name: 'What pieces are worth', steps: [
      info(START, 'Rough values: pawn 1, knight 3, bishop 3, rook 5, queen 9. Use them to judge trades. Giving a knight for a rook is a good deal.'),
      line('3r2k1/5pp1/7p/8/3R1n2/8/5PPP/6K1 w - - 0 1', ['Rxd8+'], 'Your rook can take a knight or a rook, and neither is protected. Take the more valuable one.'),
      line('6k1/pp3ppp/8/3r4/8/2N5/PP3PPP/6K1 w - - 0 1', ['Nxd5'], 'A cheaper piece attacking a more expensive one is a win even if it gets recaptured. Take the rook.'),
    ] },
    { id: 'hanging', name: 'Free pieces', steps: [
      info('rnbqkb1r/pppp1ppp/8/4p3/4n3/2N2N2/PPPP1PPP/R1BQKB1R w KQkq - 0 4', 'A piece that can be captured with nothing taking back is hanging. Most beginner games are decided by hanging pieces, so spotting them is the fastest way to improve.', { marks: ['e4'] }),
      line('rnbqkb1r/pppp1ppp/8/4p3/4n3/2N2N2/PPPP1PPP/R1BQKB1R w KQkq - 0 4', ['Nxe4'], 'Black just grabbed your e4 pawn. Is that knight protected?'),
      line('r4rk1/ppp2ppp/8/8/6nq/5N2/PPP2PPP/R2Q1RK1 w - - 0 1', ['Nxh4'], 'The black queen and knight are closing in on your king. Before you panic, look at what you can capture.'),
      line('r1bqkbnr/2pp1ppp/p1n5/1p2p3/B3P3/5N2/PPPP1PPP/RNBQK2R w KQkq - 0 5', ['Bb3'], 'It works both ways. Black just attacked one of your pieces. Find it and bring it to safety.'),
    ] },
    { id: 'defend', name: 'Defending', steps: [
      info('rnbqkbnr/pppp1ppp/8/4p3/4P3/5N2/PPPP1PPP/RNBQKB1R b KQkq - 1 2', 'When something of yours is attacked you can move it, protect it, block the attack, capture the attacker, or attack something bigger. Here White attacks your e5 pawn.', { arrows: ['f3e5'], side: 'black' }),
      line('rnbqkbnr/pppp1ppp/8/4p3/4P3/5N2/PPPP1PPP/RNBQKB1R b KQkq - 1 2', ['Nc6|d6'], 'You are Black. Protect the e5 pawn, ideally with a move that also brings out a piece.', { book: true }),
      line('3r2k1/5ppp/8/8/8/8/R4PPP/6K1 w - - 0 1', ['h3|h4|g3|g4|f3|f4|Kf1|Ra1|Rb2|Rc2|Re2'], 'Your king has no way off the back row, so Rd1 would be mate. Push a pawn to make him an escape square.', { free: true, arrows: ['d8d1'] }),
    ] },
    { id: 'counting', name: 'Counting captures', steps: [
      info('4k3/pp1r1ppp/8/3n4/8/8/PP1R1PPP/3RK3 w - - 0 1', 'Should you take the knight on d5? Count. You attack it twice, with both rooks. Black protects it once. More attackers than defenders usually means you can take.', { arrows: ['d2d5', 'd1d2', 'd7d5'] }),
      line('4k3/pp1r1ppp/8/3n4/8/8/PP1R1PPP/3RK3 w - - 0 1', ['Rxd5', 'Rxd5', 'Rxd5'], 'Go ahead and win the knight.'),
      info('4k3/pp1r1ppp/2p5/3n4/8/8/PP1R1PPP/3RK3 w - - 0 1', 'Now a pawn on c6 protects d5 as well. Taking would cost you a rook for a knight. If the first defender is a pawn, look twice.', { arrows: ['c6d5', 'd7d5'] }),
      line('6k1/5ppp/3p4/4n3/8/3N4/1B3PPP/6K1 w - - 0 1', ['Nxe5|Bxe5', 'dxe5', 'Bxe5|Nxe5'], 'Count the attackers and defenders of the knight on e5. Then win something.'),
    ] },
  ] },
  { name: 'Tactics', lessons: [
    { id: 'fork', name: 'Forks', steps: [
      info('r3k3/2N2ppp/8/8/8/8/5PPP/4K3 b - - 0 1', 'A fork is one piece attacking two things at once. Black can only save one of them. Knights are the best at it.', { arrows: ['c7e8', 'c7a8'] }),
      line('r3k3/5ppp/8/1N6/8/8/5PPP/4K3 w - - 0 1', ['Nc7+', 'Kd7', 'Nxa8'], 'Fork the king and the rook.'),
      line('2q3k1/pp3ppp/8/3N4/8/8/PP3PPP/6K1 w - - 0 1', ['Ne7+', 'Kf8', 'Nxc8'], 'Find the fork that wins the queen.'),
      line('r5k1/6pp/5p2/8/8/8/5PPP/3Q2K1 w - - 0 1', ['Qd5+', 'Kh8', 'Qxa8#'], 'Queens fork too. Look for a check that also hits the loose rook.'),
      line('4k3/ppp2ppp/8/2n1b3/8/2P5/PP1PBPPP/6K1 w - - 0 1', ['d4'], 'Even a pawn can do it. Attack two pieces at once.'),
    ] },
    { id: 'pin', name: 'Pins', steps: [
      info('4k3/pp3ppp/2n5/1B6/3P4/8/PP3PPP/4K3 b - - 0 1', 'The knight on c6 is pinned. If it moved, the bishop would hit the king, so it is not allowed to move at all.', { arrows: ['b5e8'] }),
      line('4k3/pp3ppp/4q3/8/8/8/PP3PPP/3R1K2 w - - 0 1', ['Re1', 'Qxe1+', 'Kxe1'], 'The black queen stands in front of her king. Pin her.'),
      line('4k3/pp3ppp/2n5/1B6/3P4/8/PP3PPP/4K3 w - - 0 1', ['d5'], 'A pinned piece cannot run, so attack it again with something cheap.'),
    ] },
    { id: 'skewer', name: 'Skewers', steps: [
      info('3q4/pp4pp/8/3k4/8/8/PP4PP/3R2K1 b - - 0 1', 'A skewer is a pin in reverse. The more valuable piece is in front. When it steps aside, you take what was behind it.', { arrows: ['d1d5', 'd5d8'] }),
      line('3q4/pp4pp/8/3k4/8/8/PP4PP/R5K1 w - - 0 1', ['Rd1+', 'Ke6', 'Rxd8'], 'Skewer the king and win the queen.'),
      line('7r/pp6/5k2/8/8/8/PP3B2/6K1 w - - 0 1', ['Bd4+', 'Ke6', 'Bxh8'], 'Same idea on a diagonal.'),
    ] },
    { id: 'discovered', name: 'Discovered attacks', steps: [
      info('3qk3/ppp2ppp/8/4N3/8/8/PPP2PPP/4R1K1 w - - 0 1', 'Your knight is standing between your rook and the black king. When the knight moves, the rook gives check, so the knight gets a free move anywhere it likes.', { arrows: ['e1e8'] }),
      line('3qk3/ppp2ppp/8/4N3/8/8/PPP2PPP/4R1K1 w - - 0 1', ['Nc6+', 'Qe7', 'Rxe7+|Nxe7'], 'Use that free move to win the queen.'),
    ] },
    { id: 'defender', name: 'Removing the defender', steps: [
      info('6k1/pp3ppp/2n5/1B2b3/8/5N2/PP3PPP/6K1 w - - 0 1', 'You attack the bishop on e5, but the knight on c6 protects it. What if that knight were gone?', { arrows: ['f3e5', 'c6e5'] }),
      line('6k1/pp3ppp/2n5/1B2b3/8/5N2/PP3PPP/6K1 w - - 0 1', ['Bxc6', 'bxc6', 'Nxe5'], 'Remove the defender, then take the bishop.'),
      line('r5k1/5ppp/8/8/8/8/4RPPP/4R1K1 w - - 0 1', ['Re8+', 'Rxe8', 'Rxe8#'], 'The rook on a8 is the only thing guarding the back row. Overload it.'),
    ] },
    { id: 'combos', name: 'Thinking two moves ahead', steps: [
      line('6k1/8/8/8/8/8/R7/1R4K1 w - - 0 1', ['Ra7|Rb7', 'Kf8', 'Rb8#|Ra8#'], 'Mate in two. First take away the seventh row, then check on the eighth.'),
      line('rn1qkbnr/ppp2p1p/3p2p1/4N3/2B1P3/2N5/PPPP1PPP/R1BbK2R w KQkq - 0 6', ['Bxf7+', 'Ke7', 'Nd5#'], 'Black has taken your queen, but your small pieces surround the king. Mate in two.'),
      line('5rk1/5Npp/8/8/2Q5/8/5PPP/6K1 w - - 0 1', ['Nh6+', 'Kh8', 'Qg8+', 'Rxg8', 'Nf7#'], 'The famous one: smothered mate. Start with a double check, then give up your queen.', { say: ['Check from the queen and the knight at once, so the king has to move.', 'The rook must take, and now it blocks its own king in.'] }),
    ] },
  ] },
  { name: 'Openings', lessons: [
    { id: 'principles', name: 'Three opening rules', steps: [
      info(START, 'In the first ten moves: put a pawn in the centre, bring out knights and bishops, and castle early. That alone beats most memorised openings.', { marks: ['d4', 'e4', 'd5', 'e5'] }),
      line(START, ['e4|d4'], 'Rule one. Take space in the centre with a pawn.', { book: true }),
      line('rnbqkbnr/pppp1ppp/8/4p3/4P3/8/PPPP1PPP/RNBQKBNR w KQkq - 0 2', ['Nf3|Nc3|Bc4'], 'Rule two. Bring out a knight or bishop. A move that attacks something is even better.', { book: true }),
      line('r1bqk1nr/pppp1ppp/2n5/2b1p3/2B1P3/5N2/PPPP1PPP/RNBQK2R w KQkq - 4 4', ['O-O'], 'Rule three. Get your king safe.', { book: true }),
      info('rnb1kbnr/ppp1pppp/8/3q4/8/2N5/PPPP1PPP/R1BQKBNR b KQkq - 1 3', 'What to avoid: bringing the queen out early. Your opponent chases her while bringing out pieces, so you waste moves and they gain them.', { arrows: ['c3d5'] }),
    ] },
    { id: 'italian', name: 'White: the Italian Game', steps: [
      line(START, ['e4', 'e5', 'Nf3', 'Nc6', 'Bc4', 'Bc5', 'c3', 'Nf6', 'd3', 'd6', 'O-O'], 'A friendly opening that follows all three rules. Start with your king pawn, two squares.', { book: true, say: [
        'Black answers the same way. Now attack that pawn with a knight.',
        'Black protects it. Bring your bishop to c4, where it aims at f7, the weakest square near the black king.',
        'Black copies you. Play c3, preparing to push a pawn to d4 later.',
        'Black attacks your e4 pawn. Protect it with the d-pawn.',
        'Everything is covered. Castle.',
      ] }),
      info('r1bqk2r/ppp2ppp/2np1n2/2b1p3/2B1P3/2PP1N2/PP3PPP/RNBQ1RK1 b kq - 1 6', 'You are ready for the middlegame. Usual next steps: rook to e1, knight from b1 to d2, and pawn to d4 when it is well supported.', { arrows: ['f1e1', 'b1d2', 'd3d4'] }),
    ] },
    { id: 'london', name: 'White: the London System', steps: [
      line(START, ['d4', 'd5', 'Bf4', 'Nf6', 'e3', 'c5', 'c3', 'Nc6', 'Nd2', 'e6', 'Ngf3'], 'The London uses nearly the same setup against anything, so there is little to memorise. Start with the queen pawn.', { book: true, say: [
        'Bring the dark-squared bishop to f4 now, before your own pawns lock it in.',
        'Now support the centre with the e-pawn.',
        'Black hits your d4 pawn. Back it up with c3.',
        'Knight from b1 to d2.',
        'And the other knight to f3.',
      ] }),
      info('r1bqkb1r/pp3ppp/2n1pn2/2pp4/3P1B2/2P1PN2/PP1N1PPP/R2QKB1R b KQkq - 1 6', 'The pawns on c3, d4 and e3 form a solid triangle. Next, bishop to d3 and castle. A knight on e5 is a common plan.', { arrows: ['f1d3', 'f3e5'] }),
    ] },
    { id: 'scholars', name: 'Black: stopping the four-move mate', steps: [
      info('rnbqkbnr/pppp1ppp/8/4p2Q/4P3/8/PPPP1PPP/RNB1KBNR b KQkq - 1 2', 'You will meet this a lot. White brings the queen out at once, hitting e5 and hoping for a quick mate on f7.', { arrows: ['h5e5', 'h5f7'], side: 'black' }),
      line('rnbqkbnr/pppp1ppp/8/4p2Q/4P3/8/PPPP1PPP/RNB1KBNR b KQkq - 1 2', ['Nc6', 'Bc4', 'g6', 'Qf3', 'Nf6'], 'First, protect the e5 pawn with a knight.', { book: true, say: [
        'Now White threatens mate on f7. Block the queen with your g-pawn.',
        'White threatens f7 again. Block with your other knight.',
      ] }),
      info('r1bqkb1r/pppp1p1p/2n2np1/4p3/2B1P3/5Q2/PPPP1PPP/RNB1K1NR w KQkq - 2 5', 'The attack is over. You have two knights out, and the white queen is in her own knight\u2019s way. Black is doing fine.', { side: 'black' }),
    ] },
    { id: 'qgd', name: 'Black: answering the queen pawn', steps: [
      line('rnbqkbnr/pppppppp/8/8/3P4/8/PPP1PPPP/RNBQKBNR b KQkq - 0 1', ['d5', 'c4', 'e6', 'Nc3', 'Nf6', 'Bg5', 'Be7', 'e3', 'O-O'], 'White opened with the queen pawn. Meet it in the centre with yours.', { book: true, say: [
        'White offers the c-pawn to pull you out of the centre. Hold your ground: support d5 with the e-pawn.',
        'Bring out your king\u2019s knight.',
        'White pins that knight against your queen. Break the pin with your bishop.',
        'Castle.',
      ] }),
    ] },
  ] },
  { name: 'Endgames', lessons: [
    { id: 'ladder', name: 'Mate with two rooks', steps: [
      info('8/8/8/4k3/7R/8/R7/6K1 w - - 0 1', 'Two rooks climb the board like a ladder. One holds a row so the king cannot cross. The other checks him one row further back. Then they swap jobs.', { arrows: ['a2a5', 'h4a4'] }),
      play('8/8/8/4k3/7R/8/R7/6K1 w - - 0 1', 'mate', 'Your turn against Stockfish. If the king comes close to a rook, slide it to the far side of the same row.'),
    ] },
    { id: 'kq', name: 'Mate with the queen', steps: [
      info('8/8/8/4k3/8/3Q4/8/4K3 w - - 0 1', 'The queen cannot do it alone. Use her to shrink the box the king lives in. Staying a knight\u2019s move away from him works well.'),
      info('4k3/1Q6/8/4K3/8/8/8/8 w - - 0 1', 'Once he is stuck on the edge, leave the queen still and walk your king up. Then give mate right in front of him, protected by your king. Always check that he has a move left.', { arrows: ['e5e6', 'b7e7'] }),
      play('8/8/8/4k3/8/8/8/3QK3 w - - 0 1', 'mate', 'Checkmate Stockfish. Watch out for stalemate.'),
    ] },
    { id: 'kr', name: 'Mate with one rook', steps: [
      info('4k3/8/4K3/8/8/8/8/7R w - - 0 1', 'This is the finish you want: kings facing each other with one square between them, then the rook checks from the side.', { arrows: ['h1h8'] }),
      line('4k3/8/4K3/8/8/8/8/7R w - - 0 1', ['Rh8#'], 'Deliver it.'),
      play('8/8/8/8/3k4/8/8/R3K3 w - - 0 1', 'mate', 'Now the whole thing. Cut the king off with the rook, bring your king close, and when the kings face each other, check him back a row. If you are stuck, make a waiting move with the rook.'),
    ] },
    { id: 'opposition', name: 'King and pawn', steps: [
      info('8/8/4k3/8/4K3/8/4P3/8 w - - 0 1', 'The kings face each other with one square between. Whoever does not have to move has the opposition, because the other king must give way.', { marks: ['e4', 'e6', 'e5'] }),
      line('8/8/4k3/8/4K3/8/4P3/8 w - - 0 1', ['e3'], 'It is your move, so you do not have the opposition. Use the pawn to pass the turn to Black.', { free: true }),
      line('4k3/8/4K3/4P3/8/8/8/8 w - - 0 1', ['Kd6|Kf6'], 'The rule: lead with your king, not the pawn. Step aside to clear the pawn\u2019s path while still guarding it.', { free: true }),
      play('8/8/4k3/8/4K3/4P3/8/8 b - - 0 1', 'mate', 'Win it from here. You are White and Black moves first. Keep your king in front of the pawn, promote, then mate.', { side: 'white' }),
    ] },
    { id: 'hold', name: 'Holding a draw', steps: [
      info('8/3k4/8/3KP3/8/8/8/8 w - - 0 1', 'You are Black, a pawn down, and you can still draw. Stay in front of the pawn. When you must step back, step straight back, so you can face the white king when he comes forward.', { side: 'black' }),
      line('4k3/8/4P3/3K4/8/8/8/8 b - - 0 1', ['Ke7', 'Ke5', 'Ke8', 'Kd6', 'Kd8'], 'Get in front of the pawn.', { say: ['Now back up in a straight line.', 'White\u2019s king has come forward. Face him.'] }),
      play('8/4k3/8/3KP3/8/8/8/8 b - - 0 1', 'draw', 'Hold the draw against Stockfish.', { side: 'black' }),
    ] },
  ] },
  { name: 'Playing a real game', lessons: [
    { id: 'checklist', name: 'A checklist for every move', steps: [
      info('r4rk1/ppp2ppp/8/8/6nq/5N2/PPP2PPP/R2Q1RK1 w - - 0 1', 'Before each move, two questions. What does my opponent\u2019s last move threaten? Then, do I have any checks, captures or threats? Only after that, look for quiet moves.'),
      line('r1b2rk1/pp3ppp/2n5/3q4/8/3B1N2/PP3PPP/R2Q1RK1 w - - 0 1', ['Bxh7+', 'Kxh7', 'Qxd5'], 'Checks first. Does one of yours uncover something?'),
      line('r3r1k1/pp3ppp/8/8/8/2n5/PPQ2PPP/R4RK1 w - - 0 1', ['Qxc3|bxc3'], 'Captures next. Anything free?'),
      line('6k1/5ppp/8/8/1b6/8/3r1PPP/R4K2 w - - 0 1', ['Ra8+', 'Bf8', 'Rxf8+|Rb8|Rc8|Re8'], 'You are behind here. Checks still come first, since a check limits what they can do.', { free: true }),
    ] },
    { id: 'plans', name: 'When nothing is happening', steps: [
      info('r4rk1/pp3ppp/2n1bn2/8/8/2N1BN2/PP3PPP/R4RK1 w - - 0 1', 'No checks, no free pieces. Ask which of your pieces is doing the least, and improve it. Here the rooks are asleep.', { marks: ['a1', 'f1'] }),
      line('r4rk1/pp3ppp/2n1bn2/8/8/2N1BN2/PP3PPP/R4RK1 w - - 0 1', ['Rfd1|Rad1|Rfe1|Rac1|Rfc1|Rae1'], 'Rooks belong on open files, the ones with no pawns. Put one there.', { free: true }),
    ] },
    { id: 'first-game', name: 'Your first full game', steps: [
      info(START, 'Time for a whole game against an easy opponent. Centre, pieces out, castle, then checks, captures and threats. I will comment on your moves, and you can take one back whenever you like.'),
      play(START, 'finish', 'Win, lose or draw, finishing the game completes the course.', { level: 1 }),
    ] },
  ] },
];
UNITS.push(...MORE_UNITS);
export const LESSONS = UNITS.flatMap(u => u.lessons);
