'use strict';
const L = require('./_lib');

// Slow down guessing: every failed attempt waits, and an IP that fails repeatedly is locked
// for a while on this instance. Add the Vercel Firewall rate-limit rule (see admin/README.md)
// for a limit that holds across all instances.
const fails = new Map(); // ip -> { n, until }
const wait = ms => new Promise(r => setTimeout(r, ms));

module.exports = async (req, res) => {
  if (req.method !== 'POST') return L.send(res, 405, { error: 'method' });
  if (!L.configured()) return L.send(res, 503, { error: 'not_configured' });
  if (!L.sameOrigin(req)) return L.send(res, 403, { error: 'bad_origin' });

  const ip = String(req.headers['x-forwarded-for'] || '').split(',')[0].trim() || 'unknown';
  const f = fails.get(ip);
  if (f && f.until > Date.now()) return L.send(res, 429, { error: 'locked', retryIn: Math.ceil((f.until - Date.now()) / 1000) });

  let body;
  try { body = await L.readBody(req, 4096); } catch (e) { return L.send(res, 400, { error: 'bad_body' }); }
  const user = String(body.user || ''), pass = String(body.pass || '');

  const okUser = L.equal(user, process.env.ADMIN_USER);
  const okPass = L.verifyPassword(pass); // always run, so timing doesn't reveal the username
  if (okUser && okPass) {
    fails.delete(ip);
    L.setSession(res, process.env.ADMIN_USER);
    return L.send(res, 200, { ok: true });
  }
  const n = (f ? f.n : 0) + 1;
  fails.set(ip, { n, until: n >= 5 ? Date.now() + Math.min(60 * 60e3, 2 ** (n - 5) * 60e3) : 0 });
  await wait(900 + Math.random() * 400);
  return L.send(res, 401, { error: 'invalid' });
};
