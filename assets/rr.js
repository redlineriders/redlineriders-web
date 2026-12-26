// Redline Riders weboldal - kozos mag (2026-09-30).
// MIERT KOZOS: a /join es a /route oldal ugyanazt a nyelvvalasztast, bolt-gombot es RPC-hivast
// hasznalja; az App Store / Google Play link elesitesekor EGY helyen kell atirni (BOLT).
// A kulcs PUBLISHABLE: nyilvanosnak keszult (az appban is benne van); a 128 ota az anon
// szerep csak a nyilvanos DEFINER fuggvenyeket hivhatja (136, 137, 195).
(function () {
  var SB_URL = 'https://uhikqhpaafgkhbqeurpa.supabase.co';
  var SB_KEY = 'sb_publishable_QVw4zARsatpfjw2lVXeXBg_Js3bOXEp';
  var NYELVEK = ['hu', 'de', 'en'];
  // Sorrend: URL ?lang= > a latogato korabbi valasztasa > a telefon/bongeszo nyelve > angol.
  // MIERT a latogato nyelve (Zsolt 2026-09-30): az oldalt a MEGHIVOTT / a posztert beolvaso olvassa.
  function nyelvValaszt() {
    var p = new URLSearchParams(location.search).get('lang');
    if (p && NYELVEK.indexOf(p) >= 0) return p;
    try { var m = localStorage.getItem('rr_lang'); if (m && NYELVEK.indexOf(m) >= 0) return m; } catch (e) {}
    var lista = navigator.languages || [navigator.language || 'en'];
    for (var i = 0; i < lista.length; i++) {
      var k = String(lista[i]).slice(0, 2).toLowerCase();
      if (NYELVEK.indexOf(k) >= 0) return k;
    }
    return 'en';
  }
  function nyelvSav(hely, aktiv, valt) {
    hely.textContent = '';
    NYELVEK.forEach(function (k) {
      var b = document.createElement('button');
      b.type = 'button';
      b.textContent = k.toUpperCase();
      if (k === aktiv) b.className = 'aktiv';
      b.onclick = function () { try { localStorage.setItem('rr_lang', k); } catch (e) {} valt(k); };
      hely.appendChild(b);
    });
  }
  function platform() {
    var ua = navigator.userAgent || '';
    if (/iPhone|iPad|iPod/.test(ua)) return 'ios';
    if (/Android/.test(ua)) return 'android';
    if (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1) return 'ios'; // iPadOS asztali UA-val
    return 'desktop';
  }
  // LETOLTES CIME (2026-12-26, Zsolt): az app megjeleneseig a varolistara visz. A bolt csak EN/DE, a magyar az
  // angolra megy. ELESITESKOR ITT kell a platform szerinti App Store / Play linkre cserelni.
  function letoltesUrl(nyelv) {
    return 'https://shop.redlineriders.com' + (nyelv === 'de' ? '/de' : '') + '/pages/app';
  }
  // MEGOSZTAS-KOD: 5 jegy (kozossegi) vagy 10 jegy (barati), 0 / O / 1 / I nelkul, legalabb egy szamjeggyel (194).
  function kodTisztit(s) {
    var k = String(s || '').toUpperCase().replace(/[^0-9A-Z]/g, '');
    return /^([2-9A-HJ-NP-Z]{5}|[2-9A-HJ-NP-Z]{10})$/.test(k) && /[2-9]/.test(k) ? k : null;
  }
  // Amikor az app elesedik: ide jon az url, es a gomb link lesz. Egy QR - minden platform.
  var BOLT = {
    ios: { hu: 'Hamarosan az App Store-ban', de: 'Bald im App Store', en: 'Coming soon to the App Store' },
    android: { hu: 'Hamarosan Androidra', de: 'Bald für Android', en: 'Coming soon for Android' }
  };
  // elsodleges (2026-10-11): az ut-oldalon a letoltes a fo teendo -> feher gomb. A /join e nelkul hivja (valtozatlan).
  function boltGombok(nyelv, elsodleges) {
    var p = platform();
    var melyik = p === 'desktop' ? ['ios', 'android'] : [p];
    return melyik.map(function (k) {
      var d = document.createElement('a');
      d.href = letoltesUrl(nyelv);
      d.className = elsodleges ? 'gomb' : 'gomb masodlagos';
      d.style.cursor = 'pointer';
      d.textContent = BOLT[k][nyelv];
      return d;
    });
  }
  // LETOLTES-SAV (2026-10-11, Zsolt): a falikep QR-jebol erkezo latogato fo teendoje a letoltes, de a bolt-gombok
  // a lap aljan vannak -> alul egy mindig latszo sav feher gombbal. 2026-12-26 ota a letoltesUrl-re visz.
  // MIERT also sav es nem gomb a cim alatt: az gorgeteskor eltunne, a sav vegig ott van, es nem takar tartalmat.
  var SAV = { hu: 'APP LETÖLTÉSE', de: 'APP HOLEN', en: 'GET THE APP' };
  function letoltesFelirat(nyelv) { return SAV[nyelv] || SAV.en; }
  function letoltesSav(nyelv) {
    var regi = document.getElementById('letoltes-sav');
    if (regi) regi.remove();
    var sav = document.createElement('div');
    sav.id = 'letoltes-sav';
    sav.className = 'letoltes-sav';
    var belso = document.createElement('div');
    belso.className = 'letoltes-belso';
    // A logo LINK a fooldalra (Zsolt, 2026-10-11): aki a QR-bol jon, igy a weboldalt is megtalalja.
    var logo = document.createElement('a');
    logo.href = '/';
    logo.className = 'logo letoltes-logo';
    var p1 = document.createElement('span');
    p1.className = 'piros';
    p1.textContent = 'REDLINE';
    logo.appendChild(p1);
    logo.appendChild(document.createTextNode('\u00a0RIDERS'));
    var g = document.createElement('a');
    g.className = 'gomb letoltes-gomb';
    g.textContent = letoltesFelirat(nyelv);
    g.href = letoltesUrl(nyelv);
    belso.appendChild(logo);
    belso.appendChild(g);
    sav.appendChild(belso);
    document.body.appendChild(sav);
    document.body.classList.add('van-sav');
  }
  function rpc(nev, parameterek) {
    return fetch(SB_URL + '/rest/v1/rpc/' + nev, {
      method: 'POST',
      headers: { apikey: SB_KEY, 'Content-Type': 'application/json' },
      body: JSON.stringify(parameterek)
    }).then(function (v) {
      if (!v.ok) throw new Error('HTTP ' + v.status);
      return v.json();
    });
  }
  // Csak a sajat Storage-bol jovo kepet engedjuk be (a DB-ben tarolt URL ne vihessen mashova).
  function biztonsagosKep(u) {
    return typeof u === 'string' && u.indexOf(SB_URL + '/storage/') === 0 ? u : null;
  }
  window.RR = { nyelvValaszt: nyelvValaszt, nyelvSav: nyelvSav, platform: platform,
    boltGombok: boltGombok, rpc: rpc, biztonsagosKep: biztonsagosKep };
  window.RR.letoltesSav = letoltesSav;
  window.RR.letoltesUrl = letoltesUrl;
  window.RR.letoltesFelirat = letoltesFelirat;
  window.RR.kodTisztit = kodTisztit;
})();
