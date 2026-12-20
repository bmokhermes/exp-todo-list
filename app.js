'use strict';
/* 待辦 — own todo list. Local-only PWA. State: todo.v1 (tasks), todo.prefs.v1 (prefs). */
const BUILD = 'v1';
const LS_TASKS = 'todo.v1';
const LS_PREFS = 'todo.prefs.v1';
let tasks = [];
let prefs = { theme: 'auto', showDone: true, anim: true };
let projFilter = '';        // '' = all projects
let query = '';
let expanded = new Set();   // task ids with subtasks open
let seq = 0;                // render token (no async paint in this app, kept for parity)

const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const uid = () => 't' + Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
function todayStr(d = new Date()) { const p = n => String(n).padStart(2, '0'); return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate()); }
function addDays(base, n) { const d = new Date(base + 'T12:00:00'); d.setDate(d.getDate() + n); return todayStr(d); }
function dueLabel(due) {
  if (!due) return '';
  const t = todayStr(); const diff = Math.round((new Date(due + 'T12:00:00') - new Date(t + 'T12:00:00')) / 864e5);
  if (diff < 0) return diff === -1 ? '已過期 · 昨天' : '已過期 ' + (-diff) + ' 日';
  if (diff === 0) return '今天到期';
  if (diff === 1) return '明天到期';
  const d = new Date(due + 'T12:00:00');
  const wk = ['日', '一', '二', '三', '四', '五', '六'][d.getDay()];
  return d.getMonth() + 1 + '月' + d.getDate() + '日（週' + wk + '）';
}
const PRI_LABEL = ['低優先', '中優先', '高優先'];

/* ---------- storage ---------- */
function seed() {
  const t = todayStr(), tm = addDays(t, 1);
  return [
    { id: uid(), title: '試下撳圓圈完成呢項示範待辦', note: '示範資料，撳右上角垃圾桶就可以刪走。', due: t, pri: 1, project: '生活', done: false, createdAt: Date.now(), doneAt: null,
      subs: [{ id: uid(), title: '撳標題右邊嘅箭嘴展開子任務', done: false }, { id: uid(), title: '或者撳「詳情」改日期同優先級', done: false }] },
    { id: uid(), title: '覆一個今日要交嘅訊息', note: '', due: t, pri: 2, project: '工作', done: false, createdAt: Date.now(), doneAt: null, subs: [] },
    { id: uid(), title: '聽日出門前檢查背囊', note: '帶充電線。', due: tm, pri: 0, project: '', done: false, createdAt: Date.now(), doneAt: null, subs: [] },
    { id: uid(), title: '讀 10 頁書', note: '', due: null, pri: 0, project: '學習', done: true, createdAt: Date.now() - 864e5, doneAt: Date.now() - 36e5, subs: [] },
  ];
}
function load() {
  try { const raw = localStorage.getItem(LS_TASKS); tasks = raw === null ? seed() : JSON.parse(raw); if (!Array.isArray(tasks)) tasks = []; }
  catch { tasks = []; }
  if (!Array.isArray(tasks)) tasks = [];
  try { prefs = { ...prefs, ...JSON.parse(localStorage.getItem(LS_PREFS) || '{}') }; } catch { /* keep defaults */ }
  saveTasks(); savePrefs();
}
function saveTasks() { try { localStorage.setItem(LS_TASKS, JSON.stringify(tasks)); } catch {} }
function savePrefs() { try { localStorage.setItem(LS_PREFS, JSON.stringify(prefs)); } catch {} }

/* ---------- filtering / sorting ---------- */
function route() {
  const h = decodeURIComponent(location.hash || '#/');
  if (h.startsWith('#/all')) return 'all';
  if (h.startsWith('#/done')) return 'done';
  if (h.startsWith('#/settings')) return 'settings';
  return 'today';
}
function isTodayTask(t) { return !!t.due && t.due <= todayStr(); }
function byOrder(a, b) {
  if (a.done !== b.done) return a.done ? 1 : -1;
  if (a.due !== b.due) return !a.due ? 1 : !b.due ? -1 : a.due < b.due ? -1 : 1;
  if (a.pri !== b.pri) return b.pri - a.pri;
  return b.createdAt - a.createdAt;
}
function visibleTasks(view) {
  const q = query.trim().toLowerCase();
  return tasks.filter(t => {
    if (view === 'today' && !isTodayTask(t)) return false;
    if (view === 'done' && !t.done) return false;
    if (view !== 'done' && t.done && !prefs.showDone) return false;
    if (view === 'done' && false) return false;
    if (projFilter !== '__none__' && projFilter && t.project !== projFilter) return false;
    if (projFilter === '__none__' && t.project) return false;
    if (q && !(t.title + ' ' + t.note + ' ' + t.project).toLowerCase().includes(q)) return false;
    return true;
  }).sort(byOrder);
}
function projects() {
  const set = new Set(tasks.map(t => t.project).filter(Boolean));
  return [...set].sort((a, b) => a.localeCompare(b, 'zh-Hant'));
}

/* ---------- render ---------- */
const ICON_CHECK = '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4.5 12.5l5 5L19.5 7"/></svg>';
const ICON_CHEV = '<svg class="chev" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg>';
const ICON_EDIT = '<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M16.5 4.5l3 3L8 19l-4 1 1-4L16.5 4.5z"/></svg>';
const ICON_TRASH = '<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" aria-hidden="true"><path d="M4 7h16M9 7V5a1 1 0 011-1h4a1 1 0 011 1v2M6 7l1 13h10l1-13M10 11v6M14 11v6"/></svg>';

function taskHTML(t) {
  const tday = todayStr();
  const tags = [];
  if (t.due) {
    const cls = t.done ? '' : t.due < tday ? 'overdue' : t.due === tday ? 'due-today' : '';
    tags.push('<span class="tag ' + cls + '">' + esc(dueLabel(t.due)) + '</span>');
  }
  tags.push('<span class="tag pri' + t.pri + '"><span class="dot"></span>' + PRI_LABEL[t.pri] + '</span>');
  if (t.project) tags.push('<span class="tag">' + esc(t.project) + '</span>');
  const subsDone = t.subs.filter(s => s.done).length;
  const subCount = t.subs.length ? '<span class="subcount">子任務 ' + subsDone + '/' + t.subs.length + '</span>' : '';
  const open = expanded.has(t.id);
  const subsHTML = open ? '<div class="subs">' + t.subs.map(s =>
    '<div class="subrow' + (s.done ? ' done' : '') + '">' +
    '<button type="button" class="subcheck" data-act="sub-toggle" data-tid="' + t.id + '" data-sid="' + s.id + '" aria-pressed="' + s.done + '" aria-label="' + (s.done ? '標記未完成：' : '標記完成：') + esc(s.title) + '">' + ICON_CHECK + '</button>' +
    '<span class="st">' + esc(s.title) + '</span>' +
    '<button type="button" class="mini danger" data-act="sub-del" data-tid="' + t.id + '" data-sid="' + s.id + '" aria-label="刪除子任務：' + esc(s.title) + '">' + ICON_TRASH + '</button></div>'
  ).join('') +
    '<form class="subadd" data-tid="' + t.id + '"><input type="text" maxlength="200" placeholder="加子任務，撳 Enter" aria-label="加子任務"><button type="submit">加入</button></form></div>' : '';
  return '<div class="task' + (t.done ? ' done' : '') + '" data-tid="' + t.id + '">' +
    '<div class="task-main">' +
    '<button type="button" class="check" data-act="toggle" aria-pressed="' + t.done + '" aria-label="' + (t.done ? '標記未完成：' : '標記完成：') + esc(t.title) + '">' + ICON_CHECK + '</button>' +
    '<div class="task-body"><span class="task-title">' + esc(t.title) + '</span>' +
    (t.note ? '<p class="note">' + esc(t.note) + '</p>' : '') +
    '<div class="meta">' + tags.join('') + subCount + '</div></div>' +
    '<div class="task-actions">' +
    '<button type="button" class="mini' + (open ? ' open' : '') + '" data-act="expand" aria-expanded="' + open + '" aria-label="子任務">' + ICON_CHEV + '</button>' +
    '<button type="button" class="mini" data-act="edit" aria-label="編輯：' + esc(t.title) + '">' + ICON_EDIT + '</button>' +
    '<button type="button" class="mini danger" data-act="del" aria-label="刪除：' + esc(t.title) + '">' + ICON_TRASH + '</button>' +
    '</div></div>' + subsHTML + '</div>';
}

function render() {
  seq++;
  const view = route();
  const isSettings = view === 'settings';
  $('#view-list').hidden = isSettings;
  $('#view-settings').hidden = !isSettings;
  document.querySelectorAll('[data-nav]').forEach(a => a.classList.toggle('active', a.dataset.nav === view));
  if (isSettings) { renderSettings(); return; }

  const now = new Date();
  const wk = ['星期日', '星期一', '星期二', '星期三', '星期四', '星期五', '星期六'][now.getDay()];
  $('#today-eyebrow').textContent = now.getFullYear() + '年' + (now.getMonth() + 1) + '月' + now.getDate() + '日 · ' + wk;
  $('#view-title').textContent = view === 'today' ? '今日' : view === 'all' ? '全部待辦' : '已完成';

  const todayTasks = tasks.filter(isTodayTask);
  const todayOpen = todayTasks.filter(t => !t.done).length;
  const todayDone = todayTasks.length - todayOpen;
  const pct = todayTasks.length ? Math.round(todayDone / todayTasks.length * 100) : 0;
  $('#summary').textContent = view === 'done'
    ? tasks.filter(t => t.done).length + ' 項已完成'
    : todayTasks.length ? ('仲有 ' + todayOpen + ' 項未完成 · 已完成 ' + todayDone + ' 項') : '今日冇到期待辦，上面加一件啦。';
  $('#ring-num').textContent = pct + '%';
  $('#ring-fg').style.strokeDashoffset = (113.1 * (1 - pct / 100)).toFixed(1);
  $('#progress-bar').style.width = pct + '%';
  $('#progress').setAttribute('aria-valuenow', pct);

  $('#c-today').textContent = todayOpen || '';
  $('#c-all').textContent = tasks.filter(t => !t.done).length || '';
  $('#c-done').textContent = tasks.filter(t => t.done).length || '';

  // project chips
  const projs = projects(); const hasNone = tasks.some(t => !t.project);
  const chip = (val, label) => '<button type="button" class="chip' + (projFilter === val ? ' active' : '') + '" data-proj="' + esc(val) + '">' + esc(label) + '</button>';
  $('#proj-chips').innerHTML = chip('', '全部標籤') + projs.map(p => chip(p, p)).join('') + (hasNone ? chip('__none__', '未分類') : '');

  const list = visibleTasks(view);
  const open = list.filter(t => !t.done), done = list.filter(t => t.done);
  let html = open.map(taskHTML).join('');
  if (done.length) {
    if (view !== 'done' && open.length) html += '<p class="section-label">已完成</p>';
    html += done.map(taskHTML).join('');
  }
  // taskHTML is <li>; section label inside <ul> is invalid-ish — use a div container instead.
  $('#tasks').innerHTML = html;

  const empty = $('#empty');
  if (!list.length) {
    empty.hidden = false;
    const searching = query.trim() || projFilter;
    $('#empty-title').textContent = searching ? '搵唔到符合嘅待辦' : view === 'done' ? '未有已完成項目' : view === 'today' ? '今日清晒' : '冇待辦';
    $('#empty-sub').textContent = searching ? '試下清除搜尋或者揀其他標籤。' : view === 'today' ? '上面加一件，佢會即刻現身喺度。' : '撳上面 ＋ 加第一件啦。';
  } else empty.hidden = true;
}

function renderSettings() {
  $('#build-label').textContent = BUILD;
  $('#ver').textContent = BUILD;
  const themeSel = $('#pref-theme'); themeSel.value = prefs.theme;
  const sd = $('#pref-showdone'); sd.setAttribute('aria-checked', String(prefs.showDone));
  const an = $('#pref-anim'); an.setAttribute('aria-checked', String(prefs.anim));
  $('#clear-done-note').textContent = tasks.some(t => t.done) ? ('有 ' + tasks.filter(t => t.done).length + ' 項已完成，撳兩下確認清除') : '而家冇已完成項目';
}
function applyPrefs() {
  if (prefs.theme === 'auto') delete document.documentElement.dataset.theme;
  else document.documentElement.dataset.theme = prefs.theme;
  document.body.classList.toggle('anim-on', !!prefs.anim);
}

/* ---------- mutations ---------- */
function saveAndRender(msg) { saveTasks(); render(); if (msg) toast(msg); }
function findTask(id) { return tasks.find(t => t.id === id); }

let toastTimer = null;
function toast(msg) {
  const el = $('#toast'); el.textContent = msg; el.hidden = false;
  clearTimeout(toastTimer); toastTimer = setTimeout(() => { el.hidden = true; }, 2600);
}
/* two-tap confirm: first tap arms, second tap within 3s acts */
function armOrRun(btn, label, fn) {
  if (btn.dataset.armed) { delete btn.dataset.armed; btn.textContent = btn.dataset.orig || label; fn(); return true; }
  btn.dataset.armed = '1'; btn.dataset.orig = btn.textContent; btn.textContent = label;
  toast('再撳一次確認');
  setTimeout(() => { if (btn.dataset.armed) { delete btn.dataset.armed; btn.textContent = btn.dataset.orig || label; render(); } }, 3000);
  return false;
}

/* ---------- events ---------- */
const isEnter = e => e.key === 'Enter' && !e.isComposing && e.keyCode !== 229;

function boot() {
  load();
  // version chip vs meta (stale-shell guard)
  $('#ver').textContent = BUILD; $('#build-label').textContent = BUILD;
  const metaBuild = document.querySelector('meta[name="app-build"]')?.content;
  if (metaBuild && metaBuild !== BUILD && !sessionStorage.getItem('todo-ver-reload')) {
    sessionStorage.setItem('todo-ver-reload', '1'); location.reload(); return;
  }
  applyPrefs();

  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }).then(r => r.update().catch(() => {})).catch(() => {});
  }

  // quick add
  $('#quickadd').addEventListener('submit', e => {
    e.preventDefault();
    const inp = $('#q-title'); const title = inp.value.trim();
    if (!title) { toast('先打待辦內容啦'); inp.focus(); return; }
    const proj = (projFilter && projFilter !== '__none__') ? projFilter : '';
    tasks.unshift({ id: uid(), title, note: '', due: route() === 'all' ? null : todayStr(), pri: 1, project: proj, done: false, createdAt: Date.now(), doneAt: null, subs: [] });
    inp.value = '';
    saveAndRender('已加入即刻去「今日」睇');
    if (route() === 'done') location.hash = '#/';
    inp.focus();
  });
  $('#q-title').addEventListener('keydown', e => { if (e.key === 'Enter' && (e.isComposing || e.keyCode === 229)) e.preventDefault(); });
  $('#q-detail').addEventListener('click', () => openSheet(null, $('#q-title').value));

  // search
  const search = $('#q-search');
  search.addEventListener('input', () => { query = search.value; render(); });

  // project chips (delegated)
  $('#proj-chips').addEventListener('click', e => {
    const b = e.target.closest('[data-proj]'); if (!b) return;
    projFilter = b.dataset.proj; render();
  });

  // task actions (delegated)
  $('#tasks').addEventListener('click', e => {
    const btn = e.target.closest('[data-act]'); if (!btn) return;
    const li = e.target.closest('[data-tid]'); const t = li && findTask(li.dataset.tid);
    const act = btn.dataset.act;
    if (act === 'toggle' && t) {
      t.done = !t.done; t.doneAt = t.done ? Date.now() : null;
      saveAndRender(t.done ? '完成咗，好嘢' : '標記未完成');
    } else if (act === 'expand' && t) {
      expanded.has(t.id) ? expanded.delete(t.id) : expanded.add(t.id); render();
      const inp = $('#tasks').querySelector('[data-tid="' + t.id + '"] .subadd input'); if (inp && expanded.has(t.id)) inp.focus({ preventScroll: true });
    } else if (act === 'edit' && t) openSheet(t.id);
    else if (act === 'del' && t) {
      if (armOrRun(btn, '確認刪？', () => { tasks = tasks.filter(x => x.id !== t.id); expanded.delete(t.id); saveAndRender('已刪除'); })) return;
    } else if (act === 'sub-toggle' && t) {
      const s = t.subs.find(x => x.id === btn.dataset.sid); if (s) { s.done = !s.done; saveAndRender(); }
    } else if (act === 'sub-del' && t) {
      t.subs = t.subs.filter(x => x.id !== btn.dataset.sid); saveAndRender('子任務已刪');
    }
  });
  $('#tasks').addEventListener('submit', e => {
    const form = e.target.closest('.subadd'); if (!form) return;
    e.preventDefault();
    const t = findTask(form.dataset.tid); if (!t) return;
    const inp = form.querySelector('input'); const title = inp.value.trim(); if (!title) return;
    t.subs.push({ id: uid(), title, done: false });
    if (t.done) { t.done = false; t.doneAt = null; }
    saveAndRender('子任務已加入');
    const again = $('#tasks').querySelector('[data-tid="' + t.id + '"] .subadd input'); if (again) again.focus({ preventScroll: true });
  });

  /* sheet */
  const sheet = $('#sheet');
  let sheetDue = todayStr(), sheetPri = 1, sheetId = null;
  function paintPresets() {
    document.querySelectorAll('#due-presets button').forEach(b => {
      const v = b.dataset.due; const val = v === 'today' ? todayStr() : v === 'tomorrow' ? addDays(todayStr(), 1) : v === 'nextweek' ? addDays(todayStr(), 7) : '';
      b.classList.toggle('sel', sheetDue === val);
    });
    document.querySelectorAll('#pri-presets button').forEach(b => b.classList.toggle('sel', +b.dataset.pri === sheetPri));
  }
  function openSheet(id, prefillTitle = '') {
    sheetId = id;
    const t = id ? findTask(id) : null;
    $('#sheet-title').textContent = t ? '編輯待辦' : '新待辦詳情';
    $('#f-id').value = id || ''; $('#f-title').value = t ? t.title : prefillTitle;
    $('#f-note').value = t ? t.note : ''; $('#f-project').value = t ? t.project : '';
    sheetDue = t ? (t.due || '') : todayStr(); sheetPri = t ? t.pri : 1;
    $('#f-due').value = sheetDue;
    $('#f-delete').hidden = !t;
    $('#proj-list').innerHTML = projects().map(p => '<option value="' + esc(p) + '">').join('');
    paintPresets();
    sheet.showModal(); $('#f-title').focus();
  }
  window.__openSheet = openSheet;
  $('#due-presets').addEventListener('click', e => {
    const b = e.target.closest('[data-due]'); if (!b) return;
    const v = b.dataset.due;
    sheetDue = v === 'today' ? todayStr() : v === 'tomorrow' ? addDays(todayStr(), 1) : v === 'nextweek' ? addDays(todayStr(), 7) : '';
    $('#f-due').value = sheetDue; paintPresets();
  });
  $('#pri-presets').addEventListener('click', e => {
    const b = e.target.closest('[data-pri]'); if (!b) return;
    sheetPri = +b.dataset.pri; paintPresets();
  });
  $('#f-due').addEventListener('change', e => { sheetDue = e.target.value || ''; paintPresets(); });
  $('#sheet-cancel').addEventListener('click', () => sheet.close());
  $('#sheet-close').addEventListener('click', () => sheet.close());
  $('#f-delete').addEventListener('click', e => {
    if (!sheetId) return;
    if (armOrRun(e.currentTarget, '確認刪除？', () => { tasks = tasks.filter(x => x.id !== sheetId); expanded.delete(sheetId); sheet.close(); saveAndRender('已刪除'); })) return;
  });
  $('#sheet-form').addEventListener('submit', e => {
    e.preventDefault();
    const title = $('#f-title').value.trim(); if (!title) return;
    const data = { title, note: $('#f-note').value.trim(), due: sheetDue || null, pri: sheetPri, project: $('#f-project').value.trim() };
    if (sheetId) { const t = findTask(sheetId); if (t) Object.assign(t, data); toast('已儲存'); }
    else {
      tasks.unshift({ id: uid(), ...data, done: false, createdAt: Date.now(), doneAt: null, subs: [] });
      $('#q-title').value = ''; toast('已加入');
    }
    sheet.close(); saveAndRender();
    if (route() === 'done' && !sheetId) location.hash = '#/';
  });

  /* settings */
  $('#pref-theme').addEventListener('change', e => { prefs.theme = e.target.value; savePrefs(); applyPrefs(); renderSettings(); toast('外觀已更改'); });
  $('#pref-showdone').addEventListener('click', e => { prefs.showDone = !prefs.showDone; savePrefs(); renderSettings(); toast(prefs.showDone ? '顯示已完成' : '隱藏已完成'); });
  $('#pref-anim').addEventListener('click', e => { prefs.anim = !prefs.anim; savePrefs(); applyPrefs(); renderSettings(); });
  $('#btn-export').addEventListener('click', () => {
    const payload = JSON.stringify({ app: 'own-todo', version: 1, exportedAt: new Date().toISOString(), tasks }, null, 2);
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([payload], { type: 'application/json' }));
    a.download = 'todo-' + todayStr() + '.json'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 2000);
    toast('已匯出 ' + tasks.length + ' 項');
  });
  $('#file-import').addEventListener('change', async e => {
    const file = e.target.files[0]; e.target.value = ''; if (!file) return;
    try {
      const data = JSON.parse(await file.text());
      const arr = Array.isArray(data) ? data : data.tasks;
      if (!Array.isArray(arr)) throw new Error('format');
      tasks = arr.filter(t => t && typeof t.title === 'string').map(t => ({
        id: String(t.id || uid()), title: t.title, note: String(t.note || ''), due: t.due || null,
        pri: [0, 1, 2].includes(t.pri) ? t.pri : 1, project: String(t.project || ''), done: !!t.done,
        createdAt: t.createdAt || Date.now(), doneAt: t.doneAt || null,
        subs: (t.subs || []).filter(s => s && typeof s.title === 'string').map(s => ({ id: String(s.id || uid()), title: s.title, done: !!s.done })),
      }));
      expanded.clear(); saveAndRender('匯入完成，共 ' + tasks.length + ' 項');
    } catch { toast('匯入失敗：唔係有效嘅待辦 JSON'); }
  });
  $('#btn-clear-done').addEventListener('click', e => armOrRun(e.currentTarget, '確認清除？', () => {
    const n = tasks.filter(t => t.done).length; tasks = tasks.filter(t => !t.done); saveAndRender('已清除 ' + n + ' 項已完成');
  }));
  $('#btn-wipe').addEventListener('click', e => armOrRun(e.currentTarget, '真係刪晒？', () => {
    try { localStorage.removeItem(LS_TASKS); } catch {}
    tasks = seed(); expanded.clear(); projFilter = ''; query = ''; $('#q-search').value = '';
    saveAndRender('已還原示範資料'); location.hash = '#/';
  }));
  $('#btn-reload').addEventListener('click', async () => {
    try { const rs = await navigator.serviceWorker.getRegistrations(); await Promise.all(rs.map(r => r.unregister())); } catch {}
    try { const ks = await caches.keys(); await Promise.all(ks.map(k => caches.delete(k))); } catch {}
    location.href = location.pathname + '?fresh=' + Date.now() + location.hash;
  });

  window.addEventListener('hashchange', () => render());
  document.addEventListener('visibilitychange', () => { if (!document.hidden) render(); });
  render();
}
document.addEventListener('DOMContentLoaded', boot);
