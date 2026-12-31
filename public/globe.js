// Interaktive Weltkarte für alle geografischen Modi: drehbarer Globus (orthografisch) oder flache Karte (Natural Earth),
// umschaltbar, mit Zoom, Verschieben/Drehen, automatischem Zoom auf ein Land und Drag-and-drop-Ziel.
// Lädt d3-array, d3-geo, topojson-client und world.json (world-atlas) lokal aus /vendor.
// Die Karte zeigt nie Ländernamen – weder beim Überfahren noch nach der Auswahl. Länder werden über ISO-Codes angesprochen.
(function () {
  // Farben für den Globus im Weltall: beleuchteter Ozean, helle Landflächen, bläulicher Atmosphärenrand – nie schwarz auf schwarz
  const COL = { ocean: '#0F3468', oceanD: '#081E44', rim: 'rgba(140,200,255,.95)', land: '#5B7BA8', landH: '#7A9CCB', none: '#34486B', stroke: '#0A1630',
    found: '#3DCB8A', miss: '#B84A57', sel: '#F3B23C', bad: '#EE5D57', grat: 'rgba(138,155,184,.13)', ping: '#FFFFFF', marker: '#7090C0' };
  const load = src => new Promise((res, rej) => { const s = document.createElement('script'); s.src = src; s.onload = res; s.onerror = () => rej(new Error(src)); document.head.appendChild(s); });
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  let ready = null;
  function init() {
    if (!ready) ready = (async () => {
      await load('/vendor/d3-array.min.js'); await load('/vendor/d3-geo.min.js'); await load('/vendor/topojson-client.min.js');
      const r = await fetch('/vendor/world.json'); if (!r.ok) throw new Error('world.json');
      return build(await r.json());
    })().catch(e => { ready = null; throw e; });
    return ready;
  }
  function build(W) {
    const feats = topojson.feature(W, W.objects.countries).features;
    // Hauptteil je Land (größte Teilfläche): für den automatischen Zoom, damit z. B. Frankreich nicht wegen Französisch-Guayana winzig bleibt
    feats.forEach(f => { f.b = d3.geoBounds(f); let m = f;
      if (f.geometry && f.geometry.type === 'MultiPolygon') { let best = -1; for (const c of f.geometry.coordinates) { const g = { type: 'Polygon', coordinates: c }, a = d3.geoArea(g); if (a > best) { best = a; m = g; } } }
      f.mb = m === f ? f.b : d3.geoBounds(m); f.mc = d3.geoCentroid(m); });
    const markers = W.markers, byKey = {}, mk = {};
    feats.forEach(f => { if (f.properties.s) byKey[f.id] = f; });
    markers.forEach(m => { mk[m.k] = m; });

    const el = document.createElement('div'); el.className = 'globe-wrap';
    el.innerHTML = '<div class="globe-box"><canvas class="globe-cv" role="img" aria-label="Weltkarte – ziehen zum Bewegen, antippen zum Auswählen"></canvas>'
      + '<div class="globe-ctl"><button class="gbtn" data-z="1" aria-label="Hineinzoomen" title="Hineinzoomen">+</button><button class="gbtn" data-z="-1" aria-label="Herauszoomen" title="Herauszoomen">−</button>'
      + '<button class="gbtn" data-r="1" aria-label="Ansicht zurücksetzen" title="Ansicht zurücksetzen">⟲</button><button class="gbtn" data-p="1" aria-label="Globus oder flache Karte" title="Globus / flache Karte">🗺</button></div>'
      + '<div class="globe-msg" hidden></div></div>';
    const cv = el.querySelector('canvas'), ctx = cv.getContext('2d'), box = el.querySelector('.globe-box'), msg = el.querySelector('.globe-msg'), pbtn = el.querySelector('[data-p]');
    const HOME = [-12, -28];
    const G = { el, mode: 'globe', found: new Set(), miss: new Set(), colors: {}, sel: null, selCol: COL.sel, bad: null, badUntil: 0, ping: null, pingUntil: 0, hover: null,
      interactive: false, onPick: null, onInfo: null, onDrop: null, rot: HOME.slice(), k: 1, ox: 0, oy: 0, size: 0, w: 0, h: 0 };
    const ortho = d3.geoOrthographic().clipAngle(90).precision(0.7), flat = d3.geoNaturalEarth1().precision(0.7);
    let proj = ortho, path = d3.geoPath(proj, ctx);
    const grat = d3.geoGraticule10(), sphere = { type: 'Sphere' };
    const center = () => [-G.rot[0], -G.rot[1]];
    const visible = (lon, lat) => G.mode === 'flat' || d3.geoDistance([lon, lat], center()) < Math.PI / 2 - 0.03;
    let raf = 0;
    const sched = () => { if (!raf) raf = requestAnimationFrame(() => { raf = 0; draw(); }); };
    const say = (t) => { msg.textContent = t; msg.hidden = !t; clearTimeout(say.t); if (t) say.t = setTimeout(() => { msg.hidden = true; }, 1800); };

    function setProj() {
      if (!(G.k > 0.5)) G.k = Math.max(0.5, G.k || 1); // Zoom nie null oder negativ (z. B. nach ungewöhnlichen Touch-Gesten)
      if (G.mode === 'globe') { proj = ortho.translate([G.w / 2, G.h / 2]).scale(Math.min(G.w, G.h) / 2 * 0.9 * G.k).rotate(G.rot); } // Rand frei für den Atmosphärenschein
      else { // flache Karte: bei Zoom 1 ganze Welt, Verschieben nur so weit, dass die Karte das Feld füllt
        flat.fitExtent([[6, 6], [G.w - 6, G.h - 6]], sphere); const s0 = flat.scale(), t0 = flat.translate();
        const mx = G.w * (G.k - 1) / 2, my = G.h * (G.k - 1) / 2; G.ox = clamp(G.ox, -mx, mx); G.oy = clamp(G.oy, -my, my);
        proj = flat.scale(s0 * G.k).translate([G.w / 2 + (t0[0] - G.w / 2) * G.k + G.ox, G.h / 2 + (t0[1] - G.h / 2) * G.k + G.oy]); }
      path = d3.geoPath(proj, ctx);
    }
    function resize() {
      const w = box.clientWidth || el.clientWidth || 320;
      let cw, ch;
      if (G.mode === 'globe') { cw = ch = Math.round(Math.min(w, 600, Math.max(260, innerHeight * 0.62))); }
      else { cw = Math.round(Math.min(w, 1100)); ch = Math.round(Math.min(cw * 0.52, Math.max(240, innerHeight * 0.62))); }
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      if (cw !== G.w || ch !== G.h || cv.width !== cw * dpr) { cv.style.width = cw + 'px'; cv.style.height = ch + 'px'; cv.width = cw * dpr; cv.height = ch * dpr; G.w = cw; G.h = ch; G.size = Math.min(cw, ch); }
      cv.classList.toggle('flat', G.mode === 'flat'); pbtn.textContent = G.mode === 'globe' ? '🗺' : '🌐';
      draw();
    }
    function fillFor(k, isState, now) {
      if (!isState) return COL.none;
      if (G.bad === k && now < G.badUntil && (G.badUntil - now > 900 || Math.floor(now / 160) % 2 === 0)) return COL.bad;
      if (G.colors[k]) return G.colors[k];
      if (G.sel === k) return G.selCol;
      if (G.found.has(k)) return COL.found;
      if (G.miss.has(k)) return COL.miss;
      if (G.hover === k && G.interactive) return COL.landH;
      return COL.land;
    }
    function draw() {
      if (!G.w) return;
      const dpr = cv.width / G.w, now = Date.now();
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, G.w, G.h);
      setProj();
      const gl = G.mode === 'globe', cx = G.w / 2, cy = G.h / 2, R = gl ? Math.max(1, proj.scale()) : 0;
      if (gl) { // Atmosphäre: weicher blauer Schein außerhalb der Kugel
        const a = ctx.createRadialGradient(cx, cy, R * 0.96, cx, cy, R * 1.11); a.addColorStop(0, 'rgba(110,180,255,.55)'); a.addColorStop(0.35, 'rgba(80,150,255,.2)'); a.addColorStop(1, 'rgba(60,120,255,0)');
        ctx.fillStyle = a; ctx.fillRect(0, 0, G.w, G.h);
        const o = ctx.createRadialGradient(cx - R * 0.4, cy - R * 0.45, R * 0.05, cx - R * 0.2, cy - R * 0.2, R * 1.35); o.addColorStop(0, '#1D5299'); o.addColorStop(0.6, COL.ocean); o.addColorStop(1, COL.oceanD);
        ctx.beginPath(); path(sphere); ctx.fillStyle = o; ctx.fill();
      } else {
        const o = ctx.createLinearGradient(0, 0, 0, G.h); o.addColorStop(0, '#15457F'); o.addColorStop(1, COL.oceanD);
        ctx.beginPath(); path(sphere); ctx.fillStyle = o; ctx.fill();
      }
      ctx.beginPath(); path(grat); ctx.strokeStyle = COL.grat; ctx.lineWidth = 0.6; ctx.stroke();
      ctx.lineJoin = 'round';
      for (const f of feats) { ctx.beginPath(); path(f); ctx.fillStyle = fillFor(f.id, !!f.properties.s, now); ctx.fill(); ctx.strokeStyle = COL.stroke; ctx.lineWidth = 0.6; ctx.stroke(); }
      for (const k of Object.keys(G.colors).concat(G.sel ? [G.sel] : [])) if (byKey[k]) { ctx.beginPath(); path(byKey[k]); ctx.strokeStyle = '#ffffffcc'; ctx.lineWidth = 1.4; ctx.stroke(); }
      if (G.ping && now < G.pingUntil && byKey[G.ping]) { ctx.beginPath(); path(byKey[G.ping]); ctx.strokeStyle = COL.ping; ctx.lineWidth = 2.5; ctx.stroke(); }
      if (gl) { // Licht von links oben, Randabdunklung zur Kugelform; die Nachtseite bleibt sichtbar blau
        const sh = ctx.createRadialGradient(cx - R * 0.45, cy - R * 0.5, 0, cx - R * 0.45, cy - R * 0.5, R * 2.05);
        sh.addColorStop(0, 'rgba(255,255,255,.13)'); sh.addColorStop(0.3, 'rgba(255,255,255,0)'); sh.addColorStop(0.75, 'rgba(0,8,30,.18)'); sh.addColorStop(1, 'rgba(0,8,30,.42)');
        ctx.beginPath(); path(sphere); ctx.fillStyle = sh; ctx.fill();
        ctx.save(); ctx.shadowColor = 'rgba(100,170,255,.9)'; ctx.shadowBlur = 16;
        ctx.beginPath(); path(sphere); ctx.strokeStyle = COL.rim; ctx.lineWidth = 2; ctx.stroke(); ctx.restore();
      } else { ctx.beginPath(); path(sphere); ctx.strokeStyle = 'rgba(140,200,255,.5)'; ctx.lineWidth = 1.5; ctx.stroke(); }
      for (const m of markers) {
        if (!visible(m.lon, m.lat)) continue;
        const p = proj([m.lon, m.lat]); if (!p) continue;
        const c = fillFor(m.k, true, now), hi = G.sel === m.k || G.hover === m.k || G.colors[m.k];
        const r = (hi ? 7 : 5.2) + Math.min(G.k, 6) * 0.25;
        ctx.beginPath(); ctx.arc(p[0], p[1], r, 0, 2 * Math.PI); ctx.fillStyle = c === COL.land ? COL.marker : c; ctx.fill();
        ctx.lineWidth = 1.4; ctx.strokeStyle = G.ping === m.k && now < G.pingUntil ? COL.ping : hi ? '#fff' : '#0B1426'; ctx.stroke();
      }
      if (now < G.badUntil || now < G.pingUntil) sched();
    }
    const inB = (b, lo, la) => la >= b[0][1] - 0.2 && la <= b[1][1] + 0.2 && (b[0][0] <= b[1][0] ? lo >= b[0][0] - 0.2 && lo <= b[1][0] + 0.2 : lo >= b[0][0] || lo <= b[1][0]);
    function hit(x, y, touch) {
      let best = null, bd = touch ? 20 : 13;
      for (const m of markers) { if (!visible(m.lon, m.lat)) continue; const p = proj([m.lon, m.lat]); if (!p) continue; const d = Math.hypot(p[0] - x, p[1] - y); if (d < bd) { bd = d; best = m; } }
      if (best) return { k: best.k, s: 1 };
      if (G.mode === 'globe' && Math.hypot(x - G.w / 2, y - G.h / 2) > proj.scale()) return null;
      const ll = proj.invert([x, y]); if (!ll || isNaN(ll[0])) return null;
      for (const f of feats) if (inB(f.b, ll[0], ll[1]) && d3.geoContains(f, ll)) return { k: f.id, s: f.properties.s };
      return null;
    }
    const pos = e => { const r = cv.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
    G.keyAt = (cx, cy, touch) => { const r = cv.getBoundingClientRect(); const h = hit(cx - r.left, cy - r.top, touch); return h && h.s ? h.k : null; };

    // Animation (automatischer Zoom, Zurücksetzen)
    let anim = null;
    function fly(to, ms) {
      const from = { rot: G.rot.slice(), k: G.k, ox: G.ox, oy: G.oy }, t0 = performance.now();
      let dl = (to.rot ? to.rot[0] : from.rot[0]) - from.rot[0]; dl = ((dl + 540) % 360) - 180;
      cancelAnimationFrame(anim);
      const step = t => { const p = Math.min(1, (t - t0) / ms), e = p < 0.5 ? 2 * p * p : 1 - Math.pow(-2 * p + 2, 2) / 2;
        if (to.rot) G.rot = [from.rot[0] + dl * e, from.rot[1] + (to.rot[1] - from.rot[1]) * e];
        G.k = from.k + ((to.k ?? from.k) - from.k) * e; G.ox = from.ox + ((to.ox ?? from.ox) - from.ox) * e; G.oy = from.oy + ((to.oy ?? from.oy) - from.oy) * e;
        draw(); if (p < 1) anim = requestAnimationFrame(step); };
      anim = requestAnimationFrame(step);
    }
    // Ziel für den automatischen Zoom: Mittelpunkt und Ausdehnung (in Grad) → Drehung/Verschiebung und Zoomstufe
    function target(ll, span, maxK) {
      const k = clamp(70 / Math.max(span, 1), 1, maxK || 9);
      if (G.mode === 'globe') return { rot: [-ll[0], -ll[1]], k };
      const save = { k: G.k, ox: G.ox, oy: G.oy }, kk = clamp(k * 0.6, 1, maxK || 9);
      G.k = kk; G.ox = 0; G.oy = 0; setProj(); const q = proj(ll);
      G.k = save.k; G.ox = save.ox; G.oy = save.oy; setProj();
      return { k: kk, ox: G.w / 2 - q[0], oy: G.h / 2 - q[1] };
    }
    function spot(key) {
      const f = byKey[key], m = mk[key]; if (!f && !m) return null;
      if (!f) return { ll: [m.lon, m.lat], b: [[m.lon - 1.5, m.lat - 1.5], [m.lon + 1.5, m.lat + 1.5]] };
      let b = f.mb, w = b[1][0] - b[0][0]; if (w < 0) w += 360;
      if (m && Math.max(w, b[1][1] - b[0][1]) < 2) return { ll: [m.lon, m.lat], b: [[m.lon - 1.5, m.lat - 1.5], [m.lon + 1.5, m.lat + 1.5]] };
      return { ll: f.mc, b };
    }
    function flyTo(key, maxK) {
      const s = spot(key); if (!s) return false;
      const b = s.b; let w = b[1][0] - b[0][0]; if (w < 0) w += 360;
      G.ping = key; G.pingUntil = Date.now() + 3000;
      fly(target(s.ll, Math.max(w, b[1][1] - b[0][1], 3), maxK), 800);
      return true;
    }
    // mehrere Länder (Auflösung beim Zuordnen): Ausschnitt, der alle zeigt
    function fitKeys(keys) {
      const ss = keys.map(spot).filter(Boolean); if (!ss.length) return false;
      if (ss.length === 1) return flyTo(keys[0]);
      const lons = ss.map(s => s.ll[0]), lats = ss.map(s => s.ll[1]);
      // Längen: kleinstes umfassendes Intervall auf dem Kreis (Datumsgrenze beachten)
      const sorted = lons.slice().sort((a, b) => a - b); let gap = 0, gi = 0;
      sorted.forEach((v, i) => { const nx = i + 1 < sorted.length ? sorted[i + 1] : sorted[0] + 360, d = nx - v; if (d > gap) { gap = d; gi = i; } });
      const lo = sorted[(gi + 1) % sorted.length], wlon = 360 - gap; let cl = lo + wlon / 2; if (cl > 180) cl -= 360;
      const la0 = Math.min(...lats), la1 = Math.max(...lats);
      fly(target([cl, (la0 + la1) / 2], Math.max(wlon * 1.25, (la1 - la0) * 1.6, 8), 6), 900);
      return true;
    }
    // Eingaben: Ziehen dreht (Globus) bzw. verschiebt (Karte), Mausrad/zwei Finger zoomen
    const pts = new Map(); let drag = null, moved = 0, pinch = null;
    cv.addEventListener('pointerdown', e => {
      // Erster Finger bzw. Maus: alte Zeiger verwerfen (wird die Karte beim Neuzeichnen umgehängt, kann ein „pointerup“ fehlen)
      if (e.isPrimary) { pts.clear(); pinch = null; }
      try { cv.setPointerCapture(e.pointerId); } catch (x) {}
      pts.set(e.pointerId, pos(e)); cancelAnimationFrame(anim);
      if (pts.size === 2) { const [a, b] = [...pts.values()]; pinch = { d: Math.hypot(a[0] - b[0], a[1] - b[1]) || 1, k: G.k }; moved = 99; }
      else { moved = 0; const p = pos(e); drag = { x: p[0], y: p[1], rot: G.rot.slice(), ox: G.ox, oy: G.oy }; }
    });
    cv.addEventListener('pointermove', e => {
      const p = pos(e);
      if (pts.has(e.pointerId)) {
        pts.set(e.pointerId, p);
        if (pts.size === 2 && pinch) { const [a, b] = [...pts.values()]; G.k = clamp(pinch.k * Math.hypot(a[0] - b[0], a[1] - b[1]) / pinch.d, 1, 14); sched(); return; }
        if (drag) {
          const dx = p[0] - drag.x, dy = p[1] - drag.y; moved = Math.max(moved, Math.hypot(dx, dy));
          if (moved > 4) {
            if (G.mode === 'globe') { const f = 180 / (Math.PI * proj.scale()); G.rot = [drag.rot[0] + dx * f, clamp(drag.rot[1] - dy * f, -88, 88)]; }
            else { G.ox = drag.ox + dx; G.oy = drag.oy + dy; }
            sched();
          }
        }
      } else if (e.pointerType === 'mouse') {
        const h = hit(p[0], p[1], false), k = h && h.s ? h.k : null; // Hervorhebung ohne Namen
        if (k !== G.hover) { G.hover = k; sched(); }
        cv.style.cursor = h && h.s && G.interactive ? 'pointer' : 'grab';
      }
    });
    const end = e => {
      if (!pts.has(e.pointerId)) return;
      pts.delete(e.pointerId); if (pts.size < 2) pinch = null;
      if (!pts.size && drag && moved <= 6 && e.type === 'pointerup' && G.interactive) {
        const p = pos(e), h = hit(p[0], p[1], e.pointerType !== 'mouse');
        if (h && !h.s) say('Kein eigener Staat – nicht wählbar');
        else if (h) G.onPick && G.onPick(h.k);
      }
      if (!pts.size) drag = null;
    };
    cv.addEventListener('pointerup', end); cv.addEventListener('pointercancel', end);
    cv.addEventListener('pointerleave', e => { if (e.pointerType === 'mouse') { G.hover = null; sched(); } });
    cv.addEventListener('wheel', e => {
      e.preventDefault(); const f = Math.exp(-e.deltaY * 0.0016), nk = clamp(G.k * f, 1, 14);
      if (G.mode === 'flat') { const p = pos(e), r = nk / G.k; G.ox = (p[0] - G.w / 2) - ((p[0] - G.w / 2) - G.ox) * r; G.oy = (p[1] - G.h / 2) - ((p[1] - G.h / 2) - G.oy) * r; if (nk === 1) { G.ox = 0; G.oy = 0; } }
      G.k = nk; sched();
    }, { passive: false });
    // Drag-and-drop von Flaggen auf ein Land
    cv.addEventListener('dragover', e => { if (!G.onDrop) return; e.preventDefault(); const k = G.keyAt(e.clientX, e.clientY); if (k !== G.hover) { G.hover = k; sched(); } });
    cv.addEventListener('dragleave', () => { G.hover = null; sched(); });
    cv.addEventListener('drop', e => { if (!G.onDrop) return; e.preventDefault(); const k = G.keyAt(e.clientX, e.clientY); G.hover = null; if (k) G.onDrop(k, e.dataTransfer.getData('text/plain')); else say('Hier liegt kein Staat'); sched(); });
    el.querySelectorAll('.gbtn').forEach(b => b.addEventListener('click', () => {
      if (b.dataset.p) { G.mode = G.mode === 'globe' ? 'flat' : 'globe'; G.k = 1; G.ox = 0; G.oy = 0; G.userMode = G.mode; resize(); return; }
      if (b.dataset.r) fly({ rot: HOME, k: 1, ox: 0, oy: 0 }, 600);
      else { const nk = clamp(G.k * (b.dataset.z === '1' ? 1.6 : 1 / 1.6), 1, 14), r = nk / G.k; fly({ k: nk, ox: G.ox * r, oy: G.oy * r }, 250); }
    }));
    addEventListener('resize', () => { if (el.isConnected) resize(); });

    G.resize = resize; G.draw = draw; G.flyTo = flyTo; G.fitKeys = fitKeys;
    G.home = () => fly({ rot: G.mode === 'globe' ? G.rot : undefined, k: 1, ox: 0, oy: 0 }, 400);
    G.setMode = m => { if (G.userMode) m = G.userMode; if (m !== G.mode) { G.mode = m; G.k = 1; G.ox = 0; G.oy = 0; } };
    G.reset = () => { G.rot = HOME.slice(); G.k = 1; G.ox = 0; G.oy = 0; G.sel = null; draw(); };
    G.flash = k => { G.bad = k; G.badUntil = Date.now() + 1300; sched(); };
    G.isState = k => !!(byKey[k] || mk[k]);
    G.test = { hit, get proj() { return proj; }, byKey, markers, spot, centroid: k => { const s = spot(k); return s && s.ll; }, screen: k => { const s = spot(k); if (!s) return null; const p = proj(s.ll), r = cv.getBoundingClientRect(); return p && [r.left + p[0], r.top + p[1]]; } };
    return G;
  }
  window.Globe = { init };
})();
