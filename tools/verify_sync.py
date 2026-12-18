"""출퇴근부 매장 실시간 동기화 — 2-컨텍스트(사장님 A · 직원 모바일 B) E2E 검증.

BASE 환경변수로 주소를 바꾼다.
  · 비우면 로컬 http://127.0.0.1:8139/ 를 띄워 검증
  · BASE=https://kiyoung762-design.github.io/attendance/ 이면 라이브 검증
결과: /workspace/downloads/attendance-sync/*.png + JSON 요약
"""
import asyncio, os, json, sys, threading, functools, datetime
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler

ROOT = '/workspace/attendance'
OUT = '/workspace/downloads/attendance-sync'
os.makedirs(OUT, exist_ok=True)
BASE = os.environ.get('BASE', '').strip()
PORT = 8139
LIVE = bool(BASE)

if not LIVE:
    class Quiet(SimpleHTTPRequestHandler):
        def log_message(self, *a): pass
    def serve():
        h = functools.partial(Quiet, directory=ROOT)
        srv = ThreadingHTTPServer(('127.0.0.1', PORT), h)
        srv.serve_forever()
    threading.Thread(target=serve, daemon=True).start()
    BASE = f'http://127.0.0.1:{PORT}/'
if not BASE.endswith('/'):
    BASE += '/'

STORE_NAME = os.environ.get('STORE_NAME', '수완점 테스트')
ADMIN_PIN = '2468'
EMP_NAME = '직원테스트'

res = {'url': BASE, 'checks': [], 'errors': [], 'consoleWarn': [], 'storeCode': '', 'invite': '', 'screens': []}

def check(name, cond, extra=''):
    res['checks'].append({'name': name, 'ok': bool(cond), 'extra': str(extra)[:300]})
    print(('  OK  ' if cond else ' FAIL ') + name + ((' — ' + str(extra)[:200]) if extra else ''))

def wire(page, tag):
    page.on('console', lambda m: res['errors'].append((tag, 'console.' + m.type, m.text)) if m.type == 'error' else (res['consoleWarn'].append((tag, m.text)) if m.type == 'warning' else None))
    page.on('pageerror', lambda e: res['errors'].append((tag, 'pageerror', str(e))))
    page.on('requestfailed', lambda r: res['consoleWarn'].append((tag, 'requestfailed', r.url, str(r.failure))))

async def shot(page, name, full=False):
    p = os.path.join(OUT, name)
    await page.screenshot(path=p, full_page=full)
    res['screens'].append(p)
    print('  📸', p)

async def main():
    from playwright.async_api import async_playwright
    async with async_playwright() as pw:
        b = await pw.chromium.launch(args=['--no-sandbox'])
        ctxA = await b.new_context(viewport={'width': 1280, 'height': 900}, locale='ko-KR', timezone_id='Asia/Seoul')
        ctxB = await b.new_context(viewport={'width': 390, 'height': 844}, device_scale_factor=2, is_mobile=True, has_touch=True,
                                   locale='ko-KR', timezone_id='Asia/Seoul',
                                   user_agent='Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36')
        await ctxA.grant_permissions(['clipboard-read', 'clipboard-write'])
        await ctxB.grant_permissions(['clipboard-read', 'clipboard-write'])
        A = await ctxA.new_page(); B = await ctxB.new_page()
        wire(A, 'A'); wire(B, 'B')

        print('\n=== 1. 사장님(A) 매장 연동 켜기 ===')
        await A.goto(BASE, wait_until='load')
        await A.wait_for_selector('[data-action="store-connect"]')
        check('첫 화면에 매장 연동 배너', await A.locator('.sync-banner [data-action="store-connect"]').count() >= 1)
        await A.click('[data-action="store-connect"]')
        await A.wait_for_selector('#stName')
        await A.fill('#stName', STORE_NAME)
        await A.fill('#stAdminPin', ADMIN_PIN)
        await A.click('#btnStoreCreate')
        await A.wait_for_selector('#readyCode', timeout=30000)
        code = (await A.inner_text('#readyCode')).strip()
        res['storeCode'] = code
        check('매장 코드 6자리 발급', len(code) == 6 and code.isalnum(), code)
        check('사장님 PIN 표시', (await A.inner_text('#readyPin')).strip() == ADMIN_PIN)
        await shot(A, '01-admin-store-ready.png')
        await A.click('.modal-foot [data-action="modal-close"]')
        await A.wait_for_selector('.sync-banner.is-on', timeout=15000)
        check('연동 배너: 실시간 연결됨', '실시간 연결됨' in (await A.inner_text('.sync-banner')))
        await A.wait_for_timeout(800)

        print('\n=== 2. 직원 1명 추가 + 초대 링크 ===')
        await A.click('.empty-actions [data-action="emp-add"], [data-action="emp-add"]')
        await A.wait_for_selector('#efName')
        await A.fill('#efName', EMP_NAME)
        await A.fill('#efRole', '홀')
        await A.fill('#efHourly', '10500')
        await A.click('[data-action="emp-save"]')
        await A.wait_for_timeout(1200)
        emps = await A.evaluate('window.__attendance.db.employees.map(e => ({id:e.id,name:e.name}))')
        check('직원 등록(local)', any(e['name'] == EMP_NAME for e in emps), emps)
        # 클라우드에 직원 문서가 생겼는지 확인(사장님 화면 스냅샷 반영)
        await A.wait_for_timeout(1500)
        cloud_ok = await A.evaluate('''async () => { try { const m = await window.AttendanceCloud.getMeta(window.__attendance.sync.code); return m.exists && m.data.name; } catch (e) { return 'err:' + e.message; } }''')
        check('Firestore attendance_stores/{코드} 문서 존재', cloud_ok == STORE_NAME, cloud_ok)
        emp_id = next(e['id'] for e in emps if e['name'] == EMP_NAME)
        invite = f"{BASE}?store={code}&emp={emp_id}"
        res['invite'] = invite
        await A.click('.nav-btn[data-tab="employees"]')
        await A.wait_for_timeout(300)
        # 직원 PIN(4자리) 설정 → 본인 확인 게이트 검증용
        await A.click('.emp-card [data-action="emp-edit"]')
        await A.wait_for_selector('#efPin')
        await A.fill('#efPin', '1357')
        await A.click('[data-action="emp-save"]')
        await A.wait_for_timeout(1000)
        check('직원 PIN 설정 후 카드에 PIN 사용 표시', await A.locator('.emp-card .pin-on').count() == 1)
        check('직원 카드에 [초대 링크 복사]', await A.locator('.emp-card [data-action="invite-copy"]').count() == 1)
        await A.click('[data-action="invite-copy"]')
        await A.wait_for_timeout(500)
        clip = await A.evaluate('navigator.clipboard.readText()')
        check('복사된 초대 링크', clip == invite, clip)
        await shot(A, '02-admin-employees-invite.png')
        await A.click('.nav-btn[data-tab="home"]')
        await A.wait_for_timeout(300)
        await shot(A, '03-admin-home-live.png')

        print('\n=== 3. 직원(B, 390×844) 초대 링크로 입장 → 출근 ===')
        await B.goto(invite, wait_until='load')
        await B.wait_for_selector('.pin-gate', timeout=30000)
        body_cls = await B.evaluate('document.body.className')
        check('직원 PIN 게이트 표시(초대 링크)', '본인 확인' in (await B.inner_text('#view')))
        await B.fill('#empPinInput', '0000'); await B.click('[data-action="emp-pin-ok"]'); await B.wait_for_timeout(400)
        check('틀린 직원 PIN 거부', await B.locator('.pin-gate').count() == 1)
        await B.fill('#empPinInput', '1357'); await B.click('[data-action="emp-pin-ok"]')
        await B.wait_for_selector('.emp-hero', timeout=15000)
        check('직원 모드 전환(body.mode-employee)', 'mode-employee' in body_cls, body_cls)
        check('직원 화면: 직원관리/급여 탭 없음(숨김)', await B.evaluate('getComputedStyle(document.querySelector(".nav")).display') == 'none')
        txtB = await B.inner_text('#view')
        check('직원 화면: 내 이름/매장 표시', (EMP_NAME in txtB) and (STORE_NAME in txtB))
        check('직원 화면: 출근 버튼', await B.locator('[data-action="clock-in"]').count() == 1)
        check('직원 화면: 내 연차/이번 달 기록 영역', ('내 연차' in txtB) and ('이번 달 출퇴근 기록' in txtB))
        check('직원 화면: 시간 수정 버튼 없음', await B.locator('[data-action="edit-day"]').count() == 0)
        check('직원 화면: 주소창 정리(?store 제거)', 'store=' not in B.url, B.url)
        await shot(B, '04-employee-mobile-home.png', full=True)

        await B.click('[data-action="clock-in"]')
        await B.wait_for_timeout(600)
        check('직원 폰: 출근 후 외출/퇴근 버튼', await B.locator('[data-action="clock-away"]').count() == 1 and await B.locator('[data-action="clock-out"]').count() == 1)
        check('직원 폰: 출근 후 근무중 표시', '근무 중' in (await B.inner_text('.clock-status-line')))
        now_hm = await B.evaluate('(() => { const d = new Date(); return String(d.getHours()).padStart(2,"0") + ":" + String(d.getMinutes()).padStart(2,"0"); })()')
        await shot(B, '05-employee-mobile-punched.png', full=True)

        print('\n=== 4. 사장님(A) 새로고침 없이 실시간 수신 확인 ===')
        t0 = asyncio.get_event_loop().time()
        await A.wait_for_function('''() => { const r = [...document.querySelectorAll('.today-row')].find(x => x.innerText.includes("%s")); return r && r.querySelector('.badge-working') && r.innerText.includes("출근 "); }''' % EMP_NAME, timeout=15000)
        dt = asyncio.get_event_loop().time() - t0
        a_txt = await A.inner_text('#view')
        row_txt = await A.inner_text('.today-row:has-text("%s")' % EMP_NAME)
        card_txt = await A.inner_text('.clock-status-line')
        check('사장님 화면에 직원 출근 실시간 반영(근무중 배지)', ('근무중' in row_txt) and (EMP_NAME in row_txt), f'{dt:.1f}s')
        check('사장님 화면에 출근 시각 반영', (f'출근 {now_hm}' in row_txt) or (f'출근 {now_hm}' in card_txt), (now_hm, row_txt.replace('\n', ' | '), card_txt.replace('\n', ' | ')))
        check('사장님 오늘 현황 카운트: 출근 1', '1' in (await A.inner_text('.hero-stats')))
        await shot(A, '06-admin-realtime-punch.png')

        print('\n=== 5. 직원(B) 외출 → 복귀 → 휴가 신청 ===')
        await B.click('[data-action="clock-away"]'); await B.wait_for_timeout(500)
        check('직원 폰: 외출 후 복귀 버튼', await B.locator('[data-action="clock-back"]').count() == 1)
        check('직원 폰: 외출중 표시', '외출중' in (await B.inner_text('#view')))
        await A.wait_for_function('''() => { const r = [...document.querySelectorAll('.today-row')].find(x => x.innerText.includes("%s")); return r && r.innerText.includes("외출중"); }''' % EMP_NAME, timeout=15000)
        check('사장님: 외출 실시간 반영(외출중)', True)
        await B.click('[data-action="clock-back"]'); await B.wait_for_timeout(500)
        await A.wait_for_function('''() => { const r = [...document.querySelectorAll('.today-row')].find(x => x.innerText.includes("%s")); return r && r.innerText.includes("근무중"); }''' % EMP_NAME, timeout=15000)
        check('사장님: 복귀 실시간 반영(근무중)', True)

        leave_day = (datetime.date.today() + datetime.timedelta(days=7)).isoformat()
        await B.click('[data-action="emp-leave-apply"]')
        await B.wait_for_selector('#lvType')
        await B.select_option('#lvType', 'annual')
        await B.fill('#lvStart', leave_day)
        await B.fill('#lvEnd', leave_day)
        await B.dispatch_event('#lvStart', 'change')
        await B.fill('#lvMemo', '개인 사정')
        await B.click('[data-action="emp-leave-save"]')
        await B.wait_for_timeout(700)
        b_txt = await B.inner_text('#view')
        check('직원 폰: 휴가 신청 → 승인 대기 표시', '승인 대기' in b_txt, b_txt[:300].replace('\n', ' '))
        await B.wait_for_timeout(1200)

        print('\n=== 6. 사장님(A) 연차 탭에서 승인 대기 확인 → 승인 ===')
        await A.click('.nav-btn[data-tab="leave"]')
        await A.wait_for_function('''() => { const t = document.querySelector('#view'); return t && t.innerText.includes("%s") && t.innerText.includes("승인 대기"); }''' % EMP_NAME, timeout=15000)
        item = A.locator('.leave-item', has_text=EMP_NAME).first
        check('사장님 연차 탭: 승인 대기 카드', await item.count() == 1 and '승인 대기' in (await item.inner_text()))
        await shot(A, '07-admin-leave-pending.png')
        await item.locator('[data-action="leave-status"][data-val="approved"]').click()
        await A.wait_for_timeout(800)
        item2 = A.locator('.leave-item', has_text=EMP_NAME).first
        check('사장님: 승인 처리 완료', '승인' in (await item2.inner_text()) and '승인 대기' not in (await item2.inner_text()), (await item2.inner_text()).replace('\n', ' '))
        await B.wait_for_function('''() => { const t = document.querySelector('#view'); return t && t.innerText.includes("%s") && t.innerText.includes("승인") && !t.innerText.includes("승인 대기"); }''' % EMP_NAME, timeout=15000)
        check('직원 폰: 승인 결과 실시간 반영', True)
        await shot(B, '08-employee-mobile-leave-approved.png', full=True)
        await shot(A, '09-admin-leave-approved.png')

        print('\n=== 7. 직원 → 사장님 화면 전환(PIN) · 레이아웃/오류 ===')
        # 직원 폰에서 사장님 화면 전환: 틀린 PIN 거부, 맞는 PIN 통과
        await B.evaluate('window.scrollTo(0,0)')
        await B.click('#btnAdminSwitch')
        await B.wait_for_selector('#adminPinInput')
        await B.fill('#adminPinInput', '0000')
        await B.click('[data-action="admin-pin-ok"]')
        await B.wait_for_timeout(400)
        check('틀린 사장님 PIN 거부', 'mode-employee' in (await B.evaluate('document.body.className')))
        await B.fill('#adminPinInput', ADMIN_PIN)
        await B.click('[data-action="admin-pin-ok"]')
        await B.wait_for_timeout(800)
        check('맞는 PIN → 사장님 화면 전환', 'mode-employee' not in (await B.evaluate('document.body.className')))
        check('직원 폰이 사장님 화면에서 직원 탭·급여 탭을 봄', await B.locator('.nav-btn[data-tab="payroll"]').count() == 1)
        # 다시 직원으로 돌아가려면: 연동 끄고 새로 초대링크로? 여기서는 사장님 화면 검증만
        await shot(B, '10-employee-device-admin-mode.png')

        # 레이아웃: 가로 넘침 없음 / 주요 버튼 화면 밖으로 안 나감
        for tag, pg in (('A-1280', A), ('B-390', B)):
            m = await pg.evaluate('''() => {
              const vw = window.innerWidth;
              const bad = [];
              document.querySelectorAll('#view button, .topbar button, .topbar .today-chip, .topbar .top-brand').forEach(el => {
                const r = el.getBoundingClientRect();
                if (r.width && r.height && (r.left < -1 || r.right > vw + 1)) bad.push((el.dataset.action || el.className || el.id) + ':' + Math.round(r.left) + '-' + Math.round(r.right));
              });
              return { overflow: document.documentElement.scrollWidth - vw, bad };
            }''')
            check(f'{tag}: 가로 넘침 없음', m['overflow'] <= 1, m['overflow'])
            check(f'{tag}: 주요 버튼 화면 안에 있음', len(m['bad']) == 0, m['bad'][:6])
        # 직원 화면에서 겹침 확인(스크린샷이 직원 화면이 되도록 B를 직원으로 되돌리지 않고, 초대 링크를 새 탭으로 다시 연다)
        B2 = await ctxB.new_page()
        wire(B2, 'B2')
        await B2.goto(invite, wait_until='load')
        await B2.wait_for_selector('.pin-gate, .emp-hero', timeout=30000)
        if await B2.locator('.pin-gate').count():
            await B2.fill('#empPinInput', '1357'); await B2.click('[data-action="emp-pin-ok"]')
        await B2.wait_for_selector('.emp-hero', timeout=15000)
        m2 = await B2.evaluate('''() => {
          const vw = window.innerWidth; const bad = [];
          document.querySelectorAll('#view button, .topbar button, .topbar .top-brand').forEach(el => {
            const r = el.getBoundingClientRect();
            if (r.width && r.height && (r.left < -1 || r.right > vw + 1)) bad.push((el.dataset.action || el.className) + ':' + Math.round(r.left) + '-' + Math.round(r.right));
          });
          // 상단바 요소끼리 겹침
          const t = [...document.querySelectorAll('.topbar .top-brand, .topbar .top-right > *')].filter(e => e.offsetParent).map(e => e.getBoundingClientRect());
          let overlap = 0;
          for (let i = 0; i < t.length; i++) for (let j = i + 1; j < t.length; j++) {
            const a = t[i], b = t[j];
            if (a.left < b.right - 1 && b.left < a.right - 1 && a.top < b.bottom - 1 && b.top < a.bottom - 1) overlap++;
          }
          return { overflow: document.documentElement.scrollWidth - vw, bad, overlap };
        }''')
        check('B-390 직원화면: 가로 넘침 없음', m2['overflow'] <= 1, m2['overflow'])
        check('B-390 직원화면: 버튼 화면 밖 없음', len(m2['bad']) == 0, m2['bad'][:6])
        check('B-390 직원화면: 상단바 겹침 없음', m2['overlap'] == 0, m2['overlap'])
        await B2.wait_for_timeout(500)
        await shot(B2, '11-employee-mobile-reopen.png', full=True)
        await ctxB.close()   # 메모리 절약(다음 컨텍스트를 위해 모바일 컨텍스트 정리)

        print('\n=== 8. 매장 코드만으로 직원 입장(새 폰 C) ===')
        ctxC = await b.new_context(viewport={'width': 390, 'height': 844}, device_scale_factor=2, is_mobile=True, has_touch=True,
                                   locale='ko-KR', timezone_id='Asia/Seoul',
                                   user_agent='Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36')
        C = await ctxC.new_page()
        wire(C, 'C')
        await C.goto(BASE, wait_until='load')
        await C.wait_for_selector('.empty-actions [data-action="emp-entry"]')
        await C.click('.empty-actions [data-action="emp-entry"]')
        await C.wait_for_selector('#joinCode')
        await C.fill('#joinCode', code.lower())
        await C.click('#btnJoinGo')
        await C.wait_for_selector('.pick-emp', timeout=30000)
        check('매장 코드 입장: 매장 이름·직원 목록 표시', STORE_NAME in (await C.inner_text('#view')) and EMP_NAME in (await C.inner_text('#view')))
        await shot(C, '12-employee-code-picker.png', full=True)
        await C.click('.pick-emp:has-text("%s")' % EMP_NAME)
        await C.wait_for_selector('.pin-gate')
        await C.fill('#empPinInput', '1357'); await C.click('[data-action="emp-pin-ok"]')
        await C.wait_for_selector('.emp-hero', timeout=15000)
        check('매장 코드 입장 → 이름 선택 → PIN → 직원 화면', EMP_NAME in (await C.inner_text('#view')) and '이번 달 출퇴근 기록' in (await C.inner_text('#view')))
        check('새 폰 C도 실시간 직원 화면(오늘 출근 기록 수신)', await C.locator('.emp-rec-row').count() >= 1 and '근무중' in (await C.inner_text('#view')))
        await shot(C, '13-employee-code-joined.png', full=True)

        print('\n=== 9. 콘솔/페이지 오류 ===')
        errs = [e for e in res['errors']]
        print('  errors:', json.dumps(errs, ensure_ascii=False)[:1500])
        check('콘솔·페이지 오류 0건', len(errs) == 0, errs[:3])
        await b.close()

    ok = all(c['ok'] for c in res['checks'])
    with open(os.path.join(OUT, 'result.json'), 'w', encoding='utf-8') as f:
        json.dump(res, f, ensure_ascii=False, indent=1)
    print('\n결과:', sum(1 for c in res['checks'] if c['ok']), '/', len(res['checks']), 'OK · store', res['storeCode'])
    sys.exit(0 if ok else 1)

asyncio.run(main())
