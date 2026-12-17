"""출퇴근부 검수 — 기능 테스트 + 390×844 / 1280×800 스크린샷."""
import asyncio, threading, functools, os, json, sys, datetime
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler

ROOT = '/workspace/attendance'
OUT = '/workspace/downloads/attendance'
PORT = 8139
URL = f'http://127.0.0.1:{PORT}/'
os.makedirs(OUT, exist_ok=True)

class Quiet(SimpleHTTPRequestHandler):
    def log_message(self, *a): pass

def serve():
    h = functools.partial(Quiet, directory=ROOT)
    srv = ThreadingHTTPServer(('127.0.0.1', PORT), h)
    srv.serve_forever()

results = {'checks': [], 'errors': []}
def check(name, cond, extra=''):
    results['checks'].append({'name': name, 'ok': bool(cond), 'extra': str(extra)[:300]})
    print(('  OK  ' if cond else ' FAIL ') + name + ((' — ' + str(extra)[:200]) if extra else ''))

def wire(page, bag):
    page.on('console', lambda m: bag.append(('console.' + m.type, m.text)) if m.type == 'error' else None)
    page.on('pageerror', lambda e: bag.append(('pageerror', str(e))))
    page.on('requestfailed', lambda r: bag.append(('requestfailed', r.url, str(r.failure))))

TODAY_JS = "(() => { const d = new Date(); return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0'); })()"

def load_xlsx(path):
    from openpyxl import load_workbook
    wb = load_workbook(path)
    out = {}
    for ws in wb.worksheets:
        rows = [[c.value for c in r] for r in ws.iter_rows()]
        out[ws.title] = rows
    return out

async def functional(browser):
    print('\n=== 기능 검수 (390×844) ===')
    errors = []
    ctx = await browser.new_context(viewport={'width': 390, 'height': 844}, device_scale_factor=2,
                                    is_mobile=True, has_touch=True, timezone_id='Asia/Seoul', locale='ko-KR',
                                    accept_downloads=True)
    page = await ctx.new_page()
    wire(page, errors)
    await page.goto(URL, wait_until='load')
    await page.wait_for_timeout(300)

    check('첫 화면: 온보딩(직원 없음)', await page.locator('.empty').count() == 1)
    check('첫 화면: 타이틀', '출퇴근부' in (await page.title()))
    await page.click('[data-action="demo-load"]')
    await page.wait_for_timeout(250)
    db = await page.evaluate('() => JSON.parse(JSON.stringify(window.__attendance.db))')
    check('샘플 직원 3명', len(db['employees']) == 3, [e['name'] for e in db['employees']])
    check('샘플 기록 시드', len(db['records']) > 20, len(db['records']))
    check('샘플 휴가 5건', len(db['leaves']) == 5, len(db['leaves']))
    today = await page.evaluate(TODAY_JS)
    print('  today:', today)

    # ── 홈: 출근 → 외출 → 복귀 → 퇴근 → 삭제
    await page.click('.emp-chip:has-text("김서연")')
    await page.wait_for_timeout(120)
    check('홈: 직원 선택 후 출근 버튼', await page.locator('[data-action="clock-in"]').count() == 1)
    await page.click('[data-action="clock-in"]')
    await page.wait_for_timeout(120)
    rec = await page.evaluate("(t) => window.__attendance.db.records['e_kimsy|' + t]", today)
    check('출근 기록 저장', rec and rec.get('in'), rec)
    check('홈: 근무중 상태 + 외출/퇴근 버튼', await page.locator('[data-action="clock-out"]').count() == 1 and await page.locator('[data-action="clock-away"]').count() == 1)
    await page.click('[data-action="clock-away"]')
    await page.wait_for_timeout(120)
    rec = await page.evaluate("(t) => window.__attendance.db.records['e_kimsy|' + t]", today)
    check('외출 기록', rec and len(rec.get('outings', [])) == 1 and rec['outings'][0]['in'] is None, rec and rec.get('outings'))
    check('홈: 외출중이면 복귀 버튼', await page.locator('[data-action="clock-back"]').count() == 1)
    await page.click('[data-action="clock-back"]')
    await page.wait_for_timeout(120)
    rec = await page.evaluate("(t) => window.__attendance.db.records['e_kimsy|' + t]", today)
    check('복귀 기록', rec and rec['outings'][0]['in'], rec and rec.get('outings'))
    await page.click('[data-action="clock-out"]')
    await page.wait_for_timeout(120)
    rec = await page.evaluate("(t) => window.__attendance.db.records['e_kimsy|' + t]", today)
    check('퇴근 기록', rec and rec.get('out'), rec)
    check('홈: 근무 완료 표시', await page.locator('.clock-done').count() == 1)

    # 하루 기록 수정 모달 → 삭제
    await page.click('.clock-done .link-btn')
    await page.wait_for_timeout(150)
    check('하루 기록 모달 열림', await page.locator('#deIn').count() == 1 and await page.locator('#deOut').count() == 1)
    # 외출 추가 UI
    n_outings_before = await page.locator('#deOutings .de-outing').count()
    await page.click('[data-action="de-add-outing"]')
    n_outings_after = await page.locator('#deOutings .de-outing').count()
    check('모달: 외출 줄 추가', n_outings_after == n_outings_before + 1)
    await page.locator('#deOutings .de-outing').last.locator('[data-action="de-del-outing"]').click()
    await page.click('[data-action="day-delete"]')
    await page.wait_for_timeout(120)
    await page.click('[data-action="confirm-ok"]')
    await page.wait_for_timeout(150)
    rec = await page.evaluate("(t) => window.__attendance.db.records['e_kimsy|' + t]", today)
    check('하루 기록 삭제', rec is None)

    # ── 출퇴근부
    await page.click('.nav-btn[data-tab="records"]')
    await page.wait_for_timeout(200)
    txt = await page.inner_text('#view')
    check('출퇴근부: 일간 표 렌더', '일간 출퇴근부' in txt and '실근무' in txt)
    check('일간 표: 직원 3명 행', await page.locator('table.sheet tbody tr').count() == 3, await page.locator('table.sheet tbody tr').count())
    ov = await page.evaluate('() => [document.documentElement.scrollWidth, window.innerWidth]')
    check('390px 가로 넘침 없음 (일간)', ov[0] <= ov[1] + 1, ov)
    # 날짜 이동
    await page.click('[data-action="rec-day-prev"]')
    await page.wait_for_timeout(120)
    txt2 = await page.inner_text('#view')
    check('이전 날 이동', '12월 17일' in txt2 or '12월 17' in txt2 or ('어제' in txt2), txt2[:60])
    await page.click('[data-action="rec-today"]')
    await page.wait_for_timeout(120)
    # 월간 달력
    await page.click('[data-action="records-view"][data-val="calendar"]')
    await page.wait_for_timeout(200)
    check('월간 달력 셀 렌더', await page.locator('.cal-grid .cal-cell').count() >= 28, await page.locator('.cal-grid .cal-cell').count())
    ov = await page.evaluate('() => [document.documentElement.scrollWidth, window.innerWidth]')
    check('390px 가로 넘침 없음 (달력)', ov[0] <= ov[1] + 1, ov)
    await page.screenshot(path=os.path.join(OUT, 'extra-mobile-calendar-all.png'))
    # 직원 필터
    await page.select_option('#recFilter', 'e_kimsy')
    await page.wait_for_timeout(200)
    check('달력 직원 필터: 김서연 월간 요약', '김서연 월간 요약' in await page.inner_text('#view'))
    await page.screenshot(path=os.path.join(OUT, 'extra-mobile-calendar-emp.png'))
    # 셀 클릭 → 일간 이동
    await page.click('.cal-cell[data-date="' + today[:8] + '15"]')
    await page.wait_for_timeout(180)
    check('달력 셀 클릭 → 일간 출퇴근부 이동', '12월 15일' in await page.inner_text('#view'))
    await page.select_option('#recFilter', 'all')
    await page.wait_for_timeout(150)

    # 달력 월 이동
    await page.click('[data-action="records-view"][data-val="calendar"]')
    await page.wait_for_timeout(120)
    await page.click('[data-action="rec-month-prev"]')
    await page.wait_for_timeout(120)
    check('달력 이전 달 이동', '2026년 11월' in await page.inner_text('#view'))
    await page.click('[data-action="rec-month-next"]')
    await page.wait_for_timeout(120)

    # 출퇴근부 엑셀
    async with page.expect_download() as dl:
        await page.click('[data-action="export-attendance-xlsx"]')
    d = await dl.value
    att_xlsx = os.path.join(OUT, 'test-attendance.xlsx')
    await d.save_as(att_xlsx)
    print('  attendance xlsx:', d.suggested_filename)
    sheets = load_xlsx(att_xlsx)
    check('출퇴근부 xlsx 시트 2개', list(sheets.keys()) == ['출퇴근부', '월간요약'], list(sheets.keys()))
    a_rows = sheets['출퇴근부']
    check('출퇴근부 xlsx 헤더', a_rows[0][:6] == ['날짜', '요일', '직원', '직급/파트', '출근', '퇴근'], a_rows[0][:6])
    check('출퇴근부 xlsx 데이터 행', len(a_rows) > 20, len(a_rows))
    print('   sample row:', a_rows[1])
    print('   summary rows:', sheets['월간요약'][1:4])

    # 출퇴근부 인쇄
    await page.evaluate('() => { window.print = () => { window.__printCount = (window.__printCount || 0) + 1; }; }')
    await page.click('[data-action="print-attendance"]')
    await page.wait_for_timeout(250)
    pc = await page.evaluate('() => window.__printCount')
    check('출퇴근부 인쇄 호출', pc == 1, pc)
    check('인쇄 영역에 출퇴근부 생성', await page.locator('#printArea .doc .doc-sheet-table').count() >= 1)

    # ── 급여
    await page.click('.nav-btn[data-tab="payroll"]')
    await page.wait_for_timeout(200)
    txt = await page.inner_text('#view')
    check('급여: 요약·카드 렌더', '급여 합계' in txt and '실수령 합계' in txt and '국민연금' in txt)
    check('급여: 직원 카드 3개', await page.locator('.pay-card').count() == 3, await page.locator('.pay-card').count())
    net0 = await page.locator('.pay-stats .stat-card.accent-navy .stat-value').inner_text()
    # 토글: 미사용 연차수당
    await page.click('[data-action="pay-toggle"][data-key="unusedLeave"]')
    await page.wait_for_timeout(150)
    net1 = await page.locator('.pay-stats .stat-card.accent-navy .stat-value').inner_text()
    check('급여: 연차수당 포함 토글 → 실수령 합계 증가', net1 != net0, f'{net0} → {net1}')
    await page.click('[data-action="pay-toggle"][data-key="unusedLeave"]')
    await page.wait_for_timeout(150)
    # 토글: 4대보험
    await page.click('[data-action="pay-toggle"][data-key="insurance"]')
    await page.wait_for_timeout(150)
    net2 = await page.locator('.pay-stats .stat-card.accent-navy .stat-value').inner_text()
    check('급여: 4대보험 공제 끄기 → 실수령 증가', net2 != net0, f'{net0} → {net2}')
    await page.click('[data-action="pay-toggle"][data-key="insurance"]')
    await page.wait_for_timeout(150)
    # 상세 펼침
    await page.locator('[data-action="pay-expand"]').first.click()
    await page.wait_for_timeout(150)
    check('급여: 상세 내역 펼침', await page.locator('.pay-detail').count() == 1)
    dtxt = await page.locator('.pay-detail').inner_text()
    check('급여: 상세에 기본급·공제·실수령액', '기본급' in dtxt and '국민연금' in dtxt and '실수령액' in dtxt)
    ov = await page.evaluate('() => [document.documentElement.scrollWidth, window.innerWidth]')
    check('390px 가로 넘침 없음 (급여)', ov[0] <= ov[1] + 1, ov)

    # 명세서 모달
    await page.locator('[data-action="payslip"]').first.click()
    await page.wait_for_timeout(200)
    modal_txt = await page.locator('.modal-print').inner_text()
    check('급여명세서 미리보기', '급여명세서' in modal_txt and '실수령액' in modal_txt and '지급 내역' in modal_txt and '공제 내역' in modal_txt)
    pc_before = await page.evaluate('() => window.__printCount')
    await page.click('[data-action="print-current"]')
    await page.wait_for_timeout(250)
    pc_after = await page.evaluate('() => window.__printCount')
    check('명세서 인쇄 호출', pc_after == pc_before + 1, pc_after)
    await page.locator('.modal-print [data-action="modal-close"]').first.click()
    await page.wait_for_timeout(120)

    # 전체 명세서 인쇄
    await page.click('[data-action="print-all-payslips"]')
    await page.wait_for_timeout(250)
    docs = await page.locator('#printArea .doc').count()
    check('전체 명세서 인쇄: 직원 3명분', docs == 3, docs)

    # 급여대장 엑셀
    async with page.expect_download() as dl:
        await page.click('[data-action="export-payroll-xlsx"]')
    d = await dl.value
    pay_xlsx = os.path.join(OUT, 'test-payroll.xlsx')
    await d.save_as(pay_xlsx)
    print('  payroll xlsx:', d.suggested_filename)
    ps = load_xlsx(pay_xlsx)
    check('급여대장 xlsx 시트 2개', list(ps.keys()) == ['급여대장', '근무요약'], list(ps.keys()))
    pr = ps['급여대장']
    check('급여대장 헤더', pr[0][:4] == ['직원', '직급/파트', '고용형태', '기본급'], pr[0][:4])
    check('급여대장 직원 3명 + 합계', len(pr) == 5, len(pr))
    for row in pr[1:]:
        print('   ', row[:10], '... net', row[-1])

    # ── 연차
    await page.click('.nav-btn[data-tab="leave"]')
    await page.wait_for_timeout(200)
    check('연차: 현황 카드 3개', await page.locator('.leave-sum-card').count() == 3)
    check('연차: 기록 목록', await page.locator('.leave-item').count() == 5, await page.locator('.leave-item').count())
    ov = await page.evaluate('() => [document.documentElement.scrollWidth, window.innerWidth]')
    check('390px 가로 넘침 없음 (연차)', ov[0] <= ov[1] + 1, ov)
    await page.click('[data-action="leave-apply"]')
    await page.wait_for_timeout(150)
    future = (datetime.date.today() + datetime.timedelta(days=12)).isoformat()
    await page.select_option('#lvEmp', 'e_leeh')
    await page.select_option('#lvType', 'annual')
    await page.fill('#lvStart', future)
    await page.dispatch_event('#lvStart', 'change')
    await page.fill('#lvEnd', future)
    await page.fill('#lvMemo', '검수 테스트')
    await page.click('#lvApprove')   # 승인 대기로
    await page.click('[data-action="leave-save"]')
    await page.wait_for_timeout(200)
    db = await page.evaluate('() => JSON.parse(JSON.stringify(window.__attendance.db))')
    new_lv = [l for l in db['leaves'] if l.get('memo') == '검수 테스트']
    check('연차 신청 등록(대기)', len(new_lv) == 1 and new_lv[0]['status'] == 'pending', new_lv)
    await page.wait_for_timeout(100)
    item = page.locator('.leave-item', has_text='검수 테스트')
    check('연차 목록에 신규 항목', await item.count() == 1)
    await item.locator('[data-action="leave-status"][data-val="approved"]').click()
    await page.wait_for_timeout(150)
    db = await page.evaluate('() => JSON.parse(JSON.stringify(window.__attendance.db))')
    st = [l['status'] for l in db['leaves'] if l.get('memo') == '검수 테스트'][0]
    check('연차 승인 처리', st == 'approved', st)
    # 반차: 종료일 비활성화
    await page.click('[data-action="leave-apply"]')
    await page.wait_for_timeout(120)
    await page.select_option('#lvType', 'half_pm')
    await page.dispatch_event('#lvType', 'change')
    check('반차 선택 시 종료일 비활성', await page.locator('#lvEnd').is_disabled())
    await page.locator('.modal [data-action="modal-close"]').first.click()
    await page.wait_for_timeout(100)
    # 삭제
    await page.locator('.leave-item', has_text='검수 테스트').locator('[data-action="leave-delete"]').click()
    await page.wait_for_timeout(120)
    await page.click('[data-action="confirm-ok"]')
    await page.wait_for_timeout(150)
    db = await page.evaluate('() => JSON.parse(JSON.stringify(window.__attendance.db))')
    check('휴가 삭제', len(db['leaves']) == 5, len(db['leaves']))

    # ── 직원
    await page.click('.nav-btn[data-tab="employees"]')
    await page.wait_for_timeout(200)
    check('직원: 카드 3개', await page.locator('.emp-card').count() == 3)
    await page.click('[data-action="emp-add"]')
    await page.wait_for_timeout(150)
    await page.fill('#efName', '테스트직원')
    await page.fill('#efRole', '알바')
    await page.fill('#efHourly', '11000')
    await page.fill('#efStart', '10:00')
    await page.dispatch_event('#efStart', 'change')
    await page.fill('#efEnd', '15:00')
    await page.dispatch_event('#efEnd', 'change')
    hint = await page.inner_text('#efDailyHint')
    check('직원 폼: 1일 소정근로 안내', '4시간' in hint or '5시간' in hint, hint)
    # 월급제 전환 UI
    await page.click('[data-action="ef-paytype"][data-val="monthly"]')
    check('직원 폼: 월급제 필드 전환', await page.locator('#efMonthlyBox').is_visible() and not await page.locator('#efHourlyBox').is_visible())
    await page.click('[data-action="ef-paytype"][data-val="hourly"]')
    await page.click('[data-action="emp-save"]')
    await page.wait_for_timeout(200)
    db = await page.evaluate('() => JSON.parse(JSON.stringify(window.__attendance.db))')
    check('직원 등록', len(db['employees']) == 4 and db['employees'][3]['name'] == '테스트직원', len(db['employees']))
    new_emp = db['employees'][3]
    check('직원 등록 값 저장', new_emp['hourlyRate'] == 11000 and new_emp['workStart'] == '10:00' and new_emp['workEnd'] == '15:00' and new_emp['workDays'] == [1, 2, 3, 4, 5], new_emp)
    await page.locator('.emp-card', has_text='테스트직원').locator('[data-action="emp-edit"]').click()
    await page.wait_for_timeout(150)
    await page.fill('#efName', '테스트직원2')
    await page.click('[data-action="emp-save"]')
    await page.wait_for_timeout(150)
    db = await page.evaluate('() => JSON.parse(JSON.stringify(window.__attendance.db))')
    check('직원 수정', db['employees'][3]['name'] == '테스트직원2')
    await page.locator('.emp-card', has_text='테스트직원2').locator('[data-action="emp-delete"]').click()
    await page.wait_for_timeout(120)
    await page.click('[data-action="confirm-ok"]')
    await page.wait_for_timeout(150)
    db = await page.evaluate('() => JSON.parse(JSON.stringify(window.__attendance.db))')
    check('직원 삭제', len(db['employees']) == 3, len(db['employees']))

    # ── 설정 · 백업
    await page.click('#btnSettings')
    await page.wait_for_timeout(150)
    await page.fill('#stCompany', '테스트상호')
    await page.click('[data-action="settings-save"]')
    await page.wait_for_timeout(150)
    sub = await page.inner_text('#topCompanySub')
    check('설정 저장: 상호 반영', sub == '테스트상호', sub)
    await page.click('#btnSettings')
    await page.wait_for_timeout(150)
    await page.fill('#stPension', '5')
    await page.click('[data-action="rates-default"]')
    await page.wait_for_timeout(100)
    check('요율 기본값 버튼', await page.locator('#stPension').input_value() == '4.75')
    async with page.expect_download() as dl:
        await page.click('[data-action="backup-export"]')
    d = await dl.value
    backup = os.path.join(OUT, 'test-backup.json')
    await d.save_as(backup)
    bj = json.load(open(backup, encoding='utf-8'))
    check('JSON 백업 내용', len(bj['employees']) == 3 and bj['settings']['companyName'] == '테스트상호' and len(bj['records']) > 20, d.suggested_filename)
    await page.fill('#stCompany', '다른상호')
    await page.click('[data-action="settings-save"]')
    await page.wait_for_timeout(120)
    check('상호 변경 저장', (await page.inner_text('#topCompanySub')) == '다른상호')
    await page.click('#btnSettings')
    await page.wait_for_timeout(150)
    await page.set_input_files('#restoreFile', backup)
    await page.wait_for_timeout(250)
    check('복원 확인 대화상자', '백업' in await page.locator('.modal-title').inner_text())
    await page.click('[data-action="confirm-ok"]')
    await page.wait_for_timeout(250)
    check('JSON 백업 복원: 상호 되돌아옴', (await page.inner_text('#topCompanySub')) == '테스트상호', await page.inner_text('#topCompanySub'))
    db = await page.evaluate('() => JSON.parse(JSON.stringify(window.__attendance.db))')
    check('복원 후 직원·기록 유지', len(db['employees']) == 3 and len(db['records']) > 20)

    # 새로고침 후 데이터 유지 (localStorage)
    await page.reload(wait_until='load')
    await page.wait_for_timeout(300)
    db = await page.evaluate('() => JSON.parse(JSON.stringify(window.__attendance.db))')
    check('새로고침 후 데이터 유지', len(db['employees']) == 3 and db['settings']['companyName'] == '테스트상호')

    # 서비스 워커
    sw = await page.evaluate("async () => { try { const r = await navigator.serviceWorker.ready; return !!r.active; } catch(e) { return 'err:' + e; } }")
    check('서비스 워커 활성', sw is True, sw)

    # ── 전체 초기화
    await page.click('#btnSettings')
    await page.wait_for_timeout(150)
    await page.click('[data-action="reset-all"]')
    await page.wait_for_timeout(120)
    await page.click('[data-action="confirm-ok"]')
    await page.wait_for_timeout(200)
    check('전체 초기화 → 온보딩', await page.locator('.empty').count() == 1)
    db = await page.evaluate('() => JSON.parse(JSON.stringify(window.__attendance.db))')
    check('초기화 후 데이터 없음', len(db['employees']) == 0 and len(db['records']) == 0)

    results['errors'] = errors
    print('  console/page errors:', json.dumps(errors, ensure_ascii=False))
    check('콘솔·페이지 오류 0건', len(errors) == 0, errors)
    await ctx.close()

async def screenshots_mobile(browser):
    print('\n=== 스크린샷 (390×844) ===')
    errors = []
    ctx = await browser.new_context(viewport={'width': 390, 'height': 844}, device_scale_factor=3,
                                    is_mobile=True, has_touch=True, timezone_id='Asia/Seoul', locale='ko-KR')
    page = await ctx.new_page()
    wire(page, errors)
    await page.goto(URL, wait_until='load')
    await page.wait_for_timeout(400)
    # 온보딩 스크린샷
    await page.screenshot(path=os.path.join(OUT, 'extra-mobile-onboarding.png'))
    await page.click('[data-action="demo-load"]')
    await page.wait_for_timeout(350)
    # 오늘 근무중인 직원 선택 (이하늘: 06:00~14:00)
    chip = page.locator('.emp-chip', has_text='이하늘')
    if await chip.count():
        await chip.click()
        await page.wait_for_timeout(400)
    await page.screenshot(path=os.path.join(OUT, '01-main.png'))

    # 출퇴근부(일간) & 달력
    await page.click('.nav-btn[data-tab="records"]')
    await page.wait_for_timeout(250)
    await page.screenshot(path=os.path.join(OUT, 'extra-mobile-daily.png'))
    await page.click('[data-action="records-view"][data-val="calendar"]')
    await page.wait_for_timeout(250)
    await page.screenshot(path=os.path.join(OUT, 'extra-mobile-calendar.png'), full_page=True)

    # 급여
    await page.click('.nav-btn[data-tab="payroll"]')
    await page.wait_for_timeout(250)
    await page.locator('[data-action="pay-expand"]').first.click()
    await page.wait_for_timeout(250)
    await page.screenshot(path=os.path.join(OUT, '02-payroll.png'))
    await page.screenshot(path=os.path.join(OUT, 'extra-mobile-payroll-full.png'), full_page=True)

    # 명세서 미리보기
    await page.locator('[data-action="payslip"]').first.click()
    await page.wait_for_timeout(300)
    await page.screenshot(path=os.path.join(OUT, 'extra-mobile-payslip.png'))
    # 인쇄 스타일 확인 (인쇄 미리보기)
    await page.evaluate('() => { window.print = () => {}; }')
    await page.click('[data-action="print-current"]')
    await page.wait_for_timeout(300)
    await page.emulate_media(media='print')
    await page.screenshot(path=os.path.join(OUT, 'extra-print-payslip.png'))
    await page.emulate_media(media='screen')
    await page.locator('.modal-print [data-action="modal-close"]').first.click()
    await page.wait_for_timeout(150)

    # 연차
    await page.click('.nav-btn[data-tab="leave"]')
    await page.wait_for_timeout(250)
    await page.screenshot(path=os.path.join(OUT, 'extra-mobile-leave.png'))
    await page.click('[data-action="leave-apply"]')
    await page.wait_for_timeout(250)
    await page.screenshot(path=os.path.join(OUT, 'extra-mobile-leave-modal.png'))
    await page.locator('.modal [data-action="modal-close"]').first.click()
    await page.wait_for_timeout(150)

    # 직원
    await page.click('.nav-btn[data-tab="employees"]')
    await page.wait_for_timeout(250)
    await page.screenshot(path=os.path.join(OUT, 'extra-mobile-employees.png'))
    await page.click('[data-action="emp-edit"]')
    await page.wait_for_timeout(250)
    await page.screenshot(path=os.path.join(OUT, 'extra-mobile-emp-modal.png'))
    await page.locator('.modal [data-action="modal-close"]').first.click()
    await page.wait_for_timeout(150)

    # 설정
    await page.click('#btnSettings')
    await page.wait_for_timeout(250)
    await page.screenshot(path=os.path.join(OUT, 'extra-mobile-settings.png'))
    await page.locator('.modal [data-action="modal-close"]').first.click()

    # 홈 다시 → 출퇴근부 인쇄 미리보기
    await page.click('.nav-btn[data-tab="records"]')
    await page.wait_for_timeout(200)
    await page.evaluate('() => { window.print = () => {}; }')
    await page.click('[data-action="print-attendance"]')
    await page.wait_for_timeout(300)
    await page.emulate_media(media='print')
    await page.screenshot(path=os.path.join(OUT, 'extra-print-attendance.png'))
    await page.emulate_media(media='screen')

    print('  mobile screenshot errors:', json.dumps(errors, ensure_ascii=False))
    results['errors'] += errors
    await ctx.close()

async def screenshots_desktop(browser):
    print('\n=== 스크린샷 (1280×800) ===')
    errors = []
    ctx = await browser.new_context(viewport={'width': 1280, 'height': 800}, device_scale_factor=2,
                                    timezone_id='Asia/Seoul', locale='ko-KR')
    page = await ctx.new_page()
    wire(page, errors)
    await page.goto(URL, wait_until='load')
    await page.wait_for_timeout(300)
    await page.click('[data-action="demo-load"]')
    await page.wait_for_timeout(350)
    chip = page.locator('.emp-chip', has_text='이하늘')
    if await chip.count():
        await chip.click()
        await page.wait_for_timeout(300)
    await page.screenshot(path=os.path.join(OUT, 'extra-desktop-main.png'))
    ov = await page.evaluate('() => [document.documentElement.scrollWidth, window.innerWidth]')
    check('1280px 가로 넘침 없음 (홈)', ov[0] <= ov[1] + 1, ov)

    await page.click('.nav-btn[data-tab="records"]')
    await page.wait_for_timeout(250)
    await page.screenshot(path=os.path.join(OUT, 'extra-desktop-daily.png'))
    await page.click('[data-action="records-view"][data-val="calendar"]')
    await page.wait_for_timeout(250)
    await page.screenshot(path=os.path.join(OUT, 'extra-desktop-calendar.png'))
    ov = await page.evaluate('() => [document.documentElement.scrollWidth, window.innerWidth]')
    check('1280px 가로 넘침 없음 (달력)', ov[0] <= ov[1] + 1, ov)

    await page.click('.nav-btn[data-tab="payroll"]')
    await page.wait_for_timeout(250)
    await page.locator('[data-action="pay-expand"]').first.click()
    await page.wait_for_timeout(250)
    await page.screenshot(path=os.path.join(OUT, 'extra-desktop-payroll.png'))
    ov = await page.evaluate('() => [document.documentElement.scrollWidth, window.innerWidth]')
    check('1280px 가로 넘침 없음 (급여)', ov[0] <= ov[1] + 1, ov)

    await page.click('.nav-btn[data-tab="leave"]')
    await page.wait_for_timeout(250)
    await page.screenshot(path=os.path.join(OUT, 'extra-desktop-leave.png'))
    await page.click('.nav-btn[data-tab="employees"]')
    await page.wait_for_timeout(250)
    await page.screenshot(path=os.path.join(OUT, 'extra-desktop-employees.png'))

    print('  desktop screenshot errors:', json.dumps(errors, ensure_ascii=False))
    results['errors'] += errors
    await ctx.close()

async def main():
    threading.Thread(target=serve, daemon=True).start()
    from playwright.async_api import async_playwright
    async with async_playwright() as pw:
        browser = await pw.chromium.launch(args=['--no-sandbox'])
        await functional(browser)
        await screenshots_mobile(browser)
        await screenshots_desktop(browser)
        await browser.close()
    fails = [c for c in results['checks'] if not c['ok']]
    print('\n════════════════════════════════')
    print(f"TOTAL {len(results['checks'])} checks, PASS {len(results['checks']) - len(fails)}, FAIL {len(fails)}")
    for f in fails:
        print('  FAILED:', f['name'], '—', f['extra'][:300])
    print('errors total:', len(results['errors']))
    json.dump(results, open(os.path.join(OUT, 'verify-report.json'), 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
    sys.exit(1 if fails else 0)

asyncio.run(main())
