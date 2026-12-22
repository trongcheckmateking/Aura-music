"""Mobile end-to-end smoke test. Uses an isolated loopback Miniflare, never a live account."""
import os
import base64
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
            pending=[]
            page.route("**/api/playlists",lambda route:pending.append(route),times=1)
            button("Thêm vào danh sách").click()
            dialog=page.get_by_role("dialog")
            dialog.get_by_label("Tên danh sách").fill("Học bài")
            create=dialog.get_by_role("button",name="Tạo và thêm")
            expect(create).to_be_disabled()
            assert len(pending)==1
            pending[0].continue_()
            expect(create).to_be_enabled()
            expect(dialog.get_by_label("Tên danh sách")).to_have_value("Học bài")
            create.click()
            expect(dialog).not_to_be_visible()
            page.wait_for_function("!!navigator.serviceWorker.controller", timeout=18000)
            expect(button("Tải về")).to_have_count(0)
            expect(button("Tải cả album")).to_have_count(0)
            button("Xem album").tap()
            expect(dialog.locator(".albumTracks li")).to_have_count(2)
            expect(dialog.get_by_role("heading",name="Màu của đêm")).to_be_visible()
            for width in [320,390]:
                page.set_viewport_size({"width":width,"height":844})
                assert dialog.evaluate("e=>e.scrollWidth<=e.clientWidth+1")
                assert dialog.locator(".albumTrack").evaluate_all(
                    "rows=>rows.length===2 && rows.every(row=>Math.abs(row.getBoundingClientRect().left-row.querySelector('img').getBoundingClientRect().left)<2)"
                )
            button("Tải bài Bài thử 0").tap()
            expect(button("Gỡ bản tải Bài thử 0")).to_be_enabled()
            expect(dialog.get_by_text("Đã lưu trên thiết bị này.",exact=True)).to_be_visible()
            dialog.get_by_role("button",name="Đóng",exact=True).click()
            page.locator("a[data-glass-tab]:visible").filter(has_text="Thư viện").first.click()
            expect(page.get_by_role("heading",name="Thư viện",exact=True)).to_be_visible()
            expect(button("Tải cả album")).to_have_count(0)
            expect(page.locator(".deviceLine")).to_contain_text("1 bài")
            button("Mở album Màu của đêm · Nhạc thử").click()
            expect(button("Tải tiếp album")).to_be_enabled()
            # Hold the uncompleted audio request until the user's Cancel aborts it.
            page.evaluate("""() => {
                const original = window.fetch;
                window.restoreAlbumFetch = () => { window.fetch = original; delete window.restoreAlbumFetch; };
                window.fetch = (url, options) => {
                    if (typeof url !== 'string' || !url.startsWith('/api/listen/') || !options?.signal) {
                        return original(url, options);
                    }
                    return new Promise((resolve, reject) => {
                        if (options.signal.aborted) reject(options.signal.reason);
                        else options.signal.addEventListener('abort', () => reject(options.signal.reason), {once:true});
                    });
                };
            }""")
            button("Tải tiếp album").tap()
            button("Dừng tải nhạc").tap()
            expect(dialog.get_by_text("Đã dừng tải. Các bài đã lưu vẫn còn trên máy.",exact=True)).to_be_visible()
            expect(dialog.locator(".albumSave.stored")).to_have_count(1)
            page.evaluate("() => window.restoreAlbumFetch()")
            button("Tải tiếp album").tap()
            expect(button("Gỡ bản tải của album")).to_be_enabled()
            expect(dialog.locator(".albumSave.stored")).to_have_count(2)
            button("Gỡ bản tải của album").click()
            dialog.get_by_role("button",name="Hủy",exact=True).click()
            expect(dialog.locator(".albumSave.stored")).to_have_count(2)
            button("Gỡ bản tải Bài thử 1").click()
            expect(button("Tải bài Bài thử 1")).to_be_enabled()
            dialog.get_by_role("button",name="Đóng",exact=True).click()
            button("Danh sách").tap()
            expect(button("Học bài")).to_be_visible()
            button("Học bài").click()
            expect(button("Xem dạng album")).to_be_visible()
            print("PASS album-only downloads, single, complete, cancel and removal")
            expect(page.locator("footer").get_by_role("button",name="Tạm dừng",exact=True)).to_be_visible()
            page.locator("footer").get_by_role("button",name="Tạm dừng",exact=True).click()
            # CSV stays in the browser. Save only matched, unique IDs in source order.
            button("Nhập danh sách").tap()
            csv="Track Name,Artist Name(s),Duration (ms)\nBai thu 1,Nhac thu,38000\nBai thu 0,Nhac thu,38000\nBai thu 1,Nhac thu,38000\nMissing,Test,100000"
            dialog.locator("input[type=file]").set_input_files({"name":"Hành trình.csv","mimeType":"text/csv","buffer":csv.encode()})
            expect(dialog.locator(".importCount strong")).to_contain_text("2/4")
            expect(dialog.locator(".noMatch")).to_have_count(1)
            expect(dialog.get_by_text("Đã bỏ bài trùng",exact=False)).to_be_visible()
            button("Lưu danh sách").click()
            button("Hành trình").click()
            expect(page.locator("section.collection").filter(has=button("Xem dạng album")).locator(".collectionRow .songTitle")).to_have_text(["Bài thử 1 · Nhạc thử","Bài thử 0 · Nhạc thử"])
            page.locator("section.collection").filter(has=button("Xem dạng album")).get_by_role("button",name="Phát tất cả",exact=True).click()
            main_audio=page.locator("audio[data-current]")
            page.wait_for_function("document.querySelector('audio[data-current]').currentTime>0.1")
            button("Mở trình phát").tap()
            button("Lời bài hát").tap()
            lrc=dialog.locator("input[type=file]")
            lrc.set_input_files({"name":"invalid.lrc","mimeType":"text/plain","buffer":b"no times"})
            expect(dialog.get_by_role("alert")).to_be_visible()
            lrc.set_input_files({"name":"test.lrc","mimeType":"text/plain","buffer":b"[00:00]<00:00>Test <00:10>song\n[00:15]Part two"})
            expect(dialog.locator(".wordNow")).to_have_text("Test ")
            button("Part two").click()
            expect(dialog.locator(".lyricList button[aria-current=true]")).to_have_text("Part two")
            button("Lời muộn hơn").click()
            expect(button("Đặt lại độ trễ")).to_have_text("+0.25 s")
            button("Ghim lời").click()
            button("Đóng").tap()
            pinned=page.locator(".floatingLyrics")
            expect(pinned).to_contain_text("Part two")
            assert pinned.bounding_box()["y"]+pinned.bounding_box()["height"]<=page.locator("footer").bounding_box()["y"]
            pinned.locator("button").first.click()
            expect(button("Đặt lại độ trễ")).to_have_text("+0.25 s")
            for w in [320,390]:
                page.set_viewport_size({"width":w,"height":844})
                assert dialog.evaluate("e=>e.scrollWidth<=e.clientWidth+1")
            button("Xóa lời trên máy").click()
            expect(dialog.locator(".lyricsIntro")).to_be_visible()
            button("Chuyển bài và hẹn giờ").click()
            fade=dialog.get_by_role("slider",name="Chồng âm")
            fade.press("Home")
            for _ in range(4):
                fade.press("ArrowRight")
            expect(fade).to_have_value("4")
            button("15 phút").click()
            expect(dialog.locator("output").last).to_contain_text(":")
            button("Hủy hẹn giờ").click()
            dialog.get_by_role("button",name="Quay lại",exact=True).click()
            button("EQ").tap()
            dialog.get_by_role("switch",name="Bật EQ").click()
            expect(dialog.locator(".studioMode small")).to_contain_text("kHz")
            button("Đóng").tap()
            # The standby deck must stop immediately when a listener pauses or seeks.
            main_audio.evaluate("a=>a.currentTime=a.duration-3.5")
            both="Array.from(document.querySelectorAll('audio')).every(a=>!a.paused && a.volume>0 && a.volume<0.8)"
            page.wait_for_function(both)
            page.locator("footer").get_by_role("button",name="Tạm dừng",exact=True).click()
            page.wait_for_function("Array.from(document.querySelectorAll('audio')).every(a=>a.paused)")
            assert main_audio.evaluate("a=>a.volume===0.8")
            main_audio.evaluate("a=>a.currentTime=a.duration-3")
            page.locator("footer").get_by_role("button",name="Phát",exact=True).click()
            page.wait_for_function(both)
            main_audio.evaluate("a=>a.currentTime=1")
            page.wait_for_function("document.querySelector('audio:not([data-current])').paused")
            main_audio.evaluate("a=>a.currentTime=a.duration-2")
            page.wait_for_function(both)
            expect(page.locator("footer .songTitle")).to_have_text("Bài thử 0")
            assert main_audio.evaluate("a=>!a.paused && a.currentTime>0.4 && a.volume===0.8")
            page.wait_for_function("navigator.mediaSession.metadata?.title==='Bài thử 0'")
            button("Mở trình phát").tap()
            button("Chuyển bài và hẹn giờ").tap()
            button("Hết bài").tap()
            dialog.get_by_role("button",name="Quay lại",exact=True).click()
            button("Bật lặp danh sách").click()
            button("Đóng").tap()
            main_audio.evaluate("a=>a.currentTime=a.duration-0.6")
            expect(page.locator("footer").get_by_role("button",name="Phát",exact=True)).to_be_visible()
            expect(page.locator("footer .songTitle")).to_have_text("Bài thử 0")
            assert main_audio.evaluate("a=>a.currentTime<0.1")
            assert page.evaluate("localStorage.getItem('aura:fade')")=="4"
            print("PASS CSV import, synchronized and pinned lyrics, EQ crossfade, pause, seek, Media Session and sleep timer")
            page.goto(origin+"/#@nhacthu")
            expect(page).to_have_url(origin+"/nghe-si/nhacthu")
            expect(page.locator("header .userButton")).to_be_attached()
            button("Theo dõi").tap()
            expect(button("Bỏ theo dõi")).to_be_visible()
            page.locator("a[data-glass-tab]:visible").filter(has_text="Khám phá").first.click()
            expect(page.get_by_text("Góc Lossless")).to_be_visible()
            # The two groups come from the fixture catalog, never the demo set.
            expect(page.locator(".mixCard")).to_have_count(2)
            expect(page.locator(".releaseShelf .songTitle")).to_have_text(["Bài thử 1","Bài thử 2"])
            groups=page.locator(".mixSwitch")
            expect(groups.get_by_role("button",name="Thể loại")).to_have_attribute("aria-pressed","true")
            groups.get_by_role("button",name="Nghệ sĩ").tap()
            expect(groups.get_by_role("button",name="Nghệ sĩ")).to_have_attribute("aria-pressed","true")
            expect(page.locator(".mixCard strong")).to_have_text(["Nhạc thử","Bình Minh"])
            artists=page.locator(".mixCard").first
            artists.locator(".mixToggle").tap()
            expect(page.locator(".mixSongs .songTitle")).to_have_text(["Bài thử 0","Bài thử 1"])
            firstrow=page.locator(".mixSongs .songRow").first.bounding_box()
            assert firstrow["y"]+firstrow["height"]<=page.locator("footer").bounding_box()["y"]
            expect(button("Trang nghệ sĩ")).to_be_visible()
            groups.get_by_role("button",name="Thể loại").tap()
            expect(page.locator(".mixSongs")).not_to_be_visible()
            print("PASS artist grouping, switch, first row clear of mini player")
            button("Tuyển tập sau").tap()
            page.wait_for_function("document.querySelector('.mixStrip').scrollLeft>0")
            indie=page.locator(".mixCard").filter(has_text="Indie")
            toggle=indie.locator(".mixToggle")
            toggle.tap()
            expect(toggle).to_have_attribute("aria-expanded","true")
            expect(page.locator(".mixSongs .songTitle")).to_have_text(["Bài thử 1","Bài thử 2"])
            indie.locator(".mixPlay").tap()
            expect(page.locator("footer .songTitle")).to_have_text("Bài thử 1")
            expect(indie.locator(".mixPlay")).to_have_attribute("aria-label","Tạm dừng · Indie")
            page.locator("footer").get_by_role("button",name="Bài tiếp theo",exact=True).tap()
            expect(page.locator("footer .songTitle")).to_have_text("Bài thử 2")
            button("Tạm dừng · Indie").tap()
            expect(indie.locator(".mixPlay")).to_have_attribute("aria-label","Tiếp tục phát · Indie")
            expect(indie.locator(".mixNow")).to_have_text("Bài thử 2")
            button("Tiếp tục phát · Indie").tap()
            expect(page.locator("footer .songTitle")).to_have_text("Bài thử 2")
            button("Tạm dừng · Indie").tap()
            toggle.tap()
            expect(page.locator(".mixSongs")).not_to_be_visible()
            page.evaluate("scrollTo(0,0)")
            expect(page.locator(".filterStrip")).to_have_count(0)
            expect(page.get_by_text("Mọi thể loại",exact=True)).to_have_count(0)
            expect(page.get_by_text("Mọi tâm trạng",exact=True)).to_have_count(0)
            expect(page.get_by_role("group",name="Tâm trạng",exact=True)).to_have_count(0)
            genre_cards=page.get_by_role("group",name="Thể loại",exact=True)
            expect(genre_cards.locator("strong")).to_have_text(["Bolero","Indie"])
            assert genre_cards.bounding_box()["y"]>groups.bounding_box()["y"]
            bolero=genre_cards.locator(".mixToggle").first
            bolero.tap()
            expect(page.locator(".mixSongs .songTitle")).to_have_text(["Bài thử 0"])
            bolero.tap()
            expect(page.locator(".mixSongs")).not_to_be_visible()
            expect(page.get_by_text("Góc Lossless")).to_be_visible()
            expect(page.locator(".releaseShelf .songTitle")).to_have_count(2)
            print("PASS one genre shelf below the artist switch, no duplicate or mood filters")
            for width in [320,390,430,1024]:
                page.set_viewport_size({"width":width,"height":844})
                assert page.evaluate("document.documentElement.scrollWidth <= innerWidth+1"),width
                if width<=430:
                    assert page.locator(".mixToggle").evaluate_all("""items=>items.every(e=>
                        e.clientHeight>=e.scrollHeight-1 && e.clientWidth>=e.scrollWidth-1)"""),width
                    assert page.locator(".featureMeta").evaluate("""e => {
                        const badge=e.querySelector('.mark');
                        return getComputedStyle(e).flexWrap==='wrap' &&
                          badge.scrollWidth<=badge.clientWidth+1 &&
                          badge.getBoundingClientRect().right<=e.getBoundingClientRect().right+1;
                    }"""),width
                    last=genre_cards.locator(".mixToggle").last
                    last.focus()
                    expect(last).to_be_focused()
                    assert genre_cards.evaluate("e=>e.scrollWidth<=e.clientWidth+1 || e.scrollLeft>0")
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
            # Scroll an actual high-contrast target underneath the three stationary bars.
            # Comparing pixels also catches a new opaque element between glass and content.
            def glass_pixels(level,offset):
                page.evaluate("""async ([v,dy])=>{
                  document.documentElement.style.setProperty('--clarity',String(v));
                  scrollTo(0,dy);
                  await new Promise(ok=>requestAnimationFrame(()=>requestAnimationFrame(ok)));
                }""",[level,offset])
                assert page.evaluate("scrollY")==offset
                png=base64.b64encode(page.screenshot(scale="css")).decode()
                return page.evaluate("""async png=>{
                  const img=new Image();
                  img.src="data:image/png;base64,"+png;
                  await img.decode();
                  const canvas=document.createElement("canvas");
                  canvas.width=img.width; canvas.height=img.height;
                  const c=canvas.getContext("2d",{willReadFrequently:true});
                  c.drawImage(img,0,0);
                  return ['header','.player','.mobileNav'].map(sel=>{
                    const r=document.querySelector(sel).getBoundingClientRect();
                    const {data}=c.getImageData(r.x+r.width*.25,r.y+r.height*.42,r.width*.5,8);
                    let sum=0;
                    for(let i=0;i<data.length;i+=4)sum+=data[i+1];
                    return sum*4/data.length;
                  });
                }""",png)
            for level in [0,1]:
                # Verify the actual photo labels, including nested metadata.
                page.evaluate("v=>document.documentElement.style.setProperty('--clarity',String(v))",level)
                styles=page.locator(".caption, .mixPlate, .featurePane, .filmstrip, .featureMeta .mark, header .search").evaluate_all("""els=>els.map(el=>{
                  const css=getComputedStyle(el);
                  return [el.className,css.backgroundColor,css.backdropFilter,css.opacity]
                })""")
                assert len(styles)>=8, styles
                for name,bg,filt,opacity in styles:
                    assert (bg.endswith(", 0)") if level else bg=="rgba(0, 0, 0, 0.62)"), (level,name,bg)
                    assert opacity=="1"
                    if "optic" in name:
                        assert ("blur(0px)" if level else "blur(19px)") in filt, (name,filt)
            target=page.add_style_tag(content="""
              body::after{content:"";position:absolute;top:0;inset-inline:0;height:160vh;
                z-index:8;pointer-events:none;background:repeating-linear-gradient(#000 0 25vh,#fff 25vh 50vh)}
            """)
            previous=[]
            for level in [0,.5,.82,1]:
                a=glass_pixels(level,0)
                assert page.evaluate("""v=>["header",".player",".mobileNav"].every(s=>{
                    const css=getComputedStyle(document.querySelector(s));
                    const px=parseFloat(css.backdropFilter.split("blur(")[1]);
                    return Math.abs(px-(.8+(1-v)*(19-17*v)))<.015 && css.opacity==="1" &&
                      Math.abs(parseFloat(css.backdropFilter.split("grayscale(")[1])-(1-v))<.001 &&
                      (v<.82 || parseFloat(css.backgroundColor.split(",").at(-1))<=.022);
                })""",level)
                b=glass_pixels(level,211)
                diff=[round(abs(p-q),1) for p,q in zip(a,b)]
                assert min(diff)>15 and all(now>old for now,old in zip(diff,previous)),(level,diff,previous)
                previous=diff
                print("PASS scrolling behind header, player and navigation",level,diff)
            target.evaluate("e=>e.remove()")
            page.evaluate("()=>{scrollTo(0,0);document.documentElement.style.removeProperty('--clarity')}")
            page.mouse.move(12,146)
            expect(page.locator(".auraLight")).not_to_be_visible()
            # A long shell keeps this independent of fixture song count. Exercise
            # the real sticky header, safe area offsets, focus and audio events.
            spacer=page.add_style_tag(content="main.shell{min-height:230vh!important}")
            def scroll_to(y):
                page.evaluate("""async y=>{
                  scrollTo(0,y);
                  await new Promise(ok=>requestAnimationFrame(()=>requestAnimationFrame(ok)));
                  if(scrollY!==y)throw Error("unreachable test offset "+y);
                }""",y)
            # Only the search row collapses. Its transparent footprint must
            # pass taps to the list, and no other control may move offscreen.
            def check_search(hidden):
                page.wait_for_function("""hidden=>{
                  const el=s=>document.querySelector(s);
                  const rect=s=>el(s).getBoundingClientRect();
                  const h=el("header"), box=el("header .search"), css=getComputedStyle(box);
                  const n=rect(".mobileNav"), p=rect("footer.player");
                  const hit=(x,y)=>document.elementFromPoint(x,y);
                  const r=rect("header .search");
                  const point=hit(r.x+r.width/2,r.y+r.height/2);
                  const fixed=[".logo",".actions .themeToggle",".actions .userButton",
                    ".mobileNav a:first-of-type",".mobileNav a:nth-of-type(2)",
                    ".mobileNav a:last-of-type","footer .controls .playBig"];
                  return h.hasAttribute("data-search-hidden")===hidden &&
                    (hidden ? css.opacity==="0" && css.pointerEvents==="none" && !h.contains(point)
                            : css.opacity==="1" && box.contains(point)) &&
                    Math.abs(rect("header").top)<1 && Math.abs(innerHeight-n.bottom-12)<1 &&
                    Math.abs(n.top-p.bottom-8)<1 && fixed.every(s=>{
                      const r=rect(s);
                      return r.width>0 && r.y>=0 && r.bottom<=innerHeight &&
                        el(s).contains(hit(r.x+r.width/2,r.y+r.height/2));
                    });
                }""",arg=hidden)
            def tap_in_place(control):
                # Avoid a locator scroll-into-view moving the sticky row to y=0.
                b=control.bounding_box()
                old=page.evaluate("scrollY")
                page.touchscreen.tap(b["x"]+b["width"]/2,b["y"]+b["height"]/2)
                assert page.evaluate("scrollY")==old
            def positions():
                return page.evaluate("""()=>[".logo",".actions",".mobileNav","footer.player"].map(s=>{
                  const b=document.querySelector(s).getBoundingClientRect();
                  return [b.x,b.y,b.width,b.height];
                })""")
            scroll_to(180)
            check_search(False)
            page.emulate_media(reduced_motion="no-preference")
            scroll_to(0)
            check_search(False)
            original=positions()
            scroll_to(260)
            check_search(True)
            assert positions()==original
            logo=page.locator("header .auraMark")
            expect(logo).to_be_visible()
            assert "/pwa/mark.svg" in logo.evaluate("e=>getComputedStyle(e).backgroundImage")
            tap_in_place(page.locator(".actions .themeToggle"))
            expect(page.locator("html")).to_have_attribute("data-theme","light")
            assert "/pwa/mark.svg" in logo.evaluate("e=>getComputedStyle(e).maskImage")
            expect(logo).to_have_css("background-color","rgb(0, 104, 78)")
            print("PASS branded AURA mark in both themes")
            check_search(True)
            tap_in_place(page.locator(".actions .themeToggle"))
            expect(page.locator("html")).to_have_attribute("data-theme","black")
            scroll_to(255)
            check_search(True)
            scroll_to(245)
            check_search(False)
            field=page.locator("header .search input")
            field.focus()
            scroll_to(370)
            check_search(False)
            field.blur()
            scroll_to(450)
            check_search(True)
            page.keyboard.press("Tab")
            check_search(False)
            scroll_to(0)
            footer=page.locator("footer.player")
            footer.get_by_role("button",name="Phát",exact=True).tap()
            pause=footer.get_by_role("button",name="Tạm dừng",exact=True)
            expect(pause).to_be_visible()
            scroll_to(260)
            check_search(True)
            assert positions()==original
            tap_in_place(pause)
            expect(footer.get_by_role("button",name="Phát",exact=True)).to_be_visible()
            check_search(True)
            assert positions()==original
            # Cover both compact row spacings and the switch to inline search.
            for w,h in [(320,680),(430,870),(700,844),(701,844),(820,840)]:
                page.set_viewport_size({"width":w,"height":h})
                scroll_to(0)
                check_search(False)
                fixed=positions()
                scroll_to(300)
                check_search(w<=700)
                assert positions()==fixed, w
            print("PASS only search collapses, taps pass through, logo, theme, account, player and tabs stay fixed")
            page.set_viewport_size({"width":1180,"height":844})
            scroll_to(0)
            scroll_to(335)
            assert page.evaluate("""() => !document.querySelector("header").hasAttribute("data-search-hidden") &&
              getComputedStyle(document.querySelector("header .search")).opacity==="1" &&
              document.querySelector("header").getBoundingClientRect().top===0 &&
              document.querySelector("footer.player").getBoundingClientRect().bottom<=innerHeight""")
            page.set_viewport_size({"width":390,"height":844})
            scroll_to(0)
            scroll_to(290)
            check_search(True)
            page.emulate_media(reduced_motion="reduce")
            check_search(False)
            scroll_to(0)
            spacer.evaluate("e=>e.remove()")
            print("PASS scrolling and reversal, search and keyboard focus, playback, desktop and reduced motion")
            rail.locator("a").last.tap()
            settled(2)
            button("Đăng nhạc").tap()
            expect(dialog.get_by_role("progressbar",name="Dung lượng nhạc gốc")).to_have_attribute("max","300000000")
            expect(dialog.get_by_text("Kho nhạc của bạn",exact=False)).to_be_visible()
            button("Đóng").tap()
            page.get_by_role("link",name="Quản trị dung lượng").tap()
            expect(page).to_have_url(origin+"/quan-tri")
            expect(page.get_by_text("Đang nhận nhạc",exact=True)).to_be_visible()
            expect(page.get_by_text("Chưa kết nối Cloudflare Analytics.",exact=False)).to_be_visible()
            expect(page.get_by_role("progressbar",name="API AURA")).to_be_visible()
            for w in [320,390,1024]:
                page.set_viewport_size({"width":w,"height":844})
                assert page.evaluate("document.documentElement.scrollWidth<=innerWidth+1"), w
            page.set_viewport_size({"width":390,"height":844})
            button("Kiểm kê R2").tap()
            expect(page.get_by_text("trong 3 tệp",exact=False)).to_be_visible()
            button("Tạm ngưng đăng nhạc").tap()
            expect(dialog).to_be_visible()
            button("Xác nhận").tap()
            expect(page.get_by_text("Đã tạm dừng thủ công")).to_be_visible()
            button("Bỏ khóa thủ công").tap()
            button("Xác nhận").tap()
            expect(page.get_by_text("Đang nhận nhạc",exact=True)).to_be_visible()
            page.get_by_role("link",name="Cá nhân",exact=True).tap()
            settled(2)
            print("PASS owner storage, API counts, inventory, manual pause, reopening and upload quota")
            button("Kết nối Android").click()
            expect(dialog).to_be_visible()
            expect(dialog.get_by_role("checkbox")).not_to_be_checked()
            dialog.get_by_role("checkbox").check()
            expect(dialog.get_by_role("checkbox")).to_be_checked()
            expect(dialog.get_by_role("button",name="Tạo mã kết nối")).to_be_visible()
            assert dialog.evaluate("d=>d.scrollWidth<=d.clientWidth+1")
            dialog.get_by_role("button",name="Đóng",exact=True).click()
            button("Nghe tiếp").click()
            expect(dialog.get_by_role("button",name="Cập nhật từ thiết bị khác")).to_be_visible()
            expect(dialog.get_by_role("button",name="Đóng",exact=True)).to_be_enabled()
            dialog.get_by_role("button",name="Đóng",exact=True).click()
            print("PASS mobile pairing, optional upload consent and resume panel")
            button("Kính và chuyển động").click()
            clarity=page.get_by_role("slider",name="Độ trong của kính")
            expect(clarity).to_have_value("82")
            expect(clarity).to_be_enabled()
            assert clarity.evaluate("e=>getComputedStyle(e).getPropertyValue('--liquid-track').includes('linear-gradient')")
            assert "grayscale(" in dialog.locator(".samplePlate").evaluate("e=>getComputedStyle(e).backdropFilter")
            # The native thumb, preview and readout move before committing a single global update.
            clarity.evaluate("""el=>{
              window.materialWrites=0;
              const save=Storage.prototype.setItem;
              window.restoreSave=()=>{Storage.prototype.setItem=save;delete window.restoreSave;};
              Storage.prototype.setItem=function(key,data){
                if(key==="aura:material")window.materialWrites++;
                return save.call(this,key,data)
              };
            }""")
            rect=clarity.bounding_box()
            assert rect["height"]>=44
            y=rect["y"]+rect["height"]/2
            page.mouse.move(rect["x"]+rect["width"]*.82,y)
            page.mouse.down()
            page.mouse.move(rect["x"]+rect["width"]*.13,y,steps=20)
            page.wait_for_function("""()=>{
              const el=document.querySelector('.clarityControl input');
              const sample=document.querySelector('.samplePlate');
              return +el.value<20 && +sample.style.getPropertyValue('--clarity')===el.valueAsNumber/100;
            }""")
            assert page.evaluate("""()=>{
              const v=Number(document.querySelector('.clarityControl input').value)/100;
              return ['header','.player','.mobileNav','.samplePlate','dialog.materialSettings'].every(sel=>{
                const el=document.querySelector(sel);
                return +el.style.getPropertyValue('--clarity')===v &&
                  Math.abs(parseFloat(getComputedStyle(el).backdropFilter.split('grayscale(')[1])-(1-v))<.001;
              });
            }""")
            page.mouse.move(rect["x"]+rect["width"]*.66,y,steps=14)
            assert page.evaluate("window.materialWrites===0 && !document.documentElement.style.getPropertyValue('--clarity')")
            page.mouse.up()
            page.wait_for_function("window.materialWrites===1")
            value=clarity.input_value()
            assert 60<float(value)<72, value
            expect(clarity).to_have_attribute("aria-valuetext",value+"%")
            assert page.evaluate("JSON.parse(localStorage.getItem('aura:material'))[0]")==float(value)
            print("PASS 34 drag steps, live header, player, navigation and captions, one write on release")
            touch=ctx.new_cdp_session(page)
            def slide_to(kind, fraction=None):
                points=[] if fraction is None else [{"x":rect["x"]+rect["width"]*fraction,"y":y}]
                touch.send("Input.dispatchTouchEvent",{"type":kind,"touchPoints":points})
            slide_to("touchStart",.66)
            for step in range(1,13):
                slide_to("touchMove",.66-.03*step)
            page.wait_for_function("""()=>{
              const el=document.querySelector('.clarityControl input');
              const preview=document.querySelector('.samplePlate');
              return el.valueAsNumber<36 && +preview.style.getPropertyValue('--clarity')===el.valueAsNumber/100;
            }""")
            assert page.evaluate("window.materialWrites") == 1
            slide_to("touchEnd")
            page.wait_for_function("window.materialWrites===2")
            value=clarity.input_value()
            assert 23<float(value)<36, value
            expect(clarity).to_have_attribute("aria-valuetext",value+"%")
            assert page.evaluate("JSON.parse(localStorage.getItem('aura:material'))[0]")==float(value)
            page.evaluate("window.restoreSave()")
            print("PASS 12 touch moves, one additional write on finger lift")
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
            expect(clarity).to_have_value(value)
            for label,level in [("Siêu kính lỏng",100),("Kính mờ",0)]:
                button(label).click()
                expect(clarity).to_have_value(str(level))
                expect(clarity).to_have_attribute("aria-valuetext",str(level)+"%")
                assert page.evaluate("JSON.parse(localStorage.getItem('aura:material'))[0]")==level
                assert page.evaluate("""max=>{
                  const css=sel=>getComputedStyle(document.querySelector(sel));
                  const blur=sel=>parseFloat(css(sel).backdropFilter.split("blur(")[1]);
                  return blur('.samplePlate')===(max?0:19) &&
                    blur('dialog.materialSettings')===(max?3:24) &&
                    +css('.samplePlate .glassEdge').opacity===(max?1:0) &&
                    ['header','.player','.mobileNav'].every(s=>blur(s)===(max ? 0.8 : 19.8));
                }""",level)
            print("PASS frosted and liquid shortcuts update all surfaces and persist")
            clarity.press("End")
            expect(clarity).to_have_value("100")
            clarity.press("Home")
            expect(clarity).to_have_value("0")
            button("Khôi phục mặc định").click()
            expect(setting).to_have_value("65")
            expect(clarity).to_have_value("82")
            button("Đóng").click()
            # Optical feedback follows an empty point and can never intercept a click.
            page.mouse.move(8,132)
            page.wait_for_function("""() => {
              const spot=document.querySelector('body > .auraLight .auraSpot');
              return spot?.style.opacity==='1' && getComputedStyle(spot).pointerEvents==='none';
            }""")
            page.touchscreen.tap(8,132)
            expect(page.locator(".auraLight")).to_have_count(1)
            button("Cài đặt").tap()
            html=page.locator("html")
            language=dialog.locator("select").first
            font=dialog.locator("select").last
            expect(language).to_have_accessible_name("Ngôn ngữ")
            for lang,title in [("ja","設定"),("ko","설정"),("zh-Hans","设置"),("en","Settings")]:
                language.select_option(lang)
                expect(html).to_have_attribute("lang",lang)
                expect(dialog).to_have_accessible_name(title)
                assert dialog.evaluate("e=>e.scrollWidth<=e.clientWidth+1")
            expect(font).to_have_accessible_name("Font")
            font.select_option("times")
            assert "Times New Roman" in page.evaluate("getComputedStyle(document.body).fontFamily")
            font.select_option("system")
            expect(html).to_have_attribute("data-font","system")
            font.select_option("roboto")
            assert page.evaluate("""async()=> (await document.fonts.load('16px "AURA Roboto"', 'Tiếng Việt')).length>0""")
            button("Purple").click()
            expect(button("Purple")).to_have_attribute("aria-pressed","true")
            expect(dialog.locator(".auraLight")).to_have_count(1)
            dialog.get_by_label("Custom color").fill("#278ace")
            expect(dialog.locator(".customColor code")).to_have_text("#278ACE")
            dialog.get_by_role("button",name="Use light theme").click()
            expect(html).to_have_attribute("data-theme","light")
            button("Close").click()
            expect(rail.locator("a").last).to_have_text("Profile")
            page.reload()
            expect(html).to_have_attribute("data-font","roboto")
            expect(html).to_have_attribute("lang","en")
            expect(html).to_have_attribute("data-theme","light")
            expect(button("Upload music")).to_be_visible()
            assert html.evaluate("e=>getComputedStyle(e).getPropertyValue('--chosen').trim()")=="#278ace"
            assert rail.evaluate("""el=>{
               const css=getComputedStyle(el);
               const gray=str=>{const [r,g,b]=str.match(/[0-9.]+/g);return r===g&&g===b};
               return css.backdropFilter.includes("grayscale(") && gray(css.backgroundColor)
                 && gray(getComputedStyle(el.querySelector(".glassSelection")).backgroundColor)
                 && gray(getComputedStyle(el.querySelector("[aria-current]")).color)
            }""")
            print("PASS neutral glass with a blue custom theme")
            page.set_viewport_size({"width":320,"height":844})
            assert page.locator(".personalLinks .installLink").evaluate("""el => {
                const css=getComputedStyle(el);
                const text=document.createRange();
                text.selectNodeContents(el);
                return el.scrollWidth<=el.clientWidth+1 && text.getBoundingClientRect().height<=parseFloat(css.fontSize)*3.25;
            }""")
            page.set_viewport_size({"width":390,"height":844})
            button("Settings").click()
            expect(font).to_have_value("roboto")
            expect(dialog.get_by_label("Custom color")).to_have_value("#278ace")
            button("Restore defaults").click()
            expect(html).to_have_attribute("data-theme","black")
            expect(html).to_have_attribute("lang","vi")
            expect(font).to_have_value("inter")
            expect(button("Bạc hà")).to_have_attribute("aria-pressed","true")
            button("Đóng").click()
            settled(2)
            print("PASS 5 locales, 4 typefaces, color choices, persistence, reset and contact glints")
            # Pointer capture, a mid-drag turn, and release on the middle stop.
            boxes=[rail.locator("a").nth(i).bounding_box() for i in range(3)]
            def center(i):
                b=boxes[i]
                return b["x"]+b["width"]/2,b["y"]+b["height"]/2
            original_length=page.evaluate("history.length")
            page.mouse.move(*center(2))
            page.mouse.down()
            page.mouse.move(*center(0),steps=6)
            expect(rail.locator("a").first).to_have_attribute("data-lens-target","true")
            expect(page).to_have_url(origin+"/")
            expect(page.get_by_role("group",name="Thể loại")).to_be_visible()
            page.mouse.move(*center(1),steps=4)
            expect(rail.locator("a").nth(1)).to_have_attribute("data-lens-target","true")
            expect(page).to_have_url(origin+"/thu-vien")
            expect(page.get_by_role("heading",name="Thư viện",exact=True)).to_be_visible()
            assert page.evaluate("history.length")==original_length
            page.mouse.up()
            settled(1)
            assert page.evaluate("history.length")==original_length+1
            # Leaving the rail vertically cancels, including the live URL change.
            page.mouse.move(*center(1))
            page.mouse.down()
            page.mouse.move(*center(2),steps=5)
            expect(page).to_have_url(origin+"/ca-nhan")
            x,y=center(2)
            page.mouse.move(x,y-150)
            page.mouse.up()
            settled(1)
            expect(page).to_have_url(origin+"/thu-vien")
            assert page.evaluate("history.length")==original_length+1
            # Touch input changes the page before the finger lifts, just like the mouse.
            def finger(kind,i):
                x,y=center(i)
                touch.send("Input.dispatchTouchEvent",{"type":kind,"touchPoints":[] if kind=="touchEnd" else [{"x":x,"y":y}]})
            finger("touchStart",1)
            expect(rail.locator("a").nth(1)).to_have_attribute("data-tab-contact","true")
            page.wait_for_function("""()=>{
              const a=document.querySelector(".mobileNav [data-tab-contact]");
              const face=a.querySelector(".tabFace");
              const box=a.getBoundingClientRect(), inner=face.getBoundingClientRect();
              return +getComputedStyle(a,"::before").opacity>.8 &&
                inner.y+inner.height/2 < box.y+box.height/2-1;
            }""")
            finger("touchMove",2)
            expect(rail.locator("[data-tab-contact]")).to_have_count(0)
            print("PASS raised tab face, contact reflection and release on drag")
            expect(page).to_have_url(origin+"/ca-nhan")
            expect(button("Cài đặt")).to_be_visible()
            finger("touchMove",1)
            expect(page).to_have_url(origin+"/thu-vien")
            finger("touchMove",0)
            expect(page).to_have_url(origin+"/")
            expect(page.get_by_role("group",name="Thể loại")).to_be_visible()
            finger("touchEnd",0)
            touch.detach()
            settled(0)
            assert page.evaluate("history.length")==original_length+2
            page.go_back()
            expect(page).to_have_url(origin+"/thu-vien")
            settled(1)
            print("PASS live mouse and touch scrubbing, reversal, cancellation and single history entry")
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
            rail.locator("a").last.tap()
            button("Cài đặt").click()
            language.select_option("en")
            font.select_option("roboto")
            button("Purple").click()
            button("Close").click()
            # A separate browser profile has no login, no saved lyrics, and no API writes on import.
            guest=browser.new_context(viewport={"width":360,"height":760},has_touch=True,
                extra_http_headers={"X-Test-Guest":"1"},reduced_motion="reduce")
            g=guest.new_page()
            g.set_default_timeout(6000)
            g.on("pageerror",lambda e: errors.append(str(e)))
            requests=[]
            g.on("request",lambda req: requests.append((req.method,req.url,req.post_data or "")) if "/api/" in req.url else None)
            g.goto(origin+"/thu-vien")
            expect(g.get_by_text("Thư viện trên thiết bị này")).to_be_visible()
            g.get_by_role("button",name="Nhập danh sách").tap()
            box=g.get_by_role("dialog")
            box.locator("textarea").fill("Bai thu 2 - Binh Minh\nSecretTitleNotInCatalog - Artist")
            box.get_by_role("button",name="Tìm bài trùng khớp").tap()
            expect(box.locator(".importCount strong")).to_contain_text("1/2")
            expect(box.get_by_role("button",name="Lưu danh sách")).to_have_count(0)
            assert all(method=="GET" and "SecretTitleNotInCatalog" not in url+data for method,url,data in requests)
            box.get_by_role("button",name="Phát ngay").tap()
            expect(g.locator("footer .songTitle")).to_have_text("Bài thử 2")
            g.wait_for_function("document.querySelector('audio[data-current]').currentTime>0.1")
            # Real API paths in an isolated Worker without keys. Replace only third-party frames.
            frame_calls=[]
            def local_provider_frame(route):
                frame_calls.append(route.request.url)
                route.fulfill(content_type="text/html",body="<p>Provider fixture</p>")
            g.route("https://www.youtube-nocookie.com/**",local_provider_frame)
            g.route("https://widgets.jamendo.com/**",local_provider_frame)
            gb=lambda title:g.get_by_role("button",name=title,exact=True)
            g.locator("a[data-glass-tab]:visible").filter(has_text="Khám phá").first.click()
            expect(gb("AURA Originals")).to_have_attribute("aria-pressed","true")
            gb("YouTube").tap()
            field=g.locator("header .search input")
            field.fill("buoc qua mua")
            expect(g.locator(".streamLine")).to_have_count(1)
            expect(g.locator(".streamLine")).to_contain_text("Bước qua mùa cô đơn")
            assert frame_calls==[]
            assert not any("buoc qua" in u+b or "/sources/youtube" in u for m,u,b in requests)
            assert "buoc" not in g.url
            for width in [320,390,1024,360]:
                g.set_viewport_size({"width":width,"height":760})
                assert g.evaluate("document.documentElement.scrollWidth<=innerWidth+1")
            g.locator(".streamPlay").tap()
            expect(box.locator("iframe")).to_have_attribute("src","https://www.youtube-nocookie.com/embed/n6Pnzi6r9NU?playsinline=1&autoplay=0")
            assert box.locator("iframe").evaluate("e=>e.clientHeight>=200 && e.clientWidth>=200")
            assert "encrypted-media" in box.locator("iframe").get_attribute("allow")
            assert box.locator("iframe").get_attribute("referrerpolicy")=="strict-origin-when-cross-origin"
            g.wait_for_function("Array.from(document.querySelectorAll('audio')).every(e=>e.paused)")
            expect(box.get_by_text("Tải cả album")).to_have_count(0)
            gb("Đóng").click()
            expect(g.locator("iframe")).to_have_count(0)
            field.fill("https://evil.invalid/track/123")
            expect(g.locator(".streamPlay")).to_have_count(0)
            field.fill("https://www.jamendo.com/track/1848357?secret=ignore")
            expect(gb("Jamendo")).to_have_attribute("aria-pressed","true")
            field.press("Enter")
            expect(box.locator("iframe")).to_have_attribute("src","https://widgets.jamendo.com/v3/track/1848357?autoplay=0&layout=standard&theme=dark&tracklist=true")
            assert not any("secret=ignore" in u+b for m,u,b in requests)
            gb("Đóng").tap()
            gb("AURA Originals").tap()
            expect(g.locator(".filterStrip")).to_have_count(0)
            expect(g.locator(".mixSwitch")).to_be_visible()
            # Explicit search with synthetic provider configuration, never real credentials.
            g.route("**/api/sources",lambda r:r.fulfill(json={"youtube":True,"jamendo":True}))
            upstream=[]
            def search_fixture(route):
                upstream.append(route.request.post_data_json)
                route.fulfill(json={"provider":"jamendo","items":[{"provider":"jamendo","id":"320","kind":"track","artist":"Example","title":"Demo","stream":"https://prod-1.storage.jamendo.com/?trackid=320"}]})
            g.route("**/api/sources/jamendo",search_fixture)
            gb("Jamendo").tap()
            field.fill("đàn")
            expect(gb("Tìm tại đây")).to_be_visible()
            assert upstream==[]
            gb("Tìm tại đây").tap()
            expect(g.locator(".streamLine")).to_contain_text("Demo")
            assert upstream==[{"q":"đàn"}]
            g.locator(".streamPlay").tap()
            expect(box.locator("audio")).to_have_attribute("controlslist","nodownload")
            expect(box.locator("a")).to_have_attribute("href","https://www.jamendo.com/track/320")
            gb("Đóng").tap()
            print("PASS 3 sources, private local filtering, explicit API search, safe embeds, no overlapping playback")
            guest.close()
            print("PASS guest playlist preview and playback without uploading the source list")
            ctx.set_offline(True)
            page.goto(origin+"/thu-vien")
            expect(page.locator("#tracks button")).to_have_count(1)
            expect(page.locator("header .auraMark")).to_be_visible()
            expect(html).to_have_attribute("lang","en")
            expect(html).to_have_attribute("data-font","roboto")
            expect(page.locator("#previous")).to_have_text("Previous")
            assert html.evaluate("e=>e.style.getPropertyValue('--clarity')")=="0.82"
            assert html.evaluate("e=>e.style.getPropertyValue('--chosen')")=="#bca7ff"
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
