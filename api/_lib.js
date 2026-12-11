// Shared helpers for the private admin. Files starting with "_" are not routes on Vercel.
// Nothing secret lives in this file: secrets come only from Vercel environment variables.
//
// Required environment variables (set in the Vercel dashboard, never in the repo):
//   ADMIN_USER        your username
//   ADMIN_PASS_HASH   scrypt$N$r$p$saltB64$hashB64   (made by tools/admin-setup.mjs on your computer)
//   SESSION_SECRET    long random string             (made by the same script)
//   GITHUB_TOKEN      fine-grained token: only HIH2027/yazeed-command-center, Contents read+write
//   DATA_REPO         HIH2027/yazeed-command-center
'use strict';
const crypto = require('crypto');

const COOKIE = 'cc_session';
const MAX_AGE = 60 * 60 * 12; // 12 hours

function configured() {
  return ['ADMIN_USER', 'ADMIN_PASS_HASH', 'SESSION_SECRET', 'GITHUB_TOKEN', 'DATA_REPO']
    .every(k => typeof process.env[k] === 'string' && process.env[k].length > 0);
}

function send(res, status, body, extra) {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('X-Robots-Tag', 'noindex, nofollow');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  if (extra) for (const [k, v] of Object.entries(extra)) res.setHeader(k, v);
  res.end(JSON.stringify(body));
}

const b64u = buf => Buffer.from(buf).toString('base64').replace(/=+$/, '').replace(/\+/g, '-').replace(/\//g, '_');
const unb64u = s => Buffer.from(String(s).replace(/-/g, '+').replace(/_/g, '/'), 'base64');

function sign(payload) {
  const body = b64u(JSON.stringify(payload));
  const mac = b64u(crypto.createHmac('sha256', process.env.SESSION_SECRET).update(body).digest());
  return `${body}.${mac}`;
}

function equal(a, b) {
  const x = Buffer.from(String(a)), y = Buffer.from(String(b));
  if (x.length !== y.length) { crypto.timingSafeEqual(x, x); return false; }
  return crypto.timingSafeEqual(x, y);
}

function readCookie(req, name) {
  const raw = req.headers.cookie || '';
  for (const part of raw.split(';')) {
    const i = part.indexOf('=');
    if (i > 0 && part.slice(0, i).trim() === name) return part.slice(i + 1).trim();
  }
  return null;
}

function session(req) {
  if (!configured()) return null;
  const tok = readCookie(req, COOKIE);
  if (!tok || !tok.includes('.')) return null;
  const [body, mac] = tok.split('.');
  const good = b64u(crypto.createHmac('sha256', process.env.SESSION_SECRET).update(body).digest());
  if (!equal(mac, good)) return null;
  let p;
  try { p = JSON.parse(unb64u(body).toString('utf8')); } catch (e) { return null; }
  if (!p || p.u !== envUser() || typeof p.exp !== 'number' || p.exp < Date.now() / 1000) return null;
  return p;
}

function setSession(res, user) {
  const now = Math.floor(Date.now() / 1000);
  const tok = sign({ u: user, iat: now, exp: now + MAX_AGE, n: b64u(crypto.randomBytes(9)) });
  res.setHeader('Set-Cookie', `${COOKIE}=${tok}; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=${MAX_AGE}`);
}

function clearSession(res) {
  res.setHeader('Set-Cookie', `${COOKIE}=; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=0`);
}

const envUser = () => String(process.env.ADMIN_USER || '').trim();

function verifyPassword(pass) {
  // format: scrypt:N:r:p:saltB64:hashB64  (older scrypt$N$r$p$salt$hash still accepted).
  // ":" is preferred because some .env pasting tools expand "$32768" as a variable and break the hash.
  const raw = String(process.env.ADMIN_PASS_HASH || '').replace(/\s+/g, '');
  const parts = raw.split(raw.startsWith('scrypt:') ? ':' : '$');
  if (parts.length !== 6 || parts[0] !== 'scrypt') return false;
  const N = +parts[1], r = +parts[2], p = +parts[3];
  const salt = Buffer.from(parts[4], 'base64'), want = Buffer.from(parts[5], 'base64');
  const got = crypto.scryptSync(String(pass), salt, want.length, { N, r, p, maxmem: 256 * 1024 * 1024 });
  return got.length === want.length && crypto.timingSafeEqual(got, want);
}

// Mutating requests must come from this site (SameSite=Strict already blocks cross-site cookies;
// this is a second lock against CSRF).
function sameOrigin(req) {
  const host = req.headers['x-forwarded-host'] || req.headers.host;
  const origin = req.headers.origin;
  if (req.headers['x-cc'] !== '1') return false;
  if (!origin) return false;
  try { return new URL(origin).host === host; } catch (e) { return false; }
}

async function readBody(req, limit = 2 * 1024 * 1024) {
  if (req.body && typeof req.body === 'object') return req.body;
  if (typeof req.body === 'string') return JSON.parse(req.body);
  let size = 0; const chunks = [];
  for await (const c of req) { size += c.length; if (size > limit) throw new Error('too large'); chunks.push(c); }
  return JSON.parse(Buffer.concat(chunks).toString('utf8') || '{}');
}

// ---- private GitHub repo (contents API) ----
const GH = 'https://api.github.com';
function ghHeaders(raw) {
  return {
    Authorization: `Bearer ${process.env.GITHUB_TOKEN}`,
    Accept: raw ? 'application/vnd.github.raw+json' : 'application/vnd.github+json',
    'X-GitHub-Api-Version': '2022-11-28',
    'User-Agent': 'yazeed-admin'
  };
}
const SAFE_PATH = /^(data\/(schedule|inbox)\.json|data\/log\.md|planner\.pdf|master-planner\.png|commitments\.ics|suggestions\.ics|assets\/fonts\/thmanyah[a-z]+-(Regular|Medium|Bold)\.ttf|assets\/logos\/[a-z0-9-]+\.(svg|png))$/;

async function ghGet(path) {
  if (!SAFE_PATH.test(path)) throw new Error('path not allowed');
  const r = await fetch(`${GH}/repos/${process.env.DATA_REPO}/contents/${path}`, { headers: ghHeaders(false) });
  if (!r.ok) throw new Error(`github ${r.status}`);
  const j = await r.json();
  let buf;
  if (j.content) buf = Buffer.from(j.content, 'base64');
  else { // files over 1 MB come without content
    const raw = await fetch(`${GH}/repos/${process.env.DATA_REPO}/contents/${path}`, { headers: ghHeaders(true) });
    if (!raw.ok) throw new Error(`github ${raw.status}`);
    buf = Buffer.from(await raw.arrayBuffer());
  }
  return { sha: j.sha, buf };
}

async function ghPut(path, text, sha, message) {
  if (!/^data\/(schedule|inbox)\.json$/.test(path)) throw new Error('path not writable');
  const r = await fetch(`${GH}/repos/${process.env.DATA_REPO}/contents/${path}`, {
    method: 'PUT', headers: ghHeaders(false),
    body: JSON.stringify({ message, content: Buffer.from(text, 'utf8').toString('base64'), sha })
  });
  if (r.status === 409 || r.status === 422) { const e = new Error('conflict'); e.code = 409; throw e; }
  if (!r.ok) throw new Error(`github ${r.status}`);
  const j = await r.json();
  return j.content.sha;
}

function guard(req, res, { mutate } = {}) {
  if (!configured()) { send(res, 503, { error: 'not_configured' }); return null; }
  const s = session(req);
  if (!s) { send(res, 401, { error: 'unauthorized' }); return null; }
  if (mutate && !sameOrigin(req)) { send(res, 403, { error: 'bad_origin' }); return null; }
  return s;
}

module.exports = { envUser, configured, send, session, setSession, clearSession, verifyPassword, sameOrigin, readBody, ghGet, ghPut, guard, equal };
