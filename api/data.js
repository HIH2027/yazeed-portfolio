'use strict';
const L = require('./_lib');

// GET  -> { schedule, scheduleSha, inbox, inboxSha }
// PUT  -> body { schedule, sha, message }  saves data/schedule.json as a commit in the private repo
module.exports = async (req, res) => {
  if (req.method === 'GET') {
    if (!L.guard(req, res)) return;
    try {
      const [s, i] = await Promise.all([L.ghGet('data/schedule.json'), L.ghGet('data/inbox.json')]);
      return L.send(res, 200, {
        schedule: JSON.parse(s.buf.toString('utf8')), scheduleSha: s.sha,
        inbox: JSON.parse(i.buf.toString('utf8')), inboxSha: i.sha
      });
    } catch (e) { return L.send(res, 502, { error: 'storage' }); }
  }
  if (req.method === 'PUT') {
    if (!L.guard(req, res, { mutate: true })) return;
    let body;
    try { body = await L.readBody(req); } catch (e) { return L.send(res, 400, { error: 'bad_body' }); }
    const sch = body.schedule;
    if (!sch || !Array.isArray(sch.events) || !sch.meta || typeof body.sha !== 'string') return L.send(res, 400, { error: 'bad_schedule' });
    const msg = `admin: ${String(body.message || 'update schedule').slice(0, 120)}`;
    try {
      const sha = await L.ghPut('data/schedule.json', JSON.stringify(sch, null, 1) + '\n', body.sha, msg);
      return L.send(res, 200, { ok: true, sha });
    } catch (e) {
      if (e.code === 409) return L.send(res, 409, { error: 'conflict' });
      return L.send(res, 502, { error: 'storage' });
    }
  }
  return L.send(res, 405, { error: 'method' });
};
