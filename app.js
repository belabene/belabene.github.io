'use strict';
const $ = s => document.querySelector(s);
const KEY = 'arbeitszeit.v1';
const MIN = 60000;

let db = load();
function load() {
  try {
    const d = JSON.parse(localStorage.getItem(KEY));
    if (d && Array.isArray(d.entries)) return { settings: { targetDay: 8, autoPause: 0 }, running: null, ...d };
  } catch (e) {}
  return { entries: [], running: null, settings: { targetDay: 8, autoPause: 0 } };
}
function save() { localStorage.setItem(KEY, JSON.stringify(db)); }

/* ---------- Hilfsfunktionen ---------- */
const pad = n => String(n).padStart(2, '0');
const fmtHM = ms => { const m = Math.max(0, Math.round(ms / MIN)); return `${Math.floor(m / 60)}:${pad(m % 60)}`; };
const fmtHMS = ms => { const s = Math.max(0, Math.floor(ms / 1000)); return `${pad(Math.floor(s / 3600))}:${pad(Math.floor(s / 60) % 60)}:${pad(s % 60)}`; };
const fmtTime = t => new Date(t).toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' });
const dayKey = t => { const d = new Date(t); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; };
const monthKey = t => dayKey(t).slice(0, 7);
const toLocalInput = t => { const d = new Date(t); return `${dayKey(t)}T${pad(d.getHours())}:${pad(d.getMinutes())}`; };
const netMs = e => e.end - e.start - (e.pauseMin || 0) * MIN;
const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
function startOfWeek(t) { const d = new Date(t); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); return d.getTime(); }
function toast(msg) { const t = $('#toast'); t.textContent = msg; t.classList.add('show'); clearTimeout(toast.t); toast.t = setTimeout(() => t.classList.remove('show'), 2200); }

function runningNet(now = Date.now()) {
  const r = db.running; if (!r) return 0;
  const paused = r.pauseMs + (r.pauseStart ? now - r.pauseStart : 0);
  return now - r.start - paused;
}

/* ---------- Stempeluhr ---------- */
function startWork() {
  db.running = { start: Date.now(), pauseMs: 0, pauseStart: null, project: $('#project').value.trim(), note: $('#note').value.trim() };
  save(); render(); toast('Gestartet');
}
function togglePause() {
  const r = db.running; if (!r) return;
  if (r.pauseStart) { r.pauseMs += Date.now() - r.pauseStart; r.pauseStart = null; }
  else r.pauseStart = Date.now();
  save(); render();
}
function stopWork() {
  const r = db.running; if (!r) return;
  const end = Date.now();
  if (r.pauseStart) { r.pauseMs += end - r.pauseStart; r.pauseStart = null; }
  let pauseMin = Math.round(r.pauseMs / MIN);
  const auto = Number(db.settings.autoPause) || 0;
  if (!pauseMin && auto && end - r.start > 6 * 60 * MIN) pauseMin = auto;
  db.entries.push({
    id: crypto.randomUUID ? crypto.randomUUID() : String(end) + Math.random(),
    start: r.start, end, pauseMin,
    project: $('#project').value.trim() || r.project, note: $('#note').value.trim() || r.note
  });
  db.running = null; $('#note').value = '';
  save(); render(); toast('Gespeichert: ' + fmtHM(end - r.start - pauseMin * MIN) + ' Std.');
}

/* ---------- Anzeige ---------- */
function sumRange(from, to, includeRunning = true) {
  let s = db.entries.filter(e => e.start >= from && e.start < to).reduce((a, e) => a + netMs(e), 0);
  if (includeRunning && db.running && db.running.start >= from && db.running.start < to) s += runningNet();
  return s;
}
function renderTimer() {
  const r = db.running, now = Date.now();
  const st = $('#status'), b = $('#btnMain'), p = $('#btnPause');
  if (r) {
    const paused = !!r.pauseStart;
    st.textContent = paused ? 'Pause' : 'Arbeitszeit läuft';
    st.className = 'status ' + (paused ? 'pause' : 'run');
    $('#elapsed').textContent = fmtHMS(runningNet(now));
    $('#since').textContent = 'seit ' + fmtTime(r.start) + ' Uhr';
    b.textContent = 'Stopp'; b.classList.add('stop');
    p.hidden = false; p.textContent = paused ? 'Weiter' : 'Pause';
  } else {
    st.textContent = 'Nicht gestartet'; st.className = 'status';
    $('#elapsed').textContent = '00:00:00'; $('#since').innerHTML = '&nbsp;';
    b.textContent = 'Start'; b.classList.remove('stop'); p.hidden = true;
  }
  const d = new Date(now);
  const day0 = new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  const mon0 = new Date(d.getFullYear(), d.getMonth(), 1).getTime();
  const mon1 = new Date(d.getFullYear(), d.getMonth() + 1, 1).getTime();
  const wk0 = startOfWeek(now);
  const target = Number(db.settings.targetDay) || 0;
  $('#sumToday').textContent = fmtHM(sumRange(day0, day0 + 864e5));
  $('#sumWeek').textContent = fmtHM(sumRange(wk0, wk0 + 7 * 864e5));
  $('#sumMonth').textContent = fmtHM(sumRange(mon0, mon1));
  $('#todayLabel').textContent = d.toLocaleDateString('de-DE', { weekday: 'long', day: '2-digit', month: 'long' });
}
function monthEntries() {
  const m = $('#monthSel').value;
  return db.entries.filter(e => monthKey(e.start) === m).sort((a, b) => b.start - a.start);
}
function renderList() {
  const list = monthEntries(), target = (Number(db.settings.targetDay) || 0) * 60 * MIN;
  const total = list.reduce((a, e) => a + netMs(e), 0);
  const days = new Set(list.map(e => dayKey(e.start))).size;
  const diff = total - days * target;
  $('#monthTotal').innerHTML = `Gesamt: ${fmtHM(total)} Std. an ${days} Tag(en)` +
    (target ? `<br><span class="muted">Saldo zum Soll: ${diff >= 0 ? '+' : '−'}${fmtHM(Math.abs(diff))} Std.</span>` : '');
  if (!list.length) { $('#list').innerHTML = '<div class="empty">Keine Einträge in diesem Monat.</div>'; return; }
  let html = '', cur = '';
  for (const e of list) {
    const k = dayKey(e.start);
    if (k !== cur) {
      cur = k;
      const dayTotal = list.filter(x => dayKey(x.start) === k).reduce((a, x) => a + netMs(x), 0);
      html += `<div class="day"><span>${new Date(e.start).toLocaleDateString('de-DE', { weekday: 'short', day: '2-digit', month: '2-digit' })}</span><small>${fmtHM(dayTotal)} Std.</small></div>`;
    }
    html += `<div class="entry" data-id="${esc(e.id)}"><div><div class="t">${fmtTime(e.start)} – ${fmtTime(e.end)}${e.pauseMin ? ` <span class="muted">(${e.pauseMin} Min. Pause)</span>` : ''}</div>
      <div class="sub">${esc([e.project, e.note].filter(Boolean).join(' · ')) || '&nbsp;'}</div></div><div class="d">${fmtHM(netMs(e))}</div></div>`;
  }
  $('#list').innerHTML = html;
}
function renderProjects() {
  const set = [...new Set(db.entries.map(e => e.project).filter(Boolean))].sort();
  $('#projects').innerHTML = set.map(p => `<option value="${esc(p)}">`).join('');
}
function render() {
  if (db.running) { if (!$('#project').value) $('#project').value = db.running.project || ''; }
  renderTimer(); renderList(); renderProjects();
}

/* ---------- Dialog ---------- */
let editId = null;
function openDlg(e) {
  editId = e ? e.id : null;
  $('#dlgTitle').textContent = e ? 'Eintrag bearbeiten' : 'Neuer Eintrag';
  const now = Date.now();
  $('#fStart').value = toLocalInput(e ? e.start : now - 8 * 60 * MIN);
  $('#fEnd').value = toLocalInput(e ? e.end : now);
  $('#fPause').value = e ? e.pauseMin || 0 : 0;
  $('#fProject').value = e ? e.project || '' : '';
  $('#fNote').value = e ? e.note || '' : '';
  $('#fDelete').style.display = e ? '' : 'none';
  $('#dlg').showModal();
}
$('#form').addEventListener('submit', ev => {
  const start = new Date($('#fStart').value).getTime(), end = new Date($('#fEnd').value).getTime();
  const pauseMin = Math.max(0, Number($('#fPause').value) || 0);
  if (!(end > start) || pauseMin * MIN >= end - start) { ev.preventDefault(); toast('Ende muss nach Beginn liegen'); return; }
  const data = { start, end, pauseMin, project: $('#fProject').value.trim(), note: $('#fNote').value.trim() };
  if (editId) Object.assign(db.entries.find(e => e.id === editId), data);
  else db.entries.push({ id: crypto.randomUUID ? crypto.randomUUID() : String(Date.now()), ...data });
  save(); $('#monthSel').value = monthKey(start); render(); toast('Gespeichert');
});
$('#fCancel').onclick = () => $('#dlg').close();
$('#fDelete').onclick = () => {
  if (!confirm('Eintrag löschen?')) return;
  db.entries = db.entries.filter(e => e.id !== editId);
  save(); $('#dlg').close(); render(); toast('Gelöscht');
};

/* ---------- Export / Sicherung ---------- */
function download(name, text, type) {
  if (window.Android && Android.saveFile) { Android.saveFile(name, type.split(';')[0], text); return; }
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([text], { type }));
  a.download = name; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}
$('#btnCsv').onclick = () => {
  const list = monthEntries().reverse();
  const q = s => `"${String(s ?? '').replace(/"/g, '""')}"`;
  const rows = [['Datum', 'Beginn', 'Ende', 'Pause (Min.)', 'Arbeitszeit (Std.)', 'Projekt', 'Notiz'].join(';')];
  for (const e of list) rows.push([
    new Date(e.start).toLocaleDateString('de-DE'), fmtTime(e.start), fmtTime(e.end), e.pauseMin || 0,
    (netMs(e) / 36e5).toFixed(2).replace('.', ','), q(e.project), q(e.note)].join(';'));
  download(`arbeitszeit-${$('#monthSel').value}.csv`, '﻿' + rows.join('\r\n'), 'text/csv;charset=utf-8');
};
$('#btnBackup').onclick = () => download(`arbeitszeit-sicherung-${dayKey(Date.now())}.json`, JSON.stringify(db, null, 2), 'application/json');
$('#fileRestore').onchange = async ev => {
  const f = ev.target.files[0]; if (!f) return;
  try {
    const d = JSON.parse(await f.text());
    if (!Array.isArray(d.entries)) throw 0;
    if (!confirm(`${d.entries.length} Einträge wiederherstellen? Aktuelle Daten werden ersetzt.`)) return;
    db = { settings: { targetDay: 8, autoPause: 0 }, running: null, ...d }; save(); render(); toast('Wiederhergestellt');
  } catch { toast('Ungültige Sicherungsdatei'); }
  ev.target.value = '';
};
$('#btnWipe').onclick = () => {
  if (confirm('Wirklich ALLE Daten löschen?') && confirm('Das kann nicht rückgängig gemacht werden.')) {
    db = { entries: [], running: null, settings: db.settings }; save(); render(); toast('Alles gelöscht');
  }
};

/* ---------- Events ---------- */
$('#btnMain').onclick = () => db.running ? stopWork() : startWork();
$('#btnPause').onclick = togglePause;
$('#btnAdd').onclick = () => openDlg(null);
$('#list').onclick = ev => { const el = ev.target.closest('.entry'); if (el) openDlg(db.entries.find(e => e.id === el.dataset.id)); };
$('#monthSel').onchange = renderList;
$('#targetDay').onchange = () => { db.settings.targetDay = Number($('#targetDay').value) || 0; save(); render(); };
$('#autoPause').onchange = () => { db.settings.autoPause = Number($('#autoPause').value) || 0; save(); };
document.querySelectorAll('.tabs button').forEach(b => b.onclick = () => {
  document.querySelectorAll('.tabs button, .tab').forEach(x => x.classList.remove('active'));
  b.classList.add('active'); $('#tab-' + b.dataset.tab).classList.add('active');
  if (b.dataset.tab === 'list') renderList();
});

$('#monthSel').value = monthKey(Date.now());
$('#targetDay').value = db.settings.targetDay;
$('#autoPause').value = db.settings.autoPause;
render();
setInterval(renderTimer, 1000);
document.addEventListener('visibilitychange', () => { if (!document.hidden) render(); });
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
