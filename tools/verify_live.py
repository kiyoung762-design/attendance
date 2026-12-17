"""출퇴근부 라이브 검수 — 배포된 GitHub Pages에서 실제 동작·오류 0건 확인."""
import asyncio, os, json, sys
OUT = '/workspace/downloads/attendance'
URL = 'https://kiyoung762-design.github.io/attendance/'
os.makedirs(OUT, exist_ok=True)

async def main():
    from playwright.async_api import async_playwright
    errs, failed = [], []
    async with async_playwright() as p:
        b = await p.chromium.launch(args=['--no-sandbox'])
        ctx = await b.new_context(viewport={'width': 390, 'height': 844}, device_scale_factor=3,
                                  is_mobile=True, has_touch=True, timezone_id='Asia/Seoul', locale='ko-KR')
        page = await ctx.new_page()
        page.on('console', lambda m: errs.append((m.type, m.text)) if m.type == 'error' else None)
        page.on('pageerror', lambda e: errs.append(('pageerror', str(e))))
        page.on('response', lambda r: failed.append((r.status, r.url)) if r.status >= 400 else None)
        r = await page.goto(URL, wait_until='load')
        print('status', r.status if r else None)
        await page.wait_for_timeout(500)
        print('title', await page.title())
        # 자산 상태
        assets = await page.evaluate('''async () => {
          const list = ['css/app.css?v=1','js/xlsx.js?v=1','js/app.js?v=1','manifest.json','sw.js','icons/icon-192.png','icons/icon-512.png','icons/icon-192-maskable.png','icons/apple-touch-icon.png'];
          const out = {};
          for (const a of list) { const r = await fetch(a); out[a] = r.status; }
          return out;
        }''')
        print('assets', json.dumps(assets, ensure_ascii=False))
        # 데모 → 메인 화면
        await page.click('[data-action="demo-load"]')
        await page.wait_for_timeout(400)
        chips = await page.locator('.emp-chip').count()
        print('emp chips after demo:', chips)
        chip = page.locator('.emp-chip', has_text='이하늘')
        if await chip.count():
            await chip.click(); await page.wait_for_timeout(400)
        await page.screenshot(path=os.path.join(OUT, 'live-01-main.png'))
        # 시계·출퇴근 버튼 존재 확인
        has_clock = await page.locator('#heroClock').count()
        btns = await page.evaluate('''() => Array.from(document.querySelectorAll('.btn-clock')).map(b => b.innerText.trim())''')
        print('clock:', has_clock, 'clock buttons:', btns)
        cs_items = await page.locator('.clock-sched .cs-item').count()
        print('sched cs-item count (v2 check):', cs_items)
        await page.screenshot(path=os.path.join(OUT, 'live2-01-main.png'))
        # 직원 추가(김서연) 출근 테스트
        await page.click('.emp-chip:has-text("김서연")'); await page.wait_for_timeout(200)
        if await page.locator('[data-action="clock-in"]').count():
            await page.click('[data-action="clock-in"]'); await page.wait_for_timeout(200)
            ok = await page.locator('[data-action="clock-out"]').count()
            print('clock-in works:', bool(ok))
            # 기록 삭제로 원복
            await page.locator('.clock-status-line .link-btn').click(); await page.wait_for_timeout(200)
            await page.click('[data-action="day-delete"]'); await page.wait_for_timeout(150)
            await page.click('[data-action="confirm-ok"]'); await page.wait_for_timeout(200)
        # 급여 화면
        await page.click('.nav-btn[data-tab="payroll"]'); await page.wait_for_timeout(300)
        await page.locator('[data-action="pay-expand"]').first.click(); await page.wait_for_timeout(300)
        await page.screenshot(path=os.path.join(OUT, 'live-02-payroll.png'))
        await page.screenshot(path=os.path.join(OUT, 'live2-02-payroll.png'))
        txt = await page.inner_text('#view')
        print('payroll has 실수령액/국민연금:', ('실수령액' in txt) and ('국민연금' in txt))
        # 달력
        await page.click('.nav-btn[data-tab="records"]'); await page.wait_for_timeout(250)
        await page.click('[data-action="records-view"][data-val="calendar"]'); await page.wait_for_timeout(300)
        await page.screenshot(path=os.path.join(OUT, 'live-03-calendar.png'))
        # 서비스워커
        sw = await page.evaluate("async () => { try { const r = await navigator.serviceWorker.ready; return !!r.active; } catch (e) { return 'err:' + e; } }")
        print('service worker active:', sw)
        # console/manifest
        man = await page.evaluate("async () => (await (await fetch('manifest.json')).json()).name")
        print('manifest name:', man)
        print('console errors:', json.dumps(errs, ensure_ascii=False))
        print('http >=400:', json.dumps(failed, ensure_ascii=False))
        await b.close()
    bad = len(errs) + len([f for f in failed if 'favicon' not in f[1]])
    sys.exit(1 if bad else 0)

asyncio.run(main())
