/* ═══════════════════════════════════════════════════════════════
   출퇴근부 — 매장·사무실 출퇴근·연차·급여 관리
   Vanilla JS · localStorage · 오프라인 PWA
   ═══════════════════════════════════════════════════════════════ */
(function () {
  'use strict';

  /* ───────────────────────── 0. 상수 ───────────────────────── */
  const DB_KEY = 'attendance.v1';
  const COLORS = ['#1d4ed8', '#0e9468', '#7c3aed', '#c2410c', '#0e7490', '#be185d', '#4d7c0f', '#a16207'];
  const WD = ['일', '월', '화', '수', '목', '금', '토'];
  const NAV_TITLES = { home: '출퇴근', records: '출퇴근부', payroll: '급여', leave: '연차·휴가', employees: '직원 관리' };
  const DEFAULT_RATES = { pension: 4.75, health: 3.595, care: 13.14, employment: 0.9 };

  /* 휴가 종류 — days: 연차 차감 일수, paid: 유급 여부, deduct: 연차에서 차감 여부 */
  const LEAVE_TYPES = {
    annual:   { label: '연차', short: '연차', days: 1, paid: true, deduct: true },
    half_am:  { label: '반차(오전)', short: '반차', days: 0.5, paid: true, deduct: true, half: true },
    half_pm:  { label: '반차(오후)', short: '반차', days: 0.5, paid: true, deduct: true, half: true },
    sick:     { label: '병가', short: '병가', days: 0, paid: false, deduct: false },
    official: { label: '공가', short: '공가', days: 0, paid: true, deduct: false },
    unpaid:   { label: '무급휴가', short: '무급', days: 0, paid: false, deduct: false }
  };
  const LEAVE_ORDER = ['annual', 'half_am', 'half_pm', 'sick', 'official', 'unpaid'];
  const STATUS_LABEL = { approved: '승인', pending: '승인 대기', rejected: '반려' };

  const IC = {
    login: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 3h4a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-4"/><polyline points="10 17 15 12 10 7"/><line x1="15" x2="3" y1="12" y2="12"/></svg>',
    logout: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><polyline points="16 17 21 12 16 7"/><line x1="21" x2="9" y1="12" y2="12"/></svg>',
    away: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 3h6v6"/><path d="M10 14 21 3"/><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/></svg>',
    back: '<svg viewBox="0 0 24 24" aria-hidden="true"><polyline points="9 10 4 15 9 20"/><path d="M20 4v7a4 4 0 0 1-4 4H4"/></svg>',
    check: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9"/><polyline points="8 12.5 11 15.5 16 9.5"/></svg>',
    chev: '<svg viewBox="0 0 24 24" aria-hidden="true"><polyline points="6 9 12 15 18 9"/></svg>',
    left: '<svg viewBox="0 0 24 24" aria-hidden="true"><polyline points="15 18 9 12 15 6"/></svg>',
    right: '<svg viewBox="0 0 24 24" aria-hidden="true"><polyline points="9 18 15 12 9 6"/></svg>',
    x: '<svg viewBox="0 0 24 24" aria-hidden="true"><line x1="6" y1="6" x2="18" y2="18"/><line x1="18" y1="6" x2="6" y2="18"/></svg>',
    plus: '<svg viewBox="0 0 24 24" aria-hidden="true"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>',
    print: '<svg viewBox="0 0 24 24" aria-hidden="true"><polyline points="6 9 6 2 18 2 18 9"/><path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"/><rect x="6" y="14" width="12" height="8"/></svg>',
    excel: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><path d="m9 13 6 5M15 13l-6 5"/></svg>',
    users: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75"/></svg>',
    calendar: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/><path d="m9 16 2 2 4-4"/></svg>',
    wallet: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="2" y="6" width="20" height="12" rx="2"/><circle cx="12" cy="12" r="2.5"/><path d="M6 12h.01M18 12h.01"/></svg>',
    sun: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M6.3 17.7l-1.4 1.4M19.1 4.9l-1.4 1.4"/></svg>'
  };

  /* ───────────────────────── 1. 유틸 ───────────────────────── */
  const pad2 = n => String(n).padStart(2, '0');
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  function toMin(hm, def) {
    if (!hm || typeof hm !== 'string') return def == null ? 0 : def;
    const p = hm.split(':');
    const h = Number(p[0]), m = Number(p[1]);
    if (!isFinite(h) || !isFinite(m)) return def == null ? 0 : def;
    return h * 60 + m;
  }
  function fromMin(m) {
    m = Math.round(m);
    m = ((m % 1440) + 1440) % 1440;
    return pad2(Math.floor(m / 60)) + ':' + pad2(m % 60);
  }
  function ymd(d) { return d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate()); }
  function parseYmd(s) { const p = String(s).split('-').map(Number); return new Date(p[0], (p[1] || 1) - 1, p[2] || 1); }
  function addDaysStr(s, n) { const d = parseYmd(s); d.setDate(d.getDate() + n); return ymd(d); }
  function dowOf(s) { return parseYmd(s).getDay(); }
  function daysInMonth(ym) { const p = ym.split('-').map(Number); return new Date(p[0], p[1], 0).getDate(); }
  function todayStr() { return ymd(new Date()); }
  function ymOf(s) { return String(s).slice(0, 7); }
  function hmNow(d) { d = d || new Date(); return pad2(d.getHours()) + ':' + pad2(d.getMinutes()); }
  function nowMinutes() { const d = new Date(); return d.getHours() * 60 + d.getMinutes(); }
  function datesBetween(a, b) {
    const out = [];
    if (!a || !b || b < a) return out;
    let cur = a, guard = 0;
    while (cur <= b && guard++ < 800) { out.push(cur); cur = addDaysStr(cur, 1); }
    return out;
  }
  function monthLabel(ym) { const p = ym.split('-').map(Number); return p[0] + '년 ' + p[1] + '월'; }
  function dateLabel(s) { const d = parseYmd(s); return (d.getMonth() + 1) + '월 ' + d.getDate() + '일 (' + WD[d.getDay()] + ')'; }
  function fullDateLabel(s) { const d = parseYmd(s); return d.getFullYear() + '년 ' + (d.getMonth() + 1) + '월 ' + d.getDate() + '일 ' + WD[d.getDay()] + '요일'; }
  function won(n) { return Math.round(Number(n) || 0).toLocaleString('ko-KR') + '원'; }
  function hDec(min) { let s = (Math.round((min / 60) * 100) / 100).toFixed(2); s = s.replace(/0+$/, '').replace(/\.$/, ''); return s; }
  function hmDur(min) {
    min = Math.max(0, Math.round(min));
    const h = Math.floor(min / 60), m = min % 60;
    return h ? (m ? h + '시간 ' + pad2(m) + '분' : h + '시간') : m + '분';
  }
  function hColon(min) { min = Math.max(0, Math.round(min)); return Math.floor(min / 60) + ':' + pad2(min % 60); }
  function uid(prefix) { return (prefix || 'id') + '_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6); }
  function hashStr(s) { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
  function money(v) { return typeof v === 'string' ? v : (v < 0 ? '−' + won(Math.abs(v)) : won(v)); }

  /* ───────────────────────── 2. 저장소 ───────────────────────── */
  function defaultSettings() {
    return {
      companyName: '', ownerName: '', bizNo: '',
      rates: Object.assign({}, DEFAULT_RATES),
      payrollOpts: { insurance: true, tax: true, unusedLeave: false },
      ui: { tab: 'home', selectedEmpId: null }
    };
  }
  function freshDB() { return { version: 1, settings: defaultSettings(), employees: [], records: {}, leaves: [] }; }

  let db = freshDB();

  function normalizeDB(obj) {
    const out = freshDB();
    if (!obj || typeof obj !== 'object') return out;
    const st = obj.settings || {};
    out.settings = Object.assign(defaultSettings(), st);
    out.settings.rates = Object.assign({}, DEFAULT_RATES, st.rates || {});
    out.settings.payrollOpts = Object.assign({ insurance: true, tax: true, unusedLeave: false }, st.payrollOpts || {});
    out.settings.ui = Object.assign({ tab: 'home', selectedEmpId: null }, st.ui || {});
    out.employees = Array.isArray(obj.employees) ? obj.employees.filter(e => e && e.id) : [];
    out.records = obj.records && typeof obj.records === 'object' && !Array.isArray(obj.records) ? obj.records : {};
    out.leaves = Array.isArray(obj.leaves) ? obj.leaves.filter(l => l && l.id) : [];
    return out;
  }
  function loadDB() {
    try {
      const raw = localStorage.getItem(DB_KEY);
      if (!raw) { db = freshDB(); return; }
      db = normalizeDB(JSON.parse(raw));
    } catch (e) { db = freshDB(); }
  }
  function saveDB() { try { localStorage.setItem(DB_KEY, JSON.stringify(db)); } catch (e) { } }

  /* ───────────────────────── 2-1. 매장 실시간 연동 상태 ───────────────────────── */
  const SYNC_KEY = 'attendance.sync.v1';
  const BACKUP_KEY = 'attendance.v1.before-join';
  const sync = {
    enabled: false, code: '', name: '', role: 'admin', empId: null,
    adminPinHash: '', status: 'off', error: '', joinedAt: 0
  };
  let empPinOk = false;          // 이번 실행에서 직원 PIN을 통과했는지
  let syncUnsubs = [];
  let syncListenersOn = false;
  let listenSeq = 0;

  function loadSyncCfg() {
    try {
      const raw = localStorage.getItem(SYNC_KEY);
      if (!raw) return null;
      const o = JSON.parse(raw);
      if (o && o.enabled && o.code && String(o.code).length === 6) return o;
    } catch (e) { }
    return null;
  }
  function saveSyncCfg() {
    try {
      if (sync.enabled && sync.code) localStorage.setItem(SYNC_KEY, JSON.stringify({ enabled: true, code: sync.code, name: sync.name || '', role: sync.role === 'employee' ? 'employee' : 'admin', empId: sync.empId || null, joinedAt: sync.joinedAt || Date.now() }));
      else localStorage.removeItem(SYNC_KEY);
    } catch (e) { }
  }
  function restoreSyncCfg(o) {
    if (!o) return;
    sync.enabled = true; sync.code = o.code; sync.name = o.name || '';
    sync.role = o.role === 'employee' ? 'employee' : 'admin';
    sync.empId = o.empId || null; sync.joinedAt = o.joinedAt || Date.now();
    sync.status = 'connecting'; sync.error = '';
  }
  function syncLive() { return !!(sync.enabled && sync.code); }
  function isEmployeeMode() { return !!(sync.enabled && sync.role === 'employee'); }

  function cloudFail(e) {
    console.warn('[출퇴근부 sync]', e);
    toast((e && e.code === 'permission-denied') ? '매장 접근 권한이 없습니다. 매장 코드를 확인해 주세요.' : '매장 서버에 저장하지 못했습니다. 연결을 확인해 주세요.');
  }

  /* ── 클라우드로 올리기 ─────────────────────────────────────────────── */
  function stateForCloud() {
    const now = Date.now();
    const employees = db.employees.map((e, i) => Object.assign({}, e, { createdAt: e.createdAt || (now + i), updatedAt: now }));
    const records = [];
    Object.keys(db.records).forEach(k => {
      const r = db.records[k]; if (!r || !r.in) return;
      const i = k.indexOf('|'); if (i < 1) return;
      records.push({ empId: k.slice(0, i), date: k.slice(i + 1), in: r.in, out: r.out || null, outings: r.outings || [], memo: r.memo || '' });
    });
    const s = db.settings;
    return {
      employees, records, leaves: db.leaves.map(l => Object.assign({}, l)),
      settings: { companyName: s.companyName || '', ownerName: s.ownerName || '', bizNo: s.bizNo || '', rates: s.rates, payrollOpts: s.payrollOpts, updatedAt: now }
    };
  }
  function pushAllToCloud() {
    if (!syncLive() || isEmployeeMode()) return Promise.resolve();
    return AttendanceCloud.bulkReplace(sync.code, stateForCloud()).catch(e => { cloudFail(e); });
  }
  function pushEmployee(emp) {
    if (!syncLive() || isEmployeeMode()) return;
    const i = Math.max(0, db.employees.indexOf(emp));
    if (!emp.createdAt) emp.createdAt = (sync.joinedAt || Date.now()) + i;
    emp.updatedAt = Date.now();
    AttendanceCloud.setEmployee(sync.code, emp).catch(cloudFail);
  }
  function pushRecord(empId, date) {
    if (!syncLive()) return;
    const rec = db.records[recKey(empId, date)];
    if (!rec) { AttendanceCloud.deleteRecord(sync.code, empId, date).catch(cloudFail); return; }
    AttendanceCloud.setRecord(sync.code, Object.assign({ empId, date }, rec)).catch(cloudFail);
  }
  function deleteRecordCloud(empId, date) {
    if (!syncLive()) return;
    AttendanceCloud.deleteRecord(sync.code, empId, date).catch(cloudFail);
  }
  function pushLeave(l) {
    if (!syncLive()) return;
    AttendanceCloud.setLeave(sync.code, l).catch(cloudFail);
  }
  function deleteLeaveCloud(id) {
    if (!syncLive()) return;
    AttendanceCloud.deleteLeave(sync.code, id).catch(cloudFail);
  }
  function pushSettings() {
    if (!syncLive() || isEmployeeMode()) return;
    const s = db.settings;
    AttendanceCloud.setSettings(sync.code, { companyName: s.companyName || '', ownerName: s.ownerName || '', bizNo: s.bizNo || '', rates: s.rates, payrollOpts: s.payrollOpts, updatedAt: Date.now() }).catch(cloudFail);
  }

  /* ── 클라우드에서 받아오기(실시간 스냅샷) ───────────────────────────── */
  function applyRemoteEmployees(list) {
    const emps = list.map(o => { const e = Object.assign({}, o); delete e.updatedAt; return e; }).filter(e => e && e.id);
    emps.sort((a, b) => (a.createdAt || 0) - (b.createdAt || 0) || String(a.name || '').localeCompare(String(b.name || '')));
    db.employees = emps;
    saveDB();
    render();
  }
  function applyRemoteRecords(list) {
    const recs = {};
    list.forEach(o => {
      if (!o || !o.empId || !o.date || !o.in) return;
      recs[recKey(o.empId, o.date)] = { in: o.in, out: o.out || null, outings: Array.isArray(o.outings) ? o.outings : [], memo: o.memo || '' };
    });
    db.records = recs;
    saveDB();
    render();
  }
  function applyRemoteLeaves(list) {
    db.leaves = list.map(o => { const l = Object.assign({}, o); delete l.updatedAt; return l; }).filter(l => l && l.id);
    saveDB();
    render();
  }
  function applyRemoteSettings(data) {
    if (!data) { if (sync.role === 'admin') pushSettings(); return; }
    const ui = Object.assign({}, db.settings.ui);
    const next = Object.assign(defaultSettings(), data);
    next.rates = Object.assign({}, DEFAULT_RATES, data.rates || {});
    next.payrollOpts = Object.assign({ insurance: true, tax: true, unusedLeave: false }, data.payrollOpts || {});
    next.ui = ui;
    delete next.updatedAt;
    db.settings = next;
    saveDB();
    render();
  }
  function applyRemoteMeta(p) {
    if (!p.exists) return;
    const m = p.data || {};
    if (m.name && m.name !== sync.name) { sync.name = m.name; saveSyncCfg(); }
    sync.adminPinHash = m.adminPin || '';
  }

  /* ── 실시간 수신 연결 ───────────────────────────────────────────────── */
  function stopSyncListeners() {
    listenSeq += 1;
    syncUnsubs.forEach(u => { try { u(); } catch (e) { } });
    syncUnsubs = [];
    syncListenersOn = false;
  }
  function startSyncListeners() {
    stopSyncListeners();
    if (!syncLive()) return;
    const seq = listenSeq;
    const employee = isEmployeeMode();
    sync.status = 'connecting'; sync.error = '';
    AttendanceCloud.listen(sync.code, {
      onMeta: p => {
        if (seq !== listenSeq) return;
        if (!p.exists) { sync.status = 'missing'; sync.error = '매장을 찾을 수 없습니다'; render(); return; }
        applyRemoteMeta(p);
        if (sync.status !== 'live') { sync.status = 'live'; sync.error = ''; }
        syncListenersOn = true;
        render();
      },
      onEmployees: list => { if (seq !== listenSeq) return; syncListenersOn = true; applyRemoteEmployees(list); },
      onRecords: list => { if (seq !== listenSeq) return; applyRemoteRecords(list); },
      onLeaves: list => { if (seq !== listenSeq) return; applyRemoteLeaves(list); },
      onSettings: employee ? null : data => { if (seq !== listenSeq) return; applyRemoteSettings(data); },
      onError: e => {
        if (seq !== listenSeq) return;
        console.warn('[출퇴근부 sync]', e);
        sync.status = 'error';
        sync.error = (e && e.code === 'permission-denied') ? '매장 접근 권한이 없습니다' : '연결이 끊겼습니다. 다시 연결하는 중…';
        render();
      }
    }).then(unsub => {
      if (seq !== listenSeq || !sync.enabled) { try { unsub(); } catch (e) { } return; }
      syncUnsubs.push(unsub);
    }).catch(e => {
      if (seq !== listenSeq) return;
      console.warn('[출퇴근부 sync]', e);
      sync.status = 'error';
      sync.error = '연결할 수 없습니다. 인터넷 연결을 확인해 주세요.';
      render();
    });
  }
  function bootSync() {
    sync.status = 'connecting'; sync.error = '';
    AttendanceCloud.ensure().then(() => {
      if (!sync.enabled) return;
      startSyncListeners();
    }).catch(e => {
      console.warn('[출퇴근부 sync]', e);
      sync.status = 'error';
      sync.error = '연결할 수 없습니다. 인터넷 연결을 확인해 주세요.';
      render();
    });
  }

  /* ── 주소로 들어온 초대 링크(?store=CODE&emp=ID) ─────────────────────── */
  function applyUrlJoin() {
    let p = { store: '', emp: '' };
    try {
      const q = new URLSearchParams(location.search);
      p = { store: AttendanceCloud.normCode(q.get('store') || ''), emp: q.get('emp') || '' };
    } catch (e) { return; }
    if (p.store.length !== 6) return;
    const prev = loadSyncCfg();
    const sameEmployeeDevice = prev && prev.code === p.store && prev.role === 'employee';
    if (!sameEmployeeDevice) {
      try { if (db.employees.length || Object.keys(db.records).length) localStorage.setItem(BACKUP_KEY, JSON.stringify(db)); } catch (e) { }
      db = freshDB(); saveDB();
    }
    sync.enabled = true; sync.code = p.store; sync.role = 'employee';
    sync.empId = p.emp ? decodeURIComponent(p.emp) : (sameEmployeeDevice ? prev.empId : null);
    sync.name = sameEmployeeDevice ? (prev.name || '') : '';
    sync.joinedAt = Date.now(); sync.status = 'connecting'; sync.error = '';
    empPinOk = false;
    saveSyncCfg();
    try { history.replaceState(null, '', location.pathname + location.hash); } catch (e) { }
  }

  /* ── 공통 도구 ──────────────────────────────────────────────────────── */
  function inviteLink(empId) {
    const base = location.origin + location.pathname;
    return base + '?store=' + encodeURIComponent(sync.code) + (empId ? '&emp=' + encodeURIComponent(empId) : '');
  }
  function copyText(text) {
    const fallback = () => {
      try {
        const ta = document.createElement('textarea');
        ta.value = text; ta.style.position = 'fixed'; ta.style.left = '-9999px';
        document.body.appendChild(ta); ta.focus(); ta.select();
        const ok = document.execCommand('copy'); ta.remove(); return ok;
      } catch (e) { return false; }
    };
    if (navigator.clipboard && navigator.clipboard.writeText) return navigator.clipboard.writeText(text).then(() => true).catch(() => fallback());
    return Promise.resolve(fallback());
  }
  function randomPin() { return String(Math.floor(1000 + Math.random() * 9000)); }
  function syncBannerHTML() {
    if (!sync.enabled) {
      return `<div class="sync-banner">
        <div class="sync-banner-txt"><b>직원이 각자 폰에서 찍게 하려면</b><span>매장 코드 하나로 직원 출퇴근·휴가를 실시간으로 모읍니다</span></div>
        <button type="button" class="btn btn-primary btn-sm" data-action="store-connect">매장 연동 켜기</button>
      </div>`;
    }
    const st = sync.status === 'live' ? ['on', '실시간 연결됨'] : sync.status === 'error' ? ['err', '연결 끊김 · 다시 연결 중'] : sync.status === 'missing' ? ['err', '매장을 찾을 수 없음'] : ['ing', '연결 중…'];
    return `<div class="sync-banner is-${st[0]}">
      <div class="sync-banner-txt"><b><i class="sync-dot"></i>${esc(sync.name || '내 매장')} · ${st[1]}</b><span>매장 코드 <span class="code-chip">${esc(sync.code)}</span></span></div>
      <button type="button" class="btn btn-sm" data-action="store-panel">연동 관리</button>
    </div>`;
  }

  /* ── 사장님: 매장 연동 켜기 ─────────────────────────────────────────── */
  function openStoreModal() {
    const defName = db.settings.companyName || '';
    openModal(`<div class="modal-head">
        <h3 class="modal-title">매장 실시간 연동 켜기<small>직원 폰에서 찍은 출퇴근·휴가가 이 화면에 바로 들어옵니다</small></h3>
        <button type="button" class="modal-close" data-action="modal-close" aria-label="닫기">${IC.x}</button>
      </div>
      <div class="modal-body">
        <div class="form-grid">
          <div class="field span-2"><label>매장 이름 <span class="req">*</span></label><input type="text" class="input" id="stName" maxlength="30" placeholder="예) 한빛다이닝" value="${esc(defName)}"></div>
          <div class="field span-2"><label>사장님 PIN (4자리) <span class="req">*</span></label>
            <div class="input-group"><input type="text" class="input" id="stAdminPin" inputmode="numeric" maxlength="4" value="${randomPin()}"><span class="suffix">4자리</span></div>
            <div class="hint">직원이 ‘사장님 화면’으로 바꿀 때 묻는 잠금 번호입니다. 직원에게는 알려주지 마세요.</div>
          </div>
        </div>
        <div class="store-info">연동을 켜면 이 기기에 있는 직원 <b>${db.employees.length}명</b>과 출퇴근·휴가 기록이 매장 서버로 올라가고, 이후 직원 폰과 실시간으로 같은 내용을 주고받습니다.</div>
      </div>
      <div class="modal-foot">
        <button type="button" class="btn" data-action="modal-close">취소</button>
        <button type="button" class="btn btn-primary" data-action="store-create" id="btnStoreCreate">연동 켜기</button>
      </div>`);
  }

  function createStoreFlow() {
    const nameEl = document.getElementById('stName'), pinEl = document.getElementById('stAdminPin'), btn = document.getElementById('btnStoreCreate');
    const name = (nameEl ? nameEl.value : '').trim();
    const pin = (pinEl ? pinEl.value : '').trim();
    if (!name) { toast('매장 이름을 입력해 주세요'); return; }
    if (!/^\d{4}$/.test(pin)) { toast('사장님 PIN은 숫자 4자리로 입력해 주세요'); return; }
    if (btn) { btn.disabled = true; btn.textContent = '여는 중…'; }
    AttendanceCloud.ensure().then(() => {
      let tries = 0;
      const pick = () => AttendanceCloud.getMeta(AttendanceCloud.randomCode(6)).then(m => {
        return Promise.resolve(m);
      });
      /* 겹치지 않는 매장 코드를 찾는다 */
      const findCode = () => {
        tries += 1;
        const code = AttendanceCloud.randomCode(6);
        return AttendanceCloud.getMeta(code).then(m => m.exists && tries < 8 ? findCode() : code);
      };
      return findCode();
    }).then(code => {
      const now = Date.now();
      const pinHash = String(hashStr(pin));
      return AttendanceCloud.createStore(code, { name, adminPin: pinHash, createdAt: now, updatedAt: now, schema: 1 }).then(() => {
        sync.enabled = true; sync.code = code; sync.name = name; sync.role = 'admin'; sync.empId = null;
        sync.adminPinHash = pinHash; sync.status = 'live'; sync.error = ''; sync.joinedAt = now;
        saveSyncCfg();
        if (!db.settings.companyName) { db.settings.companyName = name; saveDB(); }
        return AttendanceCloud.bulkReplace(code, stateForCloud()).catch(e => {
          console.warn('[출퇴근부 sync]', e);
          toast('연동은 켜졌지만 기존 기록을 모두 올리지 못했습니다. 잠시 후 다시 시도해 주세요.');
        }).then(() => {
          startSyncListeners();
          closeModal(); render();
          openStoreReadyModal(code, pin, name);
        });
      });
    }).catch(e => {
      console.warn('[출퇴근부 sync]', e);
      if (btn) { btn.disabled = false; btn.textContent = '연동 켜기'; }
      toast('매장 연동을 켜지 못했습니다. 인터넷 연결을 확인해 주세요.');
    });
  }

  function openStoreReadyModal(code, pin, name) {
    openModal(`<div class="modal-head">
        <h3 class="modal-title">매장 연동이 켜졌습니다<small>${esc(name)}</small></h3>
        <button type="button" class="modal-close" data-action="modal-close" aria-label="닫기">${IC.x}</button>
      </div>
      <div class="modal-body">
        <div class="store-ready">
          <div class="store-ready-row"><span>매장 코드</span><b class="store-code" id="readyCode">${esc(code)}</b><button type="button" class="btn btn-xs btn-soft" data-action="copy-code">복사</button></div>
          <div class="store-ready-row"><span>사장님 PIN</span><b class="store-pin" id="readyPin">${esc(pin)}</b></div>
        </div>
        <p class="hint" style="margin-top:12px;line-height:1.65">· <b>초대 링크</b>: 직원 관리 탭에서 직원마다 [초대 링크 복사]를 눌러 보내면, 그 직원 폰에서 바로 본인 이름으로 열립니다.<br>· <b>매장 코드만 알려주는 방법</b>: 직원이 앱 첫 화면에서 [직원으로 입장]을 누르고 코드 ${esc(code)}를 입력한 뒤 자기 이름을 고릅니다.<br>· 사장님 PIN은 직원에게 알리지 마세요. 잊으면 연동 관리에서 바꿀 수 있습니다.</p>
        <div class="data-btns" style="margin-top:12px"><button type="button" class="btn btn-sm btn-soft" data-action="copy-store-link">매장 입장 링크 복사</button></div>
      </div>
      <div class="modal-foot"><button type="button" class="btn btn-primary" data-action="modal-close">확인</button></div>`);
  }

  function openStorePanel() {
    if (!sync.enabled) { openStoreModal(); return; }
    const st = sync.status === 'live' ? '실시간 연결됨' : sync.status === 'error' ? '연결이 끊겼습니다(자동 재연결 중)' : '연결 중…';
    openModal(`<div class="modal-head">
        <h3 class="modal-title">매장 실시간 연동<small>${esc(sync.name || '내 매장')} · ${st}</small></h3>
        <button type="button" class="modal-close" data-action="modal-close" aria-label="닫기">${IC.x}</button>
      </div>
      <div class="modal-body">
        <div class="store-ready">
          <div class="store-ready-row"><span>매장 코드</span><b class="store-code" id="panelCode">${esc(sync.code)}</b><button type="button" class="btn btn-xs btn-soft" data-action="copy-code">복사</button></div>
        </div>
        <p class="hint" style="margin-top:10px">직원에게 매장 코드 <b>${esc(sync.code)}</b>를 알려주면, 직원이 [직원으로 입장]에서 코드를 넣고 자기 이름을 고릅니다.</p>
        <div class="data-btns" style="margin-top:10px">
          <button type="button" class="btn btn-sm btn-soft" data-action="copy-store-link">매장 입장 링크 복사</button>
        </div>
        <div class="settings-block" style="margin-top:14px;margin-bottom:0">
          <h4>사장님 PIN 변경</h4>
          <div class="hint" style="margin-bottom:8px">직원이 이 기기에서 ‘사장님 화면’으로 바꿀 때 묻는 4자리 번호입니다.</div>
          <div style="display:flex;gap:8px;align-items:center">
            <input type="text" class="input" id="stNewPin" inputmode="numeric" maxlength="4" placeholder="새 PIN 4자리" style="max-width:160px">
            <button type="button" class="btn btn-sm" data-action="store-pin-save">PIN 변경</button>
          </div>
        </div>
        <div class="settings-block" style="margin-top:14px;margin-bottom:0">
          <h4>이 기기에서 연동 끄기</h4>
          <div class="hint" style="margin-bottom:8px">이 기기에서만 실시간 연동을 끊습니다. 매장 서버의 자료는 그대로 남고, 지금 이 기기에 있는 자료도 그대로 유지됩니다.</div>
          <button type="button" class="btn btn-sm btn-danger" data-action="store-disconnect">연동 끄기</button>
        </div>
      </div>
      <div class="modal-foot"><button type="button" class="btn" data-action="modal-close">닫기</button></div>`, 'modal-wide');
  }

  function disconnectStore() {
    stopSyncListeners();
    sync.enabled = false; sync.code = ''; sync.name = ''; sync.role = 'admin'; sync.empId = null;
    sync.adminPinHash = ''; sync.status = 'off'; sync.error = ''; empPinOk = false;
    saveSyncCfg();
    closeModal(); render();
    toast('이 기기에서 매장 연동을 껐습니다');
  }

  function changeAdminPinFlow() {
    const el = document.getElementById('stNewPin');
    const v = (el ? el.value : '').trim();
    if (!/^\d{4}$/.test(v)) { toast('새 PIN은 숫자 4자리로 입력해 주세요'); return; }
    const h = String(hashStr(v));
    AttendanceCloud.updateMeta(sync.code, { adminPin: h, updatedAt: Date.now() }).then(() => {
      sync.adminPinHash = h; closeModal(); toast('사장님 PIN을 바꿨습니다');
    }).catch(e => { cloudFail(e); });
  }

  /* ── 직원: 매장 코드로 입장 / 초대 링크 ─────────────────────────────── */
  function openEmpEntryModal() {
    openModal(`<div class="modal-head">
        <h3 class="modal-title">직원으로 입장<small>사장님이 알려준 매장 코드 6자리를 입력하세요</small></h3>
        <button type="button" class="modal-close" data-action="modal-close" aria-label="닫기">${IC.x}</button>
      </div>
      <div class="modal-body">
        <div class="field"><label>매장 코드</label>
          <input type="text" class="input code-input" id="joinCode" maxlength="6" placeholder="ABC234" autocapitalize="characters" autocomplete="off" spellcheck="false">
          <div class="hint" style="margin-top:6px">영문 대문자와 숫자 6자리입니다. 초대 링크를 받았다면 링크를 누르면 바로 열립니다.</div>
        </div>
      </div>
      <div class="modal-foot">
        <button type="button" class="btn" data-action="modal-close">취소</button>
        <button type="button" class="btn btn-primary" data-action="join-go" id="btnJoinGo">입장</button>
      </div>`);
  }

  function joinStoreFlow() {
    const el = document.getElementById('joinCode'), btn = document.getElementById('btnJoinGo');
    const code = AttendanceCloud.normCode(el ? el.value : '');
    if (code.length !== 6) { toast('매장 코드 6자리를 입력해 주세요'); return; }
    if (btn) { btn.disabled = true; btn.textContent = '확인 중…'; }
    AttendanceCloud.ensure().then(() => AttendanceCloud.getMeta(code)).then(m => {
      if (!m.exists) {
        if (btn) { btn.disabled = false; btn.textContent = '입장'; }
        toast('매장을 찾을 수 없습니다. 매장 코드를 확인해 주세요');
        return;
      }
      try { if (db.employees.length || Object.keys(db.records).length) localStorage.setItem(BACKUP_KEY, JSON.stringify(db)); } catch (e) { }
      db = freshDB(); saveDB(); initState();
      sync.enabled = true; sync.code = code; sync.name = (m.data && m.data.name) || ''; sync.role = 'employee'; sync.empId = null;
      sync.adminPinHash = (m.data && m.data.adminPin) || ''; sync.joinedAt = Date.now(); sync.status = 'live'; sync.error = '';
      empPinOk = false;
      saveSyncCfg(); closeModal(); render();
      startSyncListeners();
    }).catch(e => {
      console.warn('[출퇴근부 sync]', e);
      if (btn) { btn.disabled = false; btn.textContent = '입장'; }
      toast('연결할 수 없습니다. 인터넷 연결을 확인해 주세요');
    });
  }

  function connectProblemHTML(title, msg) {
    return `<div class="card connect-problem">
      <div class="connect-ico">${IC.logout}</div>
      <h3>${esc(title)}</h3><p>${esc(msg)}</p>
      <button type="button" class="btn btn-primary" data-action="emp-entry">매장 코드 다시 입력</button>
    </div>`;
  }
  function storePickerHTML(msg) {
    const loading = !syncListenersOn && sync.status !== 'live';
    let inner = '';
    if (loading) inner = `<div class="pick-loading">매장 정보를 불러오는 중…</div>`;
    else if (!db.employees.length) inner = `<div class="pick-loading">매장에 등록된 직원이 아직 없습니다.<br>사장님께 직원 등록을 요청해 주세요.</div>`;
    else inner = `<div class="pick-grid">${db.employees.map(e => `<button type="button" class="pick-emp" data-action="emp-pick" data-id="${esc(e.id)}">${avatarHTML(e)}<b>${esc(e.name)}</b><span>${esc(e.role || '')}</span></button>`).join('')}</div>`;
    return `<div class="card pick-card">
      <div class="pick-head"><span class="pick-logo">${IC.users}</span><div><h3>${esc(sync.name || '매장 연결')}</h3><p>본인 이름을 선택하면 출퇴근 화면이 열립니다.</p></div></div>
      ${msg ? `<div class="pick-msg">${esc(msg)}</div>` : ''}
      ${inner}
      <button type="button" class="btn btn-sm btn-ghost pick-other" data-action="emp-entry">다른 매장 코드 입력</button>
    </div>`;
  }
  function empPinGateHTML(emp) {
    return `<div class="card pin-gate">
      ${avatarHTML(emp, 'lg')}
      <h3>${esc(emp.name)}님 본인 확인</h3>
      <p>직원 PIN 4자리를 입력해 주세요.</p>
      <input type="password" class="input pin-input" id="empPinInput" inputmode="numeric" maxlength="4" autocomplete="off" placeholder="••••">
      <button type="button" class="btn btn-primary btn-block" data-action="emp-pin-ok">입장하기</button>
      <button type="button" class="btn btn-sm btn-ghost" data-action="emp-next">다른 직원 선택</button>
    </div>`;
  }

  function empMainHTML(emp) {
    const today = todayStr();
    const nowMin = nowMinutes();
    const info = dayInfo(emp, today, today, nowMin);
    const year = Number(today.slice(0, 4));
    const sum = leaveSummary(emp, year);
    const ym = ymOf(today);
    const myLeaves = db.leaves.filter(l => l.empId === emp.id && (Number((l.startDate || '').slice(0, 4)) === year || Number((l.endDate || '').slice(0, 4)) === year))
      .slice().sort((a, b) => (a.startDate < b.startDate ? 1 : a.startDate > b.startDate ? -1 : 0));
    const recDates = [];
    for (let d = daysInMonth(ym); d >= 1; d--) {
      const ds = ym + '-' + pad2(d);
      if (getRec(emp.id, ds)) recDates.push(ds);
    }
    const now = new Date();
    let html = `<section class="hero emp-hero">
      <div class="hero-top"><div class="hero-date">${fullDateLabel(today)}</div><div class="hero-company">${esc(sync.name || db.settings.companyName || '')}</div></div>
      <div class="hero-mid">
        <div class="hero-clock" id="heroClock">${pad2(now.getHours())}:${pad2(now.getMinutes())}<small>${pad2(now.getSeconds())}</small></div>
        <div class="hero-stats">
          <div class="hero-chip"><b>${sum.remain}</b><span>연차 잔여</span></div>
          <div class="hero-chip"><b>${recDates.length}</b><span>이번 달 출근</span></div>
        </div>
      </div>
      <div class="hero-sub">${esc(emp.name)}님${emp.role ? ' · ' + esc(emp.role) : ''} · 사장님 화면과 실시간 연동 중</div>
    </section>`;

    html += clockCardHTML(emp, info, true);

    const pct = sum.total > 0 ? Math.min(100, Math.round((sum.used / sum.total) * 100)) : 0;
    html += `<div class="section-head"><div class="section-title">내 연차 <span class="sub">${year}년 · 승인된 휴가만 차감</span></div>
      <button type="button" class="btn btn-primary btn-sm" data-action="emp-leave-apply">${IC.plus}휴가 신청</button></div>`;
    html += `<div class="card leave-sum-card">
      <div class="leave-sum-top">
        ${avatarHTML(emp)}
        <div class="leave-sum-info">
          <div class="leave-sum-name">${esc(emp.name)} ${emp.role ? `<small>${esc(emp.role)}</small>` : ''} ${sum.pendingCount ? `<span class="badge badge-pending">대기 ${sum.pendingCount}건</span>` : ''}</div>
          <div class="leave-bar"><i class="${sum.remain < 0 ? 'over' : ''}" style="width:${pct}%"></i></div>
          <div class="leave-sum-sub"><span>사용 ${sum.used}일${sum.pending ? ` (+대기 ${sum.pending}일)` : ''}</span><span>총 ${sum.total}일</span></div>
        </div>
        <div class="leave-sum-num"><b>${sum.remain}</b><span>일 남음</span></div>
      </div>
    </div>`;
    if (myLeaves.length) {
      html += `<div class="card emp-leave-list">` + myLeaves.map(l => {
        const t = LEAVE_TYPES[l.type] || { label: l.type };
        const dateTxt = l.startDate === l.endDate ? dateLabel(l.startDate) : `${dateLabel(l.startDate)} ~ ${dateLabel(l.endDate)}`;
        return `<div class="leave-item">
          <div class="leave-item-main">
            <div class="leave-item-title"><span class="badge badge-leave">${esc(t.label)}</span> <span class="badge badge-${l.status}">${STATUS_LABEL[l.status] || l.status}</span></div>
            <div class="leave-item-date">${dateTxt}${l.memo ? ` · <span class="memo">${esc(l.memo)}</span>` : ''}</div>
          </div>
          ${l.status === 'pending' ? `<div class="leave-item-actions"><button type="button" class="btn btn-xs btn-ghost" data-action="emp-leave-cancel" data-id="${esc(l.id)}">신청 취소</button></div>` : ''}
        </div>`;
      }).join('') + `</div>`;
    }

    html += `<div class="section-head"><div class="section-title">이번 달 출퇴근 기록 <span class="sub">${monthLabel(ym)} · ${recDates.length}일</span></div></div>`;
    if (!recDates.length) {
      html += `<div class="empty"><div class="empty-ico">${IC.calendar}</div><h3>이번 달 기록이 아직 없어요</h3><p>출근 버튼을 누르면 오늘 기록이 여기에 쌓입니다.</p></div>`;
    } else {
      html += `<div class="card emp-rec-list">` + recDates.map(ds => {
        const r = getRec(emp.id, ds);
        const i2 = dayInfo(emp, ds, today, nowMin);
        const dd = parseYmd(ds);
        const outTxt = r.out ? r.out : (ds === today ? '근무 중' : '—');
        const nOut = (r.outings || []).length;
        const durTxt = (i2.hasOut || ds !== today) ? hmDur(i2.workMin || 0) : hmDur(i2.liveMin || 0);
        return `<div class="emp-rec-row">
          <div class="emp-rec-date"><b>${dd.getDate()}</b><span>${WD[dd.getDay()]}</span></div>
          <div class="emp-rec-main">
            <div class="emp-rec-time">${esc(r.in)} – ${esc(outTxt)}</div>
            <div class="emp-rec-sub">${durTxt}${nOut ? ` · 외출 ${nOut}회` : ''}${r.memo ? ` · ${esc(r.memo)}` : ''}</div>
          </div>
          ${statusBadge(i2)}
        </div>`;
      }).join('') + `</div>`;
    }
    return html;
  }

  function renderEmployee() {
    document.body.classList.add('mode-employee');
    const emp = sync.empId ? empById(sync.empId) : null;
    const pt = document.getElementById('pageTitle'); if (pt) pt.textContent = '내 출퇴근';
    const bn = document.getElementById('topBrandName'); if (bn) bn.textContent = sync.name || '출퇴근부';
    const sub = document.getElementById('topCompanySub'); if (sub) sub.textContent = emp ? emp.name + '님' : '직원 출퇴근';
    const chip = document.getElementById('todayChip'); if (chip) chip.textContent = dateLabel(todayStr());
    const sw = document.getElementById('btnAdminSwitch'); if (sw) sw.style.display = '';
    document.querySelectorAll('#navItems .nav-btn').forEach(b => b.classList.remove('is-active'));
    const view = document.getElementById('view');
    if (sync.status === 'missing') { view.innerHTML = connectProblemHTML('매장을 찾을 수 없습니다', '매장 코드를 다시 확인해 주세요.'); return; }
    if (sync.status === 'error' && !syncListenersOn) { view.innerHTML = connectProblemHTML('매장에 연결하지 못했습니다', sync.error || '인터넷 연결을 확인해 주세요.'); return; }
    if (!sync.empId) { view.innerHTML = storePickerHTML(); return; }
    if (!emp) { view.innerHTML = storePickerHTML(sync.status === 'live' ? '내 이름을 찾을 수 없습니다. 아래에서 다시 선택해 주세요.' : ''); return; }
    if (emp.pinHash && !empPinOk) { view.innerHTML = empPinGateHTML(emp); return; }
    view.innerHTML = empMainHTML(emp);
  }

  function openEmpLeaveModal() {
    const emp = empById(sync.empId);
    if (!emp) return;
    const today = todayStr();
    openModal(`<div class="modal-head">
        <h3 class="modal-title">휴가 신청<small>${esc(emp.name)} · 사장님 승인 후 연차에 반영됩니다</small></h3>
        <button type="button" class="modal-close" data-action="modal-close" aria-label="닫기">${IC.x}</button>
      </div>
      <div class="modal-body">
        <div class="form-grid">
          <div class="field span-2"><label>휴가 종류</label>
            <div class="select-wrap" style="width:100%"><select class="select" id="lvType" style="width:100%">${LEAVE_ORDER.map(k => `<option value="${k}">${LEAVE_TYPES[k].label}${LEAVE_TYPES[k].half ? ' (0.5일 차감)' : LEAVE_TYPES[k].deduct ? ' (1일 차감)' : LEAVE_TYPES[k].paid ? ' (유급)' : ' (무급)'}</option>`).join('')}</select>${IC.chev}</div>
          </div>
          <div class="field"><label>시작일</label><input type="date" class="input" id="lvStart" value="${today}"></div>
          <div class="field"><label>종료일</label><input type="date" class="input" id="lvEnd" value="${today}"></div>
          <div class="field span-2"><label>사유 / 메모</label><input type="text" class="input" id="lvMemo" maxlength="60" placeholder="예) 개인 사정, 병원 방문"></div>
        </div>
        <div class="hint" id="lvHint" style="margin-top:10px"></div>
      </div>
      <div class="modal-foot">
        <button type="button" class="btn" data-action="modal-close">취소</button>
        <button type="button" class="btn btn-primary" data-action="emp-leave-save">휴가 신청</button>
      </div>`);
    syncLeaveForm();
  }

  function saveEmpLeaveForm() {
    const emp = empById(sync.empId);
    if (!emp) return;
    const type = document.getElementById('lvType').value;
    const start = document.getElementById('lvStart').value;
    let end = document.getElementById('lvEnd').value || start;
    const memo = (document.getElementById('lvMemo').value || '').trim();
    if (!start) { toast('날짜를 입력해 주세요'); return; }
    const t = LEAVE_TYPES[type] || {};
    if (t.half) end = start;
    if (end < start) { toast('종료일이 시작일보다 빠릅니다'); return; }
    for (const l of db.leaves) {
      if (l.empId !== emp.id || l.status === 'rejected') continue;
      if (!(l.endDate < start || l.startDate > end)) { toast('해당 기간에 이미 휴가 신청이 있습니다'); return; }
    }
    const leave = { id: uid('lv'), empId: emp.id, type, startDate: start, endDate: end, memo, status: 'pending', createdAt: new Date().toISOString(), by: 'employee' };
    db.leaves.push(leave);
    saveDB(); pushLeave(leave); closeModal(); render();
    toast(`${t.label || '휴가'} 신청 완료 · 사장님 승인을 기다립니다`);
  }

  /* ── 직원 → 사장님 화면 전환(PIN 확인) ──────────────────────────────── */
  function openAdminPinModal() {
    openModal(`<div class="modal-head">
        <h3 class="modal-title">사장님 화면 열기<small>사장님 PIN 4자리를 입력하세요</small></h3>
        <button type="button" class="modal-close" data-action="modal-close" aria-label="닫기">${IC.x}</button>
      </div>
      <div class="modal-body">
        <div class="field"><label>사장님 PIN</label>
          <input type="password" class="input pin-input" id="adminPinInput" inputmode="numeric" maxlength="4" autocomplete="off" placeholder="••••" style="margin:0 auto">
          <div class="hint" style="margin-top:8px;text-align:center">PIN이 맞아야 직원 관리·급여 화면이 열립니다.</div>
        </div>
      </div>
      <div class="modal-foot">
        <button type="button" class="btn" data-action="modal-close">취소</button>
        <button type="button" class="btn btn-primary" data-action="admin-pin-ok">열기</button>
      </div>`);
  }

  function verifyAdminPinFlow() {
    const el = document.getElementById('adminPinInput');
    const v = (el ? el.value : '').trim();
    if (!/^\d{4}$/.test(v)) { toast('PIN 4자리를 입력해 주세요'); return; }
    const check = h => {
      if (h === undefined) return;
      if (!h || String(hashStr(v)) !== String(h)) { toast('PIN이 맞지 않습니다'); return; }
      sync.role = 'admin'; sync.empId = null; empPinOk = true;
      saveSyncCfg(); closeModal(); state.tab = 'home';
      render(); startSyncListeners();
      toast('사장님 화면으로 전환했습니다');
    };
    if (sync.adminPinHash) { check(sync.adminPinHash); return; }
    AttendanceCloud.getMeta(sync.code).then(m => check(m.exists ? (m.data.adminPin || '') : '')).catch(e => cloudFail(e));
  }

  /* ───────────────────────── 3. 상태 ───────────────────────── */
  const state = {
    tab: 'home',
    selectedEmpId: null,
    recordsView: 'daily',
    recordsDate: todayStr(),
    recordsMonth: ymOf(todayStr()),
    recordsFilter: 'all',
    payrollMonth: ymOf(todayStr()),
    leaveYear: Number(todayStr().slice(0, 4)),
    expandedPay: {}
  };
  let pendingPrintHTML = '';
  let confirmCb = null;
  let dayDraft = null;
  let editEmpId = null;
  let efPayType = 'hourly';

  function initState() {
    state.tab = (db.settings.ui && db.settings.ui.tab) || 'home';
    if (!NAV_TITLES[state.tab]) state.tab = 'home';
    state.selectedEmpId = (db.settings.ui && db.settings.ui.selectedEmpId) || null;
    state.recordsDate = todayStr();
    state.recordsMonth = ymOf(state.recordsDate);
    state.payrollMonth = ymOf(todayStr());
    state.leaveYear = Number(todayStr().slice(0, 4));
    state.recordsFilter = 'all';
    state.recordsView = 'daily';
    state.expandedPay = {};
    state.recordsFilter = 'all';
  }

  /* ───────────────────────── 4. 조회 헬퍼 ───────────────────────── */
  const empById = id => db.employees.find(e => e.id === id) || null;
  const recKey = (empId, date) => empId + '|' + date;
  function getRec(empId, date) {
    const r = db.records[recKey(empId, date)];
    return r && r.in ? r : null;
  }
  function leaveOn(empId, date) {
    for (const l of db.leaves) {
      if (l.empId !== empId || l.status !== 'approved') continue;
      if (date >= l.startDate && date <= l.endDate) return l;
    }
    return null;
  }
  function selectedEmp() {
    let e = empById(state.selectedEmpId);
    if (!e && db.employees.length) { e = db.employees[0]; state.selectedEmpId = e.id; }
    return e;
  }
  function workDaysLabel(emp) {
    const all = [1, 2, 3, 4, 5, 6, 0];
    const ds = all.filter(d => (emp.workDays || []).includes(d));
    if (ds.length === 7) return '매일';
    if (ds.length === 5 && [1, 2, 3, 4, 5].every(d => ds.includes(d))) return '월~금';
    if (ds.length === 6 && [1, 2, 3, 4, 5, 6].every(d => ds.includes(d))) return '월~토';
    if (!ds.length) return '요일 미설정';
    return ds.map(d => WD[d]).join('·');
  }
  function schedMins(emp) {
    const s = toMin(emp.workStart, 540);
    let e = toMin(emp.workEnd, 1080);
    if (e <= s) e += 1440;
    return Math.max(0, e - s - (Number(emp.breakMinutes) || 0));
  }
  function leaveTypeLabel(type) { return (LEAVE_TYPES[type] || { label: type, short: type }).label; }
  function leaveDaysOf(emp, l) {
    const t = LEAVE_TYPES[l.type];
    if (!t) return 0;
    if (t.half) return 0.5;
    if (!t.deduct) return 0;
    const dates = datesBetween(l.startDate, l.endDate);
    let n = 0;
    for (const d of dates) if ((emp.workDays || []).includes(dowOf(d))) n++;
    return n || dates.length;
  }
  function leaveSummary(emp, year) {
    let used = 0, pending = 0, pendingCount = 0;
    for (const l of db.leaves) {
      if (l.empId !== emp.id) continue;
      if (Number((l.startDate || '').slice(0, 4)) !== Number(year)) continue;
      const d = leaveDaysOf(emp, l);
      if (l.status === 'approved') used += d;
      else if (l.status === 'pending') { pending += d; pendingCount++; }
    }
    const total = Number(emp.annualTotal) || 0;
    return { total, used, pending, pendingCount, remain: Math.round((total - used) * 10) / 10 };
  }

  /* ───────────────────────── 5. 하루 판정 ───────────────────────── */
  function overlapNight(a, b) {
    let total = 0;
    for (let base = -1440; base <= 2880; base += 1440) {
      const ws = base + 1320, we = base + 1800; // 22:00 ~ 다음날 06:00
      const s = Math.max(a, ws), e = Math.min(b, we);
      if (e > s) total += e - s;
    }
    return total;
  }

  /**
   * 하루치 근무 상태를 계산한다.
   * 반환: status(normal|late|early|late_early|working|away|leave|absent|off|upcoming), workMin, otMin, nightMin ...
   */
  function dayInfo(emp, date, today, nowMin) {
    const rec = getRec(emp.id, date) || null;
    const leave = leaveOn(emp.id, date);
    const lt = leave ? (LEAVE_TYPES[leave.type] || { label: leave.type }) : null;
    const isHalf = !!(lt && lt.half);
    const dow = dowOf(date);
    const scheduled = (emp.workDays || []).includes(dow);
    const sStart = toMin(emp.workStart, 540);
    let sEnd = toMin(emp.workEnd, 1080);
    if (sEnd <= sStart) sEnd += 1440;
    const scheduledMin = Math.max(0, sEnd - sStart - (Number(emp.breakMinutes) || 0));

    const out = {
      date, empId: emp.id, rec, leave, scheduled, isHalf, hasOut: false, openOuting: false,
      in: null, out: null, inMin: null, outMinAbs: null,
      grossMin: 0, outingsMin: 0, breakMin: 0, workMin: 0, liveMin: 0,
      lateMin: 0, earlyMin: 0, otMin: 0, nightMin: 0,
      status: 'off', statusText: '휴무', tone: 'off'
    };

    if (rec && rec.in) {
      out.in = rec.in;
      const inM = toMin(rec.in, 0);
      out.inMin = inM;
      const outings = Array.isArray(rec.outings) ? rec.outings : [];
      out.openOuting = outings.some(o => o && o.out && !o.in);

      if (rec.out) {
        out.hasOut = true;
        out.out = rec.out;
        let outM = toMin(rec.out, 0);
        if (outM < inM) outM += 1440; // 자정 넘김
        out.outMinAbs = outM;

        let outMin = 0;
        for (const o of outings) {
          if (!o || !o.out) continue;
          let oo = toMin(o.out, 0); if (oo < inM) oo += 1440;
          let ii = o.in ? toMin(o.in, 0) : outM; if (ii < oo) ii += 1440;
          outMin += Math.max(0, Math.min(ii, outM) - oo);
        }
        out.outingsMin = outMin;

        const gross = Math.max(0, outM - inM);
        const eff = Math.max(0, gross - outMin);
        out.grossMin = gross;
        out.breakMin = eff >= 240 ? Math.min(Number(emp.breakMinutes) || 0, eff) : 0;
        out.workMin = Math.max(0, eff - out.breakMin);

        if (scheduled && !leave) {
          out.lateMin = Math.max(0, inM - sStart);
          if (outM < sEnd) out.earlyMin = Math.min(sEnd - outM, scheduledMin);
        }
        let threshold = 0;
        if (!scheduled) threshold = 0;                       // 휴일 근무 = 전부 연장
        else if (leave && !isHalf) threshold = 0;            // 휴가일에 근무
        else if (isHalf) threshold = scheduledMin / 2;       // 반차
        else threshold = scheduledMin;
        out.otMin = Math.max(0, out.workMin - threshold);

        let night = overlapNight(inM, outM);
        for (const o of outings) {
          if (!o || !o.out) continue;
          let oo = toMin(o.out, 0); if (oo < inM) oo += 1440;
          let ii = o.in ? toMin(o.in, 0) : outM; if (ii < oo) ii += 1440;
          night -= overlapNight(oo, Math.min(ii, outM));
        }
        out.nightMin = Math.max(0, night);

        if (leave && isHalf) {
          out.status = 'leave'; out.statusText = lt.label; out.tone = 'leave';
        } else if (out.lateMin > 0 && out.earlyMin > 0) {
          out.status = 'late_early'; out.statusText = '지각·조퇴'; out.tone = 'late';
        } else if (out.lateMin > 0) {
          out.status = 'late'; out.statusText = '지각 ' + out.lateMin + '분'; out.tone = 'late';
        } else if (out.earlyMin > 0) {
          out.status = 'early'; out.statusText = '조퇴 ' + out.earlyMin + '분'; out.tone = 'early';
        } else {
          out.status = 'normal'; out.statusText = '정상'; out.tone = 'normal';
        }
      } else {
        // 아직 퇴근 전
        if (date === today) {
          const cur = Math.max(nowMin, inM);
          const elapsed = cur - inM;
          let outMinNow = 0;
          for (const o of outings) {
            if (!o || !o.out) continue;
            let oo = toMin(o.out, 0); if (oo < inM) oo += 1440;
            let ii = o.in ? toMin(o.in, 0) : cur; if (ii < oo) ii += 1440;
            outMinNow += Math.max(0, Math.min(ii, cur) - oo);
          }
          const eff = Math.max(0, elapsed - outMinNow);
          const bk = eff >= 240 ? Math.min(Number(emp.breakMinutes) || 0, eff) : 0;
          out.liveMin = Math.max(0, eff - bk);
          out.outingsMin = outMinNow;
          out.breakMin = bk;
          if (scheduled && !leave) out.lateMin = Math.max(0, inM - sStart);
          out.status = out.openOuting ? 'away' : 'working';
          out.statusText = out.openOuting ? '외출중' : '근무중';
          out.tone = 'working';
        } else {
          out.status = 'working'; out.statusText = '미퇴근'; out.tone = 'late';
          if (scheduled && !leave) out.lateMin = Math.max(0, inM - sStart);
        }
      }
    } else {
      if (leave) {
        out.status = 'leave'; out.statusText = lt.label; out.tone = 'leave';
      } else if (scheduled) {
        if (date < today || (date === today && nowMin >= sEnd)) {
          out.status = 'absent'; out.statusText = '결근'; out.tone = 'absent';
        } else {
          out.status = 'upcoming'; out.statusText = date === today ? '출근 전' : '예정'; out.tone = 'upcoming';
        }
      } else {
        out.status = 'off'; out.statusText = '휴무'; out.tone = 'off';
      }
    }
    return out;
  }

  /* ───────────────────────── 6. 급여 계산 ───────────────────────── */
  function weeksEndingInMonth(ym) {
    const p = ym.split('-').map(Number);
    const first = new Date(p[0], p[1] - 1, 1);
    const last = new Date(p[0], p[1], 0);
    const d = new Date(first);
    d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); // 그 주 월요일
    const weeks = [];
    while (d <= last) {
      const mon = new Date(d), sun = new Date(d); sun.setDate(sun.getDate() + 6);
      if (sun.getMonth() === p[1] - 1 && sun.getFullYear() === p[0]) weeks.push({ mon: ymd(mon), sun: ymd(sun) });
      d.setDate(d.getDate() + 7);
    }
    return weeks;
  }

  function calcWeeklyAllowance(emp, today, nowMin) {
    // 시급제 · 주휴수당 포함 직원의 주휴수당 (주 15시간 이상 + 소정근로일 개근)
    const weeks = weeksEndingInMonth(state.payrollMonth);
    let totalMin = 0;
    const detail = [];
    for (const w of weeks) {
      if (w.sun > today) continue;
      if (emp.hireDate && w.sun < emp.hireDate) continue;
      let workMin = 0, attended = 0, schedDays = 0;
      for (const date of datesBetween(w.mon, w.sun)) {
        if (emp.hireDate && date < emp.hireDate) continue;
        const info = dayInfo(emp, date, today, nowMin);
        if (info.scheduled) {
          schedDays++;
          if (info.hasOut && info.workMin > 0) attended++;
          else if (info.leave && info.leave.status === 'approved' && LEAVE_TYPES[info.leave.type] && LEAVE_TYPES[info.leave.type].paid) attended++;
        }
        if (info.hasOut) workMin += info.workMin;
      }
      if (schedDays === 0 || workMin < 900) continue;
      if (attended < schedDays) continue;
      const allowMin = Math.min(480, 480 * workMin / 2400);
      totalMin += allowMin;
      detail.push({ mon: w.mon, sun: w.sun, workMin, allowMin });
    }
    return { minutes: totalMin, detail };
  }

  /** 2026년 4대보험 근로자 부담 (요율은 설정에서 변경) */
  function calcInsurance(base) {
    const r = db.settings.rates || DEFAULT_RATES;
    const w = Math.max(0, Math.round(base));
    if (w <= 0) return { base: 0, pension: 0, health: 0, care: 0, employment: 0, total: 0 };
    // 국민연금: 기준소득월액 하한 410,000 ~ 상한 6,590,000 (2026.7~2027.6)
    const penBase = w >= 410000 ? Math.min(6590000, Math.floor(w / 1000) * 1000) : w;
    const floor10 = v => Math.floor(v / 10) * 10;
    const pension = floor10(penBase * (Number(r.pension) / 100));
    const health = floor10(w * (Number(r.health) / 100));
    const care = floor10(health * (Number(r.care) / 100));
    const employment = floor10(w * (Number(r.employment) / 100));
    return { base: w, pension, health, care, employment, total: pension + health + care + employment };
  }

  function earnedIncomeDeduction(gross) {
    if (gross <= 5000000) return gross * 0.7;
    if (gross <= 15000000) return 3500000 + (gross - 5000000) * 0.4;
    if (gross <= 45000000) return 7500000 + (gross - 15000000) * 0.15;
    if (gross <= 100000000) return 12000000 + (gross - 45000000) * 0.05;
    return 14750000 + (gross - 100000000) * 0.02;
  }
  /** 소득세 간이 추정 (연간 기준 → 월 환산). 참고용 근사치. */
  function estimateMonthlyIncomeTax(monthlyGross, dependents) {
    const g = Math.max(0, Math.round(monthlyGross));
    if (g <= 0) return { incomeTax: 0, localTax: 0 };
    const annual = g * 12;
    const incomeAmt = annual - earnedIncomeDeduction(annual);
    const basic = 1500000 * (1 + Math.max(0, Number(dependents) || 0));
    const taxBase = Math.max(0, incomeAmt - basic);
    if (taxBase <= 0) return { incomeTax: 0, localTax: 0 };
    const brackets = [
      [14000000, 0.06, 0],
      [50000000, 0.15, 1260000],
      [88000000, 0.24, 5760000],
      [150000000, 0.35, 15440000],
      [300000000, 0.38, 19940000],
      [500000000, 0.40, 25940000],
      [1000000000, 0.42, 35940000],
      [Infinity, 0.45, 65940000]
    ];
    let tax = 0;
    for (const b of brackets) {
      if (taxBase <= b[0]) { tax = taxBase * b[1] - b[2]; break; }
    }
    tax = Math.max(0, tax);
    let credit = tax <= 1300000 ? tax * 0.55 : 715000 + (tax - 1300000) * 0.30;
    const cap = annual <= 33000000 ? 740000 : annual <= 70000000 ? 660000 : annual <= 120000000 ? 500000 : 200000;
    credit = Math.min(credit, cap, tax);
    const decided = Math.max(0, tax - credit);
    const monthly = Math.floor(decided / 12 / 10) * 10;
    const localTax = Math.floor(monthly * 0.1 / 10) * 10;
    return { incomeTax: monthly, localTax };
  }

  function calcPayroll(emp, ym) {
    const opts = db.settings.payrollOpts || {};
    const today = todayStr();
    const nowMin = nowMinutes();
    const dim = daysInMonth(ym);
    let workMin = 0, otMin = 0, nightMin = 0, lateCount = 0, earlyCount = 0, lateMinTotal = 0;
    let absentDays = 0, unpaidDays = 0, workedDays = 0, paidLeaveMin = 0, incompleteCount = 0, scheduledDaysCount = 0;
    let leaveUsedMonth = 0;

    const inMonth = d => d >= ym + '-01' && d <= ym + '-' + pad2(dim);
    for (let d = 1; d <= dim; d++) {
      const date = ym + '-' + pad2(d);
      const info = dayInfo(emp, date, today, nowMin);
      if (info.scheduled) scheduledDaysCount++;
      if (info.hasOut) {
        workedDays++;
        workMin += info.workMin;
        otMin += info.otMin;
        nightMin += info.nightMin;
        if (info.lateMin > 0) { lateCount++; lateMinTotal += info.lateMin; }
        if (info.earlyMin > 0) earlyCount++;
      } else if (info.rec && info.rec.in && !info.rec.out) {
        if (date <= today) incompleteCount++;
      }
      if (date <= today) {
        if (info.leave && info.leave.status === 'approved') {
          const lt = LEAVE_TYPES[info.leave.type] || {};
          const baseDay = schedMins(emp) || 480;
          if (!(info.hasOut && !lt.half)) {
            if (lt.paid) paidLeaveMin += lt.half ? baseDay / 2 : baseDay;
          }
          if (lt.deduct && inMonth(date) && info.scheduled) leaveUsedMonth += lt.half ? 0.5 : 1;
        }
      }
      if (!info.rec && info.scheduled && date < today) {
        if (!info.leave || info.leave.status !== 'approved') absentDays++;
        else if (!(LEAVE_TYPES[info.leave.type] || {}).paid) unpaidDays++;
      }
    }

    const hourly = emp.payType !== 'monthly';
    const hourlyRate = Number(emp.hourlyRate) || 0;
    const monthlySalary = Number(emp.monthlySalary) || 0;
    const ordinaryHourly = hourly ? hourlyRate : monthlySalary / 209;
    const dailySchedMin = schedMins(emp) || 480;
    const dailyWage = hourly ? Math.round((dailySchedMin / 60) * hourlyRate) : Math.round(monthlySalary / 209 * 8);

    let basePay = 0, overtimePay = 0, nightPay = 0, leavePay = 0, weeklyPay = 0, weeklyMinutes = 0, weeklyDetail = [];
    let absenceDeduct = 0;
    const weeklyAllowanceOn = hourly && !!emp.weeklyAllowance;

    if (hourly) {
      basePay = Math.round((workMin / 60) * hourlyRate);
      overtimePay = Math.round((otMin / 60) * hourlyRate * 0.5);   // 기본급에 1.0배 포함 → 가산 0.5
      nightPay = Math.round((nightMin / 60) * hourlyRate * 0.5);
      leavePay = Math.round((paidLeaveMin / 60) * hourlyRate);
      if (weeklyAllowanceOn) {
        const w = calcWeeklyAllowance(emp, today, nowMin);
        weeklyMinutes = w.minutes; weeklyDetail = w.detail;
        weeklyPay = Math.round((w.minutes / 60) * hourlyRate);
      }
    } else {
      basePay = Math.round(monthlySalary);
      overtimePay = Math.round((otMin / 60) * ordinaryHourly * 1.5);
      nightPay = Math.round((nightMin / 60) * ordinaryHourly * 0.5);
      absenceDeduct = Math.round((absentDays + unpaidDays) * dailyWage);
    }

    // 연차 잔여 & 연차수당
    const year = Number(ym.slice(0, 4));
    const ls = leaveSummary(emp, year);
    const unusedLeaveDays = Math.max(0, ls.remain);
    const annualLeavePay = Math.round(unusedLeaveDays * (hourly ? Math.round((dailySchedMin / 60) * hourlyRate) : dailyWage));
    const includeAnnual = !!opts.unusedLeave;
    const annualLeaveIncluded = includeAnnual ? annualLeavePay : 0;

    const payTotal = basePay + overtimePay + nightPay + leavePay + weeklyPay + annualLeaveIncluded;
    const insBase = Math.max(0, payTotal - absenceDeduct);

    const insOn = !!opts.insurance && emp.insurance !== false;
    const taxOn = !!opts.tax && emp.tax !== false;
    const ins = insOn ? calcInsurance(insBase) : null;
    let incomeTax = 0, localTax = 0;
    if (taxOn) {
      const t = estimateMonthlyIncomeTax(insBase, emp.dependents || 0);
      incomeTax = t.incomeTax; localTax = t.localTax;
    }
    const totalDeduct = absenceDeduct + (ins ? ins.total : 0) + incomeTax + localTax;
    const net = payTotal - totalDeduct;

    return {
      ym, emp, hourly, hourlyRate, monthlySalary, ordinaryHourly, dailyWage, dailySchedMin,
      scheduledDaysCount, workedDays, workMin, otMin, nightMin, lateCount, earlyCount, lateMinTotal,
      absentDays, unpaidDays, paidLeaveMin, incompleteCount, leaveUsedMonth,
      basePay, overtimePay, nightPay, leavePay, weeklyPay, weeklyMinutes, weeklyDetail, weeklyAllowanceOn,
      absenceDeduct, annualLeavePay, annualLeaveIncluded, unusedLeaveDays, leaveRemain: ls.remain,
      payTotal, insBase, ins, incomeTax, localTax, taxApplied: taxOn, insApplied: insOn,
      totalDeduct, net
    };
  }

  function payLines(p) {
    const emp = p.emp;
    const opts = db.settings.payrollOpts || {};
    const salary = [];
    const deduct = [];
    if (p.hourly) {
      salary.push({ label: '기본급', sub: `실근무 ${hDec(p.workMin)}시간 × ${won(p.hourlyRate)}`, val: p.basePay });
      if (p.overtimeMin > 0) salary.push({ label: '연장수당', sub: `${hDec(p.otMin)}시간 · 시급의 50% 가산`, val: p.overtimePay });
      if (p.nightMin > 0) salary.push({ label: '야간수당', sub: `${hDec(p.nightMin)}시간 · 22시~06시 50% 가산`, val: p.nightPay });
      if (p.weeklyAllowanceOn) {
        if (p.weeklyPay > 0) salary.push({ label: '주휴수당', sub: `${p.weeklyDetail.length}주 · 주휴 ${hDec(p.weeklyMinutes)}시간 × ${won(p.hourlyRate)}`, val: p.weeklyPay });
        else salary.push({ label: '주휴수당', sub: '주 15시간 미만 또는 소정근로일 미개근', val: 0, muted: true });
      } else {
        salary.push({ label: '주휴수당', sub: '주휴수당 미포함 설정', val: 0, muted: true });
      }
      if (p.paidLeaveMin > 0) salary.push({ label: '유급휴가수당', sub: `${hDec(p.paidLeaveMin)}시간 × ${won(p.hourlyRate)} (연차·반차·공가)`, val: p.leavePay });
    } else {
      salary.push({ label: '기본급', sub: '월급 (소정근로 · 주휴수당 포함)', val: p.basePay });
      if (p.otMin > 0) salary.push({ label: '연장수당', sub: `${hDec(p.otMin)}시간 × 통상시급 ${won(p.ordinaryHourly)} × 1.5`, val: p.overtimePay });
      if (p.nightMin > 0) salary.push({ label: '야간수당', sub: `${hDec(p.nightMin)}시간 × 통상시급 ${won(p.ordinaryHourly)} × 0.5`, val: p.nightPay });
    }
    if (opts.unusedLeave) {
      if (p.unusedLeaveDays > 0) salary.push({ label: '연차수당', sub: `미사용 연차 ${p.unusedLeaveDays}일 × 1일 소정 ${won(p.dailyWage)}`, val: p.annualLeavePay });
    } else if (p.unusedLeaveDays > 0) {
      salary.push({ label: '연차수당 (미포함)', sub: `미사용 ${p.unusedLeaveDays}일 · 정산 시 ${won(p.annualLeavePay)}`, val: '—', muted: true });
    }

    if (p.absenceDeduct > 0) deduct.push({ label: '결근·무급 공제', sub: `${p.absentDays + p.unpaidDays}일 × 일급 ${won(p.dailyWage)}`, val: -p.absenceDeduct });
    if (p.ins) {
      const r = db.settings.rates;
      deduct.push({ label: '국민연금', sub: `보수월액 ${won(p.ins.base)} × ${r.pension}%`, val: p.ins.pension });
      deduct.push({ label: '건강보험', sub: `${r.health}%`, val: p.ins.health });
      deduct.push({ label: '장기요양', sub: `건강보험료의 ${r.care}%`, val: p.ins.care });
      deduct.push({ label: '고용보험', sub: `${r.employment}%`, val: p.ins.employment });
    }
    if (p.taxApplied) {
      deduct.push({ label: '소득세', sub: '간이 추정', val: p.incomeTax });
      deduct.push({ label: '지방소득세', sub: '소득세의 10%', val: p.localTax });
    }
    return { salary, deduct };
  }

  /* ───────────────────────── 7. 렌더링 조각 ───────────────────────── */
  function avatarHTML(emp, size) {
    const cls = size === 'lg' ? 'avatar av-lg' : size === 'sm' ? 'avatar av-sm' : 'avatar';
    return `<span class="${cls}" style="background:${esc(emp.color || COLORS[0])}" aria-hidden="true">${esc(String(emp.name || '?').trim().slice(0, 1))}</span>`;
  }
  function statusBadge(info) {
    const toneMap = { working: 'working', away: 'working', normal: 'normal', late: 'late', early: 'early', late_early: 'late', leave: 'leave', absent: 'absent', off: 'off', upcoming: 'upcoming' };
    return `<span class="badge badge-${toneMap[info.status] || 'off'}">${esc(info.statusText)}</span>`;
  }
  function statusDetailText(info) {
    if (info.status === 'late_early') return `지각 ${info.lateMin}분 · 조퇴 ${info.earlyMin}분`;
    return info.statusText;
  }
  function emptyEmployeesHTML(msg) {
    return `<div class="empty">
      <div class="empty-ico">${IC.users}</div>
      <h3>아직 등록된 직원이 없어요</h3>
      <p>${msg || '직원을 등록하면 출퇴근 기록과 급여 계산을 바로 시작할 수 있어요.'}</p>
      <div class="empty-actions">
        <button type="button" class="btn btn-primary" data-action="emp-add">직원 등록하기</button>
        <button type="button" class="btn" data-action="demo-load">샘플 데이터로 둘러보기</button>
        <button type="button" class="btn btn-soft" data-action="emp-entry">직원으로 입장</button>
      </div>
    </div>`;
  }

  /* ───────────────────────── 8. 홈 (출퇴근) ───────────────────────── */
  function heroHTML(today, infos) {
    const company = db.settings.companyName || (sync.enabled ? sync.name : '') || '매장·사무실 인사관리';
    const n = infos ? {
      in: infos.filter(i => i.rec && i.rec.in).length,
      working: infos.filter(i => i.status === 'working' || i.status === 'away').length,
      leave: infos.filter(i => i.status === 'leave' && !(i.rec && i.rec.in)).length
    } : { in: 0, working: 0, leave: 0 };
    const now = new Date();
    return `<section class="hero">
      <div class="hero-top">
        <div class="hero-date">${fullDateLabel(today)}</div>
        <div class="hero-company">${esc(company)}</div>
      </div>
      <div class="hero-mid">
        <div class="hero-clock" id="heroClock">${pad2(now.getHours())}:${pad2(now.getMinutes())}<small>${pad2(now.getSeconds())}</small></div>
        <div class="hero-stats">
          <div class="hero-chip"><b>${n.in}</b><span>출근</span></div>
          <div class="hero-chip"><b>${n.working}</b><span>근무중</span></div>
          <div class="hero-chip"><b>${n.leave}</b><span>연차</span></div>
        </div>
      </div>
      <div class="hero-sub"><svg viewBox="0 0 24 24"><rect x="4" y="11" width="16" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/></svg>${sync.enabled ? `실시간 연동 중 · 매장 코드 ${esc(sync.code)}` : '모든 기록은 이 기기에만 저장됩니다 · 서버 전송 없음'}</div>
    </section>`;
  }

  function clockCardHTML(emp, info, noEdit) {
    const rec = info.rec;
    const hasIn = !!(rec && rec.in);
    const done = !!(rec && rec.in && rec.out);
    const openOuting = info.openOuting;
    const payTxt = emp.payType === 'monthly' ? '월급 ' + won(emp.monthlySalary) : '시급 ' + won(emp.hourlyRate);
    const schedParts = [`소정 ${emp.workStart}–${emp.workEnd}`, `휴게 ${emp.breakMinutes || 0}분`, workDaysLabel(emp), payTxt];
    const schedLine = schedParts.map((t, i) => `<span class="cs-item">${esc(t)}${i < schedParts.length - 1 ? ' ·' : ''}</span>`).join(' ');

    // 상태 문구
    let statusHTML = '';
    if (done) {
      statusHTML = `<b>${hmDur(info.workMin)}</b> 근무 완료 · 퇴근 ${rec.out}`;
    } else if (hasIn) {
      statusHTML = `<b>${hmDur(info.liveMin)}</b> 근무 중 · 출근 ${rec.in}`;
    } else if (info.status === 'leave') {
      statusHTML = `오늘은 <b>${esc(leaveTypeLabel(info.leave.type))}</b> 휴가입니다`;
    } else if (info.status === 'off') {
      statusHTML = `오늘은 <b>휴무일</b>입니다`;
    } else if (info.status === 'absent') {
      statusHTML = `<b>결근</b>으로 처리된 날입니다`;
    } else {
      statusHTML = `소정 출근 <b>${emp.workStart}</b> · 아직 출근 전`;
    }
    const extra = [];
    if (info.lateMin > 0) extra.push(`<span style="color:var(--amber);font-weight:700">지각 ${info.lateMin}분</span>`);
    if (info.earlyMin > 0) extra.push(`<span style="color:var(--amber);font-weight:700">조퇴 ${info.earlyMin}분</span>`);
    if (info.otMin > 0) extra.push(`연장 ${hmDur(info.otMin)}`);
    if (extra.length) statusHTML += ' · ' + extra.join(' · ');

    // 타임라인
    const outings = (rec && rec.outings) || [];
    const outingVal = outings.length ? (openOuting ? '외출중' : outings.length + '회') : '—';
    const inVal = rec && rec.in ? rec.in : '—';
    const outVal = rec && rec.out ? rec.out : '—';
    const workVal = done ? hmDur(info.workMin) : hasIn ? hmDur(info.liveMin) : '—';

    let actionsHTML = '';
    if (done) {
      actionsHTML = `<div class="clock-done">${IC.check}<span>오늘 근무 완료 · 실근무 <b>${hmDur(info.workMin)}</b></span>${noEdit ? '' : `<button type="button" class="link-btn" data-action="edit-day" data-id="${emp.id}" data-date="${info.date}">시간 수정</button>`}</div>`;
    } else if (hasIn && openOuting) {
      actionsHTML = `<div class="action-grid double-main">
        <button type="button" class="btn-clock back" data-action="clock-back" data-id="${emp.id}">${IC.back}복귀</button>
        <button type="button" class="btn-clock out" data-action="clock-out" data-id="${emp.id}">${IC.logout}퇴근</button>
      </div>`;
    } else if (hasIn) {
      actionsHTML = `<div class="action-grid">
        <button type="button" class="btn-clock away" data-action="clock-away" data-id="${emp.id}">${IC.away}외출</button>
        <button type="button" class="btn-clock out" data-action="clock-out" data-id="${emp.id}">${IC.logout}퇴근</button>
      </div>`;
    } else if (info.status === 'leave') {
      actionsHTML = `<div style="display:flex;gap:8px;align-items:center;background:var(--violet-bg);border:1px solid #d9d7ff;border-radius:13px;padding:11px 13px;font-size:13px;font-weight:600;color:#4338ca">
        <span style="flex:1">${esc(leaveTypeLabel(info.leave.type))} 승인된 날입니다.${info.leave.memo ? ' · ' + esc(info.leave.memo) : ''}</span>
        ${noEdit ? '' : `<button type="button" class="link-btn" data-action="edit-day" data-id="${emp.id}" data-date="${info.date}">출근 기록 추가</button>`}
      </div>`;
    } else {
      actionsHTML = `<div class="action-grid single">
        <button type="button" class="btn-clock in" data-action="clock-in" data-id="${emp.id}">${IC.login}출근</button>
      </div>`;
    }

    return `<div class="card clock-card">
      <div class="clock-head">
        ${avatarHTML(emp, 'lg')}
        <div class="clock-head-info">
          <div class="clock-name-row">
            <span class="clock-name">${esc(emp.name)}</span>
            ${emp.role ? `<span class="clock-role">${esc(emp.role)}</span>` : ''}
          </div>
          <div class="clock-sched">${schedLine}</div>
        </div>
        ${statusBadge(info)}
      </div>
      <div class="clock-body">
        <div class="timeline">
          <div class="tl-item"><div class="tl-label">출근</div><div class="tl-val ${rec && rec.in ? 'is-on' : 'is-empty'}">${inVal}</div></div>
          <div class="tl-item"><div class="tl-label">외출</div><div class="tl-val ${outings.length ? 'is-on' : 'is-empty'}">${outingVal}</div></div>
          <div class="tl-item"><div class="tl-label">퇴근</div><div class="tl-val ${rec && rec.out ? 'is-on' : 'is-empty'}">${outVal}</div></div>
          <div class="tl-item"><div class="tl-label">실근무</div><div class="tl-val ${hasIn ? 'is-on' : 'is-empty'}">${workVal}</div></div>
        </div>
        <div class="clock-status-line">
          <span class="grow">${statusHTML}</span>
          ${rec && !noEdit ? `<button type="button" class="link-btn" data-action="edit-day" data-id="${emp.id}" data-date="${info.date}">시간 수정</button>` : ''}
        </div>
        ${actionsHTML}
      </div>
    </div>`;
  }

  function viewHome() {
    const today = todayStr();
    const nowMin = nowMinutes();
    const emps = db.employees;
    if (!emps.length) {
      return heroHTML(today, null) + syncBannerHTML() + `<div style="margin-top:12px">${emptyEmployeesHTML('직원을 등록하고 출근·퇴근을 기록해 보세요. 샘플 직원 3명으로 먼저 둘러볼 수도 있어요.')}</div>`;
    }
    const infos = emps.map(e => dayInfo(e, today, today, nowMin));
    const sel = selectedEmp();
    const selInfo = dayInfo(sel, today, today, nowMin);

    let html = heroHTML(today, infos) + syncBannerHTML();

    // 직원 선택
    html += `<div class="section-head">
      <div class="section-title">직원 선택 <span class="sub">${emps.length}명</span></div>
      <button type="button" class="section-more" data-action="emp-add">+ 직원 추가</button>
    </div>
    <div class="emp-strip" role="tablist" aria-label="직원 선택">
      ${emps.map(e => `<button type="button" class="emp-chip ${e.id === sel.id ? 'is-active' : ''}" data-action="select-emp" data-id="${e.id}">${avatarHTML(e, 'sm')}${esc(e.name)}${e.role ? `<small>${esc(e.role)}</small>` : ''}</button>`).join('')}
    </div>`;

    html += clockCardHTML(sel, selInfo);

    // 오늘 현황
    html += `<div class="section-head"><div class="section-title">오늘 현황 <span class="sub">${dateLabel(today)}</span></div></div>
    <div class="card today-list">`;
    emps.forEach((e, idx) => {
      const i = infos[idx];
      let times = '';
      if (i.rec && i.rec.in) {
        times = i.rec.out ? `${i.rec.in} – ${i.rec.out}` : `출근 ${i.rec.in} · ${i.statusText}`;
        if (i.lateMin > 0) times += ` · 지각 ${i.lateMin}분`;
      } else if (i.status === 'leave') {
        times = leaveTypeLabel(i.leave.type) + (i.leave.memo ? ' · ' + i.leave.memo : '');
      } else if (i.status === 'absent') {
        times = '출근 기록 없음';
      } else if (i.status === 'off') {
        times = '휴무';
      } else {
        times = `소정 ${e.workStart}–${e.workEnd}`;
      }
      let workTxt = '';
      if (i.hasOut) workTxt = hmDur(i.workMin);
      else if (i.rec && i.rec.in && today === i.date) workTxt = hmDur(i.liveMin);
      html += `<button type="button" class="today-row ${e.id === sel.id ? 'is-selected' : ''}" data-action="select-emp" data-id="${e.id}">
        ${avatarHTML(e, 'sm')}
        <div class="today-row-main">
          <div class="today-row-name">${esc(e.name)} ${e.role ? `<small>${esc(e.role)}</small>` : ''}</div>
          <div class="today-row-times">${esc(times)}</div>
        </div>
        <div class="today-row-right">
          ${statusBadge(i)}
          <div class="today-row-work">${workTxt}</div>
        </div>
      </button>`;
    });
    html += `</div>`;
    return html;
  }

  /* ───────────────────────── 9. 출퇴근부 (기록) ───────────────────────── */
  function viewRecords() {
    const emps = db.employees;
    if (!emps.length) return emptyEmployeesHTML('직원을 등록하면 일간 출퇴근부와 월간 달력이 만들어집니다.');
    const ym = state.recordsMonth;
    const filterEmp = state.recordsFilter !== 'all' ? empById(state.recordsFilter) : null;
    const listEmps = filterEmp ? [filterEmp] : emps;
    const isCal = state.recordsView === 'calendar';

    let html = `<div class="toolbar" style="justify-content:space-between;gap:8px">
      <div class="seg" role="tablist">
        <button type="button" class="${!isCal ? 'is-active' : ''}" data-action="records-view" data-val="daily">일간 출퇴근부</button>
        <button type="button" class="${isCal ? 'is-active' : ''}" data-action="records-view" data-val="calendar">월간 달력</button>
      </div>
      <div class="select-wrap">
        <select class="select" id="recFilter" aria-label="직원 선택">
          <option value="all"${state.recordsFilter === 'all' ? ' selected' : ''}>전체 직원</option>
          ${emps.map(e => `<option value="${e.id}"${state.recordsFilter === e.id ? ' selected' : ''}>${esc(e.name)}</option>`).join('')}
        </select>
        ${IC.chev}
      </div>
    </div>
    <div class="toolbar" style="justify-content:space-between;margin-top:10px">
      <div class="month-nav">
        <button type="button" class="mn-btn" data-action="rec-month-prev" aria-label="이전 달">${IC.left}</button>
        <span class="mn-label">${monthLabel(ym)}</span>
        <button type="button" class="mn-btn" data-action="rec-month-next" aria-label="다음 달">${IC.right}</button>
      </div>
      <div class="toolbar">
        <button type="button" class="btn btn-sm" data-action="export-attendance-xlsx">${IC.excel}엑셀</button>
        <button type="button" class="btn btn-sm" data-action="print-attendance">${IC.print}인쇄</button>
      </div>
    </div>`;

    if (!isCal) html += dailyViewHTML(listEmps);
    else html += calendarViewHTML(listEmps, filterEmp);
    return html;
  }

  function dailyViewHTML(listEmps) {
    const date = state.recordsDate;
    const today = todayStr();
    const nowMin = nowMinutes();
    const infos = listEmps.map(e => dayInfo(e, date, today, nowMin));
    const sum = {
      present: infos.filter(i => i.rec && i.rec.in).length,
      absent: infos.filter(i => i.status === 'absent').length,
      leave: infos.filter(i => i.status === 'leave' && !(i.rec && i.rec.in)).length,
      late: infos.filter(i => i.lateMin > 0).length,
      workMin: infos.reduce((a, i) => a + (i.hasOut ? i.workMin : (i.rec && i.rec.in && date === today ? i.liveMin : 0)), 0)
    };
    const d = parseYmd(date);

    let html = `<div class="card" style="margin-top:12px;padding:9px 12px;display:flex;align-items:center;justify-content:space-between;gap:8px">
      <button type="button" class="mn-btn" data-action="rec-day-prev" aria-label="이전 날">${IC.left}</button>
      <div style="text-align:center;line-height:1.25">
        <div style="font-size:15px;font-weight:800;color:var(--navy-900)">${dateLabel(date)}</div>
        <div style="font-size:11px;color:var(--muted);font-weight:600">${d.getFullYear()}년${date === today ? ' · 오늘' : ''}</div>
      </div>
      <div style="display:flex;gap:6px;align-items:center">
        <button type="button" class="btn btn-xs btn-soft" data-action="rec-today">오늘</button>
        <button type="button" class="mn-btn" data-action="rec-day-next" aria-label="다음 날">${IC.right}</button>
      </div>
    </div>

    <div class="stat-row four" style="margin-top:10px">
      <div class="stat-card"><div class="stat-label">출근</div><div class="stat-value">${sum.present}<small>명</small></div></div>
      <div class="stat-card"><div class="stat-label">실근무 합계</div><div class="stat-value" style="font-size:15px">${hColon(sum.workMin)}</div></div>
      <div class="stat-card"><div class="stat-label">지각</div><div class="stat-value">${sum.late}<small>명</small></div></div>
      <div class="stat-card ${sum.absent ? 'accent-red' : ''}"><div class="stat-label">결근</div><div class="stat-value">${sum.absent}<small>명</small></div></div>
    </div>

    <div class="card sheet-card">
      <div class="sheet-scroll">
        <table class="sheet">
          <thead><tr>
            <th>직원</th><th>출근</th><th>퇴근</th>
            <th class="col-wide">휴게</th><th class="col-wide">외출</th>
            <th>실근무</th><th class="col-wide">연장</th>
            <th>상태</th><th class="col-wide">비고</th>
          </tr></thead>
          <tbody>
            ${infos.map(i => {
              const emp = empById(i.empId);
              const rec = i.rec;
              const memo = (rec && rec.memo) || (i.leave && i.leave.memo) || '';
              let workTxt = '—';
              if (i.hasOut) workTxt = hmDur(i.workMin);
              else if (rec && rec.in) workTxt = i.statusText === '미퇴근' ? '미퇴근' : hmDur(i.liveMin);
              return `<tr data-action="edit-day" data-id="${emp.id}" data-date="${date}" title="눌러서 시간 수정">
                <td class="c-name">${esc(emp.name)}<small>${esc(emp.role || '')}</small></td>
                <td class="${rec && rec.in ? '' : 'c-empty'}">${rec && rec.in ? rec.in : '—'}</td>
                <td class="${rec && rec.out ? '' : 'c-empty'}">${rec && rec.out ? rec.out : '—'}</td>
                <td class="col-wide ${i.hasOut && i.breakMin ? '' : 'c-empty'}">${i.hasOut && i.breakMin ? i.breakMin + '분' : '—'}</td>
                <td class="col-wide ${i.outingsMin ? '' : 'c-empty'}">${i.outingsMin ? i.outingsMin + '분' : (i.openOuting ? '외출중' : '—')}</td>
                <td class="${i.hasOut || (rec && rec.in) ? '' : 'c-empty'}">${workTxt}</td>
                <td class="col-wide ${i.otMin ? '' : 'c-empty'}">${i.otMin ? hmDur(i.otMin) : '—'}</td>
                <td>${statusBadge(i)}</td>
                <td class="col-wide ${memo ? '' : 'c-empty'}">${memo ? `<span class="memo-inline">${esc(memo)}</span>` : '—'}</td>
              </tr>`;
            }).join('')}
          </tbody>
        </table>
      </div>
    </div>
    <div class="note" style="margin-top:10px">표의 직원 줄을 누르면 그 날의 <b>출근·퇴근·외출 시간을 직접 수정</b>할 수 있습니다. 휴게시간은 총 근무가 4시간 이상일 때 설정값만큼 차감됩니다.</div>`;
    return html;
  }

  function calendarViewHTML(listEmps, filterEmp) {
    const ym = state.recordsMonth;
    const p = ym.split('-').map(Number);
    const dim = daysInMonth(ym);
    const firstDow = new Date(p[0], p[1] - 1, 1).getDay();
    const today = todayStr();
    const nowMin = nowMinutes();

    const cells = [];
    for (let i = 0; i < firstDow; i++) cells.push(null);
    for (let d = 1; d <= dim; d++) cells.push(ym + '-' + pad2(d));
    while (cells.length % 7 !== 0) cells.push(null);

    const head = `<div class="cal-head">${WD.map((w, i) => `<span class="${i === 0 ? 'sun' : i === 6 ? 'sat' : ''}">${w}</span>`).join('')}</div>`;
    let grid = '<div class="cal-grid">';
    for (const date of cells) {
      if (!date) { grid += `<div class="cal-cell is-out" aria-hidden="true"></div>`; continue; }
      const dnum = Number(date.slice(8, 10));
      const dow = dowOf(date);
      let cls = 'cal-cell';
      if (dow === 0) cls += ' is-sun';
      if (dow === 6) cls += ' is-sat';
      if (date === today) cls += ' is-today';
      let inner = '';
      if (!filterEmp) {
        const infos = db.employees.map(e => dayInfo(e, date, today, nowMin));
        const present = infos.filter(i => i.rec && i.rec.in).length;
        const late = infos.filter(i => i.lateMin > 0).length;
        const leave = infos.filter(i => i.status === 'leave' && !(i.rec && i.rec.in)).length;
        const absent = infos.filter(i => i.status === 'absent').length;
        const scheduled = infos.filter(i => i.scheduled).length;
        let main = '', sub = [];
        if (!scheduled && !present && !leave) { main = '휴무'; cls += ' st-off'; }
        else if (present > 0) { main = '출근 ' + present; cls += ' st-working'; }
        else if (leave > 0) { main = '휴가 ' + leave; cls += ' st-leave'; }
        else if (absent > 0) { main = '결근 ' + absent; cls += ' st-absent'; }
        else { main = '—'; }
        if (late > 0) sub.push('지각 ' + late);
        if (absent > 0 && present > 0) sub.push('결근 ' + absent);
        if (leave > 0 && present > 0) sub.push('휴가 ' + leave);
        inner = `<span class="d-num">${dnum}</span><span class="d-main">${main}</span>${sub.length ? `<span class="d-sub">${sub.join(' · ')}</span>` : ''}`;
      } else {
        const info = dayInfo(filterEmp, date, today, nowMin);
        const toneMap = { normal: 'st-normal', late: 'st-late', early: 'st-late', late_early: 'st-late', working: 'st-working', away: 'st-working', leave: 'st-leave', absent: 'st-absent', off: 'st-off', upcoming: 'st-upcoming' };
        cls += ' ' + (toneMap[info.status] || '');
        let main = '', sub = '';
        if (info.hasOut) {
          main = hColon(info.workMin);
          sub = info.status === 'normal' ? '정상' : info.statusText.replace(/\s*분$/, '');
        } else if (info.rec && info.rec.in) {
          main = info.liveMin ? hColon(info.liveMin) : info.statusText;
          sub = info.statusText;
        } else if (info.leave) {
          main = (LEAVE_TYPES[info.leave.type] || {}).short || '휴가';
          sub = '';
        } else if (info.status === 'absent') {
          main = '결근'; sub = '';
        } else if (info.status === 'off') {
          main = ''; sub = '휴무';
        } else {
          main = ''; sub = info.statusText;
        }
        inner = `<span class="d-num">${dnum}</span>${main ? `<span class="d-main">${main}</span>` : '<span class="d-main"></span>'}${sub ? `<span class="d-sub">${esc(sub)}</span>` : ''}`;
      }
      grid += `<button type="button" class="${cls}" data-action="cal-open" data-date="${date}" aria-label="${dateLabel(date)} 상세 보기">${inner}</button>`;
    }
    grid += '</div>';

    const legend = `<div class="cal-legend">
      <span><i style="background:#bfe8d8"></i>정상</span>
      <span><i style="background:#f7d9a8"></i>지각·조퇴</span>
      <span><i style="background:#f6c3c1"></i>결근</span>
      <span><i style="background:#d9d7ff"></i>휴가</span>
      <span><i style="background:#cddfff"></i>근무중·출근</span>
      <span><i style="background:#e8edf5"></i>휴무</span>
    </div>`;

    let summary = '';
    if (filterEmp) {
      const pr = calcPayroll(filterEmp, ym);
      summary = `<div class="section-head" style="margin-top:16px"><div class="section-title">${esc(filterEmp.name)} 월간 요약 <span class="sub">${monthLabel(ym)}</span></div></div>
      <div class="stat-row four">
        <div class="stat-card"><div class="stat-label">출근일수</div><div class="stat-value">${pr.workedDays}<small>일</small></div></div>
        <div class="stat-card"><div class="stat-label">실근무</div><div class="stat-value" style="font-size:15px">${hmDur(pr.workMin)}</div></div>
        <div class="stat-card"><div class="stat-label">연장</div><div class="stat-value" style="font-size:15px">${pr.otMin ? hmDur(pr.otMin) : '—'}</div></div>
        <div class="stat-card"><div class="stat-label">야간</div><div class="stat-value" style="font-size:15px">${pr.nightMin ? hmDur(pr.nightMin) : '—'}</div></div>
      </div>
      <div class="stat-row four" style="margin-top:8px">
        <div class="stat-card"><div class="stat-label">지각</div><div class="stat-value">${pr.lateCount}<small>회</small></div></div>
        <div class="stat-card"><div class="stat-label">조퇴</div><div class="stat-value">${pr.earlyCount}<small>회</small></div></div>
        <div class="stat-card ${pr.absentDays + pr.unpaidDays ? 'accent-red' : ''}"><div class="stat-label">결근</div><div class="stat-value">${pr.absentDays + pr.unpaidDays}<small>일</small></div></div>
        <div class="stat-card"><div class="stat-label">연차 사용</div><div class="stat-value">${pr.leaveUsedMonth}<small>일</small></div></div>
      </div>`;
    } else {
      const pays = db.employees.map(e => calcPayroll(e, ym));
      const tWork = pays.reduce((a, x) => a + x.workMin, 0);
      const tOt = pays.reduce((a, x) => a + x.otMin, 0);
      const tLate = pays.reduce((a, x) => a + x.lateCount, 0);
      const tAbs = pays.reduce((a, x) => a + x.absentDays + x.unpaidDays, 0);
      summary = `<div class="section-head" style="margin-top:16px"><div class="section-title">월간 요약 <span class="sub">${monthLabel(ym)} · 전 직원</span></div></div>
      <div class="stat-row four">
        <div class="stat-card"><div class="stat-label">총 실근무</div><div class="stat-value" style="font-size:15px">${hColon(tWork)}</div></div>
        <div class="stat-card"><div class="stat-label">총 연장</div><div class="stat-value" style="font-size:15px">${tOt ? hColon(tOt) : '—'}</div></div>
        <div class="stat-card"><div class="stat-label">지각</div><div class="stat-value">${tLate}<small>회</small></div></div>
        <div class="stat-card ${tAbs ? 'accent-red' : ''}"><div class="stat-label">결근·무급</div><div class="stat-value">${tAbs}<small>일</small></div></div>
      </div>`;
    }

    return `<div class="card cal-card" style="margin-top:12px">${head}${grid}${legend}</div>
      <div class="note" style="margin-top:10px">날짜를 누르면 그 날의 <b>일간 출퇴근부</b>로 이동합니다.</div>
      ${summary}`;
  }

  /* ───────────────────────── 10. 급여 ───────────────────────── */
  function viewPayroll() {
    const emps = db.employees;
    if (!emps.length) return emptyEmployeesHTML('직원을 등록하면 이번 달 급여와 명세서가 자동으로 계산됩니다.');
    const ym = state.payrollMonth;
    const opts = db.settings.payrollOpts || {};
    const lastDay = ym + '-' + pad2(daysInMonth(ym));
    const targetEmps = emps.filter(e => !e.hireDate || e.hireDate <= lastDay);
    const pays = targetEmps.map(e => calcPayroll(e, ym));
    const totals = pays.reduce((a, p) => { a.payTotal += p.payTotal; a.deduct += p.totalDeduct; a.net += p.net; return a; }, { payTotal: 0, deduct: 0, net: 0 });
    const isCurrentMonth = ym === ymOf(todayStr());

    let html = `<div class="toolbar" style="justify-content:space-between;gap:8px">
      <div class="month-nav">
        <button type="button" class="mn-btn" data-action="pay-month-prev" aria-label="이전 달">${IC.left}</button>
        <span class="mn-label">${monthLabel(ym)}</span>
        <button type="button" class="mn-btn" data-action="pay-month-next" aria-label="다음 달">${IC.right}</button>
      </div>
      <div class="toolbar">
        <button type="button" class="btn btn-sm" data-action="export-payroll-xlsx">${IC.excel}급여대장</button>
        <button type="button" class="btn btn-sm" data-action="print-all-payslips">${IC.print}명세서 전체</button>
      </div>
    </div>
    <div class="opt-row">
      <button type="button" class="chip-toggle" aria-pressed="${!!opts.insurance}" data-action="pay-toggle" data-key="insurance"><svg viewBox="0 0 24 24"><polyline points="4 12 10 18 20 6"/></svg>4대보험 공제</button>
      <button type="button" class="chip-toggle" aria-pressed="${!!opts.tax}" data-action="pay-toggle" data-key="tax"><svg viewBox="0 0 24 24"><polyline points="4 12 10 18 20 6"/></svg>소득세 간이 공제</button>
      <button type="button" class="chip-toggle" aria-pressed="${!!opts.unusedLeave}" data-action="pay-toggle" data-key="unusedLeave"><svg viewBox="0 0 24 24"><polyline points="4 12 10 18 20 6"/></svg>미사용 연차수당 포함</button>
    </div>
    <div class="stat-row pay-stats">
      <div class="stat-card"><div class="stat-label">급여 합계 (지급)</div><div class="stat-value">${won(totals.payTotal)}</div></div>
      <div class="stat-card"><div class="stat-label">공제 합계</div><div class="stat-value">${won(totals.deduct)}</div></div>
      <div class="stat-card accent-navy"><div class="stat-label">실수령 합계</div><div class="stat-value">${won(totals.net)}</div></div>
    </div>`;

    if (isCurrentMonth) {
      html += `<div class="note" style="margin-bottom:10px">이번 달은 <b>오늘(${dateLabel(todayStr())})까지</b>의 출퇴근 기록으로 계산됩니다. 퇴근 기록이 없는 날(근무중)은 합계에서 제외됩니다.</div>`;
    }

    if (!pays.length) {
      html += `<div class="empty"><div class="empty-ico">${IC.wallet}</div><h3>이 달에 계산할 직원이 없어요</h3><p>입사일이 이 달 이후인 직원만 있거나 등록된 직원이 없습니다.</p></div>`;
    } else {
      html += pays.map(p => payCardHTML(p)).join('');
    }

    const r = db.settings.rates;
    html += `<div class="note" style="margin-top:6px">
      <b>계산 기준 안내</b><br>
      · 4대보험 근로자 부담률(2026): 국민연금 ${r.pension}%, 건강보험 ${r.health}%, 장기요양 건강보험료의 ${r.care}%, 고용보험 ${r.employment}% — 설정에서 변경할 수 있습니다.<br>
      · 소득세는 근로소득공제·기본공제·세액공제를 반영한 <b>간이 추정치</b>입니다. 실제 원천세는 국세청 간이세액표·홈택스로 확인하세요.<br>
      · 연장근무는 소정근로시간 초과분(시급제 50% 가산, 월급제 통상시급의 1.5배), 야간근무는 22시~06시(50% 가산) 기준입니다.
    </div>`;
    return html;
  }

  function plLineHTML(l) {
    const val = money(l.val);
    return `<div class="pl-line ${(typeof l.val === 'number' && l.val < 0) ? 'minus' : ''} ${l.muted ? 'muted' : ''}">
      <span class="pl-label">${esc(l.label)}${l.sub ? `<small>${esc(l.sub)}</small>` : ''}</span>
      <span class="pl-val">${val}</span>
    </div>`;
  }

  function payCardHTML(p) {
    const emp = p.emp;
    const expanded = !!state.expandedPay[emp.id];
    const lines = payLines(p);
    const typeBadge = p.hourly ? `시급제 ${won(emp.hourlyRate)}` : `월급제 ${won(emp.monthlySalary)}`;
    const brief = [
      `<span>실근무 <b>${hmDur(p.workMin)}</b></span>`,
      p.otMin ? `<span>연장 <b>${hmDur(p.otMin)}</b></span>` : '',
      p.nightMin ? `<span>야간 <b>${hmDur(p.nightMin)}</b></span>` : '',
      `<span>지각 <b>${p.lateCount}회</b></span>`,
      (p.absentDays + p.unpaidDays) ? `<span style="color:var(--red)">결근·무급 <b>${p.absentDays + p.unpaidDays}일</b></span>` : '',
      `<span>연차 <b>${p.leaveUsedMonth}일 사용</b></span>`,
      p.incompleteCount ? `<span style="color:var(--amber)">미퇴근 <b>${p.incompleteCount}건 제외</b></span>` : ''
    ].filter(Boolean).join('');

    let detail = '';
    if (expanded) {
      detail = `<div class="pay-detail">
        <div class="pl-group-title">지급 내역</div>
        ${lines.salary.map(plLineHTML).join('')}
        <div class="pl-line total"><span class="pl-label">지급 합계</span><span class="pl-val">${won(p.payTotal)}</span></div>
        <div class="pl-group-title" style="margin-top:14px">공제 내역</div>
        ${lines.deduct.length ? lines.deduct.map(plLineHTML).join('') : '<div class="pl-line muted"><span class="pl-label">공제 항목 없음</span><span class="pl-val">—</span></div>'}
        <div class="pl-line total"><span class="pl-label">공제 합계</span><span class="pl-val">${won(p.totalDeduct)}</span></div>
        <div class="pl-line grand"><span class="pl-label">실수령액</span><span class="pl-val">${won(p.net)}</span></div>
      </div>`;
    }

    return `<div class="card pay-card">
      <div class="pay-head">
        ${avatarHTML(emp)}
        <div class="pay-head-main">
          <div class="pay-name-row"><span class="pay-name">${esc(emp.name)}</span><span class="badge badge-line">${p.hourly ? '시급제' : '월급제'}</span>${emp.role ? `<span class="pay-type">${esc(emp.role)}</span>` : ''}</div>
          <div class="pay-type">${typeBadge} · 소정 ${emp.workStart}–${emp.workEnd} · ${workDaysLabel(emp)}</div>
        </div>
        <div class="pay-net">
          <div class="pay-net-label">실수령액</div>
          <div class="pay-net-val">${won(p.net)}</div>
        </div>
      </div>
      <div class="pay-brief">${brief}</div>
      <div class="pay-toggle-row">
        <span class="pt-text">지급 합계 ${won(p.payTotal)} · 공제 ${won(p.totalDeduct)}</span>
        <button type="button" class="pay-toggle" aria-expanded="${expanded}" data-action="pay-expand" data-id="${emp.id}">${expanded ? '상세 접기' : '상세 보기'}${IC.chev}</button>
      </div>
      ${detail}
      <div class="pay-actions">
        <button type="button" class="btn btn-soft btn-sm" data-action="payslip" data-id="${emp.id}">${IC.print}급여명세서</button>
        <button type="button" class="btn btn-sm" data-action="print-payslip" data-id="${emp.id}">바로 인쇄</button>
      </div>
    </div>`;
  }

  /* ───────────────────────── 11. 연차·휴가 ───────────────────────── */
  function viewLeave() {
    const emps = db.employees;
    if (!emps.length) return emptyEmployeesHTML('직원을 등록하면 연차 잔여일수와 휴가 신청을 관리할 수 있습니다.');
    const year = state.leaveYear;
    const sums = emps.map(e => ({ e, s: leaveSummary(e, year) }));
    const items = db.leaves
      .filter(l => Number((l.startDate || '').slice(0, 4)) === year || Number((l.endDate || '').slice(0, 4)) === year)
      .slice()
      .sort((a, b) => (a.startDate < b.startDate ? -1 : a.startDate > b.startDate ? 1 : (a.createdAt < b.createdAt ? -1 : 1)));

    let html = `<div class="toolbar" style="justify-content:space-between">
      <div class="month-nav">
        <button type="button" class="mn-btn" data-action="leave-year-prev" aria-label="이전 해">${IC.left}</button>
        <span class="mn-label">${year}년</span>
        <button type="button" class="mn-btn" data-action="leave-year-next" aria-label="다음 해">${IC.right}</button>
      </div>
      <button type="button" class="btn btn-primary btn-sm" data-action="leave-apply">${IC.plus}휴가 신청</button>
    </div>

    <div class="section-head"><div class="section-title">연차 현황 <span class="sub">${year}년 · 승인된 휴가만 차감</span></div></div>`;
    html += sums.map(({ e, s }) => {
      const pct = s.total > 0 ? Math.min(100, Math.round((s.used / s.total) * 100)) : 0;
      return `<div class="card leave-sum-card">
        <div class="leave-sum-top">
          ${avatarHTML(e)}
          <div class="leave-sum-info">
            <div class="leave-sum-name">${esc(e.name)} ${e.role ? `<small>${esc(e.role)}</small>` : ''} ${s.pendingCount ? `<span class="badge badge-pending">대기 ${s.pendingCount}건</span>` : ''}</div>
            <div class="leave-bar"><i class="${s.remain < 0 ? 'over' : ''}" style="width:${pct}%"></i></div>
            <div class="leave-sum-sub"><span>사용 ${s.used}일${s.pending ? ` (+대기 ${s.pending}일)` : ''}</span><span>총 ${s.total}일</span></div>
          </div>
          <div class="leave-sum-num"><b>${s.remain}</b><span>일 남음</span></div>
        </div>
      </div>`;
    }).join('');

    html += `<div class="section-head"><div class="section-title">휴가 기록 <span class="sub">${items.length}건</span></div></div>`;
    if (!items.length) {
      html += `<div class="empty"><div class="empty-ico">${IC.sun}</div><h3>등록된 휴가가 없어요</h3><p>‘휴가 신청’을 눌러 연차·반차·병가·공가를 등록해 보세요. 달력과 급여에도 바로 반영됩니다.</p></div>`;
    } else {
      html += `<div class="card">` + items.map(l => {
        const emp = empById(l.empId);
        if (!emp) return '';
        const t = LEAVE_TYPES[l.type] || { label: l.type };
        const dates = datesBetween(l.startDate, l.endDate);
        const dur = t.half ? 0.5 : (t.deduct ? leaveDaysOf(emp, l) : dates.length);
        const dateTxt = l.startDate === l.endDate ? dateLabel(l.startDate) : `${dateLabel(l.startDate)} ~ ${dateLabel(l.endDate)}`;
        return `<div class="leave-item">
          ${avatarHTML(emp, 'sm')}
          <div class="leave-item-main">
            <div class="leave-item-title">${esc(emp.name)} <span class="badge badge-leave">${esc(t.label)}</span> <span class="badge badge-${l.status}">${STATUS_LABEL[l.status] || l.status}</span></div>
            <div class="leave-item-date">${dateTxt} · ${dur}일${l.memo ? ` · <span class="memo">${esc(l.memo)}</span>` : ''}</div>
          </div>
          <div class="leave-item-actions">
            ${l.status === 'pending' ? `<button type="button" class="btn btn-xs btn-soft" data-action="leave-status" data-id="${l.id}" data-val="approved">승인</button><button type="button" class="btn btn-xs" data-action="leave-status" data-id="${l.id}" data-val="rejected">반려</button>` : ''}
            ${l.status === 'rejected' ? `<button type="button" class="btn btn-xs btn-soft" data-action="leave-status" data-id="${l.id}" data-val="approved">승인</button>` : ''}
            <button type="button" class="btn btn-xs btn-ghost" data-action="leave-delete" data-id="${l.id}" aria-label="휴가 삭제">${IC.x}</button>
          </div>
        </div>`;
      }).join('') + `</div>`;
    }

    html += `<div class="note" style="margin-top:12px">
      · <b>연차 차감</b>: 연차 1일 · 반차(오전/오후) 0.5일 — <b>승인된 휴가</b>만 차감됩니다. 승인 대기는 대기로 표시됩니다.<br>
      · 병가·무급휴가는 연차에서 차감하지 않으며, 병가·무급휴가 1일은 급여 계산 시 무급 처리됩니다(월급제는 일급 공제).<br>
      · 공가·연차·반차는 유급으로, 시급제는 유급휴가수당이 급여에 자동 포함됩니다.
    </div>`;
    return html;
  }

  /* ───────────────────────── 12. 직원 관리 ───────────────────────── */
  function viewEmployees() {
    const emps = db.employees;
    let html = `<div class="toolbar" style="justify-content:space-between;margin-bottom:12px">
      <div class="section-title">직원 ${emps.length}명 <span class="sub">급여·근무 조건 설정</span></div>
      <button type="button" class="btn btn-primary btn-sm" data-action="emp-add">${IC.plus}직원 추가</button>
    </div>`;
    if (!emps.length) return html + emptyEmployeesHTML('직원을 등록하면 출근 버튼과 급여 계산이 자동으로 준비됩니다.');
    html += emps.map(e => {
      const year = Number(todayStr().slice(0, 4));
      const ls = leaveSummary(e, year);
      const payTxt = e.payType === 'monthly'
        ? `월급제 <b>${won(e.monthlySalary)}</b>${e.weeklyAllowance ? ' · 주휴 포함' : ''}`
        : `시급제 <b>${won(e.hourlyRate)}</b> · ${e.weeklyAllowance ? '주휴수당 포함' : '주휴수당 미포함'}`;
      return `<div class="card emp-card">
        ${avatarHTML(e, 'lg')}
        <div class="emp-card-main">
          <div class="emp-card-name-row"><span class="emp-card-name">${esc(e.name)}</span>${e.role ? `<span class="emp-card-role">${esc(e.role)}</span>` : ''}<span class="badge badge-line">${e.payType === 'monthly' ? '월급제' : '시급제'}</span></div>
          <div class="emp-card-meta">${payTxt}</div>
          <div class="emp-card-meta">소정 <b>${e.workStart}–${e.workEnd}</b> · 휴게 <b>${e.breakMinutes || 0}분</b> · ${workDaysLabel(e)}<br>연차 <b>${ls.total}일</b> (잔여 ${ls.remain}일)${e.hireDate ? ` · 입사 ${e.hireDate.replace(/-/g, '.')}` : ''}</div>
          ${sync.enabled ? `<div class="emp-card-invite"><button type="button" class="btn btn-xs btn-soft" data-action="invite-copy" data-id="${esc(e.id)}">초대 링크 복사</button>${e.pinHash ? '<span class="pin-on">PIN 사용</span>' : ''}</div>` : ''}
        </div>
        <div class="emp-card-actions">
          <button type="button" class="btn btn-xs" data-action="emp-edit" data-id="${e.id}">수정</button>
          <button type="button" class="btn btn-xs btn-danger" data-action="emp-delete" data-id="${e.id}">삭제</button>
        </div>
      </div>`;
    }).join('');
    return html;
  }

  /* ───────────────────────── 13. 직원 등록/수정 모달 ───────────────────────── */
  function openEmpModal(empId) {
    editEmpId = empId || null;
    const e = empId ? empById(empId) : null;
    efPayType = e ? (e.payType === 'monthly' ? 'monthly' : 'hourly') : 'hourly';
    const days = e && Array.isArray(e.workDays) ? e.workDays : [1, 2, 3, 4, 5];
    const isOn = d => days.includes(d);
    const sw = (id, on) => `<button type="button" class="switch" role="switch" aria-checked="${on ? 'true' : 'false'}" id="${id}" data-action="toggle-switch" aria-label="켜기/끄기"></button>`;
    const dayBtns = [0, 1, 2, 3, 4, 5, 6].map(d => `<button type="button" class="${d === 0 ? 'is-sun' : d === 6 ? 'is-sat' : ''} ${isOn(d) ? 'is-on' : ''}" data-action="toggle-day" data-day="${d}">${WD[d]}</button>`).join('');
    const html = `<div class="modal-head">
        <h3 class="modal-title">${e ? '직원 정보 수정' : '직원 등록'}<small>${e ? esc(e.name) : '이름·급여 형태·소정근무시간을 입력하세요'}</small></h3>
        <button type="button" class="modal-close" data-action="modal-close" aria-label="닫기">${IC.x}</button>
      </div>
      <div class="modal-body">
        <div class="form-grid">
          <div class="field"><label>이름 <span class="req">*</span></label><input type="text" class="input" id="efName" value="${e ? esc(e.name) : ''}" placeholder="예) 김서연" maxlength="20"></div>
          <div class="field"><label>직급 / 파트</label><input type="text" class="input" id="efRole" value="${e ? esc(e.role || '') : ''}" placeholder="예) 점장, 홀, 주방, 사무" maxlength="20"></div>

          <div class="field span-2"><label>급여 형태</label>
            <div class="seg" id="efPayTypeSeg" style="width:100%">
              <button type="button" style="flex:1" class="${efPayType === 'hourly' ? 'is-active' : ''}" data-action="ef-paytype" data-val="hourly">시급제</button>
              <button type="button" style="flex:1" class="${efPayType === 'monthly' ? 'is-active' : ''}" data-action="ef-paytype" data-val="monthly">월급제</button>
            </div>
          </div>

          <div class="field" id="efHourlyBox" style="${efPayType === 'hourly' ? '' : 'display:none'}"><label>시급 <span class="req">*</span></label>
            <div class="input-group"><input type="number" class="input" id="efHourly" inputmode="numeric" min="0" step="10" value="${e && e.payType !== 'monthly' ? (e.hourlyRate || '') : ''}" placeholder="10320"><span class="suffix">원</span></div>
          </div>
          <div class="field" id="efMonthlyBox" style="${efPayType === 'monthly' ? '' : 'display:none'}"><label>월급 <span class="req">*</span></label>
            <div class="input-group"><input type="number" class="input" id="efMonthly" inputmode="numeric" min="0" step="10000" value="${e && e.payType === 'monthly' ? (e.monthlySalary || '') : ''}" placeholder="2900000"><span class="suffix">원</span></div>
          </div>

          <div class="field"><label>소정 출근 <span class="req">*</span></label><input type="time" class="input" id="efStart" value="${e ? e.workStart : '09:00'}"></div>
          <div class="field"><label>소정 퇴근 <span class="req">*</span></label><input type="time" class="input" id="efEnd" value="${e ? e.workEnd : '18:00'}"></div>

          <div class="field"><label>휴게시간</label>
            <div class="input-group"><input type="number" class="input" id="efBreak" inputmode="numeric" min="0" step="10" value="${e ? (e.breakMinutes || 0) : 60}"><span class="suffix">분</span></div>
          </div>
          <div class="field"><label>연차 일수 (연간)</label>
            <div class="input-group"><input type="number" class="input" id="efAnnual" inputmode="numeric" min="0" step="0.5" value="${e ? (e.annualTotal != null ? e.annualTotal : 15) : 15}"><span class="suffix">일</span></div>
          </div>

          <div class="field span-2"><label>근무 요일</label>
            <div class="day-toggle" id="efDays">${dayBtns}</div>
            <div class="hint" id="efDailyHint"></div>
          </div>

          <div class="field"><label>입사일</label><input type="date" class="input" id="efHire" value="${e && e.hireDate ? e.hireDate : ''}"></div>
          <div class="field"><label>부양가족 수 <span class="hint" style="font-weight:500">(본인 제외)</span></label>
            <div class="input-group"><input type="number" class="input" id="efDependents" inputmode="numeric" min="0" max="10" step="1" value="${e && e.dependents != null ? e.dependents : 0}"><span class="suffix">명</span></div>
          </div>

          <div class="field span-2"><label>직원 PIN (4자리, 선택)</label>
            <input type="password" class="input" id="efPin" inputmode="numeric" maxlength="4" autocomplete="new-password" placeholder="${e && e.pinHash ? '바꿀 때만 입력 (비우면 그대로)' : '비우면 PIN 없이 입장'}" style="max-width:240px">
            <div class="hint">직원 폰에서 본인 확인용 PIN입니다. 비워 두면 이름만 골라 입장합니다.</div>
          </div>
        </div>

        <div class="settings-block" style="margin-top:14px;margin-bottom:0;padding:2px 14px 4px">
          <div class="switch-row"><div class="sw-text">주휴수당 포함<small>시급제: 주 15시간 이상·소정근로일 개근 시 주휴수당 자동 계산 / 월급제: 월급에 포함 여부 표시</small></div>${sw('efWeekly', e ? e.weeklyAllowance !== false : true)}</div>
          <div class="switch-row"><div class="sw-text">4대보험 공제 대상<small>국민연금·건강보험·장기요양·고용보험 근로자 부담분 공제</small></div>${sw('efInsurance', e ? e.insurance !== false : true)}</div>
          <div class="switch-row"><div class="sw-text">소득세 간이 공제 대상<small>근로소득 간이 추정으로 소득세·지방소득세 공제</small></div>${sw('efTax', e ? e.tax !== false : true)}</div>
        </div>
        <div class="hint" style="margin-top:10px">부양가족 수는 소득세 간이 추정에만 쓰입니다.${sync.enabled ? ' 매장 실시간 연동이 켜져 있어 입력한 내용이 매장 서버에 저장되어 직원 폰과 실시간으로 공유됩니다.' : ' 입력한 내용은 이 기기에만 저장됩니다.'}</div>
      </div>
      <div class="modal-foot">
        <button type="button" class="btn" data-action="modal-close">취소</button>
        <button type="button" class="btn btn-primary" data-action="emp-save">${e ? '수정 저장' : '직원 등록'}</button>
      </div>`;
    openModal(html);
    updateEmpFormHint();
  }

  function updateEmpFormHint() {
    const hint = document.getElementById('efDailyHint');
    if (!hint) return;
    const s = toMin(document.getElementById('efStart').value, 540);
    let e = toMin(document.getElementById('efEnd').value, 1080);
    if (e <= s) e += 1440;
    const br = Math.max(0, Number(document.getElementById('efBreak').value) || 0);
    const d = Math.max(0, e - s - br);
    hint.innerHTML = `1일 소정근로 <b>${hmDur(d)}</b> (휴게 ${br}분 제외 · ${e > 1440 ? '자정 넘김' : (empDayCount() + '일/주')})`;
  }
  function empDayCount() {
    const el = document.getElementById('efDays');
    if (!el) return 0;
    return el.querySelectorAll('button.is-on').length;
  }

  function saveEmpForm() {
    const name = document.getElementById('efName').value.trim();
    if (!name) { toast('직원 이름을 입력해 주세요'); return; }
    const role = document.getElementById('efRole').value.trim();
    const payType = efPayType;
    const hourlyRate = Math.max(0, Math.round(Number(document.getElementById('efHourly').value) || 0));
    const monthlySalary = Math.max(0, Math.round(Number(document.getElementById('efMonthly').value) || 0));
    if (payType === 'hourly' && hourlyRate <= 0) { toast('시급을 입력해 주세요'); return; }
    if (payType === 'monthly' && monthlySalary <= 0) { toast('월급을 입력해 주세요'); return; }
    const workStart = document.getElementById('efStart').value;
    const workEnd = document.getElementById('efEnd').value;
    if (!workStart || !workEnd) { toast('소정 출근·퇴근 시간을 입력해 주세요'); return; }
    const breakMinutes = Math.max(0, Math.round(Number(document.getElementById('efBreak').value) || 0));
    const annualTotal = Math.max(0, Number(document.getElementById('efAnnual').value) || 0);
    const hireDate = document.getElementById('efHire').value || '';
    const dependents = Math.max(0, Math.round(Number(document.getElementById('efDependents').value) || 0));
    const pinEl = document.getElementById('efPin');
    const pinRaw = ((pinEl && pinEl.value) || '').trim();
    if (pinRaw && !/^\d{4}$/.test(pinRaw)) { toast('직원 PIN은 숫자 4자리로 입력해 주세요'); return; }
    const prevEmp = editEmpId ? empById(editEmpId) : null;
    const workDays = Array.from(document.querySelectorAll('#efDays button.is-on')).map(b => Number(b.dataset.day));
    if (!workDays.length) { toast('근무 요일을 하나 이상 선택해 주세요'); return; }
    const sw = id => { const el = document.getElementById(id); return el ? el.getAttribute('aria-checked') === 'true' : true; };
    const data = {
      name, role, payType,
      hourlyRate: payType === 'hourly' ? hourlyRate : hourlyRate,
      monthlySalary: payType === 'monthly' ? monthlySalary : monthlySalary,
      workStart, workEnd, breakMinutes, workDays: workDays.sort((a, b) => a - b),
      weeklyAllowance: sw('efWeekly'), annualTotal, hireDate, dependents,
      insurance: sw('efInsurance'), tax: sw('efTax'),
      pinHash: pinRaw ? hashStr(pinRaw) : (prevEmp ? (prevEmp.pinHash || '') : '')
    };

    if (editEmpId) {
      const emp = empById(editEmpId);
      if (!emp) { closeModal(); return; }
      Object.assign(emp, data);
      saveDB(); closeModal(); render();
      pushEmployee(emp);
      toast(`${emp.name}님 정보를 수정했습니다`);
    } else {
      const usedColors = db.employees.map(e => e.color);
      const color = COLORS.find(c => !usedColors.includes(c)) || COLORS[db.employees.length % COLORS.length];
      const emp = Object.assign({ id: uid('emp'), color, createdAt: Date.now() }, data);
      db.employees.push(emp);
      if (!state.selectedEmpId) state.selectedEmpId = emp.id;
      saveDB(); closeModal(); render();
      pushEmployee(emp);
      toast(`${emp.name}님을 등록했습니다`);
    }
  }

  /* ───────────────────────── 14. 하루 기록 수정 모달 ───────────────────────── */
  function outingRowHTML(o) {
    return `<div class="de-outing" style="display:flex;align-items:center;gap:6px">
      <input type="time" class="input de-o-out" value="${o && o.out ? o.out : ''}" aria-label="외출 시작">
      <span style="color:var(--muted);font-weight:700">~</span>
      <input type="time" class="input de-o-in" value="${o && o.in ? o.in : ''}" aria-label="외출 복귀">
      <button type="button" class="btn btn-xs btn-ghost" data-action="de-del-outing" aria-label="외출 삭제">${IC.x}</button>
    </div>`;
  }

  function openDayModal(empId, date) {
    const emp = empById(empId);
    if (!emp) return;
    dayDraft = { empId, date };
    const rec = getRec(empId, date);
    const outings = (rec && rec.outings) || [];
    const leave = leaveOn(empId, date);
    const sch = schedMins(emp);
    openModal(`<div class="modal-head">
        <h3 class="modal-title">${esc(emp.name)} · ${dateLabel(date)}<small>${esc(emp.role || '')}${leave ? ' · ' + esc(leaveTypeLabel(leave.type) + ' 승인') : ''}</small></h3>
        <button type="button" class="modal-close" data-action="modal-close" aria-label="닫기">${IC.x}</button>
      </div>
      <div class="modal-body">
        <div class="form-grid">
          <div class="field"><label>출근 시간</label><input type="time" class="input" id="deIn" value="${rec && rec.in ? rec.in : ''}"></div>
          <div class="field"><label>퇴근 시간</label><input type="time" class="input" id="deOut" value="${rec && rec.out ? rec.out : ''}"></div>
        </div>
        <div class="field" style="margin-top:12px">
          <div class="label">외출 기록 <span class="hint" style="font-weight:500">(외출 시간은 실근무에서 차감)</span></div>
          <div id="deOutings" style="display:flex;flex-direction:column;gap:7px">${outings.map(outingRowHTML).join('')}</div>
          <button type="button" class="btn btn-sm btn-soft" style="align-self:flex-start;margin-top:7px" data-action="de-add-outing">${IC.plus}외출 추가</button>
        </div>
        <div class="field" style="margin-top:12px"><label>메모</label><input type="text" class="input" id="deMemo" maxlength="60" placeholder="예) 거래처 미팅 외출" value="${rec && rec.memo ? esc(rec.memo) : ''}"></div>
        <div class="hint" style="margin-top:10px;line-height:1.6">${emp.workDays.includes(dowOf(date)) ? `소정근무 <b>${emp.workStart}–${emp.workEnd}</b> (1일 소정 ${hmDur(sch)}) · 휴게 ${emp.breakMinutes || 0}분` : '소정 근무일이 아닙니다(휴일 근무는 전부 연장으로 계산).'}<br>출근·퇴근을 모두 비우고 저장하면 그날 기록이 삭제됩니다.</div>
      </div>
      <div class="modal-foot">
        ${rec ? `<button type="button" class="btn btn-danger auto" data-action="day-delete">삭제</button>` : ''}
        <button type="button" class="btn" data-action="modal-close">취소</button>
        <button type="button" class="btn btn-primary" data-action="day-save">저장</button>
      </div>`);
  }

  function saveDayModal() {
    if (!dayDraft) return;
    const { empId, date } = dayDraft;
    const inV = document.getElementById('deIn').value;
    const outV = document.getElementById('deOut').value;
    const memo = document.getElementById('deMemo').value.trim();
    const outings = [];
    document.querySelectorAll('#deOutings .de-outing').forEach(row => {
      const o = row.querySelector('.de-o-out').value;
      const i = row.querySelector('.de-o-in').value;
      if (o) outings.push({ out: o, in: i || null });
    });
    if (!inV && outV) { toast('출근 시간을 먼저 입력해 주세요'); return; }
    const key = recKey(empId, date);
    if (!inV) {
      delete db.records[key];
      saveDB(); deleteRecordCloud(empId, date); closeModal(); render();
      toast('기록을 삭제했습니다');
      return;
    }
    db.records[key] = { in: inV, out: outV || null, outings, memo };
    saveDB(); pushRecord(empId, date); closeModal(); render();
    const emp = empById(empId);
    toast(`${emp ? emp.name : ''}님 ${dateLabel(date)} 기록을 저장했습니다`);
  }

  /* ───────────────────────── 15. 휴가 신청 모달 ───────────────────────── */
  function openLeaveModal() {
    const emps = db.employees;
    if (!emps.length) { toast('먼저 직원을 등록해 주세요'); return; }
    const sel = selectedEmp() || emps[0];
    const today = todayStr();
    openModal(`<div class="modal-head">
        <h3 class="modal-title">휴가 신청<small>연차·반차·병가·공가를 등록합니다</small></h3>
        <button type="button" class="modal-close" data-action="modal-close" aria-label="닫기">${IC.x}</button>
      </div>
      <div class="modal-body">
        <div class="form-grid">
          <div class="field span-2"><label>직원</label>
            <div class="select-wrap" style="width:100%"><select class="select" id="lvEmp" style="width:100%">${emps.map(e => `<option value="${e.id}"${e.id === sel.id ? ' selected' : ''}>${esc(e.name)}${e.role ? ' · ' + esc(e.role) : ''}</option>`).join('')}</select>${IC.chev}</div>
          </div>
          <div class="field span-2"><label>휴가 종류</label>
            <div class="select-wrap" style="width:100%"><select class="select" id="lvType" style="width:100%">${LEAVE_ORDER.map(k => `<option value="${k}">${LEAVE_TYPES[k].label}${LEAVE_TYPES[k].half ? ' (0.5일 차감)' : LEAVE_TYPES[k].deduct ? ' (1일 차감)' : LEAVE_TYPES[k].paid ? ' (유급)' : ' (무급)'}</option>`).join('')}</select>${IC.chev}</div>
          </div>
          <div class="field"><label>시작일</label><input type="date" class="input" id="lvStart" value="${today}"></div>
          <div class="field"><label>종료일</label><input type="date" class="input" id="lvEnd" value="${today}"></div>
          <div class="field span-2"><label>사유 / 메모</label><input type="text" class="input" id="lvMemo" maxlength="60" placeholder="예) 개인 사정, 병원 방문"></div>
        </div>
        <div class="settings-block" style="margin-top:14px;margin-bottom:0;padding:2px 14px 4px">
          <div class="switch-row"><div class="sw-text">바로 승인 처리<small>끄면 ‘승인 대기’로 등록되고 연차에서 아직 차감되지 않습니다</small></div>
            <button type="button" class="switch" role="switch" aria-checked="true" id="lvApprove" data-action="toggle-switch" aria-label="바로 승인"></button>
          </div>
        </div>
        <div class="hint" id="lvHint" style="margin-top:10px"></div>
      </div>
      <div class="modal-foot">
        <button type="button" class="btn" data-action="modal-close">취소</button>
        <button type="button" class="btn btn-primary" data-action="leave-save">휴가 등록</button>
      </div>`);
    syncLeaveForm();
  }

  function syncLeaveForm() {
    const typeEl = document.getElementById('lvType');
    const endEl = document.getElementById('lvEnd');
    const startEl = document.getElementById('lvStart');
    const hint = document.getElementById('lvHint');
    if (!typeEl || !endEl || !startEl) return;
    const t = LEAVE_TYPES[typeEl.value] || {};
    if (t.half) {
      endEl.value = startEl.value;
      endEl.disabled = true;
      endEl.style.background = '#f1f4f9';
    } else {
      endEl.disabled = false;
      endEl.style.background = '';
      if (endEl.value < startEl.value) endEl.value = startEl.value;
    }
    if (hint) {
      hint.innerHTML = t.half
        ? `반차는 <b>하루만</b> 선택할 수 있으며 <b>0.5일</b>이 연차에서 차감됩니다. (${t.label === '반차(오전)' ? '오전 근무 후 퇴근' : '오후에 출근'}하는 날에 선택하세요)`
        : t.deduct ? `연차 <b>1일</b>이 차감됩니다(선택한 기간 중 근무일 기준).`
        : t.paid ? `공가는 유급이며 연차에서 차감되지 않습니다.` : `병가·무급휴가는 무급이며 연차에서 차감되지 않습니다.`;
    }
  }

  function saveLeaveForm() {
    const empId = document.getElementById('lvEmp').value;
    const type = document.getElementById('lvType').value;
    const start = document.getElementById('lvStart').value;
    let end = document.getElementById('lvEnd').value || start;
    const memo = document.getElementById('lvMemo').value.trim();
    const approve = document.getElementById('lvApprove').getAttribute('aria-checked') === 'true';
    const emp = empById(empId);
    if (!emp) { toast('직원을 선택해 주세요'); return; }
    if (!start) { toast('날짜를 입력해 주세요'); return; }
    const t = LEAVE_TYPES[type] || {};
    if (t.half) end = start;
    if (end < start) { toast('종료일이 시작일보다 빠릅니다'); return; }
    for (const l of db.leaves) {
      if (l.empId !== empId) continue;
      if (l.status === 'rejected') continue;
      if (!(l.endDate < start || l.startDate > end)) {
        toast('해당 기간에 이미 휴가 신청이 있습니다');
        return;
      }
    }
    const lvNew = { id: uid('lv'), empId, type, startDate: start, endDate: end, memo, status: approve ? 'approved' : 'pending', createdAt: new Date().toISOString() };
    db.leaves.push(lvNew);
    saveDB(); pushLeave(lvNew); closeModal(); render();
    toast(`${emp.name}님 ${t.label} ${approve ? '등록(승인)' : '신청(대기)'} 완료`);
  }

  /* ───────────────────────── 16. 설정 모달 ───────────────────────── */
  function openSettings() {
    const s = db.settings;
    const r = s.rates;
    openModal(`<div class="modal-head">
        <h3 class="modal-title">설정<small>사업장 정보 · 보험 요율 · 데이터 백업</small></h3>
        <button type="button" class="modal-close" data-action="modal-close" aria-label="닫기">${IC.x}</button>
      </div>
      <div class="modal-body">
        <div class="settings-block">
          <h4>매장 실시간 연동</h4>
          ${sync.enabled ? `<div class="hint" style="margin-bottom:8px">${esc(sync.name || '내 매장')} · 매장 코드 <b>${esc(sync.code)}</b> · ${sync.status === 'live' ? '실시간 연결됨' : sync.status === 'error' ? '연결 끊김(자동 재연결 중)' : '연결 중…'}</div>
          <div class="data-btns">
            <button type="button" class="btn btn-sm btn-soft" data-action="store-panel">연동 관리 · 초대 링크</button>
            <button type="button" class="btn btn-sm" data-action="copy-code">매장 코드 복사</button>
          </div>` : `<div class="hint" style="margin-bottom:8px">매장 코드를 만들면 직원이 자기 폰에서 출근·외출·퇴근·휴가 신청을 찍고, 이 화면에 실시간으로 들어옵니다.</div>
          <div class="data-btns">
            <button type="button" class="btn btn-sm btn-primary" data-action="store-connect">매장 실시간 연동 켜기</button>
            <button type="button" class="btn btn-sm" data-action="emp-entry">직원으로 입장</button>
          </div>`}
        </div>

        <div class="settings-block">
          <h4>사업장 정보 <span class="hint" style="font-weight:500">(명세서·출퇴근부 머리말)</span></h4>
          <div class="form-grid">
            <div class="field span-2"><label>상호명</label><input type="text" class="input" id="stCompany" maxlength="30" placeholder="예) 한빛다이닝" value="${esc(s.companyName || '')}"></div>
            <div class="field"><label>대표자</label><input type="text" class="input" id="stOwner" maxlength="20" placeholder="예) 홍길동" value="${esc(s.ownerName || '')}"></div>
            <div class="field"><label>사업자등록번호</label><input type="text" class="input" id="stBizNo" maxlength="20" placeholder="000-00-00000" value="${esc(s.bizNo || '')}"></div>
          </div>
        </div>

        <div class="settings-block">
          <h4>4대보험 근로자 부담률 (%) <span class="hint" style="font-weight:500">2026년 기준</span></h4>
          <div class="rate-grid">
            <div class="field"><label>국민연금</label><div class="input-group"><input type="number" class="input" id="stPension" step="0.001" min="0" value="${r.pension}"><span class="suffix">%</span></div></div>
            <div class="field"><label>건강보험</label><div class="input-group"><input type="number" class="input" id="stHealth" step="0.001" min="0" value="${r.health}"><span class="suffix">%</span></div></div>
            <div class="field"><label>장기요양 <span class="hint" style="font-weight:500">(건강보험료의 %)</span></label><div class="input-group"><input type="number" class="input" id="stCare" step="0.01" min="0" value="${r.care}"><span class="suffix">%</span></div></div>
            <div class="field"><label>고용보험</label><div class="input-group"><input type="number" class="input" id="stEmployment" step="0.01" min="0" value="${r.employment}"><span class="suffix">%</span></div></div>
          </div>
          <button type="button" class="btn btn-xs btn-soft" style="margin-top:10px" data-action="rates-default">2026년 기본값으로</button>
          <div class="hint" style="margin-top:8px">국민연금 기준소득월액 상한 6,590,000원·하한 410,000원, 각 보험료는 10원 미만 절사로 계산합니다.</div>
        </div>

        <div class="settings-block">
          <h4>데이터 백업 · 복원</h4>
          <div class="hint">${sync.enabled ? '매장 실시간 연동 중에는 데이터가 매장 서버(Firebase)에 저장되고 직원 폰과 실시간으로 동기화됩니다. JSON 백업도 함께 받아 둘 수 있습니다.' : '모든 데이터는 이 기기의 브라우저 저장소(localStorage)에만 저장됩니다. JSON 파일로 백업해 두면 다른 기기에서 복원할 수 있습니다.'}</div>
          <div class="data-btns">
            <button type="button" class="btn btn-sm" data-action="backup-export">${IC.excel}JSON 백업 저장</button>
            <button type="button" class="btn btn-sm" data-action="backup-restore">JSON 백업 복원</button>
            <button type="button" class="btn btn-sm btn-soft" data-action="demo-load">샘플 데이터 불러오기</button>
            <button type="button" class="btn btn-sm btn-danger" data-action="reset-all">전체 초기화</button>
          </div>
        </div>

        <div class="note">${sync.enabled ? `출퇴근부 v1.1 · 매장 실시간 연동 중(매장 코드 ${esc(sync.code)}). 직원·출퇴근·휴가 기록이 매장 서버(Firebase)에 저장되어 직원 폰과 실시간으로 동기화됩니다.` : '출퇴근부 v1.1 · 매장·사무실 인사관리. 서버 없이 이 기기에서만 동작하며, 어떤 기록도 외부로 전송되지 않습니다.'}</div>
      </div>
      <div class="modal-foot">
        <button type="button" class="btn" data-action="modal-close">닫기</button>
        <button type="button" class="btn btn-primary" data-action="settings-save">설정 저장</button>
      </div>`, 'modal-wide');
  }

  function saveSettings() {
    const g = id => document.getElementById(id).value.trim();
    db.settings.companyName = g('stCompany');
    db.settings.ownerName = g('stOwner');
    db.settings.bizNo = g('stBizNo');
    const num = (id, def) => { const v = parseFloat(document.getElementById(id).value); return isFinite(v) && v >= 0 ? v : def; };
    db.settings.rates = {
      pension: num('stPension', DEFAULT_RATES.pension),
      health: num('stHealth', DEFAULT_RATES.health),
      care: num('stCare', DEFAULT_RATES.care),
      employment: num('stEmployment', DEFAULT_RATES.employment)
    };
    saveDB(); pushSettings(); closeModal(); render();
    toast('설정을 저장했습니다');
  }

  /* ───────────────────────── 17. 급여명세서 · 인쇄 · 엑셀 ───────────────────────── */
  function payslipDocHTML(p) {
    const emp = p.emp, s = db.settings;
    const ym = p.ym;
    const y = Number(ym.slice(0, 4)), m = Number(ym.slice(5, 7));
    const lines = payLines(p);
    const rowsOf = arr => arr.map(l => `<tr><td>${esc(l.label)}</td><td class="r">${money(l.val)}</td></tr>`).join('');
    const salaryRows = rowsOf(lines.salary);
    const deductRows = lines.deduct.length ? rowsOf(lines.deduct) : '<tr><td>공제 항목 없음</td><td class="r">—</td></tr>';
    const compMeta = [s.ownerName ? '대표 ' + s.ownerName : '', s.bizNo ? '사업자번호 ' + s.bizNo : ''].filter(Boolean).join(' · ');
    const payForm = p.hourly ? `시급제 (시급 ${won(emp.hourlyRate)})` : `월급제 (월급 ${won(emp.monthlySalary)})`;
    return `<div class="doc">
      <div class="doc-head">
        <div class="doc-company"><b>${esc(s.companyName || '우리 매장')}</b>${esc(compMeta)}</div>
        <div class="doc-title">급여명세서<small>${y}년 ${m}월분</small></div>
      </div>
      <div class="doc-info">
        <div><span>성명</span><b>${esc(emp.name)}</b></div>
        <div><span>직급/파트</span><b>${esc(emp.role || '—')}</b></div>
        <div><span>입사일</span><b>${emp.hireDate ? emp.hireDate.replace(/-/g, '.') : '—'}</b></div>
        <div><span>근무형태</span><b>${payForm}</b></div>
        <div><span>근무기간</span><b>${y}.${pad2(m)}.01 ~ ${y}.${pad2(m)}.${pad2(daysInMonth(ym))}</b></div>
        <div><span>지급일</span><b>${y}.${pad2(m)}.${pad2(daysInMonth(ym))}</b></div>
      </div>
      <div class="doc-cols">
        <table class="doc-table">
          <thead><tr><th>지급 내역</th><th class="r">금액</th></tr></thead>
          <tbody>${salaryRows}<tr class="sum"><td>지급 합계</td><td class="r">${won(p.payTotal)}</td></tr></tbody>
        </table>
        <table class="doc-table">
          <thead><tr><th>공제 내역</th><th class="r">금액</th></tr></thead>
          <tbody>${deductRows}<tr class="sum"><td>공제 합계</td><td class="r">${won(p.totalDeduct)}</td></tr></tbody>
        </table>
      </div>
      <div class="doc-net"><span>실수령액</span><b>${won(p.net)}</b></div>
      <div class="doc-summary">
        <span>출근 <b>${p.workedDays}일</b></span>
        <span>실근무 <b>${hmDur(p.workMin)}</b></span>
        <span>연장 <b>${p.otMin ? hmDur(p.otMin) : '없음'}</b></span>
        <span>야간 <b>${p.nightMin ? hmDur(p.nightMin) : '없음'}</b></span>
        <span>지각 <b>${p.lateCount}회</b></span>
        <span>조퇴 <b>${p.earlyCount}회</b></span>
        <span>결근 <b>${p.absentDays + p.unpaidDays}일</b></span>
        <span>연차 <b>${p.leaveUsedMonth}일 사용</b> · 잔여 <b>${p.unusedLeaveDays}일</b></span>
      </div>
      <div class="doc-foot"><span>본 명세서는 출퇴근부에 기록된 근무시간을 기준으로 계산된 참고용 명세서입니다.</span><span>${esc(s.companyName || '')}</span></div>
    </div>`;
  }

  function openPayslipModal(empId) {
    const emp = empById(empId);
    if (!emp) return;
    const p = calcPayroll(emp, state.payrollMonth);
    const doc = payslipDocHTML(p);
    pendingPrintHTML = doc;
    openModal(`<div class="modal-head">
        <h3 class="modal-title">급여명세서 미리보기<small>${esc(emp.name)} · ${monthLabel(state.payrollMonth)}</small></h3>
        <button type="button" class="modal-close" data-action="modal-close" aria-label="닫기">${IC.x}</button>
      </div>
      <div class="modal-body"><div class="print-preview">${doc}</div></div>
      <div class="modal-foot">
        <button type="button" class="btn" data-action="modal-close">닫기</button>
        <button type="button" class="btn btn-primary" data-action="print-current">${IC.print}인쇄하기</button>
      </div>`, 'modal-print');
  }

  function printDoc(html) {
    const pa = document.getElementById('printArea');
    pa.innerHTML = html;
    setTimeout(() => { try { window.print(); } catch (e) { } }, 60);
  }
  function printPayslip(empId) {
    const emp = empById(empId);
    if (!emp) return;
    const p = calcPayroll(emp, state.payrollMonth);
    printDoc(payslipDocHTML(p));
  }
  function printAllPayslips() {
    const ym = state.payrollMonth;
    const docs = db.employees.map(e => calcPayroll(e, ym)).filter(p => !p.emp.hireDate || p.emp.hireDate <= ym + '-' + pad2(daysInMonth(ym))).map(payslipDocHTML).join('');
    if (!docs) { toast('인쇄할 명세서가 없습니다'); return; }
    printDoc(docs);
  }

  function buildAttendanceDocHTML(ym) {
    const emps = db.employees;
    const today = todayStr();
    const nowMin = nowMinutes();
    const dim = daysInMonth(ym);
    const y = ym.slice(0, 4), m = Number(ym.slice(5, 7));
    const s = db.settings;
    const compMeta = [s.ownerName ? '대표 ' + s.ownerName : '', s.bizNo ? '사업자번호 ' + s.bizNo : ''].filter(Boolean).join(' · ');
    const head = `<div class="doc-head"><div class="doc-company"><b>${esc(s.companyName || '우리 매장')}</b>${esc(compMeta)}</div><div class="doc-title">출 퇴 근 부<small>${y}년 ${m}월</small></div></div>`;
    let rows = '';
    for (let d = 1; d <= dim; d++) {
      const date = ym + '-' + pad2(d);
      const dow = dowOf(date);
      const tds = emps.map(emp => {
        const info = dayInfo(emp, date, today, nowMin);
        if (info.hasOut) {
          const late = info.lateMin > 0 ? ` <span style="color:#a85a06">지${info.lateMin}</span>` : '';
          return `<td>${info.rec.in}–${info.rec.out}<br><b>${hColon(info.workMin)}</b>${late}</td>`;
        }
        if (info.rec && info.rec.in) return `<td>${info.rec.in}–<br>${esc(info.statusText)}</td>`;
        if (info.leave) return `<td style="background:#f1eeff;color:#4338ca">${esc(leaveTypeLabel(info.leave.type))}</td>`;
        if (info.status === 'absent') return `<td style="color:#c93434;font-weight:700">결근</td>`;
        if (info.scheduled && date > today && info.status === 'upcoming') return `<td style="color:#94a3b8">예정</td>`;
        return '<td></td>';
      }).join('');
      const color = dow === 0 ? '#c93434' : dow === 6 ? '#1d4ed8' : '#334155';
      rows += `<tr><td>${pad2(m)}/${pad2(d)}</td><td style="color:${color}">${WD[dow]}</td>${tds}</tr>`;
    }
    const table = `<table class="doc-sheet-table" style="margin-top:10px">
      <thead><tr><th style="width:46px">날짜</th><th style="width:30px">요일</th>${emps.map(e => `<th>${esc(e.name)}${e.role ? `<br><span style="font-weight:500;color:#64748b">${esc(e.role)}</span>` : ''}</th>`).join('')}</tr></thead>
      <tbody>${rows}</tbody>
    </table>`;

    const pays = emps.map(e => calcPayroll(e, ym));
    const sumTbl = `<h3 class="doc-sheet-title" style="margin-top:14px">${y}년 ${m}월 월간 요약</h3>
    <table class="doc-sheet-table">
      <thead><tr><th class="l">직원</th><th>출근일수</th><th>실근무</th><th>연장</th><th>야간</th><th>지각</th><th>조퇴</th><th>결근·무급</th><th>연차 사용</th><th>잔여 연차</th></tr></thead>
      <tbody>${pays.map(p => `<tr><td class="l"><b>${esc(p.emp.name)}</b></td><td>${p.workedDays}일</td><td>${hColon(p.workMin)}</td><td>${p.otMin ? hColon(p.otMin) : '—'}</td><td>${p.nightMin ? hColon(p.nightMin) : '—'}</td><td>${p.lateCount}회</td><td>${p.earlyCount}회</td><td>${p.absentDays + p.unpaidDays}일</td><td>${p.leaveUsedMonth}일</td><td>${p.unusedLeaveDays}일</td></tr>`).join('')}</tbody>
    </table>`;
    return `<div class="doc">${head}${table}${sumTbl}<div class="doc-foot"><span>실근무 칸은 ‘시간:분’ 기준이며, 휴게시간은 총 근무 4시간 이상일 때 차감됩니다.</span><span>${esc(s.companyName || '')}</span></div></div>`;
  }

  function printAttendance() {
    printDoc(buildAttendanceDocHTML(state.recordsMonth));
  }

  function downloadBlob(blob, filename) {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 4000);
  }
  const XLSX_MIME = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';

  function exportAttendanceXlsx() {
    const ym = state.recordsMonth;
    const today = todayStr();
    const nowMin = nowMinutes();
    const dim = daysInMonth(ym);
    const H = v => ({ v, s: 1 });
    const T = v => ({ v: v == null ? '' : v, s: 2 });
    const C = v => ({ v: v == null ? '' : v, s: 5 });
    const N1 = v => ({ v: Math.round(v * 100) / 100, s: 4 });
    const HDR = ['날짜', '요일', '직원', '직급/파트', '출근', '퇴근', '휴게(분)', '외출(분)', '실근무(시간)', '연장(시간)', '야간(시간)', '상태', '비고'];
    const rows = [HDR.map(H)];
    for (let d = 1; d <= dim; d++) {
      const date = ym + '-' + pad2(d);
      if (date > today) {
        // 미래 날짜는 승인된 휴가만 표시
        for (const emp of db.employees) {
          const lv = leaveOn(emp.id, date);
          if (lv) rows.push([T(date), C(WD[dowOf(date)]), T(emp.name), T(emp.role || ''), C(''), C(''), C(''), C(''), N1(0), N1(0), N1(0), C(leaveTypeLabel(lv.type)), T(lv.memo || '')]);
        }
        continue;
      }
      for (const emp of db.employees) {
        const info = dayInfo(emp, date, today, nowMin);
        const rec = info.rec;
        const hasAny = rec || info.leave || info.status === 'absent';
        if (!hasAny) continue;
        let work = 0;
        if (info.hasOut) work = info.workMin / 60;
        else if (rec && rec.in && date === today) work = info.liveMin / 60;
        let st = info.statusText;
        if (info.status === 'late_early') st = `지각 ${info.lateMin}분·조퇴 ${info.earlyMin}분`;
        rows.push([
          T(date), C(WD[dowOf(date)]), T(emp.name), T(emp.role || ''),
          C(rec && rec.in ? rec.in : ''), C(rec && rec.out ? rec.out : ''),
          C(info.hasOut ? info.breakMin : ''), C(info.hasOut ? info.outingsMin : ''),
          N1(work), N1(info.hasOut ? info.otMin / 60 : 0), N1(info.hasOut ? info.nightMin / 60 : 0),
          C(st), T((rec && rec.memo) || (info.leave && info.leave.memo) || '')
        ]);
      }
    }
    const sumHdr = ['직원', '직급/파트', '고용형태', '소정근로일수', '출근일수', '실근무(시간)', '연장(시간)', '야간(시간)', '지각(회)', '조퇴(회)', '결근·무급(일)', '연차사용(일)', '잔여연차(일)'];
    const sumRows = [sumHdr.map(H)];
    for (const emp of db.employees) {
      const p = calcPayroll(emp, ym);
      sumRows.push([T(emp.name), T(emp.role || ''), C(p.hourly ? '시급제' : '월급제'), C(p.scheduledDaysCount), C(p.workedDays), N1(p.workMin / 60), N1(p.otMin / 60), N1(p.nightMin / 60), C(p.lateCount), C(p.earlyCount), C(p.absentDays + p.unpaidDays), { v: p.leaveUsedMonth, s: 4 }, { v: p.unusedLeaveDays, s: 4 }]);
    }
    const wb = XlsxLite.build([
      { name: '출퇴근부', cols: [11, 6, 10, 12, 8, 8, 9, 9, 12, 11, 11, 14, 24], rows },
      { name: '월간요약', cols: [10, 12, 9, 11, 9, 12, 11, 11, 9, 9, 12, 11, 11], rows: sumRows }
    ]);
    downloadBlob(new Blob([wb], { type: XLSX_MIME }), `출퇴근부_${ym}.xlsx`);
    toast('출퇴근부 엑셀 파일을 저장했습니다');
  }

  function exportPayrollXlsx() {
    const ym = state.payrollMonth;
    const lastDay = ym + '-' + pad2(daysInMonth(ym));
    const pays = db.employees.filter(e => !e.hireDate || e.hireDate <= lastDay).map(e => calcPayroll(e, ym));
    const H = v => ({ v, s: 1 });
    const T = v => ({ v: v == null ? '' : v, s: 2 });
    const C = v => ({ v: v == null ? '' : v, s: 5 });
    const M = v => ({ v: Math.round(v || 0), s: 3 });
    const hdr = ['직원', '직급/파트', '고용형태', '기본급', '연장수당', '야간수당', '주휴수당', '유급휴가수당', '연차수당', '결근·무급공제', '지급합계', '국민연금', '건강보험', '장기요양', '고용보험', '소득세', '지방소득세', '공제합계', '실수령액'];
    const rows = [hdr.map(H)];
    let tot = { pay: 0, ded: 0, net: 0 };
    for (const p of pays) {
      tot.pay += p.payTotal; tot.ded += p.totalDeduct; tot.net += p.net;
      rows.push([
        T(p.emp.name), T(p.emp.role || ''), C(p.hourly ? '시급제' : '월급제'),
        M(p.basePay), M(p.overtimePay), M(p.nightPay), M(p.weeklyPay), M(p.leavePay), M(p.annualLeaveIncluded),
        M(-p.absenceDeduct), M(p.payTotal),
        M(p.ins ? p.ins.pension : 0), M(p.ins ? p.ins.health : 0), M(p.ins ? p.ins.care : 0), M(p.ins ? p.ins.employment : 0),
        M(p.incomeTax), M(p.localTax), M(p.totalDeduct), M(p.net)
      ]);
    }
    rows.push([T('합계'), T(''), T(''), { v: '', s: 2 }, { v: '', s: 2 }, { v: '', s: 2 }, { v: '', s: 2 }, { v: '', s: 2 }, { v: '', s: 2 }, { v: '', s: 2 }, M(tot.pay), { v: '', s: 2 }, { v: '', s: 2 }, { v: '', s: 2 }, { v: '', s: 2 }, { v: '', s: 2 }, { v: '', s: 2 }, M(tot.ded), M(tot.net)]);

    const sHdr = ['직원', '실근무(시간)', '연장(시간)', '야간(시간)', '출근일수', '지각(회)', '조퇴(회)', '결근·무급(일)', '연차사용(일)', '잔여연차(일)'];
    const sRows = [sHdr.map(H)];
    for (const p of pays) {
      sRows.push([T(p.emp.name), { v: Math.round(p.workMin / 60 * 100) / 100, s: 4 }, { v: Math.round(p.otMin / 60 * 100) / 100, s: 4 }, { v: Math.round(p.nightMin / 60 * 100) / 100, s: 4 }, C(p.workedDays), C(p.lateCount), C(p.earlyCount), C(p.absentDays + p.unpaidDays), { v: p.leaveUsedMonth, s: 4 }, { v: p.unusedLeaveDays, s: 4 }]);
    }
    const wb = XlsxLite.build([
      { name: '급여대장', cols: [10, 11, 9, 12, 11, 11, 11, 12, 12, 12, 12, 11, 11, 10, 10, 11, 11, 12, 13], rows },
      { name: '근무요약', cols: [10, 12, 11, 11, 9, 9, 9, 12, 11, 11], rows: sRows }
    ]);
    downloadBlob(new Blob([wb], { type: XLSX_MIME }), `급여대장_${ym}.xlsx`);
    toast('급여대장 엑셀 파일을 저장했습니다');
  }

  /* ───────────────────────── 18. 출퇴근 동작 ───────────────────────── */
  function clockIn(empId) {
    const emp = empById(empId); if (!emp) return;
    const today = todayStr();
    const rec = getRec(empId, today);
    if (rec && rec.in) { toast('이미 출근 기록이 있습니다'); return; }
    const t = hmNow(new Date());
    db.records[recKey(empId, today)] = { in: t, out: null, outings: [], memo: '' };
    saveDB(); pushRecord(empId, today); render();
    toast(`${emp.name}님 출근 ${t} 기록`);
  }
  function clockOut(empId) {
    const emp = empById(empId); if (!emp) return;
    const today = todayStr();
    const rec = getRec(empId, today);
    if (!rec || !rec.in) { toast('출근 기록이 없습니다'); return; }
    const t = hmNow(new Date());
    (rec.outings || []).forEach(o => { if (o && o.out && !o.in) o.in = t; });
    rec.out = t;
    saveDB(); pushRecord(empId, today); render();
    toast(`${emp.name}님 퇴근 ${t} 기록`);
  }
  function clockAway(empId) {
    const emp = empById(empId); if (!emp) return;
    const today = todayStr();
    const rec = getRec(empId, today);
    if (!rec || !rec.in) { toast('먼저 출근을 기록해 주세요'); return; }
    rec.outings = Array.isArray(rec.outings) ? rec.outings : [];
    if (rec.outings.some(o => o && o.out && !o.in)) { toast('이미 외출 중입니다'); return; }
    const t = hmNow(new Date());
    rec.outings.push({ out: t, in: null });
    saveDB(); pushRecord(empId, today); render();
    toast(`${emp.name}님 외출 ${t} 기록`);
  }
  function clockBack(empId) {
    const emp = empById(empId); if (!emp) return;
    const today = todayStr();
    const rec = getRec(empId, today);
    if (!rec || !rec.in) return;
    const open = (rec.outings || []).find(o => o && o.out && !o.in);
    if (!open) { toast('복귀할 외출 기록이 없습니다'); return; }
    const t = hmNow(new Date());
    open.in = t;
    saveDB(); pushRecord(empId, today); render();
    toast(`${emp.name}님 복귀 ${t} 기록`);
  }

  /* ───────────────────────── 19. 샘플 데이터 ───────────────────────── */
  function kthWorkday(emp, fromDate, k, dir) {
    let d = fromDate, n = 0;
    for (let i = 0; i < 370; i++) {
      d = addDaysStr(d, dir);
      if ((emp.workDays || []).includes(dowOf(d))) { n++; if (n === k) return d; }
    }
    return null;
  }

  function loadDemoData() {
    const now = new Date();
    const today = ymd(now);
    const nowMin = now.getHours() * 60 + now.getMinutes();
    const base = freshDB();
    base.settings = db.settings;
    if (!base.settings.companyName) base.settings.companyName = '한빛다이닝';
    base.settings.ui.tab = 'home';
    base.settings.ui.selectedEmpId = null;
    base.employees = [
      { id: 'e_kimsy', name: '김서연', role: '점장', payType: 'monthly', hourlyRate: 0, monthlySalary: 2900000, workStart: '09:00', workEnd: '18:00', breakMinutes: 60, workDays: [1, 2, 3, 4, 5], weeklyAllowance: true, annualTotal: 15, hireDate: '2023-03-02', dependents: 1, insurance: true, tax: true, color: COLORS[0] },
      { id: 'e_parkjh', name: '박준호', role: '홀', payType: 'hourly', hourlyRate: 10500, monthlySalary: 0, workStart: '11:00', workEnd: '20:00', breakMinutes: 60, workDays: [2, 3, 4, 5, 6], weeklyAllowance: true, annualTotal: 15, hireDate: '2025-05-12', dependents: 0, insurance: true, tax: true, color: COLORS[1] },
      { id: 'e_leeh', name: '이하늘', role: '주방', payType: 'hourly', hourlyRate: 10320, monthlySalary: 0, workStart: '06:00', workEnd: '14:00', breakMinutes: 30, workDays: [1, 2, 3, 4, 5], weeklyAllowance: true, annualTotal: 15, hireDate: '2025-09-01', dependents: 0, insurance: true, tax: true, color: COLORS[2] }
    ];
    const [kim, park, lee] = base.employees;

    // 상대 날짜 (휴가·결근)
    const dKimLeave = kthWorkday(kim, today, 3, -1);
    const dParkHalf = kthWorkday(park, today, 5, -1);
    const dLeeSick = kthWorkday(lee, today, 7, -1);
    const dParkAbsent = kthWorkday(park, today, 8, -1);
    const dKimF1 = kthWorkday(kim, today, 4, +1), dKimF2 = kthWorkday(kim, today, 5, +1);
    const dParkPending = kthWorkday(park, today, 2, +1);
    const dKimOuting = kthWorkday(kim, today, 6, -1);
    const dParkOuting = kthWorkday(park, today, 9, -1);
    const created = now.toISOString();

    base.leaves = [
      { id: 'lv_demo1', empId: kim.id, type: 'annual', startDate: dKimLeave, endDate: dKimLeave, memo: '연차 사용', status: 'approved', createdAt: created },
      { id: 'lv_demo2', empId: kim.id, type: 'annual', startDate: dKimF1, endDate: dKimF2, memo: '연말 휴가', status: 'pending', createdAt: created },
      { id: 'lv_demo3', empId: park.id, type: 'half_pm', startDate: dParkHalf, endDate: dParkHalf, memo: '병원 방문(오후)', status: 'approved', createdAt: created },
      { id: 'lv_demo4', empId: park.id, type: 'annual', startDate: dParkPending, endDate: dParkPending, memo: '', status: 'pending', createdAt: created },
      { id: 'lv_demo5', empId: lee.id, type: 'sick', startDate: dLeeSick, endDate: dLeeSick, memo: '감기 몸살', status: 'approved', createdAt: created }
    ];

    const leaveDates = {};
    for (const l of base.leaves) {
      if (l.status !== 'approved') continue;
      for (const d of datesBetween(l.startDate, l.endDate)) leaveDates[l.empId + '|' + d] = l;
    }

    const startSeed = addDaysStr(ymOf(today) + '-01', -14);
    const endSeed = addDaysStr(today, -1);
    for (const emp of base.employees) {
      const sStart = toMin(emp.workStart, 540);
      const sEnd = toMin(emp.workEnd, 1080);
      const schedMin = Math.max(0, sEnd - sStart - (emp.breakMinutes || 0));
      for (const date of datesBetween(startSeed, endSeed)) {
        if (emp.hireDate && date < emp.hireDate) continue;
        if (!emp.workDays.includes(dowOf(date))) continue;
        if (emp.id === park.id && date === dParkAbsent) continue;      // 결근
        const lv = leaveDates[emp.id + '|' + date];
        if (lv) {
          const t = LEAVE_TYPES[lv.type];
          if (t && t.half) {
            // 반차(오후): 오전만 근무 (소정의 절반 + 휴게)
            const inM = sStart + 2;
            const outM = sStart + Math.round(schedMin / 2) + (emp.breakMinutes || 0);
            base.records[recKey(emp.id, date)] = { in: fromMin(inM), out: fromMin(outM), outings: [], memo: '' };
          }
          continue; // 그 외 휴가일은 기록 없음
        }
        const h1 = hashStr(emp.id + '|' + date + '|in');
        const h2 = hashStr(emp.id + '|' + date + '|out');
        const h3 = hashStr(emp.id + '|' + date + '|late');
        let inM = sStart - (h1 % 6);                    // 대개 0~5분 일찍
        if (h3 % 100 < 14) inM = sStart + 3 + (h3 % 9); // 14% 지각 (3~11분)
        let outM = sEnd + (h2 % 4) - 2;                 // ±2분
        if (h2 % 100 < 36) outM = sEnd + 5 + (h2 % 38); // 36% 연장 (5~42분)
        else if (h2 % 100 === 99) outM = sEnd - 12;     // 가끔 조퇴
        const rec = { in: fromMin(inM), out: fromMin(outM), outings: [], memo: '' };
        if (emp.id === kim.id && date === dKimOuting) { rec.outings = [{ out: '14:05', in: '15:20' }]; rec.memo = '거래처 미팅 외출'; }
        if (emp.id === park.id && date === dParkOuting) { rec.outings = [{ out: '15:10', in: '15:40' }]; rec.memo = '은행 업무'; }
        base.records[recKey(emp.id, date)] = rec;
      }
    }

    // 오늘: 현재 시각 기준으로 출근 전 / 근무중 / 퇴근 완료를 자연스럽게 만든다
    for (const emp of base.employees) {
      if (!emp.workDays.includes(dowOf(today))) continue;
      if (emp.hireDate && today < emp.hireDate) continue;
      const sStart = toMin(emp.workStart, 540);
      const sEnd = toMin(emp.workEnd, 1080);
      if (nowMin >= sStart) {
        const h = hashStr(emp.id + '|' + today + '|tin');
        const inM = Math.max(0, Math.min(nowMin, sStart - (h % 4)));
        if (nowMin >= sEnd) {
          base.records[recKey(emp.id, today)] = { in: fromMin(inM), out: fromMin(sEnd + (h % 9)), outings: [], memo: '' };
        } else {
          base.records[recKey(emp.id, today)] = { in: fromMin(inM), out: null, outings: [], memo: '' };
        }
      }
    }

    db = base;
  }

  /* ───────────────────────── 20. 모달 유틸 ───────────────────────── */
  function openModal(innerHTML, cls) {
    document.getElementById('modalRoot').innerHTML = `<div class="modal-backdrop" data-backdrop><div class="modal ${cls || ''}" role="dialog" aria-modal="true">${innerHTML}</div></div>`;
    document.body.style.overflow = 'hidden';
  }
  function closeModal() {
    document.getElementById('modalRoot').innerHTML = '';
    document.body.style.overflow = '';
    confirmCb = null;
    dayDraft = null;
    editEmpId = null;
  }
  function confirmDialog(opts) {
    confirmCb = opts.onOk || null;
    openModal(`<div class="modal-head"><h3 class="modal-title">${esc(opts.title || '확인')}</h3><button type="button" class="modal-close" data-action="modal-close" aria-label="닫기">${IC.x}</button></div>
      <div class="modal-body"><p style="margin:0;font-size:13.5px;color:var(--ink-2);line-height:1.7">${opts.message || ''}</p></div>
      <div class="modal-foot"><button type="button" class="btn" data-action="modal-close">취소</button><button type="button" class="btn ${opts.danger ? 'btn-danger' : 'btn-primary'}" data-action="confirm-ok">${esc(opts.okText || '확인')}</button></div>`);
  }

  let toastTimer = null;
  function toast(msg) {
    const t = document.getElementById('toast');
    if (!t) return;
    t.textContent = msg;
    t.classList.add('is-show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => t.classList.remove('is-show'), 2200);
  }

  /* ───────────────────────── 21. 렌더 ───────────────────────── */
  function render() {
    if (isEmployeeMode()) { renderEmployee(); return; }
    document.body.classList.remove('mode-employee');
    const swBtn = document.getElementById('btnAdminSwitch');
    if (swBtn) swBtn.style.display = 'none';
    const sel = selectedEmp();
    if (sel) state.selectedEmpId = sel.id;
    document.querySelectorAll('#navItems .nav-btn').forEach(b => b.classList.toggle('is-active', b.dataset.tab === state.tab));
    const pt = document.getElementById('pageTitle');
    if (pt) pt.textContent = NAV_TITLES[state.tab] || '출퇴근부';
    const chip = document.getElementById('todayChip');
    if (chip) chip.textContent = dateLabel(todayStr());
    const bn = document.getElementById('topBrandName');
    if (bn) bn.textContent = '출퇴근부';
    const sub = document.getElementById('topCompanySub');
    if (sub) sub.textContent = sync.enabled ? (sync.name || db.settings.companyName || '매장·사무실 인사관리') : (db.settings.companyName || '매장·사무실 인사관리');
    const foot = document.getElementById('sideFoot');
    if (foot) foot.textContent = sync.enabled ? `매장 실시간 연동 중 · ${sync.code}` : '모든 기록은 이 기기에만 저장됩니다';
    const view = document.getElementById('view');
    let html = '';
    if (state.tab === 'home') html = viewHome();
    else if (state.tab === 'records') html = viewRecords();
    else if (state.tab === 'payroll') html = viewPayroll();
    else if (state.tab === 'leave') html = viewLeave();
    else if (state.tab === 'employees') html = viewEmployees();
    view.innerHTML = html;
  }

  function switchTab(tab) {
    if (!NAV_TITLES[tab]) return;
    state.tab = tab;
    db.settings.ui.tab = tab;
    if (state.selectedEmpId) db.settings.ui.selectedEmpId = state.selectedEmpId;
    saveDB();
    render();
    window.scrollTo({ top: 0, behavior: 'auto' });
  }

  function shiftRecordsMonth(delta) {
    const p = state.recordsMonth.split('-').map(Number);
    const d = new Date(p[0], p[1] - 1 + delta, 1);
    state.recordsMonth = d.getFullYear() + '-' + pad2(d.getMonth() + 1);
    if (state.recordsView === 'daily') {
      const curYm = ymOf(todayStr());
      state.recordsDate = state.recordsMonth === curYm ? todayStr() : state.recordsMonth + '-01';
    }
    render();
  }
  function shiftPayrollMonth(delta) {
    const p = state.payrollMonth.split('-').map(Number);
    const d = new Date(p[0], p[1] - 1 + delta, 1);
    state.payrollMonth = d.getFullYear() + '-' + pad2(d.getMonth() + 1);
    render();
  }

  /* ───────────────────────── 22. 이벤트 ───────────────────────── */
  function onClick(e) {
    const el = e.target.closest('[data-action]');
    if (!el) {
      if (e.target && e.target.getAttribute && e.target.getAttribute('data-backdrop') !== null) { closeModal(); }
      return;
    }
    const action = el.dataset.action;
    const id = el.dataset.id;
    const date = el.dataset.date;
    switch (action) {
      case 'modal-close': closeModal(); break;
      case 'confirm-ok': { const cb = confirmCb; confirmCb = null; closeModal(); if (cb) cb(); break; }

      /* 홈 */
      case 'select-emp':
        state.selectedEmpId = id;
        db.settings.ui.selectedEmpId = id;
        saveDB(); render();
        break;
      case 'clock-in': clockIn(id); break;
      case 'clock-out': clockOut(id); break;
      case 'clock-away': clockAway(id); break;
      case 'clock-back': clockBack(id); break;
      case 'edit-day': openDayModal(id, date); break;

      /* 기록 */
      case 'records-view': state.recordsView = el.dataset.val; render(); break;
      case 'rec-month-prev': shiftRecordsMonth(-1); break;
      case 'rec-month-next': shiftRecordsMonth(1); break;
      case 'rec-day-prev': state.recordsDate = addDaysStr(state.recordsDate, -1); state.recordsMonth = ymOf(state.recordsDate); render(); break;
      case 'rec-day-next': state.recordsDate = addDaysStr(state.recordsDate, 1); state.recordsMonth = ymOf(state.recordsDate); render(); break;
      case 'rec-today': state.recordsDate = todayStr(); state.recordsMonth = ymOf(state.recordsDate); render(); break;
      case 'cal-open': state.recordsDate = date; state.recordsMonth = ymOf(date); state.recordsView = 'daily'; render(); break;
      case 'export-attendance-xlsx': exportAttendanceXlsx(); break;
      case 'print-attendance': printAttendance(); break;

      /* 급여 */
      case 'pay-month-prev': shiftPayrollMonth(-1); break;
      case 'pay-month-next': shiftPayrollMonth(1); break;
      case 'pay-toggle': {
        const key = el.dataset.key;
        const o = db.settings.payrollOpts = db.settings.payrollOpts || { insurance: true, tax: true, unusedLeave: false };
        if (key === 'insurance' || key === 'tax' || key === 'unusedLeave') { o[key] = !o[key]; saveDB(); pushSettings(); render(); }
        break;
      }
      case 'pay-expand': state.expandedPay[id] = !state.expandedPay[id]; render(); break;
      case 'payslip': openPayslipModal(id); break;
      case 'print-payslip': printPayslip(id); break;
      case 'print-all-payslips': printAllPayslips(); break;
      case 'print-current': if (pendingPrintHTML) printDoc(pendingPrintHTML); break;
      case 'export-payroll-xlsx': exportPayrollXlsx(); break;

      /* 연차 */
      case 'leave-year-prev': state.leaveYear -= 1; render(); break;
      case 'leave-year-next': state.leaveYear += 1; render(); break;
      case 'leave-apply': openLeaveModal(); break;
      case 'leave-save': saveLeaveForm(); break;
      case 'leave-status': {
        const l = db.leaves.find(x => x.id === id);
        if (l) { l.status = el.dataset.val; saveDB(); pushLeave(l); render(); toast(l.status === 'approved' ? '승인했습니다' : '반려했습니다'); }
        break;
      }
      case 'leave-delete': {
        const l = db.leaves.find(x => x.id === id);
        if (!l) break;
        const emp = empById(l.empId);
        confirmDialog({
          title: '휴가 기록 삭제',
          message: `${emp ? esc(emp.name) : ''}님의 <b>${esc(leaveTypeLabel(l.type))}</b> 기록(${dateLabel(l.startDate)}${l.startDate !== l.endDate ? ' ~ ' + dateLabel(l.endDate) : ''})을 삭제할까요? 연차 잔여일수가 되돌아갑니다.`,
          okText: '삭제', danger: true,
          onOk: () => { db.leaves = db.leaves.filter(x => x.id !== id); saveDB(); deleteLeaveCloud(id); render(); toast('삭제했습니다'); }
        });
        break;
      }

      /* 직원 */
      case 'emp-add': openEmpModal(null); break;
      case 'emp-edit': openEmpModal(id); break;
      case 'emp-save': saveEmpForm(); break;
      case 'emp-delete': {
        const emp = empById(id);
        if (!emp) break;
        confirmDialog({
          title: '직원 삭제',
          message: `<b>${esc(emp.name)}</b>님을 삭제할까요?<br><span style="color:var(--red)">이 직원의 출퇴근 기록과 휴가 기록도 함께 삭제됩니다.</span>`,
          okText: '삭제', danger: true,
          onOk: () => {
            const cloudItems = [{ col: 'employees', id: id }];
            Object.keys(db.records).forEach(k => { if (k.indexOf(id + '|') === 0) { const i = k.indexOf('|'); cloudItems.push({ col: 'records', id: k.slice(0, i) + '__' + k.slice(i + 1) }); } });
            db.leaves.forEach(l => { if (l.empId === id) cloudItems.push({ col: 'leaves', id: l.id }); });
            db.employees = db.employees.filter(x => x.id !== id);
            Object.keys(db.records).forEach(k => { if (k.indexOf(id + '|') === 0) delete db.records[k]; });
            db.leaves = db.leaves.filter(l => l.empId !== id);
            if (state.selectedEmpId === id) state.selectedEmpId = null;
            saveDB(); render(); toast('직원을 삭제했습니다');
            if (syncLive()) AttendanceCloud.removeMany(sync.code, cloudItems).catch(cloudFail);
          }
        });
        break;
      }
      case 'ef-paytype': {
        efPayType = el.dataset.val === 'monthly' ? 'monthly' : 'hourly';
        document.querySelectorAll('#efPayTypeSeg button').forEach(b => b.classList.toggle('is-active', b.dataset.val === efPayType));
        const hb = document.getElementById('efHourlyBox'), mb = document.getElementById('efMonthlyBox');
        if (hb) hb.style.display = efPayType === 'hourly' ? '' : 'none';
        if (mb) mb.style.display = efPayType === 'monthly' ? '' : 'none';
        break;
      }
      case 'toggle-day': el.classList.toggle('is-on'); updateEmpFormHint(); break;
      case 'toggle-switch': {
        const cur = el.getAttribute('aria-checked') === 'true';
        el.setAttribute('aria-checked', cur ? 'false' : 'true');
        break;
      }

      /* 하루 기록 모달 */
      case 'de-add-outing': {
        const box = document.getElementById('deOutings');
        if (box) box.insertAdjacentHTML('beforeend', outingRowHTML(null));
        break;
      }
      case 'de-del-outing': { const row = el.closest('.de-outing'); if (row) row.remove(); break; }
      case 'day-save': saveDayModal(); break;
      case 'day-delete': {
        if (!dayDraft) break;
        const { empId, date: d } = dayDraft;
        const emp = empById(empId);
        confirmDialog({
          title: '출퇴근 기록 삭제',
          message: `${emp ? esc(emp.name) : ''}님의 <b>${dateLabel(d)}</b> 출퇴근 기록을 삭제할까요?`,
          okText: '삭제', danger: true,
          onOk: () => { delete db.records[recKey(empId, d)]; saveDB(); deleteRecordCloud(empId, d); render(); toast('기록을 삭제했습니다'); }
        });
        break;
      }

      /* 설정 */
      case 'settings': openSettings(); break;
      case 'settings-save': saveSettings(); break;
      case 'rates-default': {
        const set = (id, v) => { const x = document.getElementById(id); if (x) x.value = v; };
        set('stPension', DEFAULT_RATES.pension); set('stHealth', DEFAULT_RATES.health); set('stCare', DEFAULT_RATES.care); set('stEmployment', DEFAULT_RATES.employment);
        toast('2026년 기본 요율로 되돌렸습니다');
        break;
      }
      /* 매장 실시간 연동 */
      case 'store-connect': openStoreModal(); break;
      case 'store-panel': openStorePanel(); break;
      case 'store-create': createStoreFlow(); break;
      case 'store-disconnect': confirmDialog({ title: '매장 연동 끄기', message: '이 기기에서만 매장 실시간 연동을 끌까요?<br>매장 서버의 자료와 이 기기의 자료는 그대로 남습니다.', okText: '연동 끄기', danger: true, onOk: () => disconnectStore() }); break;
      case 'store-pin-save': changeAdminPinFlow(); break;
      case 'copy-code': copyText(sync.code).then(ok => toast(ok ? `매장 코드 ${sync.code}를 복사했습니다` : '복사가 막혔습니다. 코드를 길게 눌러 복사해 주세요')); break;
      case 'copy-store-link': copyText(inviteLink()).then(ok => toast(ok ? '매장 입장 링크를 복사했습니다' : '복사가 막혔습니다')); break;
      case 'invite-copy': { const e = empById(id); if (e) copyText(inviteLink(e.id)).then(ok => toast(ok ? `${e.name}님 초대 링크를 복사했습니다` : '복사가 막혔습니다')); break; }
      case 'emp-entry': openEmpEntryModal(); break;
      case 'join-go': joinStoreFlow(); break;
      case 'emp-pick': { const e = empById(id); if (!e) break; sync.empId = e.id; empPinOk = false; saveSyncCfg(); render(); break; }
      case 'emp-next': sync.empId = null; empPinOk = false; saveSyncCfg(); render(); break;
      case 'emp-pin-ok': {
        const el = document.getElementById('empPinInput');
        const v = ((el && el.value) || '').trim();
        const e = empById(sync.empId);
        if (!e) break;
        if (hashStr(v) === e.pinHash) { empPinOk = true; render(); } else { toast('PIN이 맞지 않습니다'); }
        break;
      }
      case 'emp-leave-apply': openEmpLeaveModal(); break;
      case 'emp-leave-save': saveEmpLeaveForm(); break;
      case 'emp-leave-cancel': {
        const l = db.leaves.find(x => x.id === id);
        if (!l || l.empId !== sync.empId || l.status !== 'pending') break;
        confirmDialog({
          title: '휴가 신청 취소',
          message: `${dateLabel(l.startDate)} <b>${esc(leaveTypeLabel(l.type))}</b> 신청을 취소할까요?`,
          okText: '신청 취소', danger: true,
          onOk: () => { db.leaves = db.leaves.filter(x => x.id !== id); saveDB(); deleteLeaveCloud(id); render(); toast('휴가 신청을 취소했습니다'); }
        });
        break;
      }
      case 'admin-switch': openAdminPinModal(); break;
      case 'admin-pin-ok': verifyAdminPinFlow(); break;

      case 'backup-export': exportBackup(); break;
      case 'backup-restore': { const f = document.getElementById('restoreFile'); if (f) f.click(); break; }
      case 'demo-load': {
        const hasData = db.employees.length > 0 || Object.keys(db.records).length > 0 || db.leaves.length > 0;
        if (!hasData) { loadDemoData(); saveDB(); initState(); closeModal(); render(); pushAllToCloud(); toast('샘플 직원 3명과 이번 달 기록을 불러왔습니다'); break; }
        confirmDialog({
          title: '샘플 데이터 불러오기',
          message: (sync.enabled ? '매장 연동 중입니다! ' : '') + '지금 있는 직원·기록을 지우고 <b>샘플 직원 3명과 최근 기록</b>으로 바꿀까요?' + (sync.enabled ? '<br>연결된 매장의 자료도 함께 바뀝니다.' : ''),
          okText: '샘플 불러오기', danger: true,
          onOk: () => { loadDemoData(); saveDB(); initState(); closeModal(); render(); pushAllToCloud(); toast('샘플 직원 3명과 이번 달 기록을 불러왔습니다'); }
        });
        break;
      }
      case 'reset-all':
        confirmDialog({
          title: '전체 초기화',
          message: '모든 직원·출퇴근 기록·휴가·설정을 삭제할까요?<br><b>되돌릴 수 없습니다.</b>',
          okText: '모두 삭제', danger: true,
          onOk: () => { db = freshDB(); saveDB(); initState(); closeModal(); render(); pushAllToCloud(); toast('모든 데이터를 삭제했습니다'); }
        });
        break;
      default: break;
    }
  }

  function onChange(e) {
    const t = e.target;
    if (!t) return;
    if (t.id === 'recFilter') { state.recordsFilter = t.value || 'all'; render(); return; }
    if (t.id === 'lvType' || t.id === 'lvStart' || t.id === 'lvEmp' || t.id === 'lvEnd') { syncLeaveForm(); return; }
    if (t.id === 'efStart' || t.id === 'efEnd' || t.id === 'efBreak') { updateEmpFormHint(); return; }
  }

  function exportBackup() {
    const payload = JSON.stringify(db, null, 2);
    downloadBlob(new Blob([payload], { type: 'application/json' }), `출퇴근부_백업_${todayStr().replace(/-/g, '')}.json`);
    toast('백업 파일을 저장했습니다');
  }

  function onRestoreFile(e) {
    const f = e.target.files && e.target.files[0];
    e.target.value = '';
    if (!f) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const obj = JSON.parse(String(reader.result));
        if (!obj || !Array.isArray(obj.employees) || !obj.records || typeof obj.records !== 'object') throw new Error('invalid');
        confirmDialog({
          title: 'JSON 백업 복원',
          message: `백업 파일의 직원 <b>${obj.employees.length}명</b>과 기록으로 현재 데이터를 바꿀까요?<br>현재 데이터는 덮어씌워집니다.`,
          okText: '복원하기', danger: true,
          onOk: () => {
            db = normalizeDB(obj);
            saveDB(); initState(); closeModal(); render();
            pushAllToCloud();
            toast('백업을 복원했습니다');
          }
        });
      } catch (err) {
        toast('백업 파일을 읽을 수 없습니다');
      }
    };
    reader.readAsText(f);
  }

  function tickClock() {
    const el = document.getElementById('heroClock');
    if (!el) return;
    const d = new Date();
    el.innerHTML = pad2(d.getHours()) + ':' + pad2(d.getMinutes()) + '<small>' + pad2(d.getSeconds()) + '</small>';
  }

  function init() {
    loadDB();
    initState();
    applyUrlJoin();
    if (!sync.enabled) restoreSyncCfg(loadSyncCfg());
    document.getElementById('navItems').addEventListener('click', e => {
      const b = e.target.closest('.nav-btn');
      if (b) switchTab(b.dataset.tab);
    });
    document.getElementById('btnSettings').addEventListener('click', openSettings);
    document.getElementById('restoreFile').addEventListener('change', onRestoreFile);
    document.addEventListener('click', onClick);
    document.addEventListener('change', onChange);
    document.addEventListener('keydown', e => {
      if (e.key === 'Escape') {
        if (document.getElementById('modalRoot').innerHTML) closeModal();
      }
    });
    document.addEventListener('visibilitychange', () => {
      if (!document.hidden && state.tab === 'home') render();
    });
    render();
    setInterval(tickClock, 1000);
    if ('serviceWorker' in navigator) {
      window.addEventListener('load', () => { navigator.serviceWorker.register('sw.js').catch(() => { }); });
    }
    if (sync.enabled) bootSync();
    window.__attendance = {
      get db() { return db; }, state, render, loadDemoData, sync, pushAllToCloud
    };
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
