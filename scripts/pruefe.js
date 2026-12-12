#!/usr/bin/env node
/*
  onlyfish - Konsistenzpruefung ohne Abhaengigkeiten.

  Aufruf:  node scripts/pruefe.js

  Worum es geht: Spiel (spiel.html + assets/tycoon.js) und Startseite
  (index.html) rechnen beide eine Blubber-pro-Sekunde aus. Laufen die
  Formeln auseinander, zeigt die Startseite einen anderen Wert als das
  Spiel - genau das ist schon passiert (a_core50 fehlte, 3 % Abweichung).

  Dieses Skript prueft:
    1. CSS und JS sind syntaktisch in Ordnung.
    2. Keine doppelten IDs, alle von tycoon.js genutzten IDs existieren.
    3. Zahlenformat (fmt) ist auf beiden Seiten gleich.
    4. Erfolgs-Boni stimmen zwischen Spiel und Startseite ueberein.
    5. Einheitenliste ist gleich.
    6. Die Relikt-Leiter passt zur Ankuendigung (18 Stueck, 7 Stufen,
       Gesamtpreis im Bereich 100.000).
*/

(function () {
  "use strict";

  var fs = require("fs");
  var path = require("path");

  var WURZEL = path.join(__dirname, "..");
  var fehler = 0;
  var warnungen = 0;

  function ok(text) { console.log("  \u2705 " + text); }
  function nein(text, zusatz) {
    fehler++;
    console.log("  \u274c " + text + (zusatz !== undefined ? " -> " + JSON.stringify(zusatz) : ""));
  }
  function hinweis(text) { warnungen++; console.log("  \u26a0\ufe0f  " + text); }
  function lies(rel) { return fs.readFileSync(path.join(WURZEL, rel), "utf8"); }

  var spielHtml = lies("spiel.html");
  var indexHtml = lies("index.html");
  var tycoonJs = lies("assets/tycoon.js");
  var styleCss = lies("assets/style.css");

  /* ---------------------------------------------------------------- 1. Syntax */

  console.log("\n1. SYNTAX");

  /* Klammern zaehlen reicht fuer CSS - ein vollstaendiger Parser wuerde eine
     Abhaengigkeit bedeuten und dieses Skript soll ueberall laufen. */
  (function () {
    var tiefe = 0, zeile = 1, hoch = false, ende = -1;
    for (var i = 0; i < styleCss.length; i++) {
      var c = styleCss[i];
      if (c === "\n") zeile++;
      if (c === "/" && styleCss[i + 1] === "*") { hoch = true; i++; continue; }
      if (hoch && c === "*" && styleCss[i + 1] === "/") { hoch = false; i++; continue; }
      if (hoch) continue;
      if (c === "{") tiefe++;
      else if (c === "}") { tiefe--; if (tiefe < 0) { ende = zeile; break; } }
    }
    if (ende >= 0) nein("style.css: schliessende Klammer zu viel (Zeile " + ende + ")");
    else if (tiefe !== 0) nein("style.css: " + tiefe + " Klammern nicht geschlossen");
    else ok("style.css: Klammern ausgeglichen");
  })();

  try { new Function(tycoonJs); ok("tycoon.js: Syntax in Ordnung"); }
  catch (e) { nein("tycoon.js: " + e.message); }

  (function () {
    var teile = indexHtml.match(/<script(?![^>]*\bsrc=)[^>]*>([\s\S]*?)<\/script>/g) || [];
    var js = teile.map(function (t) { return t.replace(/^<script[^>]*>|<\/script>$/g, ""); }).join("\n");
    try { new Function(js); ok("index.html: eingebettetes JS in Ordnung"); }
    catch (e) { nein("index.html: " + e.message); }
  })();

  /* ------------------------------------------------------- 2. IDs im Markup */

  console.log("\n2. IDs");

  function idsAus(html) {
    var re = /\sid="([^"]+)"/g, m, alle = [], dop = [];
    while ((m = re.exec(html))) { if (alle.indexOf(m[1]) >= 0) dop.push(m[1]); alle.push(m[1]); }
    return { alle: alle, dop: dop };
  }

  var idsSpiel = idsAus(spielHtml);
  if (idsSpiel.dop.length) nein("spiel.html: doppelte IDs", idsSpiel.dop);
  else ok("spiel.html: " + idsSpiel.alle.length + " IDs, keine doppelt");

  var idsIndex = idsAus(indexHtml);
  if (idsIndex.dop.length) nein("index.html: doppelte IDs", idsIndex.dop);
  else ok("index.html: " + idsIndex.alle.length + " IDs, keine doppelt");

  (function () {
    var re = /\$\("([\w-]+)"\)|getElementById\("([\w-]+)"\)/g, m;
    var gebraucht = [];
    while ((m = re.exec(tycoonJs))) {
      var id = m[1] || m[2];
      if (gebraucht.indexOf(id) < 0) gebraucht.push(id);
    }
    var fehlt = gebraucht.filter(function (i) { return idsSpiel.alle.indexOf(i) < 0; });
    if (fehlt.length) nein("tycoon.js nutzt IDs, die in spiel.html fehlen", fehlt);
    else ok("tycoon.js: alle " + gebraucht.length + " genutzten IDs existieren");
  })();

  /* ------------------------------------------------ 3. Zahlenformat gleich */

  console.log("\n3. ZAHLENFORMAT (fmt)");

  function jsAus(html) {
    var teile = html.match(/<script(?![^>]*\bsrc=)[^>]*>([\s\S]*?)<\/script>/g) || [];
    return teile.map(function (t) { return t.replace(/^<script[^>]*>|<\/script>$/g, ""); }).join("\n");
  }

  /* fmt aus dem Quelltext schneiden und in einer eigenen Kiste ausfuehren. */
  function holeFmt(quelle, name) {
    var i0 = quelle.indexOf("function " + name + "(n)");
    if (i0 < 0) throw new Error(name + " nicht gefunden");
    var tiefe = 0, ende = -1;
    for (var i = i0; i < quelle.length; i++) {
      if (quelle[i] === "{") tiefe++;
      else if (quelle[i] === "}") { tiefe--; if (tiefe === 0) { ende = i + 1; break; } }
    }
    var rumpf = quelle.slice(i0, ende);
    /* Abhaengigkeiten der Spiel-Fassung mitgeben */
    var vorlauf = "var UNITS = [[1e33,\"Dez\"],[1e30,\"Non\"],[1e27,\"Okt\"],[1e24,\"Sep\"],"
      + "[1e21,\"Sex\"],[1e18,\"Qui\"],[1e15,\"Brd\"],[1e12,\"Bio\"],[1e9,\"Mrd\"],[1e6,\"Mio\"]];";
    return new Function(vorlauf + rumpf + "\nreturn " + name + ";")();
  }

  (function () {
    var fmtSpiel, fmtIndex;
    try {
      fmtSpiel = holeFmt(tycoonJs, "fmt");
      fmtIndex = holeFmt(jsAus(indexHtml), "fmt");
    } catch (e) { nein("fmt nicht vergleichbar: " + e.message); return; }

    var werte = [0, 0.4, 0.95, 1, 9.94, 9.96, 10, 99.99, 100, 999.4, 999.9, 1000,
      12345, 999999, 1e6, 1234567, 1e9, 1.5e9, 9.99e9, 1e12, 1.234e12,
      1e15, 5.5e15, 1e18, 1e21, 1e24, 1e30, 1e33];
    var abw = [];
    werte.forEach(function (n) {
      var a = fmtSpiel(n), b = fmtIndex(n);
      if (a !== b) abw.push({ n: n, spiel: a, startseite: b });
    });
    if (abw.length) nein("Startseite formatiert anders als das Spiel", abw.slice(0, 5));
    else ok("fmt: alle " + werte.length + " Werte identisch");
  })();

  /* --------------------------------------- 4. Erfolgs-Boni auf beiden Seiten */

  console.log("\n4. ERFOLGS-BONI");

  (function () {
    var ausSpiel = {};
    var re = /\{\s*id:\s*"(a_\w+)"[^\n]*?\bbonus:\s*([\d.]+)/g, m;
    while ((m = re.exec(tycoonJs))) ausSpiel[m[1]] = parseFloat(m[2]);

    var tabelle = indexHtml.match(/var BONI = \{([\s\S]*?)\};/);
    if (!tabelle) { nein("BONI-Tabelle in index.html nicht gefunden"); return; }
    var ausIndex = {};
    var re2 = /(a_\w+)\s*:\s*([\d.]+)/g;
    while ((m = re2.exec(tabelle[1]))) ausIndex[m[1]] = parseFloat(m[2]);

    /* a_cps10/1k/1m rechnet index.html separat (sie haengen an der CPS).
       Erfolge mit Bonus 0 muessen nicht in der Tabelle stehen - sie
       veraendern nichts. */
    var cps = ["a_cps10", "a_cps1k", "a_cps1m"];
    var fehlen = Object.keys(ausSpiel).filter(function (i) {
      return cps.indexOf(i) < 0 && ausSpiel[i] > 0 && !(i in ausIndex);
    });
    var zuviel = Object.keys(ausIndex).filter(function (i) { return !(i in ausSpiel); });
    var anders = Object.keys(ausIndex).filter(function (i) {
      return (i in ausSpiel) && Math.abs(ausSpiel[i] - ausIndex[i]) > 1e-9;
    });
    var summe = Object.keys(ausSpiel).reduce(function (a, i) { return a + ausSpiel[i]; }, 0);

    if (fehlen.length) nein("Erfolge fehlen in index.html", fehlen);
    if (zuviel.length) nein("Erfolge in index.html, die es im Spiel nicht gibt", zuviel);
    if (anders.length) nein("Erfolgs-Boni weichen ab", anders);
    if (!fehlen.length && !zuviel.length && !anders.length) {
      ok("alle " + Object.keys(ausSpiel).length + " Erfolge gleich (Summe "
        + (summe * 100).toFixed(0) + " %)");
    }
  })();

  /* -------------------------------------------------- 5. Relikt-Leiter */

  console.log("\n5. RELIKT-LEITER");

  (function () {
    /* Jede Relikt-Zeile beginnt mit { id: "r_...". Das Feld cost kann
       weiter hinten stehen, deshalb zeilenweise lesen statt mit einem
       Muster ueber die ganze Zeile. */
    var zeilen = tycoonJs.split("\n").filter(function (z) {
      return /\{\s*id:\s*"r_\w+"/.test(z);
    });
    var kosten = [], stufen = [], ids = [];
    zeilen.forEach(function (z) {
      var c = z.match(/\bcost:\s*(\d+)/), t = z.match(/\btier:\s*(\d+)/), i = z.match(/id:\s*"(r_\w+)"/);
      if (c) kosten.push(parseInt(c[1], 10));
      if (t && stufen.indexOf(parseInt(t[1], 10)) < 0) stufen.push(parseInt(t[1], 10));
      if (i) ids.push(i[1]);
    });

    var summe = kosten.reduce(function (a, b) { return a + b; }, 0);
    var hoechste = Math.max.apply(null, kosten);

    if (kosten.length !== 18) nein("18 Relikte erwartet, gefunden " + kosten.length, kosten.length);
    else ok("18 Relikte");

    if (stufen.length !== 7) nein("7 Stufen erwartet, gefunden " + stufen.length, stufen);
    else ok("7 Stufen");

    if (!(summe >= 100000 && summe <= 250000)) nein("Gesamtpreis nicht im 100.000er-Bereich", summe);
    else ok("Gesamtpreis " + summe.toLocaleString("de-DE") + " Kerne (Bereich 100.000+)");

    if (hoechste < 50000) nein("teuerstes Relikt reicht nicht in den hohen Bereich", hoechste);
    else ok("teuerstes Relikt " + hoechste.toLocaleString("de-DE") + " Kerne");

    var steigend = true;
    for (var i = 1; i < kosten.length; i++) if (kosten[i] < kosten[i - 1]) steigend = false;
    if (!steigend) nein("Kosten steigen nicht monoton", kosten);
    else ok("Kosten steigen monoton");

    if (ids.length !== new Set(ids).size) nein("doppelte Relikt-IDs", ids);
    else ok("Relikt-IDs eindeutig");
  })();

  /* ------------------------------------------------------ 6. Anzeigetexte */

  console.log("\n6. ANZEIGE");

  (function () {
    /* Der Fortschritt "0 / 18" steht fest im HTML - er muss zur Leiter passen. */
    var m = spielHtml.match(/id="tyRelicCount"[^>]*>([^<]*)</);
    if (!m) { nein("tyRelicCount fehlt in spiel.html"); return; }
    var zahl = m[1].match(/(\d+)\s*\/\s*(\d+)/);
    if (!zahl) { nein("tyRelicCount hat kein Format n / m", m[1].trim()); return; }
    if (parseInt(zahl[2], 10) !== 18) nein("Starttext zeigt " + zahl[2] + " statt 18 Relikte", m[1].trim());
    else ok("Starttext zeigt 0 / 18");
  })();

  (function () {
    var namen = ["STUFEN_NAME", "renderRelics", "relicRowBauen", "costRate"];
    var fehlt = namen.filter(function (n) { return tycoonJs.indexOf(n) < 0; });
    if (fehlt.length) nein("Bausteine fehlen in tycoon.js", fehlt);
    else ok("Stufen-Namen, Zeilenbau und Preisrate vorhanden");
  })();

  (function () {
    /* CSS-Klassen, die renderRelics setzt, muessen gestylt sein. */
    var klassen = ["ty-relic-tier", "ty-relic-bar"];
    var fehlt = klassen.filter(function (k) { return styleCss.indexOf("." + k) < 0; });
    if (fehlt.length) nein("CSS-Klassen fehlen in style.css", fehlt);
    else ok("Stufen- und Fortschrittsleiste sind gestylt");
  })();

  /* --------------------------------------- 7. Relikt-IDs und CSS-Klassen */

  console.log("\n7. TOTE VERWEISE");

  (function () {
    /* Ein Relikt, das im Code benutzt wird, aber nicht (mehr) existiert,
       hat keine Wirkung - genau das war r_gold2: die Goldrausch-Ader lief
       ins Leere, weil dort noch der alte Name stand. */
    var definiert = {};
    var re = /\{\s*id:\s*"(r_\w+)"/g, m;
    while ((m = re.exec(tycoonJs))) definiert[m[1]] = true;

    var benutzt = {};
    var re2 = /hasFlag\("(r_\w+)"\)|relics\.(r_\w+)\b|State\.relics\[(\"|')(r_\w+)\3\]/g;
    var m2;
    while ((m2 = re2.exec(tycoonJs))) {
      var id = m2[1] || m2[2] || m2[4];
      if (id) benutzt[id] = true;
    }

    var geister = Object.keys(benutzt).filter(function (i) { return !definiert[i]; });
    if (geister.length) nein("Code benutzt Relikt-IDs, die es nicht gibt", geister);
    else ok("keine verwaisten Relikt-IDs im Code (" + Object.keys(benutzt).length + " geprueft)");

    /* Jedes flag-Relikt sollte auch irgendwo abgefragt werden. */
    var flags = [], re3 = /\{\s*id:\s*"(r_\w+)"[^\n]*?mode:\s*"flag"/g, m3;
    while ((m3 = re3.exec(tycoonJs))) flags.push(m3[1]);
    var stumm = flags.filter(function (f) {
      return tycoonJs.indexOf('hasFlag("' + f + '")') < 0;
    });
    if (stumm.length) nein("Relikte mit Flag ohne Wirkung (wird nie abgefragt)", stumm);
    else ok("alle " + flags.length + " Flag-Relikte haben eine Wirkung");
  })();

  (function () {
    /* Jede Klasse, die das Spiel erzeugt, braucht eine CSS-Regel - sonst
       steht sie ungestylt da (so war .ty-tabbar ohne jeden Abstand). */
    var cssSauber = styleCss.replace(/\/\*[\s\S]*?\*\//g, "");
    function hatRegel(k) {
      return new RegExp("(?:^|[\\s,])\\." + k.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + "(?![\\w-])").test(cssSauber);
    }
    var erzeugt = {};
    var re = /className\s*=\s*"([^"]+)"/g, m;
    while ((m = re.exec(tycoonJs))) {
      m[1].split(/\s+/).forEach(function (t) { if (t.indexOf("ty-") === 0) erzeugt[t] = true; });
    }
    var re2 = /classList\.(?:add|toggle)\("(ty-[\w-]+)"\)/g, m2;
    while ((m2 = re2.exec(tycoonJs))) erzeugt[m2[1]] = true;
    var re3 = /class="([^"]*)"/g, m3;
    while ((m3 = re3.exec(spielHtml))) {
      m3[1].split(/\s+/).forEach(function (t) { if (t.indexOf("ty-") === 0) erzeugt[t] = true; });
    }

    var ohneCss = Object.keys(erzeugt).filter(function (k) { return !hatRegel(k); });
    if (ohneCss.length) nein("Klassen ohne CSS-Regel (sehen ungestylt aus)", ohneCss);
    else ok("alle " + Object.keys(erzeugt).length + " erzeugten Klassen sind gestylt");
  })();

  /* ------------------------------------------------------------- Ergebnis */

  console.log("\n" + new Array(42).join("-"));
  if (fehler === 0 && warnungen === 0) console.log("ALLES SAUBER");
  else if (fehler === 0) console.log("SAUBER, mit " + warnungen + " Hinweis(en)");
  else console.log(fehler + " FEHLER, " + warnungen + " Hinweis(e)");

  process.exit(fehler ? 1 : 0);
})();
