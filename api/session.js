'use strict';
const L = require('./_lib');

module.exports = async (req, res) => {
  if (!L.configured()) return L.send(res, 503, { error: 'not_configured' });
  const s = L.session(req);
  return s ? L.send(res, 200, { ok: true, exp: s.exp }) : L.send(res, 401, { error: 'unauthorized' });
};
