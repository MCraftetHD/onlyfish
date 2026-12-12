# OnlyFish 🐟 – Parodie-Seite für dombledore1337

Die lustigste Parodie-Website für den Twitch-Streamer **dombledore1337** – 100 % unzensierte Schuppen, 0 % echte Fische. Magikarp-Fan-Content als Gag, der per Chat-Befehl aufgerufen wird.

## 🚀 Live ansehen

Die Seite läuft ohne Build-Schritt: `index.html` (Startseite) und `spiel.html` (Clicker), dazu CSS/JS in `assets/`. Einfach öffnen oder auf GitHub Pages hosten:

1. Repo auf GitHub pushen
2. **Settings → Pages → Source: `main` / root**
3. URL im Twitch-Chat-Befehl eintragen

## 🤖 Chat-Befehl einrichten

Im Twitch-Chat tippt der Zuschauer:

```
!onlyfish
```

Der Bot antwortet mit dem Link zu dieser Seite.

**Nightbot:** `!commands add onlyfish <deine-link-url>`

**StreamElements:** `!commands add -cd=5 onlyfish <deine-link-url>`

**Tipp:** Auch als Channel-Point-Reward („OnlyFish öffnen") oder als wiederkehrender Command im Panel verlinken.

## ✨ Features

- OnlyFans-Style Profil mit Magikarp Mike (@dombledore1337)
- FSK-18-Kiemen Age-Gate (Gag)
- Abo-Tiers (Splasher / Kiemen-Fan / Gyarados VIP) – alle führen zurück zu Twitch
- Gesperrte Beiträge, Likes, Teilen, Gratis-Geschenk
- 💬 Fake-DM mit Auto-Antworten („Blub.")
- 📋 `!onlyfish` kopieren, Countdown zum nächsten Stream (22:30 Uhr)
- 🔴 **Echter Live-Status** über decapi.me (live/offline, Spiel, Titel, Uptime) + optionaler Stream-Embed
- 🐟 **Karpfen-Sammlung:** 104 Magikarp-Sprites in der Sidebar, filterbar und seitenweise, alle 104 freischaltbar – per Klick auf ein Video vom Kanal
- 🌙 **Dark Mode:** Umschalter in der Kopfzeile beider Seiten, merkt sich die Wahl und folgt sonst der Systemeinstellung
- ▶️ **YouTube-Kanal:** in Navigation, Hero, Profil, Footer und Modals verlinkt
- 🎮 **Magikarp Tycoon:** vollwertiger Cookie-Clicker-Klon mit 12 Gebäuden, 67 Upgrades, 36 Erfolgen, Synergien, Jahreszeiten, Blubber-Bällen, wählbaren Karpfen-Sprites und 14 Relikten, die in **Mega Gyarados** gipfeln
- 🏆 **Blubber-Leaderboard:** Name eintragen (max. 15 Zeichen, gefiltert), Speicherung lokal im Browser
- Blasen-Animation, Splash-Effekte, Konfetti

## 🔴 Live-Status (decapi.me)

Sidebar und Hero zeigen an, ob dombledore1337 gerade live ist – mit Spiel, Stream-Titel und Uptime. Alle 60 Sekunden wird neu geladen, dazu gibt es einen manuellen Refresh-Button.

Die Seite fragt dafür **[decapi.me](https://decapi.me/twitch/) ab**, und zwar drei Endpunkte:

```
https://decapi.me/twitch/uptime/dombledore1337
https://decapi.me/twitch/game/dombledore1337
https://decapi.me/twitch/title/dombledore1337
```

Kein API-Key, kein Secret, CORS-freundlich – läuft direkt auf GitHub Pages. Ist der Dienst gerade nicht erreichbar, zeigt die Seite ehrlich „Status unbekannt" statt fälschlich „Offline".

**Hinweis:** decapi liefert keine Zuschauerzahl. Deshalb zeigt die Karte nur Spiel, Titel und Uptime.

**Stream einbetten:** Wenn er live ist, erscheint im Live-Status ein Button „▶️ Einbetten". Der Player lädt erst auf Klick und nutzt automatisch deinen Hostnamen als Twitch-`parent`.

## 🎮 Magikarp Tycoon

Ein Cookie-Clicker-Klon im Magikarp-Gewand.

**Das Spiel hat eine eigene Seite: [`spiel.html`](spiel.html)** – bewusst getrennt, damit das UI nicht in der Sidebar gequetscht wird und auf dem Handy spielbar bleibt.

| Datei | Inhalt |
|---|---|
| `spiel.html` | Die Spielseite (Layout, Shop, Leaderboard) |
| `assets/tycoon.js` | Komplette Spiellogik, keine Abhängigkeiten |
| `assets/spiel.js` | Nur Seiten-Glue: Toast, Modal, Hilfe-Text, Leaderboard |
| `assets/spiel.css` | Layout + Mobile-Regeln der Spielseite |
| `assets/style.css` | Gemeinsames Design beider Seiten |

Auf der Startseite bleibt eine **Teaser-Karte** mit den live gelesenen Zahlen (Blubber, CPS, Erfolge). Sie rechnet die Werte aus dem `localStorage` nach – inklusive Meilensteinen, Upgrades, Erfolgen, Prestige und Evolution –, ohne das ganze Spiel zu laden.

### Mobile

Die Spielseite ist auf Touch ausgelegt:

- Ab 820 px wird aus dem 2-Spalten-Layout eine Spalte. Der **Klickbereich klebt oben** (`position: sticky`), damit man beim Einkaufen weiterklicken kann.
- Der Fisch bleibt mit **96 px** (84 px unter 400 px Breite) groß genug als Trefferfläche.
- Der 💰-Verkaufen-Knopf ist auf Touch **immer sichtbar** (kein Hover nötig) und misst 34 px.
- `env(safe-area-inset-bottom)` hält Inhalte über der iOS-Leiste frei; Toasts sitzen ebenfalls darüber.
- Querformat bekommt ein eigenes Layout (Fisch links, Shop rechts).
- `touch-action: manipulation` verhindert Doppeltipp-Zoom, `-webkit-tap-highlight-color` das blaue Aufblitzen.
- `prefers-reduced-motion` schaltet die Ball-Animation ab.

**Spielschleife:** klicken → Gebäude kaufen → Upgrades freischalten → Erfolge einsammeln → aufsteigen (Prestige).

### Gebäude

Kosten steigen pro Stück um **15 %** – die Cookie-Clicker-Formel `Preis = Basis × 1,15^Stück`.

| Gebäude | Sprite | Produktion | Startpreis |
|---|---|---|---|
| Laich-Grube | `mini-rot` | +0,1/s und +0,5 Klickwert | 15 |
| Algen-Farm | `mini-glubsch` | +1/s und +1 Klickwert | 120 |
| Schaum-Teich | `mini-gelb` | +8/s | 1.300 |
| Fisch-Rudel | `pixel-gelb` | +47/s | 14.000 |
| Glas-Aquarium | `pixel-grau` | +260/s | 150.000 |
| Korallen-Riff | `pixel-schimmer` | +1,4K/s | 1,6 Mio. |
| Tiefsee-Anlage | `pixel-rot-3` | +7,8K/s | 16 Mio. |
| Gyarados-Legende | `sitz-gross` | +44K/s | 160 Mio. |
| Welt-Ozean | `pixel-gold-2` | +260K/s | 1,6 Mrd. |
| Kosmos-Teich | `pixel-gold` | +1,6Mio/s | 16 Mrd. |
| Zeit-Schleife | `pixel-gold-3` | +10Mio/s | 160 Mrd. |
| Götter-Teich | `sitz-gold` | +65Mio/s | 1,6 Bio. |

Jedes Gebäude hat einen **eigenen Karpfen-Sprite** aus der Sammlung statt nur ein Emoji.

**Kaufmenge:** 1 → 10 → 100 → MAX. Der MAX-Kauf rechnet die geometrische Reihe aus, man zahlt also nie zu viel. **Doppelklick** auf eine Zeile kauft sofort MAX.

**Verkaufen:** Der `−`-Knopf verkauft 1 Stück für **50 %** des gezahlten Preises (mit Relikt 100 %). Kaufen und Verkaufen ist dadurch nie ein Gewinn.

### Meilensteine & Synergien

Ab **10, 25, 50, 100, 150, 200 und 300** Stück bekommt ein Gebäude dauerhaft **+1 %** auf seine eigene Produktion – insgesamt 84 Meilensteine (12 Gebäude × 7 Stufen).

**Synergien:** Ab **25 Stück** eines Gebäudes wird das *nächste* in der Kette **×1,5** stärker. Laich-Grube → Algen-Farm → … → Götter-Teich. Das Relikt *Schwarm-Instinkt* senkt die Schwelle auf 15.

### Weitere Systeme

- **Erfolge:** 36 Stück, jeder gibt dauerhaft **+1 bis +10 %** Produktion. Jeder zeigt seinen Fortschritt als Balken.
- **Blubber-Ball:** schwebt alle 100–180 s vorbei (mit Glücks-Relikt doppelt so oft). Beim Klick: Sofort-Blubber, *Klick-Frenzy* (15 s ×77), *Drachenrausch* (30 s ×7) oder nichts.
- **Jahreszeiten:** 2 Minuten aktiv, 4 Minuten Ruhe. Sommer **+25 % CPS / −10 % Klick**, Herbst **−15 % CPS / +15 % Klick** und mehr Bälle, Winter stärkere Ball-Belohnungen.
- **Evolution:** ab **4 Mio.** gesammelten Blubber wird Magikarp zu Gyarados (**+25 %**). Ab 1 Mio. mit dem Relikt *Schnelle Evolution*.
- **Aufstieg (Prestige):** ab **10 Mio.** in einer Runde. Level wachsen mit `(Runde/10 Mio)^0,6`.
- **Offline-Produktion:** bis zu 3 Stunden bei 50 % (100 % mit *Mondlicht*).

### Klick-Fisch und Sprite-Auswahl

Der Klick-Fisch ist ein echter Sprite aus `assets/karpfen/`. Unter dem Fisch sitzt eine Auswahl mit **11 Sprites** (Mini, Glubsch, Standard, Shiny, Zappel, Wackel, Springer, Glück, Pixel Shiny, 3D) plus **Automatik**.

Die Automatik wechselt mit dem Fortschritt:

| Gesammelt | Sprite |
|---|---|
| unter 1.000 | `mini-rot` (Baby) |
| ab 1.000 | `quick-rot` (Zappel) |
| ab 100.000 | `standard-rot` |
| ab 10 Mio. | `standard-gold` (Shiny) |
| ab 1 Mrd. | `render-3d-rot` |
| Evolution | Gyarados-Foto |
| Mega-Relikt | Mega-Gyarados-Foto |

Die Wahl liegt im Spielstand (`skin`) und überlebt jeden Aufstieg.

### Relikte und Mega Gyarados

Ein Aufstieg gibt **zwei getrennte Dinge** – wie Cookie Clickers Heavenly Chips:

| | Was | Wirkung |
|---|---|---|
| 🌀 **Prestige-Level** | dauerhaft, wird **nie** ausgegeben | je **+1 %** Produktion |
| 💠 **Mega-Kerne** | ausgabbare Währung | bezahlt die Relikte |

Ein Aufstieg gibt `2 + Level^1,15` Kerne. **Ausgeben senkt den Level-Bonus nicht.**

**Die Relikte (18 Knoten in 7 Stufen, 112.070 Kerne für alles):**

Die Leiter ist bewusst so gebaut, dass nach jedem Aufstieg ein sinnvolles
nächstes Ziel sichtbar ist – von 2 Kernen am Anfang bis 60.000 ganz oben.
Im Prestige-Tab zeigt eine Fortschrittsleiste, wie viele Relikte schon
freigeschaltet sind und was als Nächstes fehlt.

| Stufe | Relikt | Kerne | Wirkung |
|---|---|---|---|
| 1 | 🌱 Samenkorn | 2 | +25 % Produktion |
| 1 | 🖐 Günstige Flossen | 3 | +50 % Blubber pro Klick |
| 2 | 🟡 Goldene Schuppen | 8 | +30 % Produktion |
| 2 | 🐉 Schnelle Evolution | 12 | Gyarados schon bei 1 Mio. |
| 3 | 🏷 Mengenrabatt | 30 | Gebäude kosten +12 % statt +15 % |
| 3 | 💸 Treuer Händler | 45 | Verkauf bringt 100 % |
| 4 | ⚡ Blitz-Flossen | 120 | doppelte Krit-Chance |
| 4 | 🌙 Mondlicht | 180 | offline 100 % |
| 5 | ⭐ Meilenstein-Prämie | 420 | Meilensteine doppelt |
| 5 | 🔗 Schwarm-Instinkt | 600 | Synergien ab 15 statt 25 |
| 5 | 🛒 Großhandel | 850 | Gebäude kosten +10 % statt +12 % |
| 6 | 🐉 Gyarados-Erbe | 1.400 | +60 % Produktion |
| 6 | 🌟 Goldrausch-Ader | 2.200 | Bälle doppelt so oft |
| 6 | 🤖 Auto-Klicker | 3.200 | 3 Klicks/s gratis |
| 7 | 👑 **MEGA GYARADOS** | 6.000 | **×3 auf alles** + Mega-Fisch |
| 7 | 🔮 Orb des Aufstiegs | 12.000 | +150 % Produktion |
| 7 | 💎 Zeitkristall | 25.000 | **×5 auf alles** |
| 7 | ♾ Ewiger Teich | 60.000 | **×10 auf alles** |

Alle drei Multiplikatoren zusammen ergeben **×150**. Die vier Prozent-Relikte
addieren sich zu **+265 %** (×3,65), zusammen also **×547,5** gegenüber dem
Stand ohne Relikte.

#### Erreichbarkeit der hohen Stufen

Kerne pro Aufstieg sind `2 + Level^1,15`, der Level ist
`(Blubber / 10 Mio.)^0,6`. Daraus folgt:

| Blubber in einer Runde | Level | Kerne |
|---|---|---|
| 1 Mio. | 1 | 3 |
| 1 Mrd. | 15 | 24 |
| 10 Mrd. | 63 | 119 |
| 100 Mrd. | 251 | 576 |
| 1 Bio. | 999 | 2.817 |
| 10 Bio. | 3.981 | 13.805 |
| 100 Bio. | 15.848 | 67.605 |

Die komplette Leiter (112.070 Kerne) entspricht damit ungefähr **208 Bio.
Blubber** in einer Runde – erreichbar, aber ein echtes Fernziel. Die
Teilstufen liegen so, dass jede Stufe mit vertretbarem Aufwand fällt:
Stufe 7 beginnt bei 6.000 Kernen, also etwa 3 Bio. Blubber pro Runde.

### Prüfen

`node scripts/pruefe.js` – läuft ohne Zusatzpakete und prüft, dass Spiel und
Startseite dieselben Zahlen zeigen: Zahlenformat, Erfolgs-Boni, Einheiten,
Relikt-Leiter, IDs und Syntax. Der Aufruf braucht nur Node.

Hintergrund: Startseite und Spiel rechnen die Blubber-pro-Sekunde getrennt aus.
Liefen sie auseinander, zeigte der Teaser einen anderen Wert als das Spiel –
das ist schon passiert (ein Erfolg fehlte, 3 % Abweichung).

### Balance

Gemessen mit 5 Klicks/s und „immer das billigste bezahlbare Gebäude kaufen":

| Zeit | Gebäude | CPS |
|---|---|---|
| 1 Minute | 47 | 29/s |
| 5 Minuten | 100 | 300/s |
| 10 Minuten | 124 | 715/s |

Der Start ist damit deutlich zügiger als vorher: Nach einer Minute steht schon ein kleiner Betrieb, nach zehn Minuten läuft es von selbst. Ab da übernehmen Upgrades, Meilensteine und Synergien das Tempo.

### Speicherung

`localStorage` unter `onlyfish.tycoon.v4` (**Save-Version 5**). Ältere Stände werden automatisch übernommen:

- `onlyfish.tycoon.v3` (v4) → Relikte werden von `p_*` auf `r_*` umgeschrieben, Gebäude und Kerne übernommen
- `onlyfish.save.v2` → Level werden in Gebäude umgerechnet

Alle geladenen Werte werden auf endliche, nicht-negative Zahlen geprüft; unbekannte IDs aus fremden Ständen werden verworfen. Ein manipuliertes Save kann das Spiel nicht kaputt machen.

### Karpfen-Sammlung

In der Sidebar sitzt eine Galerie mit **104 Unikaten** aus 291 eingereichten Dateien, umschaltbar über Filter-Tabs:

| Filter | Anzahl | Inhalt |
|---|---|---|
| 🎬 Animiert | 34 | echte GIF/WebP-Animationen, 2 bis 121 Frames |
| 🎨 Porträt | 8 | große Renderings |
| 👾 Pixel | 62 | kleine Sprites in verschiedenen Posen |

**Freischalten:** Ein Klick auf einen gesperrten Karpfen öffnet ein **zufälliges Video vom Kanal** in einem neuen Tab. Erst wenn das Fenster wirklich aufgeht, ist der Karpfen frei — der Klick selbst schaltet also nichts frei, der erfolgreiche `window.open` schon.

Blockiert der Popup-Blocker das Fenster, bleibt der Karpfen gesperrt und es erscheint ein Hinweis mit Direktlink zum Kanal. Das ist Absicht: sonst wäre die Sammlung mit einem Klick komplett, ohne dass je ein Video lief.

**Frei gewordene Karpfen** öffnen beim Klick ihre Großansicht und lassen sich als **Profilbild** setzen (`onlyfish.karpfen.avatar`). Die Freischaltungen liegen unter `onlyfish.karpfen` – **getrennt** vom Spielstand, damit sie Aufstieg und Reset überleben.

- **Seitenweise:** immer **20 Kacheln**, „Mehr anzeigen" holt die nächsten.
- **Lazy Loading:** Kacheln entstehen erst aus `assets/karpfen-galerie.json`, die Bilder tragen `data-src` und werden per `IntersectionObserver` geladen. Ohne die JSON zeigt die Galerie einen ehrlichen Hinweis statt einer kaputten Wand.
- **Sicherheit:** Dateinamen werden gegen `^[a-z0-9._-]+\.(gif|png|webp)$` geprüft, Namen laufen über `textContent` – nichts davon geht roh ins `innerHTML`.

**Wie aus 291 Dateien 104 wurden** (`scripts/build_karpfen.py`):

1. Jede Datei wurde auf 48×48 normalisiert (Transparenz auf Weiß) und paarweise verglichen – auch über alte und neue Dateinamen hinweg.
2. Alles unter einer mittleren Farbdifferenz von 6,0 landete in derselben Gruppe. Das ergab **104 Motive**; 0,0 heißt wirklich bitgleich.
3. Je Gruppe blieb ein Vertreter: Animation vor WebP vor GIF vor dem größten PNG. Reine Auflösungsvarianten fielen damit weg, andere Posen blieben.
4. Die 14 schwersten Animationen (bis 1,9 MB, 512 px) wurden auf **240 px** geschrumpft und als WebP gespeichert.

Ergebnis: **6,3 MB** statt 39 MB, ohne ein Motiv zu verlieren.

**Wichtig fürs Spiel:** `tycoon.js` benutzte 19 feste Sprite-Dateinamen. Das Build-Skript findet für jeden davon die bildgleiche neue Datei und schreibt sie ein — 19 von 19 exakt zugeordnet. Ohne diesen Schritt hätte das Spiel nach dem Aufräumen keine Bilder mehr gehabt.

### Dark Mode
### Dark Mode

Beide Seiten haben oben rechts in der Kopfzeile einen **🌙-Umschalter**. Die Wahl liegt in `localStorage` unter `onlyfish.theme`.

- **Ohne eigene Wahl** folgt die Seite der Systemeinstellung (`prefers-color-scheme`) und reagiert auch live darauf.
- **Mit eigener Wahl** gewinnt diese – auch gegen einen Systemwechsel.
- Der Umschalter steht **mobil als Icon** neben dem YouTube-Link; unter 420 px verschwindet dafür das FSK-Abzeichen, damit die Kopfzeile nicht umbricht.
- Die Browser-Leiste färbt sich über `theme-color` mit.

Technisch werden nur CSS-Variablen überschrieben (`<html data-theme="dark">`), das Layout bleibt in beiden Modi identisch. Alle Flächen hängen an Variablen wie `--surface`, `--card`, `--panel` oder `--gold-text` – es gibt **keine hart kodierten weißen Flächen** mehr, die im Dunkeln stehen bleiben könnten.

Ein winziges Inline-Skript im `<head>` setzt das Theme **vor dem ersten Render**. Ohne das blitzt die Seite beim Laden kurz weiß auf.

**Kontrast (gemessen):** Text auf Hintergrund 16,0:1 · gedämpfter Text 7,3:1 · Gold-Preise 11,2:1 – alles über WCAG AA (4,5:1).

### YouTube

Der Kanal **[Dombledore1337](https://www.youtube.com/@Alfonsomalmonso)** ist überall dort verlinkt, wo es Sinn ergibt: Navigation, Hero-Buttons, Profil-Aktionen, „Erwischt"-Modal, Spielseiten-Footer und als Social-Reihe im Footer – insgesamt acht Stellen auf beiden Seiten.

### Speicherung

`localStorage` unter `onlyfish.tycoon.v3` (Save-Version 4). Ein vorhandenes Save aus der alten Version (`onlyfish.save.v2`) wird beim ersten Start automatisch übernommen. Ältere Spielstände ohne Kerne laufen unverändert weiter – Level und Erfolge bleiben, es kommen nur Kerne und Baum dazu. Alle geladenen Werte werden auf endliche, nicht-negative Zahlen geprüft – ein manipuliertes Save kann das Spiel nicht kaputt machen.

### Balance (gemessen, nicht geschätzt)

| Meilenstein | Gelegenheitsspieler (2 Klick/s) | Normalspieler (5 Klick/s) |
|---|---|---|
| 1 Mio. Blubber | ~11 min | ~6 min |
| 10 Mio. | ~31 min | ~21 min |
| 100 Mio. | ~78 min | ~61 min |
| 1 Mrd. | ~3,2 h | ~2,8 h |
| 10 Mrd. | ~7,4 h | ~6,9 h |
| Welt-Ozean (1,4 Mrd.) | ~24 h | ~24 h |

Das ist bewusst deutlich härter als vorher (Evolution lag bei 50 Blubber) und orientiert sich am Original.

## 🏆 Leaderboard

Name eintragen, fertig. Gespeichert wird **lokal in deinem Browser** (`localStorage`), nicht auf einem Server.

**Validierung des Namens:**
- maximal **15 Zeichen**
- nur Buchstaben (inkl. Umlaute), Zahlen, `_` und `-`
- keine Schimpfwörter – geprüft gegen eine Liste inkl. Leetspeak-Varianten (`4rsch`, `f1ck` …) und Wortgrenzen, damit Namen wie „Scunthorpe" nicht fälschlich blockiert werden
- Ausgabe ausschließlich über `textContent`, also kein HTML/JS-Injection möglich
- Einträge aus dem Speicher werden beim Laden erneut geprüft; manipulierte Daten werden verworfen, Punktzahlen auf sinnvolle Werte geklemmt

Gleicher Name = nur der höhere Score zählt. Über „Liste löschen" kann man die lokale Liste zurücksetzen.

## ⚠️ Hinweis

Parodie-Seite, keine Verbindung zu OnlyFans. Alle Preise fiktiv. Magikarp als Fan-Gag.
