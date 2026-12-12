/*!
 * Magikarp Tycoon 2 - Cookie-Clicker-Stil, aber mit Fisch.
 *
 * Kompletter Neubau. Gegenueber der ersten Fassung:
 *   - Der Klick-Fisch ist ein echter Karpfen-Sprite aus assets/karpfen/
 *     und wechselt mit dem Fortschritt (Baby -> Standard -> Shiny -> Gyarados).
 *   - Gebaeude haben Sprites statt nur Emojis.
 *   - Neue Progression: 12 Gebaeude, 3 Achsen (Klick / Passiv / Krit).
 *   - Relikte (Prestige) mit 14 Knoten in 4 Stufen.
 *   - Speicherformat v5, uebernimmt v4 und v3 automatisch.
 *
 * Eigenstaendiges Modul: keine Abhaengigkeit auf Inline-Skripte der Seite.
 * Alle DOM-IDs sind ty-..., damit nichts mit der restlichen Seite kollidiert.
 */
(function () {
  "use strict";

  /* ============================================================
     0. HILFSFUNKTIONEN
     ============================================================ */
  function $(id) { return document.getElementById(id); }

  var UNITS = [[1e33, "Dez"], [1e30, "Non"], [1e27, "Okt"], [1e24, "Sep"],
               [1e21, "Sex"], [1e18, "Qui"], [1e15, "Brd"], [1e12, "Bio"],
               [1e9, "Mrd"], [1e6, "Mio"]];

  /** Zahl kompakt und deutsch formatieren: 1234567 -> "1,23 Mio" */
  function fmt(n) {
    if (typeof n !== "number" || !isFinite(n)) return "0";
    var neg = n < 0;
    n = Math.abs(n);
    var out;
    if (n < 1000) {
      out = (n < 10 && Math.floor(n) !== n) ? n.toFixed(1).replace(".", ",") : String(Math.floor(n));
    } else if (n < 1e6) {
      out = Math.floor(n).toLocaleString("de-DE");
    } else {
      out = null;
      for (var i = 0; i < UNITS.length; i++) {
        if (n >= UNITS[i][0]) {
          out = (n / UNITS[i][0]).toFixed(2).replace(".", ",") + " " + UNITS[i][1];
          break;
        }
      }
      if (out === null) out = n.toExponential(2).replace(".", ",").replace("e+", " x10^");
    }
    return (neg ? "-" : "") + out;
  }

  function pad2(v) { return (v < 10 ? "0" : "") + v; }

  /** Sekunden -> "2h 14m" / "3m 07s" */
  function fmtDur(s) {
    if (!isFinite(s) || s < 0) return "-";
    s = Math.floor(s);
    var h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), sec = s % 60;
    if (h > 0) return h + "h " + pad2(m) + "m";
    if (m > 0) return m + "m " + pad2(sec) + "s";
    return sec + "s";
  }

  /** Nur echte, nicht-negative Zahlen uebernehmen. */
  function num(v, def) {
    var n = Number(v);
    return isFinite(n) && n >= 0 ? n : (def || 0);
  }

  function clamp(v, lo, hi) { return v < lo ? lo : v > hi ? hi : v; }

  /* ============================================================
     1. DATEN
     ============================================================ */

  /* Gebaeude kosten Basis * 1,15^Stueck. cps = Blubber pro Sekunde.
     Jedes Gebaeude hat einen Sprite aus assets/karpfen/. */
  var BUILDINGS = [
    { id: "laich",  sprite: "pixel-orange-102.gif",        name: "Laich-Grube",     base: 15,     cps: 0.1,
      desc: "Ein winziger Karpfen wedelt. +0,1/s" },
    { id: "algen",  sprite: "pixel-orange-104.gif",    name: "Algen-Farm",      base: 120,    cps: 1,
      desc: "Grüne Sole, grünes Geld. +1/s" },
    { id: "teich",  sprite: "pixel-orange-103.gif",       name: "Schaum-Teich",    base: 1300,   cps: 8,
      desc: "Sprudelt vor sich hin. +8/s" },
    { id: "rudel",  sprite: "pixel-orange-081.gif",      name: "Fisch-Rudel",     base: 14000,  cps: 47,
      desc: "Schwarmarbeit lohnt sich. +47/s" },
    { id: "glas",   sprite: "pixel-grau-063.gif",      name: "Glas-Aquarium",   base: 150000, cps: 260,
      desc: "Schau-Fisch mit Publikum. +260/s" },
    { id: "riff",   sprite: "anim-gold-032.gif",  name: "Korallen-Riff",   base: 1.6e6,  cps: 1400,
      desc: "Hart, bunt, profitabel. +1,4K/s" },
    { id: "tief",   sprite: "pixel-orange-068.gif",     name: "Tiefsee-Anlage",  base: 1.6e7,  cps: 7800,
      desc: "Druckfest und rentabel. +7,8K/s" },
    { id: "legende",sprite: "pixel-rot-060.gif",      name: "Gyarados-Legende",base: 1.6e8,  cps: 44000,
      desc: "Ein Mythos arbeitet für dich. +44K/s" },
    { id: "ozean",  sprite: "pixel-orange-068.gif",    name: "Welt-Ozean",      base: 1.6e9,  cps: 260000,
      desc: "Sieben Meere, ein Besitzer. +260K/s" },
    { id: "orbit",  sprite: "pixel-orange-099.gif",      name: "Kosmos-Teich",    base: 1.6e10, cps: 1.6e6,
      desc: "Fische im Orbit. Absurd. +1,6Mio/s" },
    { id: "zeit",   sprite: "pixel-gold-067.gif",    name: "Zeit-Schleife",   base: 1.6e11, cps: 1e7,
      desc: "Derselbe Fisch, immer wieder. +10Mio/s" },
    { id: "goett",  sprite: "pixel-gold-070.gif",       name: "Götter-Teich",    base: 1.6e12, cps: 6.5e7,
      desc: "Die Karpfen sind jetzt Götter. +65Mio/s" }
  ];
  var BUILDING_BY_ID = {};
  BUILDINGS.forEach(function (b) { BUILDING_BY_ID[b.id] = b; });

  /* Klick-Upgrades: multiplizieren den Klickwert. */
  var CLICK_UPGRADES = [
    { id: "c1", icon: "\u{1F58C}", name: "Fester Flossenschlag", base: 100,     mult: 2, desc: "Klickwert x2" },
    { id: "c2", icon: "\u{1FAA3}", name: "Stabile Schwimmblase", base: 1100,    mult: 2, desc: "Klickwert x2" },
    { id: "c3", icon: "\u{1F9F2}", name: "Magnetische Schuppen", base: 12000,   mult: 2, desc: "Klickwert x2" },
    { id: "c4", icon: "\u{2699}",  name: "Turbo-Kiemen",         base: 600000,  mult: 2, desc: "Klickwert x2" },
    { id: "c5", icon: "\u{1F48E}", name: "Diamant-Flossen",      base: 5e7,     mult: 2, desc: "Klickwert x2" },
    { id: "c6", icon: "\u{1F31F}", name: "Sternen-Karpfen",      base: 5e9,     mult: 3, desc: "Klickwert x3" },
    { id: "c7", icon: "\u{1F451}", name: "Göttlicher Klick",     base: 5e11,    mult: 4, desc: "Klickwert x4" }
  ];

  /* Gebaeude-Upgrades: verdoppeln die Produktion eines Gebaeudes.
     Verfuegbar ab 10 / 25 / 50 / 100 / 150 Stueck. */
  var BUILDING_UPGRADES = [];
  BUILDINGS.forEach(function (b) {
    [10, 25, 50, 100, 150].forEach(function (need, idx) {
      BUILDING_UPGRADES.push({
        id: b.id + "_u" + idx,
        icon: b.icon || "\u{1F41F}",
        sprite: b.sprite,
        name: b.name + " " + ["I", "II", "III", "IV", "V"][idx],
        base: Math.round(b.base * Math.pow(1.15, need) * 0.85),
        target: b.id,
        need: need,
        desc: "x2 Produktion von " + b.name
      });
    });
  });

  /* Gebaeude-Synergie: ab 25 Stueck des einen wird das andere staerker. */
  var SYNERGIES = [
    { from: "laich", to: "algen",  need: 25, mult: 1.5 },
    { from: "algen", to: "teich",  need: 25, mult: 1.5 },
    { from: "teich", to: "rudel",  need: 25, mult: 1.5 },
    { from: "rudel", to: "glas",   need: 25, mult: 1.5 },
    { from: "glas",  to: "riff",   need: 25, mult: 1.5 },
    { from: "riff",  to: "tief",   need: 25, mult: 1.5 },
    { from: "tief",  to: "legende",need: 25, mult: 1.5 },
    { from: "legende",to: "ozean", need: 25, mult: 1.5 },
    { from: "ozean", to: "orbit",  need: 25, mult: 1.5 },
    { from: "orbit", to: "zeit",   need: 25, mult: 1.5 },
    { from: "zeit",  to: "goett",  need: 25, mult: 1.5 }
  ];

  var UPGRADE_BY_ID = {};
  CLICK_UPGRADES.concat(BUILDING_UPGRADES).forEach(function (u) { UPGRADE_BY_ID[u.id] = u; });

  /* Meilensteine: je Schwelle +1 % auf das Gebaeude. */
  var MILESTONES = [10, 25, 50, 100, 150, 200, 300];

  /* Jahreszeiten: 2 Minuten aktiv, dann 4 Minuten Ruhe. */
  var SEASONS = [
    { id: "fruehling", icon: "\u{1F337}", name: "Frühling", cpsMult: 1.0,  clickMult: 1.0,
      text: "Frühling: alles blüht. Kein Bonus, aber auch kein Malus." },
    { id: "sommer",    icon: "\u{2600}",  name: "Sommer",   cpsMult: 1.25, clickMult: 0.9,
      text: "Sommer: Sonne satt. +25 % Produktion, Klicks zählen nur x0,9." },
    { id: "herbst",    icon: "\u{1F342}", name: "Herbst",   cpsMult: 0.85, clickMult: 1.15,
      text: "Herbst: Blätter im Teich. -15 % Produktion, dafür +15 % auf Klicks und häufigere Blasen." },
    { id: "winter",    icon: "\u{2744}",  name: "Winter",   cpsMult: 1.0,  clickMult: 1.0,
      text: "Winter: der Teich friert zu. Normal, aber Ball-Belohnungen x1,3." }
  ];
  var SEASON_LEN = 120;
  var SEASON_GAP = 240;

  /* ---------- Relikte (Prestige) ----------
     mode: "add" (+X Prozentpunkte) | "mult" (Faktor) | "flag" (Sonderlogik) */
  /* 18 Relikte in 7 Stufen. Die Leiter reicht von 2 bis 60.000 Kernen; wer
     alles will, zahlt 112.070. Das ist bewusst so gestaffelt, dass es nach
     einem Aufstieg immer ein sinnvolles naechstes Ziel gibt.
     Stufe 7 ist erst nach vielen Aufstiegen erreichbar - dafuer multipliziert
     sie die Produktion hart (bis x150 aus x3 * x5 * x10). */
  var RELICS = [
    /* ---- Stufe 1: die ersten Schritte ---- */
    { id: "r_start",  tier: 1, icon: "\u{1F331}", name: "Samenkorn",         cost: 2,     mode: "add",  value: 25,  desc: "+25 % Produktion" },
    { id: "r_click",  tier: 1, icon: "\u{1F590}", name: "G\u00fcnstige Flossen", cost: 3, mode: "flag",                 desc: "+50 % Blubber pro Klick" },
    /* ---- Stufe 2: Komfort ---- */
    { id: "r_gold",   tier: 2, icon: "\u{1F7E1}", name: "Goldene Schuppen",   cost: 8,     mode: "add",  value: 30,  desc: "+30 % Produktion" },
    { id: "r_evo",    tier: 2, icon: "\u{1F409}", name: "Schnelle Evolution", cost: 12,   mode: "flag",                 desc: "Gyarados schon bei 1 Mio. statt 4 Mio." },
    /* ---- Stufe 3: Wirtschaft ---- */
    { id: "r_cheap",  tier: 3, icon: "\u{1F3F7}", name: "Mengenrabatt",      cost: 30,    mode: "flag",                 desc: "Geb\u00e4ude kosten +12 % statt +15 % pro St\u00fcck" },
    { id: "r_sell",   tier: 3, icon: "\u{1F4B8}", name: "Treuer H\u00e4ndler", cost: 45,  mode: "flag",                 desc: "Verkauf bringt 100 % statt 50 %" },
    /* ---- Stufe 4: Produktion ---- */
    { id: "r_crit",   tier: 4, icon: "\u{26A1}",  name: "Blitz-Flossen",     cost: 120,   mode: "flag",                 desc: "Doppelte Krit-Chance" },
    { id: "r_off",    tier: 4, icon: "\u{1F319}", name: "Mondlicht",         cost: 180,   mode: "flag",                 desc: "Offline 100 % statt 50 %" },
    /* ---- Stufe 5: Komfort und Skalierung ---- */
    { id: "r_ms",     tier: 5, icon: "\u{2B50}",  name: "Meilenstein-Pr\u00e4mie", cost: 420, mode: "flag",            desc: "Meilensteine geben doppelt so viel" },
    { id: "r_syn",    tier: 5, icon: "\u{1F517}", name: "Schwarm-Instinkt",  cost: 600,   mode: "flag",                 desc: "Synergien ab 15 statt 25 St\u00fcck" },
    { id: "r_cheap2", tier: 5, icon: "\u{1F6D2}", name: "Gro\u00dfhandel",   cost: 850,   mode: "flag",                 desc: "Geb\u00e4ude kosten nur +10 % (statt +12 %)" },
    /* ---- Stufe 6: die Grossen ---- */
    { id: "r_gyara",  tier: 6, icon: "\u{1F409}", name: "Gyarados-Erbe",     cost: 1400,  mode: "add",  value: 60,  desc: "+60 % Produktion" },
    { id: "r_ball",   tier: 6, icon: "\u{1F31F}", name: "Goldrausch-Ader",   cost: 2200,  mode: "flag",                 desc: "Blubber-B\u00e4lle doppelt so oft" },
    { id: "r_auto",   tier: 6, icon: "\u{1F916}", name: "Auto-Klicker",      cost: 3200,  mode: "flag",                 desc: "3 Klicks pro Sekunde, kostenlos" },
    /* ---- Stufe 7: das Endgame ---- */
    { id: "r_mega",   tier: 7, icon: "\u{1F451}", name: "MEGA GYARADOS",     cost: 6000,  mode: "mult", value: 3,   desc: "\u00d73 auf ALLES - und der Fisch wird Mega" },
    { id: "r_orb",    tier: 7, icon: "\u{1F52E}", name: "Orb des Aufstiegs", cost: 12000, mode: "add",  value: 150, desc: "+150 % Produktion" },
    { id: "r_time",   tier: 7, icon: "\u{1F48E}", name: "Zeitkristall",      cost: 25000, mode: "mult", value: 5,   desc: "\u00d75 auf ALLES" },
    { id: "r_eternal",tier: 7, icon: "\u{267E}",  name: "Ewiger Teich",      cost: 60000, mode: "mult", value: 10,  desc: "\u00d710 auf ALLES" }
  ];

  var RELIC_BY_ID = {};
  /* Umbenannte Relikte: alter Schluessel -> neuer Schluessel. Wird beim
     Laden angewendet, damit alte Spielstaende nichts verlieren. */
  var RELIC_ALT_ID = { r_gold2: "r_ball" };
  RELICS.forEach(function (u) { RELIC_BY_ID[u.id] = u; });

  /* ============================================================
     2. SPIELZUSTAND
     ============================================================ */
  var SAVE_KEY = "onlyfish.tycoon.v4";
  var LEGACY_KEYS = ["onlyfish.tycoon.v3", "onlyfish.save.v2"];
  var SAVE_VERSION = 5;

  var ASCEND_MIN = 1e7;      /* ab hier gibt es Relikte */
  var EVOLVE_AT = 4e6;       /* Gyarados-Schwelle */
  var SELL_RATIO = 0.5;

  function blankBuildings() {
    var o = {};
    BUILDINGS.forEach(function (b) { o[b.id] = 0; });
    return o;
  }

  function newState() {
    return {
      bank: 0,
      total: 0,
      allTime: 0,
      clicks: 0,
      crits: 0,
      evolved: false,
      buildings: blankBuildings(),
      upgrades: {},
      achievements: {},
      buffs: [],
      stats: { balls: 0, seasons: 0, bought: 0, sold: 0, crits: 0, bestClick: 0 },
      ascensions: 0,
      ascPoints: 0,
      cores: 0,
      relics: {},
      flags: {},
      skin: "",            /* gewaehlter Karpfen-Sprite, "" = Automatik */
      seasonIdx: 0,
      seasonTime: 0,
      seasonActive: false,
      lastSeen: Date.now(),
      cps: 0,
      perClick: 1
    };
  }

  var state = newState();

  /* ============================================================
     3. ERFOLGE
     ============================================================ */
  function totalBuildings(s) {
    var n = 0;
    for (var k in s.buildings) n += s.buildings[k];
    return n;
  }

  function totalMilestones(s) {
    var n = 0;
    BUILDINGS.forEach(function (b) {
      var owned = s.buildings[b.id] || 0;
      MILESTONES.forEach(function (m) { if (owned >= m) n++; });
    });
    return n;
  }

  var ACHIEVEMENTS = [
    { id: "a_click1",  icon: "\u{1F41F}", name: "Erster Blubber",     desc: "1-mal klicken", bonus: 0.00,
      test: function (s) { return s.clicks >= 1; }, metric: function (s) { return s.clicks; }, goal: 1 },
    { id: "a_click100",icon: "\u{1F44B}", name: "Klick-Fisch",        desc: "100 Klicks", bonus: 0.01,
      test: function (s) { return s.clicks >= 100; }, metric: function (s) { return s.clicks; }, goal: 100 },
    { id: "a_click1k", icon: "\u{1F4AA}", name: "Finger-Athlet",      desc: "1.000 Klicks", bonus: 0.02,
      test: function (s) { return s.clicks >= 1000; }, metric: function (s) { return s.clicks; }, goal: 1000 },
    { id: "a_click10k",icon: "\u{1F525}", name: "Karpaltunnel-Profi", desc: "10.000 Klicks", bonus: 0.05,
      test: function (s) { return s.clicks >= 10000; }, metric: function (s) { return s.clicks; }, goal: 10000 },
    { id: "a_click50k",icon: "\u{1F5B1}", name: "Maus-Verschleiß",    desc: "50.000 Klicks", bonus: 0.08,
      test: function (s) { return s.clicks >= 50000; }, metric: function (s) { return s.clicks; }, goal: 50000 },
    { id: "a_t1k",     icon: "\u{1F4B0}", name: "Taschengeld",        desc: "1.000 Blubber", bonus: 0.01,
      test: function (s) { return s.allTime >= 1e3; }, metric: function (s) { return s.allTime; }, goal: 1e3 },
    { id: "a_t10k",    icon: "\u{1F4B8}", name: "Kleiner Teich",      desc: "10.000 Blubber", bonus: 0.02,
      test: function (s) { return s.allTime >= 1e4; }, metric: function (s) { return s.allTime; }, goal: 1e4 },
    { id: "a_t1m",     icon: "\u{1F4B5}", name: "Fisch-Tycoon",       desc: "1 Mio. Blubber", bonus: 0.03,
      test: function (s) { return s.allTime >= 1e6; }, metric: function (s) { return s.allTime; }, goal: 1e6 },
    { id: "a_t1b",     icon: "\u{1F3E6}", name: "Blubber-Magnat",     desc: "1 Mrd. Blubber", bonus: 0.07,
      test: function (s) { return s.allTime >= 1e9; }, metric: function (s) { return s.allTime; }, goal: 1e9 },
    { id: "a_t1t",     icon: "\u{1F30C}", name: "Teich-Galaxis",      desc: "1 Bio. Blubber", bonus: 0.10,
      test: function (s) { return s.allTime >= 1e12; }, metric: function (s) { return s.allTime; }, goal: 1e12 },
    { id: "a_b10",     icon: "\u{1F3D7}", name: "Baumeister",         desc: "10 Gebäude", bonus: 0.01,
      test: function (s) { return totalBuildings(s) >= 10; }, metric: totalBuildings, goal: 10 },
    { id: "a_b50",     icon: "\u{1F3D9}", name: "Teich-Konzern",      desc: "50 Gebäude", bonus: 0.02,
      test: function (s) { return totalBuildings(s) >= 50; }, metric: totalBuildings, goal: 50 },
    { id: "a_b200",    icon: "\u{1F3F0}", name: "Fisch-Imperium",     desc: "200 Gebäude", bonus: 0.05,
      test: function (s) { return totalBuildings(s) >= 200; }, metric: totalBuildings, goal: 200 },
    { id: "a_b600",    icon: "\u{1F5FC}", name: "Welt-Herrscher",     desc: "600 Gebäude", bonus: 0.08,
      test: function (s) { return totalBuildings(s) >= 600; }, metric: totalBuildings, goal: 600 },
    { id: "a_cps10",   icon: "\u{26A1}",  name: "Läuft von selbst",   desc: "10 Blubber/s", bonus: 0.01,
      test: function (s) { return s.cps >= 10; }, metric: function (s) { return s.cps || 0; }, goal: 10 },
    { id: "a_cps1k",   icon: "\u{1F50C}", name: "Dauerbetrieb",       desc: "1.000 Blubber/s", bonus: 0.03,
      test: function (s) { return s.cps >= 1000; }, metric: function (s) { return s.cps || 0; }, goal: 1000 },
    { id: "a_cps1m",   icon: "\u{1F4E1}", name: "Fisch-Fabrik",       desc: "1 Mio. Blubber/s", bonus: 0.06,
      test: function (s) { return s.cps >= 1e6; }, metric: function (s) { return s.cps || 0; }, goal: 1e6 },
    { id: "a_evo",     icon: "\u{1F409}", name: "Evolution",          desc: "Magikarp zu Gyarados", bonus: 0.05,
      test: function (s) { return !!s.evolved; } },
    { id: "a_crit1",   icon: "\u{1F3AF}", name: "Volltreffer",        desc: "Erster kritischer Klick", bonus: 0.01,
      test: function (s) { return s.stats.crits >= 1; }, metric: function (s) { return s.stats.crits; }, goal: 1 },
    { id: "a_crit100", icon: "\u{1F4A5}", name: "Krit-Sammler",       desc: "100 kritische Klicks", bonus: 0.03,
      test: function (s) { return s.stats.crits >= 100; }, metric: function (s) { return s.stats.crits; }, goal: 100 },
    { id: "a_ball1",   icon: "\u{1F7E1}", name: "Glückstropfen",      desc: "Erste Blubber-Ball", bonus: 0.02,
      test: function (s) { return s.stats.balls >= 1; }, metric: function (s) { return s.stats.balls; }, goal: 1 },
    { id: "a_ball10",  icon: "\u{2728}",  name: "Goldrausch",         desc: "10 Blubber-Bälle", bonus: 0.03,
      test: function (s) { return s.stats.balls >= 10; }, metric: function (s) { return s.stats.balls; }, goal: 10 },
    { id: "a_ball50",  icon: "\u{1F7E0}", name: "Ball-Jäger",         desc: "50 Blubber-Bälle", bonus: 0.05,
      test: function (s) { return s.stats.balls >= 50; }, metric: function (s) { return s.stats.balls; }, goal: 50 },
    { id: "a_season5", icon: "\u{1F327}", name: "Wetterfest",         desc: "5 Jahreszeiten", bonus: 0.02,
      test: function (s) { return s.stats.seasons >= 5; }, metric: function (s) { return s.stats.seasons; }, goal: 5 },
    { id: "a_asc1",    icon: "\u{1F300}", name: "Reinkarnation",      desc: "1-mal aufgestiegen", bonus: 0.02,
      test: function (s) { return s.ascensions >= 1; }, metric: function (s) { return s.ascensions; }, goal: 1 },
    { id: "a_asc10",   icon: "\u{1F52E}", name: "Kreislauf des Teichs",desc: "10-mal aufgestiegen", bonus: 0.05,
      test: function (s) { return s.ascensions >= 10; }, metric: function (s) { return s.ascensions; }, goal: 10 },
    { id: "a_upg10",   icon: "\u{1F381}", name: "Sammler",            desc: "10 Upgrades", bonus: 0.02,
      test: function (s) { return s.stats.bought >= 10; }, metric: function (s) { return s.stats.bought; }, goal: 10 },
    { id: "a_upg50",   icon: "\u{1F4E6}", name: "Upgrade-Messi",      desc: "50 Upgrades", bonus: 0.05,
      test: function (s) { return s.stats.bought >= 50; }, metric: function (s) { return s.stats.bought; }, goal: 50 },
    { id: "a_sell10",  icon: "\u{1F4B8}", name: "Fisch-Händler",      desc: "10 Gebäude verkauft", bonus: 0.02,
      test: function (s) { return s.stats.sold >= 10; }, metric: function (s) { return s.stats.sold; }, goal: 10 },
    { id: "a_ms10",    icon: "\u{1F3C6}", name: "Meilenstein-Jäger",  desc: "10 Meilensteine", bonus: 0.04,
      test: function (s) { return totalMilestones(s) >= 10; }, metric: totalMilestones, goal: 10 },
    { id: "a_ms40",    icon: "\u{1F947}", name: "Meilenstein-König",  desc: "40 Meilensteine", bonus: 0.08,
      test: function (s) { return totalMilestones(s) >= 40; }, metric: totalMilestones, goal: 40 },
    { id: "a_all",     icon: "\u{1F41B}", name: "Auch kleine Fische", desc: "Alle 12 Gebäudearten besitzen", bonus: 0.03,
      test: function (s) { return BUILDINGS.every(function (b) { return (s.buildings[b.id] || 0) > 0; }); },
      metric: function (s) { return BUILDINGS.filter(function (b) { return (s.buildings[b.id] || 0) > 0; }).length; },
      goal: 12 },
    { id: "a_core1",   icon: "\u{1F48E}", name: "Erster Kern",        desc: "Ersten Mega-Kern verdient", bonus: 0.02,
      test: function (s) { return s.cores >= 1 || s.ascensions >= 1; } },
    { id: "a_core50",  icon: "\u{1F4A0}", name: "Kern-Schmiede",      desc: "50 Mega-Kerne", bonus: 0.03,
      test: function (s) { return s.cores >= 50; }, metric: function (s) { return s.cores; }, goal: 50 },
    { id: "a_gyara",   icon: "\u{1F409}", name: "Aufstieg der Legende",desc: "Gyarados-Erbe gekauft", bonus: 0.05,
      test: function (s) { return !!s.relics.r_gyara; } },
    { id: "a_mega",    icon: "\u{1F451}", name: "Mega!",              desc: "Mega Gyarados freigeschaltet", bonus: 0.10,
      test: function (s) { return !!s.relics.r_mega; } }
  ];

  /* ============================================================
     4. ABGELEITETE WERTE
     ============================================================ */
  function hasUpgrade(id) { return !!state.upgrades[id]; }
  function hasFlag(id) { return !!state.flags[id]; }

  /* Preissteigerung pro Stueck. Zwei Relikte senken sie gestaffelt:
     Mengenrabatt auf 12 %, Grosshandel auf 10 %. */
  function costRate() {
    if (hasFlag("r_cheap2")) return 1.10;
    if (hasFlag("r_cheap")) return 1.12;
    return 1.15;
  }

  function buildingCost(b, owned) {
    return Math.ceil(b.base * Math.pow(costRate(), owned || 0));
  }

  function bulkCost(b, owned, n) {
    var sum = 0;
    for (var i = 0; i < n; i++) sum += buildingCost(b, owned + i);
    return sum;
  }

  function maxAffordable(b, owned, bank) {
    var n = 0, pot = 0;
    while (n < 2000) {
      pot += buildingCost(b, owned + n);
      if (pot > bank) break;
      n++;
    }
    return n;
  }

  function milestoneCount(bid) {
    var owned = state.buildings[bid] || 0, n = 0;
    MILESTONES.forEach(function (m) { if (owned >= m) n++; });
    return n;
  }

  function nextMilestone(bid) {
    var owned = state.buildings[bid] || 0;
    for (var i = 0; i < MILESTONES.length; i++) {
      if (owned < MILESTONES[i]) return MILESTONES[i];
    }
    return null;
  }

  function synergyNeed() { return hasFlag("r_syn") ? 15 : 25; }

  function buildingMultiplier(bid) {
    var m = 1;
    BUILDING_UPGRADES.forEach(function (u) {
      if (u.target === bid && hasUpgrade(u.id)) m *= 2;
    });
    /* Meilensteine */
    m *= 1 + milestoneCount(bid) * (hasFlag("r_ms") ? 0.02 : 0.01);
    /* Synergien aus Vorgaenger-Gebaeuden */
    SYNERGIES.forEach(function (s) {
      if (s.to === bid && (state.buildings[s.from] || 0) >= synergyNeed()) m *= s.mult;
    });
    return m;
  }

  function clickMultiplier() {
    var m = 1;
    CLICK_UPGRADES.forEach(function (u) { if (hasUpgrade(u.id)) m *= u.mult; });
    return m;
  }

  function achievementBonus() {
    var sum = 0;
    ACHIEVEMENTS.forEach(function (a) { if (state.achievements[a.id]) sum += a.bonus; });
    return sum;
  }

  function buffMultiplier(kind) {
    var m = 1, now = Date.now();
    state.buffs.forEach(function (b) {
      if (b.until > now && b.kind === kind) m *= b.mult;
    });
    return m;
  }

  function seasonCps() { return state.seasonActive ? SEASONS[state.seasonIdx].cpsMult : 1; }
  function seasonClick() { return state.seasonActive ? SEASONS[state.seasonIdx].clickMult : 1; }

  function prestigeMultiplier() { return 1 + state.ascPoints / 100; }

  function relicAddMultiplier() {
    var add = 0;
    RELICS.forEach(function (u) {
      if (u.mode === "add" && state.relics[u.id]) add += u.value;
    });
    return 1 + add / 100;
  }

  function relicMultMultiplier() {
    var m = 1;
    RELICS.forEach(function (u) {
      if (u.mode === "mult" && state.relics[u.id]) m *= u.value;
    });
    return m;
  }

  function evolveAt() { return hasFlag("r_evo") ? 1e6 : EVOLVE_AT; }
  function evolutionMultiplier() { return state.evolved ? 1.25 : 1; }

  function globalMultiplier() {
    return (1 + achievementBonus()) * seasonCps() * prestigeMultiplier() *
      evolutionMultiplier() * relicAddMultiplier() * relicMultMultiplier();
  }

  function computeCps() {
    var base = 0;
    BUILDINGS.forEach(function (b) {
      base += b.cps * (state.buildings[b.id] || 0) * buildingMultiplier(b.id);
    });
    return base * globalMultiplier() * buffMultiplier("cps");
  }

  function computePerClick() {
    /* Flossen-Betrieb und Laich-Grube staerken Klicks mit. */
    var base = 1 + (state.buildings.laich || 0) * 0.5 + (state.buildings.algen || 0) * 1;
    var m = clickMultiplier() * globalMultiplier() * buffMultiplier("click") * seasonClick();
    if (hasFlag("r_click")) m *= 1.5;
    return base * m;
  }

  function critChance() {
    var c = Math.min(0.0025 * state.clicks, 0.35);
    if (hasFlag("r_crit")) c *= 2;
    return Math.min(0.70, c);
  }

  /* ============================================================
     5. KLICKEN
     ============================================================ */
  var pendingClicks = 0;

  function clickFish(e) {
    var per = computePerClick();
    var crit = Math.random() < critChance();
    var amount = per * (crit ? 7 : 1);

    state.bank += amount;
    state.total += amount;
    state.allTime += amount;
    state.clicks++;
    if (crit) { state.stats.crits++; state.crits++; }
    if (amount > state.stats.bestClick) state.stats.bestClick = amount;

    floatText(e, "+" + fmt(amount), crit);
    if (crit) flashMsg("\u{26A1} KRITISCH! x7 Blubber");

    syncClicker();
    checkAchievements();
    saveThrottled();
    return amount;
  }

  /* ============================================================
     6. GEBAEUDE & UPGRADES
     ============================================================ */
  function buyBuilding(id, n) {
    var b = BUILDING_BY_ID[id];
    if (!b) return false;
    var owned = state.buildings[id] || 0;
    var count = n === "max" ? maxAffordable(b, owned, state.bank) : Number(n);
    if (!count || count < 1) { flashMsg("Zu wenig Blubber für " + b.name + "."); return false; }
    var cost = bulkCost(b, owned, count);
    if (state.bank < cost) { flashMsg("Es fehlen " + fmt(cost - state.bank) + " Blubber."); return false; }
    state.bank -= cost;
    state.buildings[id] = owned + count;
    flashMsg(count + "x " + b.name + " gekauft");
    renderAll();
    checkAchievements();
    saveThrottled();
    return true;
  }

  function sellBuilding(id, n) {
    var b = BUILDING_BY_ID[id];
    if (!b) return false;
    var owned = state.buildings[id] || 0;
    if (owned <= 0) { flashMsg("Du besitzt kein " + b.name + "."); return false; }
    var count = (n === "max" || n === undefined) ? owned : Math.min(owned, Number(n));
    if (!count || count < 1) return false;
    var ratio = hasFlag("r_sell") ? 1 : SELL_RATIO;
    var refund = 0;
    for (var i = 0; i < count; i++) refund += buildingCost(b, owned - 1 - i) * ratio;
    refund = Math.floor(refund);
    state.buildings[id] = owned - count;
    state.bank += refund;
    state.stats.sold += count;
    flashMsg(count + "x " + b.name + " verkauft · +" + fmt(refund));
    renderAll();
    save();
    return true;
  }

  function upgradeVisible(u) {
    if (hasUpgrade(u.id)) return false;
    if (u.target) return (state.buildings[u.target] || 0) >= u.need;
    /* Klick-Upgrades erscheinen gestaffelt nach Gesamtblubber */
    return state.allTime >= u.base * 0.5;
  }

  function buyUpgrade(id) {
    var u = UPGRADE_BY_ID[id];
    if (!u || hasUpgrade(id)) return false;
    if (!upgradeVisible(u)) { flashMsg("Noch nicht verfügbar."); return false; }
    if (state.bank < u.base) { flashMsg("Es fehlen " + fmt(u.base - state.bank) + " Blubber."); return false; }
    state.bank -= u.base;
    state.upgrades[id] = true;
    state.stats.bought++;
    flashMsg(u.name + " gekauft");
    renderAll();
    checkAchievements();
    save();
    return true;
  }

  /* ============================================================
     7. BLUBBER-BALL
     ============================================================ */
  var ball = { el: null, timer: null, spawnAt: 0 };

  function scheduleBall() {
    var base = 100 + Math.random() * 80;
    if (state.seasonActive && SEASONS[state.seasonIdx].id === "herbst") base *= 0.6;
    /* Die Goldrausch-Ader hiess einmal r_gold2. Der alte Name stand hier
       noch, das Relikt selbst heisst r_ball - die Wirkung lief ins Leere. */
    if (hasFlag("r_ball")) base *= 0.5;
    ball.spawnAt = Date.now() + base * 1000;
  }

  function spawnBall() {
    if (ball.el || !document.body) return;
    var el = document.createElement("button");
    el.type = "button";
    el.className = "ty-ball";
    el.setAttribute("aria-label", "Blubber-Ball einsammeln");
    el.innerHTML = '<img src="assets/karpfen/render-gold.png" alt="" />';
    el.style.left = (8 + Math.random() * 78) + "%";
    el.style.top = (12 + Math.random() * 62) + "%";
    el.addEventListener("click", function (e) {
      e.stopPropagation();
      catchBall();
    });
    document.body.appendChild(el);
    ball.el = el;
    ball.timer = setTimeout(removeBall, 13000);
  }

  function removeBall() {
    clearTimeout(ball.timer);
    if (ball.el && ball.el.parentNode) ball.el.parentNode.removeChild(ball.el);
    ball.el = null;
    ball.timer = null;
    scheduleBall();
  }

  function catchBall() {
    removeBall();
    state.stats.balls++;
    var roll = Math.random();
    var winter = state.seasonActive && SEASONS[state.seasonIdx].id === "winter";

    if (roll < 0.45) {
      var gain = Math.max(computePerClick() * 13, state.bank * 0.15, 25);
      if (winter) gain *= 1.3;
      state.bank += gain; state.total += gain; state.allTime += gain;
      toast("\u{1F7E1} Blubber-Ball! +" + fmt(gain) + " Blubber");
    } else if (roll < 0.75) {
      state.buffs.push({ id: "frenzy", name: "Klick-Frenzy", mult: 77, kind: "click", until: Date.now() + 15000 });
      toast("\u{26A1} KLICK-FRENZY! 15 Sekunden 77-fache Klicks!");
    } else if (roll < 0.95) {
      state.buffs.push({ id: "rush", name: "Drachenrausch", mult: 7, kind: "cps", until: Date.now() + 30000 });
      toast("\u{1F409} DRACHENRAUSCH! 30 Sekunden 7x Produktion!");
    } else {
      toast("\u{1F7E1} Der Ball war schon leer. Nächstes Mal!");
    }
    renderAll();
    checkAchievements();
    save();
  }

  /* ============================================================
     8. ANZEIGE
     ============================================================ */
  var shopping = "1";
  var tab = "buildings";

  /* ---- Sprite-Wahl ---- */
  var SKINS = [
    { id: "",              label: "Automatik",   sprite: null },
    { id: "mini-rot",      label: "Mini",        sprite: "pixel-orange-102.gif" },
    { id: "mini-glubsch",  label: "Glubsch",     sprite: "pixel-orange-104.gif" },
    { id: "standard-rot",  label: "Standard",    sprite: "anim-orange-029.gif" },
    { id: "standard-gold", label: "Shiny",       sprite: "anim-gold-030.gif" },
    { id: "quick-rot",     label: "Zappel",      sprite: "anim-rot-033.gif" },
    { id: "wackel-gold",   label: "Wackel",      sprite: "anim-gold-026.gif" },
    { id: "spring-rot",    label: "Springer",    sprite: "anim-rot-004.gif" },
    { id: "froh-gold",     label: "Glück",       sprite: "anim-rot-002.gif" },
    { id: "pixel-gold",    label: "Pixel Shiny", sprite: "pixel-orange-099.gif" },
    { id: "render-3d-rot", label: "3D",          sprite: "anim-rot-019.webp" }
  ];
  var SKIN_BY_ID = {};
  SKINS.forEach(function (s) { SKIN_BY_ID[s.id] = s; });

  /** Welcher Sprite gehoert zum aktuellen Fortschritt? */
  function autoSprite() {
    if (state.relics.r_mega) return { src: "assets/mega-gyarados-avatar.jpg", big: true, alt: "Mega Gyarados" };
    if (state.evolved) return { src: "assets/gyarados-avatar.jpg", big: true, alt: "Gyarados" };
    var t = state.allTime;
    if (t >= 1e9) return { src: "assets/karpfen/anim-rot-019.webp", alt: "Magikarp", big: false };
    if (t >= 1e7) return { src: "assets/karpfen/anim-gold-030.gif", alt: "Shiny Magikarp", big: false };
    if (t >= 1e5) return { src: "assets/karpfen/anim-orange-029.gif", alt: "Magikarp", big: false };
    if (t >= 1e3) return { src: "assets/karpfen/anim-rot-033.gif", alt: "Zappel-Karpfen", big: false };
    return { src: "assets/karpfen/pixel-orange-102.gif", alt: "Baby-Karpfen", big: false };
  }

  function currentSprite() {
    if (state.relics.r_mega) return { src: "assets/mega-gyarados-avatar.jpg", alt: "Mega Gyarados", big: true };
    if (state.evolved) return { src: "assets/gyarados-avatar.jpg", alt: "Gyarados", big: true };
    var s = SKIN_BY_ID[state.skin];
    if (s && s.sprite) return { src: "assets/karpfen/" + s.sprite, alt: s.label, big: false };
    return autoSprite();
  }

  function syncClicker() {
    var img = $("tyFishImg");
    var skin = $("tyFish");
    if (!img) return;
    var sp = currentSprite();
    if (img.getAttribute("src") !== sp.src) img.src = sp.src;
    img.alt = sp.alt;
    if (skin) {
      skin.classList.toggle("evolved", !!state.evolved);
      skin.classList.toggle("mega", !!state.relics.r_mega);
      skin.classList.toggle("sprite", !sp.big);
      skin.classList.toggle("photo", !!sp.big);
    }
    var bank = $("tyBank");
    if (bank) bank.textContent = fmt(state.bank);
    var cps = $("tyCps");
    if (cps) cps.textContent = fmt(state.cps) + "/s";
    var pc = $("tyPerClick");
    if (pc) pc.textContent = fmt(state.perClick);
    var crit = $("tyCrit");
    if (crit) crit.textContent = Math.round(critChance() * 100) + " %";
    var critRow = $("tyCritRow");
    if (critRow) critRow.classList.toggle("off", critChance() <= 0);
  }

  function renderTop() {
    state.cps = computeCps();
    state.perClick = computePerClick();
    syncClicker();

    /* Evolutions-Balken */
    var goal = evolveAt();
    var pct = state.evolved ? 100 : clamp(state.allTime / goal * 100, 0, 100);
    var fill = $("tyEvoFill");
    if (fill) fill.style.width = pct.toFixed(1) + "%";
    var label = $("tyEvoLabel");
    if (label) {
      label.textContent = state.evolved
        ? "\u{1F409} Gyarados · +25 % auf alles"
        : "Gyarados bei " + fmt(goal) + " · " + pct.toFixed(0) + " %";
    }

    /* Jahreszeit */
    var se = $("tySeason");
    if (se) {
      if (state.seasonActive) {
        var left = SEASON_LEN - state.seasonTime;
        se.textContent = SEASONS[state.seasonIdx].icon + " " + SEASONS[state.seasonIdx].name + " · " + fmtDur(left);
        se.classList.add("on");
      } else {
        var until = SEASON_GAP - state.seasonTime;
        se.textContent = "\u{1F324} ruhiges Wetter · nächste in " + fmtDur(until);
        se.classList.remove("on");
      }
    }
    renderBuffs();
    renderProgress();
  }

  /** Naechstes Ziel anzeigen: billigstes noch nicht gekauftes Gebaeude. */
  function renderProgress() {
    var box = $("tyProgress");
    if (!box) return;
    var best = null, bestCost = Infinity, bestOwned = 0;
    BUILDINGS.forEach(function (b) {
      var owned = state.buildings[b.id] || 0;
      var c = buildingCost(b, owned);
      if (c < bestCost) { bestCost = c; best = b; bestOwned = owned; }
    });
    if (!best) { box.textContent = ""; return; }
    var pct = clamp(state.bank / bestCost * 100, 0, 100);
    var img = box.querySelector("img");
    if (img && img.getAttribute("src") !== "assets/karpfen/" + best.sprite) {
      img.src = "assets/karpfen/" + best.sprite;
    }
    var nm = box.querySelector("b");
    if (nm) nm.textContent = best.name;
    var num2 = box.querySelector("span");
    if (num2) num2.textContent = fmt(state.bank) + " / " + fmt(bestCost);
    var bar = box.querySelector("i");
    if (bar) bar.style.width = pct.toFixed(1) + "%";
    box.style.display = "";
  }

  /* Buffs: Der Text aendert sich nur einmal pro Sekunde (Restzeit).
     Frueher wurde bei jedem Tick neu gebaut. */
  var buffCache = "";

  function renderBuffs() {
    var box = $("tyBuffs");
    if (!box) return;
    var now = Date.now(), live = [];
    state.buffs.forEach(function (b) { if (b.until > now) live.push(b); });
    state.buffs = live;

    var texte = live.map(function (b) {
      var left = Math.ceil((b.until - now) / 1000);
      return (b.kind === "click" ? "\u{26A1} " : "\u{1F409} ") + b.name + " x" + b.mult + " \u00b7 " + left + "s";
    });
    var key = texte.join("|");
    if (key === buffCache) return;
    buffCache = key;

    box.innerHTML = "";
    if (!texte.length) { box.classList.add("empty"); return; }
    box.classList.remove("empty");
    texte.forEach(function (t) {
      var el = document.createElement("span");
      el.className = "ty-buff";
      el.textContent = t;
      box.appendChild(el);
    });
  }

  function shopLabel() {
    return shopping === "max" ? "Kaufen: MAX" : "Kaufen: " + shopping;
  }

  /* Gebaeude-Zeilen werden EINMAL gebaut und danach nur noch aktualisiert.
     Frueher wurde bei jedem Aufruf innerHTML geleert und alles neu erzeugt.
     Der Tick laeuft 10x pro Sekunde - dadurch verschwand der Knopf unter dem
     Mauszeiger (zweiter Klick ging verloren) und Hover/Fokus flackerten. */
  var rowCache = null;

  /* Ein Klick kauft sofort. Kein Warten auf einen moeglichen Doppelklick:
     eine Verzoegerung wuerde bei schnellem Klicken Kaeufe verschlucken.
     MAX ist ueber den Kaufen-Knopf erreichbar (1 -> 10 -> 100 -> MAX). */



  /* Eine Gebaeudezeile ist als Ganzes kaufbar: Bild, Name, Preis - alles.
     Frueher war nur der kleine Preis-Knopf klickbar, was auf dem Handy
     kaum zu treffen war. Der Verkaufen-Knopf bleibt eine eigene Flaeche. */
  function buildingRowBauen(b) {
    var row = document.createElement("button");
    row.type = "button";
    row.className = "ty-row";
    /* Kein natives button-Verhalten (Formular, Doppelklick-Textauswahl). */

    var pic = document.createElement("span");
    pic.className = "ty-row-pic";
    var im = document.createElement("img");
    im.src = "assets/karpfen/" + b.sprite;
    im.alt = "";
    im.width = 28;
    im.height = 28;
    pic.appendChild(im);

    var info = document.createElement("span");
    info.className = "ty-row-info";
    var nm = document.createElement("strong");
    nm.textContent = b.name;
    var sub = document.createElement("small");
    info.appendChild(nm);
    info.appendChild(sub);

    var count = document.createElement("b");
    count.className = "ty-row-count";

    /* Der Preis ist nur noch Anzeige - gekauft wird ueber die ganze Zeile. */
    var buy = document.createElement("span");
    buy.className = "ty-buy";
    buy.setAttribute("aria-hidden", "true");

    var sell = document.createElement("button");
    sell.type = "button";
    sell.className = "ty-sell";
    sell.textContent = "\u2212";
    sell.addEventListener("click", function (e) {
      /* Nicht bis zur Zeile durchreichen - sonst wuerde mitverkauft. */
      e.stopPropagation();
      sellBuilding(b.id, 1);
    });

    row.appendChild(pic);
    row.appendChild(info);
    row.appendChild(count);
    row.appendChild(buy);
    row.appendChild(sell);

    row.addEventListener("click", function () { buyBuilding(b.id, shopping); });



    return { row: row, sub: sub, count: count, buy: buy, sell: sell, dim: false, off: null };
  }


  function renderBuildings() {
    var box = $("tyBuildings");
    if (!box) return;

    /* Erster Aufruf (oder DOM wurde ersetzt): Zeilen anlegen. */
    if (!rowCache || box.childElementCount !== BUILDINGS.length) {
      box.innerHTML = "";
      rowCache = BUILDINGS.map(function (b) {
        var r = buildingRowBauen(b);
        box.appendChild(r.row);
        return r;
      });
    }

    var multi = shopLabel().replace("Kaufen: ", "");

    BUILDINGS.forEach(function (b, i) {
      var r = rowCache[i];
      if (!r) return;
      var owned = state.buildings[b.id] || 0;
      var cost = buildingCost(b, owned);
      var can = state.bank >= cost;
      var dim = !(can || owned > 0);

      /* Nur schreiben, was sich wirklich aendert - jede Zuweisung loest
         sonst Layoutarbeit aus, auch wenn der Text gleich bleibt. */
      if (r.dim !== dim) {
        r.row.classList.toggle("dim", dim);
        r.dim = dim;
      }

      /* Der "nicht bezahlbar"-Zustand sitzt jetzt auf der ganzen Zeile,
         weil die Zeile auch die Kaufflaeche ist. Die Zeile bleibt trotzdem
         klickbar: sonst gaebe es keine Rueckmeldung, warum nichts passiert -
         buyBuilding zeigt in dem Fall an, wie viel fehlt. */
      var offZustand = !can;
      if (r.off !== offZustand) {
        r.buy.classList.toggle("off", offZustand);
        r.row.classList.toggle("nope", offZustand);
        r.off = offZustand;
      }

      var preis = fmt(cost);
      if (r.buy.textContent !== preis) r.buy.textContent = preis;
      r.buy.title = "";
      r.row.title = b.name + " kaufen (" + multi + ")";

      var anzahl = owned > 0 ? String(owned) : "";
      if (r.count.textContent !== anzahl) r.count.textContent = anzahl;

      var ms = nextMilestone(b.id);
      var unter = fmt(b.cps * buildingMultiplier(b.id)) + "/s each" +
        (ms !== null ? " \u00b7 " + ms + "\u2192Meilenstein" : " \u00b7 max");
      if (r.sub.textContent !== unter) r.sub.textContent = unter;

      r.sell.style.display = owned > 0 ? "" : "none";
      r.sell.title = "1x verkaufen \u00b7 " +
        Math.floor(buildingCost(b, Math.max(0, owned - 1)) * (hasFlag("r_sell") ? 1 : SELL_RATIO)) +
        " zur\u00fcck";
    });
  }

  /* Auch die Upgrades werden einmal gebaut und danach nur aktualisiert.
     Nebenbei behoben: die Zeile war per disabled gesperrt, sobald das Geld
     nicht reichte. Dadurch kam kein Klick an und es gab keine Rueckmeldung. */
  var upCache = null;
  var upSignatur = "";

  function upgradeRowBauen(u) {
    var row = document.createElement("button");
    row.type = "button";
    row.className = "ty-up";

    var ic = document.createElement("span");
    ic.className = "ty-up-ic";
    if (u.sprite) {
      var im = document.createElement("img");
      im.src = "assets/karpfen/" + u.sprite;
      im.alt = "";
      im.loading = "lazy";
      im.width = 26;
      im.height = 26;
      ic.appendChild(im);
    } else {
      ic.textContent = u.icon || "\u{1F41F}";
    }

    var body = document.createElement("span");
    body.className = "ty-up-body";
    var nm = document.createElement("strong");
    nm.textContent = u.name;
    var ds = document.createElement("small");
    ds.textContent = u.desc;
    body.appendChild(nm);
    body.appendChild(ds);

    var price = document.createElement("b");
    price.className = "ty-up-price";

    row.appendChild(ic);
    row.appendChild(body);
    row.appendChild(price);
    row.addEventListener("click", function () { buyUpgrade(u.id); });

    return { row: row, price: price, off: null };
  }

  function renderUpgrades() {
    var box = $("tyUpgrades");
    if (!box) return;

    var sichtbar = CLICK_UPGRADES.concat(BUILDING_UPGRADES).filter(upgradeVisible);

    /* Die Liste aendert sich nur, wenn ein Upgrade dazukommt. Nur dann neu bauen. */
    var sig = sichtbar.map(function (u) { return u.id; }).join(",");
    if (!upCache || sig !== upSignatur) {
      box.innerHTML = "";
      upCache = {};
      sichtbar.forEach(function (u) {
        upCache[u.id] = upgradeRowBauen(u);
        box.appendChild(upCache[u.id].row);
      });
      upSignatur = sig;

      if (!sichtbar.length) {
        var p = document.createElement("p");
        p.className = "ty-empty";
        p.textContent = "Noch nichts freigeschaltet. Kauf Geb\u00e4ude, dann tauchen Upgrades auf.";
        box.appendChild(p);
      }
    }

    sichtbar.forEach(function (u) {
      var r = upCache[u.id];
      if (!r) return;
      var can = state.bank >= u.base;
      if (r.off !== !can) {
        r.row.classList.toggle("off", !can);
        r.off = !can;
      }
      var preis = fmt(u.base);
      if (r.price.textContent !== preis) r.price.textContent = preis;
    });

    var cnt = $("tyUpgCount");
    if (cnt) {
      var total = CLICK_UPGRADES.length + BUILDING_UPGRADES.length;
      var owned = Object.keys(state.upgrades).length;
      var txt = owned + "/" + total;
      if (cnt.textContent !== txt) cnt.textContent = txt;
    }
  }

  function renderAchievements() {
    var box = $("tyAchievements");
    if (!box) return;
    box.innerHTML = "";
    ACHIEVEMENTS.forEach(function (a) {
      var got = !!state.achievements[a.id];
      var el = document.createElement("div");
      el.className = "ty-ach" + (got ? " got" : "");
      el.title = a.name + " · " + a.desc + (a.bonus > 0 ? " · +" + Math.round(a.bonus * 100) + " %" : "");

      var ic = document.createElement("span");
      ic.className = "ty-ach-ic";
      ic.textContent = got ? a.icon : "\u{1F512}";

      var body = document.createElement("span");
      body.className = "ty-ach-body";
      var nm = document.createElement("strong");
      nm.textContent = a.name;
      var ds = document.createElement("small");
      ds.textContent = a.desc;
      body.appendChild(nm);
      body.appendChild(ds);

      el.appendChild(ic);
      el.appendChild(body);

      if (!got && a.metric) {
        var cur = Math.min(a.metric(state), a.goal);
        var pct = clamp(cur / a.goal * 100, 0, 100);
        var bar = document.createElement("span");
        bar.className = "ty-ach-bar";
        var fill = document.createElement("i");
        fill.style.width = pct.toFixed(0) + "%";
        bar.appendChild(fill);
        el.appendChild(bar);
      }
      box.appendChild(el);
    });

    var cnt = $("tyAchCount");
    if (cnt) cnt.textContent = Object.keys(state.achievements).length + "/" + ACHIEVEMENTS.length;
  }

  function renderStats() {
    var box = $("tyStats");
    if (!box) return;
    var rows = [
      ["Blubber pro Sekunde", fmt(state.cps) + "/s"],
      ["Blubber pro Klick", fmt(state.perClick)],
      ["Krit-Chance", Math.round(critChance() * 100) + " %"],
      ["Klicks", fmt(state.clicks)],
      ["Kritische Klicks", fmt(state.stats.crits)],
      ["Bester Klick", fmt(state.stats.bestClick)],
      ["Diese Runde", fmt(state.total)],
      ["Insgesamt", fmt(state.allTime)],
      ["Gebäude", fmt(totalBuildings(state))],
      ["Meilensteine", fmt(totalMilestones(state))],
      ["Upgrades", fmt(Object.keys(state.upgrades).length)],
      ["Blubber-Bälle", fmt(state.stats.balls)],
      ["Jahreszeiten", fmt(state.stats.seasons)],
      ["Aufstiege", fmt(state.ascensions)],
      ["Mega-Kerne", fmt(state.cores)],
      ["Relikte", fmt(Object.keys(state.relics).length) + "/" + RELICS.length]
    ];
    /* Einmal bauen, danach nur die Werte tauschen. */
    if (box.childElementCount !== rows.length) {
      box.innerHTML = "";
      rows.forEach(function (r) {
        var el = document.createElement("div");
        el.className = "ty-stat";
        var k = document.createElement("span");
        k.textContent = r[0];
        var v = document.createElement("b");
        el.appendChild(k);
        el.appendChild(v);
        box.appendChild(el);
      });
    }
    rows.forEach(function (r, i) {
      var v = box.children[i] && box.children[i].querySelector("b");
      if (v && v.textContent !== r[1]) v.textContent = r[1];
    });
  }

  function ascendPointsFor(total) {
    if (total < ASCEND_MIN) return 0;
    return Math.floor(Math.pow(total / ASCEND_MIN, 0.6));
  }

  function coresForLevels(levels) {
    if (levels < 1) return 0;
    return 2 + Math.floor(Math.pow(levels, 1.15));
  }

  function coresForAscend() { return coresForLevels(ascendPointsFor(state.total)); }

  var CORE_RATIO = 0.6;

  /* Aufstiegs-Leiste: nur schreiben, wenn sich der Text wirklich aendert.
     Vorher gab es hier bei jedem Tick eine innerHTML-Zuweisung. */
  var ascendCache = { lvl: "", cores: "", info: "", bonus: "", btnOff: null };

  function renderAscend() {
    var info = $("tyAscendInfo");
    var btn = $("tyAscendBtn");
    var lvl = $("tyPrestLvl");
    var cores = $("tyCores");
    var bonus = $("tyAscBonus");

    if (lvl) {
      var l = String(state.ascPoints);
      if (ascendCache.lvl !== l) { lvl.textContent = l; ascendCache.lvl = l; }
    }
    if (cores) {
      var c = fmt(state.cores);
      if (ascendCache.cores !== c) { cores.textContent = c; ascendCache.cores = c; }
    }
    if (bonus) {
      var bn = "+" + state.ascPoints + " %";
      if (ascendCache.bonus !== bn) { bonus.textContent = bn; ascendCache.bonus = bn; }
    }

    var pts = ascendPointsFor(state.total);
    if (info) {
      var txt = pts < 1
        ? "Aufstieg ab " + fmt(ASCEND_MIN) + " Blubber. Du hast " + fmt(state.total) + "."
        : "Aufstieg jetzt: +" + pts + " Level (+" + pts + " % dauerhaft) und +" +
          coresForLevels(pts) + " Mega-Kerne.";
      if (ascendCache.info !== txt) { info.textContent = txt; ascendCache.info = txt; }
    }
    if (btn) {
      var off = pts < 1;
      if (ascendCache.btnOff !== off) { btn.disabled = off; ascendCache.btnOff = off; }
    }
    renderRelics();
  }


  /* Relikte werden einmal gebaut und danach nur aktualisiert.
     Mit 18 Stueck in 7 Stufen braucht die Liste Zwischenueberschriften,
     sonst ist es eine undurchsichtige Wand. */
  var relicCache = null;
  var relicStufen = null;

  var STUFEN_NAME = {
    1: "Stufe 1 \u00b7 Der Anfang",
    2: "Stufe 2 \u00b7 Erste Komfortzonen",
    3: "Stufe 3 \u00b7 Wirtschaft",
    4: "Stufe 4 \u00b7 Produktion",
    5: "Stufe 5 \u00b7 Skalierung",
    6: "Stufe 6 \u00b7 Die Gro\u00dfen",
    7: "Stufe 7 \u00b7 Das Endgame"
  };

  function relicRowBauen(u) {
    var row = document.createElement("button");
    row.type = "button";
    row.className = "ty-relic";
    row.title = u.name + " - " + u.desc + " (" + u.cost.toLocaleString("de-DE") + " Kerne)";

    var ic = document.createElement("span");
    ic.className = "ty-relic-ic";

    var body = document.createElement("span");
    body.className = "ty-relic-body";
    var nm = document.createElement("strong");
    nm.textContent = u.name;
    var ds = document.createElement("small");
    ds.textContent = u.desc;
    body.appendChild(nm);
    body.appendChild(ds);

    var price = document.createElement("b");
    price.className = "ty-relic-cost";

    row.appendChild(ic);
    row.appendChild(body);
    row.appendChild(price);
    row.addEventListener("click", function () { buyRelic(u.id); });

    return { row: row, ic: ic, price: price, zustand: null };
  }

  function renderRelics() {
    var box = $("tyPrestige");
    if (!box) return;

    /* Aufbau: pro Stufe eine Ueberschrift, dann die Relikte.
       Neu gebaut wird nur, wenn er noch fehlt. */
    if (!relicCache || !relicStufen || box.childElementCount !== relicStufen) {
      box.innerHTML = "";
      relicCache = {};
      var letzteStufe = 0;
      RELICS.forEach(function (u) {
        if (u.tier !== letzteStufe) {
          var h = document.createElement("div");
          h.className = "ty-relic-tier";
          h.textContent = STUFEN_NAME[u.tier] || ("Stufe " + u.tier);
          box.appendChild(h);
          letzteStufe = u.tier;
        }
        var r = relicRowBauen(u);
        box.appendChild(r.row);
        relicCache[u.id] = r;
      });
      relicStufen = box.childElementCount;
    }

    RELICS.forEach(function (u) {
      var r = relicCache[u.id];
      if (!r) return;
      var owned = !!state.relics[u.id];
      var can = !owned && state.cores >= u.cost;
      var zustand = owned ? "got" : can ? "frei" : "locked";
      if (r.zustand !== zustand) {
        r.row.className = "ty-relic" + (owned ? " got" : can ? "" : " locked");
        r.row.disabled = owned || !can;
        r.ic.textContent = owned ? "\u2714" : u.icon;
        r.price.textContent = owned ? "gekauft" : u.cost.toLocaleString("de-DE") + " \u{1F48E}";
        r.zustand = zustand;
      }
    });

    /* Fortschritt und naechstes Ziel */
    var anzahl = RELICS.filter(function (u) { return state.relics[u.id]; }).length;
    var cntEl = $("tyRelicCount");
    if (cntEl) {
      var ct = anzahl + " / " + RELICS.length + " Relikte";
      if (cntEl.textContent !== ct) cntEl.textContent = ct;
    }
    var nextEl = $("tyNextRelic");
    if (nextEl) {
      var kaufbar = RELICS.filter(function (u) { return !state.relics[u.id]; })
        .sort(function (a, b) { return a.cost - b.cost; });
      var nt;
      if (!kaufbar.length) {
        nt = "Alle Relikte gekauft \u00b7 mehr gibt es nicht";
      } else {
        var naechstes = kaufbar[0];
        var fehlt = naechstes.cost - state.cores;
        nt = fehlt <= 0
          ? "\u{1F381} " + naechstes.name + " ist kaufbar"
          : "N\u00e4chstes: " + naechstes.name + " \u00b7 noch " +
            fehlt.toLocaleString("de-DE") + " Kerne";
      }
      if (nextEl.textContent !== nt) nextEl.textContent = nt;
    }

    var note = $("tyMegaNote");
    if (note) {
      var txt;
      if (state.relics.r_eternal) {
        txt = "\u{267E} Ewiger Teich. Mehr Relikte gibt es nicht - du bist fertig.";
      } else if (state.relics.r_mega) {
        txt = "\u{1F451} Mega Gyarados erwacht \u00b7 n\u00e4chstes Ziel: Orb des Aufstiegs";
      } else {
        txt = "Ziel: MEGA GYARADOS (" + RELIC_BY_ID.r_mega.cost.toLocaleString("de-DE") + " Kerne) \u00b7 x3 auf alles";
      }
      if (note.textContent !== txt) note.textContent = txt;
    }
  }



  function rebuildFlags() {
    state.flags = {};
    RELICS.forEach(function (u) {
      if (u.mode === "flag" && state.relics[u.id]) state.flags[u.id] = true;
    });
  }

  function buyRelic(id) {
    var u = RELIC_BY_ID[id];
    if (!u || state.relics[id]) return false;
    if (state.cores < u.cost) {
      toast("Zu wenig Kerne: " + u.cost + " nötig, du hast " + fmt(state.cores) + ".");
      return false;
    }
    state.cores -= u.cost;
    state.relics[id] = true;
    rebuildFlags();
    syncClicker();
    renderAll();
    checkAchievements();
    save();
    if (id === "r_mega") {
      toast("\u{1F451} MEGA GYARADOS! Ab jetzt x3 auf alles.");
      if (window.confettiBurst) window.confettiBurst();
    } else {
      toast("\u2728 " + u.name + ": " + u.desc);
    }
    return true;
  }

  function ascend() {
    var pts = ascendPointsFor(state.total);
    if (pts < 1) {
      toast("Für einen Aufstieg brauchst du " + fmt(ASCEND_MIN) + " Blubber in dieser Runde.");
      return false;
    }
    var newCores = coresForLevels(pts);
    if (!window.confirm(
      "Aufsteigen?\n\nKonto, Gebäude und Upgrades werden zurückgesetzt.\n" +
      "Du bekommst +" + pts + " Prestige-Level (insgesamt +" + (state.ascPoints + pts) + " % Bonus)\n" +
      "und " + newCores + " Mega-Kerne für die Relikte.\n\n" +
      "Erfolge, Relikte und dein Karpfen bleiben."
    )) return false;

    state.bank = 0;
    state.total = 0;
    state.ascPoints += pts;
    state.cores += newCores;
    state.ascensions++;
    state.buildings = blankBuildings();
    state.upgrades = {};
    state.buffs = [];
    state.seasonTime = 0;
    state.seasonActive = false;
    state.evolved = state.allTime >= evolveAt();

    syncClicker();
    renderAll();
    checkAchievements();
    save();
    toast("\u{1F300} Aufgestiegen! +" + pts + " Level, +" + newCores + " Kerne.");
    return true;
  }

  function renderAll() {
    renderTop();
    renderBuildings();
    renderUpgrades();
    renderAchievements();
    renderStats();
    renderAscend();
    var btn = $("tyShopBtn");
    if (btn) btn.textContent = shopLabel();
  }

  /** Prueft Erfolge und zeichnet neu, ohne eine Rueckmeldung zu erzwingen. */
  function refresh() {
    var fresh = checkAchievements();
    renderAll();
    return fresh;
  }

  /* ============================================================
     9. RÜCKMELDUNG
     ============================================================ */
  function floatText(e, txt, crit) {
    var host = $("tyFishWrap");
    if (!host) return;
    var el = document.createElement("span");
    el.className = "ty-float" + (crit ? " crit" : "");
    el.textContent = txt;
    var r = host.getBoundingClientRect();
    var x, y;
    if (e && e.clientX) { x = e.clientX - r.left; y = e.clientY - r.top; }
    else { x = r.width / 2; y = r.height / 3; }
    el.style.left = clamp(x, 8, Math.max(8, r.width - 8)) + "px";
    el.style.top = Math.max(8, y) + "px";
    host.appendChild(el);
    setTimeout(function () { if (el.parentNode) el.parentNode.removeChild(el); }, 900);
  }

  var msgTimer;
  function flashMsg(txt) {
    var el = $("tyMsg");
    if (!el) return;
    el.textContent = txt;
    el.classList.add("on");
    clearTimeout(msgTimer);
    msgTimer = setTimeout(function () { el.classList.remove("on"); el.textContent = ""; }, 2400);
  }

  var toastTimer;
  function toast(txt) {
    var el = $("tyToast");
    if (!el) return;
    el.textContent = txt;
    el.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { el.classList.remove("show"); }, 3600);
  }

  function checkAchievements() {
    var fresh = [];
    ACHIEVEMENTS.forEach(function (a) {
      if (!state.achievements[a.id] && a.test(state)) {
        state.achievements[a.id] = true;
        fresh.push(a);
      }
    });
    if (fresh.length) {
      fresh.forEach(function (a) {
        toast(a.icon + " " + a.name + (a.bonus > 0 ? " · +" + Math.round(a.bonus * 100) + " %" : ""));
      });
      renderAchievements();
      renderUpgrades();
      save();
    }
    return fresh.length;
  }

  function applyEvolution() {
    if (state.evolved) return false;
    if (state.allTime < evolveAt()) return false;
    state.evolved = true;
    syncClicker();
    flashMsg("\u{1F409} EVOLUTION! Gyarados bringt +25 % auf alles.");
    toast("\u{1F409} EVOLUTION! Magikarp ist jetzt Gyarados!");
    if (window.confettiBurst) window.confettiBurst();
    renderAll();
    checkAchievements();
    save();
    return true;
  }

  /* ============================================================
     10. SPEICHERN / LADEN
     ============================================================ */
  function save() {
    try {
      state.lastSeen = Date.now();
      localStorage.setItem(SAVE_KEY, JSON.stringify({
        v: SAVE_VERSION,
        bank: state.bank, total: state.total, allTime: state.allTime,
        clicks: state.clicks, evolved: state.evolved,
        buildings: state.buildings, upgrades: state.upgrades,
        achievements: state.achievements, stats: state.stats,
        ascensions: state.ascensions, ascPoints: state.ascPoints,
        cores: state.cores, relics: state.relics, skin: state.skin,
        seasonIdx: state.seasonIdx, seasonTime: state.seasonTime,
        seasonActive: state.seasonActive, lastSeen: state.lastSeen
      }));
    } catch (e) { /* Speicher voll oder gesperrt - Spiel laeuft weiter */ }
  }

  var saveTimer;
  function saveThrottled() {
    if (saveTimer) return;
    saveTimer = setTimeout(function () { saveTimer = null; save(); }, 500);
  }

  function load() {
    var raw = null;
    try { raw = localStorage.getItem(SAVE_KEY); } catch (e) { }
    if (!raw) {
      for (var i = 0; i < LEGACY_KEYS.length; i++) {
        try { raw = localStorage.getItem(LEGACY_KEYS[i]); } catch (e) { }
        if (raw) break;
      }
    }
    if (!raw) return;

    var d;
    try { d = JSON.parse(raw); } catch (e) { return; }
    if (!d || typeof d !== "object") return;

    state.bank = num(d.bank);
    state.total = num(d.total);
    state.allTime = Math.max(num(d.allTime), state.total);
    state.clicks = Math.floor(num(d.clicks));
    state.evolved = !!d.evolved;
    state.ascensions = Math.floor(num(d.ascensions));
    state.ascPoints = Math.floor(num(d.ascPoints));
    state.cores = Math.floor(num(d.cores));
    state.seasonIdx = clamp(Math.floor(num(d.seasonIdx)), 0, SEASONS.length - 1);
    state.seasonTime = Math.min(SEASON_GAP, num(d.seasonTime));
    state.seasonActive = !!d.seasonActive;
    state.lastSeen = num(d.lastSeen, Date.now());

    /* Relikte: nur bekannte IDs und nur echte true-Werte. */
    var relicSrc = d.relics || d.pUpgrades;
    if (relicSrc && typeof relicSrc === "object") {
      Object.keys(relicSrc).forEach(function (k) {
        var id = k;
        /* v4 hiess die Knoten p_..., v5 heisst sie r_... */
        if (id.indexOf("p_") === 0) id = "r_" + id.slice(2);
        /* Einzelne Knoten wurden spaeter umbenannt. Ohne diese Zuordnung
           verliert ein bestehender Spielstand das Relikt, obwohl er es
           bezahlt hat: die Goldrausch-Ader hiess r_gold2 und heisst r_ball. */
        if (RELIC_ALT_ID[id]) id = RELIC_ALT_ID[id];
        if (Object.prototype.hasOwnProperty.call(RELIC_BY_ID, id) && relicSrc[k] === true) {
          state.relics[id] = true;
        }
      });
    }
    rebuildFlags();

    if (d.buildings && typeof d.buildings === "object") {
      /* Aeltere Staende nannten die Gebaeude anders. Ohne diese Zuordnung
         verliert ein v3/v4-Save seine halbe Stadt. */
      var ALT_ID = {
        flosse: "laich", aquarium: "glas", koralle: "riff",
        tiefsee: "tief", kosmos: "orbit"
      };
      BUILDINGS.forEach(function (b) {
        state.buildings[b.id] = Math.min(1e7, Math.floor(num(d.buildings[b.id])));
      });
      Object.keys(ALT_ID).forEach(function (alt2) {
        if (d.buildings[alt2] === undefined) return;
        var ziel = ALT_ID[alt2];
        state.buildings[ziel] = Math.min(1e7,
          state.buildings[ziel] + Math.floor(num(d.buildings[alt2])));
      });
    }

    if (d.upgrades && typeof d.upgrades === "object") {
      /* Alte Staende nannten Upgrades flosse_u0, aquarium_u0 usw. Ohne
         Umschreiben gingen alle gekauften Upgrades bei der Migration verloren. */
      var ALT_UPG = { flosse: "laich", aquarium: "glas", koralle: "riff",
                      tiefsee: "tief", kosmos: "orbit" };
      Object.keys(d.upgrades).forEach(function (k) {
        if (d.upgrades[k] !== true) return;
        var ziel = k;
        var m2 = /^([a-z]+)_u(\d+)$/.exec(k);
        if (m2 && ALT_UPG[m2[1]]) {
          var kandidat = ALT_UPG[m2[1]] + "_u" + m2[2];
          if (Object.prototype.hasOwnProperty.call(UPGRADE_BY_ID, kandidat)) ziel = kandidat;
        }
        if (Object.prototype.hasOwnProperty.call(UPGRADE_BY_ID, ziel)) {
          state.upgrades[ziel] = true;
        }
      });
    }
    if (d.achievements && typeof d.achievements === "object") {
      ACHIEVEMENTS.forEach(function (a) {
        if (d.achievements[a.id]) state.achievements[a.id] = true;
      });
    }
    if (Array.isArray(d.buffs)) {
      var now = Date.now();
      state.buffs = d.buffs.filter(function (b) {
        return b && typeof b === "object" && isFinite(b.mult) && b.mult > 0 &&
          isFinite(b.until) && b.until > now && b.until < now + 120000;
      }).slice(0, 10);
    }
    if (d.stats && typeof d.stats === "object") {
      state.stats.balls = Math.floor(num(d.stats.balls, num(d.stats.golden)));
      state.stats.seasons = Math.floor(num(d.stats.seasons));
      state.stats.bought = Math.floor(num(d.stats.bought, num(d.stats.upgradesBought)));
      state.stats.sold = Math.floor(num(d.stats.sold));
      state.stats.crits = Math.floor(num(d.stats.crits));
      state.stats.bestClick = num(d.stats.bestClick);
    }
    if (typeof d.skin === "string" && SKIN_BY_ID[d.skin]) state.skin = d.skin;

    /* Offline: max. 3 Stunden, 50 % (100 % mit Mondlicht). */
    var nowMs = Date.now();
    var hasStamp = state.lastSeen > 0 && state.lastSeen <= nowMs;
    var idle = hasStamp ? (nowMs - state.lastSeen) / 1000 : 0;
    if (idle > 60) {
      var capped = Math.min(idle, 3 * 3600);
      var gain = computeCps() * capped * (hasFlag("r_off") ? 1 : 0.5);
      if (gain > 1) {
        state.bank += gain;
        state.total += gain;
        state.allTime += gain;
        setTimeout(function () {
          toast("\u{1F319} Willkommen zurück! Deine Fische haben " + fmt(gain) + " Blubber gesammelt.");
        }, 900);
      }
    }
  }

  function doReset() {
    if (!window.confirm("Alles löschen? Konto, Gebäude, Upgrades, Erfolge, Aufstiege, Kerne und alle Relikte verschwinden endgültig.")) return false;
    [SAVE_KEY].concat(LEGACY_KEYS).forEach(function (k) {
      try { localStorage.removeItem(k); } catch (e) { }
    });
    state = newState();
    syncClicker();
    renderAll();
    save();
    toast("\u{1F9F9} Teich geleert. Neuanfang!");
    return true;
  }

  /* ============================================================
     11. STEUERUNG
     ============================================================ */
  function cycleShopping() {
    var m = { 1: 10, 10: 100, 100: "max", max: 1 };
    shopping = String(m[shopping] || 1);
    var btn = $("tyShopBtn");
    if (btn) btn.textContent = shopLabel();
    renderBuildings();
  }

  function switchTab(name) {
    tab = name;
    document.querySelectorAll(".ty-tab").forEach(function (b) {
      var on = b.getAttribute("data-tab") === name;
      b.classList.toggle("active", on);
      b.setAttribute("aria-selected", on ? "true" : "false");
    });
    ["buildings", "upgrades", "achievements", "prestige", "stats"].forEach(function (n) {
      var pane = $("tyPane-" + n);
      if (pane) pane.classList.toggle("hidden", n !== name);
    });
  }

  function pickSkin(id) {
    if (!Object.prototype.hasOwnProperty.call(SKIN_BY_ID, id)) return false;
    state.skin = id;
    syncClicker();
    renderSkins();
    save();
    return true;
  }

  function renderSkins() {
    var box = $("tySkins");
    if (!box) return;
    box.innerHTML = "";
    SKINS.forEach(function (s) {
      var on = state.skin === s.id;
      var btn = document.createElement("button");
      btn.type = "button";
      btn.className = "ty-skin" + (on ? " on" : "");
      btn.title = s.label;
      btn.setAttribute("aria-pressed", on ? "true" : "false");
      if (s.id === "") {
        btn.textContent = "\u{2699}";
      } else {
        var im = document.createElement("img");
        im.src = "assets/karpfen/" + s.sprite;
        im.alt = s.label;
        im.loading = "lazy";
        btn.appendChild(im);
      }
      btn.addEventListener("click", function () { pickSkin(s.id); });
      box.appendChild(btn);
    });
    var cur = $("tySkinLabel");
    if (cur) cur.textContent = state.skin ? SKIN_BY_ID[state.skin].label : "Automatik";
  }

  /* ============================================================
     12. TICK
     ============================================================ */
  /* Was der Tick sichtbar aendern darf.
     Frueher lief hier bei jedem Tick (10x pro Sekunde) ein vollstaendiges
     renderTop + renderBuildings: alle Zeilen wurden geloescht und neu
     gebaut. Folge: Klicks gingen verloren (der Knopf unter dem Mauszeiger
     verschwand) und Hover/Fokus flackerten. Jetzt wird nur geschrieben,
     wenn sich der angezeigte Wert wirklich aendert. */
  var tickCache = { bank: "", cps: "", perClick: "", crit: "", season: "", evo: "" };

  function tickUpdate() {
    state.cps = computeCps();
    state.perClick = computePerClick();

    var bank = $("tyBank");
    if (bank) {
      var b = fmt(state.bank);
      if (tickCache.bank !== b) { bank.textContent = b; tickCache.bank = b; }
    }
    var cpsEl = $("tyCps");
    if (cpsEl) {
      var c = fmt(state.cps) + "/s";
      if (tickCache.cps !== c) { cpsEl.textContent = c; tickCache.cps = c; }
    }
    var pc = $("tyPerClick");
    if (pc) {
      var p = fmt(state.perClick);
      if (tickCache.perClick !== p) { pc.textContent = p; tickCache.perClick = p; }
    }
    var crit = $("tyCrit");
    if (crit) {
      var cr = Math.round(critChance() * 100) + " %";
      if (tickCache.crit !== cr) { crit.textContent = cr; tickCache.crit = cr; }
    }

    /* Jahreszeit und Evolutionsbalken: nur im Sekundentakt neu setzen */
    if (state.seasonActive) {
      var se = $("tySeason");
      if (se) {
        var txt = SEASONS[state.seasonIdx].icon + " " + SEASONS[state.seasonIdx].name +
                  " \u00b7 " + fmtDur(SEASON_LEN - state.seasonTime);
        if (tickCache.season !== txt) { se.textContent = txt; tickCache.season = txt; se.classList.add("on"); }
      }
    } else {
      var se2 = $("tySeason");
      if (se2) {
        var txt2 = "\u{1F324} ruhiges Wetter \u00b7 n\u00e4chste in " + fmtDur(SEASON_GAP - state.seasonTime);
        if (tickCache.season !== txt2) { se2.textContent = txt2; tickCache.season = txt2; se2.classList.remove("on"); }
      }
    }

    var goal = evolveAt();
    var pct = state.evolved ? 100 : clamp(state.allTime / goal * 100, 0, 100);
    var evoKey = state.evolved + ":" + pct.toFixed(0);
    if (tickCache.evo !== evoKey) {
      var fill = $("tyEvoFill");
      if (fill) fill.style.width = pct.toFixed(1) + "%";
      var label = $("tyEvoLabel");
      if (label) {
        label.textContent = state.evolved
          ? "\u{1F409} Gyarados \u00b7 +25 % auf alles"
          : "Gyarados bei " + fmt(goal) + " \u00b7 " + pct.toFixed(0) + " %";
      }
      tickCache.evo = evoKey;
    }

    /* Listen: aktualisieren statt neu bauen (die Funktionen cachen selbst). */
    if (tab === "buildings") renderBuildings();
    else if (tab === "upgrades") renderUpgrades();
    else if (tab === "stats") renderStats();
    renderBuffs();
    renderAscend();
  }

  var lastTick = Date.now();
  var TICK_MS = 100;

  function tick() {
    var now = Date.now();
    var dt = (now - lastTick) / 1000;
    lastTick = now;
    if (dt < 0) dt = 0;
    if (dt > 5) dt = 5;

    var cps = computeCps();
    if (cps > 0) {
      var gain = cps * dt;
      state.bank += gain;
      state.total += gain;
      state.allTime += gain;
    }

    /* Auto-Klicker-Relikt: 3 Klicks pro Sekunde ohne Zutun. */
    if (hasFlag("r_auto")) {
      var auto = computePerClick() * 3 * dt;
      state.bank += auto;
      state.total += auto;
      state.allTime += auto;
    }

    /* Jahreszeiten */
    state.seasonTime += dt;
    if (state.seasonActive) {
      if (state.seasonTime >= SEASON_LEN) {
        state.seasonActive = false;
        state.seasonTime = 0;
        toast("\u{1F324} Die Jahreszeit ist vorbei.");
      }
    } else if (state.seasonTime >= SEASON_GAP) {
      state.seasonIdx = (state.seasonIdx + 1) % SEASONS.length;
      state.seasonActive = true;
      state.seasonTime = 0;
      state.stats.seasons++;
      toast(SEASONS[state.seasonIdx].text);
      checkAchievements();
    }

    if (!ball.el && ball.spawnAt && now >= ball.spawnAt) spawnBall();

    applyEvolution();

    tickUpdate();

    saveThrottled();
  }

  /* ============================================================
     13. INIT
     ============================================================ */
  function bind() {
    var fish = $("tyFish");
    if (fish) {
      fish.addEventListener("click", function (e) { clickFish(e); });
      fish.addEventListener("keydown", function (e) {
        if (e.key === " " || e.key === "Enter") {
          e.preventDefault();
          clickFish(null);
        }
      });
    }
    var shop = $("tyShopBtn");
    if (shop) shop.addEventListener("click", cycleShopping);

    document.querySelectorAll(".ty-tab").forEach(function (btn) {
      btn.addEventListener("click", function () { switchTab(btn.getAttribute("data-tab")); });
    });

    var asc = $("tyAscendBtn");
    if (asc) asc.addEventListener("click", ascend);
    var reset = $("tyResetBtn");
    if (reset) reset.addEventListener("click", doReset);
    var help = $("tyHelpBtn");
    if (help) help.addEventListener("click", function () {
      if (window.openUpgradeHelp) window.openUpgradeHelp();
    });

    window.addEventListener("beforeunload", save);
    document.addEventListener("visibilitychange", function () {
      if (document.hidden) save();
    });
  }

  function init() {
    if (!$("tyGame")) return;
    if (window.__magikarpTycoonBooted) return;
    window.__magikarpTycoonBooted = true;

    load();
    bind();
    scheduleBall();
    lastTick = Date.now();
    renderAll();
    renderSkins();
    syncClicker();
    applyEvolution();
    checkAchievements();

    setInterval(tick, TICK_MS);
    setInterval(save, 10000);
  }

  /* Oeffentliche API - auch fuer Tests */
  window.MagikarpTycoon = {
    state: function () { return state; },
    click: clickFish,
    buyBuilding: buyBuilding,
    sellBuilding: sellBuilding,
    buyUpgrade: buyUpgrade,
    buyRelic: buyRelic,
    ascend: ascend,
    ascendPointsFor: ascendPointsFor,
    coresForLevels: coresForLevels,
    coresForAscend: coresForAscend,
    relics: RELICS,
    skins: SKINS,
    pickSkin: pickSkin,
    reset: doReset,
    save: save,
    load: load,
    computeCps: computeCps,
    computePerClick: computePerClick,
    buildingCost: buildingCost,
    bulkCost: bulkCost,
    maxAffordable: maxAffordable,
    buildings: BUILDINGS,
    upgrades: CLICK_UPGRADES.concat(BUILDING_UPGRADES),
    achievements: ACHIEVEMENTS,
    seasons: SEASONS,
    fmt: fmt,
    fmtDur: fmtDur,
    render: refresh,
    renderAll: renderAll,
    milestoneCount: milestoneCount,
    nextMilestone: nextMilestone,
    totalMilestones: totalMilestones,
    critChance: critChance,
    hasFlag: hasFlag,
    spawnBall: spawnBall,
    catchBall: catchBall,
    tick: tick,
    tab: switchTab,
    shop: cycleShopping,
    EVOLVE_AT: function () { return EVOLVE_AT; },
    ASCEND_MIN: function () { return ASCEND_MIN; }
  };

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
