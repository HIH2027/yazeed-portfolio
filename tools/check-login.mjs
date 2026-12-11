// Run on your own computer:   node tools/check-login.mjs
// Paste the ADMIN_PASS_HASH you put in Vercel, then type your password (hidden).
// It tells you whether they match, and what is wrong with the hash if they don't.
// Nothing is saved or sent anywhere.
import crypto from 'node:crypto';
import readline from 'node:readline';

function ask(q, hidden) {
  return new Promise(resolve => {
    const rl = readline.createInterface({ input: process.stdin, output: process.stdout, terminal: true });
    if (hidden) rl._writeToOutput = s => { if (s.includes(q)) rl.output.write(q); else rl.output.write('*'); };
    rl.question(q, a => { rl.close(); if (hidden) process.stdout.write('\n'); resolve(a); });
  });
}

const rawIn = await ask('ADMIN_PASS_HASH as it is in Vercel: ');
if (/^\s|\s$/.test(rawIn)) console.log('· Note: it has spaces at the start or end. The site now ignores them.');
const raw = rawIn.replace(/\s+/g, '');
const sep = raw.startsWith('scrypt:') ? ':' : '$';
const parts = raw.split(sep);
if (parts[0] !== 'scrypt') { console.log('✗ It does not start with "scrypt". Copy the whole value again.'); process.exit(1); }
if (parts.length !== 6) {
  console.log(`✗ It has ${parts.length} parts instead of 6.`);
  if (sep === '$') console.log('  Likely cause: the "$" signs were swallowed when pasting. Run node tools/admin-setup.mjs again; it now uses ":".');
  process.exit(1);
}
const pass = await ask('Your password: ', true);
const [, N, r, p, saltB64, hashB64] = parts;
const want = Buffer.from(hashB64, 'base64');
const got = crypto.scryptSync(pass, Buffer.from(saltB64, 'base64'), want.length, { N: +N, r: +r, p: +p, maxmem: 256 * 1024 * 1024 });
console.log(got.length === want.length && crypto.timingSafeEqual(got, want)
  ? '✓ The password matches this hash. If sign-in still fails, check ADMIN_USER (exact spelling) and redeploy.'
  : '✗ The password does not match this hash. Run node tools/admin-setup.mjs again and use the new hash.');
