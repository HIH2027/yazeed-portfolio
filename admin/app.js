/* Yazeed's command center (admin). No data is shipped with this file: after sign-in it loads the
   schedule from /api/data (private repo) and saves every change back as a commit. */
(function () {
'use strict';
const $ = id => document.getElementById(id);
const api = (path, opt = {}) => fetch(path, Object.assign({ credentials: 'same-origin', headers: { 'Content-Type': 'application/json', 'X-CC': '1' } }, opt));
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const TODAY = (() => { const n = new Date(); return new Date(n.getFullYear(), n.getMonth(), n.getDate()); })();
const pd = s => { const [a, b, c] = String(s).slice(0, 10).split('-').map(Number); return new Date(a, b - 1, c || 1); };
const full = s => s && String(s).length >= 10;
const ymd = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'], MONL = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'], DOW = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const fd = s => { const d = pd(s); return `${DOW[d.getDay()]} ${d.getDate()} ${MON[d.getMonth()]}`; };
const fr = (a, b) => { if (!full(a)) return MONL[pd(a).getMonth()] + ' ' + pd(a).getFullYear(); if (!b || !full(b) || a.slice(0, 10) === b.slice(0, 10)) return fd(a); const x = pd(a), y = pd(b); return x.getMonth() === y.getMonth() ? `${x.getDate()}–${y.getDate()} ${MON[y.getMonth()]}` : `${x.getDate()} ${MON[x.getMonth()]} – ${y.getDate()} ${MON[y.getMonth()]}`; };
const tm = s => { if (!String(s).includes('T')) return ''; let [h, m] = s.slice(11, 16).split(':').map(Number); const ap = h >= 12 ? 'PM' : 'AM'; h = h % 12 || 12; return `${h}${m ? ':' + String(m).padStart(2, '0') : ''} ${ap}`; };
const hj = new Intl.DateTimeFormat('ar-SA-u-ca-islamic-umalqura-nu-arab', { day: 'numeric' });
const daysUntil = s => Math.round((pd(s) - TODAY) / 864e5);

let D = null, SHA = '', INBOX = { items: [] }, ISHA = '', S = {};
const ui = (() => { try { return JSON.parse(localStorage.getItem('cc-ui') || '{}'); } catch (e) { return {}; } })();
ui.view = ui.view || 'today';
const saveUi = () => { try { localStorage.setItem('cc-ui', JSON.stringify({ view: ui.view })); } catch (e) {} };
const sw = k => `<span class="sw" style="background:${S[k] ? S[k].color : '#999'}"></span>`;
const stTag = s => `<span class="st ${s}">${s}</span>`;

/* ---------- status toast ---------- */
let toastT;
function toast(msg, bad) { const t = $('save'); t.textContent = msg; t.className = 'save on' + (bad ? ' bad' : ''); clearTimeout(toastT); toastT = setTimeout(() => { t.className = 'save'; }, bad ? 5000 : 1800); }

/* ---------- auth ---------- */
async function boot() {
  const r = await api('/api/session');
  if (r.status === 503) { showLogin('The admin is not set up yet: the environment variables are missing in Vercel.'); return; }
  if (r.status !== 200) { showLogin(''); return; }
  await load();
}
function showLogin(msg) {
  $('login').hidden = false; $('side').hidden = true; $('main').hidden = true;
  $('le').textContent = msg || ''; $('login').classList.remove('entering');
  const tick = () => { $('lclock').textContent = new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Riyadh', hour: '2-digit', minute: '2-digit' }).format(new Date()); };
  tick(); clearInterval(window.__lclock); window.__lclock = setInterval(tick, 20000);
  if (!$('gscene').innerHTML) {
    $('gcrown').innerHTML = DH.shurfat('#B4623A', 276, 20);
    $('gscene').innerHTML = DH.landscape({ w: 520, h: 300, far: '#A4693F', far2: '#6A432E', mid: '#3A2619', lit: '#DCA676', town: '#D39468', palm: '#25170F', ground: '#B4623A', hole: '#3A2619', sign: 'DHURMA', signSize: .09, rock: { face: '#7C4C2F', flute: '#55311E', talus: '#BE8156' } });
    $('gstep').innerHTML = DH.doorBand(320, 12);
  }
  $('lu').focus();
}
$('lf').addEventListener('submit', async ev => {
  ev.preventDefault(); $('le').textContent = ''; $('lb').disabled = true; $('lb').textContent = 'Signing in…';
  const r = await api('/api/login', { method: 'POST', body: JSON.stringify({ user: $('lu').value, pass: $('lp').value }) }).catch(() => null);
  $('lb').disabled = false; $('lb').textContent = 'Sign in';
  if (!r) { $('le').textContent = 'No connection. Try again.'; return; }
  $('lp').value = '';
  if (r.status === 200) {
    const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
    $('login').classList.add('entering');
    await Promise.all([new Promise(res => setTimeout(res, calm ? 0 : 950)), load(true)]);
    $('login').hidden = true; $('login').classList.remove('entering'); window.scrollTo(0, 0);
    return;
  }
  const j = await r.json().catch(() => ({}));
  $('le').textContent = r.status === 429 ? `Too many attempts. Try again in ${Math.ceil((j.retryIn || 60) / 60)} min.` : r.status === 503 ? 'The admin is not set up yet.' : 'Wrong username or password.';
});
async function logout() { await api('/api/logout', { method: 'POST' }); D = null; showLogin('Signed out.'); }

/* ---------- private fonts: requested only after sign-in (a 401 before sign-in would stick) ---------- */
let fontsLoaded = false;
function loadFonts() {
  if (fontsLoaded || !window.FontFace) return; fontsLoaded = true;
  [['Thm', 'thmanyahsans-Regular', '400'], ['Thm', 'thmanyahsans-Medium', '500'], ['Thm', 'thmanyahsans-Bold', '700'], ['ThmD', 'thmanyahserifdisplay-Bold', '700']]
    .forEach(([fam, file, w]) => new FontFace(fam, `url(/api/file?p=assets/fonts/${file}.ttf)`, { weight: w, display: 'swap' }).load().then(f => document.fonts.add(f)).catch(() => { fontsLoaded = false; }));
}

/* ---------- data ---------- */
async function load(keepLogin) {
  const r = await api('/api/data');
  if (r.status === 401) { showLogin('Session ended. Sign in again.'); return; }
  if (!r.ok) { toast('Could not load the data', true); return; }
  const j = await r.json();
  loadFonts();
  D = j.schedule; SHA = j.scheduleSha; INBOX = j.inbox || { items: [] }; ISHA = j.inboxSha; S = D.streams;
  D.notes = D.notes || {};
  if (!keepLogin) $('login').hidden = true;
  $('side').hidden = false; $('main').hidden = false;
  $('me-ar').textContent = D.meta.owner_ar || '';
  $('crown').innerHTML = DH.shurfat('#B4623A', 230, 16);
  $('pano').innerHTML = DH.landscape({ w: 460, h: 240, far: '#24473D', mid: '#1B3830', lit: '#3A6155', town: '#B4623A', palm: '#8E4A2D', ground: '#B4623A', sign: false });
  $('pano2').innerHTML = DH.landscape({ w: 920, h: 88, far: '#24473D', mid: '#1B3830', lit: '#3A6155', town: '#B4623A', palm: '#8E4A2D', ground: '#B4623A', sign: false });
  render();
}
let saveT, saving = false, pendingMsg = [];
function persist(msg) {
  pendingMsg.push(msg); clearTimeout(saveT); toast('Saving…');
  saveT = setTimeout(flush, 700);
}
async function flush() {
  if (saving) { saveT = setTimeout(flush, 400); return; }
  saving = true; const msg = [...new Set(pendingMsg)].join('; ').slice(0, 110); pendingMsg = [];
  const r = await api('/api/data', { method: 'PUT', body: JSON.stringify({ schedule: D, sha: SHA, message: msg }) });
  saving = false;
  if (r.status === 200) { SHA = (await r.json()).sha; toast('Saved'); return; }
  if (r.status === 409) { toast('Changed elsewhere. Reloaded the latest; redo your last change.', true); await load(); return; }
  if (r.status === 401) { showLogin('Session ended. Your last change was not saved; sign in and redo it.'); return; }
  toast('Not saved. Check your connection.', true);
}

/* ---------- schedule logic ---------- */
const events = () => D.events;
const rot = (E, d) => E.find(e => e.stream === 'appe' && full(e.start) && pd(e.start) <= d && d <= pd(e.end) && e.status !== 'cancelled');
const brk = (E, d) => E.find(e => e.stream === 'break' && full(e.end) && pd(e.start) <= d && d <= pd(e.end));
const booked = () => D.plan.status === 'booked';
function onDay(E, d) {
  const out = [];
  for (const e of E) {
    if (e.status === 'cancelled' || !full(e.start)) continue;
    if (e.rrule) { const by = (e.rrule.match(/BYDAY=(\w\w)/) || [])[1], idx = ['SU', 'MO', 'TU', 'WE', 'TH', 'FR', 'SA'].indexOf(by); if (idx === d.getDay() && d >= pd(e.start) && !(e.id === U().reminderId && booked())) out.push(e); continue; }
    const a = pd(e.start), b = full(e.end) ? pd(e.end) : a;
    if (a <= d && d <= b && e.stream !== 'appe' && !(e.stream === 'break' && e.id.startsWith('brk'))) out.push(e);
  }
  return out.sort((a, b) => (a.status === 'suggested') - (b.status === 'suggested') || (a.start > b.start ? 1 : -1));
}
function conflicts(E) {
  const out = [], real = E.filter(e => !['suggested', 'cancelled', 'completed'].includes(e.status) && full(e.start) && !e.rrule && !e.marker && !['break', 'routine'].includes(e.stream));
  for (let i = 0; i < real.length; i++) for (let j = i + 1; j < real.length; j++) {
    const a = real[i], b = real[j]; if (a.stream === b.stream) continue;
    const a0 = pd(a.start), a1 = full(a.end) ? pd(a.end) : a0, b0 = pd(b.start), b1 = full(b.end) ? pd(b.end) : b0;
    const lo = new Date(Math.max(a0, b0)), hi = new Date(Math.min(a1, b1)); if (lo > hi) continue;
    if (String(a.start).includes('T') && String(b.start).includes('T') && !(a.start < b.end && b.start < a.end)) continue;
    const r = a.stream === 'appe' ? a : b.stream === 'appe' ? b : null, o = r === a ? b : a, soft = a.soft || b.soft, timed = String(a.start).includes('T') || String(b.start).includes('T');
    out.push({ kind: r && (soft || timed) ? 'Check' : 'Clash', from: ymd(lo), to: ymd(hi), text: r && (soft || timed) ? `${o.title} falls on a ${r.title.split(' ·')[0]} day. Check rotation hours.` : `${a.title} overlaps ${b.title}` });
  }
  return out.sort((a, b) => a.from < b.from ? -1 : 1);
}

const VIEWS = () => [['today', 'Today'], ['inbox', 'Suggestions'], ['timeline', 'Timeline'], ['month', 'Month'], ['week', 'Week'], ['plan', U().planNav || 'Plan'], ['decisions', 'Decisions'], ['people', 'People'], ['taqn', U().programNav || 'Program'], ['files', 'Files']];
const U = () => D.ui || {};
function nav() {
  const open = D.decisions.filter(d => !d.done).length, inb = (INBOX.items || []).filter(i => i.state === 'open').length;
  $('nav').innerHTML = VIEWS().map(([k, l]) => `<button data-v="${k}" class="${ui.view === k ? 'on' : ''}">${l}${k === 'decisions' && open ? `<i>${open}</i>` : ''}${k === 'inbox' && inb ? `<i>${inb}</i>` : ''}${k === 'plan' && !booked() ? '<i>!</i>' : ''}</button>`).join('') + `<button class="out" data-out="1">Sign out</button>`;
}
function row(e) { return `<div class="row" tabindex="0" data-id="${esc(e.id)}"><span class="d">${fr(e.start, e.end)}${tm(e.start) ? '<br>' + tm(e.start) : ''}</span><span>${sw(e.stream)}${esc(e.title)}${e.ar ? ` <span class="ar" style="color:var(--mute)">${esc(e.ar)}</span>` : ''}</span>${e.status !== 'confirmed' ? stTag(e.status) : '<span></span>'}</div>`; }

function vToday(E) {
  const up = E.filter(e => full(e.start) && !e.rrule && e.status !== 'cancelled' && (full(e.end) ? pd(e.end) : pd(e.start)) >= TODAY).sort((a, b) => a.start < b.start ? -1 : 1);
  const next14 = up.filter(e => daysUntil(e.start) <= 14 && e.stream !== 'appe' && e.status !== 'suggested');
  const keys = (U().countdowns || []).map(([id, l]) => [E.find(e => e.id === id), l]).filter(([e]) => e && daysUntil(e.start) >= 0 && e.status !== 'cancelled');
  const r = rot(E, TODAY), dec = D.decisions.filter(d => !d.done).sort((a, b) => a.due < b.due ? -1 : 1).slice(0, 5);
  const inb = (INBOX.items || []).filter(i => i.state === 'open').length;
  return `<h1>${TODAY.toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' })}<span class="ar">${new Intl.DateTimeFormat('ar-SA-u-ca-islamic-umalqura', { day: 'numeric', month: 'long' }).format(TODAY)}</span></h1>
  <p class="lede">${r ? `Rotation: <b>${esc(r.title)}</b> until ${fd(r.end)}.` : brk(E, TODAY) ? `On break: ${esc(brk(E, TODAY).title)}.` : 'No rotation today.'}${inb ? ` · <a href="#" data-go="inbox">${inb} suggestion${inb > 1 ? 's' : ''} waiting</a>` : ''}</p>
  ${booked() || !U().planAlert ? '' : `<div class="alert"><b>${esc(U().planAlert[0])}</b><span>${esc(U().planAlert[1])}</span><button class="btn p" data-go="plan">Open the plan</button></div>`}
  <div class="count">${keys.map(([e, l]) => `<div><b>${daysUntil(e.start)}</b><span>days to ${esc(l)}</span><small>${fr(e.start, e.end)}${e.status !== 'confirmed' ? ' · ' + e.status : ''}</small></div>`).join('')}</div>
  <div class="grid g2"><section><h2>Next 14 days <small>click to edit</small></h2>${next14.map(row).join('') || '<p class="lede">Nothing dated.</p>'}</section>
  <section><h2>Waiting on you <small>${dec.length} open</small></h2>${dec.map(d => `<label class="chk"><input type="checkbox" data-dec="${d.id}"><span>${sw(d.stream)}${esc(d.q)}</span><span class="d">${fd(d.due)}</span></label>`).join('')}
  <h2 style="margin-top:26px">Clashes</h2>${conflicts(E).filter(c => pd(c.to) >= TODAY).slice(0, 5).map(c => `<div class="conf"><b class="${c.kind === 'Check' ? 'k' : ''}">${c.kind}</b> · ${fr(c.from, c.to)} · ${esc(c.text)}</div>`).join('')}</section></div>`;
}

function vInbox() {
  const items = (INBOX.items || []).slice().sort((a, b) => (a.state !== 'open') - (b.state !== 'open') || (a.created < b.created ? 1 : -1));
  const open = items.filter(i => i.state === 'open');
  return `<h1>Suggestions<span class="ar">اقتراحات</span></h1>
  <p class="lede">${esc(U().inboxLede || 'Suggestions wait here until you approve them.')}</p>
  ${open.length ? '' : '<p class="lede"><b>Nothing waiting.</b></p>'}
  ${items.slice(0, 40).map(i => { const e = i.event || {}; return `<div class="inb"><div><div class="ev">${sw(e.stream || 'routine')}<b>${esc(i.kind)}</b> · ${esc(e.title || i.target || '')}${e.start ? ' · ' + fr(e.start, e.end) + (tm(e.start) ? ' ' + tm(e.start) : '') : ''} ${e.status ? stTag(e.status) : ''}</div><div class="why">${esc(i.why || '')}</div><div class="src">${esc(i.evidence || '')} · ${esc(i.created || '')}</div></div>
   <div class="acts">${i.state === 'open' ? `<button class="btn" data-ix="${esc(i.id)}" data-act="reject">Reject</button><button class="btn p" data-ix="${esc(i.id)}" data-act="approve">Approve</button>` : `<span class="st ${i.state === 'approved' ? 'confirmed' : 'cancelled'}">${esc(i.state)}</span>`}</div></div>`; }).join('')}`;
}

function vTimeline(E) {
  const T0 = new Date(2026, 11, 1), T1 = new Date(2027, 8, 1), sp = T1 - T0, x = d => Math.max(0, (pd(d) - T0) / sp * 100), xe = d => { const t = pd(d); t.setDate(t.getDate() + 1); return Math.min(100, (t - T0) / sp * 100); };
  const span = e => { const a = full(e.start) ? e.start : e.start + '-01'; let b; if (full(e.end)) b = e.end; else if (e.end) { const m = pd(e.end); b = ymd(new Date(m.getFullYear(), m.getMonth() + 1, 0)); } else if (full(e.start)) b = e.start; else { const m = pd(e.start); b = ymd(new Date(m.getFullYear(), m.getMonth() + 1, 0)); } return [a, b]; };
  const draw = e => {
    if (e.rrule || e.status === 'cancelled') return ''; const [a, b] = span(e), l = x(a), w = xe(b) - l;
    if (w < 1.2 && !e.end) return `<div class="dia" data-id="${esc(e.id)}" title="${esc(e.title)} · ${fr(e.start)}" style="left:${l}%;background:${S[e.stream].color}"></div>`;
    const c = e.status === 'tentative' ? ' tent' : e.status === 'pending' ? ' pend' : e.status === 'suggested' ? ' sugg' : '', bk = e.stream === 'break' ? ' brk' : '';
    const t = (U().labels || {})[e.id] ?? e.title.replace('Suggested: ', '').split(' · ')[0];
    const lab = t.length * 0.95 < w ? t : (t.split(' ')[0].length * 0.95 < w ? t.split(' ')[0] : '');
    return `<div class="bar${c}${bk}" data-id="${esc(e.id)}" title="${esc(e.title)} · ${fr(e.start, e.end)}" style="left:${l}%;width:${Math.max(w, .8)}%;background:${S[e.stream].color};--c:${S[e.stream].color}">${esc(lab)}</div>`;
  };
  const lanes = Object.keys(S).filter(k => k !== 'routine').map(k => [k, k === 'break' ? 'Holidays' : S[k].name, k === 'appe' ? (e => e.stream === 'appe' || (e.stream === 'break' && e.id.startsWith('brk'))) : k === 'break' ? (e => e.stream === 'break' && !e.id.startsWith('brk')) : (e => e.stream === k && !e.marker)]);
  return `<h1>Timeline<span class="ar">الخط الزمني</span></h1><p class="lede">December to August. Solid bars are confirmed, striped tentative, dashed pending, dotted suggestions. Click any bar to edit it.</p>
  <p class="tl-hint">Swipe sideways to see all months.</p><div class="tl"><div class="tl-in"><div class="tm"><div></div>${['Dec', 'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug'].map(m => `<div>${m}</div>`).join('')}</div>
  <div style="position:relative">${lanes.map(([k, l, f]) => `<div class="tr"><div class="l">${l}</div><div class="t">${E.filter(f || (e => e.stream === k)).map(draw).join('')}</div></div>`).join('')}
  <div style="position:absolute;left:120px;right:0;top:0;bottom:0;pointer-events:none"><div class="now" style="left:${x(ymd(TODAY))}%"></div></div></div></div></div>`;
}

function vMonth(E) {
  const m0 = ui.month ? pd(ui.month) : new Date(TODAY.getFullYear(), TODAY.getMonth(), 1), y = m0.getFullYear(), m = m0.getMonth();
  const n = new Date(y, m + 1, 0).getDate(), lead = new Date(y, m, 1).getDay(), cells = Math.ceil((lead + n) / 7) * 7;
  const sel = ui.day && pd(ui.day).getMonth() === m && pd(ui.day).getFullYear() === y ? ui.day : (TODAY.getMonth() === m && TODAY.getFullYear() === y ? ymd(TODAY) : ymd(new Date(y, m, 1)));
  let g = DOW.map(d => `<div class="h">${d}</div>`).join('');
  for (let c = 0; c < cells; c++) {
    const dd = c - lead + 1; if (dd < 1 || dd > n) { g += '<div class="c o"></div>'; continue; }
    const d = new Date(y, m, dd), r = rot(E, d), b = brk(E, d), ev = onDay(E, d);
    g += `<div class="c${d.getDay() >= 5 ? ' we' : ''}${b ? ' bk' : ''}${+d === +TODAY ? ' today' : ''}${ev.length ? ' has' : ''}${ymd(d) === sel ? ' sel' : ''}" data-day="${ymd(d)}">${r && d.getDay() < 5 ? `<div class="rs" style="background:${S.appe.color}${r.status === 'tentative' ? '88' : ''}" title="${esc(r.title)}"></div>` : ''}<span class="n">${dd}</span><span class="hj">${hj.format(d)}</span>
    ${ev.slice(0, 4).map(e => `<div class="e${e.status === 'tentative' || e.status === 'pending' ? ' i' : ''}${e.status === 'suggested' ? ' s' : ''}${e.rrule ? ' x' : ''}" data-id="${esc(e.id)}" style="--c:${S[e.stream].color}" title="${esc(e.title)}">${tm(e.start) ? tm(e.start) + ' ' : ''}${esc(e.title.replace('Suggested: ', ''))}</div>`).join('')}${ev.length > 4 ? `<div class="e x">+${ev.length - 4}</div>` : ''}</div>`;
  }
  const HM = new Intl.DateTimeFormat('ar-SA-u-ca-islamic-umalqura', { month: 'long' }), h1 = HM.format(new Date(y, m, 1)), h2 = HM.format(new Date(y, m, n));
  return `<h1>Month<span class="ar">${h1 === h2 ? h1 : h1 + ' – ' + h2}</span></h1>
  <div class="mhead"><b>${MONL[m]} ${y}</b><button class="btn" data-m="${ymd(new Date(y, m - 1, 1))}">‹ Prev</button><button class="btn" data-m="${ymd(new Date(TODAY.getFullYear(), TODAY.getMonth(), 1))}">Today</button><button class="btn" data-m="${ymd(new Date(y, m + 1, 1))}">Next ›</button><button class="btn p" data-add="${ymd(new Date(y, m, 1))}">+ Event</button></div>
  <div class="mg">${g}</div><p class="src" style="margin-top:10px">Tap a day to see it below. Green edge: rotation day. Sand: break. Small Arabic numbers: Hijri day (Umm al-Qura).</p>
  <section class="day">${dayAgenda(E, pd(sel))}</section>`;
}
function dayAgenda(E, d) {
  const r = d.getDay() < 5 ? rot(E, d) : null, b = brk(E, d), ev = onDay(E, d);
  return `<h2>${DOW[d.getDay()]} ${d.getDate()} ${MONL[d.getMonth()]} <small class="ar">${new Intl.DateTimeFormat('ar-SA-u-ca-islamic-umalqura', { day: 'numeric', month: 'long' }).format(d)}</small></h2>
  ${r ? `<div class="row" data-id="${esc(r.id)}"><span class="d">All day</span><span>${sw('appe')}${esc(r.title)}</span><span></span></div>` : ''}${b ? `<div class="row" data-id="${esc(b.id)}"><span class="d">All day</span><span>${sw('break')}${esc(b.title)}</span><span></span></div>` : ''}
  ${ev.map(row).join('') || (r || b ? '' : '<p class="lede">Nothing on this day.</p>')}
  <p style="margin-top:12px"><button class="btn p" data-add="${ymd(d)}">+ Event on this day</button></p>`;
}

function vWeek(E) {
  const w0 = ui.week ? pd(ui.week) : new Date(TODAY.getFullYear(), TODAY.getMonth(), TODAY.getDate() - TODAY.getDay());
  const days = [...Array(7)].map((_, i) => new Date(w0.getFullYear(), w0.getMonth(), w0.getDate() + i));
  const load = d => { let h = rot(E, d) && d.getDay() < 5 ? 8 : 0; for (const e of onDay(E, d)) { if (e.status === 'suggested') continue; if (String(e.start).includes('T') && e.end) h += (new Date(e.end) - new Date(e.start)) / 36e5; else if (!e.marker && e.stream !== 'break') h += 4; } return Math.min(h, 14); };
  const tot = days.reduce((a, d) => a + load(d), 0);
  return `<h1>Week<span class="ar">الأسبوع</span></h1><p class="lede">Week of ${fd(ymd(w0))}. Estimated load ${Math.round(tot)} h. A rotation day counts as 8 h until you add your real hours. Green lines show evenings that are free for study or rest.</p>
  <div class="mhead"><button class="btn" data-w="${ymd(new Date(w0.getFullYear(), w0.getMonth(), w0.getDate() - 7))}">‹ Prev</button><button class="btn" data-w="${ymd(new Date(TODAY.getFullYear(), TODAY.getMonth(), TODAY.getDate() - TODAY.getDay()))}">This week</button><button class="btn" data-w="${ymd(new Date(w0.getFullYear(), w0.getMonth(), w0.getDate() + 7))}">Next ›</button></div>
  <div class="wk">${days.map(d => {
    const r = rot(E, d) && d.getDay() < 5 ? rot(E, d) : null, ev = onDay(E, d), h = load(d), eve = !ev.some(e => String(e.start).includes('T') && +e.start.slice(11, 13) >= 17 && !e.rrule);
    return `<div class="wd"><h3><span>${DOW[d.getDay()]} ${d.getDate()}</span><span style="color:var(--mute);font-weight:400">${Math.round(h)} h</span></h3><div class="ld"><i style="width:${h / 14 * 100}%"></i></div>
    ${r ? `<div class="it" style="--c:${S.appe.color}" data-id="${r.id}">${esc(r.title.split(' ·')[0])} · rotation</div>` : ''}${ev.map(e => `<div class="it" style="--c:${S[e.stream].color}" data-id="${esc(e.id)}">${tm(e.start) ? tm(e.start) + ' · ' : ''}${esc(e.title.replace('Suggested: ', '→ '))}</div>`).join('')}
    ${eve && h < 12 ? '<div class="fr">Evening free · study or rest</div>' : ''}</div>`;
  }).join('')}</div>`;
}

function vPlan() {
  const sp = D.plan, done = sp.steps.filter(s => s.status === 'done').length;
  return `<h1>${esc(U().planTitle || 'Plan')}<span class="ar">${esc(U().planTitleAr || '')}</span></h1>
  ${booked() ? `<div class="alert" style="border-color:var(--green);background:#E6F0EA"><b>Booked.</b><span>The Sunday reminder is off. Add your exam date as an event.</span><button class="btn" data-book="0">Undo</button></div>` : `<div class="alert"><b>Not booked.</b><span>${done}/${sp.steps.length} steps done. The Sunday 9 AM reminder stays on until you mark it booked.</span><button class="btn p" data-book="1">I booked it</button></div>`}
  <div class="grid g3"><section><h2>Steps</h2>${sp.steps.map(s => `<label class="chk${s.status === 'done' ? ' done' : ''}"><input type="checkbox" data-step="${s.id}" ${s.status === 'done' ? 'checked' : ''}><span>${esc(s.title)}</span><span class="d">${fd(s.due)}</span></label>`).join('')}
   <h2 style="margin-top:24px">From the official guide</h2>${sp.facts.map(f => `<p style="font-size:15px;margin:0 0 10px">${esc(f)}</p>`).join('')}</section>
  <section><h2>Exam windows</h2>${sp.windows.map(w => `<div class="win${w.fit === 'best' ? ' best' : ''}"><b class="l">${w.id}</b><div><b>${esc(w.label)}</b> <span class="src">${fr(w.from, w.to)} · ${w.fit}</span><br><span style="font-size:15px">${esc(w.why)}</span></div></div>`).join('')}</section>
  <section><h2>Preparation</h2>${sp.prep.map(p => `<div style="padding:10px 0;border-bottom:1px solid var(--rule)"><b>${esc(p.phase)}</b> <span class="src">${fr(p.from, p.to)}</span><br><i>${esc(p.load)}</i><br><span style="font-size:15px">${esc(p.focus)}</span></div>`).join('')}
   <h2 style="margin-top:24px">Sources</h2>${sp.official.map(o => `<p style="margin:0 0 8px"><a href="${esc(o.url)}" target="_blank" rel="noopener noreferrer">${esc(o.label)}</a></p>`).join('')}<p class="src">${esc(sp.resources_note)}</p></section></div>`;
}

function vDecisions() {
  const L = [...D.decisions].sort((a, b) => a.due < b.due ? -1 : 1);
  return `<h1>Decisions<span class="ar">قرارات</span></h1><p class="lede">Each of these needs your answer. Tick one when it's settled, then update the matching event's date or status.</p>
  ${L.map(d => `<label class="chk${d.done ? ' done' : ''}"><input type="checkbox" data-dec="${d.id}" ${d.done ? 'checked' : ''}><span>${sw(d.stream)}${esc(d.q)}</span><span class="d">by ${fd(d.due)}</span></label>`).join('')}
  <h2 style="margin-top:28px">All clashes</h2>${conflicts(events()).map(c => `<div class="conf"><b class="${c.kind === 'Check' ? 'k' : ''}">${c.kind}</b> · ${fr(c.from, c.to)} · ${esc(c.text)}</div>`).join('')}`;
}

function vPeople(E) {
  const core = U().core || [], P = D.people.filter(p => core.includes(p.id)).concat(D.people.filter(p => !core.includes(p.id)));
  return `<h1>People<span class="ar">فريق العمل</span></h1><p class="lede">One workspace per person: what you share with them, and your notes. The notes are saved to your private repo.</p>
  <div class="grid g3">${P.map(p => {
    const rel = E.filter(e => e.with === p.id || (core.includes(p.id) && p.streams.includes(e.stream) && !e.rrule && full(e.start) && e.status !== 'cancelled' && (full(e.end) ? pd(e.end) : pd(e.start)) >= TODAY)).slice(0, 4);
    return `<section class="person"><h3>${esc(p.name)}<span class="ar">${esc(p.ar)}</span></h3><p class="src" style="margin:4px 0 10px">${esc(p.role)} · ${esc(p.cadence)}</p>${rel.map(row).join('')}<textarea data-note="${p.id}" placeholder="Notes, agenda, follow-ups…">${esc(D.notes[p.id] || '')}</textarea></section>`;
  }).join('')}</div>`;
}

function vTaqn(E) {
  const pk = Object.keys(D.programs || {})[0]; if (!pk) return '<h1>Program</h1>';
  const T = D.programs[pk];
  return `<h1>${esc(T.name)}<span class="ar">${esc(T.ar || '')}</span></h1><p class="lede">${esc(T.goal)} ${esc(T.status)}</p>
  <div class="grid g2"><section><h2>Sessions <small>${esc(T.when || '')}</small></h2>${T.sessions.map(s => `<div class="row" style="grid-template-columns:40px 1fr;cursor:default"><b style="font:700 26px ThmD;color:${(S[T.stream]||{}).color}">${s.n}</b><span><b>${esc(s.topic)}</b> <span class="ar" style="color:var(--clay)">${esc(s.ar)}</span><br><span class="ar">${esc(s.speaker_ar)}</span> <span class="src">· ${esc(s.speaker)}${s.state ? ' · ' + esc(s.state) : ''}</span></span></div>`).join('')}</section>
  <section><h2>Dates <small>from the draft</small></h2>${E.filter(e => e.stream === T.stream && full(e.start)).sort((a, b) => a.start < b.start ? -1 : 1).map(row).join('')}
  <h2 style="margin-top:24px">Targets</h2><p style="margin:0">${esc(T.audience)}<br>${esc(T.kpis)}<br>Budget: ${esc(T.budget)}</p></section></div>`;
}

function vFiles() {
  const F = [['planner.pdf', 'Printable planner (PDF, 15 pages)'], ['master-planner.png', 'Master image (4K)'], ['commitments.ics', 'Calendar file: your commitments'], ['suggestions.ics', 'Calendar file: suggestions only'], ['data/log.md', 'Daily check log']];
  return `<h1>Files<span class="ar">الملفات</span></h1><p class="lede">Served from your private repo, only while you're signed in. ${esc(U().filesNote || '')} "Export .ics" below always uses today's data.</p>
  <div class="files">${F.map(([p, l]) => `<a href="/api/file?p=${encodeURIComponent(p)}&dl=1">${esc(l)}<span class="src">${esc(p)}</span></a>`).join('')}</div>
  <p style="margin-top:20px"><button class="btn" data-x="ics">Export .ics from today's data</button></p>`;
}

function render() {
  if (!D) return; nav(); saveUi(); const E = events(), v = ui.view;
  $('main').innerHTML = v === 'inbox' ? vInbox() : v === 'timeline' ? vTimeline(E) : v === 'month' ? vMonth(E) : v === 'week' ? vWeek(E) : v === 'plan' ? vPlan() : v === 'decisions' ? vDecisions() : v === 'people' ? vPeople(E) : v === 'taqn' ? vTaqn(E) : v === 'files' ? vFiles() : vToday(E);
}

/* ---------- editing ---------- */
const dlg = $('dlg'), ef = $('ef');
function edit(id, addDate) {
  const e = id ? D.events.find(x => x.id === id) : { id: 'u' + Date.now().toString(36), stream: 'routine', title: '', start: addDate, allDay: true, status: 'confirmed', source: 'chat' };
  if (!e) return; const timed = String(e.start).includes('T');
  ef.innerHTML = `<h2 style="margin:0">${id ? 'Edit event' : 'New event'}</h2>
  <label>Title<input id="f-title" value="${esc(e.title)}" required></label>
  <div class="two"><label>Workstream<select id="f-stream">${Object.entries(S).map(([k, v]) => `<option value="${k}" ${k === e.stream ? 'selected' : ''}>${esc(v.name)}</option>`).join('')}</select></label>
  <label>Status<select id="f-status">${D.meta.statuses.map(s => `<option ${s === e.status ? 'selected' : ''}>${s}</option>`).join('')}</select></label></div>
  <div class="two"><label>Start date<input id="f-sd" type="date" value="${full(e.start) ? e.start.slice(0, 10) : ''}"></label><label>End date<input id="f-ed" type="date" value="${full(e.end) ? e.end.slice(0, 10) : ''}"></label></div>
  <div class="two"><label>Start time<input id="f-st" type="time" value="${timed ? e.start.slice(11, 16) : ''}"></label><label>End time<input id="f-et" type="time" value="${timed && e.end ? e.end.slice(11, 16) : ''}"></label></div>
  <label>Note<textarea id="f-note" style="min-height:70px">${esc(e.note || '')}</textarea></label>
  <p class="src" style="margin:0">Source: ${esc(D.meta.sources[e.source] || e.source)}${e.rrule ? ' · repeats weekly' : ''}</p>
  <div class="acts">${id ? '<button class="btn" value="del" type="submit">Delete</button>' : ''}<button class="btn" value="cancel" type="submit">Cancel</button><button class="btn p" value="ok" type="submit">Save</button></div>`;
  dlg.returnValue = ''; dlg.showModal();
  dlg.onclose = () => {
    const r = dlg.returnValue;
    if (r === 'del') { D.events = D.events.filter(x => x.id !== e.id); persist(`delete ${e.title}`); render(); return; }
    if (r !== 'ok') return; const g = i => $(i).value; if (!g('f-sd')) return;
    const s = g('f-st') ? `${g('f-sd')}T${g('f-st')}` : g('f-sd');
    const en = g('f-st') ? `${g('f-ed') || g('f-sd')}T${g('f-et') || g('f-st')}` : (g('f-ed') || undefined);
    Object.assign(e, { title: g('f-title'), stream: g('f-stream'), status: g('f-status'), start: s, note: g('f-note') || undefined, allDay: !g('f-st') });
    if (en) e.end = en; else delete e.end;
    if (!id) { e.source = 'chat'; D.events.push(e); }
    persist(`${id ? 'edit' : 'add'} ${e.title}`); render();
  };
}

/* ---------- export ---------- */
function download(name, text, type) { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], { type })); a.download = name; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 500); }
function ics(E) {
  const L = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Yazeed//Command Center//EN', 'X-WR-CALNAME:Yazeed · Commitments', 'BEGIN:VTIMEZONE', 'TZID:Asia/Riyadh', 'BEGIN:STANDARD', 'DTSTART:19700101T000000', 'TZOFFSETFROM:+0300', 'TZOFFSETTO:+0300', 'END:STANDARD', 'END:VTIMEZONE'];
  const e2 = t => String(t).replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\n/g, '\\n');
  for (const e of E) {
    if (!full(e.start) || ['suggested', 'cancelled', 'completed'].includes(e.status) || e.id === 'plan' || (e.id === U().reminderId && booked())) continue;
    L.push('BEGIN:VEVENT', `UID:${e.id}@yazeed-command-center`, 'DTSTAMP:' + new Date().toISOString().replace(/[-:]/g, '').slice(0, 15) + 'Z');
    if (String(e.start).includes('T')) L.push(`DTSTART;TZID=Asia/Riyadh:${e.start.replace(/[-:]/g, '')}00`, `DTEND;TZID=Asia/Riyadh:${(e.end || e.start).replace(/[-:]/g, '')}00`);
    else { const b = full(e.end) ? pd(e.end) : pd(e.start); b.setDate(b.getDate() + 1); L.push(`DTSTART;VALUE=DATE:${e.start.slice(0, 10).replace(/-/g, '')}`, `DTEND;VALUE=DATE:${ymd(b).replace(/-/g, '')}`); }
    if (e.rrule) L.push('RRULE:' + e.rrule);
    L.push('SUMMARY:' + e2(e.title), 'DESCRIPTION:' + e2(`Status: ${e.status}${e.note ? '\n' + e.note : ''}`), 'STATUS:' + (e.status === 'confirmed' ? 'CONFIRMED' : 'TENTATIVE'), 'END:VEVENT');
  }
  L.push('END:VCALENDAR'); return L.join('\r\n') + '\r\n';
}

/* ---------- events ---------- */
document.addEventListener('click', async ev => {
  if (!D) return;
  const t = ev.target.closest('[data-v],[data-id],[data-go],[data-m],[data-w],[data-add],[data-book],[data-x],[data-ix],[data-out],[data-day]'); if (!t) return;
  if (t.dataset.out) { logout(); return; }
  if (t.dataset.v) { ui.view = t.dataset.v; render(); window.scrollTo(0, 0); }
  else if (t.dataset.go) { ev.preventDefault(); ui.view = t.dataset.go; render(); }
  else if (t.dataset.m) { ui.month = t.dataset.m; render(); }
  else if (t.dataset.w) { ui.week = t.dataset.w; render(); }
  else if (t.dataset.add) edit(null, t.dataset.add);
  else if (t.dataset.book) {
    D.plan.status = t.dataset.book === '1' ? 'booked' : 'not booked';
    const rem = D.events.find(e => e.id === U().reminderId); if (rem) rem.status = booked() ? 'completed' : 'confirmed';
    persist(booked() ? 'plan: booked' : 'plan: not booked'); render();
  }
  else if (t.dataset.x === 'ics') download('commitments.ics', ics(events()), 'text/calendar');
  else if (t.dataset.ix) {
    t.disabled = true;
    const r = await api('/api/inbox', { method: 'POST', body: JSON.stringify({ id: t.dataset.ix, action: t.dataset.act }) });
    if (r.status === 200) { toast(t.dataset.act === 'approve' ? 'Added to your schedule' : 'Rejected'); await load(); }
    else if (r.status === 409) { toast('Data changed meanwhile. Reloaded; try again.', true); await load(); }
    else { toast('Could not update the suggestion', true); t.disabled = false; }
  }
  else if (t.dataset.id && t.tagName !== 'INPUT') edit(t.dataset.id);
  else if (t.dataset.day) { ui.day = t.dataset.day; render(); const s = document.querySelector('.day'); if (s && innerWidth < 900) s.scrollIntoView({ behavior: 'smooth', block: 'start' }); }
});
document.addEventListener('keydown', ev => { if (ev.key === 'Enter' && ev.target.classList && ev.target.classList.contains('row') && ev.target.dataset.id) edit(ev.target.dataset.id); });
document.addEventListener('change', ev => {
  const t = ev.target; if (!D) return;
  if (t.dataset.dec) { const d = D.decisions.find(x => x.id === t.dataset.dec); d.done = t.checked; persist(`${t.checked ? 'settled' : 'reopened'} decision ${d.id}`); render(); }
  else if (t.dataset.step) { const s = D.plan.steps.find(x => x.id === t.dataset.step); s.status = t.checked ? 'done' : 'pending'; persist(`plan step ${s.id} ${s.status}`); render(); }
});
let noteT;
document.addEventListener('input', ev => { const t = ev.target; if (t.dataset && t.dataset.note) { D.notes[t.dataset.note] = t.value; clearTimeout(noteT); noteT = setTimeout(() => persist(`notes for ${t.dataset.note}`), 1200); } });
window.addEventListener('beforeunload', e => { if (pendingMsg.length || saving) { e.preventDefault(); e.returnValue = ''; } });

boot();
})();
