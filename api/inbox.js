'use strict';
const L = require('./_lib');

// POST { id, action: "approve" | "reject" }
// Approve: the item's event is added to (or changes / cancels one in) schedule.json, and the item is marked approved.
// Both files are re-read from the private repo first, so a stale browser can't overwrite newer data.
module.exports = async (req, res) => {
  if (req.method !== 'POST') return L.send(res, 405, { error: 'method' });
  if (!L.guard(req, res, { mutate: true })) return;
  let body;
  try { body = await L.readBody(req, 8192); } catch (e) { return L.send(res, 400, { error: 'bad_body' }); }
  const { id, action } = body;
  if (typeof id !== 'string' || !['approve', 'reject'].includes(action)) return L.send(res, 400, { error: 'bad_request' });
  try {
    const [s, i] = await Promise.all([L.ghGet('data/schedule.json'), L.ghGet('data/inbox.json')]);
    const sch = JSON.parse(s.buf.toString('utf8')), inbox = JSON.parse(i.buf.toString('utf8'));
    const item = (inbox.items || []).find(x => x.id === id);
    if (!item || item.state !== 'open') return L.send(res, 404, { error: 'not_open' });
    let schSha = s.sha;
    if (action === 'approve') {
      const ev = item.event || {};
      if (item.kind === 'add') {
        if (!ev.id || !ev.title || !ev.start || !ev.stream) return L.send(res, 422, { error: 'incomplete_event' });
        if (sch.events.some(e => e.id === ev.id)) ev.id = `${ev.id}-${Date.now().toString(36)}`;
        sch.events.push(Object.assign({ allDay: !String(ev.start).includes('T'), status: 'pending', source: 'email' }, ev));
      } else if (item.kind === 'change' || item.kind === 'cancel') {
        const t = sch.events.find(e => e.id === item.target);
        if (!t) return L.send(res, 422, { error: 'target_missing' });
        if (item.kind === 'cancel') t.status = 'cancelled';
        else for (const [k, v] of Object.entries(ev)) if (k !== 'id') t[k] = v;
      }
      if (item.kind !== 'note') schSha = await L.ghPut('data/schedule.json', JSON.stringify(sch, null, 1) + '\n', s.sha, `admin: approve inbox ${id}`);
    }
    item.state = action === 'approve' ? 'approved' : 'rejected';
    item.decided = new Date().toISOString().slice(0, 10);
    const inboxSha = await L.ghPut('data/inbox.json', JSON.stringify(inbox, null, 1) + '\n', i.sha, `admin: ${action} inbox ${id}`);
    return L.send(res, 200, { ok: true, scheduleSha: schSha, inboxSha });
  } catch (e) {
    if (e.code === 409) return L.send(res, 409, { error: 'conflict' });
    return L.send(res, 502, { error: 'storage' });
  }
};
