'use strict';
const L = require('./_lib');

// GET ?p=<path>  streams an allowed file from the private repo, only to a signed-in session.
// Used for the planner PDF, the master image, the calendar files, and the licensed fonts
// (the Thmanyah license doesn't allow redistribution, so they are never in the public repo).
const TYPES = { pdf: 'application/pdf', png: 'image/png', ics: 'text/calendar; charset=utf-8', ttf: 'font/ttf', svg: 'image/svg+xml', md: 'text/markdown; charset=utf-8' };

module.exports = async (req, res) => {
  if (req.method !== 'GET') return L.send(res, 405, { error: 'method' });
  if (!L.guard(req, res)) return;
  const url = new URL(req.url, 'http://x');
  const p = url.searchParams.get('p') || '';
  try {
    const { buf } = await L.ghGet(p);
    const ext = p.split('.').pop();
    res.statusCode = 200;
    res.setHeader('Content-Type', TYPES[ext] || 'application/octet-stream');
    res.setHeader('Cache-Control', ext === 'ttf' ? 'private, max-age=86400' : 'private, no-store');
    res.setHeader('X-Robots-Tag', 'noindex, nofollow');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    if (url.searchParams.get('dl') === '1') res.setHeader('Content-Disposition', `attachment; filename="${p.split('/').pop()}"`);
    res.end(buf);
  } catch (e) {
    return L.send(res, e.message === 'path not allowed' ? 400 : 404, { error: 'not_found' });
  }
};
