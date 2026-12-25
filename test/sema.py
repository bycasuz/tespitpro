"""JSON-LD'yi validator.schema.org ile sınar (yalnız yayımlanacak herkese açık HTML gönderilir). python test/sema.py docs"""
import sys,os,glob,json,urllib.request,urllib.parse
from concurrent.futures import ThreadPoolExecutor
def t(f):
    h=open(f,encoding="utf8").read()
    r=urllib.request.Request("https://validator.schema.org/validate",data=urllib.parse.urlencode({"html":h}).encode(),headers={"User-Agent":"Mozilla/5.0"})
    try: j=json.loads(urllib.request.urlopen(r,timeout=40).read().decode("utf8").split("\n",1)[1])
    except Exception as e: return os.path.basename(f),None,str(e)
    return os.path.basename(f),(j.get("totalNumErrors"),j.get("totalNumWarnings")),[(n.get("type") or n.get("typeGroup")) for n in j.get("tripleGroups",[])]
F=[f for f in sorted(glob.glob(sys.argv[1]+"/*.html")) if "ld+json" in open(f,encoding="utf8").read()]
kotu=0
for ad,s,n in ThreadPoolExecutor(4).map(t,F): kotu+= s is None or bool(s[0]); print(ad,"hata/uyarı:",s,n)
sys.exit(bool(kotu))
