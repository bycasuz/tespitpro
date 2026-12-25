"""URL envanteri ve bütünlük denetimi (yalnız stdlib).
  python test/denetim.py docs                      -> yerel klasör
  python test/denetim.py https://tespitprosukacagi.com.tr/   -> canlı
Seçenek: --csv dosya.csv   Hata varsa çıkış kodu 1."""
import sys, re, json, csv, os, urllib.request, urllib.error, urllib.parse
from concurrent.futures import ThreadPoolExecutor
from html.parser import HTMLParser
SITE = "https://tespitprosukacagi.com.tr/"
VOID = {"img","meta","link","br","input","source","hr"}

class P(HTMLParser):
    def __init__(s):
        super().__init__(); s.title=""; s.desc=[]; s.h=[]; s.canon=[]; s.robots=[]; s.links=[]; s.res=[]; s.ids=[]; s.ld=[]; s.lang=""; s.og={}; s.refresh=""; s.alt=0; s._t=None; s.boyut=0
    def handle_starttag(s,t,a):
        a=dict(a)
        if a.get("id"): s.ids.append(a["id"])
        if t=="html": s.lang=a.get("lang","")
        if t=="meta":
            n=(a.get("name") or a.get("property") or "").lower()
            if n=="description": s.desc.append(a.get("content",""))
            if n=="robots": s.robots.append(a.get("content",""))
            if n.startswith("og:"): s.og[n]=a.get("content","")
            if (a.get("http-equiv") or "").lower()=="refresh": s.refresh=a.get("content","")
        if t=="link":
            if a.get("rel")=="canonical": s.canon.append(a.get("href",""))
            elif a.get("rel") in("stylesheet","icon","preload"): s.res.append(a.get("href",""))
        if t=="a" and a.get("href"): s.links.append(a["href"])
        if t in("img","script","source","video"):
            for k in("src","poster"):
                if a.get(k): s.res.append(a[k])
            if a.get("srcset"): s.res+= [x.split()[0] for x in a["srcset"].split(",")]
        if t=="img":
            if "alt" not in a: s.alt+=1
            if not(a.get("width") and a.get("height")): s.boyut+=1
        if t=="title" and not s.title: s._t=["title",""]
        elif re.fullmatch("h[1-6]",t): s._t=[t,""]
        elif t=="script" and a.get("type")=="application/ld+json": s._t=["ld",""]
        elif t=="br" and s._t: s._t[1]+=" "
    def handle_data(s,d):
        if s._t: s._t[1]+=d
    def handle_endtag(s,t):
        if not s._t: return
        k,v=s._t
        if t=="title" and k=="title": s.title=v.strip(); s._t=None
        elif t==k: s.h.append((int(k[1])," ".join(v.split()))); s._t=None
        elif t=="script" and k=="ld": s.ld.append(v); s._t=None

class NoRedir(urllib.request.HTTPRedirectHandler):
    def redirect_request(s,*a): return None
def http(u, zincir=0):
    """(durum, başlıklar, gövde, zincir) — yönlendirmeleri elle izler"""
    z=[]
    for _ in range(6):
        try:
            r=urllib.request.build_opener(NoRedir).open(urllib.request.Request(u,headers={"User-Agent":"Mozilla/5.0 denetim"}),timeout=20); return r.status,r.headers,r.read(),z,u
        except urllib.error.HTTPError as e:
            if e.code in(301,302,307,308): z.append(f"{e.code} {u}"); u=urllib.parse.urljoin(u,e.headers["Location"]); continue
            return e.code,e.headers,e.read(),z,u
        except Exception as e: return 0,{},str(e).encode(),z,u
    return 0,{},b"dongu",z,u

def main():
    kok=sys.argv[1]; canli=kok.startswith("http")
    if canli and not kok.endswith("/"): kok+="/"
    onbellek={}
    def al(yol):
        yol=yol or "index.html"
        if yol not in onbellek:
            if canli: onbellek[yol]=http(kok+("" if yol=="index.html" else yol))
            else:
                f=os.path.join(kok,urllib.parse.unquote(yol))
                onbellek[yol]=(200,{},open(f,"rb").read(),[],yol) if os.path.isfile(f) else (404,{},b"",[],yol)
        return onbellek[yol]
    hata=[]; uyari=[]; E=hata.append
    sm=al("sitemap.xml")[2].decode("utf8")
    import xml.etree.ElementTree as ET
    locs=[x.text for x in ET.fromstring(sm).iter("{http://www.sitemaps.org/schemas/sitemap/0.9}loc")]
    rb=al("robots.txt")[2].decode("utf8")
    if "<html" in rb.lower() or "Sitemap: "+SITE+"sitemap.xml" not in rb: E("robots.txt bozuk")
    if re.search(r"^Disallow:\s*/\s*$",rb,re.M): E("robots.txt siteyi kapatıyor")
    for l in locs:
        if not l.startswith(SITE): E("sitemap yabancı URL "+l)
    haritada=[l[len(SITE):] or "index.html" for l in locs]
    tum=set(haritada)
    if not canli: tum|={f for f in os.listdir(kok) if f.endswith(".html") and not f.startswith("google")}
    sayfa={}; kuyruk=set(tum)
    def yol(h,sf):
        h=h.replace(SITE,"/") if h.startswith(SITE) else h
        if re.match(r"^(https?:|tel:|mailto:|data:|javascript:|//)",h): return None
        u=urllib.parse.urlsplit(h); p=u.path.lstrip("/") if u.path.startswith("/") else u.path
        if p in("./","."): p="index.html"
        if not u.path: p=sf
        return (p or "index.html"),u.fragment
    with ThreadPoolExecutor(12) as ex:
        while kuyruk:
            for f,r in zip(sorted(kuyruk),ex.map(al,sorted(kuyruk))):
                p=P()
                if r[0]==200: p.feed(r[2].decode("utf8"))
                sayfa[f]=(r,p)
            kuyruk={y[0] for _,p in sayfa.values() for h in p.links if (y:=yol(h,"")) and y[0].endswith(".html")}-set(sayfa)
        varlik={(yol(x,f)[0]) for f,(r,p) in sayfa.items() for x in p.res if yol(x,f)}
        for v,r in zip(sorted(varlik),ex.map(al,sorted(varlik))):
            if r[0]!=200: E(f"kırık varlık {v} ({r[0]})")
    gelen={}; satir=[]; T={}; D={}
    for f,(r,p) in sayfa.items():
        for h in p.links:
            y=yol(h,f)
            if not y: continue
            if y[0]!=f: gelen.setdefault(y[0],set()).add(f)
            h0=al(y[0])
            if h0[0]!=200: E(f"kırık bağlantı {f} -> {h}")
            elif y[1] and y[0] in sayfa and y[1] not in sayfa[y[0]][1].ids: E(f"boş hedef {f} -> {h}")
    for f in sorted(sayfa):
        r,p=sayfa[f]; url=SITE+("" if f=="index.html" else f); tipler=[]
        if p.refresh:
            hedef=p.refresh.split("=",1)[-1].strip("'\" ")
            hy=yol(hedef,f)
            if hy and al(hy[0])[0]!=200: E(f"{f}: yönlendirme hedefi yok {hedef}")
            if f in haritada: E(f"{f}: yönlendirme sayfası sitemap'te")
            satir.append([url,r[0],"meta refresh -> "+hedef,p.title,"","",";".join(p.canon),";".join(p.robots),"",len(gelen.get(f,())),"hayır",""]); continue
        for l in p.ld:
            try:
                j=json.loads(l)
                for d in (j.get("@graph") or [j]): tipler.append(d["@type"])
                if '"AggregateRating"' in l or '"Review"' in l: E(f"{f}: öz yorum şeması")
            except Exception as e: E(f"{f}: JSON-LD bozuk {e}")
        h1=[x for n,x in p.h if n==1]; noindex="noindex" in " ".join(p.robots)
        if r[0]!=200 : E(f"{f}: HTTP {r[0]}")
        if not noindex:
            if p.canon!=[url]: E(f"{f}: canonical {p.canon}")
            if f not in haritada: E(f"{f}: sitemap'te yok")
            if f!="index.html" and not gelen.get(f): E(f"{f}: yetim")
            if tipler.count("Plumber")!=1: E(f"{f}: Plumber sayısı {tipler.count('Plumber')}")
            T.setdefault(p.title,[]).append(f); D.setdefault("|".join(p.desc),[]).append(f)
            if p.og.get("og:url")!=url: E(f"{f}: og:url")
        elif f in haritada: E(f"{f}: noindex ama sitemap'te")
        if len(h1)!=1: E(f"{f}: H1 sayısı {len(h1)}")
        if len(p.desc)!=1: E(f"{f}: description sayısı {len(p.desc)}")
        if p.lang!="tr": E(f"{f}: lang")
        if p.alt: E(f"{f}: alt eksik {p.alt}")
        if p.boyut: uyari.append(f"{f}: genişlik/yükseklik olmayan görsel {p.boyut}")
        ck={i for i in p.ids if p.ids.count(i)>1}
        if ck: E(f"{f}: tekrarlı id {ck}")
        on=0
        for n,x in p.h:
            if n>on+1: uyari.append(f"{f}: başlık atlıyor h{on}->h{n} '{x}'")
            on=n
        if len(p.title)>65: uyari.append(f"{f}: title {len(p.title)} karakter")
        if len(p.desc[0] if p.desc else "")>160: uyari.append(f"{f}: description {len(p.desc[0])} karakter")
        satir.append([url,r[0]," > ".join(r[3]) or "-",p.title,"|".join(p.desc),"|".join(h1),";".join(p.canon),";".join(p.robots) or "-",(r[1].get("X-Robots-Tag") if canli else None) or "-",len(gelen.get(f,())),"evet" if f in haritada else "hayır",", ".join(sorted(set(tipler)))])
    for ad,s in(("title",T),("description",D)):
        for k,v in s.items():
            if len(v)>1: E(f"tekrarlı {ad}: {v}")
    if "--csv" in sys.argv:
        with open(sys.argv[sys.argv.index("--csv")+1],"w",newline="",encoding="utf-8-sig") as fh:
            w=csv.writer(fh,delimiter=";"); w.writerow("URL;HTTP;Yönlendirme;Title;Description;H1;Canonical;Robots meta;X-Robots-Tag;Bağlantı veren sayfa sayısı;Sitemap;Yapılandırılmış veri".split(";")); w.writerows(satir)
    print(f"{len(sayfa)} HTML | sitemap {len(haritada)} | varlık {len(varlik)}")
    for u in uyari: print("UYARI",u)
    for h in hata: print("HATA",h)
    print("SONUÇ:", "GEÇTİ" if not hata else f"{len(hata)} HATA"); sys.exit(bool(hata))
if __name__=="__main__":
    try: sys.stdout.reconfigure(encoding="utf8")
    except Exception: pass
    main()
