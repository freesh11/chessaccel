// Copies the few browser files the site needs out of node_modules, so GitHub Pages can serve the repo as is.
import { cpSync, rmSync } from 'node:fs';
rmSync('vendor', { recursive: true, force: true });
const nm = 'node_modules/', cg = '@lichess-org/chessground/', files = {
  'stockfish/bin/stockfish-19-lite-single.js': 'stockfish/stockfish-19-lite-single.js',
  'stockfish/bin/stockfish-19-lite-single.wasm': 'stockfish/stockfish-19-lite-single.wasm',
  'stockfish/Copying.txt': 'stockfish/LICENSE',
  'chess.js/dist/esm/chess.js': 'chess.js',
  'chess.js/LICENSE': 'chess.js.LICENSE',
  [cg + 'dist/chessground.min.js']: 'chessground/chessground.min.js',
  [cg + 'assets/chessground.base.css']: 'chessground/chessground.base.css',
  [cg + 'assets/chessground.cburnett.css']: 'chessground/chessground.cburnett.css',
  [cg + 'LICENSE']: 'chessground/LICENSE',
  '@fontsource/zilla-slab/files/zilla-slab-latin-600-normal.woff2': 'fonts/zilla-600.woff2',
  '@fontsource/zilla-slab/LICENSE': 'fonts/zilla.LICENSE',
  '@fontsource/atkinson-hyperlegible/files/atkinson-hyperlegible-latin-400-normal.woff2': 'fonts/atkinson-400.woff2',
  '@fontsource/atkinson-hyperlegible/files/atkinson-hyperlegible-latin-700-normal.woff2': 'fonts/atkinson-700.woff2',
  '@fontsource/atkinson-hyperlegible/LICENSE': 'fonts/atkinson.LICENSE',
};
for (const [from, to] of Object.entries(files)) cpSync(nm + from, 'vendor/' + to);
