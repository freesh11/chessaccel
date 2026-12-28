// The same Stockfish build the browser uses, wrapped for Node.
import { createRequire } from 'node:module';
import { Engine } from '../src/engine.js';
export async function nodeEngine() {
  const sf = await createRequire(import.meta.url)('stockfish')('lite-single');
  const port = { postMessage: c => sf.processCommand(c) };
  sf.listener = l => port.onmessage?.({ data: l });
  await new Promise(r => setTimeout(r, 1500));
  const e = new Engine(port); await e.ready;
  return e;
}
