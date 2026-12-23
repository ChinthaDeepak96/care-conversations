"""Optional Playwright smoke test. Run from the project root."""
from shutil import which
import subprocess
import sys
import time
from urllib.request import urlopen

from playwright.sync_api import sync_playwright

url = 'http://127.0.0.1:49283'
with subprocess.Popen([sys.executable, 'serve.py', '--port', '49283'],
                      stderr=subprocess.DEVNULL) as server, sync_playwright() as p:
    try:
        for _ in range(40):
            if server.poll() is not None:
                raise RuntimeError('Test server exited')
            try:
                urlopen(url, timeout=1).close()
                break
            except OSError:
                time.sleep(.1)
        browser = p.chromium.launch(executable_path=which('chromium'))
        page = browser.new_page()
        errors = []
        page.on('pageerror', lambda error: errors.append(str(error)))
        page.goto(url)
        page.evaluate('document.fonts.ready')
        for w, h in [(320, 640), (390, 844), (768, 1024), (1280, 800), (1440, 900)]:
            page.set_viewport_size({'width': w, 'height': h})
            assert page.evaluate('document.body.scrollWidth <= innerWidth')
            assert page.locator('#mic').is_visible()
        page.click('.replay')
        page.wait_for_selector('#controls.playing')
        page.click('#sound')
        page.click('#guide')
        page.click('#info .primary')
        page.fill('#input', '<b>test</b> Can I help?')
        page.press('#input', 'Enter')
        assert not page.locator('.bubble b').count()
        assert page.locator('.bubble').last.inner_text().startswith('No shower')
        initial_height = page.locator('aside').bounding_box()['height']
        for _ in range(12):
            page.fill('#input', 'What worries you about a shower?')
            page.press('#input', 'Enter')
        assert page.locator('aside').bounding_box()['height'] == initial_height
        assert page.locator('#chat').evaluate('(el) => el.scrollTop > 0 && el.scrollHeight > el.clientHeight')
        assert page.locator('#mic').bounding_box()['y'] < 850
        page.click('#end')
        assert page.locator('#feedback h3').count() == 3
        page.click('#review')
        assert not page.locator('#mic').is_visible()
        page.click('#end')
        page.click('#again')
        page.wait_for_selector('#mic')
        page.fill('#input', 'I feel overwhelmed')
        page.click('#send')
        assert 'trainer' in page.inner_text('#summary')
        assert 'overwhelmed' not in page.inner_text('#chat')
        page.click('#review')
        assert page.locator('#feedback').is_visible()
        page.keyboard.press('Escape')
        assert not page.locator('#mic').is_visible()
        page.reload()
        page.click('#help')
        assert page.locator('#outcome').is_visible()
        assert not errors, errors
        print('Browser smoke test passed')
    finally:
        server.terminate()
