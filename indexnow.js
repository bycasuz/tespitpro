// Sayfaları IndexNow ile Bing, Yandex ve diğer katılımcılara bildirir (Google kullanmaz).
// node indexnow.js           bugün değişen sayfalar
// node indexnow.js --hepsi   site haritasındaki tüm sayfalar
// --bekle: GitHub Pages yayını bitsin diye 2 dk bekler. --dene: göndermeden listeler.
const fs = require("fs"), path = require("path"), arg = (a) => process.argv.includes(a);
const { firma } = JSON.parse(fs.readFileSync(path.join(__dirname, "icerik.json"), "utf8"));
const bugun = new Date().toLocaleDateString("sv-SE", { timeZone: "Europe/Istanbul" });
const harita = fs.readFileSync(path.join(__dirname, "docs", "sitemap.xml"), "utf8");
const urlList = [...harita.matchAll(/<url>.*?<loc>(.*?)<\/loc>.*?<\/url>/gs)]
  .filter((m) => arg("--hepsi") || m[0].includes(`<lastmod>${bugun}`)).map((m) => m[1]);
(async () => {
  if (!urlList.length) return console.log("IndexNow: bugün değişen sayfa yok.");
  if (arg("--dene")) return console.log(urlList.join("\n"));
  if (arg("--bekle")) await new Promise((r) => setTimeout(r, 120000));
  const host = new URL(urlList[0]).host;
  const r = await fetch("https://api.indexnow.org/indexnow", { method: "POST", headers: { "Content-Type": "application/json; charset=utf-8" },
    body: JSON.stringify({ host, key: firma.indexnow, keyLocation: `https://${host}/${firma.indexnow}.txt`, urlList }) });
  console.log(`IndexNow: ${urlList.length} sayfa, yanıt ${r.status} ${await r.text()}`);
  if (!r.ok) process.exitCode = 1;
})().catch((e) => { console.error("IndexNow hatası:", e.message); process.exitCode = 1; });
