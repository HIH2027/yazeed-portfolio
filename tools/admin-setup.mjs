// Run on your own computer:   node tools/admin-setup.mjs
// It asks for the username and password you choose (the password is not shown as you type),
// then prints three values to paste into Vercel → Project → Settings → Environment Variables.
// Nothing is saved to disk and nothing is sent anywhere.
import crypto from 'node:crypto';
import readline from 'node:readline';

function ask(q, hidden) {
  return new Promise(resolve => {
    const rl = readline.createInterface({ input: process.stdin, output: process.stdout, terminal: true });
    if (hidden) {
      rl._writeToOutput = s => { if (s.includes(q)) rl.output.write(q); else rl.output.write('*'); };
    }
    rl.question(q, a => { rl.close(); if (hidden) process.stdout.write('\n'); resolve(a); });
  });
}

const user = (await ask('Username: ')).trim();
const p1 = await ask('Password (12+ characters): ', true);
const p2 = await ask('Repeat password: ', true);
if (!user || p1.length < 12 || p1 !== p2) {
  console.error('\nStopped: the username is empty, the password is shorter than 12 characters, or the two passwords differ.');
  process.exit(1);
}

const N = 2 ** 15, r = 8, p = 1;
const salt = crypto.randomBytes(16);
const hash = crypto.scryptSync(p1, salt, 32, { N, r, p, maxmem: 256 * 1024 * 1024 });
const secret = crypto.randomBytes(48).toString('base64url');

const line = (k, v) => console.log(`\n${k}\n${v}`);
console.log('\nIn Vercel, add each one separately: the name in "Key", the line under it in "Value".');
console.log('Do not use the multi-line .env paste for these.');
line('ADMIN_USER', user);
line('ADMIN_PASS_HASH', `scrypt:${N}:${r}:${p}:${salt.toString('base64')}:${hash.toString('base64')}`);
line('SESSION_SECRET', secret);
console.log('\nThen redeploy. Check a hash any time with:  node tools/check-login.mjs');
console.log('Close this window when you are done; the values are not stored anywhere.');
