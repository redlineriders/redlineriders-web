// Redline Riders weboldal - az ut-vonal es az elo terkep (2026-12-26). Hasznalja: r.html, 404.html (/route).
// MUKODES: elobb MINDIG a vonal jelenik meg sotet hatteren (SVG, halozat nelkul), es ha a sajat terkepszerver
// valaszol, a terkep foleje kerul. MIERT: a szerver a launchig csak munka kozben fut, es utana is kieshet -
// a latogato igy sosem lat ures dobozt.
// A VONAL KOORDINATAI NEM MENNEK EL A TERKEPSZERVERNEK: a bongeszo rajzolja ra, a szerver csak a terkepreszletek
// kereset latja. NE valtsuk statikus kep-URL-re: annak a cimeben benne lenne a teljes vonal (a baratinal az otthon).
// A MapLibre HELYBEN van (assets/maplibre-gl.js, 5.24.2, BSD-3): kulso betoltes nincs. Csak akkor toltodik, ha kell.
(function () {
  var STILUS = 'https://maps.redlineriders.com/styles/redline-dark/style.json';
  var VAR_MS = 6000;
  var NS = 'http://www.w3.org/2000/svg';
  var SZ = {
    hu: { nagy: 'Nagyítás', zar: 'Bezárás' },
    de: { nagy: 'Vergrößern', zar: 'Schließen' },
    en: { nagy: 'Enlarge', zar: 'Close' }
  };
  var konyvtar = null, elozo = null;
  function svgEl(tag, attr) {
    var e = document.createElementNS(NS, tag);
    for (var k in attr) e.setAttribute(k, attr[k]);
    return e;
  }
  function pontok(koord) {
    return (Array.isArray(koord) ? koord : []).filter(function (p) {
      return Array.isArray(p) && isFinite(p[0]) && isFinite(p[1]);
    }).map(function (p) { return [Number(p[0]), Number(p[1])]; });
  }
  function vonalSvg(koord) {
    var pts = pontok(koord);
    if (pts.length < 2) return null;
    var latK = 0;
    pts.forEach(function (p) { latK += p[1]; });
    var kx = Math.cos(latK / pts.length * Math.PI / 180);
    var xy = pts.map(function (p) { return [p[0] * kx, -p[1]]; });
    var minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
    xy.forEach(function (p) {
      if (p[0] < minX) minX = p[0]; if (p[0] > maxX) maxX = p[0];
      if (p[1] < minY) minY = p[1]; if (p[1] > maxY) maxY = p[1];
    });
    // NORMALIZALAS (2026-10-11): a nyers fokok (pl. 6.77 / -48.62) egy ~0.01 fokos viewBox-ban harmincezerszeres
    // nagyitast jelentettek. A Safari (WebKit) az SVG-utvonalat csokkentett pontossaggal szamolja, es ekkora
    // nagyitasnal a vonal eltunt - minel rovidebb az ut, annal biztosabban (az 1 km-es Giengen Szivverese ures volt).
    // Most minden pont egy 1000-es skalara kerul a kozeppontbol, igy a nagyitas kicsi es utmerettol fuggetlen.
    var x0 = (minX + maxX) / 2, y0 = (minY + maxY) / 2;
    var sk = 1000 / (Math.max(maxX - minX, maxY - minY) || 0.0001);
    xy = xy.map(function (p) { return [(p[0] - x0) * sk, (p[1] - y0) * sk]; });
    var svg = svgEl('svg', { viewBox: '-580 -580 1160 1160', 'class': 'vonal' });
    var d = xy.map(function (p, i) { return (i ? 'L' : 'M') + p[0].toFixed(3) + ' ' + p[1].toFixed(3); }).join(' ');
    [['#F5F5F5', 8], ['#E63030', 4]].forEach(function (u) {
      svg.appendChild(svgEl('path', { d: d, fill: 'none', stroke: u[0], 'stroke-width': u[1],
        'stroke-linecap': 'round', 'stroke-linejoin': 'round', 'vector-effect': 'non-scaling-stroke' }));
    });
    [xy[0], xy[xy.length - 1]].forEach(function (p) {
      svg.appendChild(svgEl('circle', { cx: p[0], cy: p[1], r: 25.5, fill: '#F5F5F5' }));
      svg.appendChild(svgEl('circle', { cx: p[0], cy: p[1], r: 15.3, fill: '#E63030' }));
    });
    return svg;
  }
  function konyvtarat() {
    if (konyvtar) return konyvtar;
    konyvtar = new Promise(function (jo, rossz) {
      var c = document.createElement('link');
      c.rel = 'stylesheet'; c.href = '/assets/maplibre-gl.css?v=5.24.2';
      // A stiluslapot IS megvarjuk: a MapLibre a meretezeshez es a feliratokhoz szamit ra.
      var css = new Promise(function (ok, nem) { c.onload = ok; c.onerror = nem; });
      document.head.appendChild(c);
      var s = document.createElement('script');
      s.src = '/assets/maplibre-gl.js?v=5.24.2';
      s.onload = function () { css.then(function () { jo(window.maplibregl); }, function () { konyvtar = null; rossz(new Error('maplibre css')); }); };
      s.onerror = function () { konyvtar = null; rossz(new Error('maplibre')); };
      document.head.appendChild(s);
    });
    return konyvtar;
  }
  function stilus() {
    var ac = new AbortController();
    var ora = setTimeout(function () { ac.abort(); }, VAR_MS);
    return fetch(STILUS, { signal: ac.signal }).then(function (v) {
      if (!v.ok) throw new Error('HTTP ' + v.status);
      return v.json();
    }).finally(function () { clearTimeout(ora); });
  }
  function ikon(d) {
    var s = svgEl('svg', { viewBox: '0 0 24 24', width: 22, height: 22 });
    s.appendChild(svgEl('path', { d: d, fill: 'none', stroke: '#F5F5F5', 'stroke-width': 2, 'stroke-linecap': 'round' }));
    return s;
  }
  function terkep(hely, koord, nyelv) {
    if (elozo) { elozo(); elozo = null; }
    var t = SZ[nyelv] || SZ.en;
    var pts = pontok(koord);
    var svg = vonalSvg(pts);
    if (!svg) return;
    hely.appendChild(svg);
    var el = true, map = null, billentyu = null;
    elozo = function () {
      el = false;
      document.body.classList.remove('terkep-nyitva');
      if (billentyu) document.removeEventListener('keydown', billentyu);
      if (map) map.remove();
    };
    // Elobb a stilus: ha a szerver nem el, a latogato az 1 MB-os konyvtarat le sem tolti.
    stilus().then(function (st) {
      return el ? konyvtarat().then(function (ml) { return [st, ml]; }) : null;
    }).then(function (x) {
      if (!x || !el || !x[1]) return;
      var ml = x[1];
      var doboz = document.createElement('div');
      doboz.className = 'elo-terkep';
      hely.appendChild(doboz);
      var hatar = new ml.LngLatBounds(pts[0], pts[0]);
      pts.forEach(function (p) { hatar.extend(p); });
      map = new ml.Map({ container: doboz, style: x[0], bounds: hatar, fitBoundsOptions: { padding: 36 },
        dragRotate: false, pitchWithRotate: false, touchPitch: false, maxZoom: 17,
        attributionControl: { compact: true, customAttribution: '<a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">© OpenStreetMap</a>' } });
      // A KIS TERKEP ALLO KEP, mint az appban (Zsolt 2026-12-26): nagyitani csak megnyitva lehet.
      // ELVETVE: ket ujjas nagyitas mar a lapon - mellette a megnyito gombnak nem volt ertelme.
      function mozgathato(igen) {
        ['scrollZoom', 'boxZoom', 'dragPan', 'keyboard', 'doubleClickZoom', 'touchZoomRotate'].forEach(function (n) {
          if (igen) map[n].enable(); else map[n].disable();
        });
      }
      mozgathato(false);
      map.touchZoomRotate.disableRotation();
      map.keyboard.disableRotation();
      map.on('load', function () {
        if (!el) return;
        map.addSource('ut', { type: 'geojson', data: { type: 'Feature', properties: {}, geometry: { type: 'LineString', coordinates: pts } } });
        map.addSource('vegek', { type: 'geojson', data: { type: 'Feature', properties: {}, geometry: { type: 'MultiPoint', coordinates: [pts[0], pts[pts.length - 1]] } } });
        [['ut-szegely', '#F5F5F5', 8], ['ut-vonal', '#E63030', 4]].forEach(function (u) {
          map.addLayer({ id: u[0], type: 'line', source: 'ut', layout: { 'line-cap': 'round', 'line-join': 'round' },
            paint: { 'line-color': u[1], 'line-width': u[2] } });
        });
        map.addLayer({ id: 'vegek', type: 'circle', source: 'vegek',
          paint: { 'circle-radius': 4, 'circle-color': '#E63030', 'circle-stroke-color': '#F5F5F5', 'circle-stroke-width': 3 } });
        doboz.classList.add('kesz');
        svg.remove();
        var g = document.createElement('button');
        g.type = 'button';
        g.className = 'terkep-gomb';
        function allit(nyit) {
          hely.classList.toggle('teljes', nyit);
          document.body.classList.toggle('terkep-nyitva', nyit);
          g.textContent = '';
          g.appendChild(ikon(nyit ? 'M5 5l14 14M19 5L5 19' : 'M4 9V4h5M20 15v5h-5M15 4h5v5M9 20H4v-5'));
          g.setAttribute('aria-label', nyit ? t.zar : t.nagy);
          mozgathato(nyit);
          map.getCanvas().style.cursor = nyit ? '' : 'pointer';
          map.resize();
          map.fitBounds(hatar, { padding: nyit ? 56 : 36, animate: false });
        }
        // MIERT CSS es nem a bongeszo Fullscreen API-ja: az iPhone Safari azt csak videora engedi.
        g.onclick = function () { allit(!hely.classList.contains('teljes')); };
        billentyu = function (e) { if (e.key === 'Escape' && hely.classList.contains('teljes')) allit(false); };
        document.addEventListener('keydown', billentyu);
        // Maga a kis terkep is megnyitja: a legtobben arra koppintanak, nem a gombra. A forrasmegjeloles link marad.
        doboz.addEventListener('click', function (e) {
          if (!hely.classList.contains('teljes') && !e.target.closest('.maplibregl-ctrl')) allit(true);
        });
        hely.appendChild(g);
        allit(false);
      });
    }).catch(function () { /* a vonal mar kint van, a terkep nelkul is jo a lap */ });
  }
  window.RR.terkep = terkep;
})();
