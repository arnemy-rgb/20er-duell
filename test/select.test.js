// Kategorie- und Modusauswahl in allen Spielmodi: an- und abwählen, erneut auswählen, Anzeige beim erneuten Öffnen,
// sofortige Synchronisierung zu allen Spielern, entfernte Modi. Läuft mit dem echten Client-Code (public/index.html)
// in einer VM, verbunden über echte WebSockets mit dem Server; Klicks werden über die gerenderten onclick-Handler
// ausgelöst. node test/select.test.js
process.env.D20_META_SCALE = process.env.D20_META_SCALE || '0.004';
process.env.D20_NO_FLAGCDN = '1';
const fs = require('fs'), path = require('path'), vm = require('vm');
const WS = require('ws');
const { srv, rooms, ALLMODES, DATA } = require('../server.js');
const PORT = 3291;
const sl = ms => new Promise(r => setTimeout(r, ms));
let fail = 0, n = 0;
const ok = (c, m) => { n++; if (!c) { fail++; console.log('FAIL', m); } else console.log('OK  ', m); };
const section = t => console.log('# ' + t);
const until = async (f, ms = 4000) => { const t = Date.now(); while (Date.now() - t < ms) { if (f()) return true; await sl(5); } return false; };

const html = fs.readFileSync(path.join(__dirname, '..', 'public', 'index.html'), 'utf8');
const code = html.slice(html.indexOf('<script>') + 8, html.lastIndexOf('</script>'));
// Ein Client = eigener VM-Kontext mit dem unveränderten Client-Code und einer echten WebSocket-Verbindung
function client(store) {
  const cl = { add() {}, remove() {}, toggle() {}, contains() { return false; } };
  const el = { innerHTML: '', hidden: true, value: '', style: {}, focus() {}, dataset: {}, classList: cl, firstChild: { classList: cl } };
  function Sock(url) {
    const w = new WS(url.replace(/^ws:\/\/[^/]+/, 'ws://localhost:' + PORT)), me = this;
    Object.defineProperty(this, 'readyState', { get: () => w.readyState });
    this.send = s => w.send(s);
    w.on('open', () => me.onopen && me.onopen());
    w.on('message', d => { me.last = JSON.parse(d); me.onmessage && me.onmessage({ data: String(d) }); });
    w.on('close', () => me.onclose && me.onclose());
    this.close = () => w.close();
  }
  const ctx = {
    console, setInterval() {}, setTimeout() {}, clearTimeout() {}, clearInterval() {}, Date, Math, JSON, URLSearchParams, Object, Array, Set, String, Number, parseInt, innerWidth: 1200,
    addEventListener() {}, requestAnimationFrame() {},
    document: { querySelectorAll: () => [], querySelector: s => (s === '#app' || s === '#net') ? el : null, body: { className: '', classList: cl, offsetWidth: 0 }, fullscreenElement: null },
    localStorage: { _: Object.assign({}, store), getItem(k) { return this._[k] || null; }, setItem(k, v) { this._[k] = v; } },
    location: { search: '', protocol: 'http:', host: 'localhost:' + PORT, origin: 'http://localhost:' + PORT }, WebSocket: Sock,
    AudioContext: function () {}, navigator: {}, confirm: () => true
  };
  ctx.scrollTo = () => {}; ctx.window = ctx; vm.createContext(ctx);
  vm.runInContext(require('fs').readFileSync(require('path').join(__dirname, '..', 'public', 'settings.js'), 'utf8'), ctx);
  vm.runInContext(code + '\n;globalThis.__tx=tx;globalThis.__V=()=>V;', ctx);
  const C = {
    html: () => el.innerHTML, st: () => ctx.__V(), tx: o => ctx.__tx(o),
    run: js => vm.runInContext(js.replace(/&quot;/g, '"').replace(/&amp;/g, '&'), ctx),
    // Schaltfläche anhand ihres Handlers finden und „anklicken“
    click(handler) { const m = el.innerHTML.match(new RegExp('<button[^>]*onclick="(' + esc(handler) + ')"[^>]*>')); if (!m) throw new Error('Schaltfläche fehlt: ' + handler); if (/\sdisabled[\s>]/.test(m[0])) throw new Error('Schaltfläche gesperrt: ' + handler); C.run(m[1]); },
    pressed(handler) { const m = el.innerHTML.match(new RegExp('<button[^>]*onclick="' + esc(handler) + '"[^>]*>')) || el.innerHTML.match(new RegExp('<button[^>]*onclick="' + esc(handler) + '"')); const t = m && (m[0].match(/aria-pressed="(true|false)"/) || el.innerHTML.slice(0, m.index + m[0].length).match(/.*aria-pressed="(true|false)"[^<]*$/s)); return t ? t[1] === 'true' : null; },
    disabled(handler) { const m = el.innerHTML.match(new RegExp('<button[^>]*onclick="' + esc(handler) + '"[^>]*>')); return m ? /\sdisabled[\s>]/.test(m[0]) : null; }
  };
  return C;
}
const esc = s => s.replace(/"/g, '&quot;').replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const tog = (k, v) => k === 'fzc' ? `ltogc('${v}')` : `ltog('${v}')`, seg = (k, v) => `st('${k}',${JSON.stringify(v).replace(/"/g, '&quot;')})`, card = m => `ltog('${m}')`;
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

(async () => {
  await new Promise(r => srv.listen(PORT, r));
  const A = client(), B = client();
  A.tx({ t: 'create', name: 'Arne', av: 0, S: { dm: ['Aufzaehlen'] } }); await until(() => A.st() && A.st().code);
  B.tx({ t: 'join', code: A.st().code, name: 'Ben', av: 1 }); await until(() => B.st() && A.st().pl.length === 2);
  const R = rooms.get(A.st().code);
  const synced = f => until(() => f(A.st().S) && f(B.st().S));
  // Erweiterte Einstellungen bei beiden öffnen (standardmäßig zu)
  await until(() => /advbtn/.test(A.html()) && /advbtn/.test(B.html()));
  ok(!/class="advp"/.test(A.html()) && !/class="advp"/.test(B.html()), 'Erweiterte Einstellungen sind zu Beginn ausgeblendet');
  A.run('ladv()'); B.run('ladv()'); ok(/class="advp"/.test(A.html()) && /class="advp"/.test(B.html()), 'Erst nach Klick sichtbar');
  const setMode = async m => { A.tx({ t: 'set', k: 'art', v: 'einzel' }); await synced(S => S.art === 'einzel'); if (R.S.dm[0] !== m) A.click(card(m)); return synced(S => S.mode === m && S.dm.length === 1); };

  section('Entfernte Modi: Speed, Survival, Blindflug');
  {
    const gone = ['Speed', 'Survival', 'Blindflug'];
    A.tx({ t: 'set', k: 'mode', v: 'Zuordnen' }); A.tx({ t: 'set', k: 'dm', v: ['Aufzaehlen', 'Zuordnen'] }); await sl(60);
    ok(R.S.dm.join() === 'Aufzaehlen' && !/🧩/.test(A.html()) && R.S.zn === undefined && R.S.zzt === undefined, '„Zuordnen“ gibt es nicht mehr: Server lehnt den Modus ab, keine Karte, keine Einstellungen');
    ok(ALLMODES.length === 7 && !ALLMODES.includes('Zuordnen') && !gone.some(m => ALLMODES.includes(m)), 'Modusliste ohne Speed, Survival, Blindflug: ' + ALLMODES.join(', '));
    for (const m of gone) { A.tx({ t: 'set', k: 'mode', v: m }); }
    const dm0 = R.S.dm.slice();
    A.tx({ t: 'set', k: 'dm', v: ['Aufzaehlen', 'Speed'] }); A.tx({ t: 'set', k: 'rot', v: true }); A.tx({ t: 'set', k: 'zt', v: 45000 });
    await sl(80);
    ok(!gone.includes(R.S.mode) && same(R.S.dm, dm0) && R.S.rot === undefined && R.S.zt === undefined, 'Server weist die alten Modi und ihre Einstellungen (Rotation, alte Zeichendauer) ab');
    const src = html + fs.readFileSync(path.join(__dirname, '..', 'server.js'), 'utf8');
    ok(!/Speed|Survival|Blindflug|speedrun|NEXT_SPEED/i.test(src.replace(/speed(Ok|ok)/g, '')), 'Weder Client noch Server enthalten noch Spuren der Modi');
    ok(!/Speed|Survival|Blindflug/.test(A.html()), 'Lobby zeigt die Modi nicht mehr an');
  }

  section('Spielmodus wechseln und zurück');
  for (const m of ALLMODES.concat(['Aufzaehlen'])) {
    const good = await setMode(m);
    ok(good && A.pressed(card(m)) === true && B.pressed(card(m)) === true && ALLMODES.filter(x => x !== m).every(x => A.pressed(card(x)) === false), `${m}: beim Gastgeber gewählt und beim Mitspieler sofort als gewählt angezeigt`);
  }

  section('Aufzählen: Liste wählen, wechseln, erneut dieselbe wählen');
  {
    await setMode('Aufzaehlen');
    const L1 = 'bevoelkerung', L2 = DATA.lists.find(l => l.id !== L1 && l.d <= 2).id;
    for (const v of [L1, L2, L1, 'vote', 'rand', L1, L1]) {
      A.run(`st('cat','${v}')`); await synced(S => S.cat === v);
      const sel = h => new RegExp(`<option value="${v}" selected`).test(h);
      if (!sel(A.html()) || !sel(B.html())) { ok(false, 'Auswahl nicht angezeigt: ' + v); break; }
    }
    ok(R.S.cat === L1 && /<option value="bevoelkerung" selected/.test(B.html()), 'Liste mehrfach gewechselt und erneut gewählt, beide sehen sie als ausgewählt');
    A.run(`st('cat','vote')`); await synced(S => S.cat === 'vote');
    A.click(seg('maxd', 0)); await synced(S => S.maxd === 0); A.click(seg('maxd', 2)); await synced(S => S.maxd === 2); A.click(seg('maxd', 0)); await synced(S => S.maxd === 0);
    ok(A.pressed(seg('maxd', 0)) && !A.pressed(seg('maxd', 2)) && B.pressed(seg('maxd', 0)), 'Schwierigkeit ab- und wieder anwählbar');
    A.click(seg('ans', 'map')); await synced(S => S.ans === 'map'); A.click(seg('ans', 'text')); await synced(S => S.ans === 'text');
    ok(A.pressed(seg('ans', 'text')) && B.pressed(seg('ans', 'text')), 'Antwortart hin und zurück');
  }

  section('Reihenfolge: nur Ranglisten, Wechsel und Rückkehr');
  {
    await setMode('Reihenfolge');
    const rk = DATA.lists.filter(l => l.type === 'rank').map(l => l.id), nr = DATA.lists.find(l => l.type !== 'rank');
    for (const v of [rk[0], rk[1], rk[0]]) { A.run(`st('cat','${v}')`); await synced(S => S.cat === v); }
    ok(R.S.cat === rk[0] && new RegExp(`<option value="${rk[0]}" selected`).test(B.html()), 'Rangliste gewählt, gewechselt und erneut gewählt');
    ok(!new RegExp(`<option value="${nr.id}"`).test(A.html()) && /Zufällige Rangliste, jedes Spiel neu/.test(A.html()), 'Reihenfolge bietet nur Ranglisten an (oder eine zufällige je Spiel)');
    for (const v of [10, 15, 10]) { A.click(seg('ordn', v)); await synced(S => S.ordn === v); }
    ok(A.pressed(seg('ordn', 10)) && B.pressed(seg('ordn', 10)), 'Listenlänge (Top 10/15/20) mehrfach umgeschaltet');
    await setMode('Flaggenraten'); await setMode('Reihenfolge');
    ok(A.pressed(seg('ordn', 10)), 'Nach Moduswechsel und Rückkehr ist die Listenlänge weiterhin markiert');
    A.run(`st('cat','${rk[0]}')`); await synced(S => S.cat === rk[0]);
    A.run(`st('cat','vote')`); await synced(S => S.cat === 'vote');
  }

  section('Reihenfolge ohne Variante');
  {
    await setMode('Reihenfolge');
    ok(!/st\('ans'/.test(A.html()) && !/st\('rv'/.test(A.html()), '„Reihenfolge“ braucht keine Antwortart (Antworten aus der Liste), eine Variante gibt es nicht');
    A.tx({ t: 'set', k: 'rv', v: 'zuordnen' }); await sl(60); ok(R.S.rv === undefined, 'Server nimmt die alte Variante nicht mehr an');
  }

  section('Tipps und Joker: keine Einstellungen mehr');
  {
    for (const m of ALLMODES) { await setMode(m); if (/Tipp|Joker|st\('(tips|jok|ftip|fztip)'/.test(A.html())) ok(false, m + ': Tipp-/Joker-Einstellung noch sichtbar'); }
    A.tx({ t: 'set', k: 'tips', v: true }); A.tx({ t: 'set', k: 'jok', v: 2 }); A.tx({ t: 'set', k: 'ftip', v: true }); A.tx({ t: 'set', k: 'fztip', v: true }); await sl(80);
    ok(['tips', 'jok', 'ftip', 'fztip'].every(k => R.S[k] === undefined), 'Keine Tipp-/Joker-Einstellungen in der Lobby, der Server nimmt sie nicht an');
    ok(R.S.fzp === 3, 'Flaggen zuordnen: Standard 3 Flaggen pro Runde');
  }

  section('Flaggen zuordnen: Kontinente beliebig oft an- und abwählen');
  {
    await setMode('Flaggenzuordnen');
    const all = R.S.fzc.slice();
    let model = all.slice(), bad = 0;
    for (let i = 0; i < 40; i++) {
      const c = all[(i * 7 + (i >> 2)) % all.length];
      A.click(tog('fzc', c));
      model = model.includes(c) ? model.filter(x => x !== c) : model.concat(c);
      await synced(S => same(S.fzc.slice().sort(), model.slice().sort()));
      for (const x of all) if (A.pressed(tog('fzc', x)) !== model.includes(x) || B.pressed(tog('fzc', x)) !== model.includes(x)) bad++;
    }
    ok(!bad, `40 Klicks: Anzeige bei beiden stimmt nach jedem Klick mit dem Serverstand überein (${bad} Abweichungen)`);
    // gezielt: abwählen und sofort wieder anwählen, auch schnell hintereinander
    const c0 = all[0];
    if (!R.S.fzc.includes(c0)) { A.click(tog('fzc', c0)); await synced(S => S.fzc.includes(c0)); }
    A.click(tog('fzc', c0)); await synced(S => !S.fzc.includes(c0));
    ok(A.pressed(tog('fzc', c0)) === false && !A.disabled(tog('fzc', c0)), 'Abgewählter Kontinent bleibt anklickbar');
    A.click(tog('fzc', c0)); await synced(S => S.fzc.includes(c0));
    ok(A.pressed(tog('fzc', c0)) === true && B.pressed(tog('fzc', c0)) === true, 'Derselbe Kontinent erneut ausgewählt');
    for (const x of all) if (R.S.fzc.includes(x)) { A.click(tog('fzc', x)); await synced(S => !S.fzc.includes(x)); }
    ok(R.S.fzc.length === 0 && !!A.st().warn && /disabled/.test(A.html().match(/<button class="btn go big"[^>]*>/)[0]), 'Alle abgewählt: Hinweis, Start gesperrt, Auswahl bleibt bedienbar');
    for (const x of all) { A.click(tog('fzc', x)); await synced(S => S.fzc.includes(x)); }
    ok(R.S.fzc.length === all.length && !A.st().warn && all.every(x => B.pressed(tog('fzc', x))), 'Alle wieder ausgewählt, Start wieder möglich');
    for (const [k, v] of [['fzd', 2], ['fzd', 0], ['fzd', 2], ['fzp', 8], ['fzp', 5]]) { A.click(seg(k, v)); await synced(S => S[k] === v); }
    ok(A.pressed(seg('fzd', 2)) && A.pressed(seg('fzp', 5)) && B.pressed(seg('fzd', 2)), 'Länderauswahl und Flaggen pro Runde hin und her');
    A.click(tog('fzc', 'EU')); await synced(S => !S.fzc.includes('EU'));
    await setMode('Aufzaehlen'); await setMode('Flaggenzuordnen');
    ok(A.pressed(tog('fzc', 'EU')) === false && A.pressed(tog('fzc', 'AF')) === true, 'Beim erneuten Öffnen bleibt die Kontinentauswahl erhalten');
    A.click(tog('fzc', 'EU')); await synced(S => S.fzc.includes('EU'));
  }

  section('Länder raten: Antwortart hin und zurück');
  {
    await setMode('Laenderraten');
    for (const v of ['map', 'text', 'map', 'text']) { A.click(seg('lra', v)); await synced(S => S.lra === v); }
    ok(A.pressed(seg('lra', 'text')) && B.pressed(seg('lra', 'text')) && !A.st().warn, 'Name/Globus mehrfach umgeschaltet');
  }

  section('Länderumrisse: Zeichendauer und Buzzerzeiten in den erweiterten Einstellungen');
  {
    await setMode('Laenderumrisse');
    ok(/Zeichendauer/.test(A.html()) && A.pressed(seg('uzt', 30)) && !A.st().warn, 'Zeichendauer 30 s (Standard) gewählt, Start möglich');
    for (const v of [45, 20, 30]) { A.click(seg('uzt', v)); await synced(S => S.uzt === v); }
    ok(A.pressed(seg('uzt', 30)) && B.pressed(seg('uzt', 30)) && B.disabled(seg('uzt', 45)), 'Hin und zurück, beim Mitspieler synchron und nur lesbar');
  }

  section('Duell: Spielmodi beliebig oft an- und abwählen, Reihenfolge der Auswahl, Glücksrad');
  {
    A.click(`st('art','duell')`); await synced(S => S.art === 'duell');
    ok(ALLMODES.every(m => A.pressed(card(m)) && B.pressed(card(m))) && R.S.dw === 'rad' && /Alle Modi sind dabei/.test(A.html()) && /Duell mit Glücksrad starten/.test(A.html()), 'Duell: alle sieben Modi sind von Anfang an gewählt, das Glücksrad ist eingestellt');
    let model = R.S.dm.slice(), bad = 0, lock = 0;
    for (let i = 0; i < 40; i++) {
      const m = ALLMODES[(i * 5 + (i >> 1)) % ALLMODES.length];
      if (A.disabled(card(m))) { lock++; continue; }
      A.click(card(m));
      model = model.includes(m) ? model.filter(x => x !== m) : model.concat(m);
      await synced(S => same(S.dm, model));
      for (const x of ALLMODES) if (A.pressed(card(x)) !== model.includes(x) || B.pressed(card(x)) !== model.includes(x)) bad++;
      if (!!A.st().warn !== (model.length < 1)) bad++;
    }
    ok(!lock && !bad, `40 Klicks: kein Modus gesperrt, Auswahl, Reihenfolge und Hinweis stimmen jedes Mal (${bad} Abweichungen)`);
    for (const m of R.S.dm.slice()) { A.click(card(m)); await synced(S => !S.dm.includes(m)); }
    for (const m of ['Flaggenraten', 'Reihenfolge', 'Laenderraten']) { A.click(card(m)); await synced(S => S.dm.includes(m)); }
    const num = m => (A.html().match(new RegExp(`onclick="ltog\\('${m}'\\)"[\\s\\S]*?class="mcn"[^>]*>(\\d*)<`)) || [])[1];
    ok(num('Flaggenraten') === '' && /3 von 7 Modi sind dabei/.test(B.html()) && /einen dieser 3 Modi, Veto/.test(B.html()), 'Mit Glücksrad: Haken statt Nummern, Hinweis auf 3 von 7 Modi');
    A.click(seg('dw', 'folge')); await synced(S => S.dw === 'folge');
    ok(num('Flaggenraten') === '1' && num('Reihenfolge') === '2' && num('Laenderraten') === '3' && /Ablauf: <b>1<\/b> Flaggen raten → <b>2<\/b> Reihenfolge → <b>3<\/b> Länder raten/.test(B.html()), 'Nummern in Auswahlreihenfolge, Ablauf beim Mitspieler sichtbar');
    A.click(seg('dw', 'rad')); await synced(S => S.dw === 'rad'); ok(B.pressed(seg('dw', 'rad')) && /Glücksrad/.test(B.html()), 'Glücksrad wählbar und synchron');
    A.click(seg('dw', 'folge')); await synced(S => S.dw === 'folge');
    for (const v of [7, 3, 5]) { A.click(seg('dr', v)); await synced(S => S.dr === v); }
    ok(A.pressed(seg('dr', 5)) && B.pressed(seg('dr', 5)), 'Spiele im Duell umschaltbar');
    A.click(`st('art','einzel')`); await synced(S => S.art === 'einzel' && S.dm.length === 1); A.click(`st('art','duell')`); await synced(S => S.art === 'duell' && S.dm.length === 3);
    ok(same(R.S.dm, ['Flaggenraten', 'Reihenfolge', 'Laenderraten']), 'Nach Einzelspiel und zurück ist die Duell-Auswahl wieder da');
    A.click(card('Aufzaehlen')); await synced(S => S.dm.includes('Aufzaehlen'));
    for (const v of [0, 2, 1]) { A.click(seg('maxd', v)); await synced(S => S.maxd === v); }
    ok(A.pressed(seg('maxd', 1)) && B.pressed(seg('maxd', 1)), 'Listen-Schwierigkeit umschaltbar');
    for (const v of [2, 1]) { A.click(seg('maxd', v)); await synced(S => S.maxd === v); } A.click(seg('maxd', 2)); await synced(S => S.maxd === 2);
  }

  section('Auswahlmenü: Duell öffnet immer mit allen Modi, alter Entwurf stört nicht');
  {
    const C = client({ d20draft: JSON.stringify({ art: 'duell', dm: { duell: ['Zuordnen'], einzel: ['Zuordnen'] }, S: { dw: 'folge', zn: 10, frt: 20 } }) });
    const dcard = m => `dtog('${m}')`;
    C.run("newGame('duell')");
    ok(ALLMODES.every(m => C.pressed(dcard(m)) === true) && !/🧩|Zuordnen\b(?!<\/b><span>Mehrere)/.test(C.html().replace(/Flaggen zuordnen/g, '')), 'Alter Entwurf mit „Zuordnen“ und „Nacheinander“: alle sieben Modi gewählt, „Zuordnen“ ist weg');
    ok(C.run("dS().dw") === 'rad' && C.run('dS().frt') === 20 && /🎡 Glücksrad/.test(C.html()), 'Glücksrad ist eingestellt, andere geänderte Werte bleiben');
    C.click(dcard('Luftlinie')); ok(C.pressed(dcard('Luftlinie')) === false && C.pressed(dcard('Reihenfolge')) === true, 'Einzelne Modi lassen sich abwählen');
    C.run("dart('einzel')"); C.run("dart('duell')"); ok(C.pressed(dcard('Luftlinie')) === false, 'Umschalten auf Einzelspiel und zurück ändert die Auswahl nicht');
    C.run("scr='menu';render()"); C.run("newGame('duell')"); ok(C.pressed(dcard('Luftlinie')) === true, 'Beim nächsten Öffnen sind wieder alle gewählt');
  }

  section('Abstimmung: Stimme ändern, zurücknehmen, erneut wählen');
  {
    await setMode('Aufzaehlen');
    A.run(`st('cat','vote')`); await synced(S => S.cat === 'vote');
    A.tx({ t: 'start' }); await until(() => A.st().ph === 'vote' && B.st().ph === 'vote');
    const o = A.st().V.opts, h = id => `tx({t:'vote',id:'${id}'})`;
    A.click(h(o[0])); await until(() => A.st().V.mine === o[0]);
    ok(A.pressed(h(o[0])) === true && B.st().V.voted.includes(A.st().me), 'Stimme abgegeben, Mitspieler sieht, dass abgestimmt wurde');
    A.click(h(o[1])); await until(() => A.st().V.mine === o[1]);
    ok(A.pressed(h(o[1])) === true && A.pressed(h(o[0])) === false, 'Stimme geändert');
    A.click(h(o[1])); await until(() => A.st().V.mine == null);
    ok(A.pressed(h(o[1])) === false && !B.st().V.voted.includes(A.st().me), 'Stimme zurückgenommen (gleiche Karte noch einmal)');
    A.click(h(o[1])); await until(() => A.st().V.mine === o[1]);
    ok(A.pressed(h(o[1])) === true, 'Dieselbe Liste erneut gewählt');
    B.click(h(o[1])); await until(() => A.st().V.res);
    ok(A.st().V.res.win === o[1] && A.st().V.res.tally[o[1]] === 2, 'Ergebnis zählt die zuletzt gewählte Stimme');
    await until(() => A.st().ph === 'rules' || A.st().ph === 'game', 6000);
    A.tx({ t: 'tolobby' }); await until(() => A.st().ph === 'lobby');
    ok(R.S.cat === 'vote' && R.S.mode === 'Aufzaehlen' && /<option value="vote" selected/.test(A.html()), 'Zurück in der Lobby: Einstellungen unverändert und als ausgewählt angezeigt');
  }

  console.log(fail ? `\n${fail} von ${n} Prüfungen FEHLGESCHLAGEN` : `\nALLES OK (${n} Prüfungen)`);
  process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
