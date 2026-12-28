# Chess Accel

A chess trainer that runs entirely in your browser, with Stockfish 19 lite as opponent and coach. It aims to take a beginner from about 200 towards 1500.

- **Today**: a daily list for a 60-day plan, about an hour a day.
- **Lessons**: 52 lessons, from how the pieces move to rook endings. Stockfish has checked the answers.
- **Puzzles**: matched to your level. The ones you miss come back after 1, 3, 7, 16 and 35 days.
- **Play**: twelve levels, from about 250 to full strength, either coached or rated. Afterwards you get an accuracy score and can go over every move. You can also paste in a game from Chess.com or Lichess.
- **Progress**: puzzle, playing and online ratings against the target.

Progress is stored in your browser, and in a private Supabase account when `src/account-config.js` is filled in. Progress > Backup saves it as a file. The app's own ratings are estimates.

## Working on it

There is no build step: GitHub Pages serves this folder as it is.

    npm install
    npm start          # http://localhost:8000
    npm test           # Stockfish re-checks the lessons and a sample of puzzles (a few minutes)
    npm run vendor     # after updating a dependency, copies its browser files into vendor/

- `src/lessons.js` and `src/lessons2.js` hold the lessons as plain data. `node test.mjs fork` checks only the lessons whose id matches "fork", and `node test.mjs puzzles` only the puzzles.
- `data/puzzles.json` is made by `tools/mine-puzzles.mjs`, which plays engine games and looks for slips, and `tools/build-puzzles.mjs`, which names and rates them.

## The account

Create a Supabase project, run `tools/account.sql` in it, add one user under Authentication > Users, and turn off "Allow new users to sign up". Then put the project URL and the **publishable** key in `src/account-config.js`. Never put a secret key there: this repository is public.

## Licence

GPL-3.0-or-later, see `LICENSE`. `vendor/` holds unmodified copies of:

- [Stockfish.js 19.0.2](https://github.com/nmrugg/stockfish.js/tree/v19.0.2), GPL-3.0. Its source code is at that link.
- [Chessground](https://github.com/lichess-org/chessground), GPL-3.0
- [chess.js](https://github.com/jhlywa/chess.js), BSD-2-Clause
- Figtree font, SIL Open Font License
