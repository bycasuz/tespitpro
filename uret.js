// Tespit Pro statik site üretici: `node uret.js` -> docs/
// İçerik: icerik.json (tek kaynak). Google İşletme verisi (puan, yorum sayısı, yorumlar) her derlemede Places API'den tazelenir.
const fs = require("fs"), path = require("path");
const J = JSON.parse(fs.readFileSync(path.join(__dirname, "icerik.json"), "utf8"));
const F = J.firma;

// ---- Sabitler (alan adı alınınca yalnız SITE değişir) ----
const SITE = F.site;
const TEL = F.tel, TEL_GOR = F.telGor;
const WA = "https://wa.me/905413730069?text=" + encodeURIComponent(F.waMesaj);
const MAPS = F.mapsCid;
const YORUM_YAZ = F.yorumYaz;
const PLACE_ID = F.placeId;
const ADRES = F.adres;
const INDEXNOW = F.indexnow;
const GSC_META = fs.existsSync(path.join(__dirname, "gsc-meta.txt")) ? fs.readFileSync(path.join(__dirname, "gsc-meta.txt"), "utf8").trim() : "";
const esc = (t) => String(t || "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
let G = null;   // google.json; veri yoksa derleme durur, varsayılan puan uydurulmaz
const puanY = () => Number(G.puan).toFixed(1).replace(".", ",");
const AY = ["Ocak", "Şubat", "Mart", "Nisan", "Mayıs", "Haziran", "Temmuz", "Ağustos", "Eylül", "Ekim", "Kasım", "Aralık"];
const ayYil = (z) => { const d = new Date(z); return isNaN(d) ? "" : `${AY[d.getMonth()]} ${d.getFullYear()}`; };
const gunAyYil = (z) => { const d = new Date(z); return `${d.getDate()} ${ayYil(z)}`; };

// ---- İkonlar ----
const IK = {
  tel: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1.9.4 1.8.7 2.7a2 2 0 0 1-.5 2.1L8 9.8a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.4c.9.3 1.8.6 2.7.7a2 2 0 0 1 1.7 2z"/></svg>',
  wa: '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2zm0 18.2a8.2 8.2 0 0 1-4.2-1.2l-.3-.2-3 .8.8-2.9-.2-.3A8.2 8.2 0 1 1 12 20.2zm4.5-6.1c-.2-.1-1.5-.7-1.7-.8s-.4-.1-.6.1-.7.8-.8 1-.3.2-.5.1a6.7 6.7 0 0 1-3.3-2.9c-.3-.4.2-.4.7-1.3.1-.2 0-.3 0-.4l-.8-1.8c-.2-.5-.4-.4-.6-.4h-.5a1 1 0 0 0-.7.3 3 3 0 0 0-.9 2.200 5.1 5.1 0 0 0 1.1 2.7 11.7 11.7 0 0 0 4.5 4c1.7.7 2.300.8 3.2.6a2.7 2.7 0 0 0 1.8-1.2 2.2 2.2 0 0 0 .1-1.2c0-.1-.2-.2-.5-.3z"/></svg>',
  ok: '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6"/></svg>',
  logo: '<svg viewBox="0 0 40 40" aria-hidden="true"><rect width="40" height="40" rx="11" fill="#0B2545"/><path d="M20 7c-5.6 7.6-9 12.6-9 17a9 9 0 0 0 18 0c0-4.4-3.4-9.4-9-17z" fill="#F26B1D"/><path d="M15.5 24.5a4.5 4.5 0 0 0 4.5 4.5" stroke="#fff" stroke-width="2" fill="none" stroke-linecap="round"/></svg>',
};

// WebP başlığından gerçek boyut (VP8 / VP8L / VP8X)
const olcu = (ad) => {
  const b = fs.readFileSync(path.join(__dirname, "docs", "img", ad + ".webp")), tur = b.toString("latin1", 12, 16);
  if (tur === "VP8X") return [b.readUIntLE(24, 3) + 1, b.readUIntLE(27, 3) + 1];
  if (tur === "VP8L") { const n = b.readUInt32LE(21); return [(n & 0x3fff) + 1, ((n >> 14) & 0x3fff) + 1]; }
  return [b.readUInt16LE(26) & 0x3fff, b.readUInt16LE(28) & 0x3fff];
};
const srcset = (ad) => { const k = olcu(ad + "-800")[0], b = olcu(ad + "-1600")[0]; return `img/${ad}-800.webp ${k}w` + (b > k ? `, img/${ad}-1600.webp ${b}w` : ""); };
const resim = (ad, alt, { genis = "(max-width:980px) 100vw, 50vw", oncelik = false } = {}) => {
  const [w, h] = olcu(ad + "-800");
  return `<img src="img/${ad}-800.webp" srcset="${srcset(ad)}" sizes="${genis}" width="${w}" height="${h}" alt="${esc(alt)}" ${oncelik ? 'fetchpriority="high"' : 'loading="lazy"'} decoding="async">`;
};

// ---- Schema ----
const isletme = () => ({
  "@context": "https://schema.org", "@type": "Plumber", "@id": SITE + "#isletme",
  name: F.ad, alternateName: F.digerAd, slogan: F.slogan, url: SITE, telephone: TEL,
  image: [SITE + "img/og.jpg", SITE + "img/termal-duvar-1600.webp"], logo: SITE + "logo.svg",
  description: F.tanitim,
  address: { "@type": "PostalAddress", streetAddress: F.adresKisa, addressLocality: F.ilce, addressRegion: F.il, postalCode: F.postaKodu, addressCountry: "TR" },
  geo: { "@type": "GeoCoordinates", latitude: F.enlem, longitude: F.boylam },
  openingHoursSpecification: [{ "@type": "OpeningHoursSpecification", dayOfWeek: ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"], opens: "00:00", closes: "23:59" }],
  areaServed: F.alanlar.map((n) => ({ "@type": "Place", name: n + ", İstanbul" })),
  hasMap: MAPS, sameAs: [MAPS, "https://yandex.com.tr/maps/org/134085616286", "https://turkticaretrehberi.com/tr/sirket/isitma-sogutma-tespit-pro-su-kacagi-tespiti"],
  makesOffer: F.hizmetler.map((n) => ({ "@type": "Offer", itemOffered: { "@type": "Service", name: n } })),
});

// ---- Müşteri Avcısı düzeltmelerini koru ----
// Müşteri Avcısı (web-duzelt) docs/ sayfalarına <!-- MA:x --> ... <!-- /MA:x --> blokları ve <!-- MA:meta --> işareti yazar.
// Günlük yeniden üretim bunları silmesin: bloklar aynı bölgeye (head / gövde sonu) geri konur, MA:meta varsa eski başlık+açıklama kalır.
function koru(eski, yeni) {
  if (!eski) return yeni;
  const ekle = (html, blok, re) => { const m = re.exec(html); return m ? html.slice(0, m.index) + blok + "\n" + html.slice(m.index) : html; };
  for (const m of eski.matchAll(/<!-- MA:(\w+) -->[\s\S]*?<!-- \/MA:\1 -->/g)) {
    if (yeni.includes(`<!-- MA:${m[1]} -->`)) continue;
    if (m[1] === "schema")   // iki çelişkili LocalBusiness olmasın: üreticinin kendi işletme şemasını çıkar
      yeni = yeni.replace(/<script[^>]+ld\+json[^>]*>[\s\S]*?<\/script>/gi, (x) => (/"@type":\s*"(LocalBusiness|Plumber|HomeAndConstructionBusiness)"/.test(x) ? "" : x));
    yeni = m.index < eski.search(/<\/head>/i) ? ekle(yeni, m[0], /<\/head>/i) : ekle(yeni, m[0], /<\/main>|<\/body>/i);
  }
  if (eski.includes("<!-- MA:meta -->")) {
    const t = /<title[^>]*>[\s\S]*?<\/title>/i.exec(eski), d = /<meta[^>]+name=["']description["'][^>]*>/i.exec(eski);
    if (t) yeni = yeni.replace(/<title[^>]*>[\s\S]*?<\/title>/i, () => t[0]);
    if (d) yeni = yeni.replace(/<meta[^>]+name=["']description["'][^>]*>/i, () => d[0]);
    yeni = yeni.replace(/<\/head>/i, "<!-- MA:meta -->\n</head>");
  }
  return yeni;
}

// ---- Ortak bölümler ----
const SSS_ORTAK = J.sssOrtak;

const ust = (s) => `<!doctype html>
<html lang="tr"><head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<title>${s.baslik}</title>
<meta name="description" content="${s.aciklama}">
${s.noindex ? '<meta name="robots" content="noindex">' : `<link rel="canonical" href="${SITE}${s.dosya === "index.html" ? "" : s.dosya}">`}
<meta name="theme-color" content="#0B2545">
<meta property="og:title" content="${s.baslik}"><meta property="og:description" content="${s.aciklama}">
<meta property="og:type" content="website"><meta property="og:url" content="${SITE}${s.dosya === "index.html" ? "" : s.dosya}">
<meta property="og:image" content="${SITE}img/og.jpg"><meta property="og:image:width" content="1200"><meta property="og:image:height" content="630"><meta property="og:image:alt" content="Tespit Pro, kırmadan su kaçağı tespiti"><meta property="og:site_name" content="Tespit Pro"><meta property="og:locale" content="tr_TR"><meta name="twitter:card" content="summary_large_image">
<meta name="geo.region" content="TR-34"><meta name="geo.placename" content="Bahçelievler, İstanbul"><meta name="geo.position" content="${F.enlem};${F.boylam}">${GSC_META}
<link rel="icon" href="logo.svg" type="image/svg+xml">
<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Manrope:wght@400;600;700;800&family=JetBrains+Mono:wght@500&display=swap" rel="stylesheet">
<link rel="preload" as="image" href="img/${s.heroFoto}-800.webp" imagesrcset="${srcset(s.heroFoto)}" imagesizes="(max-width:980px) 100vw, 50vw">
<link rel="stylesheet" href="style.css">
${s.ekSema || ""}
<script type="application/ld+json">${JSON.stringify(isletme())}</script>
${!s.sss.length ? "" : `<script type="application/ld+json">${JSON.stringify({ "@context": "https://schema.org", "@type": "FAQPage", mainEntity: s.sss.map(([q, a]) => ({ "@type": "Question", name: q, acceptedAnswer: { "@type": "Answer", text: a } })) })}</script>`}
${s.dosya === "index.html" || s.noindex ? "" : `<script type="application/ld+json">${JSON.stringify({ "@context": "https://schema.org", "@type": "BreadcrumbList", itemListElement: [{ "@type": "ListItem", position: 1, name: "Tespit Pro", item: SITE }, { "@type": "ListItem", position: 2, name: s.h1, item: SITE + s.dosya }] })}</script>`}
</head><body data-bolge="${esc(s.bolge)}" data-hizmet="${esc(s.hizmet || (s.tip === "bolge" ? "Su kaçağı tespiti" : ""))}">
<a class="atla" href="#icerik">İçeriğe geç</a>
<div class="duyuru"><span class="canli" aria-hidden="true"></span>Merkez: Şirinevler · 7/24 su kaçağı tespiti</div>
<header class="ust" id="ust"><div class="kap">
<a class="logo" href="./" aria-label="Tespit Pro Su Kaçağı Tespiti, ana sayfa">${IK.logo}<span class="logo-ad"><span>Tespit <b>Pro</b></span> <small>Su Kaçağı Tespiti</small></span></a>
<nav class="menu" aria-label="Ana menü"><a href="./#yontem">Nasıl buluyoruz</a><a href="./#galeri">Sahadan</a><a href="./#yorumlar">Yorumlar</a><a href="./#bolgeler">Bölgeler</a><a href="./#sss">SSS</a><a href="${s.sade ? "./" : ""}#talep">Talep oluştur</a></nav>
<a class="btn btn-ana" href="tel:${TEL}" aria-label="Ara: ${TEL_GOR}">${IK.tel}<span>${TEL_GOR}</span></a>
<details class="mobil-menu"><summary aria-label="Menü"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M4 7h16M4 12h16M4 17h16"/></svg></summary>
<nav aria-label="Mobil menü"><a href="./">Ana sayfa</a><a href="./#yontem">Nasıl buluyoruz</a><a href="./#bolgeler">Bölgeler</a><a href="su-kacagi-tespiti-fiyati.html">Fiyatı ne belirler</a><a href="tesisatci.html">Tesisatçı</a><a href="ornek-isler.html">Örnek işler</a><a href="su-kacagi-rehberi.html">Su kaçağı rehberi</a><a href="iletisim.html">İletişim</a><a href="${s.sade ? "./" : ""}#talep">Talep oluştur</a></nav></details>
</div></header>
<div class="termal-cizgi" aria-hidden="true"></div>
<main id="icerik">`;

const heroSade = (s) => `<section class="hero"><div class="kap" style="display:block"><nav class="kirinti" aria-label="Sayfa yolu"><a href="./">Ana sayfa</a> <span aria-hidden="true">›</span> <span aria-current="page">${s.h1}</span></nav><h1>${s.heroBaslik}</h1><p class="giris">${s.giris}</p></div></section>`;

const heroDefault = (s) => `<section class="hero"><div class="kap">
<div>
<nav class="kirinti" aria-label="Sayfa yolu"><a href="./">Ana sayfa</a> <span aria-hidden="true">›</span> <span aria-current="page">${s.h1}</span></nav>
<div class="cipler"><span class="cip"><span class="nokta"></span>7/24 açık · gece ve hafta sonu</span><a class="cip" href="${MAPS}"><span class="yildiz">★</span>Google ${puanY()} · ${G.yorum} yorum</a></div>
<h1>${s.heroBaslik}</h1>
<p class="giris">${s.giris}</p>
<div class="btnler"><a class="btn btn-ana" href="tel:${TEL}">${IK.tel}Hemen ara</a><a class="btn btn-wa" href="${WA}">${IK.wa}WhatsApp'tan yaz</a></div>
<p class="semtler">Merkez: <strong>Şirinevler</strong> · Bahçelievler, Esenler, Yenibosna, Güngören, Bakırköy</p>
</div>
<div class="hero-gorsel"><div class="cerceve">${resim(s.heroFoto, s.heroAlt, { oncelik: true })}<span class="tarama" aria-hidden="true"></span></div>
<div class="etiket e1"><strong>Önce buluyoruz, sonra açıyoruz</strong>Tespit kırmadan; onarım onayınızla, yalnızca o noktada.</div>
<a class="etiket e2" href="${MAPS}" style="text-decoration:none"><span class="puan">${puanY()}</span><span><strong>Google puanı</strong>${G.yorum} yorum</span></a>
</div></div></section>`;

const hero = (s) => s.sade ? heroSade(s) : s.tip === "ana" ? heroSlider() : s.tip === "rehber" ? rehberHero(s) : heroDefault(s);

const heroSlider = () => `<section class="hero hero-slider" aria-label="Öne çıkanlar"><div class="kap">
<div class="cipler"><span class="cip"><span class="nokta"></span>7/24 açık · gece ve hafta sonu</span><a class="cip" href="${MAPS}"><span class="yildiz">★</span>Google ${puanY()} · ${G.yorum} yorum</a></div>
<div class="slider" data-slider aria-roledescription="carousel" aria-label="Öne çıkanlar">
${J.slider.map((s, i) => `<div class="slayt" role="group" aria-roledescription="slide" aria-label="${i + 1} / ${J.slider.length}"${i ? " hidden" : ""}>
<div class="slayt-metin">${i ? `<p class="h1">${s.baslik}</p>` : `<h1>${s.baslik}</h1>`}
<p class="giris">${s.metin}</p>
${i ? "" : `<div class="slayt-ortak" data-yer="slayt-metin"><div class="btnler"><a class="btn btn-ana" href="tel:${TEL}">${IK.tel}Hemen ara</a><a class="btn btn-wa" href="${WA}">${IK.wa}WhatsApp'tan yaz</a></div>
<p class="semtler">Merkez: <strong>Şirinevler</strong> · Bahçelievler, Esenler, Yenibosna, Güngören, Bakırköy</p></div>`}
</div>
<div class="hero-gorsel"><div class="durum-satir"><span class="kirmizi-nokta" aria-hidden="true"></span>SAHADAN · ${i + 1} / ${J.slider.length}</div><div class="cerceve">${resim(s.foto, s.alt, { oncelik: i === 0 })}<span class="hud">${s.etiket}</span><span class="tarama" aria-hidden="true"></span></div>
${i ? "" : `<div class="slayt-ortak" data-yer="hero-gorsel"><div class="etiket e1"><strong>Önce buluyoruz, sonra açıyoruz</strong>Tespit kırmadan; onarım onayınızla, yalnızca o noktada.</div>
<a class="etiket e2" href="${MAPS}" style="text-decoration:none"><span class="puan">${puanY()}</span><span><strong>Google puanı</strong>${G.yorum} yorum</span></a></div>`}
</div></div>`).join("\n")}
<div class="slider-kontrol">
<button class="sk-btn sk-onceki" type="button" aria-label="Önceki slayt">‹</button>
<div class="noktalar">${J.slider.map((s, i) => `<button class="nokta-btn" type="button" >${String(i + 1).padStart(2, "0")} // ${s.sekme}</button>`).join("")}</div>
<button class="sk-btn sk-sonraki" type="button" aria-label="Sonraki slayt">›</button>
<button class="sk-btn sk-durdur" type="button" aria-pressed="false"><span>Durdur</span><span class="sr"> slayt geçişini</span></button>
</div>
</div></div></section>`;

const rehberHero = (s) => `<section class="hero"><div class="kap">
<div><nav class="kirinti" aria-label="Sayfa yolu"><a href="./">Ana sayfa</a> <span aria-hidden="true">›</span> <span aria-current="page">${s.h1}</span></nav><h1>${s.h1}</h1><p class="giris">${s.giris}</p>
<div class="btnler"><a class="btn btn-ana" href="tel:${TEL}">${IK.tel}Hemen ara</a><a class="btn btn-wa" href="${WA}">${IK.wa}WhatsApp'tan yaz</a></div></div>
<div class="hero-gorsel"><div class="cerceve">${resim(s.heroFoto, s.heroAlt, { oncelik: true })}</div></div>
</div></section>`;

const rehberGorsel = (r) => r.svg || resim(r.foto, r.alt, { genis: "(max-width:980px) 100vw, 33vw" });

const rehberKart = () => `<section class="bolum" id="rehber" aria-labelledby="rh-bas" style="padding-top:0"><div class="kap">
<div class="bolum-bas"><h2 id="rh-bas">Su kaçağı rehberi.</h2><p>Kaçağı nasıl anlarsınız, ilk ne yapmalısınız? Kısa yazılarla anlatıyoruz.</p></div>
<div class="rehber-izgara">
${J.rehber.map((r) => `<a class="rehber-kart" href="su-kacagi-rehberi.html#${r.slug}"><div class="rehber-gorsel">${rehberGorsel(r)}</div><h3>${r.baslik}</h3><p>${r.ozet}</p><span class="devam">Devamını oku ${IK.ok}</span></a>`).join("\n")}
</div>
<div class="btnler" style="margin-top:28px"><a class="btn btn-hayalet" href="su-kacagi-rehberi.html">Tüm rehber ${IK.ok}</a></div>
</div></section>`;

const rehberSayfasi = (s) => `<section class="bolum" style="padding-top:72px"><div class="kap">
${J.rehber.map((r) => `<article class="makale" id="${r.slug}"><h2>${r.baslik}</h2><p class="makale-ozet">${r.ozet}</p><div class="makale-gorsel">${rehberGorsel(r)}</div><div class="metin">${r.paragraflar.map((p) => `<p>${p}</p>`).join("")}${r.ilgili ? `<p class="ilgili">İlgili: <a href="${r.ilgili[0]}">${r.ilgili[1]}</a></p>` : ""}</div></article>`).join("\n")}
</div></section>${hizmetler()}${talepFormu()}${kapanis}`;

const IKON = {
  kisi: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><circle cx="12" cy="8" r="4"/><path d="M4 21c0-4 4-6 8-6s8 2 8 6"/></svg>',
  pin: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M12 21s-7-6.2-7-11.5A7 7 0 0 1 19 9.5C19 14.8 12 21 12 21z"/><circle cx="12" cy="9.5" r="2.5"/></svg>',
  damla: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M12 3s6 6.5 6 11a6 6 0 0 1-12 0c0-4.5 6-11 6-11z"/></svg>',
};
const talepFormu = () => `<section class="bolum talep" id="talep" aria-labelledby="t-bas" style="padding-top:0"><div class="kap">
<div class="bolum-bas"><h2 id="t-bas">Sorun bildir, talep oluştur.</h2><p>Sorun tipini seçin; mesajınız WhatsApp'ta taslak olarak açılsın. Göndermeye siz karar verirsiniz, bilgiler sitemizde saklanmaz.</p></div>
<form class="talep-form" id="talepForm" novalidate>
<div class="alan"><label for="tf-ad">Ad Soyad <small>(isteğe bağlı)</small></label><div class="girdi">${IKON.kisi}<input id="tf-ad" name="ad" autocomplete="name" maxlength="80"></div></div>
<div class="alan"><label for="tf-tel">Telefon <small>(isteğe bağlı)</small></label><div class="girdi">${IK.tel}<input id="tf-tel" name="tel" type="tel" inputmode="tel" autocomplete="tel" placeholder="05xx xxx xx xx" maxlength="20" aria-describedby="tf-hata"></div></div>
<div class="alan"><label for="tf-semt">Semt</label><div class="girdi">${IKON.pin}<select id="tf-semt" name="semt"><option value="">Seçin</option>${J.bolgeler.map((b) => `<option>${b.ad}</option>`).join("")}<option>Diğer</option></select></div></div>
<fieldset class="alan tam"><legend>Aciliyet</legend><div class="secim-cipler"><label class="cip-sec"><input type="radio" name="zaman" value="Hemen" checked><span>Hemen</span></label><label class="cip-sec"><input type="radio" name="zaman" value="Bugün içinde"><span>Bugün içinde</span></label><label class="cip-sec"><input type="radio" name="zaman" value="Randevu"><span>Randevu</span></label></div></fieldset>
<fieldset class="alan tam"><legend>Sorun tipi <small>(zorunlu)</small></legend><div class="secim-cipler">${J.talepKonulari.map((k) => `<label class="cip-sec"><input type="radio" name="konu" value="${esc(k)}"><span>${IKON.damla}${k}</span></label>`).join("")}</div><p class="hata" id="tf-konu-hata" role="alert" hidden></p></fieldset>
<div class="alan tam"><label for="tf-acik">Açıklama</label><textarea id="tf-acik" name="aciklama" rows="4" maxlength="600" placeholder="Nerede, ne zamandır, neler görüyorsunuz?"></textarea></div>
<p class="hata tam" id="tf-hata" role="alert" hidden></p>
<div class="tam talep-butonlar"><button class="btn btn-wa" type="submit">${IK.wa}WhatsApp'ta mesajı hazırla</button><button class="btn btn-lacivert" type="button" id="beniAra">${IK.wa}Geri arama mesajı hazırla</button></div>
<p class="tam form-not">Düğmeler yalnızca WhatsApp taslağı açar; mesajı WhatsApp'ta sizin göndermeniz gerekir. Beklemek istemezseniz <a href="tel:${TEL}">${TEL_GOR}</a> numarasını arayın.</p>
<div class="yedek tam" id="tf-yedek" role="status" hidden><p></p><div><button class="btn btn-hayalet" type="button" data-k="mesaj">Mesajı kopyala</button><button class="btn btn-hayalet" type="button" data-k="no">Numarayı kopyala</button><a class="btn btn-ana" href="tel:${TEL}">${IK.tel}Ara</a></div></div>
</form></div></section>`;

const yorumKart = (y) => `<article class="yorum-kart"><span class="yildizlar" role="img" aria-label="${y.puan} yıldız">${"★".repeat(Math.round(y.puan || 5))}</span><blockquote>${esc(y.metin.length > 360 ? y.metin.slice(0, 357) + "…" : y.metin)}</blockquote><footer><span class="bas-harf" aria-hidden="true">${esc((y.yazar || "?").trim()[0])}</span><span><strong>${esc(y.yazar)}</strong>${ayYil(y.zaman)} · <span class="google-rozet">Google</span></span></footer></article>`;
// Her yorum HTML'de bir kez. Kayan şeridin görsel kopyalarını script ekler (aria-hidden + inert).
const yorumSeridi = (l) => `<div class="yorum-bant" data-serit><div class="serit-satir"><div class="serit-iz"><div class="serit-grup">${l.map(yorumKart).join("")}</div></div></div></div>`;

const belirtiler = `<section class="koyu belirti" aria-labelledby="b-bas"><div class="kap">
<div><h2 id="b-bas">${J.belirtiler.baslik}</h2><p class="alt">${J.belirtiler.giris}</p><div class="termal-serit" style="max-width:220px;margin-top:28px"></div></div>
<ol>
${J.belirtiler.maddeler.map((m, i) => `<li><span>0${i + 1}</span><strong>${m.baslik}</strong><p>${m.metin}</p><div class="teshis"><b>Kontrol:</b> ${m.teshis}</div></li>`).join("\n")}
</ol></div></section>`;

const yontemler = `<section class="bolum" id="yontem" aria-labelledby="y-bas"><div class="kap">
<div class="bolum-bas"><h2 id="y-bas">${J.yontem.baslik}</h2><p>${J.yontem.giris}</p></div>
<div class="yontem">
<div class="yontem-liste" role="tablist" aria-label="Tespit yöntemleri">
${J.yontem.maddeler.map((m, i) => `<button class="yontem-btn" role="tab" id="yt${i}" aria-controls="yg" aria-selected="${i === 0}" data-foto="${m.foto}" data-srcset="${srcset(m.foto)}" data-alt="${esc(m.alt)}" data-not="${esc(m.baslik)}"><span class="no">0${i + 1}</span><span><strong>${m.baslik}</strong><span class="ym">${m.metin}</span></span></button>`).join("\n")}
</div>
<figure class="yontem-gorsel" id="yg" role="tabpanel" aria-live="polite">${resim(J.yontem.maddeler[0].foto, J.yontem.maddeler[0].alt)}<figcaption>${J.yontem.maddeler[0].baslik}</figcaption></figure>
</div></div></section>`;

const surec = `<section class="bolum" style="padding-top:0" aria-labelledby="s-bas"><div class="kap">
<div class="bolum-bas"><h2 id="s-bas">${J.surec.baslik}</h2><p>${J.surec.giris}</p></div>
<ol class="surec">
${J.surec.adimlar.map((a) => `<li><strong>${a.baslik}</strong><p>${a.metin}</p></li>`).join("\n")}
</ol></div></section>`;

const galeri = `<section class="bolum koyu" id="galeri" aria-labelledby="g-bas" style="background:#0E2B4F"><div class="kap">
<div class="bolum-bas"><h2 id="g-bas" style="color:#fff">${J.galeri.baslik}</h2><p style="color:#B9C6D6">${J.galeri.giris}</p></div>
<div class="galeri">
${J.galeri.fotolar.map((f) => `<figure class="${f.sinif}">${resim(f.foto, f.alt, { genis: f.genis })}<figcaption>${f.etiket}</figcaption></figure>`).join("\n")}
</div></div></section>`;

const yorumlar = () => {
  const l = (G.yorumlar || []).filter((y) => y.metin).slice(0, 8);
  return `<section class="bolum koyu yorum-koyu" id="yorumlar" aria-labelledby="r-bas"><div class="kap">
<div class="bolum-bas"><div class="yorum-bas"><h2 id="r-bas">Müşterilerimiz<br>ne diyor?</h2></div>
<a class="buyuk-puan" href="${MAPS}" style="text-decoration:none"><b>${puanY()}</b><span><span class="yildizlar" role="img" aria-label="5 üzerinden ${puanY()}">★★★★★</span><small>Google'da ${G.yorum} yorum<br>${gunAyYil(G.cekildi)} itibarıyla</small></span></a></div>
${yorumSeridi(l)}
<div class="btnler" style="margin-top:24px"><a class="btn btn-hayalet" href="${MAPS}">Tüm yorumlar ${IK.ok}</a><a class="btn btn-hayalet" href="${YORUM_YAZ}">Yorum yazın</a><button class="btn btn-hayalet" type="button" id="seritDurdur" aria-pressed="false" hidden>Kaydırmayı durdur</button></div>
</div></section>`;
};

const kimlere = `<section class="bolum" style="padding-top:0" aria-labelledby="k-bas"><div class="kap">
<div class="bolum-bas"><h2 id="k-bas">${J.kimlere.baslik}</h2><p>${J.kimlere.giris}</p></div>
<div class="kimlere">
${J.kimlere.maddeler.map((m) => `<div><strong>${m.baslik}</strong><p>${m.metin}</p></div>`).join("\n")}
</div></div></section>`;

const bolgeler = `<section class="bolum" id="bolgeler" aria-labelledby="h-bas" style="padding-top:0"><div class="kap">
<div class="bolum-bas"><h2 id="h-bas">Hizmet bölgelerimiz.</h2><p>Merkezimiz Şirinevler Yeşilbağ Sokak'ta; iş sizin adresinizde yapılır, geliş saatini telefonda kesinleştiririz.</p></div>
<div class="bolge"><nav class="bolge-liste" aria-label="Bölge sayfaları">
${J.bolgeler.map((b) => b.sayfa ? `<a href="${b.sayfa}">${b.ad}<small>Su kaçağı tespiti ${IK.ok}</small></a>` : `<span>${b.ad}<small>Hizmet veriyoruz</small></span>`).join("\n")}
</nav>
<div class="harita"><iframe loading="lazy" title="Tespit Pro konumu, Şirinevler" referrerpolicy="no-referrer-when-downgrade" src="https://maps.google.com/maps?q=${F.enlem},${F.boylam}&z=15&output=embed"></iframe></div>
</div></div></section>`;

const medya = `<section class="bolum" id="videolar" aria-labelledby="v-bas"><div class="kap">
<div class="bolum-bas"><h2 id="v-bas">${J.medya.baslik}</h2><p>${J.medya.giris}</p></div>
<div class="medya">
${J.medya.videolar.map((v) => `<figure><video controls muted playsinline preload="none" poster="img/video-${v.dosya}.webp" aria-label="${esc(v.ad)}"><source src="video/${v.dosya}.mp4" type="video/mp4"></video><figcaption><strong>${v.ad}</strong>${v.metin}</figcaption></figure>`).join("\n")}
</div>
<div class="medya medya-foto">
${J.medya.fotolar.map((f) => `<figure>${resim(f.foto, f.alt, { genis: "(max-width:700px) 50vw, 25vw" })}<figcaption><strong>${f.etiket}</strong></figcaption></figure>`).join("\n")}
</div></div></section>`;
const videoSema = J.medya.videolar.map((v) => `<script type="application/ld+json">${JSON.stringify({ "@context": "https://schema.org", "@type": "VideoObject", name: v.ad, description: v.metin, thumbnailUrl: SITE + "img/video-" + v.dosya + ".webp", contentUrl: SITE + "video/" + v.dosya + ".mp4", uploadDate: J.medya.tarih + "T12:00:00+03:00", duration: v.sure, publisher: { "@id": SITE + "#isletme" } })}</script>`).join("\n");
const OLCUM = `<div class="cerez" id="cerez" role="region" aria-label="Çerez izni" hidden><p>Siteyi iyileştirmek için Google Analytics çerezi kullanmak istiyoruz. <a href="gizlilik.html">Ayrıntılar</a></p><div><button class="btn btn-hayalet" type="button" data-izin="hayir">Reddet</button><button class="btn btn-lacivert" type="button" data-izin="evet">Kabul et</button></div></div>
<script>(function(){var ID="${F.ga}",k="cerezIzni",d=document,c=d.getElementById("cerez"),v=null,kap="ga-disable-"+ID;try{v=localStorage.getItem(k)}catch(e){}
function yukle(){window[kap]=false;if(window.gtag)return;window.dataLayer=window.dataLayer||[];window.gtag=function(){dataLayer.push(arguments)};gtag("js",new Date());gtag("config",ID);var s=d.createElement("script");s.async=true;s.src="https://www.googletagmanager.com/gtag/js?id="+ID;d.head.appendChild(s)}
function sil(){window[kap]=true;d.cookie.split(";").forEach(function(x){var n=x.split("=")[0].trim();if(!/^_ga/.test(n))return;var h=location.hostname.split(".");d.cookie=n+"=;path=/;max-age=0";for(var i=0;i<h.length-1;i++)d.cookie=n+"=;path=/;max-age=0;domain=."+h.slice(i).join(".")})}
function goster(a){c.hidden=!a;d.body.classList.toggle("cerez-acik",a)}
if(v==="evet")yukle();else if(v!=="hayir")goster(true);
c.addEventListener("click",function(e){var b=e.target.closest("[data-izin]");if(!b)return;var x=b.dataset.izin;try{localStorage.setItem(k,x)}catch(e){}goster(false);if(x==="evet")yukle();else sil()});
var z=d.getElementById("izinDegistir");if(z)z.addEventListener("click",function(){goster(true);c.querySelector("button").focus()});
// Kişisel veri yok: yalnız sayfa yolu, düğmenin yeri, sayfanın bölgesi ve hizmeti
window.olcum=function(ad,konum){if(!window.gtag||window[kap])return;gtag("event",ad,{sayfa:location.pathname,konum:konum,bolge:d.body.dataset.bolge||"yok",hizmet:d.body.dataset.hizmet||"yok"})};
function konum(a){var y=[[".sabit","sabit_cubuk"],[".ust","ust"],[".hero","giris"],[".talep","form"],[".sohbet","mesaj_paneli"],[".kapanis","kapanis"],[".alt-bilgi","alt_bilgi"]];for(var i=0;i<y.length;i++)if(a.closest(y[i][0]))return y[i][1];return "govde"}
// window + capture: tek sayım yapılır ve GA'nın otomatik "dış bağlantı" olayı hazır mesajlı wa.me adresini görmez; bağlantı normal açılır
addEventListener("click",function(e){var a=e.target.closest&&e.target.closest("a[href]");if(!a)return;var h=a.getAttribute("href"),t=h.indexOf("tel:")===0,w=h.indexOf("https://wa.me")===0;if(!t&&!w)return;if(window.gtag)e.stopPropagation();olcum(t?"telefon_tiklama":"whatsapp_tiklama",konum(a))},true)})();</script>`;
const kisaca = `<section class="bolum" id="kisaca" aria-labelledby="ks-bas"><div class="kap">
<div class="bolum-bas"><h2 id="ks-bas">${J.kisaca.baslik}</h2></div>
<dl class="kisaca">${J.kisaca.satirlar.map(([a, b]) => `<div><dt>${a}</dt><dd>${b}</dd></div>`).join("")}</dl>
</div></section>`;
const HIZMETLER = J.sayfalar.filter((s) => s.tip === "hizmet");
const hizmetler = (haric, kisa) => `<section class="bolum" id="hizmetler" aria-labelledby="hz-bas" style="padding-top:0"><div class="kap">
<div class="bolum-bas"><h2 id="hz-bas">Hizmetlerimiz.</h2></div>
<div class="kimlere">
${HIZMETLER.filter((h) => h.dosya !== haric).map((h) => `<div><strong><a href="${h.dosya}">${h.h1}</a></strong>${kisa ? "" : `<p>${h.ozet}</p>`}</div>`).join("\n")}
</div></div></section>`;
const hizmetMetni = (s) => s.bolumler.map((b, i) => `<section class="bolum"${i ? ' style="padding-top:0"' : ""} aria-labelledby="hm${i}"><div class="kap">
<div class="bolum-bas"><h2 id="hm${i}">${b.baslik}</h2></div>
<div class="metin">${b.paragraflar.map((p) => `<p>${p}</p>`).join("")}</div>
</div></section>`).join("\n");

const ilgili = (s) => s.ilgili ? `<section class="bolum" style="padding-top:0" aria-label="İlgili sayfalar"><div class="kap"><p class="ilgili">Devamı: ${s.ilgili.map(([d, m]) => `<a href="${d}">${m}</a>`).join(" · ")}</p></div></section>` : "";

const sss = (l) => `<section class="bolum" id="sss" aria-labelledby="q-bas" style="padding-top:0"><div class="kap">
<div class="bolum-bas"><h2 id="q-bas">Sık sorulanlar.</h2></div>
<div class="sss">${l.map(([q, a]) => `<details><summary>${q}</summary><p>${a}</p></details>`).join("\n")}</div>
</div></section>`;

const kapanis = `<section class="kapanis"><div class="kap"><div class="kutu">
<div><h2>Kaçağı var,<br>biz buluruz.</h2><p>Gece ya da gündüz fark etmez. Arayın, belirtileri anlatın; ne yapmanız gerektiğini telefonda söyleyelim.</p></div>
<div><a class="tel" href="tel:${TEL}">${TEL_GOR}</a><div class="btnler"><a class="btn btn-ana" href="tel:${TEL}">${IK.tel}Hemen ara</a><a class="btn btn-wa" href="${WA}">${IK.wa}WhatsApp</a><a class="btn btn-hayalet-acik" href="#talep">Online talep formu</a></div></div>
</div></div></section>`;

const WA_BASE = WA.split("?")[0] + "?text=";
const SOHBET = `<button class="sohbet-ac" id="sohbetAc" type="button" aria-expanded="false" aria-controls="sohbet" aria-label="7/24 WhatsApp · Fotoğraf gönderin">${IK.wa}<span>7/24 WhatsApp · Fotoğraf gönderin</span></button>
<section class="sohbet" id="sohbet" role="dialog" aria-labelledby="sh-bas" hidden>
<header class="sohbet-bas"><div><strong id="sh-bas">Tespit Pro</strong><span class="sohbet-durum">WhatsApp'tan yazın</span></div><button class="sohbet-kapat" id="sohbetKapat" type="button" aria-label="Sohbeti kapat">×</button></header>
<div class="sohbet-govde" id="shGovde" aria-live="polite"><div class="balon gelen">Merhaba! Belirtiyi yazın; WhatsApp'ta taslak olarak açalım, siz gönderin.</div></div>
<div class="hizli">${["Alt kata su iniyor", "Su faturam yüksek", "Duvarda nem var", "Randevu almak istiyorum"].map((t) => `<button type="button">${t}</button>`).join("")}</div>
<form class="sohbet-form" id="shForm"><label class="sr" for="shMetin">Mesajınız</label><textarea id="shMetin" rows="2" maxlength="400" placeholder="Mesajınızı yazın"></textarea><button class="btn btn-wa" type="submit">Hazırla</button></form>
<div class="yedek" id="sh-yedek" role="status" hidden><p></p><div><button class="btn btn-hayalet" type="button" data-k="mesaj">Mesajı kopyala</button><button class="btn btn-hayalet" type="button" data-k="no">Numarayı kopyala</button><a class="btn btn-ana" href="tel:${TEL}">${IK.tel}Ara</a></div></div>
</section>`;
const SCRIPT_B = String.raw`<script>
(function(){
var WA_BASE="${WA_BASE}";
var rm=matchMedia("(prefers-reduced-motion: reduce)").matches;
// Bağlantı öğesi yerine window.open: kullanıcının yazdığı metin GA'nın dış bağlantı ölçümüne düşmez.
function waAc(m,ad,konum){if(window.olcum)olcum(ad,konum);if(navigator.onLine)window.open(WA_BASE+encodeURIComponent(m),"_blank","noopener");yedek(m,konum)}
function kopyala(t,b){var eski=b.textContent;function ok(){b.textContent="Kopyalandı";setTimeout(function(){b.textContent=eski},2000)}
 function el(){var x=document.createElement("textarea");x.value=t;x.style.position="fixed";x.style.opacity="0";document.body.appendChild(x);x.select();var s=false;try{s=document.execCommand("copy")}catch(e){}x.remove();b.focus();if(s)ok();else b.textContent="Kopyalanamadı"}
 if(navigator.clipboard&&window.isSecureContext)navigator.clipboard.writeText(t).then(ok,el);else el()}
// WhatsApp açılmazsa ya da bağlantı yoksa: mesajı/numarayı kopyala veya ara
function yedek(m,konum){var y=document.getElementById(konum==="form"?"tf-yedek":"sh-yedek");y.hidden=false;y.querySelector("p").textContent=navigator.onLine?"WhatsApp açıldıysa mesajı oradan siz gönderin. Açılmadıysa:":"İnternet bağlantınız yok görünüyor. Mesajı kopyalayabilir veya arayabilirsiniz:";
 y.querySelector("[data-k=mesaj]").onclick=function(){kopyala(m,this)};y.querySelector("[data-k=no]").onclick=function(){kopyala("${TEL_GOR}",this)}}
var sl=document.querySelector("[data-slider]");
if(sl){
 var sd=[].slice.call(sl.querySelectorAll(".slayt")),nk=[].slice.call(sl.querySelectorAll(".nokta-btn")),pb=sl.querySelector(".sk-durdur"),i=0,t=null,elle=false,ustte=false,odakta=false;
 var ortak=[].slice.call(sl.querySelectorAll(".slayt-ortak"));
 function git(n){i=(n+sd.length)%sd.length;ortak.forEach(function(o){sd[i].querySelector("."+o.dataset.yer).appendChild(o)});sd.forEach(function(s,k){s.hidden=k!==i});nk.forEach(function(b,k){b.setAttribute("aria-current",k===i?"true":"false")})}
 function guncelle(){clearInterval(t);t=null;if(!rm&&!elle&&!ustte&&!odakta)t=setInterval(function(){git(i+1)},6000)}
 sl.addEventListener("mouseenter",function(){ustte=true;guncelle()});
 sl.addEventListener("mouseleave",function(){ustte=false;guncelle()});
 sl.addEventListener("focusin",function(){odakta=true;guncelle()});
 sl.addEventListener("focusout",function(){odakta=false;guncelle()});
 pb.addEventListener("click",function(){elle=!elle;pb.setAttribute("aria-pressed",String(elle));pb.querySelector("span").textContent=elle?"Oynat":"Durdur";guncelle()});
 sl.querySelector(".sk-onceki").addEventListener("click",function(){git(i-1)});
 sl.querySelector(".sk-sonraki").addEventListener("click",function(){git(i+1)});
 nk.forEach(function(b,k){b.addEventListener("click",function(){git(k)})});
 git(0);guncelle();
}
var yb=document.querySelector("[data-serit]");
if(yb&&!rm){
 var s1=yb.querySelector(".serit-satir"),g=s1.querySelector(".serit-grup"),kop=function(){var c=g.cloneNode(true);c.setAttribute("aria-hidden","true");c.inert=true;return c};
 var s2=document.createElement("div");s2.className="serit-satir ters";s2.setAttribute("aria-hidden","true");s2.inert=true;
 var iz=document.createElement("div");iz.className="serit-iz";for(var q=0;q<2;q++){var c2=kop();[].slice.call(c2.children).reverse().forEach(function(x){c2.appendChild(x)});iz.appendChild(c2)}
 s2.appendChild(iz);s1.querySelector(".serit-iz").appendChild(kop());yb.appendChild(s2);yb.classList.add("kayan");
 var sd2=document.getElementById("seritDurdur");sd2.hidden=false;sd2.addEventListener("click",function(){var d=yb.classList.toggle("durdu");sd2.setAttribute("aria-pressed",String(d));sd2.textContent=d?"Kaydırmayı başlat":"Kaydırmayı durdur"});
}
var mm=document.querySelector(".mobil-menu");
if(mm){mm.addEventListener("click",function(e){if(e.target.closest("nav a"))mm.open=false});document.addEventListener("keydown",function(e){if(e.key==="Escape"&&mm.open){mm.open=false;mm.querySelector("summary").focus()}});document.addEventListener("click",function(e){if(mm.open&&!mm.contains(e.target))mm.open=false})}
var f=document.getElementById("talepForm");
if(f){
 var hata=document.getElementById("tf-hata"),kh=document.getElementById("tf-konu-hata");
 function hataGoster(el,m){hata.textContent=m;hata.hidden=false;el.setAttribute("aria-invalid","true");el.focus()}
 f.addEventListener("submit",function(e){
  e.preventDefault();hata.hidden=true;f.tel.removeAttribute("aria-invalid");kh.hidden=true;
  var ad=f.ad.value.trim(),tel=f.tel.value.replace(/[\s()\-]/g,""),konu=f.querySelector('input[name="konu"]:checked');
    if(tel&&!/^(?:\+?90|0)?5\d{9}$/.test(tel))return hataGoster(f.tel,"Geçerli bir cep telefonu numarası yazın (05xx xxx xx xx) ya da alanı boş bırakın.");
  if(!konu){kh.textContent="Lütfen bir sorun tipi seçin.";kh.hidden=false;f.konu[0].focus();return}
  var m=["Merhaba, su kaçağı için talep oluşturmak istiyorum.","Sorun: "+konu.value,"Zaman: "+f.zaman.value];
  if(f.semt.value)m.push("Semt: "+f.semt.value);if(ad)m.push("Ad: "+ad);if(tel)m.push("Telefon: "+f.tel.value.trim());
  var acik=f.aciklama.value.trim();if(acik)m.push("Açıklama: "+acik);
  waAc(m.join("\n"),"talep_taslagi","form");
 });
}
var ba=document.getElementById("beniAra");
if(ba)ba.addEventListener("click",function(){var ad=f.ad.value.trim(),tel=f.tel.value.trim(),m="Merhaba, beni arayın.";if(ad)m+=" Adım: "+ad+".";if(tel)m+=" Telefon: "+tel;waAc(m,"geri_arama_taslagi","form")});
var sb=document.getElementById("sohbetAc");
if(sb){
 var sh=document.getElementById("sohbet"),sk=document.getElementById("sohbetKapat"),tx=document.getElementById("shMetin"),gv=document.getElementById("shGovde"),sf=document.getElementById("shForm");
 function balon(m,c){var d=document.createElement("div");d.className="balon "+c;d.textContent=m;gv.appendChild(d);gv.scrollTop=gv.scrollHeight}
 function sohbetGoster(a){sh.hidden=!a;sb.setAttribute("aria-expanded",String(a));if(a)tx.focus();else sb.focus()}
 sb.addEventListener("click",function(){sohbetGoster(sh.hidden)});
 sk.addEventListener("click",function(){sohbetGoster(false)});
 document.addEventListener("keydown",function(e){if(e.key==="Escape"&&!sh.hidden)sohbetGoster(false)});
 [].slice.call(sh.querySelectorAll(".hizli button")).forEach(function(b){b.addEventListener("click",function(){tx.value=b.textContent;tx.focus()})});
 sf.addEventListener("submit",function(e){e.preventDefault();var t=tx.value.trim();if(!t){tx.focus();return}balon(t,"giden");tx.value="";balon("Taslak hazır. Mesaj, WhatsApp'ta gönder düğmesine bastığınızda bize ulaşır.","gelen");waAc(t,"sohbet_taslagi","mesaj_paneli")});
}
})();
</script>`;

const alt = () => `</main>
<footer class="alt-bilgi"><div class="kap">
<div><a class="logo" href="./">${IK.logo}<span class="logo-ad"><span>Tespit <b>Pro</b></span> <small>Su Kaçağı Tespiti</small></span></a><p>Kırmadan su kaçağı tespiti ve noktasal onarım.<br>${ADRES}</p><p style="margin-top:10px"><a href="tel:${TEL}">${TEL_GOR}</a> · Her gün 24 saat</p></div>
<div><h3>Hizmetler</h3><ul>${HIZMETLER.map((h) => `<li><a href="${h.dosya}">${h.h1}</a></li>`).join("")}<li><a href="ornek-isler.html">Örnek işler</a></li><li><a href="hakkimizda.html">Hakkımızda</a></li><li><a href="iletisim.html">İletişim</a></li><li><a href="gizlilik.html">Gizlilik ve çerezler</a></li></ul></div>
<div><h3>Bölgeler</h3><ul>${J.bolgeler.filter((b) => b.sayfa).map((b) => `<li><a href="${b.sayfa}">${b.ad} su kaçağı tespiti</a></li>`).join("")}<li><a href="su-kacagi-rehberi.html">Su kaçağı rehberi</a></li></ul></div>
<div><h3>Google</h3><ul><li><a href="${MAPS}">Haritalar'da yol tarifi</a></li><li><a href="${MAPS}">Google yorumları (${puanY()} ★)</a></li><li><a href="${YORUM_YAZ}">Yorum yazın</a></li></ul></div>
<p class="telif">© ${new Date().getFullYear()} Tespit Pro. Fotoğraflar Tespit Pro'ya aittir. <span class="imza">Site tasarım: <a href="https://www.erenkoybilgisayar.com.tr/">Erenköy Bilgisayar Teknik Servis</a></span></p>
</div></footer>
<div class="sabit"><a class="btn btn-ana" href="tel:${TEL}">${IK.tel}Ara</a><a class="btn btn-wa" href="${WA}">${IK.wa}WhatsApp</a></div>
<script>
(function(){var u=document.getElementById("ust");addEventListener("scroll",function(){u.classList.toggle("kaydi",scrollY>8)},{passive:true});
var g=document.getElementById("yg");if(!g)return;var im=g.querySelector("img"),fc=g.querySelector("figcaption"),b=[].slice.call(document.querySelectorAll(".yontem-btn"));
b.forEach(function(x,i){x.addEventListener("click",function(){b.forEach(function(y){y.setAttribute("aria-selected",y===x)});var f=x.dataset.foto;im.srcset=x.dataset.srcset;im.src="img/"+f+"-800.webp";im.alt=x.dataset.alt;fc.textContent=x.dataset.not});
x.addEventListener("keydown",function(e){var k={ArrowDown:1,ArrowRight:1,ArrowUp:-1,ArrowLeft:-1}[e.key];if(k){e.preventDefault();var n=b[(i+k+b.length)%b.length];n.focus();n.click()}})});})();
</script>
${SOHBET}
${SCRIPT_B}
${OLCUM}
</body></html>`;

const bolgeMetni = (ad, paragraflar, mahalleler) => `<section class="bolum" aria-labelledby="m-bas"><div class="kap">
<div class="bolum-bas"><h2 id="m-bas">${ad}'${/ı|a|o|u/.test(ad.match(/[aeıioöuü](?=[^aeıioöuü]*$)/i)[0].toLowerCase()) ? "da" : "de"} su kaçağı tespiti.</h2></div>
<div class="metin">${paragraflar.map((p) => `<p>${p}</p>`).join("")}<div class="mahalleler">${mahalleler.map((m) => `<span>${m}</span>`).join("")}</div></div>
</div></section>`;

const SAYFALAR = [...J.sayfalar, J.rehberSayfa].map((ham) => {
  const rehber = ham.tip === "rehber";
  const s = { ...ham, sss: rehber ? [] : ham.tip === "ana" ? SSS_ORTAK : ham.sssEk };
  if (rehber || ham.makale) s.ekSema = `<script type="application/ld+json">${JSON.stringify({ "@context": "https://schema.org", "@type": "Article", headline: ham.h1, description: ham.aciklama, image: SITE + `img/${ham.heroFoto}-1600.webp`, mainEntityOfPage: SITE + ham.dosya, author: { "@id": SITE + "#isletme" }, publisher: { "@type": "Organization", name: F.ad, logo: { "@type": "ImageObject", url: SITE + "logo.svg" } } })}</script>`;
  if ((ham.tip === "hizmet" && !ham.makale) || ham.tip === "bolge") s.ekSema = `<script type="application/ld+json">${JSON.stringify({ "@context": "https://schema.org", "@type": "Service", name: ham.h1, serviceType: ham.hizmet || "Kırmadan su kaçağı tespiti", description: ham.aciklama, url: SITE + ham.dosya, provider: { "@id": SITE + "#isletme" }, areaServed: (ham.bolge ? [ham.bolge] : F.alanlar).map((n) => ({ "@type": "Place", name: n + ", İstanbul" })) })}</script>`;
  if (ham.tip === "kurum") s.ekSema = `<script type="application/ld+json">${JSON.stringify({ "@context": "https://schema.org", "@type": { "hakkimizda.html": "AboutPage", "iletisim.html": "ContactPage" }[ham.dosya] || "WebPage", name: ham.h1, url: SITE + ham.dosya, about: { "@id": SITE + "#isletme" } })}</script>`;
  if (ham.tip === "ana" || ham.medya) s.ekSema = videoSema;
  s.govde = () => s.sade ? hizmetMetni(s) : s.bolumler ? hizmetMetni(s) + ilgili(s) + (s.sss.length ? sss(s.sss) : "") + (s.medya ? medya : "") + (s.tip === "kurum" ? yorumlar() : "") + hizmetler(s.dosya) + talepFormu() + kapanis : s.tip === "ana"
    ? belirtiler + kisaca + hizmetler() + yontemler + surec + galeri + medya + rehberKart() + yorumlar() + kimlere + bolgeler + sss(SSS_ORTAK) + talepFormu() + kapanis
    : rehber ? rehberSayfasi(s)
    : bolgeMetni(s.bolge, s.paragraflar, s.mahalleler) + hizmetMetni({ bolumler: s.bolumlerEk }) + sss(s.sss) + yontemler + yorumlar() + hizmetler("", true) + talepFormu() + kapanis;
  return s;
});

(async () => {
  const GJ = path.join(__dirname, "google.json");
  try { G = JSON.parse(fs.readFileSync(GJ, "utf8")); } catch {}
  if (!G || Date.now() - new Date(G.cekildi) > 12 * 3600e3) try {   // 12 saatten yeni kayıt varsa Places yeniden sorulmaz
    const ayar = require("C:/Users/ben/Desktop/Musteri-Avcisi-Pro/veri/ayarlar.json");
    const yeni = await require("C:/Users/ben/Desktop/Musteri-Avcisi-Pro/places.js").detay(ayar.placesKey, PLACE_ID);
    if (!yeni || !yeni.puan) throw new Error("boş yanıt");
    G = { cekildi: new Date().toISOString(), ...yeni };
    fs.writeFileSync(GJ, JSON.stringify(G, null, 1));
  } catch (e) { console.log("Google verisi alınamadı, son kayıt kullanılıyor:", e.message); }
  if (!G) { console.error("google.json yok ve Google'a ulaşılamadı. Uydurma puanla derlenmez."); process.exit(1); }
  const CIKIS = path.join(__dirname, "docs");
  fs.mkdirSync(CIKIS, { recursive: true });
  const bugun = new Date().toLocaleDateString("sv-SE", { timeZone: "Europe/Istanbul" });
  // lastmod yalnız içerik değişince ilerler: sayfanın Google verisinden ve yıldan arındırılmış özeti tutulur
  const LM = path.join(__dirname, "lastmod.json"), gercekG = G;
  let lm = {}; try { lm = JSON.parse(fs.readFileSync(LM, "utf8")); } catch {}
  for (const s of SAYFALAR) {
    G = { puan: 0, yorum: 0, yorumlar: [], cekildi: 0 };
    const oz = require("crypto").createHash("sha1").update((ust(s) + hero(s) + s.govde(s) + alt()).replace(/© \d{4}/, "")).digest("hex").slice(0, 12);
    G = gercekG;
    if (lm[s.dosya]?.oz !== oz) lm[s.dosya] = { oz, tarih: bugun };
    const f = path.join(CIKIS, s.dosya);
    let eski = null; try { eski = fs.readFileSync(f, "utf8"); } catch {}
    fs.writeFileSync(f, koru(eski, ust(s) + hero(s) + s.govde(s) + alt()));
  }
  fs.writeFileSync(LM, JSON.stringify(lm, null, 1));
  // 404: her derinlikte çalışsın diye göreli adresler kök adrese çevrilir
  const y4 = { dosya: "404.html", sade: true, noindex: true, tip: "404", baslik: "Sayfa bulunamadı | Tespit Pro", aciklama: "Aradığınız sayfa bulunamadı.", h1: "Sayfa bulunamadı", heroBaslik: "Sayfa<br><em>bulunamadı.</em>", giris: "Adres değişmiş veya yanlış yazılmış olabilir. Aşağıdan devam edebilir ya da bizi arayabilirsiniz.", heroFoto: "termal-duvar", sss: [] };
  fs.writeFileSync(path.join(CIKIS, "404.html"), (ust(y4) + hero(y4) + hizmetler("", true) + alt()).replace(/ (href|src|srcset|imagesrcset)="(?!https?:|tel:|#|\/|data:)(?:\.\/)?/g, ' $1="/').replace(/, img\//g, ", /img/"));
  fs.copyFileSync(path.join(__dirname, "style.css"), path.join(CIKIS, "style.css"));
  fs.writeFileSync(path.join(CIKIS, "logo.svg"), IK.logo.replace("<svg ", '<svg xmlns="http://www.w3.org/2000/svg" ').replace(' aria-hidden="true"', ""));
  // Elle tutulan ek sayfalar (docs/ içinde hazır durur, site haritasına ve llms.txt'ye eklenir)
  const EK = (J.ekSayfalar || []).filter((x) => fs.existsSync(path.join(CIKIS, x.dosya)));
  const HEPSI = [...SAYFALAR, ...EK];
  fs.writeFileSync(path.join(CIKIS, "sitemap.xml"), `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${HEPSI.map((s) => `<url><loc>${SITE}${s.dosya === "index.html" ? "" : s.dosya}</loc>${lm[s.dosya] ? `<lastmod>${lm[s.dosya].tarih}</lastmod>` : ""}</url>`).join("\n")}\n</urlset>\n`);
  fs.writeFileSync(path.join(CIKIS, "robots.txt"), `User-agent: *\nAllow: /\n\n# Yapay zekâ asistanları ve arama botları\n${["Googlebot","GPTBot","OAI-SearchBot","ChatGPT-User","ClaudeBot","Claude-SearchBot","Claude-User","PerplexityBot","Perplexity-User","Google-Extended","Applebot","Applebot-Extended","Bingbot","YandexBot"].map((b) => "User-agent: " + b).join("\n")}\nAllow: /\n\nSitemap: ${SITE}sitemap.xml\n`);
  fs.writeFileSync(path.join(CIKIS, "llms.txt"), `# ${F.ad}\n\n> ${F.tanitim}\n\nDiğer yazımlar: ${F.digerAd.join(", ")}. Araç arıza tespit cihazı (OBD) satan aynı adlı markayla ilgisi yoktur.\n\n## İletişim\n- Telefon: ${TEL_GOR}\n- Adres: ${ADRES}\n- Çalışma saatleri: her gün 24 saat\n- Google Haritalar: ${MAPS}\n\n## Hizmetler\n${F.hizmetler.map((h) => "- " + h).join("\n")}\n\n## Hizmet bölgeleri\n${F.alanlar.join(", ")} (İstanbul)\n\n## Sık sorulanlar\n${[...SSS_ORTAK, ...J.sayfalar.flatMap((x) => x.sssEk)].map(([q, a]) => `### ${q}\n${a}`).join("\n\n")}\n\n## Sayfalar\n${HEPSI.map((s) => `- [${s.h1}](${SITE}${s.dosya === "index.html" ? "" : s.dosya})`).join("\n")}\n`);
  fs.writeFileSync(path.join(CIKIS, ".nojekyll"), "");
  fs.writeFileSync(path.join(CIKIS, INDEXNOW + ".txt"), INDEXNOW);
  console.log("Yazıldı:", SAYFALAR.length, "sayfa | Google:", puanY(), "puan,", G.yorum, "yorum,", (G.yorumlar || []).length, "yorum metni");
})();
