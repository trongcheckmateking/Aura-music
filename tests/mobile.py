"""Mobile end-to-end smoke test. Uses an isolated loopback Miniflare, never a live account."""
import os
import subprocess
from playwright.sync_api import sync_playwright, expect

origin = "http://127.0.0.1:8764"
server = subprocess.Popen(["node","--import","./scripts/sites-env.mjs","tests/browser-server.mjs"],
                          stdout=subprocess.PIPE, text=True)
try:
    assert "Fixture ready" in server.stdout.readline()
    with sync_playwright() as engine:
        browser = engine.chromium.launch(executable_path=os.getenv("CHROME") or None, headless=True)
        ctx = browser.new_context(viewport={"width":390,"height":844},is_mobile=True,has_touch=True,
                                  reduced_motion="reduce")
        page = ctx.new_page()
        page.set_default_timeout(6000)
        errors = []
        page.on("pageerror",lambda e: errors.append(str(e)))
        page.on("console",lambda e: print("console", e.text[:160]) if e.type=="error" else None)
        button=lambda name:page.get_by_role("button",name=name,exact=True)
        songs=page.request.get(origin+"/api/catalog").json()["songs"]
        song=songs[0]
        try:
            page.goto(origin+"/#song/"+song["id"])
            expect(page).to_have_url(origin+"/bai/"+song["id"])
            expect(page.get_by_role("heading",name=song["title"])).to_be_visible()
            expect(page.locator("header .userButton")).to_be_attached()
            button("Phát ngay").tap()
            expect(page.locator("footer").get_by_role("button",name="Tạm dừng",exact=True)).to_be_visible()
            button("Thêm vào danh sách").click()
            dialog=page.get_by_role("dialog")
            dialog.get_by_label("Tên danh sách").fill("Học bài")
            dialog.get_by_role("button",name="Tạo và thêm").click()
            expect(dialog).not_to_be_visible()
            page.wait_for_function("!!navigator.serviceWorker.controller", timeout=18000)
            button("Tải về").tap()
            expect(page.get_by_text("Đã lưu trên thiết bị này.",exact=False)).to_be_visible()
            page.locator("a[data-glass-tab]:visible").filter(has_text="Thư viện").first.click()
            expect(button("Học bài")).to_be_visible()
            button("Học bài").click()
            expect(button("Tải cả danh sách")).to_be_visible()
            expect(page.get_by_text("1 bài ·",exact=False)).to_be_visible()
            expect(page.locator("footer").get_by_role("button",name="Tạm dừng",exact=True)).to_be_visible()
            page.locator("footer").get_by_role("button",name="Tạm dừng",exact=True).click()
            page.goto(origin+"/#@nhacthu")
            expect(page).to_have_url(origin+"/nghe-si/nhacthu")
            expect(page.locator("header .userButton")).to_be_attached()
            button("Theo dõi").tap()
            expect(button("Bỏ theo dõi")).to_be_visible()
            page.locator("a[data-glass-tab]:visible").filter(has_text="Khám phá").first.click()
            expect(page.get_by_text("Góc Lossless")).to_be_visible()
            button("Bolero").tap()
            expect(button("Bolero")).to_have_attribute("aria-pressed","true")
            expect(page.get_by_text("Góc Lossless")).to_be_visible()
            for width in [320,390,430,1024]:
                page.set_viewport_size({"width":width,"height":844})
                assert page.evaluate("document.documentElement.scrollWidth <= innerWidth+1"),width
                if width<=430:
                    assert page.locator(".featureMeta").evaluate("""e => {
                        const badge=e.querySelector('.mark');
                        return getComputedStyle(e).flexWrap==='wrap' &&
                          badge.scrollWidth<=badge.clientWidth+1 &&
                          badge.getBoundingClientRect().right<=e.getBoundingClientRect().right+1;
                    }"""),width
                    first=page.locator(".filterStrip").first
                    assert first.evaluate("e=>e.scrollWidth>e.clientWidth && e.offsetHeight<=52")
                    page.get_by_role("button",name="Jazz",exact=True).focus()
                    assert first.evaluate("e=>e.scrollLeft>0")
            # Use the real rail in both motion modes and after a viewport change.
            page.set_viewport_size({"width":390,"height":844})
            rail=page.locator(".mobileNav")
            def settled(index):
                current=rail.locator("a[data-glass-tab]").nth(index)
                expect(current).to_have_attribute("aria-current","page")
                page.wait_for_function("""() => {
                  const rail=document.querySelector('.mobileNav');
                  const lens=rail.querySelector('.glassSelection');
                  const item=rail.querySelector('[aria-current]');
                  const a=lens.getBoundingClientRect(), b=item.getBoundingClientRect();
                  return a.width>0 && Math.abs(a.x+a.width/2-b.x-b.width/2)<.5 &&
                    lens.style.getPropertyValue('--lens-energy')==='0.000' &&
                    lens.style.getPropertyValue('--lens-stretch')==='1.0000';
                }""")
            settled(0)
            rail.locator("a").last.tap()
            settled(2)
            button("Kính và chuyển động").click()
            setting=page.get_by_role("slider",name="Độ nảy")
            expect(setting).to_be_disabled()
            page.emulate_media(reduced_motion="no-preference")
            expect(setting).to_be_enabled()
            setting.press("End")
            expect(setting).to_have_value("100")
            button("Đóng").click()
            page.reload()
            settled(2)
            button("Kính và chuyển động").click()
            expect(setting).to_have_value("100")
            button("Khôi phục mặc định").click()
            expect(setting).to_have_value("65")
            button("Đóng").click()
            # Pointer capture, a mid-drag turn, and release on the middle stop.
            boxes=[rail.locator("a").nth(i).bounding_box() for i in range(3)]
            def center(i):
                b=boxes[i]
                return b["x"]+b["width"]/2,b["y"]+b["height"]/2
            page.mouse.move(*center(2))
            page.mouse.down()
            page.mouse.move(*center(0),steps=6)
            expect(rail.locator("a").first).to_have_attribute("data-lens-target","true")
            page.mouse.move(*center(1),steps=4)
            expect(rail.locator("a").nth(1)).to_have_attribute("data-lens-target","true")
            page.mouse.up()
            settled(1)
            rail.locator("a").nth(1).press("Home")
            settled(0)
            button("Chuyển sang nền trắng").tap()
            expect(page.locator("html")).to_have_attribute("data-theme","light")
            button("Mở trình phát").tap()
            expect(dialog).to_be_visible()
            page.keyboard.press("Escape")
            expect(dialog).not_to_be_visible()
            print("PASS spring settings, both motion modes, drag reversal, keyboard, light theme and player")
            assert not errors,errors
            ctx.set_offline(True)
            page.goto(origin+"/thu-vien")
            expect(page.locator("#tracks button")).to_have_count(1)
            page.locator("#tracks button").tap()
            page.wait_for_function("document.querySelector('audio').currentTime>0.1")
            assert not errors,errors
            print("PASS mobile links, player continuity, playlist, follow, chips, overflow and real offline audio")
        except Exception:
            print(page.url,errors,page.locator("body").inner_text()[:950])
            raise
        finally:
            browser.close()
finally:
    server.terminate()
    server.wait(timeout=10)
