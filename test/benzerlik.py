"""Bölge sayfalarının özgünlüğü: <main> içindeki 45+ karakterlik blokların kaçı diğer bölge sayfalarında yok?
python test/benzerlik.py docs"""
import sys,re,os,glob
from html.parser import HTMLParser
class M(HTMLParser):
    B={"p","li","h1","h2","h3","summary","dt","dd","strong","blockquote"}
    def __init__(s): super().__init__(); s.ic=0; s.b=[]; s.t=""; s.gizli=0
    def f(s):
        x=" ".join(s.t.split()); s.t=""
        if len(x)>45: s.b.append(x)
    def handle_starttag(s,t,a):
        if t=="main": s.ic=1
        if t in("script","style","select"): s.gizli+=1
        if t in s.B-{"strong"}: s.f()
    def handle_endtag(s,t):
        if t in("script","style","select"): s.gizli-=1
        if t in s.B-{"strong"}: s.f()
        if t=="main": s.ic=0
    def handle_data(s,d):
        if s.ic and not s.gizli: s.t+=d
def bl(f): m=M(); m.feed(open(f,encoding="utf8").read()); return m.b
k=sys.argv[1]; F=[f"{k}/{x}-su-kacagi-tespiti.html" for x in("sirinevler","bahcelievler","yenibosna","esenler","bagcilar","bakirkoy")]
B={os.path.basename(f).split("-")[0]:bl(f) for f in F}
for a,b in B.items():
    dig={x for c,y in B.items() if c!=a for x in y}; oz=[x for x in b if x not in dig]
    print(f"{a:13} blok {len(b):3} | ortak {len(b)-len(oz):3} | özgün {len(oz):3} | özgün kelime {sum(len(x.split()) for x in oz)}/{sum(len(x.split()) for x in b)}")
