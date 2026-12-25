"""Tarayıcı testleri. Önce: node test/sunucu.js docs 18765   Sonra: python test/tarayici.py [taban]
Dışarı hiçbir şey gönderilmez: wa.me sahte yanıtla karşılanır, Analytics 'collect' istekleri tutulur."""
import asyncio, sys, os, glob, re, urllib.parse
from playwright.async_api import async_playwright
T=(sys.argv[1] if len(sys.argv)>1 else "http://127.0.0.1:18765").rstrip("/")
SAYFA=sorted(os.path.basename(f) for f in glob.glob("docs/*.html") if "http-equiv" not in open(f,encoding="utf8").read(600) and "google1c" not in f)
sonuc=[]
def ok(ad,k,n=""): sonuc.append(k:=bool(k)); print(("GEÇTİ " if k else "KALDI ")+ad+(f" | {n}" if n!="" and not k else ""))
async def baglam(b,w=390,h=844,izin="hayir",**k):
    c=await b.new_context(viewport={"width":w,"height":h},locale="tr-TR",**k); c.wa=[]; c.ga=[]; c.gtm=0
    async def wa(r): c.wa.append(r.request.url); await r.fulfill(status=200,body="ok")
    async def ga(r): c.ga.append(urllib.parse.unquote(r.request.url+" "+(r.request.post_data or ""))); await r.fulfill(status=204)
    async def gt(r): c.gtm+=1; await r.continue_()
    await c.route(re.compile(r"https://(wa\.me|api\.whatsapp)"),wa)
    await c.route(re.compile(r"googletagmanager\.com"),gt)
    await c.route(re.compile(r"(google-analytics|analytics\.google|doubleclick)\.\w+.*collect"),ga)
    await c.route(re.compile(r"maps\.google|google\.com/maps"),lambda r:r.fulfill(status=200,body=""))
    if izin: await c.add_init_script(f"if(!localStorage.cerezIzni)localStorage.cerezIzni='{izin}'")
    return c
metin=lambda u: urllib.parse.parse_qs(urllib.parse.urlsplit(u).query,keep_blank_values=True)["text"][0]

async def duzen(b,w):
    c=await baglam(b,w,900 if w>700 else 740); p=await c.new_page(); hata=[]; kon=[]
    p.on("console",lambda m:kon.append(m.text) if m.type=="error" else None); p.on("pageerror",lambda e:kon.append(str(e)))
    for s in SAYFA:
        await p.goto(f"{T}/{s}")
        r=await p.evaluate("""()=>{const v=e=>e.checkVisibility({visibilityProperty:true})&&e.getBoundingClientRect().width>0;
          const id=[...document.querySelectorAll('[id]')].map(e=>e.id);
          return {tasma:document.documentElement.scrollWidth-innerWidth, h1:[...document.querySelectorAll('h1')].filter(v).length,
          tekrar:id.filter((x,i)=>id.indexOf(x)!==i),
          tel:[...document.querySelectorAll('a[href^="tel:"]')].filter(a=>a.getAttribute('href')!=='tel:+905413730069').length,
          wa:[...document.querySelectorAll('a[href*="wa.me"]')].filter(a=>!/^https:\\/\\/wa\\.me\\/905413730069\\?text=/.test(a.href)).length,
          ust:[...document.querySelectorAll('.ust a[href^="tel:"],.mobil-menu summary')].filter(v).length,
          sabit:v(document.querySelector('.sabit')), yatay:[...document.querySelectorAll('.ust .kap>*')].filter(v).some(e=>e.getBoundingClientRect().right>innerWidth+1)}}""")
        if r["tasma"]>0 or r["h1"]!=1 or r["tekrar"] or r["tel"] or r["wa"] or r["yatay"] or not r["ust"]: hata.append((s,r))
    ok(f"{w}px: {len(SAYFA)} sayfa düzen, H1, id, tel ve WhatsApp hedefleri",not hata,hata[:3]); ok(f"{w}px: konsol hatası yok",not kon,kon[:3]); await c.close()

async def ortusme(b,w):
    c=await baglam(b,w,740,izin=None); p=await c.new_page(); await p.goto(T+"/")
    cak="""([a,b])=>{const f=s=>{const e=document.querySelector(s);if(!e||!e.checkVisibility())return null;const r=e.getBoundingClientRect();return r.width?r:null},x=f(a),y=f(b);return !!(x&&y&&x.left<y.right-1&&y.left<x.right-1&&x.top<y.bottom-1&&y.top<x.bottom-1)}"""
    k=[q for q in((".cerez",".sabit"),(".cerez",".sohbet-ac"),(".sohbet-ac",".sabit")) if await p.evaluate(cak,list(q))]
    ok(f"{w}px: çerez kutusu, alt çubuk, mesaj düğmesi çakışmıyor",not k,k)
    await p.click("[data-izin=hayir]"); await p.click("#sohbetAc")
    k=[q for q in((".sohbet",".sabit"),(".sohbet",".ust")) if await p.evaluate(cak,list(q))]
    ok(f"{w}px: açık mesaj paneli çakışmıyor",not k,k); await p.keyboard.press("Escape")
    await p.locator("#beniAra").scroll_into_view_if_needed(); await p.evaluate("document.querySelector('.form-not').scrollIntoView({block:'center',behavior:'instant'})")
    await p.locator("#tf-acik").focus(); await p.wait_for_timeout(400)
    ok(f"{w}px: son form alanı ve düğmeler alt çubuğun altında kalmıyor",not await p.evaluate(cak,["#beniAra",".sabit"]) and not await p.evaluate(cak,["#tf-acik",".sabit"])); await c.close()

async def form(b,w):
    c=await baglam(b,w); p=await c.new_page(); await p.goto(T+"/sirinevler-su-kacagi-tespiti.html#talep")
    await p.click("#talepForm [type=submit]"); ok(f"form {w}: konu seçilmeden taslak açılmıyor, hata görünüyor",await p.is_visible("#tf-konu-hata") and not c.wa)
    await p.locator("input[name=konu]").nth(1).check(force=True); await p.fill("#tf-tel","123"); await p.click("#talepForm [type=submit]")
    ok(f"form {w}: hatalı telefon uyarısı ve odak",await p.is_visible("#tf-hata") and await p.evaluate("document.activeElement.id")=="tf-tel" and not c.wa)
    await p.fill("#tf-tel",""); a="Çığ öşü İĞÜ & %50 + 2. kat #5?\nikinci satır"
    await p.fill("#tf-acik",a)
    async with c.expect_page() as yeni: await p.click("#talepForm [type=submit]")
    await (await yeni.value).wait_for_load_state(); m=metin(c.wa[-1])
    ok(f"form {w}: ad/telefon boşken taslak açılıyor, özel karakterler korunuyor",c.wa[-1].startswith("https://wa.me/905413730069?") and a in m and "Alt kata su iniyor" in m and "Ad:" not in m,m)
    await p.fill("#tf-ad","Ayşe Işık"); await p.fill("#tf-tel","0532 111 22 33")
    async with c.expect_page() as y2: await p.click("#beniAra")
    await (await y2.value).wait_for_load_state(); ok(f"form {w}: geri arama taslağı",metin(c.wa[-1])=="Merhaba, beni arayın. Adım: Ayşe Işık. Telefon: 0532 111 22 33",metin(c.wa[-1]))
    ok(f"form {w}: 'kayıt alındı' iddiası yok, yedek seçenekler görünür",await p.is_visible("#tf-yedek [data-k=no]") and "siz gönderin" in await p.inner_text("#tf-yedek"))
    n=len(c.wa); await c.set_offline(True); await p.click("#talepForm [type=submit]"); await p.wait_for_timeout(200)
    ok(f"form {w}: çevrimdışıyken kopyala/ara sunuluyor, pencere açılmıyor","bağlantınız yok" in await p.inner_text("#tf-yedek") and len(c.pages)==3 and len(c.wa)==n)
    await c.set_offline(False); await c.grant_permissions(["clipboard-read","clipboard-write"]); await p.click("#tf-yedek [data-k=no]"); await p.wait_for_timeout(200)
    ok(f"form {w}: numara kopyalanıyor",await p.evaluate("navigator.clipboard.readText()")=="0541 373 00 69")
    await p.click("#sohbetAc"); await p.fill("#shMetin","Tavan & duvar + nem\nşğı")
    async with c.expect_page() as y3: await p.click("#shForm [type=submit]")
    await (await y3.value).wait_for_load_state(); ok(f"mesaj paneli {w}: metin korunuyor",metin(c.wa[-1])=="Tavan & duvar + nem\nşğı"); await c.close()

async def izin(b):
    c=await baglam(b,1280,900,izin=None); p=await c.new_page(); await p.goto(T+"/?utm_source=gbp&utm_medium=organic"); await p.wait_for_timeout(800)
    cz=lambda: c.cookies()
    ok("izin: ilk ziyarette Analytics yüklenmiyor, çerez yok",c.gtm==0 and not c.ga and not [x for x in await cz() if x["name"].startswith("_ga")] and await p.is_visible("#cerez"))
    ok("izin: UTM canonical'ı bozmuyor",await p.get_attribute("link[rel=canonical]","href")=="https://tespitprosukacagi.com.tr/")
    ok("izin: seçim yapılmadan form ve telefon kullanılabiliyor",await p.is_enabled("#talepForm [type=submit]") and await p.locator(".ust a[href^='tel:']").is_visible())
    await p.click("[data-izin=hayir]"); await p.reload(); await p.wait_for_timeout(500); ok("izin: ret kalıcı, Analytics yüklenmiyor",c.gtm==0 and not await p.is_visible("#cerez"))
    await p.goto(T+"/gizlilik.html"); await p.click("#izinDegistir"); await p.click("[data-izin=evet]"); await p.wait_for_timeout(3500)
    ok("izin: kabulden sonra tek GA etiketi yükleniyor ve sayfa görüntülemesi gidiyor",c.gtm>=1 and await p.evaluate("document.querySelectorAll('script[src*=\"gtag/js\"]').length")==1 and any("page_view" in x for x in c.ga),(c.gtm,c.ga[:1]))
    await p.goto(T+"/sirinevler-su-kacagi-tespiti.html"); await p.wait_for_timeout(1500)
    await p.evaluate("addEventListener('click',e=>{if(e.target.closest&&e.target.closest('a[href^=\"tel:\"]'))e.preventDefault()},true)")
    await p.click(".ust a[href^='tel:']")
    # yeni sekme: sayfa kapanmadığı için GA olayı beacon yerine izlenebilir istekle gider
    await p.evaluate("document.querySelector('.hero a[href*=\"wa.me\"]').target='_blank'"); await p.locator(".hero a[href*='wa.me']").click(); await p.wait_for_timeout(1000)
    ok("ölçüm: WhatsApp bağlantısı izleme açıkken de normal açılıyor",len(c.wa)==1 and metin(c.wa[0]).startswith("Merhaba"),c.wa)
    await p.locator("input[name=konu]").first.check(force=True); await p.fill("#tf-ad","GizliAd"); await p.fill("#tf-tel","05321112233"); await p.fill("#tf-acik","GizliMetin"); await p.click("#talepForm [type=submit]")
    await p.wait_for_timeout(7000); h="\n".join(c.ga); say=lambda e: len(re.findall(r"en="+e+r"(?![a-z_])",h))
    ok("ölçüm: telefon, WhatsApp ve form taslağı birer kez sayılıyor",[say(e) for e in("telefon_tiklama","whatsapp_tiklama","talep_taslagi")]==[1,1,1],[say(e) for e in("telefon_tiklama","whatsapp_tiklama","talep_taslagi","click","form_submit")])
    ok("ölçüm: konum, bölge ve hizmet gidiyor","ep.konum=ust" in h and "ep.bolge=Şirinevler" in h and "ep.konum=form" in h)
    sizan=[x for x in("GizliAd","05321112233","GizliMetin","wa.me","905413730069","?text=") if x in h]; ok("ölçüm: kişisel veri, telefon ve hazır mesaj URL'si gitmiyor",not sizan,sizan)
    await p.goto(T+"/gizlilik.html"); await p.wait_for_timeout(1500); await p.click("#izinDegistir"); await p.click("[data-izin=hayir]"); await p.wait_for_timeout(400); n=len(c.ga)
    await p.click(".alt-bilgi a[href^='mailto:'], .kirinti a"); await p.wait_for_timeout(2500)
    ok("izin: geri çekilince _ga çerezleri siliniyor ve ölçüm duruyor",not [x for x in await cz() if x["name"].startswith("_ga")] and not [x for x in c.ga[n:] if "page_view" in x],[x["name"] for x in await cz()]); await c.close()

async def etkilesim(b):
    c=await baglam(b,390); p=await c.new_page(); await p.goto(T+"/")
    await p.click(".mobil-menu summary"); a=await p.is_visible(".mobil-menu nav"); await p.keyboard.press("Escape")
    ok("mobil menü: açılıyor, Escape kapatıyor, odak dönüyor",a and not await p.is_visible(".mobil-menu nav") and await p.evaluate("document.activeElement.tagName")=="SUMMARY")
    await p.click("#sohbetAc"); f=await p.evaluate("document.activeElement.id"); await p.keyboard.press("Escape"); ok("mesaj paneli: odak, Escape ve odak dönüşü",f=="shMetin" and await p.evaluate("document.activeElement.id")=="sohbetAc")
    d=[]
    for i in range(4):
        await p.locator(".nokta-btn").nth(i).click(); d.append(await p.evaluate("()=>{const s=[...document.querySelectorAll('.slayt')].filter(e=>!e.hidden);return [s.length,s[0].querySelectorAll('.btnler').length,s[0].querySelectorAll('.etiket').length,document.querySelectorAll('.slider .btnler').length]}"))
    ok("slider: her slaytta düğme/etiket var, sayfada tek kopya",d==[[1,1,2,1]]*4,d)
    y=await p.evaluate("()=>{const k=[...document.querySelectorAll('.yorum-kart')];return [k.length,k.filter(e=>!e.closest('[aria-hidden=true]')).length,k.filter(e=>e.closest('[aria-hidden=true]')&&!e.closest('[inert]')).length,document.querySelectorAll('.kayan').length]}")
    ok("yorumlar: erişilebilir kopya tek, görsel kopyalar inert, şerit kayıyor",y[1]==5 and y[0]==20 and y[2]==0 and y[3]==1,y)
    await p.click("#seritDurdur"); ok("yorum şeridi durdurulabiliyor",await p.evaluate("getComputedStyle(document.querySelector('.serit-iz')).animationPlayState")=="paused")
    await p.locator(".yontem-btn").nth(2).click(); ok("yöntem sekmesi doğru görseli yüklüyor","kamerali-gider" in await p.get_attribute("#yg img","src")); await c.close()
    c=await baglam(b,390,reduced_motion="reduce"); p=await c.new_page(); await p.goto(T+"/"); await p.wait_for_timeout(6500)
    ok("hareket azaltma: slayt kendiliğinden değişmiyor, şerit kopyalanmıyor",not await p.locator(".slayt").first.get_attribute("hidden") and await p.locator(".yorum-kart").count()==5); await c.close()
    c=await baglam(b,390,izin=None,java_script_enabled=False); p=await c.new_page(); await p.goto(T+"/"); g=await p.content()
    ok("JavaScript kapalı: H1, iletişim ve yorumlar HTML'de birer kez",g.count("<h1>")==1 and g.count('class="yorum-kart"')==5 and "tel:+905413730069" in g); await c.close()
    c=await baglam(b,1280); p=await c.new_page(); r=await p.goto(T+"/a/b/yok.html"); kir=await p.evaluate("[...document.images].filter(i=>!i.naturalWidth).length"); bg=await p.evaluate("getComputedStyle(document.body).backgroundColor")
    ok("404: gerçek 404 kodu, derin adreste stil ve bağlantılar çalışıyor",r.status==404 and kir==0 and bg=="rgb(246, 243, 238)" and await p.get_attribute(".kirinti a","href")=="/",(r.status,kir,bg)); await c.close()
    c=await baglam(b,1280); p=await c.new_page(); await p.goto(T+"/ornek-isler.html"); v=await p.evaluate("""async()=>{const o=[];for(const v of document.querySelectorAll('video')){const y=v.preload;v.muted=true;try{await v.play();await new Promise(r=>setTimeout(r,500));o.push([y,v.currentTime>0,v.videoWidth>0])}catch(e){o.push([y,String(e)])}v.pause()}return o}""")
    ok("videolar oynuyor, başlangıçta yüklenmiyor",v==[["none",True,True]]*3,v); await c.close()

async def main():
    async with async_playwright() as pw:
        b=await pw.chromium.launch(channel="chrome")
        isler=[duzen(b,w) for w in(320,375,390,768,1000,1100,1440)]+[ortusme(b,320),ortusme(b,390),form(b,390),form(b,1280),izin(b),etkilesim(b)]
        for i in range(0,len(isler),4):
            for r in await asyncio.gather(*isler[i:i+4],return_exceptions=True):
                if isinstance(r,Exception): ok("test çöktü",False,repr(r)[:500])
        await b.close()
    print(f"SONUÇ: {sum(sonuc)}/{len(sonuc)}"); sys.exit(not all(sonuc))
try: sys.stdout.reconfigure(encoding="utf8")
except Exception: pass
asyncio.run(main())
