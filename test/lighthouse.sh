#!/usr/bin/env bash
# Mobil Lighthouse, sayfa başına 3 koşu. Kullanım: test/lighthouse.sh <taban-url> <çıktı-klasörü> <sayfa...>
# Koşular bilerek sıralı: eşzamanlı Lighthouse CPU'yu paylaşır ve ölçümü bozar.
T=$1; O=$2; shift 2; mkdir -p "$O"
for s in "$@"; do for i in 1 2 3; do
  npx --yes lighthouse "$T/$s" --quiet --chrome-flags="--headless=new" --output=json --output-path="$O/${s%.html}-$i.json" >/dev/null 2>&1
done; done
node -e '
const fs=require("fs"),o=process.argv[1],g={};
for(const f of fs.readdirSync(o).filter(f=>/-[123]\.json$/.test(f))){let j;try{j=JSON.parse(fs.readFileSync(o+"/"+f))}catch{console.log("okunamadı",f);continue}
 (g[f.replace(/-\d\.json$/,"")]??=[]).push({perf:j.categories.performance.score*100,a11y:j.categories.accessibility.score*100,bp:j.categories["best-practices"].score*100,seo:j.categories.seo.score*100,LCP:j.audits["largest-contentful-paint"].numericValue,FCP:j.audits["first-contentful-paint"].numericValue,TBT:j.audits["total-blocking-time"].numericValue,CLS:j.audits["cumulative-layout-shift"].numericValue,KB:j.audits["total-byte-weight"].numericValue/1024})}
const med=a=>a.sort((x,y)=>x-y)[a.length>>1];
for(const k in g){const r={n:g[k].length};for(const m of Object.keys(g[k][0]))r[m]=+med(g[k].map(x=>x[m])).toFixed(m=="CLS"?3:0);console.log(k,JSON.stringify(r))}' "$O"
