(function () {
'use strict';
var KEY = { p: 'paisapilot_personal_v1', d: 'paisapilot_demo_v1', m: 'paisapilot_mode_v1' };
var CATS = {
  expense: ['Food', 'Transport', 'Rent', 'Shopping', 'Education', 'Entertainment', 'Health', 'Bills', 'Other'],
  income: ['Allowance', 'Salary', 'Freelance', 'Scholarship', 'Other']
};
var ALL_CATS = Array.from(new Set(CATS.expense.concat(CATS.income)));
var PAL = ['#10B981', '#3b82f6', '#f59e0b', '#8b5cf6', '#ef4444', '#06b6d4', '#ec4899', '#84cc16', '#64748b'];
var $ = function (id) { return document.getElementById(id); };
var mode = localStorage.getItem(KEY.m) === 'demo' ? 'demo' : 'personal';
var data = load(mode);
var charts = {};
var editId = null;

/* ---------- storage ---------- */
function load(m) {
  try {
    var d = JSON.parse(localStorage.getItem(m === 'demo' ? KEY.d : KEY.p));
    if (d && Array.isArray(d.tx) && Array.isArray(d.budgets)) { d.goals = Array.isArray(d.goals) ? d.goals : []; return d; }
  } catch (e) {}
  return m === 'demo' ? makeDemo() : { tx: [], budgets: [], goals: [] };
}
function save() {
  try { localStorage.setItem(mode === 'demo' ? KEY.d : KEY.p, JSON.stringify(data)); }
  catch (e) { toast('Could not save: browser storage is unavailable or full.'); }
}
function uid() { return Date.now().toString(36) + Math.random().toString(36).slice(2, 7); }

/* ---------- helpers ---------- */
var inr = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 2 });
function fmt(n) { return inr.format(n || 0).replace(/\.00$/, ''); }
function esc(s) { return String(s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
function pad(n) { return String(n).padStart(2, '0'); }
function isoDate(d) { return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }
function monthKey(d) { return d.getFullYear() + '-' + pad(d.getMonth() + 1); }
var MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
function monthLabel(k) { var p = k.split('-'); return MON[p[1] - 1] + ' ' + p[0].slice(2); }
function lastMonths(n) {
  var out = [], d = new Date();
  for (var i = n - 1; i >= 0; i--) out.push(monthKey(new Date(d.getFullYear(), d.getMonth() - i, 1)));
  return out;
}
function sum(arr) { return arr.reduce(function (a, t) { return a + t.amount; }, 0); }
function ofMonth(m, type) { return data.tx.filter(function (t) { return t.date.slice(0, 7) === m && (!type || t.type === type); }); }
function toast(msg) { var t = $('toast'); t.textContent = msg; t.classList.add('show'); clearTimeout(toast.h); toast.h = setTimeout(function () { t.classList.remove('show'); }, 3200); }
function fillSelect(sel, list, first) {
  sel.innerHTML = (first ? '<option value="">' + first + '</option>' : '') + list.map(function (c) { return '<option>' + c + '</option>'; }).join('');
}
function spentFor(b) { return sum(data.tx.filter(function (t) { return t.type === 'expense' && t.category === b.category && t.date.slice(0, 7) === b.month; })); }
function level(p) { return p >= 100 ? 'a100' : p >= 90 ? 'a90' : p >= 75 ? 'a75' : ''; }
function alertText(b, p, spent) {
  var name = b.category + ' (' + monthLabel(b.month) + ')';
  if (p >= 100) return '🚨 ' + name + ': budget exceeded by ' + fmt(spent - b.limit) + '.';
  if (p >= 90) return '⚠️ ' + name + ': 90% used. Only ' + fmt(b.limit - spent) + ' left.';
  return '⚠️ ' + name + ': 75% of your budget is used.';
}
function alertsHTML(month) {
  return data.budgets.filter(function (b) { return !month || b.month === month; }).map(function (b) {
    var s = spentFor(b), p = s / b.limit * 100, l = level(p);
    return l ? '<div class="alert ' + l + '">' + alertText(b, p, s) + '</div>' : '';
  }).join('');
}

/* ---------- demo ---------- */
function makeDemo() {
  var tx = [], bud = [], now = new Date();
  var add = function (m, day, type, desc, amt, cat) {
    var d = new Date(now.getFullYear(), now.getMonth() - m, day);
    if (m === 0 && d > now) return;
    tx.push({ id: uid(), type: type, desc: desc, amount: amt, category: cat, date: isoDate(d) });
  };
  for (var m = 0; m < 6; m++) {
    add(m, 1, 'income', 'Monthly allowance', 12000, 'Allowance');
    if (m % 2 === 0) add(m, 10, 'income', 'Freelance project', 3500 + m * 300, 'Freelance');
    add(m, 2, 'expense', 'Hostel rent', 5000, 'Rent');
    add(m, 4, 'expense', 'Mess & canteen', 1800 + m * 120, 'Food');
    add(m, 6, 'expense', 'Metro card recharge', 600, 'Transport');
    add(m, 8, 'expense', 'Online course', 799 + (m % 3) * 200, 'Education');
    add(m, 12, 'expense', 'Movie & snacks', 700 + m * 90, 'Entertainment');
    add(m, 14, 'expense', 'Mobile recharge', 299, 'Bills');
    add(m, 17, 'expense', 'Clothes', 1200 + (m % 2) * 600, 'Shopping');
    add(m, 20, 'expense', 'Pharmacy', 350, 'Health');
  }
  var mk = monthKey(now);
  bud.push({ id: uid(), month: mk, category: 'Food', limit: 2500 }, { id: uid(), month: mk, category: 'Entertainment', limit: 900 }, { id: uid(), month: mk, category: 'Shopping', limit: 1500 });
  var gd = function (mo) { return isoDate(new Date(now.getFullYear(), now.getMonth() + mo, 28)); };
  return { tx: tx, budgets: bud, goals: [
    { id: uid(), name: 'New laptop', target: 45000, saved: 18000, deadline: gd(6) },
    { id: uid(), name: 'Goa trip', target: 12000, saved: 9500, deadline: gd(2) },
    { id: uid(), name: 'Emergency fund', target: 15000, saved: 4000, deadline: gd(9) }] };
}
function setMode(m) {
  mode = m;
  localStorage.setItem(KEY.m, m);
  data = load(m);
  chat = [];
  save();
  render();
  toast(m === 'demo' ? 'Demo mode on. Sample data only.' : 'Back to your personal records.');
}

/* ---------- navigation ---------- */
var TITLES = { dashboard: 'Dashboard', transactions: 'Transactions', budgets: 'Budget planner', analytics: 'Analytics', goals: 'Savings goals', assistant: 'Insights assistant' };
function go(v) {
  document.querySelectorAll('.view').forEach(function (s) { s.classList.toggle('active', s.id === v); });
  document.querySelectorAll('#nav button').forEach(function (b) { b.classList.toggle('active', b.dataset.view === v); });
  $('title').textContent = TITLES[v];
  render();
  window.scrollTo(0, 0);
}
function current() { return document.querySelector('.view.active').id; }

/* ---------- render ---------- */
function render() {
  var demo = mode === 'demo';
  $('demoBanner').hidden = !demo;
  $('modeLabel').textContent = demo ? 'Demo data (sample only)' : 'Your personal records';
  $('demoToggle').textContent = demo ? 'Exit demo mode' : 'Try demo mode';
  $('demoTop').textContent = demo ? 'Exit demo' : 'Demo';
  var v = current();
  if (v === 'dashboard') renderDash();
  if (v === 'transactions') renderTx();
  if (v === 'budgets') renderBudgets();
  if (v === 'analytics') renderAnalytics();
  if (v === 'goals') renderGoals();
  if (v === 'assistant') renderAssistant();
}
function emptyHTML(title, text, btn) {
  return '<div class="empty"><b>' + title + '</b>' + text + (btn ? '<br><button class="btn" data-act="add">' + btn + '</button>' : '') + '</div>';
}
function txRow(t, actions) {
  var inc = t.type === 'income';
  return '<div class="tx"><div class="ic ' + t.type + '">' + (inc ? '↓' : '↑') + '</div><div class="info"><b>' + esc(t.desc) + '</b><small>' + esc(t.category) + ' • ' + new Date(t.date + 'T00:00').toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }) + '</small></div>' +
    '<div class="amt ' + (inc ? 'pos' : 'neg') + '">' + (inc ? '+' : '−') + fmt(t.amount) + '</div>' +
    (actions ? '<div class="acts"><button data-edit="' + t.id + '">Edit</button><button class="del" data-del="' + t.id + '">Delete</button></div>' : '') + '</div>';
}
function sorted(list) { return list.slice().sort(function (a, b) { return b.date.localeCompare(a.date) || b.id.localeCompare(a.id); }); }

function renderDash() {
  var m = monthKey(new Date());
  var inc = sum(ofMonth(m, 'income')), exp = sum(ofMonth(m, 'expense'));
  var bal = sum(data.tx.filter(function (t) { return t.type === 'income'; })) - sum(data.tx.filter(function (t) { return t.type === 'expense'; }));
  $('sBalance').textContent = fmt(bal);
  $('sIncome').textContent = fmt(inc);
  $('sExpense').textContent = fmt(exp);
  var sv = $('sSavings'); sv.textContent = fmt(inc - exp); sv.className = inc - exp >= 0 ? 'pos' : 'neg';
  $('dashAlerts').innerHTML = alertsHTML(m);
  renderInsights(m, inc, exp);
  var rec = sorted(data.tx).slice(0, 5);
  $('recent').innerHTML = rec.length ? rec.map(function (t) { return txRow(t, false); }).join('') : emptyHTML('No transactions yet', 'Add your first income or expense to see your dashboard come alive.', '+ Add transaction');
  var ms = lastMonths(6);
  draw('cMonthly', 'bar', ms.map(monthLabel), [{ label: 'Expenses', data: ms.map(function (k) { return sum(ofMonth(k, 'expense')); }), backgroundColor: '#10B981', borderRadius: 6 }], false);
  drawCat('cCategory', m, 'doughnut');
}
function catTotals(m) {
  var map = {};
  ofMonth(m, 'expense').forEach(function (t) { map[t.category] = (map[t.category] || 0) + t.amount; });
  return Object.keys(map).map(function (k) { return [k, map[k]]; }).sort(function (a, b) { return b[1] - a[1]; });
}
function drawCat(id, m, type) {
  var c = catTotals(m), cv = $(id);
  if (!c.length) { kill(id); cv.parentNode.dataset.empty = '1'; cv.style.display = 'none'; noData(cv, 'No expenses in this month yet.'); return; }
  clearNoData(cv);
  var horizontal = type === 'bar';
  draw(id, type, c.map(function (x) { return x[0]; }), [{ label: 'Spent', data: c.map(function (x) { return x[1]; }), backgroundColor: PAL, borderRadius: horizontal ? 6 : 0 }], !horizontal, horizontal);
}
function noData(cv, msg) {
  var p = cv.parentNode;
  if (!p.querySelector('.empty')) p.insertAdjacentHTML('beforeend', '<div class="empty">' + msg + '</div>');
}
function clearNoData(cv) { var e = cv.parentNode.querySelector('.empty'); if (e) e.remove(); cv.style.display = ''; }
function kill(id) { if (charts[id]) { charts[id].destroy(); delete charts[id]; } }
function draw(id, type, labels, datasets, legend, horizontal) {
  kill(id);
  var cv = $(id);
  clearNoData(cv);
  if (typeof Chart === 'undefined') { cv.style.display = 'none'; noData(cv, 'Charts need an internet connection to load Chart.js.'); return; }
  var pie = type === 'doughnut';
  var rupee = function (v) { return '₹' + v.toLocaleString('en-IN'); };
  var sc = { x: { beginAtZero: true, grid: { display: false }, ticks: {} }, y: { beginAtZero: true, ticks: {} } };
  (horizontal ? sc.x : sc.y).ticks.callback = rupee;
  charts[id] = new Chart(cv, {
    type: type, data: { labels: labels, datasets: datasets },
    options: {
      responsive: true, maintainAspectRatio: false, indexAxis: horizontal ? 'y' : 'x',
      plugins: { legend: { display: legend || datasets.length > 1, position: pie ? (window.innerWidth < 600 ? 'bottom' : 'right') : 'top' }, tooltip: { callbacks: { label: function (c) { return ' ' + c.dataset.label + ': ' + fmt(c.parsed.y !== undefined && !horizontal ? c.parsed.y : (c.parsed.x !== undefined && horizontal ? c.parsed.x : c.parsed)); } } } },
      scales: pie ? {} : sc
    }
  });
}

function renderTx() {
  var cat = $('fCat').value;
  fillSelect($('fCat'), ALL_CATS, 'All categories'); $('fCat').value = cat;
  var q = $('fSearch').value.trim().toLowerCase(), ty = $('fType').value, c = $('fCat').value, mo = $('fMonth').value;
  var list = sorted(data.tx).filter(function (t) {
    return (!ty || t.type === ty) && (!c || t.category === c) && (!mo || t.date.slice(0, 7) === mo) &&
      (!q || t.desc.toLowerCase().indexOf(q) > -1 || t.category.toLowerCase().indexOf(q) > -1);
  });
  $('txList').innerHTML = list.length ? list.map(function (t) { return txRow(t, true); }).join('')
    : data.tx.length ? emptyHTML('No matching transactions', 'Try a different search or clear the filters.')
    : emptyHTML('No transactions yet', 'Track your allowance, salary and daily spending here.', '+ Add transaction');
}

function renderBudgets() {
  if (!$('bMonth').value) $('bMonth').value = monthKey(new Date());
  if (!$('bCat').options.length) fillSelect($('bCat'), CATS.expense);
  var list = data.budgets.slice().sort(function (a, b) { return b.month.localeCompare(a.month) || a.category.localeCompare(b.category); });
  $('budgetAlerts').innerHTML = alertsHTML();
  $('budgetList').innerHTML = list.length ? list.map(function (b) {
    var s = spentFor(b), p = s / b.limit * 100, l = level(p);
    return '<div class="card bcard"><div class="row between"><h3 style="margin:0">' + esc(b.category) + '</h3><span class="muted">' + monthLabel(b.month) + '</span></div>' +
      '<div class="bar"><i class="' + l + '" style="width:' + Math.min(p, 100) + '%"></i></div>' +
      '<div class="meta"><span>' + fmt(s) + ' of ' + fmt(b.limit) + ' (' + Math.round(p) + '%)</span><b class="' + (s > b.limit ? 'neg' : 'pos') + '">' + (s > b.limit ? fmt(s - b.limit) + ' over' : fmt(b.limit - s) + ' left') + '</b></div>' +
      '<div class="acts" style="margin-top:12px"><button data-bedit="' + b.id + '">Edit</button><button class="del" data-bdel="' + b.id + '">Delete</button></div></div>';
  }).join('') : '<div class="card" style="grid-column:1/-1">' + emptyHTML('No budgets yet', 'Pick a month and category above to set your first spending limit.') + '</div>';
}

function renderAnalytics() {
  if (!$('aMonth').value) $('aMonth').value = monthKey(new Date());
  var ms = lastMonths(6);
  var inc = ms.map(function (k) { return sum(ofMonth(k, 'income')); }), exp = ms.map(function (k) { return sum(ofMonth(k, 'expense')); });
  draw('aIE', 'bar', ms.map(monthLabel), [{ label: 'Income', data: inc, backgroundColor: '#10B981', borderRadius: 6 }, { label: 'Expenses', data: exp, backgroundColor: '#101827', borderRadius: 6 }]);
  drawCat('aCat', $('aMonth').value, 'bar');
  draw('aTrend', 'line', ms.map(monthLabel), [
    { label: 'Expenses', data: exp, borderColor: '#ef4444', backgroundColor: '#ef4444', tension: .35 },
    { label: 'Savings', data: inc.map(function (v, i) { return v - exp[i]; }), borderColor: '#10B981', backgroundColor: '#10B981', tension: .35 }
  ]);
}

/* ---------- transaction modal ---------- */
function typeVal() { return document.querySelector('input[name="type"]:checked').value; }
function openModal(t) {
  editId = t ? t.id : null;
  $('mTitle').textContent = t ? 'Edit transaction' : 'Add transaction';
  $('mSave').textContent = t ? 'Update transaction' : 'Save transaction';
  document.querySelector('input[name="type"][value="' + (t ? t.type : 'expense') + '"]').checked = true;
  fillSelect($('tCat'), CATS[typeVal()]);
  $('tDesc').value = t ? t.desc : '';
  $('tAmt').value = t ? t.amount : '';
  if (t) $('tCat').value = t.category;
  $('tDate').value = t ? t.date : isoDate(new Date());
  $('modal').classList.add('open');
  $('tDesc').focus();
}
function closeModal() { $('modal').classList.remove('open'); editId = null; }

/* ---------- events ---------- */
$('nav').addEventListener('click', function (e) { var b = e.target.closest('button'); if (b) go(b.dataset.view); });
document.addEventListener('click', function (e) {
  var el = e.target.closest('[data-go],[data-act],[data-edit],[data-del],[data-bedit],[data-bdel]');
  if (!el) return;
  if (el.dataset.go) go(el.dataset.go);
  if (el.dataset.act === 'add') openModal();
  if (el.dataset.edit) openModal(data.tx.filter(function (t) { return t.id === el.dataset.edit; })[0]);
  if (el.dataset.del && confirm('Delete this transaction?')) {
    data.tx = data.tx.filter(function (t) { return t.id !== el.dataset.del; }); save(); render(); toast('Transaction deleted.');
  }
  if (el.dataset.bedit) {
    var b = data.budgets.filter(function (x) { return x.id === el.dataset.bedit; })[0];
    $('bMonth').value = b.month; $('bCat').value = b.category; $('bLimit').value = b.limit; $('bLimit').focus();
  }
  if (el.dataset.bdel && confirm('Delete this budget?')) {
    data.budgets = data.budgets.filter(function (x) { return x.id !== el.dataset.bdel; }); save(); render(); toast('Budget deleted.');
  }
});
$('addTx').addEventListener('click', function () { openModal(); });
$('mClose').addEventListener('click', closeModal);
$('modal').addEventListener('click', function (e) { if (e.target === $('modal')) closeModal(); });
document.addEventListener('keydown', function (e) { if (e.key === 'Escape') closeModal(); });
document.querySelectorAll('input[name="type"]').forEach(function (r) { r.addEventListener('change', function () { fillSelect($('tCat'), CATS[typeVal()]); }); });

$('txForm').addEventListener('submit', function (e) {
  e.preventDefault();
  var amt = parseFloat($('tAmt').value), desc = $('tDesc').value.trim();
  if (!desc || !(amt > 0) || !$('tDate').value) { toast('Enter a description, a positive amount and a date.'); return; }
  var rec = { id: editId || uid(), type: typeVal(), desc: desc, amount: Math.round(amt * 100) / 100, category: $('tCat').value, date: $('tDate').value };
  var wasEdit = !!editId;
  if (wasEdit) data.tx = data.tx.map(function (t) { return t.id === editId ? rec : t; }); else data.tx.push(rec);
  save(); closeModal(); render();
  toast(wasEdit ? 'Transaction updated.' : 'Transaction added.');
  if (rec.type === 'expense') {
    data.budgets.forEach(function (b) {
      if (b.category === rec.category && b.month === rec.date.slice(0, 7)) {
        var s = spentFor(b), p = s / b.limit * 100;
        if (level(p)) setTimeout(function () { toast(alertText(b, p, s)); }, 900);
      }
    });
  }
});
$('budgetForm').addEventListener('submit', function (e) {
  e.preventDefault();
  var lim = parseFloat($('bLimit').value), m = $('bMonth').value, c = $('bCat').value;
  if (!m || !(lim > 0)) { toast('Choose a month and enter a limit above ₹0.'); return; }
  var ex = data.budgets.filter(function (b) { return b.month === m && b.category === c; })[0];
  if (ex) ex.limit = lim; else data.budgets.push({ id: uid(), month: m, category: c, limit: lim });
  save(); $('bLimit').value = ''; render(); toast(ex ? 'Budget updated.' : 'Budget saved.');
});
['fSearch', 'fType', 'fCat', 'fMonth'].forEach(function (id) { $(id).addEventListener('input', renderTx); });
$('fClear').addEventListener('click', function () { ['fSearch', 'fType', 'fCat', 'fMonth'].forEach(function (id) { $(id).value = ''; }); renderTx(); });
$('aMonth').addEventListener('input', renderAnalytics);
function toggleDemo() { setMode(mode === 'demo' ? 'personal' : 'demo'); }
$('demoToggle').addEventListener('click', toggleDemo);
$('demoTop').addEventListener('click', toggleDemo);

/* ---------- savings goals ---------- */
var goalEdit = null;
function goalInfo(g) {
  var t = new Date(); t.setHours(0, 0, 0, 0);
  var days = Math.round((new Date(g.deadline + 'T00:00') - t) / 864e5);
  var left = Math.max(0, g.target - g.saved), done = g.saved >= g.target;
  return { p: Math.min(100, g.saved / g.target * 100), left: left, days: days, done: done, late: !done && days < 0, need: done ? 0 : days < 0 ? left : left / Math.max(1, days / 30.4375) };
}
function renderGoals() {
  var list = data.goals.slice().sort(function (a, b) { return a.deadline.localeCompare(b.deadline); });
  var tg = list.reduce(function (a, g) { return a + g.target; }, 0), sv = list.reduce(function (a, g) { return a + Math.min(g.saved, g.target); }, 0);
  $('goalSummary').innerHTML = list.length ? '<div class="card ins"><span>Overall progress across ' + list.length + ' goal' + (list.length > 1 ? 's' : '') + '</span><b>' + fmt(sv) + ' of ' + fmt(tg) + ' (' + Math.round(sv / tg * 100) + '%)</b><div class="bar"><i style="width:' + sv / tg * 100 + '%"></i></div></div>' : '';
  $('goalList').innerHTML = list.length ? list.map(function (g) {
    var i = goalInfo(g), tag = i.done ? ['Goal reached', 'done'] : i.late ? ['Overdue', 'late'] : [i.days === 0 ? 'Due today' : i.days + ' days left', ''];
    return '<div class="card gcard"><div class="row between"><h3 style="margin:0">' + esc(g.name) + '</h3><span class="pill ' + tag[1] + '">' + tag[0] + '</span></div>' +
      '<div class="bar"><i class="' + (i.late ? 'a100' : '') + '" style="width:' + i.p + '%"></i></div>' +
      '<div class="meta"><span>' + fmt(g.saved) + ' of ' + fmt(g.target) + ' (' + Math.floor(i.p) + '%)</span><b class="' + (i.done ? 'pos' : '') + '">' + (i.done ? 'Completed' : fmt(i.left) + ' to go') + '</b></div>' +
      '<small class="muted">Deadline ' + new Date(g.deadline + 'T00:00').toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }) + (i.done ? '' : ' • save about ' + fmt(Math.ceil(i.need)) + (i.late ? ' now' : ' per month')) + '</small>' +
      '<div class="gupd"><input type="number" min="0" step="1" id="gi-' + g.id + '" placeholder="Amount (₹)" aria-label="Amount"><button data-gadd="' + g.id + '">Add</button><button data-gset="' + g.id + '">Set total</button></div>' +
      '<div class="acts"><button data-gedit="' + g.id + '">Edit</button><button class="del" data-gdel="' + g.id + '">Delete</button></div></div>';
  }).join('') : '<div class="card" style="grid-column:1/-1">' + emptyHTML('No savings goals yet', 'Name something you are saving for, set a target and a deadline, and track your progress here.') + '</div>';
}
function findGoal(id) { return data.goals.filter(function (g) { return g.id === id; })[0]; }
$('goalForm').addEventListener('submit', function (e) {
  e.preventDefault();
  var tg = parseFloat($('gTarget').value), sv = parseFloat($('gSaved').value) || 0, name = $('gName').value.trim(), dt = $('gDate').value;
  if (!name || !(tg > 0) || sv < 0 || !dt) { toast('Enter a name, a target above ₹0, and a deadline.'); return; }
  if (!goalEdit && dt < isoDate(new Date())) { toast('Pick a deadline that is today or later.'); return; }
  var rec = { id: goalEdit || uid(), name: name, target: tg, saved: sv, deadline: dt };
  if (goalEdit) data.goals = data.goals.map(function (g) { return g.id === goalEdit ? rec : g; }); else data.goals.push(rec);
  toast(goalEdit ? 'Goal updated.' : 'Goal created.');
  goalEdit = null; $('gFormTitle').textContent = 'Create a savings goal'; $('gSave').textContent = 'Save goal'; $('goalForm').reset();
  save(); render();
});
document.addEventListener('click', function (e) {
  var el = e.target.closest('[data-gadd],[data-gset],[data-gedit],[data-gdel],[data-ask]');
  if (!el) return;
  var d = el.dataset;
  if (d.ask) { ask(d.ask); return; }
  var g = findGoal(d.gadd || d.gset || d.gedit || d.gdel); if (!g) return;
  if (d.gadd || d.gset) {
    var inp = $('gi-' + g.id), v = parseFloat(inp.value);
    if (isNaN(v) || v < 0 || (d.gadd && v === 0)) { toast('Enter a valid amount in ₹.'); return; }
    g.saved = Math.round((d.gadd ? g.saved + v : v) * 100) / 100; save(); render();
    toast(g.saved >= g.target ? '🎉 Goal reached: ' + g.name : 'Saved amount updated.');
  }
  if (d.gedit) {
    goalEdit = g.id; $('gFormTitle').textContent = 'Edit savings goal'; $('gSave').textContent = 'Update goal';
    $('gName').value = g.name; $('gTarget').value = g.target; $('gSaved').value = g.saved; $('gDate').value = g.deadline; $('gName').focus();
  }
  if (d.gdel && confirm('Delete the goal "' + g.name + '"?')) { data.goals = data.goals.filter(function (x) { return x.id !== g.id; }); save(); render(); toast('Goal deleted.'); }
});

/* ---------- dashboard insights ---------- */
function renderInsights(m, inc, exp) {
  var rate = inc > 0 ? (inc - exp) / inc * 100 : null, top = catTotals(m)[0];
  var tg = data.goals.reduce(function (a, g) { return a + g.target; }, 0), sv = data.goals.reduce(function (a, g) { return a + Math.min(g.saved, g.target); }, 0);
  $('dashInsights').innerHTML =
    '<div class="card ins"><span>Savings rate this month</span><b>' + (rate === null ? 'No income yet' : Math.round(rate) + '%') + '</b><div class="bar"><i class="' + (rate !== null && rate < 0 ? 'a100' : '') + '" style="width:' + Math.max(0, Math.min(100, rate || 0)) + '%"></i></div><small>' + (rate === null ? 'Add income to see your rate.' : rate >= 20 ? 'Above the common 20% target.' : rate >= 0 ? 'Below the common 20% target.' : 'Spending is above income.') + '</small></div>' +
    '<div class="card ins"><span>Top spending category</span><b>' + (top ? esc(top[0]) + ' · ' + fmt(top[1]) : 'No expenses yet') + '</b><small>' + (top ? Math.round(top[1] / exp * 100) + '% of this month\'s spending.' : 'Add an expense to see where money goes.') + '</small></div>' +
    '<div class="card ins"><span>Savings goals</span>' + (data.goals.length ? '<b>' + Math.round(sv / tg * 100) + '% funded</b><div class="bar"><i style="width:' + sv / tg * 100 + '%"></i></div><small>' + fmt(sv) + ' of ' + fmt(tg) + ' · <button class="link" data-go="goals">Manage</button></small>' : '<b>No goals yet</b><small>Start saving toward something. <button class="link" data-go="goals">Create a goal</button></small>') + '</div>';
}

/* ---------- insights assistant (Gemini via /api/chat; rule-based engine kept as offline fallback) ---------- */
var chat = [];
var SYN = { Food: ['food', 'eat', 'meal', 'canteen', 'mess', 'grocer', 'snack', 'lunch', 'dinner'], Transport: ['transport', 'travel', 'metro', 'bus', 'commute', 'fuel', 'cab'], Rent: ['rent', 'hostel'], Shopping: ['shopping', 'clothes', 'shop'], Education: ['education', 'course', 'books', 'tuition', 'study'], Entertainment: ['entertainment', 'movie', 'fun'], Health: ['health', 'medic', 'pharmacy'], Bills: ['bills', 'bill', 'recharge'] };
var CHIPS = ['Where am I spending the most?', 'How much did I spend on food?', 'Am I exceeding my budget?', 'How can I save ₹2,000 next month?', 'Analyse my monthly spending', 'How are my savings goals doing?'];
var NEED = '<br><button class="btn sm" data-act="add">+ Add transaction</button>';
function f0(n) { return fmt(Math.round(n)); }
function b(x) { return '<b>' + x + '</b>'; }
function pct(a, t) { return t > 0 ? Math.round(a / t * 100) : 0; }
function budgetLines(m) {
  return data.budgets.filter(function (x) { return x.month === m; }).map(function (x) { var s = spentFor(x), p = s / x.limit * 100; return { b: x, s: s, p: p }; });
}
function budgetAns() {
  var m = monthKey(new Date()), rows = budgetLines(m);
  if (!rows.length) return 'You have no budgets for ' + monthLabel(m) + ' yet. Create one in <button class="link" data-go="budgets">Budgets</button> and I can track it against your actual spending.';
  var over = rows.filter(function (r) { return r.p >= 100; }), warn = rows.filter(function (r) { return r.p >= 75 && r.p < 100; });
  var h = (over.length ? 'Yes. ' + b(over.length + ' budget' + (over.length > 1 ? 's are' : ' is') + ' exceeded') + ' this month.' : warn.length ? 'Not yet, but ' + b(warn.length + ' budget' + (warn.length > 1 ? 's are' : ' is') + ' at 75% or more') + '.' : 'No. All ' + rows.length + ' budgets for ' + monthLabel(m) + ' are under 75%.') + '<ul>';
  rows.sort(function (a, c) { return c.p - a.p; }).forEach(function (r) {
    h += '<li>' + esc(r.b.category) + ': ' + fmt(r.s) + ' of ' + fmt(r.b.limit) + ' (' + Math.round(r.p) + '%) – ' + (r.p >= 100 ? fmt(r.s - r.b.limit) + ' over' : fmt(r.b.limit - r.s) + ' left') + '</li>';
  });
  return h + '</ul>';
}
function analysis() {
  var m = monthKey(new Date()), pm = lastMonths(2)[0], inc = sum(ofMonth(m, 'income')), exp = sum(ofMonth(m, 'expense')), pe = sum(ofMonth(pm, 'expense'));
  var n = new Date(), day = n.getDate(), dim = new Date(n.getFullYear(), n.getMonth() + 1, 0).getDate(), cats = catTotals(m).slice(0, 3);
  var h = b('Your ' + monthLabel(m) + ' so far') + '<ul><li>Income: ' + f0(inc) + '</li><li>Expenses: ' + f0(exp) + '</li><li>Savings: ' + f0(inc - exp) + (inc > 0 ? ' (' + Math.round((inc - exp) / inc * 100) + '% of income)' : '') + '</li>';
  if (exp > 0) h += '<li>Daily average: ' + f0(exp / day) + ', which projects to about ' + f0(exp / day * dim) + ' by month end</li>';
  if (pe > 0) h += '<li>Versus ' + monthLabel(pm) + ': ' + (exp >= pe ? f0(exp - pe) + ' more' : f0(pe - exp) + ' less') + ' spent (' + f0(pe) + ' last month)</li>';
  h += '</ul>';
  if (cats.length) h += 'Biggest categories: ' + cats.map(function (c) { return esc(c[0]) + ' ' + f0(c[1]) + ' (' + pct(c[1], exp) + '%)'; }).join(', ') + '.<br>';
  var br = budgetLines(m), ov = br.filter(function (r) { return r.p >= 100; }).length;
  if (br.length) h += 'Budgets: ' + ov + ' exceeded, ' + br.filter(function (r) { return r.p >= 75 && r.p < 100; }).length + ' near the limit, out of ' + br.length + '.<br>';
  h += inc <= 0 ? 'No income is recorded this month, so I cannot judge your savings rate.' : inc - exp < 0 ? 'You are spending more than you earn this month.' : (inc - exp) / inc < .2 ? 'Your savings rate is under the common 20% guideline.' : 'Your savings rate is at or above the common 20% guideline.';
  return h;
}
function periodOf(s) {
  var m = monthKey(new Date());
  if (/last month|previous month/.test(s)) return { f: function (t) { return t.date.slice(0, 7) === lastMonths(2)[0]; }, l: monthLabel(lastMonths(2)[0]) };
  if (/\b(all|total|overall|ever|so far in total)\b/.test(s)) return { f: function () { return true; }, l: 'all time' };
  return { f: function (t) { return t.date.slice(0, 7) === m; }, l: monthLabel(m) + ' (this month)' };
}
function catAns(cat, s) {
  var p = periodOf(s), list = data.tx.filter(function (t) { return t.type === 'expense' && p.f(t); }), mine = list.filter(function (t) { return t.category === cat; });
  if (!mine.length) return 'I found no ' + esc(cat) + ' expenses for ' + p.l + '.';
  var tot = sum(mine), big = mine.slice().sort(function (a, c) { return c.amount - a.amount; })[0];
  var h = 'You spent ' + b(fmt(tot)) + ' on ' + esc(cat) + ' in ' + p.l + ' across ' + mine.length + ' transaction' + (mine.length > 1 ? 's' : '') + ', which is ' + pct(tot, sum(list)) + '% of your total spending. Largest: ' + esc(big.desc) + ' (' + fmt(big.amount) + ').';
  var bd = budgetLines(monthKey(new Date())).filter(function (r) { return r.b.category === cat; })[0];
  if (bd && p.l.indexOf('this month') > -1) h += ' Your ' + esc(cat) + ' budget is ' + Math.round(bd.p) + '% used (' + fmt(bd.b.limit) + ' limit).';
  return h;
}
function topAns(s) {
  var p = periodOf(s), map = {}, tot = 0;
  data.tx.forEach(function (t) { if (t.type === 'expense' && p.f(t)) { map[t.category] = (map[t.category] || 0) + t.amount; tot += t.amount; } });
  var rows = Object.keys(map).map(function (k) { return [k, map[k]]; }).sort(function (a, c) { return c[1] - a[1]; }).slice(0, 5);
  if (!rows.length) return 'There are no expenses for ' + p.l + ' yet.' + NEED;
  return 'In ' + p.l + ' your biggest spending category is ' + b(esc(rows[0][0])) + ' at ' + fmt(rows[0][1]) + ' (' + pct(rows[0][1], tot) + '% of ' + fmt(tot) + ').<ul>' + rows.map(function (r) { return '<li>' + esc(r[0]) + ': ' + fmt(r[1]) + ' (' + pct(r[1], tot) + '%)</li>'; }).join('') + '</ul>';
}
function savePlan(T) {
  var cur = monthKey(new Date()), ms = lastMonths(4).slice(0, 3).filter(function (k) { return ofMonth(k).length; }), basis = 'the average of your last ' + ms.length + ' recorded month' + (ms.length > 1 ? 's' : '');
  if (!ms.length) { ms = [cur]; basis = 'this month so far'; }
  var n = ms.length, inc = 0, exp = 0, tot = {};
  ms.forEach(function (k) { inc += sum(ofMonth(k, 'income')); exp += sum(ofMonth(k, 'expense')); catTotals(k).forEach(function (c) { tot[c[0]] = (tot[c[0]] || 0) + c[1]; }); });
  inc /= n; exp /= n;
  var h = b('Plan to save ' + f0(T) + ' next month') + '<br>Based on ' + basis + ': average income ' + f0(inc) + ', expenses ' + f0(exp) + (inc ? ', savings ' + f0(inc - exp) : '') + '.<br>';
  var gap = inc ? T - (inc - exp) : T;
  if (!inc) h += 'No income is recorded, so I assume your income covers your current spending.<br>';
  if (gap <= 0) return h + 'At this pace you would already save ' + f0(T) + '. Keep expenses under ' + f0(inc - T) + ' to stay on track.';
  var fl = ['Food', 'Shopping', 'Entertainment', 'Transport', 'Other'].filter(function (c) { return tot[c]; }).map(function (c) { return [c, tot[c] / n]; });
  var F = fl.reduce(function (a, x) { return a + x[1]; }, 0);
  if (!F) return h + 'You need to cut about ' + f0(gap) + ', but I found no flexible spending (food, shopping, entertainment, transport, other) to trim. Review fixed costs or look for extra income.';
  if (gap > F) return h + 'You would need to cut about ' + f0(gap) + ', which is more than all of your flexible spending (' + f0(F) + '). Try a smaller target, or combine cuts with extra income.';
  var r = gap / F;
  h += 'To reach ' + f0(T) + ' you need to cut about ' + b(f0(gap)) + '. Spread across flexible categories (' + Math.round(r * 100) + '% each):<ul>' + fl.map(function (x) { return '<li>' + x[0] + ': ' + f0(x[1]) + ' → ' + f0(x[1] * (1 - r)) + ' (cut ' + f0(x[1] * r) + ')</li>'; }).join('') + '</ul>';
  if (r > .5) h += 'That is a deep cut, so a smaller target may be more realistic. ';
  return h + 'You can also set these as limits in <button class="link" data-go="budgets">Budgets</button>.';
}
function goalAns() {
  if (!data.goals.length) return 'You have no savings goals yet. <button class="link" data-go="goals">Create one</button> and I can tell you how much to save each month.';
  return '<ul>' + data.goals.map(function (g) {
    var i = goalInfo(g);
    return '<li>' + esc(g.name) + ': ' + fmt(g.saved) + ' of ' + fmt(g.target) + ' (' + Math.floor(i.p) + '%). ' + (i.done ? 'Reached.' : i.late ? 'Overdue with ' + fmt(i.left) + ' to go.' : 'Needs about ' + fmt(Math.ceil(i.need)) + '/month for ' + i.days + ' days.') + '</li>';
  }).join('') + '</ul>';
}
function answer(q) {
  var s = q.toLowerCase(), has = data.tx.length > 0;
  if (/goal/.test(s)) return goalAns();
  if (!has && !data.budgets.length) return 'I have no transactions or budgets to analyse yet. Add some income and expenses, or try demo mode from the sidebar, and I will answer from that data.' + NEED;
  var amt = s.match(/(?:₹|rs\.?|inr)?\s*(\d[\d,]*(?:\.\d+)?)/);
  if (/\bsave\b|saving|cut (down|back)|reduce/.test(s)) {
    var T = amt ? parseFloat(amt[1].replace(/,/g, '')) : 0;
    return T > 0 ? savePlan(T) : 'Tell me how much you want to save, for example "How can I save ₹2,000 next month?"';
  }
  if (/budget|exceed|overspend|limit/.test(s)) return budgetAns();
  if (!has) return 'I need transactions to answer that. Add some first.' + NEED;
  if (/analy|summary|overview|monthly|report|how am i doing/.test(s)) return analysis();
  var cat = Object.keys(SYN).filter(function (c) { return SYN[c].some(function (w) { return s.indexOf(w) > -1; }); })[0];
  if (cat && /spen|spent|cost|how much|total|pay/.test(s)) return catAns(cat, s);
  if (/most|top|highest|biggest|where|largest|categor/.test(s)) return topAns(s);
  if (/balance|income|earn/.test(s)) {
    var m = monthKey(new Date()), all = data.tx.reduce(function (a, t) { return a + (t.type === 'income' ? t.amount : -t.amount); }, 0);
    return 'Your total balance is ' + b(fmt(all)) + '. This month you earned ' + fmt(sum(ofMonth(m, 'income'))) + ' and spent ' + fmt(sum(ofMonth(m, 'expense'))) + '.';
  }
  return 'I did not understand that. I am a rule-based assistant, so I only handle questions about:<ul><li>top spending categories</li><li>spending in one category, e.g. food or transport</li><li>budget status</li><li>saving a target amount</li><li>monthly analysis and balance</li><li>savings goals</li></ul>Try one of the suggested questions.';
}
var busy = false;
var AI_TAG = 'AI-generated from your saved data · not financial advice';
function inlineMd(t) { return t.replace(/\*\*([^*\n]+)\*\*/g, '<b>$1</b>'); }
/* Escapes first, then applies a tiny markdown subset (bold, bullet and numbered lists, paragraphs). */
function mdLite(text) {
  var out = [], open = null, m;
  function close() { if (open) { out.push('</' + open + '>'); open = null; } }
  function item(kind, body) { if (open !== kind) { close(); out.push('<' + kind + '>'); open = kind; } out.push('<li>' + inlineMd(body) + '</li>'); }
  esc(String(text)).split(/\r?\n/).forEach(function (line) {
    var l = line.trim();
    if (!l) { close(); return; }
    if ((m = l.match(/^[-*•]\s+(.*)$/))) return item('ul', m[1]);
    if ((m = l.match(/^\d+[.)]\s+(.*)$/))) return item('ol', m[1]);
    close();
    if ((m = l.match(/^#{1,6}\s+(.*)$/))) l = '**' + m[1].replace(/\*\*/g, '') + '**';
    out.push('<p>' + inlineMd(l) + '</p>');
  });
  close();
  return out.join('');
}
function renderChat() {
  var log = $('chatLog');
  log.innerHTML = chat.map(function (m) {
    if (m.who === 'u') return '<div class="msg u"><div class="bub">' + esc(m.t) + '</div></div>';
    if (m.loading) return '<div class="msg b"><div class="av">✦</div><div class="bub"><span class="typing" role="status" aria-label="Assistant is thinking"><i></i><i></i><i></i></span></div></div>';
    var tag = m.tag !== undefined ? m.tag : AI_TAG;
    return '<div class="msg b"><div class="av">✦</div><div class="bub">' + m.t + (tag ? '<small class="tag">' + tag + '</small>' : '') + '</div></div>';
  }).join('');
  log.scrollTop = log.scrollHeight;
}
function renderAssistant() {
  if (!chat.length) chat.push({ who: 'b', tag: '', t: 'Hello! I am your AI budgeting assistant, powered by Google Gemini. I answer using a summary of your transactions, budgets and goals.' + (data.tx.length ? ' Pick a suggested question or ask me anything in your own words.' : ' You have no data yet, so add a few transactions or try demo mode first.') });
  $('chips').innerHTML = CHIPS.map(function (c) { return '<button type="button" data-ask="' + esc(c) + '">' + esc(c) + '</button>'; }).join('');
  renderChat();
}

/* Compact financial summary sent with each question. Only totals, budgets, goals and the 15 latest
   transactions are included; no name, email or account details exist in this app's data. */
function r2(n) { return Math.round((n || 0) * 100) / 100; }
function aiContext() {
  var now = new Date(), m = monthKey(now), pm = lastMonths(2)[0], months = lastMonths(6);
  var inc = sum(ofMonth(m, 'income')), exp = sum(ofMonth(m, 'expense'));
  var bal = sum(data.tx.filter(function (t) { return t.type === 'income'; })) - sum(data.tx.filter(function (t) { return t.type === 'expense'; }));
  function catMap(k) { var o = {}; catTotals(k).forEach(function (c) { o[c[0]] = r2(c[1]); }); return o; }
  return {
    today: isoDate(now),
    currentMonth: m,
    thisMonth: { income: r2(inc), expenses: r2(exp), savings: r2(inc - exp), dayOfMonth: now.getDate(), daysInMonth: new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate() },
    availableBalance: r2(bal),
    categoryExpensesThisMonth: catMap(m),
    categoryExpensesPreviousMonth: catMap(pm),
    monthlyTotals: months.map(function (k) { return { month: k, income: r2(sum(ofMonth(k, 'income'))), expenses: r2(sum(ofMonth(k, 'expense'))) }; }),
    budgets: data.budgets.filter(function (x) { return months.indexOf(x.month) > -1; }).map(function (x) {
      var s = spentFor(x); return { month: x.month, category: x.category, limit: r2(x.limit), spent: r2(s), percentUsed: Math.round(s / x.limit * 100) };
    }),
    savingsGoals: data.goals.map(function (g) {
      var i = goalInfo(g); return { name: g.name, target: r2(g.target), saved: r2(g.saved), remaining: r2(i.left), deadline: g.deadline, daysLeft: i.days, requiredPerMonth: i.done ? 0 : Math.ceil(i.need) };
    }),
    recentTransactions: sorted(data.tx).slice(0, 15).map(function (t) {
      return { date: t.date, type: t.type, category: t.category, amount: r2(t.amount), description: String(t.desc).slice(0, 40) };
    })
  };
}
function aiHistory() {
  return chat.filter(function (x) { return x.raw && !x.loading; }).slice(-6).map(function (x) {
    return { role: x.who === 'u' ? 'user' : 'assistant', text: String(x.raw).slice(0, 1500) };
  });
}
function callAI(q, history) {
  return new Promise(function (resolve, reject) {
    var ctrl = typeof AbortController !== 'undefined' ? new AbortController() : null;
    var timer = setTimeout(function () { if (ctrl) ctrl.abort(); }, 35000);
    fetch('/api/chat', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ question: q, history: history, context: aiContext() }),
      signal: ctrl ? ctrl.signal : undefined
    }).then(function (res) {
      return res.text().then(function (txt) {
        clearTimeout(timer);
        var j = null; try { j = JSON.parse(txt); } catch (e) {}
        if (res.ok && j && typeof j.reply === 'string' && j.reply) return resolve(j.reply);
        var err = new Error(j && j.error && j.error.message ? j.error.message : res.status === 404 ? 'The AI service is not available on this page (the /api/chat endpoint was not found).' : 'The AI service returned an unexpected response.');
        err.status = res.status; reject(err);
      });
    }, function (e) {
      clearTimeout(timer);
      reject(new Error(e && e.name === 'AbortError' ? 'The AI took too long to respond. Please try again.' : 'Could not reach the AI service. Check your internet connection and try again.'));
    });
  });
}
function fallbackAnswer(q) { var a = answer(q); return /^I did not understand/.test(a) ? '' : a; }
function setBusy(v) {
  busy = v;
  $('chatInput').disabled = v;
  $('chatForm').querySelector('button').disabled = v;
  $('chatForm').classList.toggle('busy', v);
  if (!v && current() === 'assistant') $('chatInput').focus();
}
function ask(q) {
  q = q.trim(); if (!q || busy) return;
  if (current() !== 'assistant') go('assistant');
  var thread = chat, history = aiHistory();
  var pending = { who: 'b', loading: true };
  thread.push({ who: 'u', t: q, raw: q }, pending);
  setBusy(true); renderChat(); $('chatInput').value = '';
  callAI(q, history).then(function (reply) {
    pending.loading = false; pending.t = mdLite(reply); pending.raw = reply;
  }, function (err) {
    var fb = fallbackAnswer(q);
    pending.loading = false;
    pending.t = '<p>' + esc(err.message) + '</p>' + (fb ? '<p>Here is a basic calculation from your saved data instead:</p>' + fb : '');
    pending.tag = fb ? 'Basic automated answer · AI unavailable' : '';
  }).then(function () {
    if (chat === thread) { setBusy(false); renderChat(); } else { setBusy(false); }
  });
}
$('chatForm').addEventListener('submit', function (e) { e.preventDefault(); ask($('chatInput').value); });


render();
})();
