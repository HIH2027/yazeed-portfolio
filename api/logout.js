'use strict';
const L = require('./_lib');

module.exports = async (req, res) => {
  if (req.method !== 'POST') return L.send(res, 405, { error: 'method' });
  if (!L.sameOrigin(req)) return L.send(res, 403, { error: 'bad_origin' });
  L.clearSession(res);
  return L.send(res, 200, { ok: true });
};
