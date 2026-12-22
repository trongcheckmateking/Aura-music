"""Exercise the personal web interface against a real Worker with local D1 only."""
import os
import subprocess
from playwright.sync_api import expect, sync_playwright

origin = "http://127.0.0.1:8764"
server = subprocess.Popen(
    ["node", "--import", "./scripts/sites-env.mjs", "tests/browser-server.mjs", "--personal"],
    stdout=subprocess.PIPE, text=True,
)
try:
    assert "Fixture ready" in server.stdout.readline()
    with sync_playwright() as engine:
        browser = engine.chromium.launch(executable_path=os.getenv("CHROME") or None, headless=True)
        ctx = browser.new_context(viewport={"width": 390, "height": 844}, is_mobile=True, has_touch=True,
                                  reduced_motion="reduce")
        page = ctx.new_page()
        errors = []
        page.on("pageerror", lambda e: errors.append(str(e)))
        def button(name):
            return page.get_by_role("button", name=name, exact=True)
        dialog = page.get_by_role("dialog")
        page.goto(origin + "/ca-nhan?resubmit=1")
        expect(button("Kết nối Android")).to_be_visible()
        expect(button("Đăng nhạc")).to_have_count(0)
        expect(dialog).to_have_count(0)
        button("Sửa hồ sơ").tap()
        expect(dialog.get_by_label("Tên hiển thị")).to_be_visible()
        expect(dialog.locator("input[type=file]")).to_have_count(0)
        dialog.get_by_role("button", name="Đóng", exact=True).tap()
        button("Kết nối Android").tap()
        expect(dialog.get_by_role("checkbox")).to_have_count(0)
        expect(button("Tạo mã kết nối")).to_be_visible()
        dialog.get_by_role("button", name="Đóng", exact=True).tap()
        page.goto(origin + "/bai/aura-0")
        expect(button("Thêm vào danh sách")).to_be_visible()
        button("Thêm vào danh sách").tap()
        dialog.get_by_label("Tên danh sách").fill("Đi học")
        button("Tạo và thêm").tap()
        expect(dialog).not_to_be_visible()
        lists = page.request.get(origin+"/api/playlists").json()
        assert len(lists) == 1
        assert page.request.get(origin+"/api/playlists/"+lists[0]["id"]).json()["songs"][0]["id"] == "aura-0"
        button("Phát ngay").tap()
        expect(page.locator("footer").get_by_role("button", name="Tạm dừng", exact=True)).to_be_visible()
        page.wait_for_function("Array.from(document.querySelectorAll('audio')).some(a=>a.currentTime>0)")
        page.set_extra_http_headers({"x-test-guest":"1"})
        page.goto(origin+"/ca-nhan")
        expect(button("Đăng ký hoặc đăng nhập")).to_be_enabled()
        expect(button("Đăng nhạc")).to_have_count(0)
        assert not errors, errors
        browser.close()
        print("PASS personal D1 mobile profile, pairing, playlist, playback and guest access")
finally:
    server.terminate()
    server.wait(timeout=15)
