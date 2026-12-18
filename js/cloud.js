/* ═══════════════════════════════════════════════════════════════
   출퇴근부 — 매장 실시간 연동(Firestore) 연결 계층
   -----------------------------------------------------------------
   · Firebase 프로젝트 giyeong-apps 의 Firestore 를 쓴다(다른 앱과 같은 프로젝트).
   · 경로: attendance_stores/{매장코드}
             ├─ employees/{직원ID}
             ├─ records/{직원ID__날짜}
             ├─ leaves/{휴가ID}
             └─ settings/main
   · 접근은 익명 로그인(auth != null) + 매장 코드(6자리) 로 제한한다.
     (보안 규칙: Firestore → attendance_stores 블록)
   · 이 파일은 앱 상태를 모른다. 데이터 읽기·쓰기·실시간 수신만 담당한다.
   ═══════════════════════════════════════════════════════════════ */
(function () {
  'use strict';

  var VER = '10.12.2';
  var BASE = 'https://www.gstatic.com/firebasejs/' + VER + '/';
  /* 웹 앱 공개 키 — 실제 접근 통제는 Firestore 보안 규칙이 한다 */
  var CFG = {
    apiKey: 'AIzaSyCOt6SBU_DNb_3qNi0wrFjXN8BrtZAFRdg',
    authDomain: 'giyeong-apps.firebaseapp.com',
    projectId: 'giyeong-apps',
    storageBucket: 'giyeong-apps.firebasestorage.app',
    messagingSenderId: '519286222465',
    appId: '1:519286222465:web:b43695aaeace100498a780'
  };
  /* 매장 코드에 쓰는 글자 — 헷갈리는 0·O·1·I 를 뺀 32글자 */
  var CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  var ROOT = 'attendance_stores';

  var apiP = null;

  function randomCode(len) {
    var n = len || 6, out = '';
    var buf = new Uint8Array(n);
    if (window.crypto && window.crypto.getRandomValues) window.crypto.getRandomValues(buf);
    else for (var i = 0; i < n; i++) buf[i] = Math.floor(Math.random() * 256);
    for (var j = 0; j < n; j++) out += CODE_CHARS.charAt(buf[j] % CODE_CHARS.length);
    return out;
  }

  function normCode(code) {
    return String(code == null ? '' : code).toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6);
  }

  function ensure() {
    if (apiP) return apiP;
    apiP = Promise.all([
      import(BASE + 'firebase-app.js'),
      import(BASE + 'firebase-auth.js'),
      import(BASE + 'firebase-firestore.js')
    ]).then(function (mods) {
      var A = mods[0], AU = mods[1], FS = mods[2];
      var app = (A.getApps && A.getApps().length) ? A.getApp() : A.initializeApp(CFG);
      var auth = AU.getAuth(app);
      var signIn = auth.currentUser ? Promise.resolve(auth.currentUser) : AU.signInAnonymously(auth);
      return signIn.catch(function () {
        /* 이미 다른 방식으로 로그인되어 있으면 그 계정을 그대로 쓴다 */
        if (auth.currentUser) return auth.currentUser;
        throw new Error('auth');
      }).then(function (cred) {
        if (!cred && !auth.currentUser) throw new Error('auth');
        var db = FS.getFirestore(app);
        return { app: app, auth: auth, db: db, FS: FS };
      });
    }).catch(function (e) {
      apiP = null;
      throw e;
    });
    return apiP;
  }

  function storeRef(api, code) {
    return api.FS.doc(api.db, ROOT, code);
  }
  function colRef(api, code, col) {
    return api.FS.collection(api.db, ROOT, code, col);
  }
  function recId(empId, date) { return empId + '__' + date; }

  function getMeta(code) {
    return ensure().then(function (api) {
      return api.FS.getDoc(storeRef(api, code));
    }).then(function (snap) {
      return snap.exists() ? { exists: true, data: snap.data() } : { exists: false };
    });
  }

  function createStore(code, meta) {
    return ensure().then(function (api) {
      return api.FS.setDoc(storeRef(api, code), meta);
    });
  }

  function updateMeta(code, fields) {
    return ensure().then(function (api) {
      return api.FS.updateDoc(storeRef(api, code), fields);
    });
  }

  /* ── 전체 교체(최초 업로드·복원·샘플·초기화) ───────────────────────── */
  function bulkReplace(code, state) {
    return ensure().then(function (api) {
      var F = api.FS;
      var empCol = colRef(api, code, 'employees');
      var recCol = colRef(api, code, 'records');
      var lvCol = colRef(api, code, 'leaves');
      var setCol = colRef(api, code, 'settings');
      return Promise.all([F.getDocs(empCol), F.getDocs(recCol), F.getDocs(lvCol)]).then(function (snaps) {
        var wantEmp = {}, wantRec = {}, wantLv = {};
        (state.employees || []).forEach(function (e) { wantEmp[e.id] = true; });
        (state.records || []).forEach(function (r) { wantRec[recId(r.empId, r.date)] = true; });
        (state.leaves || []).forEach(function (l) { wantLv[l.id] = true; });

        var ops = [];
        snaps[0].docs.forEach(function (d) { if (!wantEmp[d.id]) ops.push({ ref: d.ref, del: true }); });
        snaps[1].docs.forEach(function (d) { if (!wantRec[d.id]) ops.push({ ref: d.ref, del: true }); });
        snaps[2].docs.forEach(function (d) { if (!wantLv[d.id]) ops.push({ ref: d.ref, del: true }); });
        (state.employees || []).forEach(function (e) {
          ops.push({ ref: F.doc(empCol, e.id), data: e });
        });
        (state.records || []).forEach(function (r) {
          var id = recId(r.empId, r.date);
          ops.push({ ref: F.doc(recCol, id), data: { empId: r.empId, date: r.date, in: r.in == null ? null : r.in, out: r.out == null ? null : r.out, outings: r.outings || [], memo: r.memo || '' } });
        });
        (state.leaves || []).forEach(function (l) {
          ops.push({ ref: F.doc(lvCol, l.id), data: l });
        });
        ops.push({ ref: F.doc(setCol, 'main'), data: state.settings || {} });

        /* writeBatch 는 한 번에 500개 — 400개씩 나눠 커밋 */
        var chain = Promise.resolve();
        for (var i = 0; i < ops.length; i += 400) {
          (function (chunk) {
            chain = chain.then(function () {
              var b = F.writeBatch(api.db);
              chunk.forEach(function (o) {
                if (o.del) b.delete(o.ref); else b.set(o.ref, o.data);
              });
              return b.commit();
            });
          })(ops.slice(i, i + 400));
        }
        return chain;
      });
    });
  }

  /* ── 낱개 쓰기 ───────────────────────────────────────────────────── */
  function setDocByPath(code, col, id, data) {
    return ensure().then(function (api) {
      return api.FS.setDoc(api.FS.doc(api.db, ROOT, code, col, id), data);
    });
  }
  function deleteDocByPath(code, col, id) {
    return ensure().then(function (api) {
      return api.FS.deleteDoc(api.FS.doc(api.db, ROOT, code, col, id));
    });
  }
  function removeMany(code, items) {
    if (!items || !items.length) return Promise.resolve();
    return ensure().then(function (api) {
      var F = api.FS, chain = Promise.resolve();
      for (var i = 0; i < items.length; i += 400) {
        (function (chunk) {
          chain = chain.then(function () {
            var b = F.writeBatch(api.db);
            chunk.forEach(function (it) { b.delete(F.doc(api.db, ROOT, code, it.col, it.id)); });
            return b.commit();
          });
        })(items.slice(i, i + 400));
      }
      return chain;
    });
  }

  /* ── 실시간 수신 ─────────────────────────────────────────────────── */
  function listen(code, cb) {
    return ensure().then(function (api) {
      var F = api.FS, unsubs = [];
      var err = function (e) { if (cb.onError) cb.onError(e); };
      if (cb.onMeta) unsubs.push(F.onSnapshot(storeRef(api, code), function (snap) {
        cb.onMeta(snap.exists() ? { exists: true, data: snap.data() } : { exists: false }, snap.metadata && snap.metadata.fromCache);
      }, err));
      if (cb.onEmployees) unsubs.push(F.onSnapshot(colRef(api, code, 'employees'), function (snap) {
        cb.onEmployees(snap.docs.map(function (d) { var o = d.data(); o.id = d.id; return o; }));
      }, err));
      if (cb.onRecords) unsubs.push(F.onSnapshot(colRef(api, code, 'records'), function (snap) {
        cb.onRecords(snap.docs.map(function (d) { var o = d.data(); o.id = d.id; return o; }));
      }, err));
      if (cb.onLeaves) unsubs.push(F.onSnapshot(colRef(api, code, 'leaves'), function (snap) {
        cb.onLeaves(snap.docs.map(function (d) { var o = d.data(); o.id = d.id; return o; }));
      }, err));
      if (cb.onSettings) unsubs.push(F.onSnapshot(colRef(api, code, 'settings'), function (snap) {
        var doc = snap.docs.filter(function (d) { return d.id === 'main'; })[0];
        cb.onSettings(doc ? doc.data() : null);
      }, err));
      return function () { unsubs.forEach(function (u) { try { u(); } catch (e) { } }); };
    });
  }

  window.AttendanceCloud = {
    CFG: CFG,
    randomCode: randomCode,
    normCode: normCode,
    ensure: ensure,
    getMeta: getMeta,
    createStore: createStore,
    updateMeta: updateMeta,
    bulkReplace: bulkReplace,
    setEmployee: function (code, emp) { return setDocByPath(code, 'employees', emp.id, emp); },
    setRecord: function (code, rec) {
      return setDocByPath(code, 'records', recId(rec.empId, rec.date), {
        empId: rec.empId, date: rec.date, in: rec.in == null ? null : rec.in, out: rec.out == null ? null : rec.out,
        outings: rec.outings || [], memo: rec.memo || '', updatedAt: Date.now()
      });
    },
    deleteRecord: function (code, empId, date) { return deleteDocByPath(code, 'records', recId(empId, date)); },
    setLeave: function (code, leave) { return setDocByPath(code, 'leaves', leave.id, leave); },
    deleteLeave: function (code, id) { return deleteDocByPath(code, 'leaves', id); },
    setSettings: function (code, settings) { return setDocByPath(code, 'settings', 'main', settings); },
    removeMany: removeMany,
    listen: listen
  };
})();
