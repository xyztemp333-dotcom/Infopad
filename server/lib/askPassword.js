import { createInterface } from 'node:readline';
import { Writable } from 'node:stream';

/** Asks without showing what is typed. Windows PowerShell puts an invisible mark (65279) before piped text, which is removed. */
export function askPassword(question) {
  process.stdout.write(question);
  const silent = new Writable({ write: (chunk, encoding, done) => done() });
  const rl = createInterface({ input: process.stdin, output: silent, terminal: process.stdin.isTTY });
  return new Promise((resolve, reject) => {
    rl.on('SIGINT', () => { rl.close(); reject(new Error('Stopped. Nothing was changed.')); });
    rl.question('', answer => { rl.close(); process.stdout.write('\n'); resolve(answer.codePointAt(0) === 65279 ? answer.slice(1) : answer); });
  });
}
