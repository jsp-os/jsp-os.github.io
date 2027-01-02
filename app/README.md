# LIFESPAN OS Mobil (Handy-App, PWA)

Training im Studio erfassen – auf iPhone und Android, offline, ohne Konto. Persönliche Daten
bleiben auf dem Gerät (IndexedDB). Veröffentlicht unter **https://lifespan-os.github.io/app/**
(Repository `lifespan-os/lifespan-os.github.io`, Ordner `app/`).

Bewusst **ohne Build-Schritt und ohne Abhängigkeiten**: reines HTML/CSS/JavaScript (ES-Module),
damit die Dateien direkt auf GitHub Pages laufen.

| Datei                                                                | Inhalt                                                                                                                                                                                            |
| -------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `core.js`                                                            | Reine Logik: Export einlesen, Übung zu Maschine, Suche, Training, Rückgabedatei (mit Tests)                                                                                                       |
| `app.js`                                                             | Einstieg: Tabelle der Ansichten, Eingaben (Klick, Eingabe, Änderung), Start (seit 1.74.0 nur noch ~19 KB)                                                                                         |
| `appbase.js`                                                         | Zustand `S`, Formatierung, Meldungen, Speichern, Seitenwechsel `go`, Kopfzeilen, `render` (Hook von app.js)                                                                                       |
| `appactions.js`                                                      | Aktionen der Knöpfe (`data-act`), sammelt die Aktionen der Bereichs-Module                                                                                                                        |
| `workoutview.js`                                                     | Laufendes Training, Übungsauswahl, Maschine, Abschluss, Detail einer Einheit                                                                                                                      |
| `transferview.js`                                                    | Import/Export, Senden an den PC, offene Einträge, Dateien bauen                                                                                                                                   |
| `homeview.js` / `sheets.js` / `navshell.js`                          | Start und Hilfe / Fächer von unten / Menü, untere Leiste, Tastatur                                                                                                                                |
| `resttimer.js` / `accounts.js` / `devsettings.js` / `catalogload.js` | Pausentimer und Bildschirm anlassen / Konten / Einstellungen je Gerät und Erinnerungen / Exportdatei laden                                                                                        |
| `protocolsview.js`                                                   | Body & Longevity → Protocols: Longevity-Protokolle, 7-Wochen-Start, Tägliches Dutzend (1.79.0)                                                                                                    |
| `cardiomap.js`                                                       | Cardio in der Muskel-Körperkarte: Satz-Äquivalente, Schalter „Kraft + Cardio“, Schraffur, Kennzahlen (1.85.0)                                                                                     |
| `longevityview.js`                                                   | Body & Longevity → Überblick: Leitwerte gegen Altersnormen, Laborwerte (1.77.0)                                                                                                                   |
| `spiroview.js`                                                       | Body & Longevity → Überblick: Spiroergometrie eintragen, einlesen, auswerten, Zonen übernehmen (1.262.0)                                                                                          |
| `functionguide.js`                                                   | Erklärgrafiken der Funktionstests (Kachel „So wird getestet“, Verlauf der Messgröße, Zoom) (1.263.0)                                                                                              |
| `primemode.js`                                                       | Prime \| Charged (1.219.0): Ansicht dieses Handys, Filter für Reiter und Karten, Schalter                                                                                                         |
| `store.js`                                                           | Speicher auf dem Gerät (IndexedDB)                                                                                                                                                                |
| `sw.js`                                                              | Service Worker: App offline verfügbar (nur App-Dateien, nie Nutzerdaten); seit 1.158.0 Start aus dem Speicher (cache first)                                                                       |
| `app.bundle.js`                                                      | Alle Module in einer Datei (1.158.0) – **erzeugt**, nicht von Hand ändern: `scripts/tools/handy/handy-buendeln.cmd` (auch am Ende von `pcdomain-erzeugen.cmd`); `index.html` lädt nur diese Datei |
| `core.test.mjs`                                                      | Tests: `node --test core.test.mjs nutrition.test.mjs body.test.mjs focus.test.mjs pcdb.test.mjs`                                                                                                  |
| `label.js`                                                           | Etikett-Scanner: Nährwerte aus Text lesen (Regeln wie `src/domain/labelScan.ts`, plus spaltenweise gelesener Text)                                                                                |
| `nutrition.js`                                                       | Ernährung: Lebensmittel aus dem Export, speichern, tracken, Gerichte, Tabellen für die Rückgabedatei (mit Tests)                                                                                  |
| `quickmeal.js`                                                       | Mahlzeiten schneller eintragen: Verlauf für Vorschläge/Favoriten, Eintragen mit „Rückgängig“ (1.55.0)                                                                                             |
| `fastdata.js`                                                        | Fasttracking am Handy: Tages- und Mahlzeitwerte, Tabellen für die Rückgabedatei (mit Tests, 1.55.0)                                                                                               |
| `food.js`                                                            | Oberfläche „Ernährung“ und „Gericht“                                                                                                                                                              |
| `mealplate.js`                                                       | „Mahlzeit erfassen“ wie am PC: Wie immer?, Suche über alle Datenbanken, Schnelleintrag, „Wird eingetragen“ (1.125.0)                                                                              |
| `ocr.js`                                                             | Texterkennung auf dem Handy (Tesseract.js aus `vendor/ocr/`, erst beim ersten Scan geladen)                                                                                                       |
| `vendor/ocr/`                                                        | Tesseract.js 5 + deutsche Sprachdaten; nicht im Git, holen mit `scripts/48-handy-texterkennung-laden.cmd`                                                                                         |

## Version 1.2.0 (12.11.2026): Etikett-Scanner und Ernährung – siehe Ende der Datei

## Version 1.1.2 (12.11.2026)

- Widerstandsprofil wie in der Desktop-App (`src/domain/resistance.ts`): neun Profile, Standardprofile
  der Übung (`exercise.resistance_profiles`), Vorbelegung aus Plan und letzter Einheit. Sobald
  Profilgewichte eingetragen sind, ist das Gewicht ihre Summe (Konzentrisch + Exzentrisch: nur
  Konzentrisch zählt); die Rückgabedatei schreibt `rp_*_kg` und `weight_kg` = Summe.
- Mehr Abstand nach oben (Notch): Statusleiste auf „black“, Kopfzeile mit Safe-Area plus 14 px.
- Service Worker „online zuerst“ (3 s Zeitlimit, sonst Speicher): Updates kommen beim nächsten Öffnen an.
- Kopfzeile undurchsichtig, Abstand `--safe-top` + 18 px; meldet iOS als Home-Bildschirm-App 0 px, obwohl der Inhalt unter der Statusleiste liegt, setzt `app.js` 54 px (`fixSafeTop`).

## Datenaustausch

- **PC → Handy:** normaler Export der Desktop-App (`performance-os-export.json`, Format siehe
  `docs/EXPORTFORMAT.md`). Die Handy-App übernimmt Maschinen, Übungen, Sportarten, nicht
  archivierte Trainingspläne (Tage, Übungen, Sätze) und je Übung die letzte abgeschlossene Einheit.
  Ab Schema 38.
- **Handy → PC:** Teil-Exportdatei im selben Format (`LIFESPAN Smartphone-Training <Datum>.json` bzw. ab 1.2.4 für Ernährung `LIFESPAN Lebensmittel <Datum>.json`) mit
  `workout`, `workout_exercise`, `workout_set` (Status `done`) und allen Einträgen, auf die sie
  verweisen (`exercise`, `machine`, `sport`, `training_plan`, `training_plan_day` – unverändert aus
  dem Export), damit die Zwischendatenbank keine fehlenden Verweise meldet. `schemaVersion` = die
  des geladenen Exports; es werden nur Spalten geschrieben, die dieser Export kannte.
- Import am PC **nur mit „Abgleichen (zweites Gerät)“**: neuerer `updated_at` gewinnt, die
  mitgeschickten Stammdaten (gleicher Zeitstempel) ändern am PC nichts. Mehrfaches Senden
  erzeugt keine Doppelten (gleiche IDs).
- Neue Übung an einer Maschine: wie `repo/machine_merge.rs::exercise_for_machine` (vorhandene
  nicht archivierte Übung der Maschine, sonst freier Name: Anzeigename → Hersteller + Name →
  „Name (2)“ …). Gleicher Name am PC → `remap_natural_keys` führt zusammen.
- Mehrere Übungen an einer Maschine (1.1.3, z. B. „Butterfly“ und „Rear Delt“ an derselben
  Nummer): Hat die Maschine Übungen, öffnet ein Tipp die Ansicht `machine` mit allen nicht
  archivierten Übungen (`machineExercises`) und „Weitere Übung an dieser Maschine“
  (`newMachineExercise`: eigener Name, eindeutig wie am PC). Die Suche findet Maschinen auch über
  die Namen ihrer Übungen. Neue Übungen kommen mit der Rückgabedatei an den PC.
- Abschließen: nicht abgehakte Sätze werden verworfen (Schalter „trotzdem speichern“), leere
  Sätze und Übungen ohne Sätze entfallen. Grenzen wie die `CHECK`-Regeln der Datenbank.

## Prüfung (12.11.2026)

- `node --test core.test.mjs`: 16 Tests bestanden (seit 1.1.0 inkl. Widerstandsprofil).
- Durchgespielt im iPhone-13-Format (Playwright): Export laden, Plan starten, Sätze abhaken,
  Maschine per Nummer hinzufügen, Neuladen mitten im Training, abschließen, Datei erstellen.
- Rückgabedatei gegen ein aus allen Migrationen (0001–0054) gebautes Schema geprüft:
  Zwischendatenbank wie `import.rs` (Spalten, `CHECK`-Regeln, `foreign_key_check`), danach
  Abgleich – Trainings, Sätze und neue Maschinenübung korrekt, zweiter Import ohne Doppelte.
- 12.11.2026: Echter Durchlauf vom Nutzer bestätigt (Export laden, Training am iPhone,
  Import am PC mit „Abgleichen (zweites Gerät)“).

## Veröffentlichen

Dateien in das Repository `lifespan-os.github.io` in den Ordner `app/` (Symbole nach
`app/icons/`) hochladen. Bei Änderungen `VERSION` in `sw.js` erhöhen, damit Handys die neue
Fassung laden.
Seit 1.158.0: Nach jeder Änderung an `mobile/*.js` zuerst `scripts/tools/handy/handy-buendeln.cmd`
ausführen und **`app.bundle.js` immer mit hochladen** (die einzelnen Module dürfen mit, das Handy lädt sie
nicht mehr). Der Test `src/lib/mobileBundle.test.ts` (in 21/20) meldet ein veraltetes Bündel. Neue Module
müssen nicht mehr in `sw.js` FILES stehen – das Bündel enthält alles, was `app.js` (auch dynamisch) lädt.

- Heller Modus (1.1.4): Farben wie Desktop-App und Website (`app.css`, Variablen in `:root`),
  Orange als Schrift über `--orange-text` (Kontrast auf Weiß). Statusleiste `default`
  (`index.html`), `theme_color`/`background_color` hell (`manifest.webmanifest`). Auf dem iPhone
  übernimmt eine schon zum Home-Bildschirm hinzugefügte App die neue Statusleiste erst nach
  erneutem Hinzufügen.
- Trainings bearbeiten (1.1.5): In der Detailansicht „Training bearbeiten“ (`startEdit`: Kopie als laufendes
  Training mit `editOf`), Speichern über `saveEdit`: Sätze wie beim Abschließen gefiltert, `updatedAt` neu (gewinnt
  beim Abgleich am PC), Dauer änderbar, Training wieder „offen“. Entfernte Übungen und Sätze werden als
  Löschvermerk gemerkt (`workout.tombstones`) und als Tabelle `deleted_record` mitgeschickt; der Abgleich am PC
  löscht sie, solange sie dort seitdem nicht geändert wurden (`import.rs`, Schema 47).
- Kopfzeile kompakter (1.1.5): `.top` mit `--safe-top + 4px`, Höhe 52 px; `.search` und `.toast` entsprechend.
- Abstand oben fest (1.1.8): am iPhone des Nutzers abgestimmt – `--safe-top` = iOS-Sicherheitsabstand minus 58 px
  (mindestens 0); Ersatzwert im Vollbild 0. Die Einstellung aus 1.1.7 (Hilfe → „Abstand oben“) ist wieder entfernt.

- Ernährung / Etikett-Scanner (1.2.0): Startseite → „Etikett scannen & tracken“. Foto mit der Kamera
  (`<input capture="environment">`) oder aus der Mediathek → `ocr.js` (Graustufen, Kontrast, ≤ 2000 px, Tesseract
  PSM 6, offline aus `vendor/ocr/`, vom Service Worker gespeichert) → `label.js`. Alternativ iPhone „Text scannen“
  (Live Text) ins Textfeld, ohne Zusatzdateien. Formular wie am PC (Grenzen = CHECK-Regeln von `food`),
  „Als Lebensmittel speichern“ (gleicher Name + Marke = vorhandenes Lebensmittel aktualisieren, keine Doppelten am PC),
  Strichcode als `settings` `strichcode.<EAN>` = Lebensmittel-ID (wie Desktop 1.0.120). Tracken in g/ml oder
  Portionen in eine Mahlzeit von heute; eine Mahlzeit desselben Platzes aus dem Export (letzte 3 Tage) wird
  weiterverwendet (Zeile unverändert, Einträge mit `position` ≥ 1000), sonst neu. „Gericht“: Zutaten suchen/scannen,
  als Vorlage/Rezept speichern (freier Name wie am PC: „Name (2)“) und/oder Portionen anteilig eintragen.
  Export vom PC liefert `nutrition` (nicht archivierte Lebensmittel, Strichcodes, Mahlzeiten der letzten 3 Tage,
  Rezeptnamen). Rückgabedatei enthält zusätzlich `food`, `settings`, `meal`, `meal_item`, `recipe`, `recipe_item`
  (nur Neues, „Alles erneut senden“ = alles); am PC wie gewohnt „Abgleichen (zweites Gerät)“. Gespeichert unter
  IndexedDB-Schlüssel `nutrition`; nach neuem Export räumt `pruneLocal` Übertragenes auf.
- Prüfung 1.2.0: `node --test core.test.mjs nutrition.test.mjs` (27 Tests); Durchlauf im iPhone-13-Format
  (Playwright): Export laden, Text auswerten (spaltenweise), speichern, tracken, Gericht mit Rezept und Eintrag,
  Rückgabedatei mit allen sechs Tabellen. Tesseract selbst nur am Handy prüfbar.

## Version 1.2.1 (12.11.2026): genauere Etikett-Erkennung

- Foto → **Ausschnitt wählen** (Rahmen um die Nährwerttabelle ziehen, Drehen in 90°-Schritten); erkannt wird nur
  der Ausschnitt.
- Bildvorbereitung (`ocr.js`): Ausschnitt auf ca. 2200 px längste Seite vergrößert (kleine Schrift), Helligkeit
  gestreckt bzw. Schwarz-Weiß mit örtlicher Schwelle (Bradley) gegen Schatten und Spiegelungen.
- Bis zu drei Durchgänge (Graustufen/Block, Schwarz-Weiß/Block, Graustufen/spaltenweise); gewählt wird der Text mit
  der besten Bewertung (`scanScore`: erkannte Werte, Plausibilität, Strichcode, Bezug), Abbruch, sobald gut genug.
- `label.js`: Lesefehler in Zahlen (`fixDigits`: O→0, l/I/|→1, S→5, B→8, „q“/„9“ statt g, „12,59“ → 12,5 g,
  „649g“ → 64 g), unscharfe Bezeichnungen (Levenshtein, `ruleFor`), `repairScan` (Werte über 100 g, kcal aus kJ,
  wenn das zu den Hauptnährstoffen passt) und `checkValues` (gelbe Hinweise je Feld: gesättigte ≤ Fett,
  Zucker ≤ Kohlenhydrate, Summe ≤ 100 g, kcal ≈ 9 F + 4 KH + 4 E + 2 Ballaststoffe, kcal ↔ kJ).
- Auf dem iPhone steht „Text scannen“ als genauester Weg oben (aufgeklappt), das Foto darunter.
- Tests: `node --test core.test.mjs nutrition.test.mjs` (32 bestanden).

## Version 1.2.2 (12.11.2026): Ernährungseinträge vor dem Senden prüfen

- Ansicht `food-review` („Vor dem Senden prüfen“, erreichbar über Start, „An den PC senden“ und Ernährung):
  alle noch nicht gesendeten Einträge nach Tag und Mahlzeit; Menge, Mahlzeit und Tag änderbar (`updateItem`:
  gleiche ID, wandert bei anderem Tag/Platz in die passende Mahlzeit, leere Mahlzeit entfällt), Löschen.
- Neue/geänderte Lebensmittel bearbeiten oder verwerfen (`discardFood`, nur wenn nicht verwendet), neue Rezepte
  und Strichcodes verwerfen. Gesendete Einträge bleiben gesperrt (am PC bearbeiten).
- Tests: 34 bestanden.

- 1.2.3: In „Vor dem Senden prüfen“ steht der Strichcode eines neuen Lebensmittels bei diesem Lebensmittel (Verwerfen entfernt beides); einzeln nur Strichcodes für Lebensmittel vom PC.

- 1.2.4: Getrennte Rückgabedateien – Trainings „LIFESPAN Smartphone-Training <Datum Uhrzeit>.json“, Ernährung „LIFESPAN Lebensmittel <Datum Uhrzeit>.json“; eigene Knöpfe und eigenes „Als übertragen markieren“.

## Version 1.3.0 (13.11.2026): Body & Longevity

- Startseite → „Körperwerte“ (`body.js`, Logik `bodydata.js`): „… – letzte Werte“ wie am PC (Gewicht,
  Körperzusammensetzung mit Teilüberschriften, Umfänge, Vitalwerte, Fitness) mit Veränderung und Datum;
  Erklärungen (Mouseover/ⓘ) für Blutdruck systolisch/diastolisch und VO2max.
- Tippen auf eine Messgröße → Verlauf (Liniendiagramm der letzten 60 Werte, Veränderung, Min/Max) und alle Werte.
- Werte erfassen, ändern, löschen (nur ungesendete); Prüfung gegen min/max der Messgröße, Datum nicht in der
  Zukunft. Je Messgröße und Tag ein Wert (wie am PC, natürlicher Schlüssel metric_id + date).
- Senden als eigene Datei „LIFESPAN Körperwerte <Datum Uhrzeit>.json“ (Tabellen body_metric, body_measurement).
- Daten vom PC: body_metric und body_measurement aus der Exportdatei (`parseExport` → `catalog.body`); alte
  gespeicherte Daten ohne Körperwerte zeigen einen Hinweis, eine neue Exportdatei zu laden.
- Tests: `node --test core.test.mjs nutrition.test.mjs body.test.mjs` (37 bestanden).

- 1.3.1: „Werte erfassen“ als eigene Ansicht (`body-entry`, wie „Erfassen“ am PC): Tag mit ‹ › wählen, alle Messgrößen nach Bereichen mit Sprungleiste, je Bereich Messmethode und Uhrzeit, „zuletzt“-Wert je Feld, ein Knopf „Werte speichern“ (`saveDay`: erst alles prüfen, dann speichern; geleertes Feld entfernt ungesendeten Handy-Wert). Tests: 38 bestanden.

## Version 1.4.0 (13.11.2026): Menü wie am PC

- `nav.js`: gleiche Bereiche in gleicher Reihenfolge wie die linke Leiste am PC (Overview, Checklisten, Training, Nutrition, Sleep, Recovery, Body & Longevity, Health, Superhuman, Insights, iCoach.me, Settings) als Menü, das von links hereinkommt (☰ oben links in jeder Ansicht).
- Neue Bereichsseiten „Training“ (starten, laufendes Training, letzte 20 Trainings) und „Settings“ (Daten vom PC, An den PC senden, Hilfe); Bereiche ohne Handy-Funktion zeigen „nur am PC“ (`pc-only`).

## Version 1.4.1 (13.11.2026): Training

- Nur die aktuelle Übung ist aufgeklappt (Regeln wie am PC, `domain/workoutFocus.ts`); Kopf antippen klappt auf/zu, Fortschritt „2/4“.
- Notiz je Übung (`workout_exercise.notes`, max. 500 Zeichen).
- Nach dem Bestätigen eines Wertes zoomt iOS wieder auf die optimale Breite (`resetZoom`), alle Felder mindestens 16 px.
- Suche: je Maschine/Übung „12× benutzt · zuletzt …“ (`usageFromRows`, `usageOf`).
- Übungen an der Maschine: Info-Symbol mit Muskelverteilung (`focusinfo.js`, Daten `focusdata.js` aus gripFocus.ts/muscleMap.ts erzeugt; Muskelfokus aus `machine_muscle_focus`/`exercise_muscle_focus`).
- Tests: 40 bestanden (dazu `focus.test.mjs`).

## Version 1.5.0 (13.11.2026): Nutrition wie am PC, Wasserhaushalt bearbeiten

- Nutrition hat die Reiter **Tagebuch**, **Scanner & Tracken** (bisherige Ansicht `food`) und **Verlauf** (`food-history`).
- Tagebuch (`diary.js`) wie `DiaryTab.tsx`: Tag mit ‹ › wählen; Karten in der Anordnung vom PC (`ui.diary_layout`):
  Tagessumme gegen die Tagesziele (Energieleiste, Defizit/Überschuss, Tagesbedarf fest bzw. dynamisch mit
  Kalibrierung, Makroziele mit Mehrverbrauch, weitere Nährwerte), Wasserhaushalt, Mahlzeiten, Supplements,
  Fasttracking, Mikronährstoffe mit % DGE/EFSA. Verlauf wie `NutritionHistoryTab.tsx` (Energie je Tag, Tabelle).
- Rechnung wie am PC: `pcdb.js` ist die Umsetzung der Rust-Abfragen (goals, meal, fasttrack, supplement, water,
  neat, energy mit Training/Cardio/Kalibrierung) auf den Exporttabellen; `pcdomain.js` ist `src/domain` der
  Desktop-App (gebündelt mit esbuild), `nutrientcatalog.js` der Nährstoffkatalog aus `fasttrack.rs`. Beide werden
  mit `scripts/tools/handy/pcdomain-erzeugen.cmd` neu erzeugt (nach Änderungen an `src/domain` bzw. `fasttrack.rs`).
- Daten: `parseExport` hebt zusätzlich `catalog.pc` auf (Tabellen der Ansichten, Supplements nur soweit benutzt).
  Am Handy Erfasstes (Mahlzeiten, Lebensmittel, Wasser, Körperwerte, Trainings) ist eingerechnet (`makeDb`).
- Wasserhaushalt bearbeiten: Gläser antippen wie am PC (`setWaterCount` wie `water::set_count`), Glasgröße wählbar.
  Gespeichert unter IndexedDB-Schlüssel `water`; gesendet mit der Ernährung („LIFESPAN Lebensmittel …“):
  `water_intake`, `deleted_record` (herausgenommene Gläser vom PC) und `settings` `water_glass_ml`.
- „+ Lebensmittel eintragen“ im Tagebuch öffnet „Scanner & Tracken“ für diesen Tag und diese Mahlzeit.
- Tests: `node --test core.test.mjs nutrition.test.mjs body.test.mjs focus.test.mjs pcdb.test.mjs` (44 bestanden); Ansichten mit einem echten Export im iPhone-13-Format durchgespielt (Playwright).

## Version 1.5.1 (13.11.2026): Muskelverteilung der Maschine

- Maschinensuche (Info-Symbol je Maschine) und Maschinenansicht (oben „Muskelverteilung der Maschine“): wie am PC
  (Maschinendatenbank): eigener Fokus der Maschine, sonst die festgelegte Standardverteilung des Bewegungsmusters,
  sonst die Muskelgruppen (`machineFocusInfo` in `app.js`, Regeln in `focusinfo.js`).

## Version 1.5.2 (13.11.2026): mehr Maschinen mit Standardverteilung

- `focusdata.js` neu erzeugt (jetzt mit `scripts/tools/handy/focusdata.ts` über `pcdomain-erzeugen.cmd`):
  90 weitere Einzweckgeräte mit festem Bewegungsmuster, drei neue Kombigeräte-Gruppen („Klimmzug / Dips“,
  „Brustpresse / Schulterpresse“, „Beinpresse / Hack-Squat“), `machineStandard` für Maschinen mit eigener
  Griffbreite ohne Angabe (Technogym „Upper Back“: Rudern mit hohen Ellbogen).
- Für alle Maschinen mit Standardverteilung geprüft: gleiche Verteilung und Überschrift wie am PC.

## Version 1.5.3 (13.11.2026): sechs neue Bewegungsmuster

- `focusdata.js` neu erzeugt: Kreuzheben, Sissy Squat, Rotatorenmanschette (Außenrotation), Nacken, Step-up,
  aufrechtes Rudern (Werte vom Nutzer freigegeben) für 17 Maschinen, dazu Kombigeräte „Kreuzheben / Split Squat“
  und „Kreuzheben / Kniebeuge“. PC und Handy für alle 1.282 Maschinen mit Standardverteilung verglichen.

## Version 1.5.4 (13.11.2026): Muster über den Übungsnamen

- Wie am PC (`NAME_PATTERNS` in gripFocus.ts): freie Übungen, Körpergewicht und Übungen an Mehrzweckgeräten bekommen
  ein Muster über den Namen (z. B. Kabel-Rudern, Kniebeuge, Rumänisches Kreuzheben, Face Pull, Liegestütz, French Press).
- Vorher werden die Namen der Maschine aus dem Übungsnamen entfernt (`nameHint`, `machineNamesOf` in focusinfo.js):
  eine Übung, die wie die Maschine heißt (z. B. „Cable Crossover“), bekommt so kein Muster über den Namen.

## Version 1.6.0 (13.11.2026): Overview wie am PC

- Die Overview zeigt dieselben Karten wie am PC, mit denselben Werten und Grafiken:
  - Tagesbereitschaft, Wochenziele (Ringe), Streaks, Nächstes Training
  - Arbeitssätze je Muskelgruppe, Übungsfortschritt (1RM-Schätzung), Schlaf-Regelmäßigkeit
  - Ballaststoffe/Zucker/Salz, Erinnerungen, Training, Regeneration, Ernährung (Tagesgrafik und Protein-Vorschläge)
  - Schlaf, Alltagsbewegung, Energieverbrauch, Gewichtstrend und „Diese Woche“
- Die Karten stehen in der Reihenfolge, die am PC unter „Übersicht anpassen“ gewählt ist. Ausgeblendete Karten fehlen, leere Karten rücken ans Ende.
- Die Overview lässt sich wie am PC auf einen früheren Tag umschalten.
- `pcoverview.js` rechnet wie der Rust-Kern (overview.rs, insights.rs, dashboard.rs, Cardio, Satzprotokoll). Die Rechenregeln kommen aus `pcdomain.js`, neu erzeugt mit weeklyMuscleSets, describeScheduled und exportReminderState.
- Der Export behält dafür zusätzlich die Termine der Trainingstage, die Messgrößen und die Daten der Check-In-Fotos (ohne Bilder). Für „Nächstes Training“ mit Termin und die Check-In-Erinnerung braucht es einmal einen neuen Export vom PC.
- Noch nicht am Handy: der Wirkstoffspiegel.

## Version 1.6.1 (13.11.2026): Muskel-Körperkarte in der Overview

- Karte „Muskel-Körperkarte“ wie am PC (2D): Vorder- und Rückansicht des Modells aus dem Profil, Arbeitssätze je Muskelteil der laufenden Woche bzw. der Vorwoche, Darstellung Standard / Individuell / Relativ.
- Gerechnet mit `muscleMapForRange` und `muscleLevels` aus src/domain/muscleMap.ts (in `pcdomain.js`), mit eigenem Muskelfokus von Maschinen und Übungen, Bewegungsmustern, Griffbreite und Griffstellung.
- Bilder und Flächen wie am PC: `musclemap/male.webp`, `musclemap/female.webp`, `musclemap/regions.js` (aus src/data/muscle-map). Einen Muskel antippen zeigt Sätze und Stufe.
- Die Darstellung kommt vom PC (Settings `ui.muscle_map`); eine Umstellung am Handy gilt nur auf dem Handy. Zielwerte für „Individuell“ werden am PC eingestellt. Die 3D-Ansicht gibt es nur am PC.

## Version 1.7.0 (14.11.2026): Sleep und Recovery am Handy

- **Sleep** wie am PC (SleepPage.tsx):
  - Ansicht: Schlafdauer je Nacht, Schlafphasen (Mittel und je Nacht), Wochen- und Monatstrend, Einträge mit Nickerchen.
  - Nacht erfassen und bearbeiten: Zeiten, Einschlafdauer, Wachzeit, Wachphasen, Qualität, Efficiency, Light/Deep/REM, Messmethode, Notiz.
  - Nickerchen erfassen und bearbeiten. Einträge (auch die vom PC) lassen sich löschen.
- **Recovery** wie am PC (RecoveryPage.tsx):
  - Ansicht: Selbsteinschätzung je Skala, zeitlicher Vergleich mit Schlaf und Trainingsbelastung (mit den Beobachtungen wie am PC), Einschätzungen.
  - Tag einschätzen (Erholung, Müdigkeit, Muskelkater, Stress).
  - ANS-Werte (Ruhepuls, HRV, Atemfrequenz, Schlag-zu-Schlag-Intervall, ANS-Status mit Balken −10…+10) als Körperwerte erfassen.
- Prüfregeln wie im Rust-Kern (`logsdata.js`, mit Tests): eine Nacht bzw. Einschätzung je Tag, Bereiche der Felder, Nickerchen höchstens 6 Stunden.
- Änderungen gehen mit „Körperwerte, Schlaf & Regeneration senden“ in die Datei „LIFESPAN Körperwerte …“: `sleep_log`, `sleep_nap`, `recovery_log` und Löschvermerke (`deleted_record`). Am PC mit „Abgleichen“ importieren; je Nacht bzw. Tag gilt der neuere Stand.
- Overview, Tagesbereitschaft und Streaks rechnen sofort mit den Einträgen vom Handy.

## Version 1.8.0 (14.11.2026): Insights am Handy

- **Insights** wie am PC (InsightsPage.tsx), mit Wochenwahl:
  - Beobachtungen dieser Woche (mit Datenlage), Wochenanalyse und Datenprüfung, die Bereiche der Woche (Schlaf, Regeneration, Training, Ernährung, Körper) und die Lebensstil-Notizen.
  - Mögliche Zusammenhänge der letzten 12 Wochen (nach Aussagekraft gruppiert) und „Welche Daten die Auswertung verbessern“.
- Die Karten stehen in der Anordnung vom PC (`ui.insights_layout`). Gerechnet wird mit `weeklyAnalysis`, `dataCheck`, `coverage`, `dailyAssociations`, `acwr` und `loadVsNextDay` aus `pcdomain.js`.
- Noch nur am PC: Koffein und Schlaf, Hormongaben und Erholung sowie der Datenauszug (PDF).
- Overview → „Diese Woche“ verlinkt jetzt auf den Wochenrückblick am Handy.

## Version 1.9.0 (14.11.2026): Checklisten am Handy

- **Checklisten** wie am PC:
  - Tageswahl mit Wochenstreifen, der die offenen To-dos je Tag zeigt.
  - To-dos des Tages abhaken, anlegen (an diesem Tag oder täglich/wöchentlich/monatlich bis zu einem Enddatum), Text ändern, sortieren und löschen.
  - Erledigte entfernen und offene To-dos vom Vortag übernehmen.
  - Karte „Heute noch einzutragen“ (`dayStatus`) mit Sprung in den jeweiligen Bereich.
- Regeln wie `checklist.rs` (`todosdata.js`, mit Tests): Text 1–300 Zeichen, neue To-dos ans Ende, gleiche Texte am selben Tag werden beim Eintragen auf mehrere Tage übersprungen.
- Änderungen gehen mit der Datei „LIFESPAN Körperwerte …“ an den PC (Tabelle `todo` und Löschvermerke).
- Eigene Checklisten (Bibliothek, Import aus Excel/Notizen) und die Wochen-/Monatsübersicht mit Trainings und Ruhetagen gibt es bisher nur am PC.

## Version 1.10.0 (14.11.2026): Health am Handy

- **Health** wie am PC (HealthPage.tsx) mit drei Reitern:
  - **Blutabnahmen:** Liste mit Anzahl der Werte und Werten außerhalb des Bereichs; je Abnahme die Werte nach Gruppe mit ↑/↓ und Referenzbereich (laut Befund, sonst eigener Bereich des Parameters, sonst Vorgabebereich AKH Wien nach Geschlecht und Alter laut Profil). Neue Blutabnahme erfassen, bearbeiten (auch „ganze Gruppe hinzufügen“) und löschen.
  - **Verlauf** je Parameter: Diagramm mit grünem Referenzband und roten Punkten außerhalb, darunter alle Werte.
  - **Once in a Lifetime:** Blutgruppe (AB0, Rhesus, Kell) per Auswahl, letzter Lp(a)-Wert aus den Blutabnahmen und Einträge je Bereich (Gentests, Pharmakogenetik, HLA, Allergietests …) anlegen, bearbeiten und löschen.
- Regeln wie `repo/lab.rs` und `repo/lifetime.rs` (`healthdata.js`, mit Tests); Formularlogik und Markierung kommen aus `src/domain/lab.ts`, `labReference.ts` und `lifetime.ts` (in `pcdomain.js`).
- Änderungen gehen mit der Datei „LIFESPAN Körperwerte …“ an den PC (Tabellen `lab_draw`, `lab_result`, `lifetime_record` und Löschvermerke).
- Weiterhin nur am PC: Arztbericht (PDF), Import aus CSV/Excel und die Pflege der Parameter.

## Version 1.11.0 (14.11.2026): Superhuman am Handy

- **Superhuman** wie am PC mit vier Reitern:
  - **HRT:** Hormongabe erfassen und bearbeiten wie am PC (gespeichertes Präparat wählen, als Präparat speichern oder löschen, „Angaben der letzten Gabe übernehmen“, Wirkstoffmenge aus Injektionsvolumen × Konzentration, Injektionsort und Kanüle aus bisherigen Angaben, Hinweis auf abgelaufene Charge und auf doppelt erfasste Gaben). Dazu Übersicht je Art und das HRT-Protokoll mit Zeitraum, Bearbeiten und Löschen.
  - **Wirkstoffspiegel:** Modellrechnung aus den Gaben (2 Wochen, 3 Monate, 1 Jahr) mit Fortsetzung ohne weitere Gaben, Abgleich mit Blutwerten aus Health und den Kennwerten der Wirkstoffe.
  - **Wirkstoffrechner:** Lösung aus einem oder mehreren Wirkstoffen, Menge aus Volumen, Volumen für eine Menge, Wochendosis und Intervall, Inhalt einer Ampulle, Pulver auflösen.
  - **Checkliste Injektion:** abhaken, Punkte ändern, ergänzen, sortieren, löschen, Häkchen zurücksetzen, Vorlage wiederherstellen.
- Regeln wie `repo/hrt.rs` (`superdata.js`, mit Tests); Formular- und Rechenlogik aus `src/domain/hrt.ts`, `hormoneLevel.ts`, `doseCalc.ts`, `hrtChecklist.ts` (in `pcdomain.js`).
- Änderungen gehen mit der Datei „LIFESPAN Körperwerte …“ an den PC (`hrt_entry`, `hrt_product`, Einstellung `ui.hrt_checklist` und Löschvermerke).
- Weiterhin nur am PC: Protokoll, Auswertung und Substanzen (PEDs, Medikamente, Peptide).

## Version 1.12.0 (14.11.2026): Körperwerte aus dem Waagen-Screenshot

- **Body & Longevity → Werte erfassen → „Aus Bild übernehmen“:** Screenshot der Waagen-Auswertung (Hume) wählen. Die Texterkennung (offline) liest je Kachel den aktuellen (rechten) Wert; eine Vorschau zeigt Name im Bild → Körperwert und den Wert zum Prüfen, Ändern oder Abwählen. „Ins Formular übernehmen“ trägt die Werte für den gewählten Tag ein und setzt die Messmethode „Hume …“, gespeichert wird mit „Werte speichern“.
- Zuordnung und Prüfung wie am PC (`src/domain/scaleScan.ts` in `pcdomain.js`): unscharfe Namen, Wert rechts vom Pfeil, A/G in Prozent → Verhältnis, Herzfrequenz wird nicht übernommen; Werte außerhalb des Bereichs oder mit starker Abweichung zum vorherigen Wert sind abgewählt und markiert.
- Neue Körperwerte „Grundumsatz (BMR)“ und „Gesundheitspunktzahl“ (unter „Kennzahlen“) gibt es ab der Desktop-Version 1.0.122; am Handy erscheinen sie nach dem nächsten Export.

## Version 1.12.1 (14.11.2026): Waagen-Screenshot sicherer lesen

- Zwei Durchgänge der Texterkennung; gleiche Lesarten zählen, unterschiedliche werden markiert und abgewählt.
- A/G-Verhältnis mit zwei Stellen abgeschnitten (113,6 % → 1,13).
- Strengere Prüfung: über 20 % Abweichung zum vorherigen Wert im Bild, fehlendes Komma (51,7 › 52) und Körperfettmasse ≠ Gewicht × Körperfettanteil werden markiert und nicht vorausgewählt.

## Version 1.12.2 (14.11.2026): Waagen-Auswertung auch als PDF

- „Aus Bild übernehmen“ nimmt auch die PDF-Datei der Hume-App bzw. den „ganze Seite“-Screenshot von iOS (das Bild in der PDF wird ausgelesen).
- Drei Durchgänge der Texterkennung, die Mehrheit zählt; die Gesundheitspunktzahl wird zusätzlich aus dem Kopfbereich gelesen.
- Als Ziffer gelesene Einheiten werden abgeschnitten („86.0kg“ → „86.09“ → 86,0), als Ziffer gelesene Pfeile/Symbole korrigiert („5 › 5 ⇆“ → „256“ → 5); Korrekturen werden nur vorausgewählt, wenn ein zweiter Durchgang sie bestätigt.
- Getestet mit der Original-PDF: alle 12 vorausgewählten Werte stimmen (Gewicht 86,0, Fett 10,3 %, Fettmasse 8,8, Magermasse 73,6, Subkutan 7,7, Viszeral 5, A/G 1,13, Skelettmuskel 51,9, Skelettmasse 11,1, Wasser 67,9 %, Zellmasse 52,8); BMR 1935 und Punktzahl 774 werden gelesen, sobald die Messgrößen vom PC (1.0.122) da sind.

## Version 1.12.3 (14.11.2026): „PDF einfügen“ und berechnete Körperwerte

- Der Knopf heißt „PDF einfügen“ (Bilder gehen weiterhin).
- Gesundheitspunktzahl, BMR und Herzfrequenz erscheinen in der Vorschau nicht und werden nicht übernommen.
- „Werte erfassen“ rechnet wie am PC selbst: Magermasse in Prozent (Magermasse ÷ Gewicht), Unterhautfettanteil (subkutane Fettmasse ÷ Gewicht), BMI (Gewicht ÷ Körpergröße² laut Profil) sowie Anteil Skelettmuskulatur und A/G-Verhältnis (aus Android/Gynoid). Berechnete Felder sind gesperrt, zeigen die Rechnung und werden mit gespeichert.

## Version 1.13.0 (14.11.2026): Superhuman – Protokoll, Auswertung, Substanzen

- Superhuman hat jetzt alle Reiter wie am PC (`SuperhumanPage.tsx`): **Protokoll** (Einnahme
  erfassen, bearbeiten, löschen; Zeitraum 7/30/90/365 Tage oder alle), **Auswertung** (je Substanz
  Einträge, Tage, Summe, Ø je Eintrag, erster/letzter Eintrag; Wochensummen der letzten
  12 Kalenderwochen als Balken) und **Substanzen** (PEDs, Medikamente, Peptide anlegen, ändern,
  archivieren, löschen).
- Prüfregeln wie `repo/protocol.rs`: Name eindeutig (ohne Groß-/Kleinschreibung), Einheit und
  Anwendung aus den festen Listen, Menge 0,001–100 000, Löschen einer Substanz nur ohne Einträge.
  Rechnung aus `src/domain/protocol.ts` (in `pcdomain.js`).
- Daten: `protocol_substance` und `protocol_entry` kommen mit der Exportdatei und gehen mit
  „Körperwerte … senden“ an den PC (Löschungen als Löschvermerk); der PC-Import kennt beide Tabellen.

## Version 1.14.0 (14.11.2026): Health vollständig – Arztbericht, Import, Parameter

- Health hat jetzt alle Reiter wie am PC (`HealthPage.tsx`):
  - **Arztbericht:** Zeitraum (Von/Bis oder 30 Tage, 90 Tage, 6 Monate, 12 Monate), auf Wunsch mit
    Hormontherapie (wenn „Secret Protocols“ am PC an ist), Vorschau und PDF wie
    `doctorReport.ts`/`doctorReportPdf.ts`. Das PDF wird über „Teilen“ weitergegeben oder als Link
    zum Öffnen angeboten; Daten aus Body, Training und Schlaf wie `report_data` (`doctorReportData`).
  - **Import:** Laborwerte aus CSV oder Excel (.xlsx) mit Vorschau, übersprungenen Zeilen und neu
    angelegten Parametern; Übernahme wie `lab.rs import_rows` (alles oder nichts, vorhandene
    Abnahme am selben Datum/Uhrzeit wird ergänzt, gleicher Parameter ersetzt).
  - **Parameter:** Gruppen zum Auf-/Zuklappen (anfangs zu), eigener Bereich, Referenz AKH Wien,
    internationale Referenzwerte mit Balken für den letzten Wert, Wirkstoffspiegel-Verknüpfung;
    anlegen, bearbeiten, archivieren, eigene ohne Werte löschen (Regeln wie `lab.rs`).
- `lab_analyte` geht jetzt mit „Körperwerte … senden“ an den PC (Abgleich über ID bzw. Namen).

## Version 1.15.0 (14.11.2026): Checklisten vollständig – Wochen-/Monatsübersicht und Bibliothek

- **Wochen-/Monatsübersicht** wie `ScheduleOverview.tsx` (anfangs zugeklappt): je Tag geplantes
  Training (Termine der Pläne), erfasste Einheiten, To-dos (abhaken, ändern, löschen, neu je Tag),
  Alarme (nächste Hormongabe, wenn „Secret Protocols“ am PC an ist) und Hinweise Restday/Krank
  (setzen, ändern, entfernen – `training_day_status` wie `day_status.rs`). Im Monat optional auch
  Tage ohne Termine. Tägliche Erinnerungen bleiben eine Einstellung des PCs.
- **Checklisten-Bibliothek** wie `ChecklistLibrary.tsx`: Checklisten anlegen, bearbeiten (Punkte
  sortieren, entfernen, mehrere Zeilen auf einmal hinzufügen), abhaken, Haken zurücksetzen, löschen,
  als To-dos des gewählten Tages übernehmen, als PDF oder Excel teilen; Import aus Excel (.xlsx),
  CSV, Text/Markdown oder eingefügtem Text aus Apple Notizen (Regeln wie `checklist.rs`).
- Neue Datei `checklistdata.js` (mit Tests); `checklist` und `checklist_item` kommen jetzt mit der
  Exportdatei und gehen mit „Körperwerte … senden“ an den PC.

## Version 1.16.0 (14.11.2026): iCoach.me am Handy

- Neuer Bereich **iCoach.me** wie `ICoachPage.tsx` mit den Reitern:
  - **Evolve:** die 16 Module; je Modul der Sprung zu den passenden Fragen. Die Videos liegen im
    Video-Ordner des PCs und werden nur dort abgespielt.
  - **Ask iCoach.me:** 2.063 Fragen & Antworten aus „Die Masterclass“, „Blutwerte“ und „Blutgruppen“
    nach Buch, Teil und Kapitel, Suche über alle (Hervorhebung), Sicherheitshinweis, Fundstelle
    öffnet das Buch an der Seite. Daten: `icoach/icoachme-faq*.json` (wie `src/data`), erst beim
    Öffnen geladen.
  - **Downloads:** die drei Bücher als PDF. Für die öffentliche Seite mit AES-256 und Benutzerpasswort
    verschlüsselt (`qpdf --encrypt <Passwort> <zufälliges Eigentümerpasswort> 256 --print=full
--modify=none --extract=n`); das Passwort steht nicht im Code.
  - **Magazin:** 16 Magazine und Reports mit Titelbild, Inhalt und „Das lernst du“, nach Rubrik
    filterbar (`icoach/magazin/<id>.pdf|jpg` aus `src-tauri/assets/magazine` und `public/magazin`).
  - **Widgets:** Koffein-Zeitstrahl wie `CaffeineWidget.tsx` (Einschlafzeit, Halbwertszeit,
    Getränk, Uhrzeit, Menge; Kennzahlen, Diagramm, Rest zur Einschlafzeit). Einnahmen in
    `caffeine_intake` (neue Datei `caffeinedata.js`, Regeln wie `caffeine.rs`), gehen mit
    „Körperwerte … senden“ an den PC.
- Der Ordner `icoach/` (≈ 20 MB) liegt nur auf GitHub Pages und wird aus den Quellen des PCs
  erzeugt; er ist nicht Teil von `mobile/` im PC-Repository.

## Version 1.16.1 (14.11.2026): Bildschirmbreite, Mahlzeiten, Bücher

- **Reiter umbrechen** in mehrere Reihen statt seitlich zu wischen (Health, Superhuman, iCoach.me
  und alle anderen Bereiche); Knopfgruppen und Datumsfelder bleiben innerhalb der Bildschirmbreite.
- **Nutrition → Tagebuch:** Mahlzeiten lassen sich auf- und zuklappen (leere Mahlzeiten sind
  anfangs offen, gefüllte zu – wie am PC).
- **Checklisten → Heute noch einzutragen:** Spalten linksbündig.
- **iCoach.me:** Bücher und Magazine liegen unter `media/icoach/` außerhalb des App-Bereichs und
  öffnen sich in einem eigenen Fenster; mit „Fertig“ bzw. ✕ kommt man zurück in die App, auch wenn
  das Passwort nicht eingegeben wird.

## Version 1.16.2 (14.11.2026): neues Heft im Magazin

- **iCoach.me → Magazin:** neues Heft „Brutto vs. Netto: Welche Kalorie zählt?“ (iCoach.Me Magazin ·
  Ernährung, 3 Seiten) in der neuen Kategorie **Ernährung**; PDF unter `media/icoach/magazin/brutto-netto.pdf`,
  Titelbild unter `icoach/magazin/brutto-netto.jpg`. Daten aus `src/domain/magazines.ts` (pcdomain.js neu gebaut).

## Version 1.17.0 (14.11.2026): Training wie am PC

- **Training** hat jetzt alle Reiter der Desktop-App (TrainingPage.tsx), auf Handybreite:
  - **Einheiten:** alle Einheiten vom PC und vom Handy mit Übungen, Arbeitssätzen, Volumen und
    Dauer, Restdays und Krankheitstage in der Liste; „Tag starten“ (Trainingstag aus Plan),
    „Training starten“, **Nachtragen** (Datum, Uhrzeit, Dauer), **Restday**/**Krankheit** mit den
    Meldungen wie am PC, **Cardio erfassen**; Volumen je Woche (8 Wochen). Einheiten vom PC lassen
    sich öffnen und bearbeiten (`core.workoutFromPc`, alle übrigen Spalten bleiben erhalten).
    Nach einer Einheit aus einem Plan: „In den Plan übernehmen“ (wie `plan::adopt_workout`).
  - **Auswertung:** letzte 7 Einheiten, Muskel-Körperkarte (Volumen/Arbeitssätze), Muskeln unter
    dem Zielvolumen, Volumen je Muskelgruppe mit Veränderung und Matrix je Einheit, Zuweisen
    fehlender Muskelgruppen, Hinweise zur Datenlage.
  - **Cardio:** Zeitraum und Art, Kennzahlen, Minuten je Woche (WHO-Linien), Zeit in den
    Herzfrequenzzonen (wie `heart::get`), Fitness-Trend, Bestwerte, alle Cardio-Einheiten
    (wie `cardio_report::sessions`).
  - **NEAT:** Alltagsbewegung je Tag erfassen, ändern, löschen (Regeln wie `neat::save`),
    Kalorien durch Schritte, Schrittziel, Energieverbrauch des Tages, letzte 14 Tage.
  - **Pläne:** anlegen, bearbeiten (Tage, Übungen mit Sätzen, Pause, Notiz, Termine), kopieren,
    löschen, Tag starten – Logik `planDraft` der Desktop-App, Speichern wie `plan::save`.
  - **Datenbank:** Übungsdatenbank (anlegen, bearbeiten, löschen, Filter), Maschinendatenbank
    (Suche, Hersteller, Kategorie, Muskelgruppe, „nur im Training verwendete“, Details),
    Sportarten-Datenbank (anlegen mit Bild, bearbeiten, löschen). Import und Master-Editor nur am PC.
  - **Check-Ins:** Foto aufnehmen oder wählen (verkleinert wie am PC), Pose, Datum, Uhrzeit,
    Vergleich vorher/nachher, Fotoanleitung, alle Check-Ins mit Filter.
  - **Verlauf:** Verlauf je Übung (Gewicht, 1RM, Volumen, Wiederholungen, Strecke), Bestleistungen,
    Arbeitssätze je Muskelgruppe (4 Wochen), Bestleistungen aller Übungen.
- Neue Dateien: `training.js` (Rahmen, Einheiten, Pläne, NEAT), `trainingstats.js` (Auswertung,
  Verlauf, Cardio), `trainingdb.js` (Datenbank, Check-Ins), `trainingdata.js` (Änderungen am Handy,
  mit Tests). Änderungen gehen mit „Körperwerte … senden“ an den PC.
- Für Pläne und Check-Ins braucht es eine neue Exportdatei vom PC (Tabellen `training_plan*`,
  `checkin_photo`); pcdomain.js enthält jetzt die Trainingslogik der Desktop-App.

### Version 1.18.0 (14.11.2026): Offene Daten vor dem Senden

- Settings → „Offene Daten ansehen und bearbeiten“ (auch unter „An den PC senden“): alles, was am
  Handy erfasst oder geändert und noch nicht am PC ist, nach Bereichen (Training, Nutrition,
  Checklisten, Sleep & Recovery, Body & Longevity, Health, Superhuman, Koffein).
- Je Eintrag: **Ansehen** (alle Felder lesbar, Verweise als Namen), **Bearbeiten** (öffnet den
  Eintrag im jeweiligen Bereich mit dessen Prüfungen), **Verwerfen** (dann gilt wieder der Stand vom
  PC) bzw. bei Löschungen **Löschen zurücknehmen**.
- Zusammengehöriges erscheint als ein Eintrag (Plan mit Tagen/Übungen/Sätzen, Blutabnahme mit Werten,
  Checkliste mit Punkten). Neu angelegte Einträge, die noch anderswo verwendet werden (z. B. eine neue
  Übung in einem offenen Plan), lassen sich erst verwerfen, wenn das verwendende verworfen ist.
- Ernährung: Verweis auf „Vor dem Senden prüfen“ (Menge, Tag, Mahlzeit direkt ändern).
- Neue Datei `pending.js` mit Tests (`pending.test.mjs`).

### Version 1.19.0 (14.11.2026): Lebensmittel in Mahlzeiten auswählen

- Nutrition → Tagebuch: Kästchen vor jedem Lebensmittel (bei mehreren auch „Alle auswählen“).
- Mit Auswahl: **Als Gericht speichern** (Vorlage mit genau diesen Mengen, geht mit „Lebensmittel
  senden“ an den PC) und **In andere Mahlzeit kopieren** (Tag und Mahlzeit frei wählbar).
- **Eintragen zu Datum**: ganze Mahlzeit (oder die Auswahl) in einen frei wählbaren Tag eintragen –
  wie am PC (dort ersetzt es „Heute erneut eintragen“, Desktop 1.0.125).
- nutrition.js: `saveItemsAsDish`, `copyItemsTo` (mit Test).

### Version 1.20.0 (14.11.2026): Reiter als Auswahl am linken Rand, Overview ohne Startknöpfe

- Die Reiter jedes Bereichs (Training, Nutrition, Health, Superhuman, iCoach.me) stehen nicht mehr als
  Knopfreihe da, sondern als auf- und zuklappbare Auswahl am linken Rand: zu nur der gewählte Reiter
  (orange, mit ▸), aufgeklappt alle Reiter untereinander mit oranger Linie. Nach der Wahl klappt sie zu.
  Umgesetzt zentral in `foldTabs()` (app.js) für alle `nav.tabs`.
- Overview: „Plan starten“ und „Freies Training“ entfernt (Training starten unter Training → Einheiten).

### Version 1.21.0 (14.11.2026): Design C „Flame Drive“

- Neues Design in den Logo-Farben (Navy, Ozeanblau, Türkis, Flammen-Orange): schräg angeschnittener
  Navy-Kopf mit orangem und türkisem Streifen, Überschriften und Zahlen in schmaler, kursiver
  Sportschrift (Barlow Condensed von Google Fonts, offline im Service Worker gespeichert), Karten-
  überschriften mit orangem „/“, Menü links in Navy mit oranger Markierung.
- Untere Leiste für die Hauptbereiche: Overview, Training, „+“ (Schnell erfassen), Nutrition, Mehr
  (öffnet das Menü). Ausgeblendet, solange ein Training läuft oder unten ein Speichern-Knopf steht.
- „Schnell erfassen“: Mahlzeit, Wasser, Gewicht & Körperwerte, Training, Schlaf, Recovery, To-do,
  Koffein mit einem Tipp.
- nav.js: `tabbarHtml`, `quickSheetHtml`; app.js: `renderNav` mit Leiste, `quickGo`.

### Version 1.22.0 (14.11.2026): Menü von unten

- Das Menü (☰ oben oder „Mehr“ unten) fährt jetzt als Fach von unten hoch: alle Bereiche als Kacheln in
  drei Reihen (vier je Reihe, auf kleinen Handys drei) – mit dem Daumen gut erreichbar; ✕ zum Schließen.

### Version 1.23.0 (14.11.2026): Alle Menüs von unten

- Die Reiter-Auswahl der Bereiche (Training, Nutrition, Health, Superhuman, iCoach.me) öffnet sich jetzt
  ebenfalls als Fach von unten: Bereichsname mit ✕, Reiter als große Kacheln in zwei Spalten, der aktive
  orange umrandet; Schließen auch per Tipp auf den abgedunkelten Hintergrund. Damit bauen sich Hauptmenü,
  „Schnell erfassen“ und Reiter-Auswahl einheitlich von unten auf.

### Version 1.24.0 (14.11.2026): Untere Leiste frei belegen

- Settings → „Untere Leiste“: Die beiden Plätze links und rechts vom „+“ sind frei wählbar (alle Bereiche
  mit Handy-Ansicht, jede Kombination, auch zweimal derselbe). Overview und „Mehr“ bleiben fest.
  „Standard“ setzt Training und Nutrition zurück. Gespeichert in den Einstellungen am Gerät (`prefs.barSlots`).

### Version 1.25.0 (14.11.2026): Konto ohne PC

- Neues Konto direkt am Handy anlegen – für jemanden ohne PC: auf dem Startbildschirm („Ohne PC starten“)
  oder unter Settings → Konten → „Neues Konto anlegen“. Abgefragt werden Name, Geschlecht, Geburtsdatum
  und Größe (wie das Profil am PC).
- Das Konto startet mit dem Startpaket `startpaket.json` (wie ein neuer Benutzer am PC): Maschinendatenbank
  mit Muskelgruppen (ohne Bilder), Lebensmitteldatenbank, Übungsbibliothek und Sportarten. Erzeugt wird es
  am PC mit `scripts\tools\handy\startpaket-erzeugen.py` (alle Migrationen, Startdaten; optional
  Muskelfokus aus einem PC-Export und `--mit-supplements`). Kompaktes Format (Spalten + Zeilen), ca. 0,3 MB
  komprimiert, offline im Service Worker gespeichert.
- Mehrere Konten auf einem Gerät: jedes Konto hat einen eigenen Speicherbereich (store.js `useAccount`,
  Schlüssel-Präfix je Konto; das bisherige Konto bleibt unverändert als Hauptkonto). Wechseln und Löschen
  (zweimal tippen) unter Settings → Konten. Die App bittet den Browser um dauerhaften Speicher.
- core.js: `expandCompact`, `accountDoc`; `parseExport` nimmt auch Objekte und kompakte Dateien.
- Folgt: Supplement-Erfassung am Handy, Herstellerpakete importieren, „Alles an den PC senden“ und am PC
  „Als neuen Benutzer anlegen“.

### Version 1.26.0 (14.11.2026): Supplements am Handy erfassen

- Nutrition → Tagebuch → Supplements: „Supplements eintragen“ und Tipp auf einen Eintrag zum Bearbeiten –
  wie der Einnahme-Editor am PC: Einnahme (Mahlzeit des Tages, nüchtern, unabhängig; eine noch leere
  Standardmahlzeit wird angelegt), Uhrzeit, Stack übernehmen, Supplements suchen (Name, Hersteller) mit
  Startmenge (Tagesdosis bzw. 1), Mengen ändern, entfernen, Notizen; „Vom Tag entfernen“.
  Einnahmen vom PC lassen sich ebenfalls ändern oder entfernen (Löschvermerk für den Abgleich).
- Mikronährstoffe und Tagessumme rechnen die am Handy erfassten Supplements sofort mit.
- Gesendet wird mit „Lebensmittel senden“ (`supplement_intake`, `supplement_intake_item`, Löschvermerke;
  beim Konto am Handy auch die verwendeten Supplements mit Nährwerten). Offene Daten zeigen die Einträge.
- Aus der PC-Exportdatei behält die App jetzt alle nicht archivierten Supplements mit Nährwerten (bisher
  nur verwendete) und die eigenen Nährstofffelder vollständig (Gruppe, eingebaut – eigene Felder fehlten
  bisher in den Mikronährstoffen).
- Startpaket mit Supplement-Datenbank (3.849 Supplements, `--mit-supplements`); Nährwerte schlank ohne
  IDs/Zeitstempel (Spaltenliste `a` im kompakten Format), ca. 0,65 MB komprimiert.
- Neue Datei supplements.js (+ supplements.test.mjs).

### Version 1.27.0 (14.11.2026): Herstellerpakete am Handy

- Settings → Herstellerpakete: Pakete aus der Liste der App (PEAK, GymBeam, IronMaxx, #sinob, Proteini.si –
  Ordner `pakete/` mit `index.json`) oder eine Paketdatei wählen. Vorschau wie am PC (neu / schon vorhanden,
  neue Nährstofffelder, ausgelassene Werte bei anderer Einheit, übersprungene Einträge mit Grund), dann
  „Installieren“. Gleiche Regeln wie `vendor_package.rs`: vorhandene Einträge (gleiche ID, Lebensmittel
  gleicher Name + Marke, Supplements gleicher Name) bleiben, eine neuere Version ergänzt nur Neues.
- Neue Lebensmittel stehen sofort im Tracker, neue Supplements bei „Supplements eintragen“. Alles geht mit
  „Lebensmittel senden“ an den PC (`food`, `supplement`, `supplement_value`, `nutrient_field`,
  `vendor_package`, `vendor_package_item`) – das Paket zählt dabei als ein Eintrag. Noch nicht gesendete
  Pakete lassen sich zurücknehmen (schon verwendete Einträge bleiben).
- Neue Dateien vendor.js (+ vendor.test.mjs) und vendorui.js; Paketliste erzeugen mit
  `scripts\tools\handy\pakete-fuers-handy.py` (kopiert daten\Hersteller-Pakete nach mobile\pakete).

### Version 1.28.0 (14.11.2026): Tagesziele am Handy

- Settings → Tagesziele (auch aus Nutrition: „Tagesziele festlegen“ / „Trinkziel festlegen“): Aufbau und
  Prüfregeln wie am PC (GoalsPanel, `goals::save`): Gültig ab, Kalorienziel fest oder dynamisch aus dem
  Gesamtverbrauch (Defizit/Halten/Überschuss in kcal oder % des Verbrauchs), Protein in g, g je kg oder %,
  Kohlenhydrate und Fett in g oder %, Schlaf, Zielgewicht, Schritte, Trinkziel, Kalibrierung. Neuer
  Zielstand übernimmt den zuletzt gültigen; bisherige Zielstände bearbeiten oder löschen.
- Tagessumme, Wasserhaushalt, Overview und Streaks nutzen die Ziele sofort. Gesendet wird mit „Körperwerte …
  & Tagesziele senden“ (`daily_goal`, Löschvermerke); Offene Daten unter „Settings – Tagesziele“.
- Neue Dateien goals.js (+ goals.test.mjs) und goalsui.js.

### Version 1.29.0 (14.11.2026): Ganzes Konto an den PC

- Settings → Konten → „Ganzes Konto an den PC“ (nur bei einem Konto am Handy): eine vollständige Exportdatei
  „LIFESPAN Konto <Name> <Datum>.json“ im Format der Desktop-App – Grunddaten des Startpakets, Profil und alles
  am Handy Erfasste (Trainings, Ernährung, Supplements, Herstellerpakete, Wasser, Körperwerte, Schlaf,
  Checklisten, Health, Superhuman, Koffein, Training-Daten, Tagesziele). Löschvermerke sind angewendet,
  Einträge gelöschter Eltern entfallen.
- Am PC ohne neue Desktop-Version: neuer Benutzer (Settings → Benutzer → „Neuen Benutzer anlegen“, wechseln)
  und Daten importieren → „Ersetzen“; bestehender Benutzer → „Abgleichen (zweites Gerät)“.
- Danach „Alles als übertragen markieren“ (`mark-sent` mit `all`).
- Neue Datei accountexport.js (+ accountexport.test.mjs); Datei gegen den Importablauf des PCs geprüft
  (Migrationen bis zum Schemastand, alle Zeilen, Fremdschlüssel, Integrität).

### Version 1.30.0 (14.11.2026): BLS 4.0 als optionaler Download

- Settings → „BLS 4.0 (Bundeslebensmittelschlüssel)“ → „BLS herunterladen“ (ca. 2 MB, auf dem Gerät ca. 8 MB,
  einmal je Gerät für alle Konten; „Vom Gerät entfernen“). Gleiche Datei wie am PC (`bls/bls_4_0.json`,
  7.140 Lebensmittel, 138 Nährstoffe, Max Rubner-Institut 2025, CC BY 4.0).
- Die Lebensmittelsuche (Tracker und Gerichte) zeigt BLS-Treffer unter den eigenen Lebensmitteln; ein Tipp
  übernimmt das Lebensmittel wie am PC (`blsFoodInput`: Marke „BLS 4.0“, je 100 g, Kennzeichen → 0 mit Notiz,
  keine Angabe bleibt leer) und wählt es zum Eintragen. „BLS durchsuchen“ zeigt alle Nährstoffe je Gruppe.
- Neue Dateien bls.js (+ bls.test.mjs) und blsui.js. Übernommene Lebensmittel gehen wie eigene an den PC.

### Version 1.31.0 (14.11.2026): Alle Menüs von unten

- Alle Auswahlmenüs öffnen sich einheitlich als Fach von unten – jetzt in einem eigenen Bereich direkt im
  Body (`#sheet-root`), sodass kein Element der Seite (schräg geschnittener Kopf, Karten, Scrollbereiche,
  untere Leiste) das Fach abschneiden oder überdecken kann. Hintergrund antippen oder ✕ schließt.
- Reiter aller Bereiche (Training, Nutrition, Health, Superhuman, iCoach.me), Auswahlgruppen mit
  `data-sheet` (Magazin-Kategorien, Checklisten) und geöffnete Inhalte mit `data-sheet-panel` (iCoach.me-Module:
  Tipp auf ein Modul öffnet es von unten, die Seite bleibt an ihrer Stelle).
- app.js: `foldTabs()` neu mit `showSheet()`/`sheetToggle()`; Klicks im Fach über `sheetRoot`.

### Version 1.32.0 (14.11.2026): Untermenü-Knopf unten

- In der unteren Leiste stehen jetzt zwei runde Knöpfe im Stil von „Schnell erfassen“: „+“ öffnet wie bisher
  Schnell erfassen, der Knopf mit zwei Punkten öffnet das Untermenü der Seite (die Reiter von Training,
  Nutrition, Health, Superhuman, iCoach.me) als Fach von unten. Der Reiter-Knopf oben links entfällt dann.
  Seiten ohne Untermenü zeigen nur „+“. Ohne untere Leiste (z. B. laufendes Training) bleibt der Knopf oben.
- nav.js: `tabbarHtml({ …, sub })`, Symbol `ICONS.sub`; app.js: `S.subMenu` aus `foldTabs()`, Klasse
  `has-submenu` am Body.
- Behoben: Die Settings-Seite war seit 1.30.0 breiter als der Bildschirm (langes Wort in der BLS-Überschrift);
  Überschriften und Texte in Karten brechen jetzt um.

### Version 1.33.0 (15.11.2026): Untermenü auf allen Seiten

- „+“ und „:“ in der unteren Leiste stehen weiter auseinander.
- Der Knopf mit zwei Punkten gibt es jetzt auf allen Seiten: Er öffnet alle Auswahlmenüs der Seite in einem
  Fach (Reiter, dazu z. B. Magazin-Kategorien oder Checklisten-Auswahl als eigene Gruppe). Seiten ohne
  Auswahlmenü (Overview, Checklisten, Schlaf, Recovery, Body & Longevity, Insights, Settings) zeigen die
  Abschnitte der Seite – ein Tipp springt zum Abschnitt. Die Auswahlknöpfe oben in der Seite entfallen dann.
- app.js: `foldTabs()` sammelt alle Gruppen, Schlüssel „page“; Aktion `sheet-jump`.

### Version 1.34.0 (15.11.2026): Runde Knöpfe auf der Oberkante der Leiste

- Die untere Leiste hat wieder vier gleich breite Hauptpunkte (Overview, zwei frei wählbare Bereiche, Mehr).
- Die runden Knöpfe schweben mit ihrer Mitte auf der Oberkante der Leiste: „+“ (Schnell erfassen) zwischen
  dem ersten und zweiten Punkt, „:“ (Untermenü) zwischen dem dritten und vierten.
- nav.js: `tabbarHtml` mit `.tabbar__grid` (4 Spalten) und `.tabbar__fab--a/--b` (absolut, 25 % / 75 %).

### Version 1.35.0 (15.11.2026): Weiße Knöpfe, Leiste eingerückt

- Die runden Knöpfe „+“ und „:“ sind weiß mit orangem Rand und orangem Zeichen.
- Menüpunkte und Knöpfe der unteren Leiste haben mehr Abstand zum Seitenrand (`--bar-pad`, 7 % der Breite,
  14–48 px); die Knöpfe bleiben genau zwischen Punkt 1/2 und 3/4.

### Version 1.36.0 (15.11.2026): Größere Hauptpunkte

- Symbole (26 statt 22 px) und Schrift (0,8 statt 0,7 rem) der vier Hauptpunkte in der unteren Leiste sind
  größer; Höhe und Anordnung der Leiste bleiben gleich. Zu lange Namen enden mit „…“.

### Version 1.37.0 (15.11.2026): Waagen-PDF – Kachel auf zwei Zeilen

- Behoben: Las die Texterkennung eine Kachel der Waagen-Auswertung als zwei Zeilen („10.3 %“ und „› 10.4 %“),
  wurde der vorherige Wert übernommen (Körperfettanteil 10,3 statt 10,4). Jetzt gilt bei nur einer Zahl in der
  Wertzeile die Folgezeile mit Pfeil bzw. Zahl als aktueller Wert (`splitTile` in scaleScan, gleich am PC in
  src/domain/scaleScan.ts mit Test).

### Version 1.38.0 (15.11.2026): Neuer Kopf mit Figur (Entwurf „APP 1“)

- Im Navy-Kopf aller Seiten steht statt des orangen und türkisen Streifens die Figur aus dem Logo (Hand mit
  Flamme), um 10° gekippt (`icons/figur.png`, freigestellt aus der Grafik des Nutzers).
- Overview: großer Kopf mit den heute gegessenen kcal, Tagesbedarf, offenen kcal und Protein/KH/Fett
  (gleiche Rechnung wie die Karte Ernährung, `overviewHero` in overview.js), die Figur groß rechts daneben.

### Version 1.48.0 (17.11.2026): Settings am Handy bearbeiten

Entscheidung des Nutzers vom 17.11.2026: Profil, Benutzer, Mahlzeiten, Messmethoden, Darstellung, Tageswechsel,
Erinnerungen, Schnellerfassung, Seiten anpassen, Secret Protocols und Import/Export sind am Handy änderbar.

- **Mit dem PC abgeglichen** (`pcsettings.js`, Speicher „pcsettings“, geht mit „Körperwerte … senden“ als
  `settings`, `profile` und Löschvermerke `settings:<Schlüssel>` an den PC; dort gewinnt der neuere Stand):
  Profil (Prüfregeln des PCs über `validateProfile` in pcdomain.js), Mahlzeiten (`meal_name.*`, `meal_hidden`,
  `meal_extra`; der PC zieht beim Abgleich wie unter Settings → Mahlzeiten nach: Einträge mit Inhalt behalten
  den alten Namen, festgeschriebene Tage ab heute folgen der Liste), Messmethoden (`measurement_methods`),
  Tageswechsel (`ui.day_start`, seit Desktop 1.0.138 auch am PC in der Datenbank), Seiten anpassen
  (`ui.*_layout`, Bearbeiten-Modus auf der Seite selbst über `layoutedit.js`; Karten, die nur der PC kennt,
  behalten ihren Platz) und Secret Protocols (`secret_protocols`; aus = Superhuman nicht im Menü, wie am PC).
  Offene Daten zeigen je Bereich einen Eintrag „Einstellung“ bzw. „Profil“ zum Verwerfen.
- **Nur auf diesem Handy** (`devprefs.js`, in `S.prefs`): Darstellung (Hell/Dunkel/Wie das Handy; dunkles Design
  über `html[data-theme="dark"]`, untere Leiste mit oder ohne Text), Erinnerungen (Wiegen, Supplements,
  nächste Hormongabe wie `domain/reminders.ts` am PC: ab der Uhrzeit, einmal am Tag, nur solange nichts
  eingetragen ist; Karte „Erinnerungen“ in der Overview und – wenn erlaubt – Benachrichtigung, nur solange die
  App geöffnet ist), Schnellerfassung (Reihenfolge, ausblenden) und Import/Export (Erinnerung ans Senden nach
  1–14 Tagen, nach dem Senden automatisch als übertragen markieren).
- Konten: andere Konten umbenennen; der Name gilt beim nächsten Wechsel auch im Profil. Der Name des
  angemeldeten Kontos ist der Profilname.
- „Heute“ mit Tageswechsel: `appday.js` (`C.appDay`), genutzt von Tagebuch, Body, Ernährung und neuen Trainings.
- Neue Dateien: pcsettings.js, devprefs.js, appday.js, layoutedit.js (+ pcsettings.test.mjs, devprefs.test.mjs).
  pcdomain.js neu erzeugt (zusätzlich `domain/profile.ts` und `domain/reminders.ts`).

### Version 1.47.0 (17.11.2026): Mahlzeiten-Liste, Koffein in der Nacht, Wochenabschluss

- Mahlzeiten wie am PC (Settings → Mahlzeiten): eigene Namen, abgewählte Standardmahlzeiten und bis zu
  10 Mahlzeiten (`meal_name.*`, `meal_hidden`, `meal_extra` aus der Exportdatei, `setMealConfig` in
  nutrition.js). Eigene Mahlzeiten haben den Schlüssel `x:<Name>` (Mahlzeit `other` mit Namen). Beim
  Eintragen gibt es ein Uhrzeit-Feld ohne Vorgabe; ohne Uhrzeit erscheint vorher ein Hinweis mit Sprung ins
  Feld („Ohne Uhrzeit eintragen“ bleibt möglich).
- Koffein-Widget: Einschlafzeit und Halbwertszeit bleiben gespeichert (Gerätespeicher `caffeineSettings`,
  sonst `ui.caffeine` vom PC) und gelten auch für „Koffein vor dem Schlafen“.
- Sleep → Nacht im Detail: „Koffein anzeigen“ legt den Koffeinspiegel als gestrichelte braune Linie mit
  eigener Skala über die Herzfrequenz (`nightCaffeineLevels`); Antippen der Nachtgrafiken zeigt Uhrzeit und
  Werte (`nightHover` in logs.js).
- Sleep, Recovery und Import/Export in der Anordnung vom PC (`ui.sleep_layout`, `ui.recovery_layout`,
  `ui.transfer_layout`). Recovery: ANS-Werte und Einschätzungen zeigen höchstens 10 Einträge, der Rest per
  Bildlauf.
- Checklisten: „To-dos am Montag, 16.11.2026“ mit ‹ › und Wochentag überall; am Sonntag Wochenabschluss
  (abhaken, bearbeiten, quittieren, löschen; Quittierungen im Gerätespeicher `weekReview`).
- Trainingsliste zeigt HYROX-Wettkämpfe (`describeCompetition` in hyrox.js).
- Settings: neue Karten „Einstellungen vom PC“ und „Was am Handy geht“ (settingsview.js).
- Polar: Schritte über den Tag werden beim Abgleich am PC nachgezogen (Bericht in wearabledata.js neu
  gebündelt).

### Version 1.46.1 (16.11.2026): Herstellerprodukte nur noch als Pakete

- `startpaket.json` (Konto am Handy) enthält keine Herstellerprodukte mehr: 56 allgemeine Lebensmittel
  (BLS 4.0), keine Supplements. Hersteller und Shops gibt es als Pakete unter Import/Export →
  Herstellerpakete (`pakete/index.json`, jetzt 12 Pakete: u. a. neu Bodylab24, ESN, More Nutrition,
  Rühl24, VAST Sports, Vitaminversand24). Erzeugt mit `scripts/tools/pakete/hersteller-pakete-erzeugen.py`
  und `scripts/tools/handy/pakete-fuers-handy.py`.
- Bestehende Handy-Konten behalten ihre Einträge; am PC ordnet 1.0.135 sie einmalig den Paketen zu.

### Version 1.46.0 (16.11.2026): HYROX-Ablauf und Wettkampf, Datenbanken als Datei

- Training → Übung hinzufügen: „Hyrox-Simulation (komplett)“, „Hyrox-Wettkampf (Frauen)“ und
  „Hyrox-Wettkampf (Männer)“ legen alle 16 Abschnitte eines Rennens an (8 × 1 km Laufen, jeweils gefolgt
  von SkiErg, Sled Push, Sled Pull, Burpee Broad Jumps, Rudern, Farmers Carry, Sandbag Lunges, Wall
  Balls) – mit Strecke bzw. Wiederholungen, beim Wettkampf mit den Gewichten der Klasse (Regelwerk
  25/26). Fehlende Stationsübungen werden am Handy angelegt. Logik in `hyrox.js` (gleiche Werte wie
  `src/domain/hyrox.ts` am PC).
- Sled Push, Sled Pull, Farmers Carry und Sandbag Lunges zeigen neben Minuten und km eine Spalte kg;
  Satznotizen („Lauf 3 von 8“, „inkl. Schlitten“) stehen unter dem Satz.
- Wettkampf-Angaben im laufenden Training: Wettkampf Frauen/Männer, Wettkampfklasse (Division), Ort,
  Altersklasse, Endzeit, Platz gesamt und in der Altersklasse (jeweils „von“). Beim Wechsel der Klasse
  werden die Stationsgewichte eingetragen. Gespeichert in den Spalten `competition`, `comp_*` der
  Tabelle `workout` (Schema 60), Prüfung wie am PC (`checkCompetition`).
- Import/Export: neue Karte „Lebensmittel- und Supplementdatenbank“ – Export und Import im gleichen
  Dateiformat wie am PC (`lifespan-os-katalog`, `catalogfile.js`, `catalogui.js`). Beim Import kommen
  nur neue Einträge dazu (Prüfregeln und Felderabgleich aus `vendor.js`).

### Version 1.45.6 (16.11.2026): Import/Export im Menükopf

- Menü: Knopf **„Import/Export“** im Kopf neben dem Schließen-Knopf (`drawer__transfer`, Bereich `transfer` mit
  `header: true` in nav.js – nicht in der Liste und nicht als Platz der unteren Leiste wählbar).
- Neue Seite `viewTransfer` (app.js): An den PC senden (mit offenen Daten), Daten vom PC (Exportdatei laden, mit
  Hinweis auf „Für die Handy-App exportieren“ am PC), ganzes Konto an den PC (Konto am Handy), Herstellerpakete,
  BLS 4.0, Weg zu Health → Blutzucker. Settings behält Konten, Tagesziele, untere Leiste, Hilfe und einen Verweis.
- Senden, Offene Daten, Pakete und BLS führen zurück zu Import/Export; Hinweise „unter Settings …“ heißen jetzt
  „unter Import/Export …“ (am PC ab 1.0.133 ebenfalls Import/Export).

### Version 1.45.5 (16.11.2026): Koffein beim Schlaf, Schritte über den Tag

- Sleep: Karte „Koffein vor dem Schlafen“ (`sleepCaffeineHtml` in icoach.js, wie SleepCaffeineCard am PC): der
  Zeitstrahl aus dem Koffein-Widget für den Abend vor der letzten erfassten Nacht; Einschlafzeit = Zubettgehen plus
  Einschlafdauer (`fallAsleepClock` in caffeinedata.js + Test), ohne Eintrag 22:00; Halbwertszeit 5 Stunden.
- Overview: Karte „Schritte über den Tag“ (`stepsDayHtml` in heart.js, Karten-ID `wearable-steps`): bis jetzt
  gesammelte Schritte der Uhr neben dem Median derselben Uhrzeit der bisherigen Tage (bis 28 Tage, ab 3 Tagen).
  Rechnung `stepDayCompare` aus wearableMore.ts des PCs – wearabledata.js neu gebündelt.
- Tageswahl der Overview: iOS-Datumsfeld ragte über den Weiter-Knopf – bleibt jetzt in seiner Spalte.

### Version 1.45.4 (16.11.2026): Koffein-Eingabe aufgeräumt

- iCoach.me → Widgets → Koffein: Eingabe in zwei Blöcke „Dein Abbau“ (Einschlafzeit, Halbwertszeit) und
  „Neue Einnahme“ (Getränk, Uhrzeit, Menge, Umrechnung, Eintragen). Alle Felder gleich hoch (48 px), Einheit im
  Feld, Hinweise über die ganze Breite. iOS-Uhrzeitfelder ragten über ihre Spalte und waren höher – behoben
  (`-webkit-appearance: none`, linksbündig). Stile `.cf-*` in app.css.

### Version 1.45.3 (16.11.2026): Koffein-Widget mit Koffein aus Nutrition

- iCoach.me → Widgets → Koffein: Der Zeitstrahl zählt jetzt wie am PC (`caffeine::list_with_nutrition`) auch
  Koffein aus Nutrition: Supplement-Einnahmen mit dem Nährstoff Koffein (z. B. Pre-Workout), direkt
  eingetragene Nährwerte einer Mahlzeit und das Fasttracking des Tages – vom PC und am Handy erfasst. Ohne
  Uhrzeit gilt die Uhrzeit der Mahlzeit bzw. eine angenommene (nüchtern 07:30, Frühstück 08:00 …), markiert
  „(angenommen)“. Einträge der Schnellerfassung am PC zählen nur einmal. Diese Einträge sind nur zu lesen
  (bearbeiten unter Nutrition). `nutritionIntakes`/`dayIntakes` in caffeinedata.js + Test; `pcdb.intakesOn`
  liefert `createdAt`. Lebensmittel haben keinen Koffeinwert (wie am PC).

### Version 1.45.2 (16.11.2026): Lebensmittel-Export mit verwendeten Supplements

- Fehlerbehebung: Nach 1.45.1 lehnte der PC die Datei mit „Supplement-Einträge, Eintrag 1: verweist auf einen
  Eintrag, der in der Datei fehlt“ ab (`supplement_intake_item.supplement_id` → `supplement`). Bisher gingen
  Supplements nur bei einem Konto vom Handy mit. Jetzt immer die verwendeten (ohne Notizen); Nährwerte nur für
  eigene bzw. bei einem Konto vom Handy. Am PC bleibt beim Abgleich der gleiche oder neuere Stand. Gegen das
  echte Schema (Migrationen 1–59, Fremdschlüsselprüfung wie im Import) mit der Datei des Nutzers geprüft.

### Version 1.45.1 (16.11.2026): Lebensmittel-Export mit Stack

- Fehlerbehebung: „Lebensmittel senden“ mit einer Supplement-Einnahme aus einem gespeicherten Stack (vom PC)
  wurde am PC abgelehnt („Eingenommene Supplements, Eintrag 1: verweist auf einen Eintrag, der in der Datei
  fehlt“). Der PC prüft die Datei vollständig (`supplement_intake.stack_id` → `supplement_stack`). Jetzt gehen
  der verwendete Stack und die verknüpfte Mahlzeit (auch eine vom PC) mit (`withIntakeParents` in
  supplements.js + Test). Beim Abgleich gewinnt am PC weiterhin der neuere Stand.

### Version 1.45.0 (16.11.2026): Atemfrequenz, Blutzucker am Handy, Zonen, Arztbericht

- Health → Heart: Karte „Atemfrequenz in der Nacht“ (Verlauf, letzte 7 Tage gegen die 28 davor). Sleep →
  Nacht im Detail: Verläufe von Herzfrequenz, HRV und Atemfrequenz über die Nacht (`nightLineSvg`, Daten
  `wearable_recovery.hrv_samples/breathing_samples`, Schema 59).
- Health → Blutzucker: Dateien (LibreView, Dexcom Clarity, eigene CSV) direkt am Handy einlesen und eigene
  Messungen eintragen (`glucosedata.js` + Test, Speicher „glucose“). Gehen mit „Körperwerte … senden“ an den
  PC; dort zählt derselbe Messwert über Quelle + Zeitpunkt + Art (keine Doppelten). Neue Karte „Blutzucker
  und Alltag“: Anstieg nach Mahlzeiten nach Kohlenhydraten, Training (vorher/während/danach), Schlaf.
- Training → „♥ Puls“ zeigt die Zeit je Herzfrequenzzone (Zonen der Uhr, sonst eigene Zonen).
- Arztbericht: mit Messungen der Uhr und Blutzucker, sobald pcdomain.js neu erzeugt ist (doctorReport.ts).
- Kompakte „Für Handy exportieren“-Datei vom PC (Export\Handy, `compact: true`) wird wie jede Exportdatei
  geladen (`expandCompact`).

### Version 1.44.0 (15.11.2026): Blutzucker, Tageszeitstrahl, Puls je Einheit, Pausenklänge

- Health → neuer Reiter „Blutzucker“ (`glucose.js`, Daten `glucose_reading` aus dem PC-Export, Schema 58):
  Mittelwert, Zeit im Bereich 70–180 mg/dl mit allen Konsens-Bereichen, Schwankung (CV), GMI ab 10 Tagen,
  Tagesverlauf mit Mahlzeiten aus dem Tagebuch und Anstieg danach, Tagesprofil (Median, 25–75 %, 10–90 %),
  Mittelwert je Tag und Nächte 00–06 Uhr. Import (LibreView, Dexcom Clarity, CSV, Apple Health) am PC.
- Health → Heart: Herzfrequenz und Schritte auf einem 24-Stunden-Zeitstrahl, Ebenen einzeln abschaltbar
  (`timelineSvg` in heart.js, Schritte aus `wearable_day.step_samples`). „±0“ statt „−0“ bei „Gemessene
  Erholung“ (`signedText`).
- Sleep → Gemessene Nächte: alle Schlafwerte von Polar im Detail (Teilwerte, kurze/lange Unterbrechungen,
  Schlafziel, eigene Bewertung, Kontinuitätsklasse, Gerät). Trainings der Uhr zeigen die HRV im Training,
  wenn das Gerät Schlag-zu-Schlag-Abstände liefert.
- Training → Einheiten: „♥ Puls“ klappt die Herzfrequenz einer abgeschlossenen Einheit auf (wie
  `workout_heart.rs` am PC: Training der Uhr, sonst Ausschnitt der ganztägigen Werte).
- Pausentimer: dieselben Klänge wie am PC (`sounds/`, reihum, Signalton als Ersatz) über Web Audio. Auf
  dem iPhone nur, solange die App geöffnet ist – Web-Apps dürfen im Hintergrund keinen Ton abspielen.
- wearabledata.js enthält jetzt auch `src/domain/glucose.ts`.

### Version 1.43.0 (15.11.2026): Mehr Polar-Daten (Polar Loop und Uhren)

- Health → Heart: **Gemessene Erholung heute** (`recoveryTodayHtml`: HRV, Ø und niedrigste Herzfrequenz der
  Nacht, gemessener Schlaf, Atemfrequenz, Hauttemperatur gegen den eigenen Ø der 28 Tage davor, ab 5 Tagen;
  Einstufungen nur „laut Polar“), Trainings der Uhr zum Aufklappen mit Herzfrequenz-Verlauf, Zeit in den Zonen
  und Belastung, **Belastung laut Uhr** (Cardio Load, Strain, Tolerance, Verhältnis), **Temperatur, SpO2 und
  EKG** (nur Uhren mit Elixir-Sensoren, sonst Hinweis) und **Tag und folgende Nacht** (Koffein, letzte
  Mahlzeit, Belastung, Supplements gegen HRV, niedrigste HF, Schlafwert, Schlafdauer der Nacht danach).
- Sleep → Gemessene Nächte: Schlafwert je Nacht, **letzte Nacht im Detail** (Schlafverlauf als Leiste,
  Kontinuität, Zyklen, Sleep Charge, SleepWise: Wachheit, Schlafträgheit, bevorzugtes Schlaffenster).
- Daten aus dem PC-Export ab 1.0.129 (Schema 57): zusätzlich `wearable_day`, `wearable_sleepwise`,
  `wearable_biosensing` in `KEEP_TABLES` (ohne `raw_json`); Tageskontext aus `caffeine_intake`, `meal`,
  `supplement_intake` (`contextOf` in heart.js, wie `wearable_data::day_context` am PC).
- `wearabledata.js` ist jetzt ein Bündel aus `src/domain/wearable.ts` und `src/domain/wearableMore.ts` des PCs
  (esbuild, ES2022, Einstieg `export * from "./wearable"; export * from "./wearableMore";`). Übernehmen eines
  Uhr-Trainings ins Training und der Verbrauchsvergleich Uhr/App gibt es nur am PC.

### Version 1.42.0 (15.11.2026): Health → Heart, gemessene Nächte (Polar)

- Health → neuer Reiter **Heart** (`heart.js`, `heartTabHtml`): Herzfrequenz am Tag (Kennzahlen, Verlauf über
  24 Stunden, Zeit in den Trainingszonen mit den Zonen wie in Training → Cardio, `heartOn`), niedrigste
  Herzfrequenz der Nacht und HRV (RMSSD, Nightly Recharge) mit Vergleich „letzte 7 Tage gegen 28 Tage davor“
  (ab 3 Werten je Zeitraum), nächtliche Erholung, Trainings der Uhr. Ohne Laborwerte öffnet Health direkt Heart.
- Sleep → Karte **Gemessene Nächte (Uhr)** (`measuredSleepHtml`): Ø gemessener Schlaf, Tief-/REM-Anteil,
  Schwankung der Einschlafzeit, Ø niedrigste Herzfrequenz, Vergleich mit der eigenen Angabe, Liste je Nacht.
- Daten aus dem PC-Export (ab 1.0.128, Schema 56): `heart_rate_day`, `wearable_sleep`, `wearable_recovery`,
  `wearable_exercise` in `KEEP_TABLES` (pcdb.js), ohne `raw_json`. Am PC kommen sie über Settings → Polar.
- Rechnungen in `wearabledata.js`, erzeugt aus `src/domain/wearable.ts` des PCs (dort testen; neu erzeugen mit
  `tsc --target es2022 --module esnext wearable.ts`). Import des Polar-Datenexports direkt am Handy (Weg 2)
  folgt, sobald eine echte Exportdatei vorliegt.

### Version 1.41.0 (15.11.2026): Feste Leisten, keine Vergrößerung, direkte Links, Check-In schnell

- Kopf und untere Leiste bleiben stehen: kein Überziehen beim Scrollen (`overscroll-behavior: none` auf html
  und body), keine seitliche Verschiebung (`overflow-x: clip`).
- Keine Vergrößerung beim Antippen eines Felds (`maximum-scale=1` im Viewport) – nach einer Eingabe ist das
  nächste Feld direkt antippbar. Nach dem Schließen der Tastatur rastet die Ansicht wieder ein
  (`settleViewport()` in app.js, ersetzt `resetZoom()`).
- Sprungziele landen unter dem Kopf: `--head-h` (gemessen in `measureHead()`), `scroll-padding-top` auf html;
  „Abschnitte“ im Untermenü nutzen `scrollIntoView`.
- Links in der Übersicht führen direkt zum Ziel: Erinnerung Check-In-Fotos → Training → Check-Ins;
  Gewicht, Umfänge, Griffkraft, VO2max → Body → Werte erfassen beim passenden Bereich
  (`REMINDER_TARGET` in overview.js, `data-tab="entry:<Bereich>"`, `bodyOpenEntry()` in body.js).
- Schnell erfassen: neuer Eintrag „Check-In-Foto“ (Training → Check-Ins, Foto aufnehmen oder wählen);
  „Gewicht & Körperwerte“ öffnet direkt „Werte erfassen“.

### Version 1.40.0 (15.11.2026): Körperwerte sofort sichern

- Body & Longevity → Werte erfassen: „Übernehmen und speichern“ (Aus Bild übernehmen) speichert die
  übernommenen Werte sofort. Geänderte Werte werden außerdem automatisch gespeichert, wenn ein Bereich
  verlassen wird (Fokus wechselt z. B. von Umfänge zu Vitalwerte), beim Tageswechsel, beim Verlassen der
  Ansicht (`bodyLeave()` in `go()`) und wenn die App in den Hintergrund geht. Merker `day.dirty`,
  Speichern über `autoSave()` in body.js (wie „Werte speichern“, ohne die Ansicht zu wechseln).

### Version 1.39.0 (15.11.2026): Zwei neue Magazine

- iCoach.me → Magazin: „Vom Lebensmittel zur Kalorie“ (Ernährung) und „Macht Soja dich weiblich?“ (Gesundheit &
  Werte) – gleiche Einträge wie am PC (`MAGAZINES` in pcdomain.js), Titelbilder in `icoach/magazin/`, PDFs
  (verkleinert, 1240 px, JPEG 60) unter `/media/icoach/magazin/`.

### Version 1.49.0 (17.11.2026): Weekly Reports unter Insights

- Neue Karte „Weekly Reports“ ganz oben unter Insights (`weeklyreports.js`): Berichte, die der PC jeden Montag
  für die abgeschlossene Woche erstellt (Tabelle `weekly_report` der Exportdatei, in `pcdb.js` `KEEP_TABLES`).
  „Lesen“ zeigt den Bericht wie am PC (`weeklyReportHtml` aus pcdomain.js), „PDF“ erzeugt das PDF wie am PC
  (`weeklyReportToPdf`, freigestelltes Logo `lifespan-logo-freigestellt.png`) und gibt es über Teilen weiter.
  Superhuman-Teile nur bei eingeschalteten Secret Protocols.
- Korrektur: Insights brach ab, wenn eine Karte leer war (`layout` fehlte in `insightsview.js`).

### Version 1.50.0 (17.11.2026): Dateien aus Google Drive am iPhone

- Dateiauswahl für „Neue Exportdatei laden“, Lebensmittel-/Supplementdatenbank und Hersteller-Pakete ohne
  `accept`-Filter: Google Drive meldet JSON-Dateien in der App „Dateien“ nicht als JSON, iOS lehnte sie als
  „nicht unterstützter Dateityp“ ab. Der Inhalt wird wie bisher beim Einlesen geprüft.
- Passt zum Austausch-Ordner der PC-App (1.0.141): dort legt der PC die Handy-Datei ab.

### Version 1.51.0 (17.11.2026): Hinweis auf neue Weekly Reports

- Overview → „Erinnerungen“: „Neuer Weekly Report: KW …“, sobald die geladene Exportdatei einen Montagsbericht
  enthält, der noch nicht angesehen wurde. „Lesen“ öffnet ihn unter Insights; „✕“ blendet den Hinweis aus.
- Gesehen = `prefs.wrSeen` (Wochenbeginn des zuletzt gesehenen Berichts, je Gerät); Öffnen unter Insights zählt
  ebenfalls. Kein Hintergrund-Push – die PWA zeigt den Hinweis, sobald sie geöffnet ist.

## Version 1.52.0 (18.11.2026): Darstellung nach der Prüfung

- Tabellen „Volumen je Einheit“ (Training → Auswertung) und „Volumen je Muskelgruppe und Woche“ (Training → Verlauf)
  zerfielen: Die allgemeine Regel `.num` (runder Zahlenknopf) traf die Tabellenzellen. Jetzt normale Zellen,
  erste Spalte bleibt beim seitlichen Wischen stehen. Gleiche Muskelteile werden zu einer Zeile zusammengefasst
  (`D.trainingGroupLabels.mergeLabeledGroups`, ab neu erzeugter pcdomain.js).
- Keine Trennung mitten im Wort mehr (Überschriften, „Zuweisen“, NEAT-Liste); Zahl und Einheit bleiben zusammen.
- Lange Seitentitel kleiner statt „BODY & LON…“; im Menükopf auf schmalen Handys nur das Logo.
- ANS-Skala: −10 und +10 bleiben in der Karte. Wirkstoffrechner: Name über die ganze Breite.
- Listen mit mehr als 10 Einträgen: „Alle … Einträge anzeigen“ statt Bildlauf in der Seite.
- Overview-Karten lassen sich zuklappen (Tippen auf den Kopf, gespeichert je Gerät: `lifespan.overview.collapsed`).
- Schnell erfassen in 3 Spalten; Text-Knöpfe in Listen mit 44 px Tippfläche; Health-Einleitung nur auf dem ersten Reiter.
- Schrift „Barlow Condensed“ liegt in `fonts/` (OFL, `fonts/OFL-Barlow-Condensed.txt`) – keine Anfrage an Google
  Fonts mehr; der Service Worker speichert sie mit den App-Dateien.
- Schlaf-Einträge: Pfeil statt „Bearbeiten“ (der ganze Eintrag ist tippbar).

## Version 1.53.0 (18.11.2026): kleinerer Kopf mit Schritten

- Overview-Kopf: kcal-Zahl, Tagesbedarf und Makros etwa 15 % kleiner, Figur klein oben rechts wie auf den
  anderen Seiten. Rechts neben den kcal stehen die Schritte zum Tagesschrittziel im gleichen Stil (große Zahl,
  Ziel, Balken; `heroSteps` in `overview.js`, Werte aus der Alltagsbewegung des Tages). Ohne Schritte und ohne
  Schrittziel entfällt der Block.
- Insights → mögliche Zusammenhänge: „Eiweiß und Erholung am Folgetag“ entfällt (wie am PC 1.0.151, ab neu
  erzeugter pcdomain.js).

## Version 1.54.0 (18.11.2026): Funktionen vom PC 1.0.149–1.0.152

- `extras.js` (neu): **Quick Fill** (Ansicht „Werte nachtragen“, Hinweis oben in der Overview): fehlende Werte ohne
  Import und Schlaf der letzten Nacht wie am PC (`D.quickFill`, Auswahl aus `ui.quick_fill` der Exportdatei);
  gespeichert wie „Werte erfassen“ bzw. Sleep (geht mit „An den PC senden“ zurück). Überspringen merkt sich das
  Handy zusätzlich in `localStorage` `lifespan.quickfill.skips`.
- Insights: **Ziele** (Meilensteine, `D.targetGoals`), **Empfehlungen zu deinen Hauptzielen** (`D.goalAdvice`, nur
  mit Einwilligung am PC; Link öffnet die Frage in Ask iCoach.me – `icoach-ask`), **Datenqualität** (letzte 30 Tage,
  `D.dataQuality`) mit „Erledigt“ (`localStorage` `lifespan.dq.confirmed`, am PC bestätigte sind ebenfalls aus).
- Health → **Termine** (anstehende Termine vom PC), Nutrition → **Planen** (Wochenplan vom PC, nur Ansicht).
  Dafür behält die App die Tabellen `goal`, `appointment`, `meal_plan_entry` und `recipe` aus der Exportdatei.
- HYROX-Wettkampf-Angaben nur noch bei HYROX-Einheiten (Titel mit „HYROX“ oder eine Übung „Hyrox…“).
- Insights → mögliche Zusammenhänge: „Eiweiß und Muskelkater am Folgetag“ entfällt (wie am PC 1.0.152).

## Version 1.55.0 (18.11.2026): Mahlzeiten schneller eintragen (PC 1.0.154)

- Regeln aus `src/domain/mealQuick.ts` (`D.mealQuick` in `pcdomain.js`); Daten dafür in `quickmeal.js`
  (`pastMeals` aus PC- und Handy-Mahlzeiten, `addItems`/`undoItems`).
- Tagebuch: an jeder Mahlzeit „Wie gestern“ / „Wie letzten <Wochentag>“ (solange sie leer ist) und „Vorschläge (oft
  gegessen)“ – ein Tipp trägt ein. „Geplant“ mit „✓ Gegessen“ für Gerichte aus dem Wochenplan (dafür behält die App
  jetzt auch `recipe_item`; ältere Exportdateien zeigen einen Hinweis). Entfernen ohne zweites Tippen.
- Nach jedem Eintragen und Entfernen erscheint „Rückgängig“ in der Meldung oben (6 Sekunden; `toast(text, false, undo)`).
- Scanner & Tracken: oben „Schnell eintragen“ mit Mahlzeit, Favoriten (Tippen = übliche Menge, lange drücken = Menge
  ändern) und Freitext (auch per Diktat; „Erkennen“ zeigt Lebensmittel und Mengen zum Bestätigen, Unsicheres orange).
  Suche mit „Mehrere auswählen“ (gemeinsam eintragen). Beim Tracken Mengen-Knöpfe 50/100/150/200, ±10 bzw. ½/1/2
  Portionen; ein gewähltes Lebensmittel startet mit seiner üblichen Menge. Die Suche steht jetzt vor dem Scanner.
- **Fasttracking am Handy** (`fastdata.js`, mit Tests; Ansicht `fast-entry`): Nährwerte für den ganzen Tag
  (`nutrition_day_entry`/`nutrition_day_value`) oder an einer Mahlzeit (`meal_value`) eintragen, ändern oder
  entfernen – Speichern ersetzt alle Werte des Ziels wie am PC; Werte vom PC werden mit `deleted_record` gelöscht.
  Ablage „fast“, gesendet mit „Lebensmittel senden“ (eine Mahlzeit, die nur Werte hat, geht mit). `pcdb.makeDb`
  führt `phone.fast` mit den Tabellen vom PC zusammen.
- Tests: `node --test *.test.mjs` (129 bestanden, neu `fastdata.test.mjs`); Ansichten mit einer Handy-Datei im
  iPhone-13-Format durchgespielt (Playwright).

## Version 1.56.0 (19.11.2026): Griffkraft im Quick Fill, „Importieren“ mit einem Tipp (PC 1.0.155)

- Quick Fill („Werte nachtragen“, `extras.js`): Griffkraft links und rechts nach dem Rhythmus aus Settings → Quick Fill
  am PC (`D.quickFill.parseGripRule`/`missingGrip`/`gripInputError`; beide Hände oder keine; „überspringen“ wie am PC
  als `due` mit Kennung `grip`). Gespeichert mit `logsdata.saveGrip` (Prüfung wie `repo::grip`: 1–150 kg je Hand,
  eine Nachkommastelle; Geschlecht, Alter und Größe aus dem Profil, Messhand und Methode aus der letzten Messung; gibt
  es für den Tag schon eine Messung, wird sie mit gleicher ID ersetzt). Ablage „logs“ (Teil `grip`), gesendet als
  `grip_strength_measurement` mit „Körperwerte senden“; `pcdb.makeDb` liefert `db.grip` (PC + Handy, je Tag eine),
  Insights und Overview-Erinnerung lesen daraus.
- Overview: Zeile „Daten vom PC · Stand …“ mit **Importieren** – ein Tipp öffnet die Dateiauswahl (Safari erlaubt keinen
  eigenen Zugriff auf iCloud Drive/Google Drive). Ab 3 Stunden Alter orange mit Hinweis (der PC legt im Betrieb alle
  2 Stunden eine neue Handy-Datei ab). Beim Laden prüft `C.importCheck`: ältere Datei als der geladene Stand → nicht
  übernommen (Meldung), gleicher Stand → nur Hinweis, sonst übernommen (Meldung mit Stand).
- Tests: `node --test *.test.mjs` (132 bestanden; neu Griffkraft in `logsdata.test.mjs`, `importCheck` in
  `core.test.mjs`).

## Version 1.58.0 (19.11.2026): Open Food Facts am Handy, Suche über dem Freitext (PC 1.0.158)

- **Open Food Facts** (`off.js` reine Logik mit Tests, `offui.js` Oberfläche): Import/Export → Karte „Open Food Facts“
  lädt einmal je Gerät `off/off-de-at.tsv.gz` (≈ 10 MB, entpackt mit `DecompressionStream`, ab iOS 16.4) und speichert
  den Text in „global:off“ (≈ 23 MB, für alle Konten), Kennung „global:offInfo“. Die Datei liegt nur auf GitHub Pages
  (`app/off/`), nicht im PC-Repository; Skript 46 erzeugt sie aus dem Katalog von Skript 56.
- Beim ersten Suchen in der Sitzung wird die Liste gelesen und geprüft wie am PC (`core/src/off.rs`: gültiger
  Strichcode, Pflichtwerte, Grenzen, gesättigte ≤ Fett, Zucker ≤ KH, Makros ≤ 100,5 g, kcal höchstens 15 % bzw.
  20 kcal neben der Rechnung aus den Makros) – im Gerät des Nutzers 241.503 Produkte wie am PC.
- Lebensmittel suchen: unter eigenen Lebensmitteln und BLS stehen Treffer aus Open Food Facts (Marke, Packung, EAN,
  kcal ↔ Makros); schon übernommene (gleicher Strichcode) fehlen. Tippen öffnet das Formular „Neues Lebensmittel“
  mit allen Werten – bearbeiten, dann „Als Lebensmittel speichern“ (Strichcode wird zugeordnet, Notiz mit Quelle).
- Etikett-Scan: unbekannter Strichcode, der in Open Food Facts steht → Formular mit dessen Werten statt der
  erkannten (ist die Liste noch nicht gelesen, wird nachgeladen und nur ersetzt, solange das Formular unverändert ist).
- Nutrition → Lebensmittel: „Lebensmittel suchen“ steht über der neuen Karte „Freitext“ (vorher in „Schnell
  eintragen“); „Schnell eintragen“ behält Mahlzeit und Favoriten.
- Tests: `node --test *.test.mjs` (135 bestanden, neu `off.test.mjs`); Ablauf mit dem echten Katalog im Testbrowser
  durchgespielt (Download, Suche „skyr milbona“, Formular, Ändern, Speichern, Treffer danach als eigenes Lebensmittel).

## Version 1.59.0 (20.11.2026): Lebensmittelsuche oben, Menüleiste beim Tippen verborgen

- Antippen von „Lebensmittel suchen“ bzw. „Zutat hinzufügen“ schiebt die Karte ganz nach oben unter den Kopf
  (`app.js` focusin, `body.is-searching`: unten 100vh Raum, solange gesucht wird) – mehr Platz für die Treffer.
- Solange ein Eingabefeld den Fokus hat (`body.is-typing`), ist die untere Menüleiste ausgeblendet; zusätzlich
  `interactive-widget=resizes-visual` im Viewport, damit Android feste Leisten nicht über die Tastatur schiebt.
  Der Pausentimer (`.rest`) bleibt sichtbar.
- Im Testbrowser geprüft (390 × 844): Karte nach dem Fokus bei 82 px (Kopf 74 px), Leiste `display: none`,
  nach dem Verlassen wieder sichtbar.

## Version 1.60.0 (20.11.2026): Meine Gyms

- Training → neuer Reiter „Meine Gyms“ (statt „Check-Ins“): mehrere Studios mit Name, Anschrift, Kontakt,
  Mitgliedsnummer, Website und Foto (aufnehmen oder wählen, verkleinert, als Miniatur). Je Studio eine
  Maschinenliste mit Studionummer (je Gym eindeutig) und Notiz; Maschinen über die Suche aufnehmen bzw. mit ✕ entfernen.
- Referenz-Studio „dasGym Wien“ ist immer da: vom PC (ab 1.0.159) oder – solange der PC es nicht liefert, z. B. bei
  Konten aus dem Startpaket – am Handy aus den dasGym-Nummern der Master-Maschinen. Feste IDs wie am PC
  (`stableId` = SHA-256 → UUID v8, `gymsdata.js`), damit Handy und PC dasselbe Studio bzw. denselben Eintrag meinen.
  Bei einer Änderung geht das Studio mit an den PC; eine entfernte Maschine bekommt einen Löschvermerk und kommt
  nicht wieder (am PC ebenso, `gym::ensure_reference`).
- Training → Einheiten: Auswahl „Gym“ vor dem Knopf, der jetzt „Freies Training“ heißt. In der Übungsauswahl stehen
  nur die Maschinen des aktiven Gyms mit dessen Nummer; „Alle Maschinen zeigen“ schaltet die übrigen zu.
- Check-Ins liegen jetzt unter Body & Longevity (Reiter „Erfassen“ | „Check-Ins“, wie am PC); Erinnerung,
  Offene Daten und Sprünge führen dorthin.
- Abgleich: Tabellen `gym` und `gym_machine` (Schema 65) in `pcdb.js` (KEEP_TABLES), Rückgabedatei
  (`gymTables`), „Ganzes Konto an den PC“ und Offene Daten (`pending.js`).
- Tests: `node --test *.test.mjs` (138 bestanden, neu `gymsdata.test.mjs`); im Testbrowser (iPhone 13) Liste,
  Referenz-Studio, neues Gym, Maschine aufnehmen, Gymauswahl, gefilterte Übungsauswahl und Body → Check-Ins geprüft.

## Version 1.61.0 (20.11.2026): Studio-Pakete

- Training → Meine Gyms → „Studio-Pakete“: Liste aus `studios/index.json` (wie `pakete/index.json` bei den
  Herstellerpaketen) mit „Installieren“/„Aktualisieren“, außerdem „Paketdatei wählen …“.
- `gymsdata.js` `parsePackage`/`installPackage`/`describeInstall` mit denselben Regeln wie `gym::install_package` am PC:
  Format `lifespan-studio` Version 1, Paket-ID nur a–z, 0–9, „-“; Gym-ID fest `stableId("gym:<id>")` (das Paket
  `dasgym-wien` landet im Referenz-Studio); Maschinen ergänzen, geänderte Nummern aktualisieren; Mitgliedsnummer,
  Kontakt, Foto und Notizen bleiben; Maschinen, die in der eigenen Datenbank fehlen, werden genannt.
- `studios/dasgym-wien.json`: Export vom PC (Meine Gyms → „Als Studio-Paket exportieren“), ohne die eigene
  App-Maschine „Cybex Bauchmaschine“ (UUID-ID, nur in der Datenbank des Nutzers); 187 Maschinen.
  Konten nur aus dem Startpaket (Stand 16.11.) kennen 40 neuere Master-Maschinen noch nicht – das Startpaket
  muss dafür neu erzeugt werden (`scripts\tools\handy\startpaket-erzeugen.py`).
- Website: neue Seite `studios.html`, verlinkt auf der Startseite (Maschinen-Kachel, Download-Bereich).
- Tests: `node --test *.test.mjs` (140 bestanden); im Testbrowser Installieren aus der Liste geprüft.

## Version 1.62.0 (20.11.2026): Gym-Kontakt und Foto-Ausschnitt

- Meine Gyms: neue Felder Telefon, E-Mail und Social Media (Spalten `phone`, `email`, `social`, Schema 66) –
  in der Ansicht als Link (tel:, mailto:, Adresse); „@name“ bleibt Text. Prüfregeln wie am PC. Gehen nicht in
  Studio-Pakete.
- Foto: nach der Auswahl öffnet sich `photocrop.js` – quadratischer Ausschnitt, mit dem Finger verschieben,
  mit dem Regler vergrößern; gespeichert wird ein JPEG bis 800 × 800 px (höchstens 550.000 Zeichen).
  „Ausschnitt ändern“ für ein vorhandenes Foto. Gleiche Rechnung wie `src/domain/photoCrop.ts` am PC.
- Tests: `node --test *.test.mjs` (142 bestanden, neu `photocrop.test.mjs`); im Testbrowser Gym mit Kontakt
  und zugeschnittenem Foto angelegt.

## Version 1.63.0 (20.11.2026): Intelligente Suche, Plan-Symbole, Aktionen als Symbol

- Übungsauswahl: `C.search(…, { smart: PDOM.smartFilter })` hängt an die direkten Treffer Übersetzungen
  (Brustpresse ↔ Chest Press), andere Schreibweisen (Latpulldown ↔ Lat Pull Down), „Ähnlich“ (verwandte
  Bewegungen) und – nur ohne direkte Treffer – Tippfehler an. Regeln und Wörterbuch: `src/domain/smartSearch.ts`
  (über pcdomain.js wie am PC).
- Training → Pläne: Symbol je Plan (eigene Silhouetten, `src/domain/planIcons.ts`): automatisch nach dem Namen
  (OK/Upper → Oberkörper, UK/Legs → Unterkörper, GK/Fullbody → Ganzkörper, Arme, Brust, Rücken, Schulter,
  Bauch/Core, Laufen, Rad, Rudern, Schwimmen, HYROX, Mobility, Erholung, Kampfsport, Klettern/Wandern, Ballsport)
  oder im Plan-Editor gewählt (Spalte `training_plan.icon`, Schema 67).
- Bearbeiten, Kopieren, Löschen bei Plänen nur als Symbol (Text als Hinweis/für Vorleseprogramme).
- Einheiten-Liste: „♥ HF“ statt „♥ Puls“, „Open“ statt „Öffnen“.
- Bildausschnitt auch für Check-In-Fotos (hochkant 3 : 4 wie die Kacheln) und Sportart-Bilder (8 : 5):
  `photocrop.js` mit `aspect` und `blob: true` (Ausschnitt als JPEG-Datei bis 2000 bzw. 1200 px, danach die
  bisherige Verkleinerung). Fotos kommen wie bisher aus der Kamera oder der Fotomediathek.
- Settings → Profil: Profilbild aufnehmen oder aus der Mediathek wählen (quadratischer Ausschnitt, 512 px);
  Spalte `profile.photo` (Schema 68), geht wie das Profil mit „An den PC senden“ an den PC.

## Version 1.64.0 (20.11.2026): Zusatzinfos hinter dem Info-Symbol, Einleitung über „Pro“

- Kleingedrucktes einer Karte (`.card__note`, Blöcke mit `.card-info`) liegt hinter einem ⓘ neben der Überschrift;
  Antippen klappt die Texte an Ort und Stelle auf (`infonotes.js`, gleiche Regeln wie am PC `src/ui/cardInfo.ts`).
  Sichtbar bleiben `.card__note--keep` (echte Werte, eigene Notizen) und Hinweise mit Eingabefeldern.
- Overview → Ernährung: Makroziele und Protein-Vorschläge nur noch im ⓘ; „Energie: noch … kcal“ bleibt und ist
  orange, wenn mehr gegessen als der Tagesbedarf.
- Die Figur „Pro“ oben rechts ist ein Knopf: Antippen zeigt bzw. verbirgt die Einleitung zur Seite (`PAGE_INTROS`).

## Version 1.68.1 (20.11.2026): Datei „Körperwerte“ nimmt Verweise mit

- Fehler am PC behoben: „Übungen, Eintrag 1: verweist auf einen Eintrag, der in der Datei fehlt“. Die Datei
  „Körperwerte“ enthält Änderungen an Übungen, Plänen, Gyms usw.; der PC prüft beim Import, dass jeder Verweis in der
  Datei steht. `trainingdata.js` `withReferences` (Liste `TRAIN_REFERENCES` nach den Fremdschlüsseln des PC-Schemas)
  ergänzt beim Senden die verwiesenen Zeilen (Maschine, Sportart, Gym, Plan, Plantag, Übung … auch über mehrere Stufen)
  aus dem Stand des Handys – wie die Trainingsdatei ihre Maschinen mitnimmt.
- Eine schon erzeugte fehlerhafte Datei: am Handy unter „An den PC senden“ → „Alle … erneut senden“ neu erzeugen.

## Version 1.68.0 (20.11.2026): ein Gesamtpaket mit allen Maschinenbildern

- Statt Herstellerpaketen ein Paket „Maschinenbilder“ (`key` `maschinenbilder`) mit allen Bildern jeder Maschine wie am
  PC hinterlegt (5.550 Bilder; Reihenfolge wie `bilder` in `maschinen_master.json`, eigenes Foto aus
  `machine.own_photo` zuerst, eigene Fotos im Ordner „Eigene“ sind mit `own` markiert). Bild-Feld `i` (0 = Hauptbild).
  Teile bis 3,5 MB (bis 26.11.2026: 8 MB; Claude lädt im Browser höchstens 3,8 MB je Datei hoch) (`Maschinenbilder.json`, `Maschinenbilder-2.json` …), `index.json` mit `images`, `machines`, `files`.
  Erzeuger: `scripts/tools/handy/bilderpakete-erzeugen.cmd` (liest eigene Fotos mit `eigene-fotos.mjs` über
  `node:sqlite`, nur lesend; schreibt die Teile sofort, Kopfzahlen werden am Ende eingesetzt).
- Handy: IndexedDB `lifespan-bilder` Version 2 (frühere Herstellerpakete werden verworfen); Schlüssel = Maschinen-ID
  (Hauptbild) bzw. `<ID>#<n>`. „Alle Maschinenbilder laden“ lädt alle Teile, „Laden fortsetzen“ nach Abbruch.
  Maschinenansicht und Datenbank-Detail zeigen „n Bilder“; Antippen öffnet die Galerie (`openGallery`: Wischen,
  ‹ ›, Pfeiltasten, Zähler, Antippen des Bilds = weiter). Auswahl „Für meine Gyms“ entfällt.
- Website `bilder.html` heißt jetzt „Maschinenbilder“ (ein Eintrag mit Download je Teil).

## Version 1.67.0 (20.11.2026): Maschinenbilder als Bilderpakete von der Website

- Bilderpakete (`lifespan-os-bilderpaket`, je Hersteller-Ordner des Maschinen-Ordners, je Maschine ein Bild: das erste
  lesbare aus `bilder`, lange Seite 800 px, JPEG 72, Transparenz auf Weiß) erzeugt der PC mit
  `scripts/tools/handy/bilderpakete-erzeugen.cmd` nach `mobile/bilder/` (+ `index.json`, Format
  `lifespan-os-bilderpaketliste`); über 8 MB in Teile geteilt (`Panatta.json`, `Panatta-2.json` …). Nicht versioniert
  (`.gitignore`), nur auf GitHub Pages unter `app/bilder/`; Website-Seite `bilder.html` (Liste mit Download je Teil).
- Handy `machineimages.js`: Import/Export → Maschinenbilder (Liste von `bilder/index.json`, „Für meine Gyms laden“ =
  Hersteller der Maschinen in den eigenen Gyms, „Alle laden“, je Paket Laden/Aktualisieren/Entfernen, Paketdatei
  wählen). Speicher: eigene IndexedDB `lifespan-bilder` (Bilder als Blob je Maschinen-ID, Paketstand mit erledigten
  Teilen) – für alle Konten, nicht im Konto-Export, nie an den PC. Der Service Worker legt `bilder/` nicht in seinen
  Speicher.
- Anzeige: Platzhalter `<img data-mimg>` (`thumb(id)`), gefüllt nach jedem Zeichnen (MutationObserver in app.js):
  Maschinensuche (Treffer), Training (Kopf der Übung), Maschinenansicht, Training → Datenbank (Liste und Detail mit
  großem Bild), Verlauf (eigenes Foto geht vor). Antippen von Detailbild bzw. Verlauf-Bild = Großansicht.

## Version 1.66.0 (20.11.2026): Overview ohne Import-/Sende-Karten, Tag per Wischen

- Overview: „Daten vom PC / Importieren“, „An den PC senden“ und die Tageswahl (Datum mit Pfeilen) sind weg. Import
  und Senden bleiben unter Import/Export.
- Tag wechseln per Wischen (`dayswipe.js`, generisch über `main[data-day-swipe]`): nach links = nächster Tag, nach
  rechts = voriger Tag, nie in die Zukunft (federt zurück). Die Scrollhöhe bleibt erhalten. Kein Wischen in
  Eingabefeldern, waagrecht scrollbaren Bereichen, mit `data-no-swipe` und am Bildschirmrand. Ist ein früherer Tag
  gewählt, steht im Kopf „Heute“ als Knopf (`ov-today`) vor dem Datum.

## Version 1.65.0 (20.11.2026): Gym an Einheiten, sortierbare Liste, Jahresübersicht, Bild im Verlauf

- Einheit und Plan haben ein Gym (Schema 69, `gym_id`): im Training oben „Gym“ wählbar (auch beim Bearbeiten und
  Nachtragen), im Plan-Editor „Gym“ (optional). Neues Training: Gym des Plans, sonst das aktive Gym; die
  Maschinensuche zeigt die Maschinen des Gyms der Einheit. Die Rückgabedatei nimmt die verwiesenen Gyms mit.
- Training → Einheiten: Gym je Einheit, Sortieren nach Datum, Einheit, Gym, Übungen, Arbeitssätze, Volumen oder Dauer
  (Regeln `src/domain/workoutList.ts` über pcdomain.js), die neuesten 20 sichtbar, der Rest im Rollbereich
  (`data-limit-rows`).
- Training → Auswertung: Jahresübersicht oben (wie am PC, `src/domain/yearReview.ts`), „Trainingsvolumen je Woche“
  von den Einheiten hierher verschoben, seit 1.417.0 im Wochenblick.
- Training → Verlauf: Bild der Übung (eigenes Maschinenfoto bzw. eigenes Sportbild), Antippen = Großansicht.
- Fehler behoben: Abhaken des letzten Satzes einer Übung rief das seit 1.40.0 entfernte `resetZoom()` auf
  (Fehlermeldung im Hintergrund, Anzeige war trotzdem richtig).

## Version 1.69.0 (20.11.2026): Bilder in der Suche, Koffein im Overview, HRT-Formular

- Suche „Übung hinzufügen“ und Gym → „Maschine hinzufügen“: Treffer mit Miniaturbild der Maschine (Lupe unten rechts).
  Antippen des Bildes öffnet die Großansicht, ohne die Maschine auszuwählen (`machineimages.js` `thumbButton`, im
  Treffer als `<span data-act="mimg-show">`; die Klick-Verteilung nimmt das innerste `data-act`). Freie Übungen mit
  Maschine zeigen deren Bild.
- Meine Gyms → Gym → Maschinen: Bild rechts vor dem ✕, Antippen vergrößert (`.gym-row__img`).
- Overview: neue Kachel „Koffein“ (Kennzahlen und Zeitstrahl wie im Koffein-Widget); am heutigen Tag zeigt eine
  senkrechte Linie den Stand jetzt mit Wert (`icoach.js` `overviewCaffeine`, `overview.js` `minutesSince`). Die Kachel
  wird jede Minute nachgezogen, ohne die Seite neu zu zeichnen.
- Superhuman → HRT → Hormongabe erfassen: Felder nebeneinander (`.lab-row__grid`) stehen auf gleicher Höhe – ein
  Hinweis unter nur einem Feld oder eine zweizeilige Bezeichnung verschiebt das Nachbarfeld nicht mehr (Subgrid).

## Version 1.70.0 (20.11.2026): Hauptmuskel = 100 %

- Muskelfokus zählt neu (wie am PC 1.0.160, Festlegung des Nutzers): Der Hauptmuskel einer Übung zählt einen vollen
  Satz, alle anderen Muskeln im Verhältnis dazu. Hauptmuskel ist der größte Muskelteil – außer seine Muskelgruppe ist
  nicht die stärkste, dann zählt die Summe der stärksten Gruppe als 100 % (z. B. Beinpresse: Quadrizeps 52 % statt
  Gesäß 24 %). Regel `focusReference`/`relativeFocus` in `src/domain/muscleMap.ts`, am Handy über `pcdomain.js`
  (`pcdomain-erzeugen.cmd`) – Körperkarte und Info-Symbol rechnen damit.
- Info-Symbol „Muskelverteilung“: je Muskel der neue Wert, dahinter „(Anteil … %)“ wie eingetragen; Gruppenkopf zeigt
  den Anteil. `focusinfo.js` `grouped` liefert `relative`.

## Version 1.70.1 (20.11.2026): nach dem Eintragen bei der Mahlzeit bleiben

- Wunsch des Nutzers: Wer im Tagebuch „+ Lebensmittel eintragen“ (oder „Schnell erfassen“ → Mahlzeit) antippt und ein
  Lebensmittel oder Gericht einträgt, landet danach wieder bei dieser Mahlzeit statt am Seitenanfang. `food.js` `track`
  merkt sich die Mahlzeit (`S.diaryFocus`), `go()` springt nach dem Zeichnen zur `.meal-slot[data-meal-key]`
  (unter den Kopf, `scroll-padding-top`).
- Die Mahlzeit ist danach aufgeklappt, damit der neue Eintrag zu sehen ist – auch bei „Wie gestern“, Vorschlägen und
  Planeinträgen direkt im Tagebuch (`diary.js` `quickAdd`, Ansicht bleibt dort ohnehin stehen).

## Version 1.71.0 (20.11.2026): Muskel-Körperkarte in der Einheit

- Wunsch des Nutzers: Unter „+ Übung oder Maschine hinzufügen“ steht in jeder Einheit (laufend, Bearbeiten,
  Nachtragen) die Muskel-Körperkarte dieser Einheit – wie am PC 1.0.161. Laufendes Training: nur abgehakte Sätze, die
  Karte füllt sich mit jedem erledigten Satz; Bearbeiten/Nachtragen: alle Sätze mit Werten.
- Rechnung `muscleMapForOpenWorkout` aus `src/domain/muscleMap.ts` über `pcdomain.js` (`muscleMapAll`), Darstellung
  relativ zum meistbelasteten Muskel der Einheit; Muskel antippen zeigt Sätze und Volumen (`wo-muscle`).
- `trainingstats.js` `workoutBodyMapHtml`, eingebunden in `viewWorkout` (app.js). Im Testbrowser (iPhone 13) geprüft:
  freies Training, Brustpresse, ein Satz abgehakt → Brust, vordere Schulter und Trizeps eingefärbt.

## Version 1.72.0 (20.11.2026): Aufgeräumter („cleaner“)

- Weniger Reiter: Training in fünf Gruppen (Einheiten, Pläne, Auswertung, Cardio & NEAT, Datenbank), Gruppen mit
  mehreren Unterseiten bekommen einen Umschalter darunter; die zuletzt gewählte Unterseite bleibt je Gruppe gemerkt
  (`TRAINING_GROUPS`, Aktion `train-group`). Am PC 1.0.162 genauso, zusätzlich Ernährung.
- Kleingedrucktes (Erklärsätze unter Karten) liegt hinter dem ⓘ neben der Überschrift (`card-info`), Werte und
  Leerhinweise bleiben sichtbar.
- Untere Leiste: Schnell-Eintragen (+) und Unterseiten-Knopf sitzen in der Leiste statt darüber (`tabbar--inline`);
  Meldungen („Eingetragen · Rückgängig“) erscheinen kompakt über der Leiste statt oben.
- Stil-Durchgang (iPhone 13 und iPhone SE, alle Bereiche): „Wie letzten …“ und Vorschläge im Tagebuch sowie der
  Profilbild-Knopf ragten über den Kartenrand – brechen jetzt um.

## Version 1.73.0 (20.11.2026): Körperkarte in abgeschlossenen Einheiten, Karte vergrößern

- Wunsch des Nutzers: Die Muskel-Körperkarte steht jetzt auch in jeder abgeschlossenen Einheit (Detailansicht, vor
  „Training bearbeiten“) – wie am PC. Gezählt werden alle Arbeitssätze mit Werten (`workoutBodyMapHtml(w, rows,
{ finished: true })`).
- Lupe oben rechts an jeder Körperkarte (Overview, Einheit, Auswertung) öffnet sie bildschirmfüllend (`mapzoom.js`):
  zwei Finger oder Doppeltippen zoomen, − / + bis 400 %, Muskel antippen zeigt Sätze und Volumen. Die Ansicht liegt
  direkt im Body, damit das Neuzeichnen der Seite sie nicht schließt.
- Angetippter Muskel ohne Belastung nur noch als Umriss (vorher blaue Füllung, sah aus wie ein Wert – Nutzer hielt
  den mittleren Trapez bei 3025 Butterfly Reverse für belastet, obwohl noch kein Satz abgehakt war). Auswahl gilt je
  Einheit (`S.woMuscleFor`). Geprüft: ein abgehakter Satz an 3025 Butterfly Reverse → hintere Schulter 100 %.

## Version 1.74.0 (21.11.2026): app.js aufgeteilt, Training → Datenbank anpassbar

- Technische Pflege (Wunsch des Nutzers): `app.js` (142 KB, fast 3.000 Zeilen) ist auf elf Module verteilt (Tabelle
  oben), app.js selbst hat noch ~19 KB. Zerlegt per Skript entlang der Funktionen, Importe aus der ESLint-Prüfung
  `no-undef` ergänzt, keine Zuweisung an importierte Bindungen (`no-import-assign`). `render` liegt als Hook in
  appbase.js (`setRender`), damit kein Modul die Einstiegsdatei importiert (die lädt mit `?v=` und würde sonst doppelt
  laufen). Geprüft: alte und neue Fassung im Testbrowser mit denselben Klickfolgen – 40 Momentaufnahmen (alle
  Bereiche, Senden, Offene Daten, Hilfe, Pläne, Detail, Übungsauswahl, Training, Abschluss, Settings) im HTML
  gleich, dazu Abhaken → Pausentimer → Training beenden, Tagebuch eintragen, Körperkarte mit Zoom.
- Nebenbei behoben: Import/Export rief `arrangeCards` ohne Import auf (Fehler wurde still abgefangen) – die eigene
  Anordnung dieser Seite greift jetzt.
- Training → Datenbank: Übungs-, Maschinen- und Sportarten-Datenbank lassen sich auf- und zuklappen (Zustand auf
  diesem Handy, wie die Overview-Karten) und über das Raster-Symbol neben dem Umschalter neu anordnen bzw.
  ausblenden (`ui.training_db_layout` wie am PC, geht mit „An den PC senden“ zurück).
- „Auswertung anpassen“ steht in der Zeile des Umschalters Auswertung/Verlauf (`.subtabs-row`), Abstand zum Inhalt
  wie überall 14 px.

## Version 1.82.0 (21.11.2026): Zutrittscode mit Vorder- und Rückseite

- Wunsch des Nutzers: je Gym zwei Bilder – Vorderseite (z. B. Mitgliedskarte) und Rückseite (z. B. Barcode), jeweils
  per Kamera oder Bild, mit Ausschnitt, „Ausschnitt“ und „Entfernen“ je Seite. Angezeigt wird die Vorderseite;
  Antippen dreht die Karte um (3-D-Drehung, ohne Neuzeichnen), „Vergrößern“ zeigt die sichtbare Seite mit
  „Umdrehen“ in der Leiste (`mapzoom.js` `openImageZoom(…, { back, startBack })`). Im Training zeigt „Zutrittscode“
  die Vorderseite mit „Umdrehen“.
- Neue Spalte `access_code_back` (PC 1.0.168, Migration 0071) in `GYM_COLUMNS`, Prüfung wie `access_code`,
  `G.setAccessCode(…, side)`, `G.accessCodeImages` (ohne Vorderseite gilt die Rückseite als einziges Bild).

## Version 1.81.0 (21.11.2026): drei weitere Protocols

- Wunsch des Nutzers: Body & Longevity → Protocols um drei Bücher erweitert (wie PC 1.0.167, Inhalte in
  `src/domain/protocols.ts`, am Handy über `pcdomain.js` `D.protocols`): Hubert Trübel „Longevity – Die
  Anti-Bullshit-Formel“, Limmroth/Wirtz „Der Longevity-Kompass“ und Nakagawa „Augen-Yoga“ – jeweils mit
  Tagesablauf, Leitwerten, Abschnitten, Stufen, Start zum Abhaken, Einordnung und Vorsicht.

## Version 1.80.0 (21.11.2026): Zutrittscode – Ausschnitt wählen und im Training öffnen

- Wunsch des Nutzers: Beim Hinterlegen des Zutrittscodes (Kamera oder Bild) öffnet sich zuerst „Ausschnitt für den
  Zutrittscode“ mit den Rahmen Ganzes Bild (vorgewählt), Barcode (3 : 1), Karte (85,6 × 54) und QR-Code (1 : 1);
  verschieben mit dem Finger, vergrößern mit dem Regler. Auch nachträglich: „Ausschnitt ändern“.
  `photocrop.js` kann jetzt Rahmen zur Wahl (`frames`, `frameAspect`; Seitenverhältnis 0 = wie das Bild),
  Rahmenliste `gymsdata.js` `ACCESS_CODE_FRAMES` (wie PC 1.0.166).
- Training: Knopf „Zutrittscode“ neben der Gym-Auswahl vor „Freies Training“ und in der laufenden Einheit (nicht beim
  Nachtragen oder Bearbeiten); öffnet den Code des gewählten Gyms vergrößert (`gymsui.js` `gymCodeButtonHtml`,
  Aktion `gym-code-show`).

## Version 1.79.0 (21.11.2026): Body & Longevity → Protocols

- Wunsch des Nutzers: Reiter „Protocols“ neben dem Überblick, wie am PC 1.0.165 (`protocolsview.js`, Inhalte aus
  `src/domain/protocols.ts` über `pcdomain.js` `D.protocols`). Protokolle Huberman, Attia, Strunz, Sinclair, Greger
  und Darm-Diät mit Kernidee, Tagesablauf, Leitwerten, Abschnitten (aufklappbar), Fundament/Ergänzung/Optional,
  7-Wochen-Start zum Abhaken, Einordnung und Laborwerten; dazu Gemeinsamer Nenner, Widersprüche, Tägliches Dutzend
  (bei Greger, − / + je Gruppe) und Genetik-Grundlagen.
- Fortschritt in der Einstellung `ui.protocols` (neu in `pcsettings.js` `SYNC_KEYS`): geht mit „An den PC senden“ an
  den PC und kommt mit der Exportdatei zurück.

## Version 1.78.0 (21.11.2026): Zutrittscode in Meine Gyms

- Wunsch des Nutzers: je Gym ein Zutrittscode (Barcode bzw. QR-Code) – „Mit Kamera scannen“ (Foto) oder „Bild oder
  Screenshot wählen“. Das Bild wird auf höchstens 1.600 px (längste Seite) als JPEG verkleinert, weißer Grund für
  durchsichtige Screenshots (`gymsui.js` `fileToAccessCode`, `gymsdata.js` `accessCodeSize`, `setAccessCode`).
- Antippen vergrößert den Code bildschirmfüllend auf hellem Grund: zuerst passt das ganze Bild ins Fenster, dann
  zoomen mit zwei Fingern, Doppeltippen oder − / + (`mapzoom.js` `openImageZoom`, gleiche Gesten wie die Körperkarte).
- Spalte `access_code` (PC Schema 70, 1.0.165) geht mit „An den PC senden“ an den PC und kommt mit der Exportdatei
  zurück; Bearbeiten des Gyms behält den Code. Nie in Studio-Paketen.

## Version 1.77.0 (21.11.2026): Body & Longevity → Überblick

- Wunsch des Nutzers: der Longevity-Überblick vom PC (1.0.163) jetzt auch am Handy, als erster Reiter und Standard
  unter Body & Longevity (aus dem Menü öffnet „Body“ den Überblick). Neues Modul `longevityview.js`.
- Kacheln VO2max, Griffkraft, Ruhepuls, HRV (je Mittel der letzten 7 Messtage), Körperfett und Skelettmuskelmasse:
  letzter Wert, Leiste „besser als x %“ gegen Altersnormen, Verlauf seit dem jüngsten Wert, der mindestens 90 Tage
  älter ist, Verlaufslinie über ein Jahr; Quelle und Median hinter „Quelle“. Tippen öffnet den Verlauf der
  Messgröße (Griffkraft: Werte erfassen). Rechnung wie am PC über `pcdomain.js` (`D.longevity`, `D.evaluateGrip`,
  `D.GRIP_NORMS`; `scripts/tools/handy/pcdomain-entry.ts` ergänzt).
- Laborwerte für die Lebensspanne (ApoB, LDL, Lp(a), HbA1c, Glukose, Insulin, hs-CRP, TG, HDL, eGFR, Vitamin D):
  letzter Wert mit Lage zum Referenzbereich und vorherigem Wert; Tippen öffnet den Verlauf unter Health.

## Version 1.76.0 (21.11.2026): Schulter als Sichel in der Muskel-Körperkarte

- Wunsch des Nutzers: Der seitliche Deltakopf ist jetzt eine Sichel entlang der Außenkante der Schulter (vorne und
  hinten), der vordere bzw. hintere Kopf liegt innen daneben. Vorher trennte eine senkrechte Linie nach dem Abstand zur
  Körpermitte (Dreieck-Form). `musclemap/regions.js` neu aus `src/data/muscle-map/*.regions.json` (PC 1.0.164),
  nur die acht Schulterflächen je Modell geändert, Muskel-IDs gleich.

## Version 1.75.0 (21.11.2026): weitere große Dateien aufgeteilt

- `diary.js` (58 KB) → `diary.js` (Tagebuch-Ansichten, 32 KB), `diarysupp.js` (Supplements, Fasttracking),
  `diaryactions.js` (Aktionen, Eingaben). `super.js` (62 KB) → `super.js` (16 KB), `supertabs.js` (HRT,
  Wirkstoffspiegel, Rechner, Checkliste), `superactions.js`. `training.js` (57 KB) → `training.js` (Einheiten, NEAT,
  28 KB), `trainingplans.js` (Pläne), `trainingactions.js`.
- Hauptmodule reichen die verschobenen Exporte weiter (`export { … } from`), andere Module bleiben unverändert.
  Werkzeug `split2.cjs`: Zeilenbereiche je Teil, Importe über ESLint `no-undef`, Prüfung auf Zuweisung an Importe und
  auf Nutzung von Geschwister-Importen beim Laden (zyklische Importe).
- Geprüft im Testbrowser gegen 1.74.0 mit gleichen Klickfolgen: 55 Momentaufnahmen (alle Bereiche, Tagebuch,
  Supplements, alle Training-Reiter, Plan-Editor, Settings …) plus alle sieben Superhuman-Reiter – HTML gleich.

## Version 1.83.0 (21.11.2026): Die Masterclass Blutwerte+

- **iCoach.me → Downloads:** „Die Masterclass Blutwerte+“ (128 Seiten, 8 Teile) ersetzt die Bücher „Blutwerte“ und
  „Blutgruppen“. PDF auf GitHub Pages unter `media/icoach/books/iCoachMe_Die_Masterclass_Blutwerte_Plus.pdf`
  (wie die anderen Bücher mit qpdf AES-256 und Benutzerpasswort verschlüsselt).
- **Ask iCoach.me:** Gruppe „Masterclass Blutwerte+“ aus `icoach/icoachme-faq-blutwerte-plus.json` (545 Fragen, IDs
  P<Teil>-<Nr>, Teil VI = Blutgruppen). Buchliste, Module und `KELL_QUESTION` kommen aus `pcdomain.js` (PC 1.0.169).
- Die alten Dateien `icoachme-faq-blutwerte.json`, `icoachme-faq-blutgruppen.json` und die beiden alten Buch-PDFs
  auf Pages werden nicht mehr verwendet.

## Version 1.84.0 (21.11.2026): Die Masterclass Longevity

- **iCoach.me → Downloads:** drittes Buch „Die Masterclass Longevity“ (das große Handbuch, 579 Seiten, 10 Teile).
  PDF auf GitHub Pages unter `media/icoach/books/iCoachMe_Die_Masterclass_Longevity.pdf` (wie die anderen Bücher mit
  qpdf AES-256 und Benutzerpasswort verschlüsselt).
- **Ask iCoach.me:** Gruppe „Masterclass Longevity“ aus `icoach/icoachme-faq-longevity.json` (835 Fragen, IDs
  L<Teil>-<Nr>). Buchliste und Buchangaben kommen aus `pcdomain.js` (PC 1.0.170).
- Geändert: `icoach.js` (`BOOK_FILES`, `FAQ_FILES`, Einleitungstext), `pcdomain.js` neu erzeugt, `sw.js`.

## Version 1.85.0 (22.11.2026): Cardio in der Muskel-Körperkarte

- Wie PC 1.0.172/1.0.173 (vom Nutzer am PC freigegeben): Cardio zählt als **Satz-Äquivalente** = Minuten × Faktor
  der Zone ÷ Minuten je Satz × Anteil des Muskels (Verteilung je Gerät bzw. Sportart, Obergrenze je Einheit und
  Muskel). Faktoren Zone 1–5: 0,05 · 0,1 · 0,3 · 0,7 · 1,0; unter Zone 1 zählt nicht; 3 Minuten je Satz.
- **Overview → Muskel-Körperkarte** und **Training → Auswertung → Muskel-Körperkarte** (nur „Arbeitssätze“):
  Schalter „Kraft | Kraft + Cardio“ (gilt je Gerät, `localStorage` `lifespan.cardioMap.show`), Cardio-Anteil
  schraffiert (ab 10 % Anteil), Legende „Anteil aus Cardio“, beim Antippen „(davon Cardio …)“, darunter Cardio im
  Zeitraum, Satz-Äquivalente, Minuten je Zone und Herkunft der Intensität.
- Intensität aus dem Ø Puls des Blocks (`workout_set.hr_avg`, jetzt im Satzprotokoll `setLog`) und den
  Herzfrequenz-Zonen (`heartOn`), sonst aus RPE, ohne beides als Zone 2 (geschätzt).
- Einstellungen (Anrechnung, Obergrenze, Minuten je Satz, Faktoren) am PC unter Settings → „Cardio in der
  Körperkarte“ (`ui.cardio_muscles`, kommt mit dem Export).
- Rechnung aus `src/domain/cardioMuscles.ts` über `pcdomain.js` (`D.cardioMuscles`, `pcdomain-entry.ts` ergänzt).
  Neues Modul `cardiomap.js` (in `sw.js` FILES); geändert `overview.js`, `trainingstats.js`, `pcoverview.js`,
  `app.css`, `sw.js`.

## Version 1.86.0 (22.11.2026): Cardio auch in der Einheit und im Zielvolumen

- **Körperkarte der Einheit** (laufendes Training, Nachtragen, abgeschlossene Einheit): Cardio-Blöcke zählen als
  Satz-Äquivalente wie am PC (`draftCardioSets` in `WorkoutBodyMap.tsx`) – laufend nur abgehakte Blöcke, sonst alle
  mit Dauer. Intensität aus RPE bzw. Ø Puls, sonst Zone 2. Schalter „Kraft | Kraft + Cardio“ und Kennzahlen nur, wenn
  die Einheit Cardio enthält (Datenbank wird nur dann aufgebaut). Cardio-Art über `effectiveKind` aus `pcdb.js`.
- **Training → Auswertung → Muskeln unter dem Zielvolumen:** Ist am PC „Auch auf die Wochenziele je Muskel“
  gewählt (`ui.cardio_muscles` `countInTargets`), zählen die Satz-Äquivalente aus Cardio je Woche mit
  (`underTargetMuscles(…, extraSets)` wie `UnderTargetCard.tsx`).
- Geändert: `trainingstats.js`, `sw.js`. Testbrowser: 30 min abgehakt mit RPE 7 = 7,0 Satz-Äquivalente (Zone 4),
  abgeschlossen mit weiteren 15 min RPE 9 = 12,0, Obergrenze-Hinweis, keine Fehler.
- Nachtrag: `MOBILE_VERSION` in `core.js` (Anzeige unter Settings → Hilfe) stand seit 1.82.0 still und zeigt jetzt
  1.86.0. Bei jeder neuen Version zusammen mit `VERSION` in `sw.js` erhöhen.

## Version 1.87.0 (22.11.2026): Schritte direkt eintragen

- Overview: Antippen der Schritte oben im Kopf (`heroSteps`, jetzt ein Knopf) bzw. des Worts „Schritte“ in der Karte
  Alltagsbewegung (`stepGoalBar(…, entryDate)`) öffnet Training → NEAT für den Tag der Overview und springt zum Feld
  „Schritte am Tag“ (`menu-go` mit `data-neat-date` und `data-focus`, `appactions.js`). Wie PC 1.0.173.
- Geändert: `overview.js`, `appactions.js`, `app.css`, `core.js` (`MOBILE_VERSION`), `sw.js`.

## Version 1.88.0 (22.11.2026): Masterclass Blutwerte+ leichter verständlich

- Das Buch „Die Masterclass Blutwerte+“ ist erweitert: 145 statt 128 Seiten, Kästen „Einfach erklärt“ in Teil II und III,
  jede Lexikon-Zeile beginnt mit „Einfach gesagt“, 20 neue Steckbriefe (101). Neues verschlüsseltes PDF unter
  `media/icoach/books/`, neue Fragen-Datei `icoach/icoachme-faq-blutwerte-plus.json` (602 Fragen, Lexikon in A–E, F–L, M–Z).
- Geändert: `pcdomain.js` (Seitenzahl im Buch), `core.js` (`MOBILE_VERSION`), `sw.js`. Wie PC 1.0.173.

## Version 1.89.0 (22.11.2026): Angleichung an den PC, Pakete A und B

Auftrag des Nutzers (22.11. 10:08): Handy an den PC angleichen (alles außer 3D-Karte, Tastenkürzel, Updates,
Systemstatus, Datensicherung, Fehler melden; Polar am Handy vorerst nicht – Polar erlaubt keine Abrufe aus einer
Web-App). Neues Modul `parity.js` für die Bausteine; Rechnung immer aus `pcdomain.js` (Einstieg um 16 Module ergänzt).

- **Superhuman → Wirkstoffspiegel:** Karte „Blutwerte und Hormongabe“ (`labDoseContext`) mit Auswahl der Blutwerte.
- **Superhuman → Zeitachse** (neuer Reiter): Gaben (HRT und Protokoll), ein Laborwert und ein Körperwert im selben
  Zeitraum (90 Tage / 6 Monate / 1 Jahr), SVG-Diagramm.
- **Buch-Symbol am Messwert** (`masterclassLinks`): Body & Longevity → Überblick (Kacheln, Laborwerte), Health →
  Blutabnahmen und Verlauf; öffnet Ask iCoach.me mit dem Suchwort (`openAskSearch` in `icoach.js`).
- **Training → NEAT:** „Schritte über 24 Stunden“ (Stunden / Viertelstunden, `stepsByTime`).
- **Insights:** Ernährung rund ums Training, Supplemente und Schlaf, Koffein und Schlaf, Hormongaben und Erholung
  (nur mit Secret Protocols), Tag und folgende Nacht (Uhr, aus `heart.js`), Blutzucker und Alltag (aus `glucose.js`).
- **Nutrition → Tagebuch:** Blutzucker nach der Mahlzeit im Kopf jeder Mahlzeit mit Uhrzeit (`glucoseMeal`).
- **Settings → Cardio in der Körperkarte:** Anrechnung, Obergrenze, Minuten je Satz, Faktor je Zone, Knopf
  „Standardwerte wiederherstellen“; Schlüssel `ui.cardio_muscles` geht mit „An den PC senden“ zurück
  (`SYNC_KEYS` in `pcsettings.js`).
- Geändert: `parity.js` (neu), `icoach.js`, `longevityview.js`, `health.js`, `super.js`, `supertabs.js`, `training.js`,
  `insightsview.js`, `diary.js`, `settingsview.js`, `heart.js`, `glucose.js`, `pcsettings.js`, `appactions.js`,
  `app.js`, `app.css`, `core.js`, `sw.js`, `pcdomain.js`, `scripts/tools/handy/pcdomain-entry.ts`.

## Version 1.90.0 (22.11.2026): Angleichung an den PC, Paket C (Body & Longevity)

- **Body & Longevity** hat vier neue Reiter wie am PC:
  - **Verlauf:** Messgröße, Zeitraum und Darstellung wählen; Kennzahlen (`historyRange`), Monatsmittel oder
    Gewichtstrend bzw. 7-Punkte-Mittel, Wertetabelle, Knopf zum Eintragen.
  - **Zeiträume vergleichen:** zwei Zeiträume einer Messgröße (`trends.comparePeriods`, Vorgaben wie am PC).
  - **Lebensstil:** Notizen anlegen, ändern, löschen.
  - **Messgrößen:** eigene Messgrößen anlegen, ändern, archivieren; löschen nur ohne Werte.
- Neue Ablage `paritydata.js` (Speicher „parity“) für Tabellen, die am Handy bearbeitet werden
  (`lifestyle_note`, `body_metric`, später `goal`, `meal_plan_entry`). Geht mit „An den PC senden“ zurück,
  Löschungen als `deleted_record`; nach dem nächsten PC-Export räumt `pruneParity` auf.
- Messgrößen-Auswahl mit Gruppen (`<optgroup>`), damit die Namen kurz bleiben.
- Geändert: `paritydata.js` (neu), `bodyparity.js` (neu), `body.js`, `appbase.js`, `app.js`, `appactions.js`,
  `catalogload.js`, `transferview.js`, `app.css`, `core.js`, `sw.js`.

## Version 1.91.0 (22.11.2026): Angleichung an den PC, Paket D (Ziele, Wochen- und Hauptziele)

- **Insights → Ziele** wie am PC (`GoalsCard.tsx`): Ziel anlegen (Übung: geschätztes 1RM oder höchstes Gewicht,
  oder Messgröße), bearbeiten, archivieren, löschen; Fortschrittsbalken mit Meilenstein-Marken, Liste der
  Meilensteine, Verlauf seit Beginn, archivierte ein-/ausblenden. Prüfregeln wie Migration 0063. Ablage in
  `paritydata.js` (Tabelle `goal`).
- **Settings → Wochenziele** jetzt bearbeitbar (`weekGoalsFromInput`, Schlüssel `ui.week_goals`).
- **Settings → Hauptziele** neu: Auswahl der Hauptziele (`ui.main_goals`) und Einwilligung für Empfehlungen
  (`ui.ai_consent`, gleiche Version wie am PC). Im Einwilligungstext heißt es am Handy „nur auf dem jeweiligen
  Gerät (PC oder Handy)“ statt „nur auf diesem PC“.
- Alles geht mit „An den PC senden“ zurück (`SYNC_KEYS` in `pcsettings.js` erweitert).
- Neues Modul `goalsparity.js`; Zielkarte aus `extras.js` dorthin verschoben. Tests `paritydata.test.mjs`.
- Geändert: `goalsparity.js` (neu), `paritydata.test.mjs` (neu), `extras.js`, `insightsview.js`, `settingsview.js`,
  `pcsettings.js`, `overview.js`, `appactions.js`, `app.js`, `app.css`, `core.js`, `sw.js`.

## Version 1.92.0 (22.11.2026): Angleichung an den PC, Paket E (Rückblick, Planen, Duplikate, Suche)

- **Insights → Monats- und Jahresrückblick** wie am PC (`PeriodReviewCard.tsx`): Monat (letzte 24) oder Jahr
  (letzte 5), Kennzahlen mit Vergleich zum Vorzeitraum und Grundlage, Aufteilung nach Wochen bzw. Monaten,
  neue Rekorde, erfasste Tage (`reviewparity.js`). Das PDF folgt mit Paket F.
- **Nutrition → Planen** bearbeitbar (`planparity.js`, wie `MealPlanTab.tsx`): Wochen blättern, Gericht aus
  Vorlagen/Rezepten vom PC einplanen (Mahlzeit, Portionen), entfernen, geplante Nährwerte je Tag, „Auf nächste
  Woche kopieren“, Einkaufsliste mit „In die Zwischenablage“ und „Als To-dos anlegen“. Planeinträge über
  `paritydata.js` (Tabelle `meal_plan_entry`, Prüfregeln wie Migration 0064). `pcdomain.js` neu mit `mealPlan`.
- **Vermutlich doppelt** wie am PC (`duplicates`): Training → Datenbank → Maschinendatenbank (Tippen öffnet die
  Details); Nutrition → Scanner & Tracken unter der Suche (Tippen sucht den Eintrag) und im Formular eines
  Lebensmittels („Gibt es vermutlich schon: …“, aktualisiert beim Tippen).
- **Suche** (`searchview.js`, wie `GlobalSearch.tsx`): im Menü oben und als Lupe im Kopf der Overview. Bereiche und
  Reiter, Übungen (→ Verlauf bzw. Übungsdatenbank), Lebensmittel, Laborwerte, Einheiten, Lebensstil-Notizen,
  Ziele, Termine und Tage („17.11.“, „heute“, „gestern“ → Ernährung, Schlaf, Körperwerte, Alltagsbewegung).
- Geändert: `planparity.js`, `reviewparity.js`, `searchview.js` (neu), `food.js`, `extras.js`, `trainingdb.js`,
  `nav.js`, `appbase.js`, `app.js`, `appactions.js`, `insightsview.js`, `app.css`, `pcdomain.js`, `core.js`, `sw.js`,
  `scripts/tools/handy/pcdomain-entry.ts`.

## Version 1.93.0 (22.11.2026): Angleichung an den PC, Paket F (PDFs, Uhr-Trainings, Erste Schritte)

- **PDFs am Handy** (`pdfparity.js`, Bausteine aus `pcdomain.js`: `report`, `reportPdf`, `reportRanges`,
  `nutritionExport`, `nutritionExportPdf`, `periodReviewPdf`). Ausgabe über „Teilen“, sonst als Link zum Sichern:
  - **Insights → Datenauszug** wie `ReportCard.tsx`: Zeitraum (Schnellwahl 7/30/90 Tage, 12 Monate, letzte
    Woche/letzter Monat), Bereiche, Kennzahlen, Tageswerte, Veränderungen, „PDF erstellen“. Daten wie
    `repo::report::data` (Wasser, Supplements, Griffkraft, Nickerchen, Restdays, Protokoll mit Secret Protocols).
  - **Nutrition → Tagebuch → „Tagebuch exportieren (PDF)“** wie `DiaryExportPanel.tsx` (ohne Wasserzeichen).
  - **Insights → Monats- und Jahresrückblick → „PDF erstellen“**.
- **Health → Heart → Trainings der Uhr → „Ins Training übernehmen“** (`watchparity.js`, wie
  `wearable_adopt.rs`): Cardio-Einheit mit Dauer, Strecke, Ø/max Puls und kcal der Uhr; Übung nach Sportart
  vorgewählt und änderbar. Die Verknüpfung (`wearable_exercise.workout_id`) geht über `paritydata.js` an den PC.
  Hinweis: Die Zeile kommt ohne `raw_json` (wird fürs Handy nicht exportiert) – am PC wird dieses Feld der einen
  Zeile dabei leer; gelesen wird es nirgends.
- **Erste Schritte** für Konten am Handy (`setupparity.js`, wie der Einrichtungs-Assistent am PC): Profil,
  Tagesziele, erste Einheit, erste Mahlzeit, Home-Bildschirm, Konto sichern; automatisch erkannt oder von Hand
  abgehakt; ausblendbar, unter Settings → Hilfe wieder einblendbar. Stand in `S.prefs.setup`.
- Geändert: `pdfparity.js`, `watchparity.js`, `setupparity.js` (neu), `reviewparity.js`, `paritydata.js`,
  `heart.js`, `diary.js`, `insightsview.js`, `homeview.js`, `settingsview.js`, `app.js`, `appactions.js`, `app.css`,
  `pcdomain.js`, `core.js`, `sw.js`, `scripts/tools/handy/pcdomain-entry.ts`.

## Version 1.94.0 (22.11.2026): Offene Daten wischen, Upload in „Werte nachtragen“

- **Import/Export → Offene Daten:** statt „Ansehen · Bearbeiten · Verwerfen“ je Eintrag:
  Antippen zeigt den Eintrag mit „Bearbeiten“, **nach links wischen** verwirft ihn, **nach rechts wischen**
  verwirft die ganze Rubrik (Training, Body & Longevity …) nach einer Rückfrage in der Karte. Neues Modul
  `swiperow.js` (Zeile folgt dem Finger, rot „Verwerfen“ bzw. „Ganze Rubrik“). Für Nutrition verwirft die Rubrik
  auch alle ungesendeten Ernährungseinträge (`nutrition.js` `discardUnsentFood`); Teile, die noch verwendet
  werden, bleiben und werden gemeldet.
- **Werte nachtragen → Heute fällig → „Upload“** (wie am PC 1.0.174): Foto oder PDF der Waagen-Auswertung
  wählen; die Texterkennung liest die Werte (wie „Aus Bild übernehmen“, `body.js` `readScaleFile`) und trägt sie
  in die Felder der heute fälligen Messgrößen ein. Gespeichert wird erst mit „Speichern“.
- Geändert: `swiperow.js` (neu), `transferview.js`, `appactions.js`, `app.js`, `nutrition.js`, `extras.js`,
  `body.js`, `app.css`, `core.js`, `sw.js`.

## Version 1.95.0 (22.11.2026): Layout-Durchgang Handy

Alle Bereiche und Reiter bei iPhone-Breite (390 px) durchgesehen; kein Bereich ist mehr breiter als der Bildschirm.

- **Infotexte hinter ⓘ:** Erklärsätze in Karten (Etikett scannen, Check-In, Zeiträume vergleichen, Lebensstil,
  Messgrößen, Arztbericht, Laborimport, Laborparameter, Wirkstoffrechner, Checkliste Injektion, Meine Gyms,
  Studio-Pakete, NEAT, Trainingspläne) stehen jetzt hinter dem Info-Symbol. Seitentexte über dem Inhalt
  (Checklisten, Sleep, Recovery, Health-Reiter, Superhuman, Insights, iCoach.me, Import/Export, Werte nachtragen,
  Vor dem Senden prüfen) liegen in der Einleitung hinter der Figur im Kopf (`header(title, { intro })`).
- **Spalten und Zeilen:** Mahlzeit-Knöpfe „+ Lebensmittel · Fasttracking“ nebeneinander; Start-Knöpfe unter
  Training → Einheiten als 2×2-Raster; Plan- und Cardio-Auswahl mit Knopf in einer Zeile; Zeiträume im
  Arztbericht und im Datenauszug in gleich breiten Spalten; Messgrößen zweispaltig (Name links, Aktion rechts);
  To-dos mit Titel oben und Tageswahl darunter; Lifespan-Kern-Kacheln mit bündigem Fuß (Masterclass, Quelle);
  Magazin-Karten mit Titelbild neben dem Titel und Text in voller Breite; fehlende Nacht in „Werte nachtragen“
  mit zwei breiten Uhrzeitfeldern.
- **Ausrichtung:** Aufklapp-Pfeil der Karten immer oben rechts; Knöpfe im Kartenkopf bleiben rechts; Felder in
  Rastern nie breiter als ihre Spalte (Cardio in der Körperkarte lief über den Rand); Eingaben ohne Typ und
  Datum-mit-Uhrzeit haben jetzt denselben Rahmen wie alle Felder; Häkchen in Schaltern und Hauptzielen in voller
  Größe; Silbentrennung statt Zeichenbruch in schmalen Kacheln; Links als Knopf ohne Unterstreichung.
- Entfernt: veralteter Hinweis „Datenauszug und Rückblick folgen“ in Insights.
- Geändert: `app.css`, `appbase.js`, `infonotes.js`, `body.js`, `bodyparity.js`, `diary.js`, `extras.js`, `food.js`,
  `gymsui.js`, `health.js`, `icoach.js`, `insightsview.js`, `logs.js`, `reviewparity.js`, `super.js`, `supertabs.js`,
  `todos.js`, `training.js`, `trainingdb.js`, `trainingplans.js`, `transferview.js`, `core.js`, `sw.js`.

## Version 1.96.0 (22.11.2026): Gerät für Cardio-Übungen, Uhrzeit der Mahlzeit für Stacks

- **Supplement-Stack zu einer Mahlzeit:** Wer bei „Einnahme“ eine Mahlzeit wählt, bekommt deren Uhrzeit ins
  Feld „Uhrzeit“ (auch beim Vorschlag für eine neue Einnahme). Ohne eingetragene Uhrzeit gilt beim Speichern die
  der Mahlzeit – wie am PC (1.0.174, auch im Rust-Kern für Einnahmen ohne Uhrzeit).
- **Gerät für Cardio-Übungen:** Im laufenden Training und beim Bearbeiten hat jede Cardio-Übung das Feld
  „Gerät (optional)“. Geräte zur Cardio-Art der Übung (z. B. Rudern → Ruderergometer) stehen oben, je Hersteller
  gruppiert, danach „Weitere Geräte“. Die Körperkarte verteilt die Cardio-Belastung dann nach den Muskelgruppen
  und dem eigenen Muskelfokus des Geräts; ohne Gerät wie bisher nach der Cardio-Art. Das Gerät vom letzten Mal
  wird vorbelegt und geht mit der Rückgabedatei an den PC (`workout_exercise.machine_id`, PC Schema 72; ältere
  PC-Stände ohne die Spalte bekommen die Einheit ohne Gerät).
- Rechnung und Auswahl kommen aus `src/domain/cardioMuscles.ts` und `cardioMachines.ts` (in `pcdomain.js`, neu
  erzeugt).
- Geändert: `app.js`, `cardiomap.js`, `core.js`, `diaryactions.js`, `pcdb.js`, `pcoverview.js`, `pcdomain.js`,
  `supplements.js`, `trainingstats.js`, `workoutview.js`, `sw.js`; Tests `core.test.mjs`, `pcoverview.test.mjs`,
  `supplements.test.mjs`.

## Version 1.97.0 (22.11.2026): Griffkraft in der Tagesbereitschaft

- Ist am Tag eine Griffkraft gemessen, steht sie in der Tagesbereitschaft (Overview): Mittel beider Hände und
  Abweichung in Prozent zu deinem Schnitt der früheren Messungen (letzte 180 Tage, je Tag die letzte Messung, ab
  2 früheren Messungen). Ampel: bis −5 % grün, bis −10 % gelb, darunter rot – zählt in die Gesamteinschätzung.
  Rechnung aus `src/domain/dashboard.ts` (`gripFactor`, in `pcdomain.js`), wie PC 1.0.174.
- Geändert: `overview.js`, `pcdomain.js`, `core.js`, `sw.js`.

## Version 1.98.0 (22.11.2026): Schlagworte, Grünblick, Gerätebild, Skala der Einheitskarte

- **Suche mit Schlagworten:** Eigene Schlagworte der Maschinen (am PC gepflegt, PC Schema 73 `machine.tags`),
  Merkmale, Kategorie, Typ und Notiz werden in der Maschinensuche mitdurchsucht. Die Wörterliste der
  intelligenten Suche ist erweitert (z. B. „Bauch“ → Abdominal, „Latzug“ → Lat Machine, „Hüftstrecker“ → Multi Hip).
- **Grünblick Private Gym** ist mitgeliefert: Es wird einmal angelegt, sobald seine Maschinen im Katalog sind
  (gleiche ID wie am PC, daher nie doppelt; ein gelöschtes kommt nicht wieder). Außerdem steht es in der Liste
  der Studio-Pakete (`studios/gruenblick-private-gym.json`).
- **Gerät bei Cardio:** Unter der Auswahl steht das Bild des Geräts (Antippen = groß), zuletzt verwendete Geräte
  stehen ganz oben („Zuletzt verwendet“).
- **Körperkarte einer Einheit:** Auswahl Standard | Individuell | Relativ (Standard vorgewählt, je Gerät gemerkt).
  Standard und Individuell messen eine Einheit an der halben Wochenskala – eine lockere halbe Stunde Cardio färbt
  sich nicht mehr wie ein hartes Training.
- Geändert: `core.js`, `gymsdata.js`, `gymsui.js`, `trainingstats.js`, `workoutview.js`, `pcdomain.js`, `sw.js`,
  `studios/index.json`, neu `studios/gruenblick-private-gym.json`; Tests `core.test.mjs`, `gymsdata.test.mjs`.

## Version 1.98.1 (22.11.2026): Hinweis, wenn Cardio in der Einheitskarte ausgeblendet ist

- Steht der Schalter auf „Kraft“, zeigt die Körperkarte einer Cardio-Einheit jetzt den Hinweis „Cardio ist
  ausgeblendet – „Kraft + Cardio“ wählen …“ statt „Noch keine Arbeitssätze“ (wie PC 1.0.174, dort ist der Schalter
  jetzt auch in der Einheitskarte). Geändert: `trainingstats.js`, `core.js`, `sw.js`.

## Version 1.98.2 (22.11.2026): ANS-Werte ohne „(optional)“

- ANS-Werte erfassen: Die Felder Ruhepuls, HRV, Atemfrequenz, Ø Schlag-zu-Schlag-Intervall und ANS-Status
  heißen ohne „(optional)“; der Einleitungssatz sagt jetzt „Alle Werte sind freiwillig“ (wie PC 1.0.174).
  Geändert: `logs.js`, `core.js`, `sw.js`.

## Version 1.99.0 (22.11.2026): Datensicherung, Maschinen ohne PC, Zielwerte der Körperkarte

- Import/Export ganz unten: **Datensicherung**. „Sicherung erstellen“ speichert alles, was im aktuellen
  Konto auf dem Handy liegt, als eine Datei („LIFESPAN Sicherung <Name> JJJJ-MM-TT HHMM.json“). Beim
  Wiederherstellen zeigt die App erst eine Übersicht und fragt nach; der bisherige Stand wird gemerkt
  („Wiederherstellung rückgängig machen“). Maschinenbilder gehören nicht dazu (kommen aus den Bilderpaketen).
  Neu: `backup.js` (+ Test), `store.js` (`exportAccount`, `replaceAccount`).
- Konten ohne PC (Startpaket): **„Maschinen aktualisieren“** übernimmt die aktuelle Maschinenliste aus dem
  Startpaket der Website, **„maschinen_master.json importieren“** liest dieselbe Datei wie am PC (gleiche
  Regeln, fehlende Maschinen werden archiviert). Eigene Nummer, Notiz, Schlagworte und Foto bleiben erhalten.
  Neu: `machinesync.js` (+ Test); `transferview.js`.
- Training → Datenbank: **eigene Maschinen** anlegen, bearbeiten, archivieren und (ohne Übungen) löschen;
  bei Maschinen aus der Datenbank pflegst du eigene Nummer, Notiz und Schlagworte. Geht mit der
  Körperwerte-Datei an den PC (Tabelle `machine`). `trainingdata.js`, `trainingdb.js` (+ Test).
- Overview → Körperkarte „Individuell“: **„Zielwerte bearbeiten“** – Erhalt/Aufbau/Maximum je Muskel,
  geprüft wie am PC, gespeichert in `ui.muscle_map` (gilt auch am PC). `overview.js`, `pcsettings.js`.
- Messmethoden: Hinweise sagen nicht mehr „am PC“ (anlegen geht unter Settings → Messmethoden). `logs.js`.
- **Startpaket neu** (für neue Konten ohne PC): Schema 73, 2410 Maschinen (vorher 1589), 56 Lebensmittel,
  212 Übungen, 140 Sportarten. Der Master-Import am Handy übernimmt den Anzeigenamen wie der PC
  (`anzeigename`, sonst Name).
- Geändert außerdem: `app.js`, `appactions.js`, `app.css`, `core.js`, `sw.js`.

## Version 1.100.0 (22.11.2026): Koffein unter Mahlzeiten, Uhrzeit beim Eintragen

- Tagebuch → Mahlzeiten: neue unterste Zeile **„Koffein“** (wie PC 1.0.175). Sie zeigt alle Koffein-Portionen
  des Tages (Handy, Koffein-Widget, PC-Schnellerfassung). Hinzufügen („+ Koffein“, Uhrzeit = jetzt),
  ändern (✎) und entfernen (✕). Portionen aus der PC-Schnellerfassung (mit Supplement-Eintrag) werden
  am PC geändert; Koffein aus Supplementen, Mahlzeiten und Fasttracking steht nur zur Info da.
  Neu: `diarycaffeine.js`; `caffeinedata.js` (`updateIntake`, + Test), `diary.js`, `app.js`, `appactions.js`.
- Lebensmittel eintragen: Bei einer neuen Mahlzeit von heute steht die **aktuelle Uhrzeit** schon im Feld
  und wird ohne Rückfrage übernommen. An anderen Tagen fragt die App wie bisher. `food.js`.
- Geändert außerdem: `core.js`, `sw.js`.

## Version 1.101.0 (22.11.2026): Mahlzeiten als Tagesverlauf, Planen per Ziehen

- Tagebuch → Mahlzeiten zeigt den Tag jetzt als **Tagesverlauf** (Umschalter „Tagesverlauf | Liste“, die
  Liste wie bisher bleibt): Mahlzeiten mit kcal und Balken für Eiweiß, Kohlenhydrate und Fett, dazu
  Koffein, Supplements und Wasser auf einer senkrechten Zeitachse.
- Der orange Knopf lässt sich mit dem Finger an jede Uhrzeit **ziehen** (5-Minuten-Schritte, am Rand
  scrollt die Seite mit): davor = gegessen eintragen, danach = **planen**. Beim Loslassen: Mahlzeit
  wählen, „+ Lebensmittel“ oder „Koffein“.
- **Geplante Mahlzeiten** aus einzelnen Lebensmitteln (wie PC 1.0.175, Tabellen `planned_meal`,
  `planned_meal_item`, Schema 74): zählen nicht zu den gegessenen Nährwerten, bis „✓ Gegessen“ sie
  einträgt (früher gegessen: mit der aktuellen Uhrzeit). Ergänzen, auf die Uhrzeit des Knopfes
  verschieben, löschen. Gehen mit „Lebensmittel senden“ an den PC.
- Neu: `mealtimeline.js`, `plannedmeals.test.mjs`; geändert: `nutrition.js`, `diary.js`, `food.js`,
  `pcdb.js`, `app.js`, `appactions.js`, `app.css`, `core.js`, `sw.js`.

## Version 1.101.1 (22.11.2026): Feinschliff Tagesverlauf

- Stundenmarken stehen nicht mehr unter den Uhrzeiten der Einträge; Koffein aus der PC-Schnellerfassung
  erscheint nicht zusätzlich als Supplement; das Fenster des Knopfes passt in die Achse. `mealtimeline.js`,
  `core.js`, `sw.js`.

## Version 1.102.0 (22.11.2026): Tagesverlauf ab Tageswechsel, Knopf auf jetzt, Geplantes in der Tagessumme

Wie PC 1.0.176 (Wunsch des Nutzers vom 22.11.2026):

- Der Tagesverlauf reicht immer vom Tageswechsel (Settings, z. B. 03:00) bis eine Minute davor am nächsten
  Morgen; Einträge nach Mitternacht stehen am Ende der Achse. `mealtimeline.js`.
- Der Knopf „Eintragen“ steht immer auf der aktuellen Uhrzeit (an anderen Tagen auf derselben Uhrzeit),
  folgt der Uhr und springt nach dem Eintragen oder „Abbrechen“ zurück. Gezogen rastet er minutengenau ein;
  zwischen dicht liegenden Einträgen (z. B. 11:13 und 11:15) bleibt Platz für jede Minute dazwischen.
- Geplante Mahlzeiten stehen in der Tagessumme hellgrau hinter dem Gegessenen (Energie und Protein,
  Kohlenhydrate, Fett), mehrere durch einen dunkleren Strich getrennt. Sie zählen erst nach „Gegessen“.
  `pcview.js`, `pcdomain.js`, `diary.js`, `app.css`.
- Tageswechsel mit Verlauf (`ui.day_start_history`): Eine Änderung gilt ab dem aktuellen Tag, vergangene
  Tage behalten ihren Tageswechsel. Bis zur ersten Änderung gilt die bisherige Einstellung für alle Tage.
  `appday.js`, `core.js`, `settingsview.js`, `pcsettings.js`.

## Version 1.103.0 (22.11.2026): Tagesverlauf in Spalten, Wischen, Zoom, Einheiten-Kalender, FAQ

Wie PC 1.0.177 (Wünsche des Nutzers vom 22.11.2026):

- Tagesverlauf maßstabsgetreu: Überdecken sich Einträge, rückt der spätere mit einer Verbindungslinie in die
  nächste Spalte (der Knopf hat die erste). Beim Ziehen am Bildschirmrand läuft die Seite mit. Zoom mit zwei
  Fingern oder „−“/„+“ (gemerkt auf diesem Handy). Eintrag nach rechts wischen = bearbeiten, nach links =
  löschen mit Rückfrage (Mahlzeiten: nur noch nicht gesendete Lebensmittel; was am PC ist, dort löschen).
  `mealtimeline.js`, `app.css`.
- Training → Einheiten: Ansicht „Liste | Kalender“; Tag antippen zeigt seine Einheiten, leerer Tag:
  „Einheit nachtragen“. `training.js`, `trainingactions.js`.
- Gym-Auswahl ohne Anzahl der Maschinen. `gymsui.js`.
- Maschine in der Übungsauswahl nach links/rechts wischen: ihre Übungen ansehen und eine neue anlegen; die
  Muskelfokusgruppe folgt Schlagwörtern im Namen (z. B. „Wadenheben stehend“, auch aufrecht/gestreckt;
  sitzend auch angewinkelt/abgeknickt/90 Grad). `workoutview.js`, `pcdomain.js`, `focusdata.js`.
- Settings → FAQ mit Suche (gleichbedeutende Wörter, z. B. Gym = Studio, Fitnessstudio …); die Suche zeigt
  passende Antworten direkt. `searchview.js`, `settingsview.js`, `pcdomain.js` (`appFaq`).
- Wochenbericht als PDF mit dem Ernährungstagebuch der Woche (Montag bis Sonntag) im Anhang.
  `weeklyreports.js`, `pdfparity.js`.

## Version 1.104.0 (23.11.2026): Tagesverlauf mit festen Spalten (wie PC 1.0.178)

- Tagesverlauf in festen Spalten: Mahlzeiten | 💊 Supplements | 💧 Wasser | ☕ Koffein. In den drei
  rechten Spalten nur Symbole (Koffein mit mg), nahe Einträge als ein Symbol mit Anzahl. Uhrzeiten stehen in
  den Karten, links an der Achse nur die vollen Stunden. Liegen Mahlzeiten zu dicht, rutscht die spätere mit
  einer Verbindungslinie nach unten. `mealtimeline.js`, `app.css`.
- Symbol antippen: jeder Eintrag einzeln bearbeiten oder löschen (mit Rückfrage), Wasser auch die Uhrzeit
  eines Glases ändern. `mealtimeline.js`, `pcdb.js` (`deleteWaterGlass`, `moveWaterGlass`).
- Knopf als Uhrzeit an der Achse mit Linie über alle Spalten; „＋ Jetzt eintragen“ oben. `mealtimeline.js`.

## Version 1.105.0 (23.11.2026): Schlafzeit im Tagesverlauf ausblenden (wie PC 1.0.179)

- „Tagesverlauf (beta)“: Die Schlafzeit aus dem Schlafprotokoll (Nacht bis zum Morgen, Nacht ab dem Abend)
  wird zu einer schmalen Zeile „☾ Schlaf …“ zusammengeklappt, solange dort nichts eingetragen ist;
  „Einblenden“ zeigt sie für den Tag. `mealtimeline.js` (`sleepFolds`, `axisScale`), `app.css`.
- Settings → Tageswechsel: „Tagesverlauf der Mahlzeiten“ – Optimiert (Schlafdaten, Voreinstellung) oder Alles
  anzeigen; Einstellung `ui.meals_sleep_fold` wird mit dem PC abgeglichen. `settingsview.js`, `pcsettings.js`.
- Stundenmarken verschwinden neben der Uhrzeit des Knopfes (überdeckte „01:00“).

## Version 1.106.0 (23.11.2026): Werte nachtragen – Upload übernimmt alle erkannten Werte (wie PC 1.0.180)

- „Werte nachtragen“ → Upload liest die Waagen-Auswertung jetzt gegen alle Messgrößen (wie Body → „PDF einfügen“):
  Werte der heute fälligen Messgrößen kommen in ihre Felder, alle weiteren erscheinen darunter unter „Weitere Werte
  aus der Datei“ (Häkchen „speichern“, änderbar) und werden mit „Speichern“ als Messung von heute übernommen.
  `extras.js`, `app.css`.

## Version 1.107.0 (23.11.2026): Trainings im Tagesverlauf, Workout-Mahlzeiten (wie PC 1.0.181)

- „Tagesverlauf (beta)“: getrackte Einheiten (Start bis Ende, laufende bis jetzt) und geplante Einheiten aus den
  Terminen der Trainingspläne (mit Uhrzeit) als hellgrauer Balken über alle Spalten; Mahlzeiten, Wasser und Koffein
  lassen sich darin weiter eintragen. Regeln wie am PC aus `pcdomain.js` (`workoutTimeline`).
- Hinweise bei Krafttraining und intensivem Cardio: Pre-Workout (30–90 Minuten vorher Getränk, Shake, Koffein,
  Supplement oder kleine Mahlzeit, bzw. 1–3 Stunden vorher eine Mahlzeit) und Post-Workout (2 Stunden danach,
  Kohlenhydrate ab 40 g und Protein ab 20 g); „＋ Pre-Workout“ setzt den Knopf auf die passende Uhrzeit.
- Zweimal auf eine geplante Einheit tippen: verschieben (Balken ziehen), Dauer (unterer Rand), löschen – nur an
  diesem Tag oder jeden Wochentag; geplante Workout-Mahlzeiten ziehen mit. Einstellungen `ui.training_skips`,
  `ui.training_durations` werden mit dem PC abgeglichen. `mealtimeline.js`, `app.css`, `pcsettings.js`.
- Settings → Mahlzeiten: Pre-, Intra- und Post-Workout stehen immer zur Wahl, Haken = jeden Tag im Tagebuch;
  eigene Mahlzeiten ebenfalls mit Haken (ohne = nur zur Wahl). `settingsview.js`, `nutrition.js`, `pcsettings.js`.
- Spalten des Tagesverlaufs richten sich nach rechts aus und ragen nicht mehr über den Rand (Koffein war abgeschnitten).

## Version 1.108.0 (23.11.2026): Training → Pläne als Kalender (wie PC 1.0.182)

- Training → Pläne: Umschalter „Liste | Kalender“. Der Kalender zeigt alle Termine der Pläne im Monat (Kreis =
  geplant, Punkt = erfasste Einheit). Tag antippen → Termine; Termin antippen → Tag, Uhrzeit, Dauer ändern,
  löschen oder heute starten; bei Wochenterminen „nur dieser Termin“ oder „jeden Wochentag“. „+ Training planen“
  legt einen Kalendertermin an. Neue Datei `plancalendar.js` (in sw.js), `trainingplans.js`, `trainingactions.js`, `app.css`.

## Version 1.109.0 (23.11.2026): Orange Punkte für offene Einträge (wie PC 1.0.183)

- Menü und untere Leiste: Ein oranger Punkt unten rechts zeigt Bereiche, in denen heute noch etwas offen ist
  (Körperwerte, Schlaf, HRV/Ruhepuls, Recovery, Ernährung, Schritte, geplantes Training, To-dos, fällige
  Hormongabe). Antippen führt direkt zum Eintragen (Body → „Werte erfassen“, Training → „Pläne“ bzw. „NEAT“);
  der passende Reiter trägt ebenfalls einen Punkt. „Mehr“ zeigt einen Punkt, wenn ein Bereich außerhalb der
  Leiste offen ist. Der Punkt verschwindet, sobald alles erledigt ist. Regeln aus `pcdomain.js` (`openItems`),
  neue Datei `openitems.js` (in sw.js), `nav.js`, `navshell.js`, `body.js`, `training.js`, `app.css`.
- Checklisten → „Heute noch einzutragen“: auch die geplanten Trainings des Tages (Haken, sobald eine Einheit
  erfasst ist). `todos.js`.

## Version 1.110.0 (23.11.2026): Workout-Richtwerte einstellbar (wie PC 1.0.184)

- Settings → Mahlzeiten → Workout-Richtwerte: Post-Workout in festen Gramm (Voreinstellung 40 g Kohlenhydrate,
  20 g Protein) oder pro kg Körpergewicht (mit dem letzten Gewicht, ohne Gewicht feste Gramm), Zeitfenster
  nach dem Training, Fenster für leichtes Pre-Workout und kcal-Grenze der Mahlzeit 1–3 Stunden vorher.
  Einstellung `ui.workout_targets`, mit dem PC abgeglichen. Die Hinweise im Tagesverlauf und der Vorschlag
  „Pre-/Post-Workout“ rechnen damit. `settingsview.js`, `pcsettings.js`, `mealtimeline.js`, `app.css`.
- Hinweise zu Pre-/Post-Workout lassen sich mit „✕“ je Training ausblenden; beim nächsten Training kommen
  wieder welche (geplante und daraus gestartete Einheit gelten als dasselbe Training). Einstellung
  `ui.training_hints_off`, mit dem PC abgeglichen.

## Version 1.155.0 (25.11.2026): Bandfarben kombinierbar, Lila (wie PC 1.0.222)

- Training → Übung → Geräteeinstellungen → „Resistanceband Widerstand/Farbe“: Farben als antippbare Felder unter
  dem Eingabefeld, mehrere gleichzeitig wählbar (z. B. „Rot + Blau“); erneutes Antippen wählt ab. Neue Farbe Lila
  (zwischen Schwarz und Silber). Eigene Angaben wie „15 kg“ bleiben erhalten und stehen hinten.
- `core.js` (`bandParts`, `hasBandColor`, `toggleBandColor`, Test), `workoutview.js`, `appactions.js`
  (`band-color`), `app.css`.

## Version 1.154.0 (25.11.2026): Weitere Geräteeinstellungen (wie PC 1.0.221, Schema 78)

- Training → Übung → Geräteeinstellungen: neue Felder „Fußstütze Winkel“, „Drehachse 1“, „Drehachse 2“,
  „Resistanceband Anzahl“ und „Resistanceband Widerstand/Farbe“ (Farben Beige bis Gold zur Auswahl, eigene
  Angaben möglich) – freier Text, höchstens 40 Zeichen; Spalten `footrest_angle`, `pivot_axis_1`,
  `pivot_axis_2`, `band_count`, `band_resistance` in
  `workout_exercise` und `training_plan_exercise`. Mit PC-Daten vor Schemastand 78 entfallen die neuen
  Felder in der Rückgabedatei, alles andere bleibt.
- Umbenannt: „Brustpolster Höhe“ → „Brustpolster“, „Sitztiefe“ → „Sitzweite“. Die Griffstellung steht
  jetzt direkt neben der Griffbreite.
- `core.js` (`SETTING_KEYS`, `SETTING_LABELS`, Rückgabedatei), `trainingdata.js` (Pläne), `workoutview.js`.

## Version 1.153.0 (25.11.2026): Hinweis, wenn die PC-Daten am Handy zu alt sind

- „An den PC senden“: Enthält die Datei eine Tabelle, die es beim Schemastand der geladenen PC-Exportdatei noch nicht
  gab (z. B. „Meine Gyms“ ab Schemastand 65), meldet das Handy jetzt vorher, dass zuerst eine neue Exportdatei vom PC
  geladen werden muss. Vorher lehnte der PC den Import ab („Tabelle „gym“ passt nicht zum Schemastand 55 der Datei“).
  `core.js` `TABLE_SINCE`, `staleSchemaMessage`; Test vergleicht `TABLE_SINCE` mit den Migrationen der Desktop-App.

## Version 1.152.0 (25.11.2026): Grafik im Querformat passt ganz ins Fenster

- Health → Heart → Herzfrequenz und Schritte am Tag, groß im Querformat: bei 100 % passt die ganze Grafik ins Fenster (Breite oder Höhe nach Seitenverhältnis), vorher war sie unten abgeschnitten (`mapzoom.js` `openChartZoom`, `--fit`).

## Version 1.151.0 (25.11.2026): Untere Brust in der Rubrik Brust (wie PC 1.0.220)

- Muskelgruppen-Rubrik „Brust“ umfasst jetzt Brust, Obere Brust und Untere Brust (`pcdomain.js` neu gebaut).

## Version 1.150.0 (25.11.2026): Griffkraft unter Body & Longevity, Grafik im Querformat, Mahlzeiten zugeklappt (wie PC 1.0.219)

- Body & Longevity → Erfassen: Karte „Griffkraft“ mit letzter Messung und „Griffkraft eintragen“ (öffnet „Werte
  erfassen“ für heute und springt zur Griffkraft); in „Werte erfassen“ zusätzlich Sprungmarke „Griffkraft“
  (`body.js` `gripCardHtml`, `gripview.js` `gripLatestText`).
- Health → Heart → Herzfrequenz und Schritte am Tag: Grafik antippen öffnet sie bildschirmfüllend im Querformat
  (hochkant gehaltenes Handy: Ansicht um 90° gedreht), zoombar mit zwei Fingern, Doppeltippen oder − / +
  (`mapzoom.js` `openChartZoom`, Attribut `data-chart-zoom`).
- Nutrition → Tagebuch → Mahlzeiten (Liste): Voreinstellung zugeklappt, auch leere Mahlzeiten und Koffein.
- Muskelgruppen-Rubriken erweitert (wie PC): Brust/Obere Brust, alle Schultern, gerade Bauchmuskulatur zu Bauch / Core,
  Nacken zu Oberer Rücken / Trapez, Rücken/Latissimus.

## Version 1.149.0 (25.11.2026): Stacks am Handy bearbeiten, Muskelgruppen-Rubriken (wie PC 1.0.218)

- Wunsch des Nutzers: Supplement-Stacks auch am Handy anlegen, bearbeiten (Supplements hinzufügen, Menge,
  Reihenfolge ↑/↓, entfernen, Notiz, archiviert) und löschen – Nutrition → Datenbanken → Supplementdatenbank →
  Supplement-Stacks (Ansicht `stack-edit`). Regeln wie `save_stack` (`suppdb.js` `checkStackDraft`, `saveStack`,
  `deleteStack`, mit Test). Ablage `supp.stacks` (id → { row, items, sent }); entfernte Einträge und gelöschte Stacks
  gehen als Löschvermerk an den PC, Stacks samt verwendeten Supplements mit „An den PC senden“. Stand vom Handy gilt
  überall (`SP.withPhoneStacks`, `makeDb`): Tagebuch, Quick-Eingabe, Mahlzeit-Editor. Beim Löschen verlieren
  Einnahmen am Handy nur den Verweis (am PC `ON DELETE SET NULL`).
- Meine Gyms → Maschine hinzufügen: Muskelgruppen im Filter als Rubriken (`D.gymMachinePick.muscleRubric`, wie PC):
  Schulter/Schultern, Beine/Quadrizeps/Rectus Femoris, Wade/Tibialis, Unterarm/Unterarme, Core/Bauch/Seitliche
  Bauchmuskulatur, Bizeps/Brachialis, Trapez/Oberer Rücken.

## Version 1.148.0 (25.11.2026): Einheit als Plan anlegen (wie PC 1.0.217)

- Wunsch des Nutzers: Beim Bearbeiten einer Einheit (nach „Änderungen verwerfen“) und in der Ansicht einer
  abgeschlossenen Einheit (nach „Training bearbeiten“) gibt es „Als Plan anlegen“. Neuer Plan mit einem Trainingstag
  (Name = Titel der Einheit, sonst „Training vom …“, freier Name mit „(2)“ …), Übungen, Sätze, Einstellungen und
  Notizen als Richtwerte, Gym der Einheit – sofort unter Training → Pläne in Liste und Kalender wählbar.
  `TR.planInputFromWorkout`, `TR.freePlanName` (+ Test), Aktion `train-as-plan` in `appactions.js`.

## Version 1.147.0 (25.11.2026): Vorlagen & Rezepte und Datenbanken wie am PC

- Nutrition hat die Reiter wie am PC: Tagebuch, Scanner & Tracken, Gerichte & Planen (Vorlagen & Rezepte,
  Planen), Verlauf, Datenbanken (Lebensmitteldatenbank, BLS-Datenbank, Open Food Facts, Supplementdatenbank).
  Gruppen und Unterreiter in `diary.js` (`GROUPS_N`, `nutritionTabs`), Punkte über `setNutritionMarks`.
- Vorlagen & Rezepte (`recipes.js` + Tests, `recipesui.js`, Ansichten `recipes`, `recipe-edit`): Liste (archivierte auf
  Wunsch), anlegen/bearbeiten mit Zutaten (g/ml oder Portion) und Supplementen, Regeln wie `recipe::save`, eintragen
  (Tag, Mahlzeit, Portionen; Supplemente anteilig als Einnahme zur Mahlzeit), löschen. Gerichte vom PC lassen sich
  ändern: Ablage `nutrition.recipes` mit derselben ID, entfernte Zutaten/Supplemente und gelöschte Gerichte
  (`recipesDeleted`) gehen als Löschvermerk an den PC; `makeDb` nimmt `phone.recipes` (Stand vom Handy gilt, auch für
  Suche, Planen und Tagesverlauf). Gelöschte Gerichte entfernen auch ihre Wochenplan-Einträge am Handy.
- Lebensmitteldatenbank (`nutridb.js`, `N.foodRows`, `N.setFoodArchived`): Suche, Sortierung, „Archivierte
  anzeigen“, Verwendung, archivieren/zurückholen, Bearbeiten öffnet das Formular, „Neues Lebensmittel“. Archivierte
  erscheinen nicht mehr bei der Auswahl; beim Bearbeiten bleibt „archiviert“ erhalten.
- BLS-Datenbank und Open Food Facts als Unterreiter (`blsSearchHtml`, `offSearchHtml` mit bis zu 40 Treffern).
- Supplementdatenbank (`suppdb.js` + Tests, Ansicht `supp-db-edit`): Liste mit Werten und Verwendung, anlegen und
  bearbeiten (Einheit, Menge, alle Nährstofffelder mit Suche, Notiz, archiviert), Regeln wie `write_supplement`.
  Ablage `supp.supplements` mit `valueIds`; entfernte Werte gehen als Löschvermerk an den PC. Löschen nur für
  ungesendete, unbenutzte Supplemente vom Handy. Stacks zur Ansicht (Bearbeiten am PC).
- Export fürs Handy (`pcFromRows`): Supplemente mit Notiz, Supplementwerte mit ID, archivierte Lebensmittel auch, wenn
  Gerichte sie nutzen. Supplemente vom PC lassen sich erst nach dem nächsten Laden einer Exportdatei bearbeiten.
- Senden: Supplemente in Gerichten gehen mit, wenn sie in der Datei fehlen (`SP.withRecipeSupplements`).
- Werte nachtragen → Griffkraft neu gesetzt (Wunsch des Nutzers): letzter Wert als eigene Zeile, Felder „Links (kg)“ und
  „Rechts (kg)“ nebeneinander mit Beschriftung, darunter die Uhrzeit, dann der Hinweis zum Messfenster (`.qf-grip`).

## Version 1.146.0 (25.11.2026): Maschinen fürs Gym auswählen wie PC 1.0.216

- Meine Gyms → Maschine hinzufügen: Filter Hersteller und Muskelgruppe über der Suche, alle Treffer (keine
  Begrenzung auf 25), bereits trainierte Maschinen mit „✓ n× trainiert“ zuerst, „noch nicht trainiert“
  markiert, Maschinen im Gym markiert. Antippen wählt aus (mehrere), „N hinzufügen“ nimmt alle auf; Bild
  antippen = Großansicht. Das Suchfeld springt beim Hineintippen nach oben. Regeln `D.gymMachinePick`
  (src/domain/gymMachinePick.ts), `gymsui.js` `pickData`/`machineHits`/`hitsHtml`, Aktionen `gym-pick`,
  `gym-add-picked`.

## Version 1.145.0 (25.11.2026): Griffkraft und Trainingszonen erfassen, Punkt bis aufs Feld (wie PC 1.0.215)

- Wunsch des Nutzers: Die APP kann die Griffkraft erfassen, Body & Longevity wie am PC. Neu `gripview.js` unter
  „Werte erfassen“ → Fitness & Longevity (wie `GripPanel.tsx`): beide Hände (bester Versuch), dominante Hand,
  Messmethode (Settings → Messmethoden → Griffkraft), Uhrzeit (Pflicht, Hinweis aufs übliche Messfenster),
  Geschlecht nur ohne Profilangabe, Notiz; Auswertung sofort (Stufe, Perzentil, Skala, Vergleichsgruppe, Abstand,
  nächste Stufe, Seitenvergleich), „So misst du richtig“, Verlauf als Linien mit Normlinien und Liste (Öffnen,
  Löschen). Regeln aus `src/domain/grip.ts` (`D.grip`, `pcdomain.js` neu erzeugt). Speichern über
  `logsdata.saveGrip` (jetzt auch dominante Hand, Methode, Notiz, Geschlecht; Test ergänzt).
- Neu `heartfields.js` unter Vitalwerte: maximale Herzfrequenz und fünf Trainingszonen wie `HeartFields` am PC
  (Tanaka/Gulati, Karvonen, eigene Werte vor berechneten). Einstellungen `heart.max`/`heart.zones` gehen mit
  „An den PC senden“ zurück (`SYNC_KEYS`).
- Orange Punkte bis aufs Feld: offene Punkte tragen `fields` („metric:<id>“, „grip“, wie PC 1.0.215);
  `applyPageMarks` markiert zusätzlich alle Elemente mit `data-open` – in „Werte erfassen“ die Überschrift des
  Bereichs und den Namen jedes fälligen Werts, bei der Griffkraft Überschrift und beide Hände.
- To-dos: Erledigte stehen unten (`todosFor` sortiert nach erledigt, dann Position – wie `checklist.rs`),
  die To-do-Karte steht ganz oben in den Checklisten, „To-do“ in Schnell erfassen öffnet sie oben
  (`quickGo`, `#todos-card`).

## Version 1.144.0 (25.11.2026): Mahlzeit erfassen kompakter (wie PC 1.0.214)

- „Wie immer?“: Die Liste der Lebensmittel steht vollständig in der Karte (nicht mehr mit „…“ abgeschnitten),
  da das Handy kein Darüberfahren kennt (`.plt-usual__detail` in `app.css`).
- Suchfeld „Lebensmittel, Gericht, Supplement, Koffein …“ mit kräftigem orangem Rahmen (2 px) als Orientierung.

## Version 1.143.0 (25.11.2026): Orange Punkte auch auf der Seite (wie PC 1.0.213)

- Wunsch des Nutzers: Überall, wo heute noch etwas einzutragen ist, erscheint der orange Punkt – nicht nur im
  Menü und in der unteren Leiste, sondern auch an den Knöpfen und Feldern der Ansicht. `openitems.js`
  `PAGE_MARKS` (offener Punkt → Stelle), `marksMatch`, `applyPageMarks` (nach jedem Neuzeichnen in
  `navshell.js` `renderNav` und bei der Prüfung alle 30 Sekunden), Klasse `.open-mark` in `app.css`.
  Stellen: „Nacht erfassen“, „ANS-Werte erfassen“, „Heute einschätzen“, Schritte (NEAT), „+ Lebensmittel“,
  „Werte erfassen“ (Body), „+ Hormongabe erfassen“, To-do „Hinzufügen“, „Training starten“. Reiter mit Punkt
  wie bisher (Body, Training, Superhuman).

## Version 1.142.0 (25.11.2026): Prüfrunde Dunkelmodus, schnellere Zahlenformatierung (wie PC 1.0.212)

- Kontrast-Scan aller Ansichten, Reiter und einiger Bearbeitungsfenster im hellen und dunklen Design (Playwright,
  jeder sichtbare Text gegen seinen tatsächlichen Hintergrund, Grenzwerte 4,5:1 bzw. 3:1 für große Schrift).
  Behoben: Häkchen in „Datenqualität“/Abdeckung (`.coverage-list__icon`), erledigte To-dos und Status-Häkchen
  (`.todo-check.is-done`, `.status-icon` jetzt `--ok-strong`), gewählter Tag in der To-do-Woche, untere Leiste
  `.bottom` und „gut“ in den Longevity-Kacheln (`--ok-text`). Neue Tokens `--ok-text`, `--ok-strong` (hell und dunkel).
- `formatNumber` (src/lib/format.ts) legt die Zahlenformate nur noch einmal je Nachkommastellen an
  (beim Start gemessen 24 → 6 ms bei vierfach gedrosselter CPU). pcdomain.js neu erzeugt.

## Version 1.141.0 (25.11.2026): Lücken zum PC geschlossen

- **Settings → Tagesziele → „Verbrauch und Carb-Cycling“** (`goalsui.js` `extrasCard`): Verbrauch berechnet | aus
  Gewichtsverlauf | beide (`ui.tdee_mode`) und Carb-Cycling an/aus mit ± 10/20/30 % (`ui.carb_cycling`) wie am PC
  (GoalsPanel). Speichert sofort, geht mit „An den PC senden“ zurück.
- **Superhuman → HRT → Nächste Laborkontrolle → „Abstände ändern“** (`supertabs.js`, `superactions.js` `labsched`):
  Wochen nach Beginn/Änderung und Monate danach (`ui.lab_schedule`). Die drei Schlüssel stehen jetzt in `SYNC_KEYS`.
- **Insights → Ziele → „Vorschläge aus deinen Hauptzielen“** (`goalsparity.js`): gleiche Rechnung wie am PC
  (`goalSuggestions` aus pcdomain.js, meistgenutzte Kraftübung der letzten 12 Wochen, letzte Messwerte), „Übernehmen“
  legt das Ziel an.
- **Insights → Echter Verbrauch → „Als Kalorienziel übernehmen“** (`insightsview.js`): ab heute festes Kalorienziel
  (Verbrauch + eingestelltes Defizit/Überschuss in kcal), übrige Ziele bleiben – wie am PC.
- **Schnellerfassung → „Eingabe für alles“** (neu `oneinput.js`, wie PC `QuickEntry`): eine Zeile Text, erkannt mit
  `oneInput.parseOneInput` (Gewicht, Wasser, Koffein-Getränk, Fasttracking-Nährstoff, Supplement-Stack), Vorschau vor
  dem Speichern, Enter oder „Eintragen“. Eingaben im Blatt laufen über `navRoot` (input/keydown/click).
  Koffein wird am Handy ohne die PC-Verknüpfungen „zum Wasser“/„zu Supplements“ der PC-Schnellerfassung eingetragen.
- **Tagesverlauf → geplantes Training bearbeiten:** „Nur am … / Jeden …“ und „Workout-Mahlzeiten mitverschieben“
  speichern sofort als Auswahl dieses Geräts (`prefs.trainEdit`, Hinweis) und gelten beim nächsten Bearbeiten wieder.
- pcdomain.js neu erzeugt (Exporte `goalSuggestions`, `oneInput`, `quickEntry`).

## Version 1.140.0 (25.11.2026): „Maschine hinzufügen“ sucht auch nach Nummer (wie PC 1.0.211)

- Gym → „Maschine hinzufügen“ sucht mit der intelligenten Suche (`smartFilter` aus pcdomain.js) in der ganzen
  Maschinendatenbank, auch nach Studionummer, dasGym-Nummer und Artikelnummer (genau passende Nummer zuerst, ab einer
  Ziffer). Maschinen, die schon im Gym stehen, erscheinen markiert („steht schon im Gym (Nr. …)“, ✓); Antippen zeigt
  nur einen Hinweis (`gym-has`). `gymsui.js` `machineHits`, `hitsHtml`; `app.css` `.item.is-here`.
- PC 1.0.211 ergänzt das Referenz-Studio jetzt schon beim Ablegen der Handy-Datei (`ensure_reference`), neue Maschinen
  mit dasGym-Nummer fehlen am Handy also nicht mehr (Ursache bei Nr. 989; `missingReferenceEntries` bleibt als Absicherung).

## Version 1.139.0 (24.11.2026): Pre- und Post-Workout-Hinweis getrennt ausblenden (wie PC 1.0.210)

- „✕“ an einem Trainingshinweis im Tagesverlauf blendet nur diesen Hinweis aus (Pre- oder Post-Workout), der
  andere bleibt stehen. Schlüssel in `ui.training_hints_off` mit „|pre“ bzw. „|post“ am Ende
  (`workoutTimeline.hintTypeOffKey`); ältere Einträge ohne Art blenden weiter beide aus. `mealtimeline.js`
  (`mtl-hint-off`), `pcdomain.js` neu erzeugt.

## Version 1.138.0 (24.11.2026): Gyms mit fremden Maschinen übernehmen (wie PC 1.0.209)

- „Gyms teilen“ gibt jetzt die Angaben jeder Maschine mit (Hersteller, Serie, Name, Kategorie, Muskelgruppen,
  Schlagworte, eigener Muskelfokus, eigenes Foto); eigene Maschinen ohne eigenes Foto bekommen ihr erstes Bild
  aus den Maschinenbildern verkleinert mit (Längsseite 480 px, JPEG 72 %). `gymsdata.js` (`sharedMachineOf`),
  `gymsui.js` (`scaledPhoto`).
- „Paketdatei wählen …“: Maschinen der Datei, die es hier nicht gibt, kommen in die Karte „… neue Maschinen aus
  der Datei“ – je Maschine „Zusammenführen mit …“ (Kandidaten mit Ähnlichkeit: Artikelnummer, Hersteller, Name mit
  Übersetzungen und Tippfehlern, Nummer im gleichen Studio; ab 90 % vorgewählt), „Als neue Maschine übernehmen“
  oder „Weglassen“. Neu: Maschine mit gleicher ID, `origin = app`, Muskelfokus und Foto (geht mit den
  Trainingsdaten an den PC, neue Tabelle `machine_muscle_focus` in der Rückgabedatei). Zusammenführen: fehlender
  Muskelfokus und – ohne Bilder und eigenes Foto – das Foto werden ergänzt. Entscheidungen merkt sich das Handy
  (`gyms.aliases`). Regeln `machineMatch` und `gymShare` aus `pcdomain.js`; `trainingdata.js`
  (`addSharedMachine`, `fillFromShared`, Muskelfokus im Katalog), `app.css`, `app.js` (`refreshCatalog` für Gyms).

## Version 1.137.0 (24.11.2026): Gyms teilen (wie PC 1.0.208)

- Training → Datenbank → Meine Gyms → Karte „Gyms teilen“: Gyms ankreuzen (vorgewählt alle außer dem
  Referenz-Studio), „Exportieren“ gibt die Datei `Gyms teilen JJJJ-MM-TT.json` weiter (Teilen-Menü, sonst
  Link zum Sichern). Inhalt je Gym: Name, Anschrift, Kontakt, Telefon, E-Mail, Social Media, Website, Foto und
  Maschinen mit Nummer und Notiz – **ohne Mitgliedsnummer und Zutrittscode** (Vorder- und Rückseite).
  Format `lifespan-studios` (Liste von Studio-Paketen), gleich wie am PC.
- „Paketdatei wählen …“ (Studio-Pakete) liest jetzt auch diese Datei: alle Gyms werden installiert; geteilte
  Angaben und Notizen füllen nur leere Felder, eigene bleiben. `gymsdata.js` (`shareBundle`, `parseGymFile`,
  `installPackage`, `slug`/`packageIdOf` wie am PC) + Test, `gymsui.js`.

## Version 1.136.0 (24.11.2026): Zwei neue Magazine (wie PC 1.0.208)

- iCoach.me → Magazin: „Weniger Show. Mehr Kontrolle. Straight-Sätze.“ (`straight-saetze`, Training, 3 Seiten,
  433 KB) und „Dein Griff verrät mehr, als du denkst.“ (`griffkraft`, Gesundheit & Werte, 5 Seiten, 721 KB).
  PDFs (Seiten als JPEG 1240 px, Qualität 60, A4) unter `media/icoach/magazin/`, Titelbilder (280 px) unter
  `icoach/magazin/` auf GitHub Pages; Einträge in `MAGAZINES` (`pcdomain.js` neu erzeugt, enthält auch das
  Überzug-Muster der Torso Arm Pull Down aus 1.135.0).

## Version 1.135.0 (24.11.2026): Muskelfokus für die Torso Arm Pull Down (wie PC 1.0.207)

- Nautilus Next Generation R3 | Torso Arm Pull Down (dasGym 989) hat jetzt das Bewegungsmuster „Überzug“
  wie die gym80 3012N Überzugmaschine – gleiche Standardverteilung (Latissimus 48 %, Teres 14 %, untere
  Brust 14 % …) statt „Latissimus 100 %“ aus der Muskelgruppe. `focusdata.js` (neu erzeugt aus
  `src/domain/gripFocus.ts`).

## Version 1.134.0 (24.11.2026): Neue Maschinen mit dasGym-Nummer sofort im Training

- Training → Übung hinzufügen (dasGym Wien): Eine Maschine mit dasGym-Nummer, die in der Maschinenliste
  des Studios vom PC noch fehlt (z. B. Nr. 989, am PC neu angelegt), erscheint jetzt trotzdem – wie
  `gym::ensure_reference` am PC, das die Liste erst beim Öffnen von Training bzw. Meine Gyms ergänzt.
  Am PC aus der Liste genommene Maschinen (Löschvermerk) bleiben weg. `gymsdata.js` (+ Test).

## Version 1.133.0 (24.11.2026): Linie zur Zeitachse beim Verschieben, neue Maschine (wie PC 1.0.206)

- Tagesverlauf: Beim Verschieben einer Mahlzeit oder eines Symbols führt eine gestrichelte orange Linie
  vom Eintrag zur Zeitachse. `mealtimeline.js`, `app.css`.
- Studio-Paket dasGym Wien: neue Maschine Nr. 989 „Next Generation R3 | Torso Arm Pull Down“ (195
  Maschinen). Ihre Bilder kommen als Bilderpaket „Neue Maschinen (Nachtrag)“ (Settings → Maschinenbilder),
  bis das Gesamtpaket neu erzeugt wird. `studios/dasgym-wien.json`, `studios/index.json`.

## Version 1.132.0 (24.11.2026): Supplemente, Wasser und Koffein verschieben (wie PC 1.0.205)

- Tagebuch → Tagesverlauf: Auch die Symbole in den Spalten Supplemente, Wasser und Koffein lassen sich
  gedrückt halten und ziehen; am Bildschirmrand läuft die Seite mit, Loslassen speichert. Steht ein
  Symbol für mehrere Einträge, wandern alle um dieselbe Zeit. Koffein aus der Schnellerfassung am PC
  (mit Supplement-Eintrag) wird am PC verschoben. `mealtimeline.js` (`moveMarks`), `app.css`.

## Version 1.131.0 (24.11.2026): Sofort speichern – Speichern-Knöpfe entfallen (wie am PC)

- Formulare speichern ohne Knopf (`autosave.js`): Beim Verlassen eines Feldes, bei Auswahl und Haken
  wird gespeichert; danach kurz „✓ Gespeichert“ mit „Rückgängig“ (stellt den Stand davor im
  Gerätespeicher wieder her). Ungültige Werte werden markiert und nicht gespeichert.
- Bearbeiten und Einstellungen sofort: Werte erfassen (ganzer Tag), Messgrößen, Lebensstil-Notizen,
  Ziele, Wochenziele, Tagesziele, Zielwerte der Körperkarte, Cardio in der Körperkarte, NEAT,
  Werte nachtragen, Fasttracking, Wasser und geplantes Training im Tagesverlauf, To-dos,
  Wochenübersicht, Gyms, Übungen, Maschinen, Sportarten, Trainingspläne, Checklisten, HRT-Checkliste,
  Substanzen, Laborparameter, Lebensmittel bearbeiten.
- Neue Einträge automatisch, sobald alle Pflichtfelder ausgefüllt sind; danach bearbeitet das
  Formular den angelegten Eintrag: einzelner Körperwert, Schlaf, Naps, Einschätzung, Vitalwerte,
  Blutabnahme, Lebensstil-Eintrag, Koffein, Supplement-Einnahme, HRT-Gabe, Protokoll-Eintrag,
  Check-In, neues Lebensmittel. Bei vorausgefüllten Formularen (Koffein, erkanntes Etikett) gibt es
  zusätzlich „Eintragen“ bzw. „Als Lebensmittel speichern“ für „gleich so“.
- Knopf bleibt bei bewussten Aktionen: Teller „Speichern“/„Planen“, Gerichte und Rezepte, Freitext,
  Mahlzeit kopieren, HRT-Präparat und „Trotzdem speichern“, Zuweisen, Einplanen, Termin hinzufügen,
  Checkliste importieren, Konto umbenennen.

## Version 1.130.0 (24.11.2026): Mahlzeiten verschieben, Tagesablauf wählbar (wie PC 1.0.204)

- Tagebuch → Tagesverlauf: Eine Mahlzeit (gegessen oder geplant) gedrückt halten, bis sie orange
  umrandet ist, dann ziehen; am Bildschirmrand läuft die Seite mit, Loslassen speichert die neue
  Uhrzeit. Bei Mahlzeiten vom PC geht die neue Uhrzeit mit „Lebensmittel senden“ an den PC (auch
  ohne neue Lebensmittel). `mealtimeline.js`, `nutrition.js` (`setMealTime`), `app.css`.
- Overview (Reduziert) → Tagesablauf: Jeder Punkt führt zu seinem Ziel; „Offene Punkte abhaken“ zum
  ersten noch offenen Punkt, „Schritte“ zur Schritteingabe des Tages. Unter Settings → Darstellung
  lässt sich wählen, welche Punkte erscheinen (gilt nur auf diesem Handy). `overview.js`,
  `settingsview.js`, `devprefs.js`.
- Overview → Ballaststoffe, Zucker, Salz: Der Hinweis liegt nur noch hinter dem ⓘ, dort mit Link zu
  Nutrition → Tagebuch. `overview.js`, `diaryextras.js`.

## Version 1.129.0 (24.11.2026): „Jetzt eintragen“ springt zur aktuellen Uhrzeit (wie PC 1.0.203)

- Tagebuch → Tagesverlauf: Der Knopf „Jetzt eintragen“ zentriert den Tagesverlauf auf die Linie
  „jetzt“ (an anderen Tagen auf den Griff). `mealtimeline.js`.

## Version 1.128.0 (24.11.2026): Katalog-Datei wie am PC – Koffein und „Überschreiben“

- Import/Export → Lebensmittel- und Supplementdatenbank: Export und Import übernehmen das Koffein
  der Lebensmittel (`caffeineMg`, mg je 100 g/ml, bis 100.000). Auch Herstellerpakete lesen es.
- Beim Import gibt es wie am PC die Wahl „Unverändert lassen“ oder „Mit den Werten aus der Datei
  überschreiben“; überschrieben werden nur Einträge mit anderen Werten (Erstellt-Zeitpunkt und
  Archiv-Status bleiben), sie gehen mit „Lebensmittel senden“ an den PC.
- `catalogfile.js`, `catalogui.js`, `vendor.js`, `app.css`; Tests `catalogfile.test.mjs`.

## Version 1.127.0 (24.11.2026): Höhere Koffein-Grenze (wie PC 1.0.202)

- Koffein im Lebensmittel-Formular jetzt bis 100.000 mg je 100 g/ml (Schema 77), damit auch reine
  Pulver wie Guarana oder Matcha eingetragen werden können. `nutrition.js`.

## Version 1.126.0 (24.11.2026): Koffein aus Lebensmitteln, Griffkraft mit Uhrzeit, Punkt „HRT“ (wie PC 1.0.201)

- Lebensmittel haben ein Feld „Koffein (optional)“ in mg je 100 g/ml (Spalte `food.caffeine_mg`,
  Schema 76). Für typische Getränke (Kaffee mit Milch, Espresso, Filterkaffee, Tee, Cola,
  Energy-Drinks; nur Einheit ml) steht ein Richtwert mit „Übernehmen“ darunter.
- Steht so ein Lebensmittel in einer Mahlzeit, zählt sein Koffein im Tagesverlauf in der Spalte
  „Koffein“ und in allen Auswertungen (Koffein-Zeitstrahl, Schlaf) – wie `caffeine::list_with_nutrition`.
  Auf dem Teller trägt die Zeile zusätzlich das Etikett „Koffein“ und die mg.
- Griffkraft: Jede Messung braucht eine Uhrzeit (heute vorbelegt mit jetzt); darunter steht die
  übliche Messzeit (90-Minuten-Fenster mit den meisten Messungen, ab drei Messungen mit Uhrzeit).
- Checklisten: Ist unter Superhuman → HRT ein Injektionsintervall eingestellt, steht die nächste
  Gabe automatisch als Punkt „HRT · Präparat“ am fälligen Tag in der Wochen-/Monatsübersicht und
  unter „Heute noch einzutragen“; abgehakt, sobald an dem Tag eine Gabe (oder „ausgelassen“)
  eingetragen ist, verstrichene Termine stehen bis zum Eintrag beim heutigen Tag („überfällig“).
  Nur mit Secret Protocols.
- Regeln `foodCaffeine`, `gripTiming` und `hrtSchedule.hrtDayItems` aus `pcdomain.js`;
  `nutrition.js`, `food.js`, `mealplate.js`, `pcdb.js`, `caffeinedata.js`, `extras.js`,
  `logsdata.js`, `todos.js`, `app.css`.

## Version 1.125.0 (24.11.2026): Mahlzeit erfassen wie am PC (PC 1.0.200)

- Nutrition → Scanner & Tracken: Die Karte „Mahlzeit erfassen“ ersetzt „Schnell eintragen“ und „Lebensmittel
  suchen“. Oben Mahlzeit und Uhrzeit, „Wie immer?“ (typische Zusammenstellungen dieser Mahlzeit), dann
  „🔍 Suche“ über alle Datenbanken – eigene Lebensmittel, BLS, Open Food Facts, Gerichte, Supplemente,
  Stacks und Koffein, jeder Treffer mit Etikett der Spalte im Tagesverlauf – oder „⚡ Schnelleintrag“
  (Energie kJ/kcal, Fett, ges. Fettsäuren, Kohlenhydrate, Zucker, Protein, Ballaststoffe; Pflicht nur Fett,
  KH und Protein, 0 erlaubt; leere Energie wird berechnet).
- „Wird eingetragen“: Mengen mit −/+, Summen, „Aus den Zutaten ein Gericht anlegen“ (auch mit Supplementen,
  Tabelle `recipe_supplement` in der Rückgabedatei). „Speichern“ trägt Lebensmittel in die Mahlzeit ein, den
  Schnelleintrag als Nährwerte der Mahlzeit, Supplemente als Einnahme zur Mahlzeit und Koffein zur Uhrzeit.
- Freitext („2 Eier, 1 Toast“) legt die Lebensmittel jetzt auf den Teller. „Gegessen“ aus dem Planen trägt
  die Supplemente des Gerichts mit ein. `mealplate.js`, `food.js`, `nutrition.js`, `diary.js`,
  `diaryactions.js`, `app.css`, Regeln `mealBuilder` in `pcdomain.js`.

## Version 1.124.0 (24.11.2026): Supplemente in Gerichten (wie PC 1.0.200, Vorbereitung)

- Die Exportdatei bringt die neue Tabelle `recipe_supplement` (Supplemente in Gerichten, PC-Schema 75)
  mit; das Handy hebt sie auf (`KEEP_TABLES` in `pcdb.js`). Hilfe-Text „Gerichte & Planen“ in
  `pcdomain.js`. Der neue Mahlzeit-Editor (Suche über alle Datenbanken, Schnelleintrag, „Wie immer?“)
  folgt am Handy im nächsten Schritt.

## Version 1.123.0 (24.11.2026): Zurück zu „jetzt“, Favoriten je Mahlzeit (wie PC 1.0.199)

- Tagesverlauf: Nach dem Speichern eines Supplements (💊) bzw. von Koffein (☕) aus dem Tagesverlauf
  springt die Seite zurück zur aktuellen Uhrzeit. `diary.js`, `diaryactions.js`, `diarycaffeine.js`,
  `mealtimeline.js`.
- Lebensmittel → Schnell eintragen: Die Favoriten passen sich der gewählten Mahlzeit an – was in dieser
  Mahlzeit schon gegessen wurde, steht vorn (mit der dort üblichen Menge). Regeln `favoriteFoods` in
  `pcdomain.js`. `food.js`.

## Version 1.122.0 (24.11.2026): Tagesverlauf – Lebensmittel, Supplement oder Koffein per Symbol (wie PC 1.0.198)

- Tagesverlauf → Uhrzeit-Griff: statt „+ Lebensmittel“ drei kleine Symbole – 🍽 Lebensmittel, 💊 Supplement,
  ☕ Koffein; der Text steht im Tooltip bzw. für Screenreader. Supplement öffnet die Einnahme mit der gewählten
  Uhrzeit („unabhängig“), Koffein jetzt auch bei geplanten Uhrzeiten. `mealtimeline.js`, `app.css`.

## Version 1.121.0 (24.11.2026): Waagen-Auswertung (Hume) zuverlässiger gelesen (wie PC 1.0.197)

- Body → „Aus Bild übernehmen“: Im dunklen Hume-Screenshot werden farbige Trendpfeile, Balken und der
  Tacho vor der Texterkennung weiß gemacht – sonst fiel der aktuelle Wert rechts vor dem Pfeil oft weg.
- Liest ein Durchgang nur eine Zahl in der Kachel, zählt sie nicht gegen Durchgänge, die beide Werte lesen
  (sonst konnte der Vortageswert links übernommen werden). Kleine ganze Werte (z. B. viszeraler
  Fettindex 4 → 5) gelten nicht mehr als „starke Abweichung“. Regeln `scaleScan` in `pcdomain.js`.

## Version 1.120.0 (24.11.2026): Trainingsname, geführter Tagesablauf, Datenqualität (wie PC 1.0.196)

- Freies Training: Stimmen die Übungen weitgehend mit einem Trainingstag eines Plans überein (mindestens
  zwei und 60 % gleiche Übungen), schlägt die laufende Einheit „Passt zum Trainingstag …“ vor;
  „Übernehmen“ setzt Titel und Plan-Zuordnung, „Nicht passend“ blendet den Vorschlag aus. Frühere
  Einheiten bleiben unverändert. Regeln `planDayMatch`. `workoutview.js`, `appactions.js`.
- Overview „Reduziert“: „Tagesablauf“ unter „Heute“ – Morgen-Check, Wiegen (nur wer sich in den letzten
  30 Tagen gewogen hat), Mahlzeiten (ab 80 % des Kalorienziels), Training, Wasser, Schritte, offene
  Punkte; „Als Nächstes“ mit Sprung in den Bereich. Darunter „Datenqualität“: wie viele Bereiche für die
  Auswertungen der letzten 4 Wochen reichen und was noch fehlt (wie Insights → „Welche Daten die
  Auswertung verbessern“). Regeln `dayFlow`, `coverageSummary`. `overview.js`, `app.css`.

## Version 1.119.0 (24.11.2026): Mikronährstoffe aus dem BLS, Auswertungen (wie PC 1.0.195)

- Nutrition → Tagebuch → „Mikronährstoffe und weitere Stoffe“: Lebensmittel aus dem BLS (Marke „BLS 4.0“)
  liefern alle ihre Stoffe je Menge – auch schon früher übernommene, weil die Werte aus dem BLS auf dem
  Handy kommen (Nutrition → BLS laden). Stoffe mit Gegenstück im Katalog zählen dort mit (Einheit
  umgerechnet), alle übrigen stehen unter „Weitere Stoffe aus dem BLS“.
- Andere Lebensmittel zählen als „ohne Angabe“ (nicht 0) und werden genannt; je Stoff steht, wie viele
  BLS-Lebensmittel keine Angabe haben.
- Unter 70 % des DGE-Referenzwerts: Hinweis, gegebenenfalls mit deinem eigenen Supplement, das den Stoff
  enthält – keine Kaufempfehlung. Regeln `blsMicro` aus `pcdomain.js`. `diary.js`, `app.css`.
- Superhuman → HRT: „Nächste Laborkontrolle“ – 6 Wochen nach Beginn bzw. nach der letzten Dosisänderung,
  danach alle 3 Monate nach der letzten Abnahme (Abstände am PC änderbar, `ui.lab_schedule`); Werte
  Testosteron, Estradiol, Hämatokrit, Hämoglobin, PSA, Lipide, fehlende Werte der letzten Abnahme
  werden genannt. Regeln `labSchedule`. `supertabs.js`.
- Carb-Cycling (am PC unter Settings → Ziele einschalten, Standard aus): an Trainingstagen (Einheit
  erfasst oder im Plan eingetragen) mehr, an Ruhetagen weniger Kohlenhydrate, Fett gleicht die Energie
  aus. Gilt im Tagebuch und in der Overview. Regeln `carbCycle` und `dayMacroGoals`. Neue Datei
  `carbcycle.js`, `diary.js`, `overview.js`, `sw.js`.
- Training → Datenbank: „Maschinen je Muskel“ – je Muskel die Maschine des aktiven Gyms mit dem höchsten
  Anteil, mit Nummer im Gym, Einstellung, gleich guten Maschinen und Alternative. Regeln
  `machinesByMuscle`. `trainingdb.js`, `app.css`.
- Insights: „Spätes Training und Schlaf“ und – je nach Einstellung am PC – „Echter Verbrauch“ aus dem
  Gewichtsverlauf (nur Anzeige; übernehmen am PC). `insightsview.js`.
- Weekly Reports: Plan für die nächste Woche als To-dos übernehmen (wie am PC: tägliche Maßnahmen an
  jedem Tag ab heute, übrige einmal; Auswahl per Haken). `weeklyreports.js`, `app.css`.

## Version 1.118.0 (24.11.2026): Overview „Reduziert“, Insights mit der letzten vollständigen Woche (wie PC 1.0.194)

- Overview wählbar unter Settings → Darstellung: „Reduziert“ (Voreinstellung am Handy) zeigt oben den
  Block „Heute“ – Erholung (Selbsteinschätzung, Schlaf, Ruhepuls, HRV), Kalorien und Protein (Tagesziel,
  Minimum), Training (erledigt bzw. nächster Plan-Tag), offene Punkte, Wasser und Schritte – und alle
  anderen Karten als zugeklappte Zeilen mit einer Kennzahl. „Ausführlich“ wie bisher. Regeln
  `overviewToday` aus `pcdomain.js`. `overview.js`, `devprefs.js`, `settingsview.js`, `app.css`.
- Insights starten mit der letzten vollständigen Woche (Montag bis Sonntag); „Diese Woche“ springt zur
  laufenden. `insightsview.js`.

## Version 1.117.0 (24.11.2026): Bedienung – Gym-Vorauswahl, Gewichtsvorschlag, Settings ohne Speichern-Knopf (wie PC 1.0.193)

- Gym beim Start: Gym des Plan-Tags, sonst die Auswahl von heute, sonst das Gym mit den meisten Einheiten
  der letzten 30 Tage (PC und Handy zusammen). Regeln `gymPreselect` aus `pcdomain.js`. `gymsui.js`.
- Gewichtsvorschlag (doppelte Progression): beim Start aus dem Plan und beim Hinzufügen einer Kraftübung
  stehen Gewicht und Wiederholungen schon in den Sätzen („Vorschlag eingetragen“). Alle schweren Sätze am
  oberen Ende der Spanne (Plan, sonst 6–8), ohne „Fail“ und RPE höchstens 8 → +1 % Gewicht (auf 0,5 kg
  gerundet, mindestens 0,5 kg), sonst gleiches Gewicht und eine Wiederholung mehr. „Wie letztes Mal“ setzt
  die Werte der letzten Einheit. `workoutview.js`, `appactions.js`.
- Settings speichern automatisch: Profil, Mahlzeiten, Workout-Richtwerte und Messmethoden beim Verlassen
  eines Feldes bzw. sofort bei Auswahl und Haken; danach „Gespeichert“ mit „Rückgängig“, ungültige Werte rot
  und nicht gespeichert. Die Speichern-Knöpfe sind weg, „Standardwerte wiederherstellen“ bleibt.
- Settings mit Suche oben und zuklappbaren Gruppen (Profil und Konten, Ziele, Training und Ernährung,
  Darstellung und Bedienung, Daten und Datenschutz, Hilfe und FAQ). `settingsview.js`, `app.js`,
  `searchview.js` (FAQ öffnet die Gruppe „Hilfe und FAQ“).
- Favoriten in „Schnell eintragen“: kurzer Name in einer Zeile (Teil vor dem ersten Komma), voller Name
  im Tooltip. `food.js`, `app.css`.

## Version 1.116.0 (24.11.2026): Makroziele mit Minimum und Tagesziel, Korrekturen (wie PC 1.0.192)

- Protein, Kohlenhydrate und Fett zweistufig: das Minimum (Grundbedarf aus den Einstellungen) ist als
  Strich im Balken markiert („✓ Minimum erreicht“ in Orange), das Ende des Balkens ist das Tagesziel
  (Grundbedarf + Anteil für Training und Alltagsbewegung). Wochenziele, Streaks und Insights rechnen je
  Tag mit dem Tagesziel; Tage, an denen nur das Minimum erreicht wurde, werden extra genannt.
  `pcview.js`, `overview.js`, `insightsview.js`, `pcdb.js` (Verbrauch je Tag mit Grundumsatz und Schritten).
- Tagessumme: Herleitung des Kalorienziels direkt unter der Zahl.
- Gemessene Erholung heute: solange die Nacht noch nicht von der Uhr übertragen ist, steht „noch nicht
  synchronisiert“ statt „–“ und kein Vergleich. `heart.js`.
- Trainingskalender: Punkte und Einträge in den Farben der Rubriken (Ergometer = Cardio), Legende darunter.
  `training.js`, `plancalendar.js`.
- Training: Gerätenummer als Kachel nur bei eigener Nummer oder Gym-Nummer, sonst steht das Gerät im
  Untertitel; Einheitenliste ohne leere Trenner, „1 Arbeitssatz“ in Einzahl, „Öffnen“ statt „Open“.
  `workoutview.js`, `training.js`.
- Sleep: Wochentabelle mit drei Zahlenspalten, Spanne und Anzahl klein darunter. `logs.js`.
- Overview: „Nächstes Training“ einspaltig, Makrowerte in der Ernährungskarte immer rechtsbündig. `app.css`.

## Version 1.115.0 (23.11.2026): Recovery-Einschätzung ohne „(optional)“ (wie PC 1.0.191)

- Recovery → Tag einschätzen: Fragen und „Notizen“ ohne den Zusatz „(optional)“ – der Hinweis oben sagt
  schon, dass alle Angaben freiwillig sind. `logs.js`.

## Version 1.114.0 (23.11.2026): Ballaststoffe, Zucker, Salz im Tagebuch (wie PC 1.0.190)

- Nutrition → Tagebuch: neue Karte „Ballaststoffe, Zucker, Salz“ direkt nach dem Wasserhaushalt (Ampel
  der letzten 7 Tage wie im Overview).
- „Details“ klappt je Stoff auf: woher er an diesem Tag kommt (Lebensmittel aller Mahlzeiten
  zusammengefasst, Menge, Gramm, Anteil; Lebensmittel ohne Angabe extra genannt) und der Verlauf der
  letzten 14 Tage als Säulen in Ampelfarbe mit gestricheltem Richtwert. Ohne Fasttracking.
- Regeln `nutrientSources` aus `pcdomain.js`; `diaryextras.js` (neu, im Service Worker), `diary.js`,
  `diaryactions.js` (`extras-toggle`), `app.css`.

## Version 1.113.0 (23.11.2026): Injektionsintervall und Erinnerung an die Hormongabe (wie PC 1.0.189)

- Superhuman → HRT → Gabe erfassen: neues Feld „Injektionsintervall (in Tagen)“ je Präparat
  (Einstellung `ui.hrt_intervals`, mit dem PC abgeglichen). Fällig: letzter Eintrag + Intervall zur
  Uhrzeit der letzten Gabe (ohne Uhrzeit 08:00); „ausgelassen“ startet das Intervall neu.
- Ab dem Termin oranger Punkt bei Superhuman und am Reiter HRT; nach 6 Stunden leuchtet Superhuman
  (Menü, Platz in der Leiste bzw. „Mehr“) komplett orange; nach 12 Stunden erscheint beim Öffnen eine
  Warnung, die weggeklickt werden muss (je Präparat und Termin einmal). Nur mit Secret Protocols.
- Regeln `hrtSchedule` aus `pcdomain.js`; `openitems.js`, `navshell.js`, `nav.js`, `appactions.js`,
  `super.js`, `supertabs.js`, `superactions.js`, `pcsettings.js`, `app.css`.

## Version 1.112.0 (23.11.2026): Belegte Mahlzeiten in der Auswahl (wie PC 1.0.188)

- Tagesverlauf → Knopf → Fenster „Neuer Eintrag“: Die Mahlzeiten stehen als antippbare Felder mit
  Punkt – grün = noch frei, rot = schon Lebensmittel eingetragen oder geplant. Ersetzt das
  Auswahlfeld (iOS zeigt in Auswahllisten keine Farben). `mealtimeline.js`, `app.css`.

## Version 1.111.0 (23.11.2026): Trainingskalender mit Farben und Restdays (wie PC 1.0.187)

- Training → Pläne → Kalender: Punkte in der Farbe der Rubrik (Krafttraining blau, Cardio orange, Sportart
  türkis, Mobilität violett; Ring = geplant, gefüllt = erfasst). Regel `trainingKind` aus `pcdomain.js`.
- Restdays sind grün gefüllt, Krankheitstage rot; im Tagesdetail steht oben „Restday“ bzw. „Krankheit“.
- Erfasste Einheiten im Tagesdetail öffnen per Tipp die Einheit. `plancalendar.js`, `app.css`.

## Version 1.156.0 (26.11.2026): Eigene To-do-Listen, automatisches Nachziehen (wie PC 1.0.223)

- Checklisten: neben den To-dos des Tages eine Karte „Listen“ – bis zu 3 eigene Listen (z. B. Einkauf, Arbeit),
  Auswahl per Aufklappliste; Umbenennen ✎, Löschen ✕ (samt Punkten) und Neu + als Symbole. Die Punkte gehören zum
  gewählten Tag wie normale To-dos.
- Offene To-dos und Listenpunkte der letzten 7 Tage wandern automatisch auf heute (beim Öffnen der Checklisten und
  für die orangen Punkte); steht dieselbe Aufgabe heute schon da, entfällt der alte Eintrag. Die Schaltfläche
  „offene vom Vortag übernehmen“ entfällt. Bearbeiten ✎ und Löschen ✕ als Symbole in jeder Zeile.
- Daten: neue Tabelle `todo_list` (PC Schema 79), Spalte `todo.list_id`; Löschvermerke `todo_list:<id>`.
- `todosdata.js` (`todoLists`, `saveList`, `deleteList`, `carryForward`, Test), `todos.js`, `openitems.js`,
  `pending.js`, `core.js` (`TABLE_SINCE`), `accountexport.js`, `app.css`.

## Version 1.157.0 (26.11.2026): Griffkraft – Hinweis zur besten Messzeit (wie PC 1.0.224)

- Body & Longevity → Griffkraft: Solange heute noch nicht gemessen wurde, steht oben ein Hinweis, wann eine Messung
  am sinnvollsten ist (dein übliches 90-Minuten-Fenster: „Jetzt ist ein guter Zeitpunkt …“, „zwischen … und … Uhr
  (in …)“ oder „für heute vorbei – besser morgen …“; unter drei Messungen mit Uhrzeit ein allgemeiner Hinweis).
- `gripview.js` (`D.gripTiming.gripTimingHint` aus pcdomain.js), `app.css` (`.grip__hint`).

## Version 1.158.0 (26.11.2026): schnellerer Start

- Messung (Testbrowser, iPhone 13, Prozessor vierfach gebremst, 60 ms Netz-Verzögerung je Anfrage wie im
  Mobilfunk): bis Inhalt sichtbar **1,76 s → 0,38 s**; ohne Netz-Verzögerung 0,89 s → 0,39 s. Kein echtes iPhone.
- Ursache war nicht das Rechnen, sondern das Laden: Der Service Worker fragte bei jedem Start für jede der rund
  120 Dateien erst das Netz („online zuerst“), und die Module kamen als Wasserfall nacheinander.
- `sw.js`: App-Dateien sofort aus dem Speicher (cache first), Installation lädt frisch (`cache: "reload"`); jeder
  Speicher enthält genau eine Version. Andere Dateien (Pakete, Studios …) wie bisher online zuerst.
- `app.bundle.js`: alle Module in einer Datei (esbuild, verkleinert, 2,3 MB statt rund 3,5 MB in 118 Dateien);
  `index.html` lädt nur das Bündel. Erzeugen: `scripts/tools/handy/buendeln.mjs` über `handy-buendeln.cmd`.
- `store.getMany`: der Start liest alle Werte des Kontos in einem Lesevorgang (bisher rund 30 nacheinander).
- Neue Version: Übernimmt der neue Service Worker, lädt die Startseite (ohne laufendes Training und offene
  Eingabe) sofort neu, sonst Hinweis „gilt ab dem nächsten Öffnen“.
- Bewusst nicht umgesetzt: Bereiche erst bei Bedarf laden. Die Module hängen eng zusammen (schon `appbase.js`
  zieht 78 der 117 Module nach); nach den beiden Änderungen oben brächte das nur noch einen kleinen Teil.
- Geprüft im Testbrowser: alle 54 Ansichten und deren Reiter ohne Fehler und mit gleichem Inhalt wie vorher,
  Offline-Start, Wechsel auf eine neue Version (Neuladen, neuer Speicher). `core.js` `MOBILE_VERSION` 1.158.0.

## Version 1.159.0 (26.11.2026): Neues Magazin „Die Kartoffel“ (wie PC 1.0.225)

- iCoach.me → Magazin: „Die Kartoffel. Kohlenhydrat mit Upgrade.“ (`kartoffel`, Ernährung, 8 Seiten, 1,1 MB).
  PDF (Seiten als JPEG 1240 px, Qualität 60, A4) unter `media/icoach/magazin/`, Titelbild (280 px) unter
  `app/icoach/magazin/`; Eintrag in `MAGAZINES` (`pcdomain.js` und `app.bundle.js` neu erzeugt).

## Version 1.160.0 (26.11.2026): Bereiche verschieben (wie PC 1.0.226)

- Eine Karte 3 Sekunden gedrückt halten → alle Karten klappen zu und wackeln leicht; ziehen ordnet neu, am oberen
  und unteren Rand läuft die Seite mit. Leiste oben: „Standard“ (Reihenfolge zurücksetzen) und „Fertig“. Das Auge
  an jeder Karte blendet sie aus bzw. wieder ein. Gilt für jede Ansicht und jeden Reiter.
- `startCardArrange()` in `app.js` startet `startArranger` aus `pcdomain.js` (gemeinsamer Code mit dem PC:
  `src/ui/cardArrangeEngine.ts`, `src/domain/cardArrange.ts`); gespeichert je Konto unter `cardArrange`.
- Ersetzt „Karten der Seite / Anordnen“ in Settings und das frühere Anpassen im Training; Settings → Anzeige
  erklärt die Bedienung.
- Geprüft im Testbrowser (Maus und Touch): Start nach 3 s, Zuklappen, Verschieben, Ausblenden, Speichern über
  Neuladen; alle 54 Ansichten ohne Fehler. Kein echtes iPhone. `core.js` `MOBILE_VERSION` 1.160.0.

## Version 1.161.0 (26.11.2026): Startpaket mit 2.651 Maschinen

- `startpaket.json` neu erzeugt (`scripts/tools/handy/startpaket-erzeugen.py`, Schema 79): 2.651 Maschinen
  (vorher 2.410, Stand 22.11.) – mit Nautilus Early Series, 1st Gen, Next Gen, Nitro, 2ST, XPload, MedX Strength,
  Rogers Pendulum und Hammer Strength als eigenem Hersteller; 56 Lebensmittel, 212 Übungen, 140 Sportarten.
- Nur der Versionsstand ändert sich (`sw.js`, `core.js` `MOBILE_VERSION` 1.161.0), damit der Service Worker das neue
  Startpaket lädt.

## Version 1.162.0 (26.11.2026): Omega-3 zählt als Fett (wie PC 1.0.227)

- Steht an einem Supplement kein Fett, aber Omega-3, zählt Omega-3 als Fett („Omega-3 Gesamt“, sonst ALA + EPA +
  DHA + DPA; mg → g), ohne eingetragene Energie zusätzlich × 9 kcal. Eingetragenes Fett bleibt. Gilt für die
  Einnahmen des Tages, die Tagessumme und die Makroziele (`withOmega3Fat` in `pcdb.js`: `intakesOn`,
  `dailyTotals`; Vorschau über `nutrientsForAmount` aus `pcdomain.js`). Test in `supplements.test.mjs`.
  `core.js` `MOBILE_VERSION` 1.162.0.

## Version 1.163.0 (26.11.2026): Weitere Angaben bei Lebensmitteln (wie PC 1.0.228, Schema 80)

- Lebensmittel-Formular: aufklappbar „Weitere Angaben (optional): Fettsäuren, Stärke, Wasser“ – einfach und mehrfach
  ungesättigte Fettsäuren, Trans-Fettsäuren, Stärke und Wasser in g je 100 g/ml (`nutrition.js` `DETAIL_KEYS`,
  `DETAIL_COLUMN`; Spalten `mono_fat_g`, `poly_fat_g`, `trans_fat_g`, `starch_g`, `water_g`; Prüfung 0–100).
- BLS-Übernahme füllt sie aus FAMS, FAPU, STARCH und WATER (`bls.js`, Wasser höchstens 100 g), Herstellerpakete und
  Katalog-Datei lesen und schreiben `monoFatG` … `waterG` (`vendor.js` `foodRow`, `catalogfile.js`).
- `pcdb.mealItem` liefert die Werte je Menge (Grundlage für die Details der Tagessumme und das Wasser aus Lebensmitteln).
  Tests in `nutrition.test.mjs` und `vendor.test.mjs`. `core.js` `MOBILE_VERSION` 1.163.0.

## Version 1.164.0 (26.11.2026): Details der Tagessumme und Wasser aus Lebensmitteln (wie PC 1.0.229)

- Tagebuch → Tagessumme: Knopf „Details“ klappt Fett, Protein und Kohlenhydrate auf – Energieanteil, Aufteilung
  (gesättigt, einfach/mehrfach ungesättigt, trans; Zucker, Stärke; Aminosäuren), je Mahlzeit, „Woher“ je Lebensmittel,
  Verlauf 14 Tage (`diarymacros.js`, Rechnung `pcdomain.macroDetails` aus `src/domain/macroDetails.ts`; Eingabe
  `diary.js` `macroInputFor`, Aktion `macro-toggle`). Werte ohne Angabe werden genannt, nie als 0 gezählt.
- Wasserhaushalt: Wasser aus Lebensmitteln getrennt („+ … aus Lebensmitteln“, `diary.js` `foodWaterOf`, eigenes Feld
  sonst BLS); Schalter „zum Trinkziel zählen“ je Gerät (`prefs.waterFoodInGoal`, Aktion `water-food-goal`, Standard aus).
- Tests `diarymacros.test.mjs`. `core.js` `MOBILE_VERSION` 1.164.0, `sw.js` `lifespan-mobil-1.164.0`.

## Version 1.165.0 (26.11.2026): Aminosäuren bei Lebensmitteln, Pakete ergänzen (wie PC 1.0.230, Schema 81)

- Lebensmittel-Formular: aufklappbar „Aminosäuren (optional)“ in zwei Gruppen (essenziell / nicht
  essenziell), Werte in g je 100 g/ml, Spalte `food.aminos` als JSON-Text (`aminos.js`: `AMINOS`,
  `parseAminos`, `aminosText`, `checkedAminosText`; Prüfung je 0–100 g, zusammen ≤ 100 g).
- BLS-Übernahme füllt die 18 Aminosäuren (HIS … TYR), Herstellerpakete und Katalog-Datei lesen und
  schreiben `aminos`, `pcdb.mealItem` liefert sie je Menge.
- Details der Tagessumme: Protein mit Aufteilung essenziell / nicht essenziell und allen
  Aminosäuren in zwei Gruppen (`diarymacros.js`, Rechnung `pcdomain.macroDetails`).
- Herstellerpakete: eine neuere Paketversion ergänzt bei vorhandenen Einträgen des Pakets fehlende
  Werte, Aminosäuren und die Quelle (`vendor.js` `planInstall` mit `complete: true`,
  `completingNotes`); eigene Angaben bleiben. Tests in `vendor.test.mjs`.
- `core.js` `MOBILE_VERSION` 1.165.0, `sw.js` `lifespan-mobil-1.165.0`.

## Version 1.166.0 (26.11.2026): Platz sparen in Tagessumme und Wasserhaushalt (wie PC 1.0.231)

- Tagessumme: „Weitere Nährwerte“ steht rechts in derselben Zeile wie „Details“ und klappt mit Pfeil
  auf (`diary.js`, Aktion `sum-more-toggle`, `diarymacros.macroDetailsHtml` mit `aside`).
- Wasserhaushalt: Koffein-Getränke, Wasser aus Lebensmitteln mit Schalter und der Bedienhinweis
  stehen hinter einem Button „Details“ (Aktion `water-details-toggle`); nicht gesendete Änderungen
  bleiben sichtbar.
- `core.js` `MOBILE_VERSION` 1.166.0, `sw.js` `lifespan-mobil-1.166.0`.

## Version 1.167.0 (26.11.2026): Details aufklappbar, Omega-Skala, Recovery-Punkt (wie PC 1.0.232)

- Details der Tagessumme: Aminosäuren-Gruppen und „Ohne Angabe“ als `<details>` (anfangs zu, `fold()` in
  `diarymacros.js`, Klassen `md__fold*`). Omega-6 zu Omega-3 als Skala mit DGE-Obergrenze 5 : 1
  (`pcdomain.macroDetails.omegaScale`, Klassen `omega*`).
- Recovery: Karte „Einschätzungen“ trägt den orangen Punkt, solange heute noch nicht eingeschätzt
  (`logs.js` `card(…, open)` mit `data-open="status-recovery"`).
- FAQ (über `pcdomain.js`): neue Fragen zu Makro-Details, Aminosäuren, Omega-Verhältnis, „ohne Angabe“,
  Herstellern, Geräteeinstellungen, 3D-Karte; Karten verschieben statt „… anpassen“.
- `core.js` `MOBILE_VERSION` 1.167.0, `sw.js` `lifespan-mobil-1.167.0`.

## Version 1.168.0 (26.11.2026): Startpaket mit DRAX und Synergy Fitness

- `startpaket.json` neu erzeugt (`scripts/tools/handy/startpaket-erzeugen.py`, ohne Supplements/Muskelfokus wie zuvor):
  Schema 81, 2.799 Maschinen (+128 DRAX, +21 Synergy Fitness, doppelte dasGym 40 entfernt), 56 Lebensmittel,
  212 Übungen, 140 Sportarten. Lebensmittel-Spalten für Fettsäuren, Stärke, Wasser und Aminosäuren sind enthalten.
- `core.js` `MOBILE_VERSION` 1.168.0, `sw.js` `lifespan-mobil-1.168.0` (startpaket.json steht in den SW-Dateien).

## Maschinenbilder als Nachtrag (26.11.2026)

- Neue Maschinen kommen als eigenes Bilderpaket „Nachtrag …“ dazu statt alle ~95 Teile neu: am PC
  `scripts/tools/handy/bilderpakete-nachtrag.cmd`, dann nur `index.json` und `Nachtrag-<…>.json` nach `app/bilder/`.
  `machineimages.js` brauchte keine Änderung (mehrere Pakete mit eigenem Stand, „Alle laden“ lädt nur fehlende).
- Erster Nachtrag `Nachtrag-20261126-2121.json`: 149 Bilder (DRAX 128, Synergy 21), 2,1 MB. Basispaket bleibt
  „maschinenbilder“ Stand 2026-11-26 13:28 (6.662 Bilder).

## Version 1.169.0 (27.11.2026): Satz-Zeitpunkt und „Wie anstrengend?“ beim Cardio

- Satz-Zeitpunkt (PC Schema 82, 1.0.234): Abhaken im laufenden Training setzt `doneAt` (UTC, ISO mit ms), Abwählen
  leert ihn; beim Bearbeiten einer Einheit (`editOf`) und beim Nachtragen kein Zeitpunkt. Nicht sichtbar.
  Rückgabedatei: `workout_set.done_at` (nur abgehakte Sätze); PC-Stände ohne die Spalte bekommen sie nicht (`fit`).
  Vom PC gelesen: `doneAt` aus `done_at` (`core.js`).
- Cardio „Wie anstrengend?“ je Block (`workoutview.js` `effortRow`, Aktion `cardio-effort`): fünf Stufen aus
  `pcdomain.js` (`cardio.CARDIO_EFFORT_LEVELS`), gespeichert als RPE 2/4/6/8/10, nochmal tippen hebt auf. Ohne Stufe
  Hinweis „Ohne Puls und Angabe zählt der Block als Zone 2“.
- `core.js` `MOBILE_VERSION` 1.169.0, `sw.js` `lifespan-mobil-1.169.0`; `pcdomain.js`/`app.bundle.js` neu gebaut.

## Version 1.170.0 (27.11.2026): BLS-Bezug, vollständige Angaben, Open Food Facts mit Fettsäuren

- Lebensmittel-Formular (`food.js`, `blsui.js` `blsLinkHtml`/`applyBlsLink`): „Passender BLS-Eintrag“ – Vorschläge aus
  `pcdomain.js` `blsMatch.blsSuggestions` (BLS muss auf dem Handy liegen), „Übernehmen“ füllt nur leere Felder
  (`blsMatch.blsFill`) und setzt „BLS-Bezug: Code …“ in die Notiz (`blsMatch.withBlsLink`). `bls.js`: `asBlsFood`,
  `indexEntries`. Über den Bezug zählen BLS-Mikronährstoffe mit (`blsMicro.blsCodeOf` liest ihn auch bei eigener Marke).
- Details der Tagessumme (`diarymacros.js` `completenessHtml`): Anteil der Lebensmittelmenge mit vollständigen Angaben
  und „Angaben fehlen“ (`macroDetails.dayCompleteness`).
- Open Food Facts (`off.js`): optionale Spalten „einfach“, „mehrfach“, „trans“, „staerke“ (Skript 56 ab 1.0.235),
  `cleanExtras` wie `clean_extras` im Rust-Kern, `offToForm` füllt die weiteren Angaben. Ältere Listen bleiben gültig.
- Tests: `off.test.mjs` (weitere Angaben), zwei alte rote Tests an den heutigen Stand angepasst
  (`nutrition.test.mjs` Mahlzeitenliste mit Workout-Mahlzeiten, `pcsettings.test.mjs` `validateMealList`).
- `core.js` `MOBILE_VERSION` 1.170.0, `sw.js` `lifespan-mobil-1.170.0`; `pcdomain.js`/`app.bundle.js` neu gebaut.

## Version 1.171.0 (27.11.2026): Messbedingungen

- Messbedingung je Körperwert und Griffkraft (PC Schema 83): `waking` (nach dem Aufstehen, nüchtern), `morning`,
  `day`, `evening`, `post_training`, `night`. `bodydata.js`: Spalte `condition` (`MEASUREMENT_COLUMNS`), `saveValue`
  (fehlt = Wert der Vorlage, leer = keine Angabe), `saveDay` mit `conditions` je Bereich (nur Gewicht,
  Zusammensetzung, Vitalwerte – `WITH_CONDITION`), `dayForm` liefert die häufigste Bedingung je Bereich.
  `body.js`: Auswahl im Formular „Wert erfassen“ und in der Tageserfassung, Anzeige in der Liste.
  `logsdata.js` `saveGrip` und `GRIP_COLUMNS` mit `condition`, `gripview.js` mit Auswahl und Anzeige.
  `pcoverview.js` `measurement` gibt `condition` weiter. `pcdomain.js` exportiert `conditions`.
- `core.js` `MOBILE_VERSION` 1.171.0, `sw.js` `lifespan-mobil-1.171.0`; `pcdomain.js`/`app.bundle.js` neu gebaut.

## Version 1.172.0 (27.11.2026): Persönlicher Normalbereich in Insights

- Karte „Persönlicher Normalbereich“ (`insightsview.js` `normalRangeCard`, wie `NormalRangeCard.tsx` am PC 1.0.237):
  HRV, Ruhepuls, Schlafdauer, Körpergewicht, Griffkraft (stärkere Hand) – Median ± eine Standardabweichung der letzten
  60 Tage, nur gleiche Messbedingung (`pcdomain.js` `normalRange`), jüngster Wert mit Lage, mehrere Werte hintereinander
  außerhalb, andere Messbedingung; allgemeine Norm mit Quelle daneben (BMI-Gewicht aus der Körpergröße des Profils).
- `core.js` `MOBILE_VERSION` 1.172.0, `sw.js` `lifespan-mobil-1.172.0`; `pcdomain.js`/`app.bundle.js` neu gebaut.

## Version 1.173.0 (27.11.2026): Insights → Training mit Vorschlägen

- Insights-Karte „Training“ (`insightsview.js` `trainingInsightsCard`, wie PC 1.0.238): Split der letzten Einheiten,
  Häufigkeit je Bereich, Kraftverlauf (e1RM), Cardio je Woche, Satzpausen aus dem Satz-Zeitpunkt, „Vorschläge zur
  Übungsauswahl“ aus dem Regelkatalog (`pcdomain.trainingRules`, ab 3 Einheiten, mit Begründung und Quelle; Gegenrichtungen
  als „Vorschlag zur Abwechslung“), „Erholung am Folgetag“ (`pcdomain.trainingRecovery`).
  Wade mit Abbildung `icons/wade-anatomie.svg` (im Service Worker vorgeladen).
- `pcoverview.js` `setLog`: `doneAt` je Satz.
- `core.js` `MOBILE_VERSION` 1.173.0, `sw.js` `lifespan-mobil-1.173.0`; `pcdomain.js`/`app.bundle.js` neu gebaut.

## Version 1.174.0 (27.11.2026): Koffein nach 14 Uhr, Zeitraum bei Zusammenhängen, Wochenbericht im Detail

- Insights „Koffein und Schlaf“ (`parity.js`): zusätzlich „Koffein nach 14 Uhr und Schlafdauer/-qualität“
  (`pcdomain.insightsDaily.caffeineAfterSeries`). Alle Zusammenhänge nennen den Zeitraum der gemeinsamen Tage.
- Weekly Reports: Abschnitt „Ernährung im Detail“ und „Eiweiß und Leucin je Mahlzeit“ in Berichten ab PC 1.0.239
  (Anzeige über `pcdomain.weeklyReportHtml`).
- `core.js` `MOBILE_VERSION` 1.174.0, `sw.js` `lifespan-mobil-1.174.0`; `pcdomain.js`/`app.bundle.js` neu gebaut.

## Version 1.175.0 (27.11.2026): Blutwerte und Zufuhr

- Health → Labor → Verlauf: Karte „Blutwerte und Zufuhr“ (`health.js` `labIntakeHtml`, Aktion `lab-intake`, wie PC 1.0.240):
  je Abnahme Vitamin D, B12, Folsäure, Ferritin/Eisen, Zink, Magnesium, Natrium, Kalium, Calcium neben der Ø Zufuhr der
  90 Tage davor (`pcdomain.labNutrition`, Tageswerte `diary.dayIntakeValues`).
- `core.js` `MOBILE_VERSION` 1.175.0, `sw.js` `lifespan-mobil-1.175.0`; `pcdomain.js`/`app.bundle.js` neu gebaut.

## Version 1.176.0 (27.11.2026): Aktivitäten aus FIT- und TCX-Dateien

- Import/Export: Karte „Aktivitäten aus FIT- oder TCX-Dateien“ (`watchparity.js` `activityImportHtml`, Datei-Feld
  `activity-in` in `app.js`, Aktion `act-save`): Vorschau, gleiche Startzeit am selben Tag wird übersprungen, Speichern als
  abgeschlossene Cardio-Einheit (`pcdomain.activityFile`), geht mit „An den PC senden“ an den PC.
- `core.js` `MOBILE_VERSION` 1.176.0, `sw.js` `lifespan-mobil-1.176.0`; `pcdomain.js`/`app.bundle.js` neu gebaut.

## Version 1.177.0 (27.11.2026): kcal brutto und netto

- Cardio-Blöcke: neben `device_kcal` (kcal brutto laut Gerät) gibt es `device_kcal_net` (kcal netto, PC Schema 84);
  `trainingdata.js` (`CARDIO`), Anzeige im Cardio-Verlauf (`trainingstats.js`: „Gerät 450 brutto / 320 netto“) und im
  Energieverbrauch (`pcdb.js`, Text aus `pcdomain.describeCardioEnergy`).
- `core.js` `MOBILE_VERSION` 1.177.0, `sw.js` `lifespan-mobil-1.177.0`; `pcdomain.js`/`app.bundle.js` neu gebaut.

## Version 1.178.0 (27.11.2026): Polar-Schlaf vollständiger

- Health → Schlaf, „Letzte Nacht im Detail“ (`heart.js` `nightDetailHtml`): Schlafeffizienz (`W.sleepEfficiencyPct`, wie
  PC), nicht erkannte Phase, Hinweis Polar-Bewertung → Qualität und neuer Block „Nightly Recharge (Polar)“ mit Ø Puls,
  Ø HRV, Ø Atemfrequenz, Ø Schlag-zu-Schlag-Intervall, ANS Charge und Recharge-Status.
- `wearabledata.js`: `sleepEfficiencyPct`, `describeSync` nennt „Ruhepuls in Body & Longevity“ (von Hand wie
  `src/domain/wearable.ts` ergänzt).
- `core.js` `MOBILE_VERSION` 1.178.0, `sw.js` `lifespan-mobil-1.178.0`; `pcdomain.js`/`app.bundle.js` neu gebaut.

## Version 1.179.0 (27.11.2026): Mängel aus der Sichtprüfung

- „Gemessene Erholung“ und Nightly Recharge ohne den Zusatz „laut Polar“ (`heart.js`).
- `wearabledata.js` `measuredSleepMin`: Nacht ohne Messung (alle Phasen 0) = keine Angabe statt „0 min“ (wie PC).
- `core.js` `MOBILE_VERSION` 1.179.0, `sw.js` `lifespan-mobil-1.179.0`; `pcdomain.js`/`app.bundle.js` neu gebaut.

## Version 1.180.0 (27.11.2026): Sleep grafisch

- Sleep oben neue Karten wie am PC 1.0.245 (`sleepviz.js`, Rechnungen `pcdomain.sleepVisual` = `src/domain/sleepVisual.ts`):
  Schlafverlauf (Nacht wählbar, `S.sleepHypno`), Nightly Recharge (ANS Charge je Nacht), Anteile der Phasen (Ring),
  Schlafphasen je Nacht (gestapelt, Schlafziel), Schlaffenster je Nacht (Schlafmitte), Schlafdauer und HRV (Punktwolke,
  r ab 10 Nächten), Koffein und Schlafdauer (letztes Koffein ab 14 Uhr gegen sonst), niedrigste Herzfrequenz und HRV.
- Jede Karte erklärt hinter dem ⓘ: was du siehst, was es aussagt, wie du anpasst (Texte wie am PC).
- CSS in `app.css` (`.sleep-viz…`); `core.js` `MOBILE_VERSION` 1.180.0, `sw.js` `lifespan-mobil-1.180.0`;
  `pcdomain.js`/`app.bundle.js` neu gebaut.

## Version 1.181.0 (27.11.2026): Die Masterclass Schlaf

- **iCoach.me → Downloads:** viertes Buch „Die Masterclass Schlaf“ (179 Seiten, 10 Teile, 44 Kapitel). PDF auf GitHub
  Pages unter `media/icoach/books/iCoachMe_Die_Masterclass_Schlaf.pdf` (wie die anderen Bücher mit qpdf AES-256 und
  Benutzerpasswort verschlüsselt).
- **Ask iCoach.me:** Gruppe „Masterclass Schlaf“ aus `icoach/icoachme-faq-schlaf.json` (673 Fragen, IDs
  S<Teil>-<Nr>). Buchliste und Buchangaben kommen aus `pcdomain.js` (PC 1.0.246).
- Geändert: `icoach.js` (`BOOK_FILES`, `FAQ_FILES`), `pcdomain.js` neu erzeugt, `core.js` `MOBILE_VERSION` 1.181.0,
  `sw.js` `lifespan-mobil-1.181.0`.

## Version 1.182.0 (27.11.2026): Mahlzeit erfassen – Suche ohne Springen

- Suchfeld steht direkt unter Mahlzeit/Uhrzeit (vor „Wie immer?“). Antippen startet den Suchmodus:
  Titel, Mahlzeit/Uhrzeit, Reiter und „Wie immer?“ werden ausgeblendet, das Suchfeld steht mit
  „Fertig“ und einer Teller-Zeile (Anzahl, zuletzt hinzugefügt, kcal, Protein) fest unter dem Kopf.
- Treffer antippen legt auf den Teller, ohne neu zu zeichnen; Suchfeld und Tastatur bleiben offen,
  der Treffer wird kurz grün markiert. „Suchen“ auf der Tastatur schließt nur die Tastatur.
- Favoriten-Chips nur ohne Suchbegriff; Hinweis „Durchsucht alles …“ entfällt.
- „Fertig“ leert die Suche, schließt die Tastatur und springt zu „Wird eingetragen“.
- „Wie immer“ / „Oft gegessen“ / „Wie gestern“: nochmal antippen nimmt den Vorschlag wieder vom
  Teller („✓ Entfernen“), ohne dass die Seite springt.

## Version 1.183.0 (27.11.2026): Gewicht 0,25–600 kg

- Training: Gewicht je Satz wie am PC (1.0.250) nur 0,25 bis 600 kg; 0 kg gilt als „ohne Gewicht“.
  RPE 1–10 war schon so. Die Meldung nennt jetzt den erlaubten Bereich.
- Körperwerte: die neuen Bereiche der mitgelieferten Messgrößen (PC Migration 0085) kommen mit der
  nächsten Handy-Datei vom PC; Body prüft sie wie bisher aus `min_value`/`max_value`.

## Version 1.184.0 (27.11.2026): Bereiche verschieben mit Miniatur

- Beim Verschieben (3 s halten) klappen die Karten nicht mehr zu: Sie werden zu Miniaturen mit
  Überschrift in voller Größe und verkleinertem Inhalt (`zoom`, unten ausgeblendet, höchstens 11rem),
  die gezogene Karte bekommt einen orangen Rahmen. Nur CSS (`app.css`), wie PC 1.0.251.

## Version 1.185.0 (28.11.2026): Trainingsstart, Verbindungen, „Was passt noch?“

- Willkommen: Der Weg der Exportdatei stimmt wieder (PC: Import/Export → „Für die Handy-App exportieren“,
  Datei `LIFESPAN-Handy-…json` im Handy-Ordner). Fehlermeldung in `core.js` ebenso.
- „Training“ in der unteren Leiste und im Menü führt immer zu den Einheiten (`appactions.js` `menu-go`) –
  auch mit orangem Punkt für fehlende Schritte; der Punkt bleibt und zeigt im Untermenü auf NEAT.
- Training → Einheiten (`training.js`): ein Hauptknopf „Heute: <Tag> starten“ wie PC 1.0.254
  (`D.todayStart`: Termin bzw. nächster Tag nach `O.nextPlanDay`, sonst nach dem Namen der letzten
  Einheit, sonst erster Tag des ersten Plans; ohne Plan „Freies Training starten“). Darunter Grund und
  Muskelerholung der Gruppen des Tags (`D.recoveryCockpit.muscleRecovery/plannedGroups`). Neu am Handy:
  HRV-Regel mit „Leichter starten (−20 %)“ (`startWorkout(…, light)`, Titel „(leicht)“). Die übrigen
  Wege (Tag aus Plan, Freies Training, Nachtragen, Cardio) liegen unter „Anderes Training, Cardio oder
  nachtragen“ (`S.trainMore`); Restday und Krankheit bleiben sichtbar.
- Verbindungen (`connections.js`, Regeln aus `src/domain/conn*.ts` über `D.connections`): vier Karten in
  Insights (`connections-diet/-training/-sleep/-health`) und die Schlaf-Karte auch unter Sleep. Daten wie
  am PC (`connInput`): 105 Tage Insights-Daten, Mahlzeiten/Wasser/Koffein/Stoffe der letzten 56 Tage
  (`D.connIntake.dayIntake`, `diary.js` `connMicro` mit Abdeckung und Alkohol aus dem BLS). Ergebnis
  höchstens einmal je Minute gerechnet (`S.connCache`). Bewertung und Empfehlung nur mit Einwilligung;
  Werte und Fundstellen aufklappbar, Rechenweg hinter dem ⓘ der Karte.
- Startknopf bei Plänen mit nur einem Trainingstag: Die Trainingstage aller Pläne wechseln sich ab
  (`D.todayStart`, wie PC) – der am längsten nicht trainierte Tag ist dran.
- Verbindungen „Plateau“ und „Dosis und Wirkung“ rechnen mit den Muskelgruppen der App wie die
  Körperkarte (`connInput` gibt `machines` und `focus` mit: `machinesOf`/`focusIndex` aus `overview.js`
  über den Modul-Kontext, damit `connections.js` in den Node-Tests ohne Oberfläche ladbar bleibt).
- Nutrition → Tagessumme: „Was passt noch?“ (`fitList`, `fitRestHtml`, Aktion `fit-add`) mit Vorschlägen
  aus eigenen Zusammenstellungen und häufigen Lebensmitteln, ein Tipp trägt ein (`quickAdd`, „Rückgängig“).
- Seit 1.186.0: „Was passt noch?“ ist eingeklappt (`details.fit-rest__box`); nach „Eintragen“ bleibt es für
  den Tag offen (`S.fitOpen`). Name über die ganze Breite, Werte darunter, Knopf rechts.
- Tagesaussage (`connections.js`: `verdictData`, `verdictCardBody`, `verdictLineHtml`; Regel
  `D.dayVerdict` wie PC 1.0.254): dieselbe Stufe und Empfehlung in Overview (Karte „Tagesaussage“ statt
  „Bereitschaft“, Karten-Id `readiness` bleibt), Recovery (eigene Karte oben) und Insights (eine Zeile über
  den Karten). Erholungswert wie am PC (`D.recoveryCockpit.recoveryDays`, Uhr-Zeilen aus dem Export),
  Bremsen aus HRV-Regel, Belastung und Griffkraft, Dauerthemen aus den Hauptziel-Regeln. Empfehlung und
  Dauerthemen nur mit Einwilligung; Rechenweg und Fundstellen hinter dem ⓘ.
- Brustgurt (`cheststrap.js`, Regeln `D.chestStrap` wie PC 1.0.254): in Recovery → ANS-Werte erfassen
  „Ruhepuls und HRV mit dem Brustgurt messen“. Gelesen wird über Web Bluetooth (Pulsdienst, Merkmal
  „Heart Rate Measurement“; Auswahl des Geräts durch den Browser), 60 s Einpendeln + 120 s Messung,
  Bildschirm bleibt wach (`navigator.wakeLock`, wo vorhanden). „Werte übernehmen“ speichert Ruhepuls,
  HRV und Ø Schlag-Abstand mit Messmethode „Brustgurt“ und der Uhrzeit. Web Bluetooth gibt es in
  Chrome (Android, Windows, macOS); **Safari auf dem iPhone bietet es nicht an** – dort zeigt der
  Baustein nur den Hinweis, am PC zu messen oder von Hand einzutragen. Geprüft mit einer Attrappe für
  `navigator.bluetooth` (Playwright), nicht mit einem echten Gurt.
- Health → Heart ohne Uhr-Daten: Der leere Zustand nennt alle Wege (Polar-Abgleich, Geräte-Import,
  Brustgurt bzw. Handeingabe).
- `pcdomain.js` neu erzeugt (enthält seitdem auch die Wertebereiche aus `inputLimits.ts`).
- Tests: `node --test *.test.mjs` 207 bestanden. Dabei behoben: `core.test.mjs` kennt Umbau-Tabellen
  „…_new“ (Migration 86), `mealplate.js` meldet Ereignisse nur an, wenn es ein Dokument gibt (der Test
  `weeklyreports.test.mjs` lief unter Node nicht mehr).
- Geprüft im iPhone-13-Format (Playwright) mit einer Testdatei aus 10 Wochen erzeugter Daten: Start,
  Training, Insights, Sleep, Tagessumme mit Eintragen.

## Version 1.186.0 (28.11.2026): Merkliste – Gewichtssprung beim Wiegen, Reihenfolgen, „Werte nachtragen“, Trainingsregeln

- Werte erfassen → Gewicht (`body.js`): Hinweis „Gewichtssprung“ direkt unter dem Gewicht, wenn die letzte
  Wiegung (heute oder gestern) ein Sprung ist (`connections.js` `weightJumpNoteHtml`, Regel
  `D.connWeightJump` wie PC 1.0.255: Tendenz aus 7 Wiegungen in höchstens 14 Tagen, Werte der Waage,
  Trinkmenge, sehr späte Mahlzeit, Lebensmittel, nüchtern gewogen). `connData(db, t, stamp)` rechnet neu,
  sobald sich die letzten Wiegungen ändern.
- „Werte nachtragen“ (`extras.js`, `.qf-row` in `app.css`): Name über die ganze Breite, darunter links
  „zuletzt …“, rechts Feld und Einheit in festen Spalten. Vorher verlor `.qf-input { width: 92px }` gegen die
  allgemeine Regel `input:not([type]) { width: 100% }` – das Feld füllte die Zeile. Reihenfolge je Tag wie am
  PC unter Erfassen → Körperzusammensetzung (Rechenkern `quickFill.missingValues`).
- Training → „Cardio erfassen“ (`training.js`): Die Nutzung je Übung ging als Objekt statt als Zahl an
  `cardioChoices` – die Reihenfolge fiel auf das Alphabet zurück. Jetzt `usageOf(…).count`: das häufigst
  genutzte Programm steht oben.
- Trainingsregeln, Stufe 1 (wie PC 1.0.255): `trainingadvice.js` zeigt in Insights → Training den erkannten Split,
  das Trainingsmodell und die Treffer aus dem freigegebenen Regelkatalog (`D.trainingAdvisor`, `D.trainingCatalog`),
  je Gruppe; Empfehlung, Begründung und Alternative nur mit Einwilligung, Quellen zum Aufklappen. Geräte des aktiven
  Gyms aus `gymsui.activeGym()`. Die alten Vorschläge bleiben nur als „Abwechslung“ (`legacyHits`).
- Settings → Ziele → Trainingsprofil (`goalsparity.js` `trainingProfileCard`, Aktionen `tp-save`, `tp-limit-add`,
  `tp-limit-del`, `tp-excl-del`, `ta-profile`): Ziel, Phase, Erfahrung, Tage, Zeit, Schwerpunkte, Einschränkungen,
  ausgeschlossene Übungen, Vorermüdung. Speichert sofort; Einstellung `ui.training_profile` geht mit „An den PC
  senden“ an den PC (`pcsettings.js` `SYNC_KEYS`).
- Verlaufsgrafik (`pcview.js` `trendSvg`): linker Rand richtet sich nach der längsten Achsenbeschriftung; sähen zwei
  Achsenwerte gleich aus (10,4 · 10,4 · 10,3), bekommt die Achse eine Nachkommastelle mehr. Test `pcview.test.mjs`.
- Trainingsregeln, Stufe 2 (`D.trainingAdvisorMore`): Pausen, Progression, Aufwärmen, Planung, Cardio,
  Verletzungen, Deload, Fettabbau – `trainingadvice.js` liefert dafür Schlaf, Schritte, Gewicht, Pulszonen
  (`trainingstats.heartOn`) und die Schmerz-Angaben aus den Notizen. Der Beginn der Phase (`phaseSince`) wird beim
  Speichern des Trainingsprofils mitgeführt.
- Hinweise aus den Trainingsregeln am Ort (`trainingHintsHtml`): eingeklappt im laufenden Training
  (`workoutview.js`) und in Training → Pläne (`trainingplans.js`) – die Treffer, für die die Tabelle in der Spalte
  „Anzeige“ diesen Ort nennt. Das Ergebnis der Auswertung wird je Datenstand gemerkt (`memo`), weil das laufende
  Training oft neu zeichnet.
- Schmerz in Notizen (`painprompt.js`, `D.painNotes`): Steht in einem Notizfeld ein Schmerz ohne Stufe, erscheint
  darunter die Frage nach der Stufe 1–10 (bei „stark“, „massiv“, „hart“, „intensiv“ ab 5); die Wahl wird als Text
  angehängt („… – Schmerz 6/10“) und mit dem Formular gespeichert. Gewählt wird schon beim Antippen
  (`pointerdown`), damit das Feld den Fokus behält und das automatische Speichern erst mit der Stufe läuft.
- Schmerz-Auswertung über alle Notizfelder (`trainingadvice.js` `allNotes`, `D.painNotes.noteSourcesFromTables`):
  Tabellen der PC-Datei, darüber die am Handy geänderten Einträge für Mahlzeiten, Ernährungstag, Supplements,
  Training, Körperwerte, Schlaf, Nickerchen, Recovery und Griffkraft; für die übrigen Tabellen (HRT, Labor,
  Check-ins …) gilt der Stand der letzten PC-Datei.
- TR-PR-002 (Planwechsel) aus `TR.plansOf` (Anlagedatum), TR-FA-007 (Ausgangswerte bei Diätbeginn) aus Taillen-/
  Bauchumfang, `TR.checkinsOf` und den Krafteinheiten.
- `pcdomain.js` neu: `trainingCatalog`, `trainingProfile`, `trainingAdvisor`, `trainingAdvisorMore`, `painNotes`,
  `connDiet`.
- Geprüft im Testbrowser (390 und 320 px) mit der erzeugten Testdatei: „Werte nachtragen“ ausgerichtet,
  Gewicht mit Sprung eingetragen → Hinweis erscheint; Insights → Training zeigt die Trainingsregeln (10 Treffer in
  der Testdatei, mit Stufe 2: 19), Sprung zum Trainingsprofil, Profil ändern → Zeile in Insights folgt; Recovery →
  Notiz „Knie links tut weh“ → Frage erscheint, Stufe 4 gewählt → „… – Schmerz 4/10“ steht im Feld; nicht am iPhone.

## Version 1.187.0 (28.11.2026): RPE beim Cardio, Layout-Regeln (wie PC 1.0.256)

- Laufendes Training, Cardio-Block (`workoutview.js`): „Wie anstrengend?“ ist jetzt die RPE 1–10 (zehn Knöpfe,
  `data-act="cardio-effort"`), daneben die gewählte Zone und Lage („Z4 unten“). Die Info-Tafel RPE → Zone
  (`rpeinfo.js`, `<details class="rpe-info">`) steht über den Blöcken. Ohne Puls und ohne RPE zählt ein Block als
  Zone 1 (geschätzt). Rechnung aus `D.cardioMuscles` (Lage unten/Mitte/oben, siehe `docs/claude/muskelkarte.md`).
- Zahl und Einheit brechen nie mehr um: `D.watchUnitSpaces(document.body)` beim Start (`app.js`, Regel
  `src/lib/unitSpaces.ts`).
- Layout-Regeln (CLAUDE.md § 5a): Wertetabellen (`.insights-table`, `.pr-kpis`) stehen unter 520 px untereinander,
  `.advice-list > * { min-width: 0 }`, Zeitachse der Mahlzeiten (`.mtl-wrap` mit `minmax(0, 1fr)`, Zoom als
  Gruppe `.mtl-zoom`), iCoach-Kacheln nach Platz (`auto-fill`, mindestens 170 px), Übungskopf im laufenden Training
  unter 400 px mit dem Namen über die volle Breite (`.ex-toggle` mit `flex-wrap`).
- Prüfung: `scripts/26-layout-pruefen.cmd` (auch Schritt 5 von `21-schnelltest`) geht bei 320, 390 und 430 px
  alle Bereiche, Reiter und ein laufendes Training mit der Demo-Datei `scripts/tools/layout/demo-lang.json`
  (lange Namen, große Mengen) durch; muss 0 Funde melden. Neue Reiter mit `data-act="…-tab"` und `data-arg`.

## Version 1.187.1 (29.11.2026): Gewichtssprung plausibel (wie PC, Regel in `pcdomain.js`)

- Training am Vortag wird nur bis ±1 kg Abweichung als Erklärung genannt; ab mehr als ±3 kg nennt der Hinweis keine
  Erklärung, sondern bittet, die Messung zu prüfen (`JUMP_LIMITS.trainingMaxKg`, `plausibleDayKg` in
  `src/domain/connWeightJump.ts`). Geprüft mit Vitest; am iPhone nicht geprüft.
- Rückgabedatei (`core.js` `buildReturnFile`): Zeilen weiterer Tabellen mit `exercise_id` (z. B. ein Ziel „1RM“ einer
  Übung) schicken die Übung samt Maschine und Sportart mit, ebenso `machine_id`/`sport_id`. Vorher lehnte der PC die
  Datei ab („Ziele, Eintrag 2: verweist auf einen Eintrag, der in der Datei fehlt“, Meldung des Nutzers 29.11.2026).

## Version 1.188.0 (29.11.2026): Gym-Filter und Synonyme (wie PC 1.0.257, Regeln in `pcdomain.js`)

- Meine Gyms (`gymsui.js`): Filter Cardio / Kraft, Bauart, Muskelgruppe, Bewegungsmuster, Hersteller und Nutzung
  (schon / noch nie trainiert) über der Suche, „Filter zurücksetzen“. Die Filter gelten für die Auswahl
  „Maschine hinzufügen“ und für die Liste der Maschinen des Gyms („Maschinen (3 von 70)“). Regeln
  `src/domain/gymMachinePick.ts` (`matchesFilter`, `machineKind`, `machineBuild`, `movementPattern`).
- Suche mit Synonymen für Muskeln (`src/domain/smartSearch.ts`): „Lat“, „Biceps“/„Bizeps“, „Row“/„Rudern“,
  „Po“/„Booty“/„Glutes“ = Gesäß. Gilt überall, wo die Handy-App `smartFilter` nutzt.
- Trefferleiste der Auswahl bricht bei 320 px um (`.gym-pick__bar` `flex-wrap`).
- Geprüft im Testbrowser (Chrome, 320 und 390 px, Testdaten mit 400 Maschinen aus dem Startpaket): Filter, Suche
  „Po“/„Lat“/„Biceps“, Layout-Prüfung 0 Funde. Am iPhone nicht geprüft.

## Version 1.189.0 (29.11.2026): Gym-Ausstattung zum Abhaken (wie PC 1.0.257, Schema 87)

- Gym-Ausstattung zum Abhaken: `gymsdata.js` `GYM_COLUMNS` + `amenities`,
  `amenities_note`; `saveGym` prüft wie der Kern (`checkAmenities`), ohne Angabe bleibt die bisherige Ausstattung
  (z. B. beim Zutrittscode). Formular: „Ausstattung“ eingeklappt mit Anzahl, Gruppen mit Häkchen, „Sonstiges“;
  Gym-Ansicht zeigt die Punkte nach Gruppen; Gym-Liste „Nach Ausstattung filtern“. Teilen und Studio-Pakete nehmen
  die Ausstattung mit, beim Installieren wird nur Leeres ergänzt. Solange der PC Schema 87 nicht kennt, schickt die
  Rückgabedatei die beiden Spalten nicht mit (`fit` nach den Spalten der PC-Datei).
- Gym-Formular: Fotoknopf und Hinweis brechen bei 320 px um (`.gym-head`), Häkchen 20 px.

## Version 1.190.0 (29.11.2026): Mahlzeiten immer löschbar, der letzte Stand zählt

- Wunsch des Nutzers: eine doppelt eingetragene Mahlzeit soll sich am Handy löschen lassen, auch wenn sie schon am PC
  ist. `nutrition.js`: `deleteMealItems` löscht Einträge vom Handy, schon gesendete und solche, die nur der PC hat;
  für alles, was der PC kennt, entsteht ein Löschvermerk (`local.mealDeletions`, `deleted_record` in der
  Rückgabedatei). Eine leer gewordene Mahlzeit wird mit gelöscht. Der PC wendet die Vermerke beim Einlesen an wie bei
  allen Tabellen: gelöscht wird nur, wenn die Zeile am PC nicht neuer ist als die Löschung (letzter Stand zählt).
- Am Handy verschwinden gelöschte PC-Einträge sofort (`pcdb.js` blendet sie aus). Neu Eintragen in eine gelöschte
  PC-Mahlzeit nimmt deren Vermerk zurück. Nach dem Senden fällt ein Vermerk weg, sobald der PC die Zeile nicht mehr
  mitbringt (`pruneLocal`).
- Tagesverlauf: „Löschen“ einer Mahlzeit statt „schon am PC – dort löschen“; Liste und Ernährung: ✕ auch bei
  gesendeten Einträgen, mit „Rückgängig“.
- Geprüft: Handy-Tests (neu: PC-Mahlzeit löschen, Senden, Rückgängig, Aufräumen; gesendeter und ungesendeter Eintrag)
  und im Testbrowser (390 px): Löschen im Tagesverlauf, ✕ in der Liste, Rückgängig. Das Löschen einer echten
  PC-Mahlzeit bis zum Einlesen am PC ist nur in den Tests geprüft, am iPhone nicht.

## Version 1.200.0 (30.11.2026): Uhrzeit erst speichern, wenn sie fertig eingegeben ist

- Meldung des Nutzers (Bildschirmaufnahme 16:55): Beim Ändern der Uhrzeit eines Wasserglases im Tagesverlauf
  speicherte die APP schon beim Drehen des Zeitrads (19:12 statt der gewünschten Zeit). Das Zeitrad am iPhone meldet
  jede Zwischenstellung als Änderung.
- Wasserglas: Die Uhrzeit wird erst mit „Fertig“ gespeichert (unverändert: nur schließen).
- Alle Formulare mit Sofort-Speichern (`autosave.js`): Uhrzeit- und Datumsfelder speichern erst, wenn das Feld
  verlassen ist (✓ am Zeitrad), nicht schon beim Drehen (`waitForBlur`, mit Test).
- Geprüft: Handy-Tests, Testbrowser 390 px (Änderung bei aktivem Feld speichert nicht, „Fertig“ speichert 12:29).
  Am iPhone nicht geprüft.

## Version 1.199.0 (30.11.2026): Polar-Nachtwerte, Meersalz → Salz, Paket „Beck a Beck“ (wie PC 1.0.266)

- Polar-Nachtwerte: Atemfrequenz, Ø Schlag-zu-Schlag-Intervall und ANS-Status legt der PC jetzt als Körperwerte an
  (Abruf und Datenexport, dazu Migration 90 für vorhandene Nächte). Die APP bekommt sie mit der nächsten PC-Datei;
  „ANS-Werte erfassen“ zeigt sie vorausgefüllt (Werte des Tages aus Body & Longevity). Einen eigenen Polar-Abruf hat
  die APP noch nicht. Bericht nach dem Abruf (`wearabledata.js` `describeSync`) nennt die neuen Nachtwerte.
- Meersalz → Salz: Der PC führt die eigenen Felder zusammen (Migration 91) und vereint künftig gleichnamige Felder
  nach jedem Abgleich. Die APP bekommt den bereinigten Katalog mit der nächsten PC-Datei. Vorher am Handy noch nicht
  gesendete Werte zu „Meersalz“ zuerst an den PC senden.
- Neues Herstellerpaket „Beck a Beck“ (`pakete/BeckaBeck.json`, 66 Lebensmittel, Stückgewicht als Portion bei
  Lebkuchen und Weckle).
- Geprüft: Handy-Tests, Paket mit der Installationslogik der APP (66 neu, nichts übersprungen). Am iPhone nicht
  geprüft.

## Version 1.198.0 (30.11.2026): Ebene „Muskelkater“ in der Muskelkarte (wie PC 1.0.265)

- Gibt es einen Eintrag „Muskelkater je Region“ von heute oder gestern, zeigt jede Muskelkarte (Overview, Training →
  Auswertung, laufendes Training) die Regionen als Umriss: Muskelkater durchgezogen blau, Schmerz gestrichelt rot,
  dicker je stärker. „Nur eine Seite“ zeigt nur diese Körperseite. Schalter „Muskelkater vom …“ über der Karte
  blendet die Ebene aus; Antippen eines Muskels nennt den Wert.
- Geprüft: Handy-Tests, Layout-Prüfung (neu: Overview mit Ebene), Testbrowser 390 px (Oberschenkel blau, linke Wade
  gestrichelt, vorne und hinten richtig gespiegelt). Am iPhone nicht geprüft.

## Version 1.197.0 (30.11.2026): Muskelkater je Muskelregion (wie PC 1.0.264)

- Recovery → Tag einschätzen: ab Muskelkater 1 oder bei Begriffen wie „Muskelkater“/„soreness“ in den Notizen öffnet
  sich „Muskelkater je Region“ (16 Regionen, Wert 1–10, Art Muskelkater oder Schmerz, optional „nur eine Seite“ mit
  links/rechts; Erklärung hinter ⓘ). Sind nur Regionen gewählt, schlägt die App den Gesamtwert vor (höchster
  Muskelkater-Wert). Regeln und Regionen aus `src/domain/soreness.ts` über `pcdomain.js` (`D.soreness`).
- Speicherung in `recovery_log.soreness_regions` (JSON-Text wie PC Schema 89, `logsdata.js` `saveRecovery`); in der
  Rückgabedatei nur, wenn gesetzt.
- Recovery: neue Karte „Muskelkater vom …“ mit „Nicht direkt belasten“ (ab 7), „Weniger Volumen“ (4–6), Schmerz als
  Warnhinweis und ggf. Restday-Vorschlag. Training → Start: Hinweis zu den Regionen der geplanten Einheit.
- Layout-Prüfung prüft zusätzlich das offene Feld mit zwei Regionen (jetzt 51 Ansichten).
- Geprüft: Handy-Tests (neu: Regionen speichern, Prüfregeln, Rückgabe nur mit gesetzter Spalte), Layout-Prüfung 51
  Ansichten 0 Funde, Testbrowser 390 px (Feld, Karte). Hinweis beim Trainingsstart nur in den Tests der Domäne, im
  Testbrowser nicht sichtbar (Demo hat ein laufendes Training). Am iPhone nicht geprüft.

## Version 1.196.0 (30.11.2026): Kein Wort bricht mit einem einzelnen Buchstaben um (wie PC 1.0.263)

- Meldung des Nutzers: „KÖRPERZUSAMMENSETZUN / G“ in der Dashboard-Kachel. Kachel-Bereich und -Name bekommen weiche
  Trennstellen an Wortfugen (`src/domain/softHyphen.ts` über `pcdomain.js`, „KÖRPERZUSAMMEN-SETZUNG“).
- Überall, wo `overflow-wrap: anywhere` gilt, trennt die App zuerst nach Silben (`hyphens: auto`, 27 Regeln in
  `app.css`), dazu `hyphenate-limit-chars: 6 2 2`.
- Layout-Prüfung kennt den neuen Fund „wort-getrennt“ (einzelner Buchstabe allein auf einer Zeile; Adressen, DOIs
  und Wörter mit Ziffern ausgenommen). Vorher 4 echte Funde (u. a. „Fettabba/u“ bei Zielvorschlägen,
  „aussagekräftigste/n“ bei Quellen), jetzt 0.
- Geprüft: Handy-Tests, Layout-Prüfung 48 Ansichten 0 Funde. Am iPhone nicht geprüft.

## Version 1.195.0 (30.11.2026): Dashboard-Kacheln in den CI-Farben (wie PC 1.0.261)

- Body & Longevity → Dashboard: kleiner Verlauf (Linie, Fläche, Punkt) in LongevityBlue (`--ci-longevity-blue`
  #004893, Dark Mode PulseBlue #02a5dd), alle Schrift der Kachel in Recovery (`--ci-recovery` #0a2640, Dark Mode hell
  #e6eef6); nur der veraltete Wert bleibt grau. Farben aus der CI-Farbkarte vom 30.11.2026 (`claude/ci-farben.md`).
- Geprüft: Handy-Tests, Testbrowser mit Demodaten bei 320 und 390 px (Linien blau, Schrift navy), Layout-Prüfung 48
  Ansichten 0 Funde. Am iPhone nicht geprüft.

## Version 1.194.0 (30.11.2026): APP eigenständig, Schritt 3 – Werte von Uhr, Ring oder Waage am Handy

- Import/Export → **„Werte von Uhr, Ring oder Waage“**: Exportdatei wählen (auch als ZIP) – Apple Health, Garmin,
  Samsung Health, Huawei, Xiaomi, Fitbit/Google, Withings, Oura, WHOOP oder eigene CSV. Dieselben Leser wie am PC
  (`src/domain/wearables`, im geteilten Rechenkern `pcdomain.js`: `parseWearableFiles`, `countValues`,
  `VENDOR_LABELS`, `VENDOR_METHOD`). Vorschau je Hersteller (Zeitraum, Anzahl), dann „Werte übernehmen“.
- Übernahme `wearableimport.js` `applyVendor` nach den Regeln von `repo/wearable.rs::run` (ohne Überschreiben):
  Nächte ins Schlafprotokoll (`logsdata.saveSleep`, Herkunft als Methode), Ruhepuls und HRV (Messbedingung
  „nachts“), Gewicht, Blutdruck und Körperfettanteil in Body & Longevity (gerundet auf die Nachkommastellen der
  Messgröße), Schritte in die Alltagsbewegung (`saveNeat`, übrige Angaben des Tages bleiben), Blutzucker
  (`glucosedata.importReadings`). Vorhandene Einträge bleiben, ungültige werden mit Grund übersprungen.
  Oberfläche `wearableui.js`.
- Noch nicht am Handy: der **Polar-Datenexport** (ZIP von account.polar.com) – den liest am PC der Rust-Kern
  (`polar/export.rs`, `repo/wearable_data.rs`); Portierung folgt als eigener Schritt. Tagesverläufe (Puls je
  Minute) aus Apple Health werden am Handy noch nicht übernommen.
- Geprüft: Handy-Tests (neu `wearableimport.test.mjs`: neue und vorhandene Nächte/Werte/Schritte, ungültige Nacht,
  Rundung, Messbedingung, zweiter Durchlauf ohne Doppelte), Testbrowser 390 px mit einer CSV in einer ZIP-Datei
  (Vorschau, Übernahme, Nächte danach unter Sleep), Layout-Prüfung. Mit echten Herstellerdateien am iPhone nicht
  geprüft.

## Version 1.193.0 (30.11.2026): APP eigenständig, Schritt 1 und 2 – „der letzte Stand zählt“ und Datensicherung

Wunsch des Nutzers 30.11.2026 01:20: „Die APP soll vollkommen eigenständig laufen, der PC ist eine optionale
Möglichkeit.“ Entscheidungen 01:40: Sicherungsdatei mit Erinnerung, Uhr-Dateien am Handy einlesen, überall „der
letzte Stand zählt“.

- **Alles am Handy änderbar und löschbar, auch was schon am PC ist** (Löschvermerk `deleted_record`, der PC
  übernimmt beim Abgleich; Änderungen tragen ein neues `updated_at` und gewinnen dort):
  - Körperwerte: Werte vom PC und gesendete ändern, auf einen anderen Tag verschieben, löschen
    (`bodydata.js` `local.deleted`, `removeValue(local, id, now, catalog)`, Tageserfassung leert auch PC-Werte);
    makeDb blendet gelöschte aus (`deletedBody`). Knöpfe „Ändern“/„Löschen“ an jedem Wert.
  - Supplemente vom PC löschen, wenn unbenutzt (`deleteSupplement`, Löschvermerk `supplement`).
  - Koffein aus der PC-Schnellerfassung ändern und löschen: wie am PC entfällt der verknüpfte Supplement-
    Eintrag (`updateIntake`/`deleteIntake` mit `dropLinked`, `diarysupp.js` `linkedSuppDropper`).
  - Gesendete Lebensmittel-Einträge ändern (`updateItem`).
  - Abgeschlossene Einheiten vom PC bzw. gesendete löschen (`trainingdata.js` `markWorkoutDeleted`, makeDb
    `deletedWorkouts`). Bekannte Grenze: die Vorschläge „Letztes Mal“ beim Training lesen die Einheiten der
    PC-Datei direkt und sehen eine gelöschte PC-Einheit bis zur nächsten PC-Datei noch.
- **Datensicherung mit Erinnerung**: Overview „Daten sichern“ nach 7 Tagen ohne Sicherung (Settings → Import/Export:
  aus, täglich, alle 3, wöchentlich, alle 14 oder 30 Tage), Knopf „Sichern“ direkt dort, Stand „Letzte Sicherung“
  in der Sicherungskarte (`devprefs.js` `backupReminder`, `prefs.lastBackupAt`, `prefs.firstUseAt`).
- **Startseite und Hilfe: Handy zuerst.** „Konto anlegen“ als Hauptweg, „Sicherung wiederherstellen“ direkt auf
  dem Startbildschirm, die Desktop-App als optionaler Weg. „Pläne“ ohne Plan: „Neuen Plan anlegen“ statt
  „Lege sie am PC an“.
- Geprüft: Handy-Tests (neu: Körperwerte löschen/verschieben vom PC, Supplement vom PC, Koffein verknüpft,
  gesendeter Eintrag, Einheit vom PC, Sicherungs-Erinnerung), Testbrowser 390 px (Startbildschirm, Erinnerung in der
  Overview, „Sichern“ führt zur Sicherung, Erinnerung danach weg), Layout-Prüfung. Am iPhone nicht geprüft.

## Version 1.192.2 (30.11.2026): Fokusrahmen um das ganze Feld

- Fehler (Screenshot des Nutzers, Schnelleintrag „Kohlenhydrate“): Der orange Fokusrahmen lag nur um das innere
  Eingabefeld, nicht um den Kasten mit der Einheit „g“. Jetzt `:focus-within` am Kasten (`.plt-q__box`, ebenso die
  Mengenfelder `.plt-step` am Teller), das innere Feld ohne eigenen Rahmen.
- Geprüft: Testbrowser 390 px (Schnelleintrag, Feld fokussiert), Handy-Tests, Layout-Prüfung. Am iPhone nicht geprüft.

## Version 1.192.1 (29.11.2026): Gelöschte Mahlzeit verschwindet sofort

- Fehler (Meldung des Nutzers 21:13, Screenshot zweimal „Meal 1“ mit „Fasttracking-Werte“): Eine Mahlzeit ohne
  Lebensmittel (nur Fasttracking-Werte) ließ sich im Tagesverlauf nicht löschen – gelöscht wurden nur ihre Einträge,
  und das waren keine. Bei zwei Mahlzeiten derselben Art traf das Löschen zudem immer die erste.
- Jetzt löscht das Handy die Mahlzeit über ihre ID (`nutrition.js` `deleteMeal`): alle Einträge (auch mit am Handy
  unbekanntem Lebensmittel), die Mahlzeit selbst (Löschvermerk, wenn sie am PC ist oder gesendet wurde) und ihre
  Fasttracking-Werte am Handy (`fastdata.js` `dropMealValues`; am PC löscht die Mahlzeit sie mit). Tagesverlauf:
  Wischen und Menü tragen die Mahlzeit-ID. Liste: neuer Knopf „Mahlzeit löschen“ mit „Rückgängig“.
- Geprüft: Handy-Tests (neu: Mahlzeit ohne Einträge, PC-Mahlzeit mit Einträgen, Handy-Mahlzeit, Werte verwerfen),
  Testbrowser 390 px (Fasttracking-Mahlzeit in Liste löschen und zurückholen, im Tagesverlauf löschen, nach Neuladen
  weg), Layout-Prüfung 48 Ansichten 0 Funde. Am iPhone nicht geprüft.

## Version 1.192.0 (29.11.2026): Dieselbe Übung an mehreren Maschinen (wie PC 1.0.259, Schema 88)

- An einer Maschine „Weitere Übung“ mit dem Namen einer Übung an einer anderen Maschine (z. B. „Rear Delt Pull“ am
  zweiten Kabelturm): neue Übung mit eigenem Verlauf, gleicher Name ohne Zusatz. Sie übernimmt Muskelgruppe,
  Widerstandsprofile, Bereich und Muskelfokus (`core.js` `newMachineExercise` liefert `source`,
  `trainingdata.js` `copyExerciseFocus`; Tabelle `exercise_muscle_focus` neu in `TRAIN_TABLES`/`TRAIN_REFERENCES`,
  `overlayCatalog` legt den Fokus vom Handy über den vom PC – auch der Maschinenfokus vom PC bleibt jetzt erhalten).
- Übungsname je Maschine eindeutig (`saveExercise`, `sameNamePerMachine`) – nur mit PC-Daten ab Schema 88; ältere
  Daten: Name überall eindeutig mit Hinweis, die Desktop-App zu aktualisieren.
- Training → Fortschritt: gleiche Namen zeigen die Maschine (Auswahl „Name · Maschine“, Bestenliste klein darunter).
- Geprüft: Handy-Tests (neu: Anlegen ab/vor Schema 88, Fokus übertragen, Name je Maschine), Layout-Prüfung 48
  Ansichten 0 Funde. Am iPhone nicht geprüft.

## Version 1.191.0 (29.11.2026): Body & Longevity → Dashboard (wie PC 1.0.258)

- Neuer Reiter „Dashboard“ (zweiter Reiter nach „Überblick“, `bodydash.js`): alle eingetragenen Körperwerte als
  Kacheln mit Bereich, letztem Wert, Veränderung im Zeitraum (Pfeil), Datum, kleinem Verlauf und Min/Max/Anzahl.
  Zeitraum 30 Tage / 90 Tage (Standard) / 12 Monate / Alles. Ohne Wert im Zeitraum zeigt die Kachel grau den letzten
  bekannten. Tippen öffnet den Verlauf der Messgröße (großes Diagramm, alle Werte). Rechenregeln aus
  `src/domain/bodyDashboard.ts` über `pcdomain.js` (`dashboardTile`, `sparkline`), am PC dieselben.
- Hinweistext hinter dem ⓘ (`card__note`). Neue Farbe `--body` in `app.css`.
- Geprüft: Domain-Tests (7), Testbrowser mit Demodaten bei 320 und 390 px (7 Kacheln, Zeitraumwahl, Tippen öffnet
  den Verlauf), Layout-Prüfung 48 Ansichten 0 Funde. Am iPhone nicht geprüft.

## Version 1.201.0 (30.11.2026): Suche mit Infokarte und Direktlink zum Eintragen (wie PC 1.0.267)

Wunsch des Nutzers: In der Suche jeden Wert, jedes Supplement, jeden Stoff, jede Maschine, Übung und
jedes Medikament eingeben können, genau dazu eine Information sehen und – wenn es sich in LIFESPAN
eintragen lässt – per Direktlink dorthin gelangen.

- Neue Trefferarten: Messwert, Nährstoff (Fasttracking-Katalog), Supplement, Substanz/Medikament
  (nur bei eingeblendetem Superhuman) und Maschine; Laborwerte, Übungen und Lebensmittel bekommen
  ebenfalls eine Infokarte.
- Antippen eines Treffers klappt die Infokarte auf (der erste Treffer ist offen): Einheit,
  Bereich, letzter Wert, Referenz (DGE/EFSA bzw. AKH Wien), Inhalt je Portion usw. – Rechnung in
  `domain/searchInfo.ts` (pcdomain.js `searchInfo`), am PC dieselbe.
- Knöpfe: „Eintragen“ springt direkt ins Feld – Messwert in Body → Eintragen, Laborwert in eine
  neue Blutabnahme mit diesem Parameter, Nährstoff ins Fasttracking von heute, Supplement in eine
  neue Einnahme, Substanz in „Einnahme erfassen“; dazu „Verlauf“ bzw. die passende Datenbank.
- Masterclass-Verweis, wenn es zum Treffer Fragen in den Büchern gibt.

## Version 1.202.0 (30.11.2026): Maschinen in der Suche (wie PC 1.0.268)

Meldung des Nutzers (Video): Nach „Prime Butterfly“ erschien nur die Übung, nicht die Maschine; „In der
Maschinendatenbank“ zeigte 65 ähnliche Maschinen statt genau dieser.

- Maschinen stehen in der Suche mit Hersteller vor dem Namen („Prime Hybrid | Pec/Rear Delt“), wenn er im Namen fehlt,
  und werden auch über die Übungen an ihnen, Serie, Nummern, Schlagworte und Muskeln gefunden (`machineLabel`,
  `machineKeywords` in `domain/searchInfo.ts`); im Training benutzte Maschinen stehen weiter oben.
- PC: Der Direktlink zeigt nur noch diese eine Maschine mit offenen Details („Filter zurücksetzen“ zeigt alle).

## Version 1.226.0 (02.12.2026): Erklärung je Kachel in „Eine Nacht im Detail“, automatischer Restday (wie PC 1.0.293)

- Sleep → Letzte Nacht im Detail (`heart.js`): jede Kachel (Schlafwert, Kontinuität, Zyklen, Effizienz,
  Hauttemperatur, Teilwerte, Nightly Recharge, Herzschlag-Intervalle) hat einen Info-Knopf (`data-act="night-info"`,
  `logs.js`); darunter klappt auf, was das Feld misst, wie der Wert zu deuten ist und wie man ihn beeinflusst. Texte
  aus `src/domain/nightInfo.ts` über `wearabledata.js` (neu erzeugt). Hauttemperatur als Kachel wie am PC.
- Training: Restdays, die der PC automatisch an Tagen ohne Training einträgt (Schema 100, `auto_filled`), stehen mit
  „automatisch – an diesem Tag kein Training eingetragen“ in der Liste (`checklistdata.js` `dayStatusOf` liefert
  `autoFilled`). Eigene Angabe am Handy macht ihn zur eigenen (`auto_filled` 0 – nur mitgeschickt, wenn die Zeile das
  Feld vom PC kennt). Test in `checklistdata.test.mjs`.
- `startpaket.json` neu (Schema 100), `app.bundle.js` neu erzeugt.

## Version 1.225.0 (02.12.2026): Herzschlag-Intervalle (PPI), Recovery-Indikator, Westside „Plyo Swing“ (wie PC 1.0.293)

- Sleep → Letzte Nacht im Detail (`heart.js`): Block „Herzschlag-Intervalle (PPI) der Nacht“ (`ppiHtml`, Kennzahlen
  RMSSD, SDNN, pNN50, Ø Intervall, Ø Puls; gerechnet am PC, Spalten `ppi_*` in `wearable_sleep`, Schema 99) und
  „Recovery-Indikator laut Polar (v4)“ im Nightly-Recharge-Block (`recoveryIndicatorText`); `wearabledata.js` neu.
- Kennzahlen in Sleep/Heart als `.stat--wide` (`app.css`): Spalten ab 9,5rem, die umbrechen statt sich zu quetschen;
  rechte Spalte der Nachtliste (`.meal-item__side`) ohne Umbruch. Layout-Prüfung jetzt mit einer Uhr-Nacht in den
  Demodaten: 111 Ansichten, 0 Funde (vorher 50 Funde in Sleep, die ohne Uhr-Daten nicht auffielen).
- Neuer Hersteller Westside mit „Plyo Swing“ (Plate Loaded, ID `westside-plyo-swing`), Muskelfokus wie Beinpresse
  (Muster `leg_press` in `gripFocus.ts`; `pcdomain.js` und `focusdata.js` neu erzeugt).
- `startpaket.json` neu (Schema 99, 3.107 Maschinen). Das Bild kommt mit dem Bilder-Nachtrag (Import/Export →
  Maschinenbilder → „Alle laden“).
- `app.bundle.js` neu erzeugt.

## Version 1.224.0 (02.12.2026): Buch „Die Masterclass Biomechanik“ und Teilwert „Lange Wachphasen“ (wie PC 1.0.293)

- iCoach.me: fünftes Buch „Die Masterclass Biomechanik“ (97 Seiten, 4 Teile mit 32 Kapiteln, Glossar und
  Quellenverzeichnis) unter Downloads und als Gruppe „Masterclass Biomechanik“ in Ask iCoach.me (363 Fragen, IDs
  B<Teil>-<Nr>). `icoach.js`: `BOOK_FILES.biomechanik` (`/media/icoach/books/iCoachMe_Die_Masterclass_Biomechanik.pdf`,
  wie die anderen Bücher mit Passwort verschlüsselt) und `FAQ_FILES` (`icoach/icoachme-faq-biomechanik.json`);
  `pcdomain.js` neu erzeugt (`BOOKS`, `BOOK_ORDER`).
- Sleep-Score-Teilwert „Lange Unterbrechungen“ heißt jetzt „Lange Wachphasen“ (gemeinsame Liste `SLEEP_SCORE_PARTS` in `wearabledata.js`). Anlass: Die PC-Layoutprüfung fand bei 1280 px eine zu schmale Spalte.
- `wearabledata.js` und `app.bundle.js` neu erzeugt.

## Version 1.223.0 (02.12.2026): Gerätemuster mit Bildern bestätigt (wie PC 1.0.292)

- Muskel-Körperkarte und Info zur Muskelverteilung: Die 1.407 vom Nutzer per Bild bestätigten Kraftgeräte zählen mit ihrem
  Bewegungsmuster (808 feste Muster, 100 Kombigeräte, 499 Mehrzweckgeräte ohne Muster); Daten kommen über
  `focusdata.js` und `pcdomain.js` (beide neu erzeugt). `focusinfo.js` `patternOf` rechnet jetzt mit `gripPatternOf`
  des PCs (vorher eigene Nachbildung): gleiche Kombigeräte-Regeln, „eigener Übungsname an der Maschine“ und das Muster
  aus dem Gerätenamen für Maschinen auf keiner Liste. Enthält 1.222.0 und 1.221.1.

## Version 1.222.0 (02.12.2026): Normalbereich von HRV und Schlag-zu-Schlag-Intervall (wie PC 1.0.291)

- Sleep → Letzte Nacht im Detail (`heart.js`): Polar liefert über v4 für HRV und Schlag-zu-Schlag-Intervall den
  Mittelwert des Normalbereichs als 0, nur die Streuung (geprüft am 02.12.2026). Dann zeigt die Karte den eigenen
  Schnitt der Nächte in den 28 Tagen davor (ab drei Nächten) mit Polars Streuung, beschriftet als „eigene
  Rechnung“ (Entscheidung des Nutzers). `rechargeBaselines(rec, w.recovery)` und `baselineSourceText` aus
  `src/domain/wearable.ts` des PCs; `wearabledata.js` neu gebündelt. Enthält 1.221.1.
- Menü → „Prime | Charged“: Ist „Charged“ gewählt, leuchtet die Schrift orange (`primemode.js` Klasse
  `mode-switch__charged`, `app.css` `.drawer__mode`), wie am PC.

## Version 1.221.1 (02.12.2026): Laborwerte auf sehr schmalen Handys

- Health → Blutabnahme: Unter 361 px Breite steht der Wert unter dem Namen statt daneben (`app.css`
  `.lab-values__row`). Die Layout-Prüfung 26 hatte bei 320 px lange Parameternamen gemeldet: gequetscht und ein
  Einzelbuchstabe in der Trennung.

## Version 1.221.0 (02.12.2026): Polar AccessLink v4 – Anzeige und Herkunft der Wachphasen (wie PC 1.0.288)

- Sleep → Letzte Nacht im Detail (`heart.js`): Teilwerte des Sleep Score, „Unterbrechungen laut Polar“ (gesamt,
  über 90 s, kurz) und bei Nightly Recharge der Normalbereich laut Polar (HRV, Schlag-zu-Schlag-Intervall,
  Atemfrequenz, je Mittelwert und Bereich). Rechnungen aus `src/domain/wearable.ts` des PCs (`rechargeBaselines`,
  `sleepScoreParts`, `interruptionCountText`); `wearabledata.js` neu gebündelt (bringt auch die Zeiträume bei
  Zusammenhängen und die Prüfung „Dauer > 0“ vom PC mit). Die Daten holt der PC über die zusätzliche v4-Verbindung.
- Herkunft der Wachphasen (`awakenings_origin`, `awakenings_long_origin`, wie PC Schema 97): `logsdata.saveSleep`
  behält sie, solange der Wert unverändert ist, sonst gilt er als eigene Angabe. Formular-Hinweis „Von Polar
  gezählt“ bzw. „Aus dem Hypnogramm der Uhr gezählt“. Die Rückgabe schickt die Felder nur, wenn gesetzt.

## Version 1.220.0 (02.12.2026): Wachphasen gesamt und über 90 s (wie PC 1.0.286)

- Sleep → Nacht erfassen/bearbeiten: „Wachphasen gesamt“ und neu „Wachphasen über 90 s“ (0–50, höchstens so viele
  wie gesamt; Prüfung wie `sleep::save`). Liste: „3 Wachphasen (1 über 90 s)“.
- Am PC füllt der Polar-Import beide Werte aus dem Hypnogramm; das Handy bekommt sie mit der nächsten PC-Datei.
- Rückgabe an den PC: `awakenings_long` nur, wenn gesetzt (ältere PCs vor Schema 96 kennen das Feld nicht). Ein
  Entwurf ohne das Feld (z. B. aus Quick Fill) behält den bisherigen Wert.

## Version 1.219.0 (02.12.2026): Prime | Charged (wie PC 1.0.285)

Wunsch des Nutzers (01.12.2026, Variante C freigegeben): zwei Ansichten der ganzen App. **Charged** ist die App wie
bisher; **Prime** ist ruhig und fest – Erfassen geht überall wie gewohnt, ausgeblendet werden nur Auswertungen,
Diagramme und Zusatzreiter. Regeln für PC und Handy in `src/domain/appMode.ts` und `primeView.ts` (pcdomain
`appMode`, `primeView`), am Handy in `primemode.js`.

- Schalter „Prime | Charged“ im Menü unter „Suchen“ und unter Settings → Darstellung. Die Wahl gilt nur für dieses
  Handy (`S.prefs.appMode`, geht nicht an den PC); Voreinstellung „Charged“.
- Overview in Prime: Erholungswert mit einem Satz (Farbe, Einordnung und Empfehlung nur mit Einwilligung unter
  Settings → Hauptziele), Schlaf, HRV und Gewicht, Tagesliste Training, Ernährung und Supplemente, „Hinweis des Tages“
  (sonst der erste offene Punkt mit „Öffnen“).
- Sleep: „Letzte Nacht und 7 Tage“ und die Einträge. Recovery: Tagesaussage, ANS-Werte und Einschätzungen.
  Nutrition → Tagebuch ohne Mikronährstoffe. Body → Überblick: Gewicht, Körperfett und Taille mit Trend. Health:
  „Auf einen Blick“ (nächster Termin, auffällige Laborwerte) über den Blutabnahmen. Insights: höchstens drei
  wichtigste Aussagen. Reiter mit Auswertungen fehlen in Prime (Training Cardio und Review, Nutrition Verlauf, Body
  Dashboard, Protocols, Vergleich, Health Verlauf, Heart, Bericht); der gerade offene Reiter bleibt.
- „Seite anpassen“ zeigt in Prime nur die Karten der Kurzansicht.
- Koffein (Wunsch des Nutzers 02.12.2026): Neu eingetragene Getränke zählen mit ihrer Menge (ml) zum Wasserhaushalt,
  wie am PC in Schnellerfassung und Tagebuch – im Tagebuch, im Tagesverlauf, in der Eingabe für alles und im
  Koffein-Zeitstrahl (`caffeinedata.addIntake` setzt `in_water`). Der Wasserhaushalt rechnet dafür jetzt auch die
  Koffein-Einträge vom Handy mit (`pcdb.makeDb` `caffeine`), vorher nur die vom PC. Die Meldung nennt die ml.

## Version 1.218.1 (02.12.2026): Eigene Eagle-Geräte mit dem Katalog zusammengelegt

- `startpaket.json` neu (3.106 Maschinen): 5 eigene Eagle-Geräte (dasGym 75, 39, 47, 57, 123) tragen jetzt Name,
  Serie, Nummer, Maße und Bild aus dem Katalog; ihre IDs, dasGym-Nummern und der Trainingsverlauf bleiben, die 5
  doppelten Katalogeinträge sind entfernt. Bilder im Maschinenbilder-Nachtrag 02.12.2026 10:58.

## Version 1.218.0 (02.12.2026): Startpaket mit Cybex Eagle

- `startpaket.json` neu (Schema 95, 3.111 Maschinen: +20 Cybex Eagle aus dem Katalog „Eagle Selectorized
  Strength“, z. B. Chest Press 11000, Leg Press 11040, Glute 11170; Maße, Gewicht und Katalogpunkte in
  Besonderheiten und Notiz). Bilder dazu im Maschinenbilder-Nachtrag 02.12.2026 10:23.

## Version 1.217.0 (02.12.2026): Longevity-Gesamtbild, PhenoAge, Maschinen blättern (wie PC 1.0.283)

- Body & Longevity → Überblick: neue Karten „Gesamtbild nach Bereichen“ (7 Bereiche mit Grenze und Quelle je Wert,
  neu Taille, Taille/Größe, Blutdruck, HbA1c, Nüchternglukose, hs-CRP, ApoB, LDL, Lp(a), Triglyceride) und
  „Phänotypisches Alter (PhenoAge)“ nach Levine 2018 (`longevityview.js` `areasHtml`, `phenoHtml`; Rechnung
  `pcdomain.js` `longevityAreas`, `phenoAge`). Ampel und Einordnung nur mit Einwilligung.
- Health → Labor → Parameter: Vorgabebereiche für Omega-3-Index, Albumin, Lymphozyten (%), MCV, RDW, AP und Homocystein mit
  genannter Quelle (Zentrallabor MHH bzw. Harris & von Schacky); Feld heißt jetzt „Vorgabebereich“.
- Maschinendatenbank (Meldung des Nutzers mit Video 02.12.2026): „Weitere anzeigen“ funktioniert wieder (die Aktion
  hieß wie der Knopf „Anderes Training, Cardio oder nachtragen“ – `train-more` – und wurde überdeckt; jetzt
  `train-db-more`, neuer Test `actions.test.mjs` prüft, dass jeder Aktionsname nur einmal vorkommt). Miniaturen in
  der Liste öffnen das Bild groß (`MI.thumbButton`). In den Details: „‹ Zurück zur Datenbank“ unter dem Bild, Knöpfe
  ‹ › mit „x von y“ und Wischen nach links/rechts zur nächsten bzw. vorigen Maschine der gefilterten Liste
  (`dayswipe.js` gilt jetzt für jedes Element mit `data-day-swipe`, Schlüssel `machine`); „Zurück“ springt zur
  zuletzt angesehenen Maschine in der Liste.

## Version 1.216.0 (02.12.2026): Belastung und Erholung (wie PC 1.0.282)

Recovery → neue Karte „Belastung und Erholung“ (`connections.js` `loadRecoveryCard`, Rechnung `pcdomain.js`
`loadRecovery`): 8 Wochen mit Belastung und Veränderung zur Vorwoche, ACWR, HRV und Ruhepuls gegen den eigenen
Normalbereich, Erholungswert und Muskelkater je Region. Stufe („Im üblichen Bereich“, „Beobachten“, „Entlasten“) und
Empfehlung nur mit Einwilligung, sonst nur Werte. Am Handy je Woche eine kurze Liste (2 Spalten bei 390 px) statt der
Tabelle des PCs. Uhrdaten kommen wie bisher mit der PC-Datei.

## Version 1.215.1 (02.12.2026): Kachelnamen ohne Einzelbuchstaben

Fund der Layout-Prüfung am PC des Nutzers (Edge unter Windows trennt Deutsch nicht selbst): In Body & Longevity →
Überblick brach „Skelettmuskelmasse“ bei 390 px so um, dass ein einzelner Buchstabe allein stand. Die Kachelnamen
laufen jetzt über `softHyphenate` (`longevityview.js`, wie die Dashboard-Kacheln) und trennen an Wortfugen
(„Skelett-muskel-masse“). PC 1.0.281: Kacheltitel im Longevity-Überblick ebenso.

## Version 1.215.0 (02.12.2026): Layout-Durchgang (wie PC 1.0.281)

Die Layout-Prüfung (`scripts/tools/layout/app-layout.mjs`) öffnet jetzt auch zugeklappte Bereiche und die
Unteransichten (`[data-go]`) und meldet wie am PC unterschiedlich hohe bzw. versetzte Felder in einer Zeile und Text
in zu schmalen Spalten. 105 Ansichten auf 320, 390 und 430 px: 12 Funde, alle behoben (0 Funde):

- Tagesnavigation, Sortierknöpfe im Training: Knöpfe 48 px hoch und an der Unterkante ausgerichtet.
- Settings-Raster: Felder mit ein- und zweizeiliger Beschriftung stehen auf einer Linie.
- Zielvorschläge ohne Einzug; Zeilen brechen sauber um, der Knopf bleibt rechts.
- Trainingszeilen: Name und Knöpfe brechen bei schmalen Bildschirmen um statt sich zu überlagern.
- Makroziele: Status unter 440 px in eigener Zeile rechtsbündig.

## Version 1.214.0 (01.12.2026): Startpaket mit Maxpump und neuen Einzelgeräten

- `startpaket.json` neu (Schema 95, 3.091 Maschinen: +176 Maxpump in Elite, Evolution, Plate Loaded, GluteMax,
  Bench & Racks; MegaMass Xpload Linear Press; gym80 4847 Basic Decline Bench; Matrix Rower; Hammer Strength
  H-Squat). Bilder dazu im Maschinenbilder-Nachtrag.

## Version 1.213.0 (01.12.2026): Superhuman → Zyklus

- Neuer Reiter „Zyklus“ (`cycle.js`, wie PC 1.0.280 `CycleTab.tsx`), sichtbar bei „weiblich“ im Profil bzw. nach
  Schalter in `ui.cycle_profile`: Heute (Zyklustag, Phase, nächste Periode, fruchtbares Fenster, Verhütung), Tag
  erfassen (Blutung, Binden/Tampons/Tasse, Koagel, Schmerz, 22 Symptome mit Stärke, Stimmung/Energie/Libido,
  Basaltemperatur, Zervixschleim, LH- und Schwangerschaftstest, Notiz), Kalender, Auffälligkeiten (FIGO), Zyklen,
  Verknüpfungen je Phase, Labor mit Zyklustag, Medikamente im Zyklus, Verhütung/Lebensphase/Diagnosen.
- Daten: PC-Tabelle `cycle_day` (KEEP_TABLES, TABLE_SINCE 95) plus Handy-Einträge in der Ablage „super“
  (`superdata.cycleDaysOf/saveCycleDay/deleteCycleDay`), gehen mit „An den PC senden“ zurück; Profil über
  `pcsettings` (SYNC_KEYS `ui.cycle_profile`). Rechnung `D.cycle`.

## Version 1.212.0 (01.12.2026): Suche führt zu den Eingabefeldern, Zeit zum Verteilen bei NEAT

- Suche: feste Eingabefelder als Treffer „Eingabe“ (`D.entryFields`, wie PC 1.0.279) – Schritte, jede Alltagsbewegung,
  Schlaf (Zu Bett, Aufwachen, Einschlafdauer, Wachzeit, Wachphasen, Qualität, Effizienz), Nickerchen, Tag einschätzen,
  Blutzucker, Griffkraft, Lebensstil-Notiz, Wasser, Koffein, Mahlzeit. „Eintragen“ öffnet das Formular und setzt den
  Cursor ins Feld (`searchview.openField`). Tätigkeitswörter wie „eingeben“, „eintragen“, „wo trage ich … ein“ werden
  übergangen (`globalSearch.coreQuery`).
- Fasttracking bearbeiten: Meldung „null is not an object (evaluating 'e.errors[…]')“ nach dem automatischen
  Speichern – die Fehlerliste wurde auf null gesetzt, das Neuzeichnen stürzte ab; jetzt leere Liste (`diarysupp.js`).
- NEAT: zweiter Balken unter den Schritten – eingetragene Minuten gegenüber der Zeit seit dem Schlafende (eigene Nacht,
  sonst Uhr) bis jetzt; frühere Tage bis zum Zubettgehen bzw. Mitternacht (`D.neatTime`).

## Version 1.211.0 (01.12.2026): Gym-Maschinen als Kacheln

- Meine Gyms → Maschinen als Kacheln (Bild 96 px statt 48 px, mehrere je Zeile), sortierbar nach Muskelgruppe
  (Gruppen der Körperkarte, alphabetisch; Cardio und „Ganzkörper, Zubehör, Racks, Tower und Stationen“ zum Schluss),
  A–Z oder Nr. (`D.gymMachineOrder`, wie PC 1.0.278). Notiz nur über 📝 (zeigt und bearbeitet sie).

## Version 1.210.1 (01.12.2026): Schlüssel mit Punkt

- Neue Schlüssel aus Google AI Studio („AQ.…“) wurden abgelehnt, weil „.“ nicht erlaubt war – jetzt erlaubt (wie PC 1.0.277).

## Version 1.210.0 (01.12.2026): Bildersuche mit Gemini und Knopf „In Google Lens öffnen“ (wie PC 1.0.276)

- `imagesearch.js`: Bei „Bei Google suchen“ fragt die App Gemini (mit Google-Suche, Schlüssel
  `lifespan.gemini.key`) und Cloud Vision gleichzeitig – je nachdem, welche Schlüssel hinterlegt sind. Auswertung in
  pcdomain `geminiSearch` (gemeinsamer Abgleich mit der Maschinendatenbank). Anzeige „Gemini erkennt …“, Quellen.
- Knopf „In Google Lens öffnen“ (öffnet `https://lens.google.com/`; das Foto dort noch einmal wählen).
- Settings → Daten → Bildersuche: zwei getrennte Schlüssel (Gemini, Cloud Vision).

## Version 1.209.1 (01.12.2026): Menüleiste kommt nach dem Speichern wieder

- Fehler (Video des Nutzers): Nach dem Ändern einer Menge in der Mahlzeitliste blieb die untere Leiste verschwunden.
  Grund: Beim Tippen wird sie ausgeblendet (`is-typing`); wird das Feld mit Fokus neu gezeichnet, meldet iOS kein
  „focusout“. Jetzt prüft `navshell.clearStaleTyping` nach jedem Neuzeichnen, beim Schließen der Tastatur und beim
  nächsten Tippen, ob noch ein Eingabefeld den Fokus hat.

## Version 1.209.0 (01.12.2026): Open Food Facts sofort übernehmen, Mahlzeiten bearbeiten

- Open Food Facts (`offui.js` `takeOff`, wie PC): Ein Treffer in der Lebensmittelsuche wird sofort als eigenes
  Lebensmittel angelegt (mit Strichcode) und eingetragen – kein Formular mehr. Gleicher Strichcode oder gleicher Name
  und Marke: das vorhandene wird genommen, nichts überschrieben. Auch ein gescannter Strichcode aus Open Food Facts
  ist sofort angelegt und ausgewählt. Nur bei fehlenden Pflichtwerten öffnet sich das Formular.
- Mahlzeiten (Liste): Menge je Eintrag und Uhrzeit der Mahlzeit direkt änderbar (`nutrition.setItemAmount`,
  `setMealTime`) – auch Einträge vom PC: der neuere Stand geht beim nächsten Senden an den PC (der PC übernimmt beim
  Import den neueren Stand).
- Teller-Kurzzeile darf zwei Zeilen haben (kcal bei 320 px sichtbar). Knopf „Jetzt“ neben der Uhrzeit entfällt (die aktuelle Uhrzeit steht schon im Feld).
- Settings → Darstellung: Beschriftung der Leiste „Rechts vom „+““ und „Links vom „⋮““ (stimmt mit der heutigen Leiste überein); Datums- und Zeitfelder ragen auf dem iPhone nicht mehr über die Karte (z. B. Tageswechsel).

## Version 1.208.0 (01.12.2026): Bildersuche erkennt Übersetzungen und Synonyme (wie PC 1.0.275)

- Abgleich in pcdomain `imageSearch`: „Abdominal“ findet „Bauchmuskulatur“, „Leg Curl“ den „Beinbeuger“, „Seated“ das
  „Sitzend“; ein anderer Hersteller in Googles Begriffen zählt weniger.

## Version 1.207.0 (01.12.2026): Bildersuche im Gym, Menü-Suche, Wasser-Sprung (wie PC 1.0.274)

- Gym → Maschine hinzufügen: „📷 Bildersuche“ unter dem Feld (`imagesearch.js` mit Ort „gym“); die Vorschläge stehen
  mit Bild in der Trefferliste (`gymMachinePick.pickByIds`), jede Zeile hat „+ Zum Gym“ (Aktion `gym-add`, Liste
  bleibt stehen).
- Menü: Das Feld „Suchen …“ war nicht anwählbar (Tipp kam in `navshell.js` nicht an) – öffnet jetzt die Suche und
  setzt den Cursor im selben Tipp (Tastatur auf dem iPhone).
- Schnell erfassen → Wasser springt direkt zur Karte „Wasserhaushalt“ (`water-card`), knapp unter die Kopfleiste.
- Hinweis unter 70 % (Mikronährstoffe) nennt nur Supplements, die schon eingenommen wurden.

## Version 1.206.0 (01.12.2026): Bildersuche für Maschinen (wie PC 1.0.273)

- Suche → „📷 Bildersuche“ (`imagesearch.js`): Foto aufnehmen oder wählen, verkleinern (1024 px), nur auf Tippen
  „Bei Google suchen“ an Google Cloud Vision (`fetch` ohne Referrer/Cookies, eigener Schlüssel). Ergebnis: Vermutung,
  Begriffe (antippen = suchen), passende Maschinen aus dem Katalog (pcdomain `imageSearch`), Seiten mit dem Bild.
- Schlüssel: Settings → Daten und Datenschutz → Bildersuche; nur im `localStorage` dieses Handys
  (`lifespan.vision.key`), in keiner Rückgabe- oder Kontodatei.
- `TABLE_SINCE`: `local_secret` (Schema 94, bleibt am PC). Die PC-Exportdatei enthält seit 1.0.273 keine
  `wearable_connection`-Zeilen mehr (Polar-Zugangsdaten).

## Version 1.205.0 (01.12.2026): Wasser im Tagesverlauf, Maschine | Übung, Gym80 (wie PC 1.0.272)

- Tagesverlauf → „Neuer Eintrag“: 💧 öffnet die vier Glasgrößen; ein Tipp trägt ein Glas zur gewählten Uhrzeit ein
  (`addWaterGlass` in `pcdb.js`), die Glasgröße im Wasserhaushalt bleibt. Das Fenster bleibt jetzt auch bei 320 px in
  der Karte (vorher ragte es 80 px hinaus).
- Training: Übung an einer Maschine heißt „Maschine | Übung“ (`exLabel`, `searchInfo.exerciseWithMachine`).
- Hersteller „gym80“ erscheint als „Gym80“ (`MANUFACTURER_ALIASES` in `core.js`).
- Health → Blutabnahme: „Wert hinzufügen“ und „Ganze Gruppe hinzufügen“ bündig.

## Version 1.204.0 (01.12.2026): Blutwerte und Zufuhr im Verlauf (wie PC 1.0.271)

Plan „Auswertungs-Lücken“ Schritt 2: Health → Labor → Verlauf → „Blutwerte und Zufuhr“ zeigt je Blutwert bis zu 10
Abnahmen mit Diagramm (Blutwert, darunter Ø Zufuhr der 90 Tage davor, wenn erfasst), Veränderung seit der ersten
Abnahme und einer schmalen Tabelle (Wert fett, Zufuhr und erfasste Tage darunter). Neu verknüpft: Omega-3-Index ↔
EPA + DHA, auch für einen selbst angelegten Parameter dieses Namens (`labIntakeCourse`, `linkFor` aus pcdomain
`labNutrition`). Die neuen mitgelieferten Parameter des PC (Migration 0092) kommen mit dem nächsten PC-Export.

## Version 1.203.0 (30.11.2026): Einflüsse auf Schlaf und Erholung (wie PC 1.0.269)

Plan „Auswertungs-Lücken“ Schritt 1 (`claude/plan-auswertungsluecken-2026-11-30.md`): neue Karte in Insights und
Sleep. Einflussgrößen des Vorabends (Koffein ab 14 Uhr, mehr Koffein als üblich, Alkohol ab 10 g, späte
Mahlzeit, spätes Training, viel getrunken ab 20 Uhr, hohe Trainingsbelastung, Hormongabe bei eingeblendetem
Superhuman) gegen Schlafdauer, Einschlafdauer, Wachzeit, Tiefschlaf, HRV und Ruhepuls am Morgen – Rechnung
`domain/connMatrix.ts` (pcdomain `connMatrix`), je Gruppe mindestens 5 Nächte. Zahlen immer; Färbung und
„Auffällig“ nur mit Einwilligung. Am Handy je Einflussgröße eine aufklappbare Zeile mit Kacheln statt Tabelle.

## Version 1.226.1 (03.12.2026): Griffkraft-Verlauf, Biomechanik für alle Maschinen, Mahlzeit belegt/frei, Live-Strichcode

- Body & Longevity → Griffkraft: Im Verlauf sind die letzten 7 Messungen sichtbar, ältere erreichst du über die
  Bildlaufleiste der Liste (`data-limit-rows="7"`, wie am PC).
- Training → Datenbank → Maschine: „Biomechanik-Analyse“ für jede Maschine (wie PC 1.0.294). Eigenes Modell, sonst ein
  vergleichbares Gerät desselben Bewegungsmusters (`biomechanicsTarget` aus pcdomain.js), sonst Auswahl im Modul.
  Das Hebel-Labor liegt als Kopie in `mobile/biomechanik/` (muss gleich `public/biomechanik/` sein, Test
  `biomech.test.mjs`; im Service Worker vorgeladen). Körpergröße aus dem Profil, Gewicht = letzte Messung in Body &
  Longevity (URL-Parameter `groesse`, `gewicht`, `gewichtDatum`; mit Wert steht statt des Reglers die Quelle).
- Nutrition → Mahlzeit wählen: Einträge mit „– belegt“ (orange) bzw. „– frei“ (grün) für den Erfassungstag.
- Nutrition → Scanner: „Strichcode scannen“ – Kamera-Ebene (`barcodescan.js`), liest mit dem BarcodeDetector des
  Browsers, sonst mit `decodeBarcode` (pcdomain.js, gleiche Rechnung wie am PC). Treffer: eigenes Lebensmittel →
  Menge wählen; Open Food Facts → als Lebensmittel anlegen und auswählen; sonst Etikett fotografieren, der Code wird
  ins Formular übernommen. Dazu „Foto mit Strichcode“ und Eingabe von Hand.

## Version 1.227.0 (03.12.2026): Etikett besser erkennen, Mahlzeit-Foto mit KI (wie PC 1.0.295)

- Etikett scannen: Portion („pro Portion (30 g)“, „Portionsgröße“, „Serving size“ …), Marke („Hersteller:“, „Vertrieb:“),
  Brennwert „kJ/kcal 1569/375“, Tabellen mit der Portion in der ersten Spalte und Etiketten nur je Portion
  (auf 100 g/ml umgerechnet) – `enhanceScan`/`applyEnhanced` aus pcdomain.js, gleiche Regeln wie am PC.
- Mahlzeit-Foto mit KI (`mealai.js`): Foto (≤ 1024 px) und feste Frage gehen nur nach „Mit KI erkennen“ und nur mit dem
  eigenen Gemini-Schlüssel an Google. Die Vorschläge erscheinen in der Freitext-Liste; fehlt ein eigenes Lebensmittel,
  „Mit Schätzwerten anlegen“ (Notiz: Schätzwerte von Gemini).

## Version 1.228.0 (03.12.2026): Evolve-Lerngrafiken (wie PC 1.0.297)

- iCoach.me → Evolve: 22 Module (neu ohne Videos: Longevity, Biomechanik, Muskelkatalog, Coach-Werkzeuge,
  Querverbindungen, Quiz). Im Modul die Lerngrafiken nach Stufen (eingeklappt), Betrachter mit Wischen bzw. ‹ ›,
  „Auflösung zeigen“ bei Coach-Check; Suche über alle Grafiken unter den Kacheln. Regeln aus pcdomain.js
  (`D.evolve`, `src/domain/evolve.ts`).
- Pakete wie die Herstellerpakete: `evolve/index.json` und 66 Pakete `evolve/Evolve-<Modul>-<n>.json` (WebP 1080 × 1920
  als Base64, je ≤ 3,5 MB, zusammen 189 MB), dazu Katalog `evolve/evolve.json` und Quiz `evolve/quiz.json`. Im Modul
  „Modul laden (… MB)“, unter den Kacheln „Alle Module laden“ – die Grafiken landen im Speicher `lifespan-evolve`
  (rund 145 MB), geladene Pakete merkt sich `localStorage` `lifespan.evolve.pakete`. Der Betrachter liest die Grafik
  direkt aus dem Speicher (Blob-Adresse), auch ohne Internet und ohne Service Worker. Ändert sich `version` im Katalog,
  leert die Seite den Speicher (`lifespan.evolve.version`).
- Quiz als Text (1.258 Fragen): Masterclass wählen, Frage lesen, „Auflösung zeigen“, „Gewusst“ / „Nochmal“,
  „Überspringen“; Stand mit Balken, „Von vorn beginnen“, Suche in Frage und Auflösung. Fortschritt im Browser
  (`lifespan.evolve.quiz`). Eingaben im Modul-Fach (`#sheet-root`) leitet `app.js` an `icoachInput` weiter.
- Service Worker: eigener Speicher `lifespan-evolve` (bleibt beim Versionswechsel). Pakete `Evolve-*.json` werden nicht
  zusätzlich abgelegt; `evolve.json`, `quiz.json` und `index.json` online frisch, offline aus dem Speicher.
- Dateien erzeugt `scripts/60-evolve-grafiken-einrichten.cmd` in `mobile/evolve/` (nicht versioniert, `.gitignore`).
  Veröffentlichen: neben den App-Dateien (`app.bundle.js`, `sw.js`, `app.css`, …) die 69 Dateien aus `mobile/evolve/`
  nach `app/evolve/` hochladen.

## Version 1.229.0 (04.12.2026): Evolve – Reihenfolge, Fortschritt, eigene Videos (wie PC 1.0.298)

- Module in der neuen Reihenfolge (`D.COACH_MODULES`): Coach-Werkzeuge, Muskelkatalog, Biomechanik, Training,
  Muskelaufbau, dann wie die Menüs; am Ende Mindset, Querverbindungen, Quiz.
- Fortschritt: gesehene Lerneinheiten in `localStorage` `lifespan.evolve.gesehen` (Regeln `D.evolve.parseSeen`,
  `markSeen`, `moduleProgress`, `progressOf`, `quizProgress`). Kachel mit Prozent und Balken, im Modul
  „Fortschritt x/y · z %“, „Weiter mit …“, „Fortschritt zurücksetzen“ (zweimal tippen), je Stufe Balken und x/y,
  ✓ an gesehenen Einheiten.
- Eigenes Video je Lerneinheit: im Betrachter „Video hinzufügen“ (MP4, M4V, WebM, MOV, bis 1 GB), gespeichert im
  Speicher `lifespan-evolve` unter `evolve/videos/<Nummer>`; „Video abspielen“ / „Grafik zeigen“, „Video ersetzen“,
  „Video entfernen“ (zweimal tippen); ▶︎ in der Liste. Neue Katalogversion löscht nur die Grafiken
  (`clearGraphics`), nicht die Videos. Videos bleiben auf dem Handy.
- Body & Longevity: „Zeiträume vergleichen“ ist kein eigener Reiter mehr, sondern steht unten im „Verlauf“ (Prime ohne).
- Meine Gyms → Gym → „Maschinenliste als PDF“ (Haken „mit Bestwerten“): Bild, Nr., Name, Hersteller/Serie, Notizen,
  letzte eigene Einstellungen je Übung, auf Wunsch Bestwerte; Regeln `D.gymMachinePdf`, Teilen bzw. Link.
- Nutrition → Mahlzeit erfassen: Scanner-Symbol rechts im Suchfeld öffnet Strichcode, Mahlzeit-Foto mit KI und
  Etikett an einer Stelle (`plt-scan`, `scan-ai`, `scan-label`); Mahlzeit-Foto erst nach „Mit KI erkennen“ an Google.
- Body & Longevity → Check-Ins neu (Vorschlag A + B): Posen-Raster mit letztem Foto je Pose, „Ganzes Check-In
  aufnehmen“ (Pose für Pose), Vorher/nachher nebeneinander oder mit Schieber und Körperwerten (`D.checkinView`).
- Body & Longevity → Posing (neu, `posing.js`): Herren/Damen, Klassen, Posen-Karten mit eigener Figur, Lernkarte
  (Ausführung, Fehler, Fokus, Muskelkarte, „Gelernt“), Üben neben dem eigenen Check-In-Foto mit Checkliste und
  Halte-Timer; Regeln `D.posing`.
- Geprüft: `node --test *.test.mjs` (238 bestanden), Layout-Prüfung 111 Ansichten bei 320/390/430 px ohne Funde,
  Video speichern/abspielen/neu laden/entfernen im 390-px-Format mit Playwright durchgespielt.
- „Letztes Mal“ (1.229.0): Eine am Handy gelöschte Einheit vom PC verschwindet sofort aus „Letztes Mal“ und der
  Nutzungszählung – `trainingdata.js::overlayCatalog` rechnet `last` und `usage` ohne die Einheiten mit Löschvermerk
  neu (vorher erst nach dem nächsten Abgleich).
- Gerätemuster der 122 neuen Maschinen (`focusdata.js`, PC `machinePatternsNachtrag.ts`) und Startpaket neu
  (3229 Maschinen).

### Handy ganz ohne PC (1.229.0, Auftrag 04.12.2026)

- Apple Health und andere Exporte: Puls je Minute und Schritte je 5 Minuten (`vendor.series`) gehen in
  `heart_rate_day` bzw. `wearable_day.step_samples` (Herkunft wie am PC `VENDOR_LABELS`, z. B. „Apple Health“; gleiche
  Minute = neuer Wert wie `upsert_heart_day`). Ablage `parity` (Tabellen erweitert um `heart_rate_day`,
  `wearable_day`, `wearable_sleep`, `wearable_recovery`), geht mit „An den PC senden“ an den PC (Abgleich über Datum +
  Herkunft). Health → Heart und „Schritte über 24 Stunden“ zeigen die Werte sofort.
- Import/Export → **Polar-Datenexport** (`polarexport.js`, Karte in `wearableui.js`): ZIP aus account.polar.com am
  Handy lesen (`D.listZip`, `D.unpackZipEntry`, Leser `D.polarExportRows` = `src/domain/polarExportRows.ts`, Regeln wie
  `core/src/polar/export.rs`). Übernahme „Vorhandenes behalten, nur Fehlendes ergänzen“: Herzfrequenz nur fehlende
  Minuten; Nächte, Erholung, Trainings, Tageswerte neu bzw. eigene Einträge ergänzt – Einträge vom PC bleiben
  unverändert (das Handy kennt deren Rohdaten nicht). Daraus wie am PC Schlafprotokoll (mit Polars Wachphasen),
  Ruhepuls, HRV, Atemfrequenz, Schlag-zu-Schlag-Intervall, ANS-Status, Schritte, Gewicht, VO2max (vorhandene
  bleiben). Rohdaten und Herzschlag-Intervalle (PPI) nur am PC.
- **Recovery-Cockpit** wie am PC (`recoverycockpit.js`, Kennungen `rc-hero` … `rc-lab`, Rechnungen
  `D.recoveryCockpit`): Erholung heute (mit Tagesaussage, ersetzt die Karte „verdict“), HRV, Ruhepuls, Schlaf der
  letzten Nacht, Selbsteinschätzung, 14 Tage, diese Woche, Muskelerholung, nächste Einheit, Griffkraft,
  Einflussfaktoren, Prognose (Auswahl `S.rcForecast`), Blutwerte. Stile aus `06-uhr-ziele-gyms.css` mit Handy-Tokens.
- **Ganzes Konto an den PC**: `accountexport.js::DATA_TABLES` jetzt genau wie `import.rs` (vorher fehlten u. a.
  Blutzucker, Ziele, Termine, Mahlzeitenplan, geplante Mahlzeiten, Gericht-Supplemente und die Uhr-Tabellen);
  Test vergleicht die Liste mit `import.rs`.
- Geprüft (Runde 4): `node --test *.test.mjs` (243 bestanden), Layout-Prüfung 117 Ansichten bei 320/390/430 px ohne
  Funde; Polar-ZIP und Recovery-Cockpit im 390-px-Format mit Playwright durchgespielt; neues Konto am Handy: alle
  13 Bereiche ohne Fehler.

## Version 1.229.1 (04.12.2026): Verlauf mit 10 sichtbaren Zeilen

- Body & Longevity → Verlauf und „Zeiträume vergleichen“: höchstens 10 Zeilen sichtbar, der Rest per Bildlaufleiste,
  Kopfzeile bleibt stehen (`scrollrows.js`, Attribut `data-rows` an `.table-scroll`, nach jedem Zeichnen in `app.js`;
  wie `ScrollRows` am PC). Neue Versionsnummer, damit Handys mit 1.229.0 die Dateien neu laden.

## Version 1.230.0 (04.12.2026): Training → Stage mit Posing-Leitfaden und Peak Week (wie PC 1.0.299)

- Neue Gruppe **Stage** im Training (`training.js` `TRAINING_GROUPS`) mit **Check-Ins**, **Posing** und **Peak Week**.
  Check-Ins und Posing stehen nicht mehr unter Body & Longevity; alte Verweise (`bodyTab` „checkins“/„posing“,
  `pending.js`, Menüpunkt „Check-In“ in `navshell.js`, Erinnerung „Check-In-Fotos“) führen zu Training.
- `stage.js`: Posing-Leitfaden unter der Posen-Bibliothek (Vierteldrehungen, Kür-Planer mit Länge und BPM, Bewertung,
  Übungsplan nach Termin mit Haltedauer, Klassen, Isometrie/Vakuum, Pump, Fehler finden, Kopfsache, Foto-Regeln,
  Verbände, ohne Wettkampf, Fragen) und Reiter **Peak Week** (7-Tage-Plan pro kg mit Zielbereich Körperfett und
  fettfreier Masse, Lutealphase, Bereitschafts-Check, Wettkampftag nach Uhr, Spillover, Pump-Stack, Darm,
  Präsentation, Packliste, Reverse-Diet). Lernkarte der acht Pflichtposen mit Bewertung, Aufbau, Hauptfehler,
  Mobilität und Foto-Tipp (`poseGuideParts` in `posing.js`). Inhalte und Rechnungen aus `pcdomain.js`
  (`D.stageGuide`, `D.peakWeek`). Eingaben und Häkchen nur im `localStorage`.
- Layout-Prüfung (`scripts/tools/layout/app-layout.mjs`) misst jetzt alle Training-Unterreiter (vorher nur die der
  ersten Gruppe, weil die Gruppenleiste außerhalb von `<main>` steht); zwei dabei gefundene ältere Funde behoben
  (lange Quellen in „Trainingsregeln“, Studio-Pakete bei 320 px).
- Geprüft: `node --test *.test.mjs` (247 bestanden, neu `stage.test.mjs`), Layout-Prüfung 159 Ansichten bei
  320/390/430 px ohne Funde.

## Version 1.233.0 (04.12.2026): Quellenhinweis entfernt, Diagramme zeigen den ganzen Zeitraum (wie PC 1.0.302)

- Training → Stage: Der Quellenhinweis unter Posing und Peak Week nennt keine fremde Marke und keinen
  fremden Autor mehr. Unter Posing steht nur noch „Kein Ersatz für Regelwerk und Coach.“, unter Peak Week
  der Verweis auf die Fachliteratur mit den Studien.
- Body → Verlauf: Das Liniendiagramm zeichnet jetzt alle Messungen des gewählten Zeitraums. Vorher waren
  es höchstens die letzten 60 Werte, daneben stand aber die Zahl aller Messungen – bei „12 Monate“ begann
  die Kurve also mitten im Zeitraum. Ab 90 Punkten bleiben die einzelnen Punkte weg, damit die Linie
  lesbar bleibt.
- Sleep: „Schlafphasen je Nacht“ und „Schlaffenster je Nacht“ zeigen jede Nacht des Zeitraums statt
  höchstens 60 Balken; der Zusatz „(letzte 60)“ entfällt. Die Balken werden entsprechend schmaler.
- Sleep → „Koffein und Schlafdauer“: Die Beschriftung unter der Grafik hatte zu wenig Zeilenabstand,
  „2 h“ und „Letztes Koffein“ lagen übereinander. Das Feld darunter ist jetzt höher.

## Version 1.232.0 (04.12.2026): Peak Week linksbündig und untereinander (wie PC 1.0.301)

- Training → Stage: Die Abhak-Knöpfe (Packliste, Bereitschaft, Posing-Schritte) standen mittig statt
  linksbündig. Ursache: `.posing-check` ist ein `<button>`, und Chrome zentriert dessen Inhalt auch dann,
  wenn er ein Flex-Container ist. `justify-content: flex-start` ergänzt (`app.css`).
- Geprüft: `node --test *.test.mjs`, Layout-Prüfung ohne Funde.

## Version 1.231.0 (04.12.2026): HRT-Gaben direkt in den To-dos (wie PC 1.0.300)

- Tipp auf den orangen Punkt eines Reiters (nicht im Menü) springt nach dem Reiterwechsel zur nächsten Karte mit
  offenem Eintrag, jeder weitere Tipp eine weiter (`openjump.js`, Test `openjump.test.mjs`; im Browser geprüft:
  Recovery und Nutrition springen und leuchten kurz auf).
- iCoach.me → Magazin: neues Heft „Gelenkkräfte, Scherkräfte & Zwangslagen“ (`gelenkkraefte`, Training, 2 Seiten, 374 KB).
  PDF (Seiten als JPEG 1240 px, Qualität 60, A4) unter `media/icoach/magazin/`, Titelbild (280 px) unter
  `app/icoach/magazin/`; Eintrag in `MAGAZINES` (`pcdomain.js` und `app.bundle.js` neu erzeugt).
- Superhuman → HRT: unter dem Feld Kanüle aufklappbare Kanülen-Übersicht (`icons/kanuele-uebersicht.webp`, 1200 px,
  WebP, 230 KB; im Service Worker vorgehalten).

- Bei eingestelltem Injektionsintervall steht jede anstehende HRT-Gabe in den To-dos des Tages, ab heute 60 Tage im
  Voraus (`todos.js` `hrtItemsFor`, `hrtTodoRows`; Regel `D.hrtSchedule.hrtDayItems` mit `HRT_PREVIEW_DAYS`). Haken nur
  Anzeige; Antippen öffnet Superhuman → HRT. Test `hrttodo.test.mjs`. Geprüft: 249 Tests, Layout Checklisten ohne Funde
  (Demo-Daten ohne HRT).
- Superhuman → HRT-Protokoll: die letzten 7 Gaben sichtbar, der Rest per Bildlaufleiste (`supertabs.js` mit
  `data-rows="7"`; `scrollrows.js` kann jetzt auch Listen `ul > li` begrenzen; PC `HrtTab.tsx` mit `ScrollRows rows={7}`).

## Version 1.237.0 (05.12.2026): Alltagsbewegung mit Verläufen und Kopfkachel (wie PC 1.0.306)

- Training → NEAT beginnt jetzt mit der Kachel **Heute**: Schritte des Tages groß, Zielbalken,
  Ø der letzten sieben Tage und Cardio-Minuten der laufenden Woche.
- Darunter zwei neue Verlaufskarten mit gestrichelter Durchschnittslinie:
  - **Schritte** als Säulen über einen wählbaren Zeitraum (7 Tage, 14 Tage, 1 Monat, 6 Monate,
    1 Jahr). Bis zu einem Monat eine Säule je Tag, bei 6 Monaten je Woche, bei einem Jahr je
    Monat; zusammengefasste Säulen zeigen den Durchschnitt je erfasstem Tag.
  - **Cardio-Einheiten** im selben Zeitraum, umschaltbar zwischen Minuten, Einheiten und
    Zone 3–5. Cardio fasst früher zusammen (ab einem Monat je Woche, ab einem Jahr je Monat).
- Durchschnitt: Bei den Schritten zählen nur erfasste Tage (ein leerer Tag ist nicht null
  Schritte). Beim Cardio zählt jeder Eimer des Zeitraums, auch eine Woche ohne Einheit.
- Gerechnet wird mit `neatChart` aus `pcdomain.js` (`src/domain/neatChart.ts`, mit Tests), die
  Säulen zeichnet `training.js` als SVG (`.neattrend`). Am PC steht die Erfassung links und die
  Verläufe rechts, am Handy untereinander.

## Version 1.238.0 (05.12.2026): Training zählt nicht als Alltagsbewegung, Cardio-Verlauf bei Cardio (wie PC 1.0.307)

- **Zeit zum Verteilen** zieht jetzt die Trainingsminuten ab: Dauer der Einheit, ersatzweise die
  Zeit der Cardio-Blöcke (`D.neatTime.trainingMinutes`). Der Balken ist dreigeteilt – Training,
  eingetragene Alltagsminuten, Rest. Einheiten ohne jede Zeitangabe werden genannt statt
  stillschweigend übergangen.
- Neues gesperrtes Feld **„Training (aus den Einheiten)"** unter den Minuten. Es wird nie
  gespeichert: Training ist keine Alltagsbewegung, und als NEAT-Tätigkeit würde der
  Energieverbrauch die Zeit doppelt zählen.
- **Schritte von der Uhr**: Weicht die Tagessumme der Uhr vom Feld ab, steht darunter „Von der Uhr
  übernehmen" (`WatchDay.steps`).
- **Zielmarke** im Schritte-Diagramm (nur bei Tagessäulen) und darunter „Ziel an X von Y erfassten
  Tagen erreicht".
- **Wochentage** statt der Liste „Letzte 14 Tage": Ø Schritte je Wochentag über den Zeitraum, mit
  dem stärksten und dem schwächsten Tag.
- **Cardio-Verlauf wandert zu Training → Cardio.** Dort neu: Kopfkachel „Diese Woche" mit Balken
  gegen die WHO-Empfehlung, gestrichelte Ø-Linie im Wochendiagramm (`barTrendSvg` kennt jetzt
  `average`), Umschalter Minuten / Einheiten / Zone 3–5 und ein Streifen locker gegen intensiv über
  der Zonenliste. Die Zeiträume 4 / 12 / 26 / 52 Wochen bleiben.
- In der Alltagsbewegung bleibt nur die Zeile „Cardio diese Woche" in der Kachel „Heute".

## Version 1.239.0 (05.12.2026): Karten zuklappen, Reiterleiste umsortieren (wie PC 1.0.308)

- **Zuklappen:** Jede Karte auf jeder Seite hat oben rechts im Kopf einen Pfeil. Zugeklappt bleibt
  nur die Kopfzeile stehen. Gemerkt wird das je Seite und Reiter im Browser-Speicher des Geräts
  (`lifespan.cards.collapsed`), also getrennt von PC und anderen Geräten – so gewünscht am
  05.12.2026. Beim Verschieben der Karten blendet sich der Pfeil aus.
- **Reiterleiste umsortieren:** Einen Reiter 3 Sekunden halten, dann wackelt die Leiste und der
  Reiter lässt sich an seinen Platz ziehen; Loslassen speichert, Escape bricht ab. Gleiche
  Haltezeit und Animation wie beim Verschieben der Karten. Die Reihenfolge gilt je Leiste und je
  Gerät (`lifespan.tabs.order`). Ein neuer Reiter einer späteren Version bleibt an seinem
  natürlichen Platz, statt hinten angehängt zu werden.
- Beides läuft wie das Verschieben der Karten über eine gemeinsame Maschinerie mit dem PC
  (`src/ui/cardCollapseEngine.ts`, `src/ui/tabOrderEngine.ts`, `src/domain/cardCollapse.ts`,
  `src/domain/tabOrder.ts`, in `pcdomain.js`), ohne dass die einzelnen Seiten etwas davon wissen.
  Gestartet in `app.js` neben `startCardArrange()`.

## Version 1.240.0 (05.12.2026): Punkte und Uhrzeit bei den Mahlzeiten, Quellenfarben, Schlaf-Hinweise (wie PC 1.0.309)

- **Einnahme bei Supplementen:** Die Auswahl der Mahlzeit zeigt jetzt dieselben Punkte wie überall
  sonst – grün für belegt, orange für frei – und hinter einer belegten Mahlzeit steht klein die
  Uhrzeit in Klammern, zu der sie eingetragen wurde. Vorlesehilfen lesen „Mahlzeit 2 (belegt, 18:50)“.
- **Gleiche Kennzeichnung überall:** Dieselben Punkte und dieselbe Uhrzeit stehen jetzt an jeder
  Stelle, an der eine Mahlzeit ausgewählt wird (Tagesverlauf, Mahlzeit erfassen, Supplemente).
  Gemeinsame Logik mit dem PC in `src/domain/mealPick.ts` (in `pcdomain.js`).
- **Geplante Mahlzeit im Dunkelmodus:** Der orange Griff im Tagesverlauf bleibt beim Überfahren
  lesbar; vorher wurde dunkle Schrift auf dunklem Grund gezeichnet.
- **Quellen farbig:** In jeder Lebensmittelsuche steht hinter dem Treffer, woher er kommt –
  „Eigene“, „BLS 4.0“ oder „Open Food Facts“ –, jede Quelle in ihrer eigenen Farbe. Der
  Quellenhinweis im Beschreibungstext entfällt dafür.
- **Schlaf → Nacht bearbeiten:** Die langen Erklärungen unter den Feldern stehen jetzt hinter dem
  Info-Zeichen der jeweiligen Feldbeschriftung, das Formular bleibt dadurch schmal und ruhig.

## Version 1.241.0 (05.12.2026): Alltagsbewegung mit mehreren Tätigkeiten je Tag (wie PC 1.0.310)

- **„Sonstiges“ wird zur Liste:** Unter Training → NEAT gibt es jetzt beliebig viele Einträge je
  Tag. Jeder hat eine Art, Minuten, einen MET-Wert und das Häkchen „schon in den Schritten
  enthalten“. Das frühere einzelne Feld „Sonstiges – was?“ entfällt; vorhandene Angaben wandern
  beim Öffnen der Datenbank am PC in die neue Tabelle (`neat_activity`, Migration 0101).
- **Arten mit MET-Werten:** 77 Tätigkeiten in acht Gruppen stehen als Vorschläge bereit (Gehen und
  Wege, Haushalt, Garten, Arbeit, Betreuung, Partnerschaft, ruhige und aktive Freizeit). Freie
  Eingaben sucht LIFESPAN über Synonyme und Übersetzungen („hoovern“, „vacuuming“ → Staubsaugen
  3,3); ohne Treffer gilt MET 3,0 als Schätzung, der Wert lässt sich am Eintrag ändern.
- **Keine doppelten Kalorien mehr:** Ist „schon in den Schritten enthalten“ angehakt, zählen die
  Minuten weiter für die Zeit zum Verteilen, beim Verbrauch aber nur, was über Gehen (MET 3,4)
  hinausgeht – so bringt Wandern mehr als ein gemütlicher Spaziergang, und beides zählt nicht
  zweimal. Bei Tätigkeiten aus der Gruppe „Gehen und Wege“ ist das Häkchen vorausgewählt.
- Die Einträge gehen wie alles andere mit „Körperwerte … senden“ an den PC (Tabelle
  `neat_activity` in der Rückgabedatei).

## Version 1.243.0 (06.12.2026): Übungsauswahl – Maschinen zuerst, alle Gym-Maschinen, Kästchen

- **Alle Maschinen des Gyms:** Ist ein Gym aktiv („Nur Maschinen aus …“), zeigt „Übung hinzufügen“
  jetzt alle seine Maschinen statt höchstens 60 Treffern (`pickerResults`, `limit` = Anzahl der
  Maschinen und Übungen). Bei „Alle Maschinen zeigen“ bleibt die Grenze von 60.
- **Maschinen vor Übungen:** `C.search(…, { machinesFirst: true })` stellt alle Maschinen vor die
  freien Übungen; innerhalb jeder Art gilt weiter die Treffergüte. Die ähnlichen Treffer der
  intelligenten Suche werden je Trefferart (gleichbedeutend, ähnlich, Tippfehler) ebenso sortiert.
- **Zwei Kästchen „Maschinen“ und „Übungen“** unter der Suche blenden die jeweilige Art aus
  (`machines`/`exercises` in `C.search`). Gespeichert je Handy in `prefs.pickHideMachines` und
  `prefs.pickHideExercises`; sind beide aus, erscheint ein Hinweis.
- Prüfung: `node --test core.test.mjs` (neuer Test „Übungsauswahl (1.243.0)“).

## Version 1.244.0 (06.12.2026): Rezepte teilen und übernehmen (wie PC)

- **Teilen:** Nutrition → Gerichte & Planen → Vorlagen & Rezepte: an jedem Gericht „Teilen“, mit den
  Häkchen vor dem Namen mehrere auf einmal („N teilen“). Die Datei `.lsrezept` hat dasselbe Format
  wie am PC (`lifespan-rezepte`, Version 1, `src/domain/recipeShare.ts`): Rezepte und alle
  Lebensmittel mit Nährwerten, ohne Kennungen und ohne Persönliches. Sie geht über das
  Teilen-Menü des Handys (Mail, Messenger, Dateien); ohne Teilen-Menü erscheint ein Link zum Sichern.
- **Übernehmen:** Karte „Rezepte übernehmen“ unten in der Liste: Datei wählen (ohne `accept`, weil
  iOS die Endung `.lsrezept` sonst ausgraut), Vorschau wie am PC, „Übernehmen“. Vorhandene
  Lebensmittel (Name + Marke) werden verknüpft, fehlende über `N.saveFood` mit denselben
  Prüfregeln angelegt; ein gleichnamiges Gericht bekommt eine Nummer (`N.freeRecipeName`).
  Supplemente nur, wenn es sie gibt (gleicher Name). Erst wird alles geprüft, dann geschrieben –
  bei ungültigen Werten bleibt die Ablage unverändert. Alles Übernommene geht mit „An den PC
  senden“ an den PC.
- Logik in `recipeshare.js`, Tests `node --test recipeshare.test.mjs` (5 Tests, auch eine Datei im
  PC-Format und Hin-und-zurück).

## Version 1.245.0 (06.12.2026): Wochenübersicht in Einheiten, Cardio bearbeiten, Stack zurück (wie PC)

- **Training → Einheiten:** neue Karte „Diese Woche“ (Vorschlag B): Montag–Sonntag mit farbigen Tagen
  (Kraft blau, Cardio orange, Restday grün, Krankheit rot, heute umrandet; Klick öffnet die Einheit),
  darunter Kraft und Cardio getrennt (Minuten, Einheiten, kg bzw. km und Ø Watt), Zeitanteil als Balken
  und die Gesamtzeit mit Ruhetagen. „‹ Vorwoche“ / „Folgewoche ›“ blättern (`train-week`). Rechnung
  `weekOverview` in `pcdomain.js` (= `src/domain/weekOverview.ts`, Tests am PC), Cardio-Blöcke aus
  `cardioSessionsFull`. In der Liste steht an jeder Einheit ihre Art (Kraft, Cardio, Kraft + Cardio).
- **Training → Cardio → Cardio-Einheiten:** jede Zeile hat „Bearbeiten“ und öffnet die Einheit im
  Editor (`edit-workout`).
- **Nutrition → Datenbanken → Supplementdatenbank:** Wer einen Stack oder ein Supplement bearbeitet,
  kommt mit einem Tipp auf den Reiter „Supplementdatenbank“ zurück zur Liste (wie „Abbrechen“).

## Version 1.246.0 (06.12.2026): Datenbanken nach Vorschlag A, Supplemente vergleichen (wie PC)

- **Nutrition → Datenbanken → Lebensmitteldatenbank:** Antippen klappt die Details direkt unter dem
  Eintrag auf (kcal groß, Balken Protein/KH/Fett, Kacheln mit Protein, KH, Fett, Ballaststoffe, Zucker,
  Salz) mit „Bearbeiten“ und „↑ Suche“ (springt ins Suchfeld). Vorher öffnete ein Tipp sofort den Editor.
- **Supplementdatenbank:** Antippen zeigt alle Inhaltsstoffe und „Im Stack: …“ mit „Bearbeiten“ und
  „↑ Suche“. Das Kästchen links nimmt ein Supplement in den Vergleich (bis zu 5); unten erscheint die
  Leiste „N zum Vergleich · Vergleichen“. Die Ansicht „Inhaltsstoffe vergleichen“ (`supp-cmp`) stellt
  die Supplemente nebeneinander, gleiche Inhaltsstoffe in einer Zeile, fehlende mit „–“, höchster Wert
  fett, wahlweise nur gemeinsame. Rechnung `supplementCompare` aus `pcdomain.js`
  (= `src/domain/supplementCompare.ts`).
- BLS und Open Food Facts bleiben am Handy wie bisher (Tippen öffnet die BLS-Karte bzw. das Formular).

## Version 1.248.0 (07.12.2026): Checklisten nach Vorschlag A „Tagesfokus“ (wie PC)

- **Mehr → Checklisten:** oben die Woche als Leiste (‹ Vorwoche · Mo–So · Folgewoche ›, gewählter Tag
  dunkel), darunter das Datumsfeld. Die To-do-Karte zeigt den Tag mit einem Fortschrittsring („x %“),
  „Wann“ als Knöpfe (Nur heute, Täglich, Wöchentlich, Monatlich; Aktion `todo-when`) statt Auswahlliste,
  dann getrennt „Offen“, „Automatisch aus der App“ (HRT-Gaben) und aufklappbar „Erledigt · n“.
- „Heute einzutragen“ steht direkt unter den To-dos und ist zugeklappt, wenn alles eingetragen ist
  („5 von 5 ✓“). Danach folgen die eigenen Listen und die Wochen-/Monatsübersicht.

## Version 1.249.0 (07.12.2026): Startkarte im Training lesbar

- **Training → Startkarte „Als Nächstes“:** Der Knopf „Normal“ und die Gym-Auswahl erbten die weiße
  Schrift der dunklen Karte und waren auf hellem Grund nicht lesbar. Jetzt dunkle Schrift auf Weiß
  (`.start-card .start-card__second`, `.start-card__row select`), auch im dunklen Modus.

## Version 1.250.0 (07.12.2026): Trainingsplan vom PC kommt vollständig an

- **Fehler behoben:** Wurde ein Plan am Handy einmal gespeichert (Termin im Kalender gesetzt, Einheit
  in den Plan übernommen, Plan bearbeitet), lag der ganze Plan als Kopie am Handy und überdeckte jeden
  späteren Stand vom PC. Am PC ersetzte oder entfernte Übungen standen am Handy weiter im Plan, die
  Reihenfolge mischte sich (Beispiel: OK 1 · Teil 1 mit sieben statt fünf Übungen).
- Jetzt zählt wie beim Abgleich am PC der neuere `updated_at` des Plans (`plan::save` setzt ihn bei jeder
  Änderung): Ist der Plan am PC neuer, gilt er dort ganz vom PC, die Kopie am Handy (Zeilen und
  Löschvermerke) wird verworfen – beim Start, nach dem Laden einer Exportdatei und vor jedem Speichern
  (`pruneStalePlans` in `trainingdata.js`, aufgerufen in `refreshCatalog`, `savePlan`, `deletePlan`).
  Ist die Änderung am Handy neuer, bleibt sie wie bisher und geht an den PC.
- Neue Löschvermerke der Pläne merken sich ihren Plan (`plan`), damit auch ersetzte Sätze, die es am PC
  nicht mehr gibt, mit verworfen werden. Tests in `trainingdata.test.mjs`.

## Version 1.251.0 (07.12.2026): Alltagsbewegung sicher an den PC, Handy-Tests laufen mit

- **Senden an den PC:** `neat_activity` (Tätigkeiten der Alltagsbewegung, Migration 101) fehlte in
  `TABLE_SINCE` (core.js). Mit PC-Daten älter als Schemastand 101 lehnte der PC sonst den ganzen Import
  ab; jetzt meldet das Handy vorher, dass neue PC-Daten geladen werden müssen.
- **Ganzes Konto an den PC:** `neat_activity` fehlte in `DATA_TABLES` (accountexport.js) – die Tätigkeiten
  gingen dabei verloren. Steht jetzt wie in `import.rs` hinter `neat_day`; Test ergänzt.
- `hrttodo.test.mjs` an die To-do-Karte „Tagesfokus“ (1.248.0) angepasst: HRT-Gaben im Abschnitt
  „Automatisch aus der App“, sie zählen beim Fortschritt mit.
- Die Handy-Tests (`mobile/*.test.mjs`, `node --test`) laufen jetzt in `20-tests.cmd` (Schritt 3b) und
  `21-schnelltest.cmd` (Schritt 4b) mit; vorher prüfte dort nur vitest den Ordner `src/`.

## Version 1.252.0 (07.12.2026): Ersatzwert für Ruhepuls und HRV (wie PC 1.0.313)

- Liefert Polar für eine Nacht kein Nightly Recharge, trägt der PC Ruhepuls (Ø Herzfrequenz der Nacht)
  und HRV (RMSSD aus den Herzschlag-Intervallen) mit der Messmethode „Ersatzwert (Polar)“ ein.
- **Anzeige:** Overview (Regeneration) mit „· Ersatzwert“ am Wert und Hinweis (`D.vitalsEstimate`,
  gleicher Text wie am PC), Recovery → Einschätzungen „(Ersatzwert)“, ANS-Werte erfassen mit Hinweis
  und Kennzeichen am Feld, Herz → Nachtwerte mit Erklärung.
- **bodydata.js:** `ESTIMATE_METHOD`/`isEstimate`. Ein unverändert gespeicherter Ersatzwert bleibt
  Ersatzwert (außer bei einer Gurt-Messung), eine eigene Eingabe ersetzt ihn – ohne Merker und ohne die
  erklärende Notiz. Ersatzwerte geben keine Messmethode vor und stehen nicht in der Auswahl. Test in
  `body.test.mjs` (prüft auch die Konstante gegen `body.rs`).

## Version 1.253.0 (07.12.2026): Cardio-Blöcke mit allen Feldern wie am PC (PC 1.0.315)

- **Cardio erfassen:** Je Block stehen jetzt dieselben Felder wie am PC – die Felder der Cardio-Art
  (z. B. Ø/max. Watt, Frequenz, Stufe beim Rad; Steigung und Höhenmeter beim Laufen), Ø Puls, Max. Puls,
  kcal brutto und kcal netto (`cardiofields.js`, Reihenfolge und Beschriftung aus `pcdomain.cardio`).
  Gespeichert in den Spalten von `workout_set` (im Satz unter `extra`), so kommen sie unverändert am PC
  an. Test `cardiofields.test.mjs`.
- **Körperkarte:** Stehen Puls und RPE im selben Block, zählt die höhere Intensität (wie PC 1.0.315,
  `cardioMuscles.ts` über `pcdomain.js`).

## Version 1.254.0 (07.12.2026): Kalender wie am PC, Herzfrequenz je Disziplin (PC 1.0.316)

Regel des Nutzers: Die APP bietet die gleichen Funktionen wie die PC-Version.

- **Training → Pläne → Kalender (`plancalendar.js`, wie PC 1.0.314):** Kacheln mit den Trainingstagen
  der Pläne und „Restday“ über dem Kalender. Kachel antippen und dann den Tag – oder auf den Tag ziehen
  (Zeigerereignisse, `touch-action: none`). Ein Trainingstag öffnet das Formular mit Fokus auf der
  Uhrzeit, Enter oder „Planen“ speichert; mehrere Einheiten je Tag. Geplante Restdays in
  `ui.training_planned_rest` (gestrichelt, im Tag „Entfernen“), geht mit „An den PC senden“ an den PC.
- **Schema übernehmen:** `pcdomain.trainingScheme` wie am PC; Vorgeschichte aus den Einheiten
  (`planDayMatch` bzw. Titel) und Tageshinweisen, Vorschau der 30 Tage, erst „… Tage einplanen“ speichert
  (Termine über `TR.savePlan`, Restdays in der Einstellung).
- **Dauer und Beginn automatisch** beim Nachtragen/Bearbeiten einer Cardio-Einheit
  (`cardiofields.applyAutoTimes`, wie PC 1.0.315): Dauer = Summe der Blöcke, Beginn = jetzt − Dauer; von
  Hand geänderte Felder werden nicht mehr nachgerechnet.
- **Herzfrequenz je Disziplin (wie PC 1.0.316):** Rad (auch Ergometer, Spinning) und Schwimmen mit um
  12,5 Schläge tieferen Zonen (Abstand einstellbar), eigene Rad-Zonen gehen vor. Gilt in der
  Körperkarte (`cardiomap.cardioContext` → `discipline`), in der Cardio-Auswertung (Zeit je Zone,
  `trainingstats.js`) und bei der Pulszone am Block („Rad-Z1 unten“). Settings → Herzfrequenz je
  Disziplin (`parity.heartDisciplineCard`), Einstellung `ui.heart_discipline` geht an den PC.

## Version 1.254.1 (07.12.2026): Supplement bearbeiten und „Jetzt eintragen“ reagieren wieder

- Fehler (Meldung des Nutzers 07.12.2026 17:57): Im Tagesverlauf reagierten nach „Bearbeiten“ eines
  Supplements die Knöpfe unten nicht mehr, die Seite ließ sich nur noch scrollen. Ursache: Die Programmteile
  für die Mahlzeit-Auswahl mit Punkten (`D.mealPick`) fehlten in `pcdomain.js`; das Anzeigen des
  Supplement-Formulars und des Felds „Jetzt eintragen“ brach deshalb ab. Ebenso fehlte `D.neatChart`
  (Wochensäulen der Cardio-Auswertung).
- Behoben in `scripts/tools/handy/pcdomain-entry.ts` (mealPick, neatChart, formatDateShort).
- Neuer Test `pcdomain-exports.test.mjs`: Jeder Zugriff `D.<Name>` der Handy-Module muss in `pcdomain.js`
  vorhanden sein.

## Version 1.254.2 (07.12.2026): „Jetzt eintragen“ springt sofort zur aktuellen Uhrzeit

- Wunsch des Nutzers (07.12.2026 18:23, mit Bildschirmfoto): Antippen von „Jetzt eintragen“ springt ohne
  Animation zur aktuellen Uhrzeit; der orange Knopf steht knapp unter dem Kopf, das Feld „Mahlzeit …
  gegessen“ darunter ist ganz zu sehen (`mealtimeline.jumpToHandle`). PC gleich ab 1.0.317.
- Im Testbrowser (iPhone-Größe) geprüft: von ganz oben auf 18:24 gesprungen, Knopf 102 px unter dem Kopf.

## Version 1.255.0 (07.12.2026): Nährwerte aus Bild oder Video, Tätigkeiten kompakter, Hilfetexte hinter ⓘ

- Nährwerte aus Bild oder Video (`nutriimport.js`, Regeln in `pcdomain.nutritionImport`, wie PC 1.0.317):
  Scannen-Menü im Teller → Screenshots oder Video wählen → Tesseract offline (Graustufen, hochskaliert,
  Video höchstens 15 Standbilder) → Tabelle zum Prüfen → „In <Mahlzeit> übernehmen“ (Werte wie ein
  Schnelleintrag „Aus Bild“) oder „Als kompletten Tag“ (Mahlzeit „Tagesimport“ ohne Uhrzeit; Ausgleich =
  Differenz zu `existingDayValues`, Ersetzen = Mahlzeiten löschen nach Bestätigung; „Rückgängig“).
- „Heute am Handy eingetragen“ zählt direkt eingetragene Werte der Mahlzeiten mit.
- Tätigkeiten der Alltagsbewegung: neue oben, angelegte zugeklappt darunter (`neatActsHtml`,
  `S.trainNeatActs.listed`, `S.trainNeatOpen`); „Tätigkeit hinzufügen“ speichert sofort.
- Hilfetexte (`muted small`) in 41 Dateien als `card__note` hinter dem ⓘ der Karte.
- Im Testbrowser (iPhone-Größe) geprüft: Screenshot und Video der Nutzer-App gelesen (Video 34 Werte),
  Übernehmen in die Mahlzeit, ganzer Tag ohne/mit Mahlzeiten (Ausgleich, Ersetzen, Rückgängig),
  Tätigkeit anlegen und aufklappen.

## Version 1.255.1 (07.12.2026): Nährwerte aus Bild – Plausibilität

- Test am PC mit dem Screenshot des Nutzers: Die Texterkennung verliert Kommas („Fett 12,0 g“ → „120“, „2,9 g“ →
  „Z9g“) und verwechselte „Vitamin B12“ ohne Wert mit Vitamin A. Neu in `pcdomain.nutritionImport`
  (`checkPlausible`): Passt die Energie nicht zu Eiweiß, Kohlenhydraten und Fett, wird ein ganzzahliger Wert durch 10
  geteilt, wenn die Energie dann passt; Teilwerte über ihrem Oberwert (Fettsäuren > Fett, Zucker > Kohlenhydrate)
  ebenso; widersprüchlich gelesene Werte werden nach der Energie gewählt. Geänderte Werte bleiben zur Prüfung
  abgewählt. Kein unscharfes Zuordnen bei Vitaminen; „Vitamin 812“ = B12, „Vitamin B1 1“ = B11, „< mg“ = „< 1 mg“.
- „Schon eingetragen“ beim ganzen Tag zeigt die Namen der Mahlzeiten wie im Tagebuch (nicht „breakfast“).
- Name jetzt „Nährwerte aus Bild oder Video (Y-Tracking)“ (Wunsch des Nutzers 07.12.2026 21:39). Am PC gibt es den
  Bereich auch auf der Seite Nutrition → Scanner: Mahlzeit von heute wählen, „Als Mahlzeit speichern“ legt die Werte
  ganz normal im Tagebuch ab (bzw. addiert sie zu einer vorhandenen Mahlzeit); „Als kompletten Tag übernehmen“ wie im
  Editor. Am Handy steht der Bereich im Teller (Scan-Menü) und als Kachel auf der Scanner-Seite.
- Scanner-Seite nach Vorschlag A des Nutzers (07.12.2026 21:47), PC und Handy: oben vier Kacheln (Y-Tracking,
  Strichcode, Etikett, Foto mit KI), darunter nur das gewählte Werkzeug; Gericht zusammenstellen bleibt darunter.
  Handy: `food.js scanTilesHtml`, `F().tool`; nach dem Lesen springt die Seite zur Prüftabelle im Teller.
- PC (1.0.318) liest jedes Bild zusätzlich im Original. Videos ließen sich am PC nicht öffnen (Inhaltsrichtlinie
  ohne `blob:` bei `media-src`) – ergänzt, mit Test. „Vitamin B12“ ohne Wert gilt nicht mehr als „Vitamin B“ = 12.

## Version 1.256.0 (08.12.2026): Koffein über Mitternacht, im Tagebuch, Widget als Simulation (PC 1.0.319)

Wünsche des Nutzers vom 08.12.2026 07:59, PC und Handy gleich:

- **Rest vom Vortag:** `pcdomain.caffeine.caffeineTimeline` rechnet Einnahmen mit `dayOffset` < 0 (Vortage) mit;
  ihr Rest läuft über Mitternacht weiter (`carryMg`, Kennzahl „vom Vortag um 00:00 Uhr“), zählt aber nicht zu
  „Aufgenommen“. Berücksichtigt werden 3 Vortage (`CARRY_DAYS`); ist um 00:00 höchstens 1 mg übrig, fallen sie weg.
  Für den Spiegel immer `t.all` verwenden (nicht `t.intakes`). Handy: `icoach.js caffeineWithCarry(date)`.
- **Tagebuch:** neue Karte „Koffein“ unter „Mahlzeiten“ (`diaryCaffeineCardHtml`, Karten-ID `caffeine`, auch in
  Prime), gleiche Anzeige wie im Overview mit Jetzt-Linie am heutigen Tag.
- **iCoach.me → Widgets:** „Koffein-Simulation“ trägt nichts mehr ein (`S.cfSim`, Kennungen `sim-…`, nie gespeichert).
  Häkchen „Meine aktuellen Werte übernehmen“ (`S.cfReal`) nimmt die echten Einnahmen von heute samt Rest vom Vortag als
  Ausgangslage. Einschlaf- und Halbwertszeit ändern nur die Simulation; „Als meine Einstellung speichern“ übernimmt
  sie für Overview, Tagebuch und Sleep. Echtes Koffein: Tagebuch → Zeile „Koffein“ oder Schnellerfassung.
- **Cardio in der Körperkarte:** Ein gemessener Ø Puls hat wieder Vorrang vor der RPE (`cardioMuscles.ts
blockIntensity`, Regel vor 1.253.0); die RPE zählt nur ohne Puls.
- Im Testbrowser (iPhone-Größe) geprüft: Koffein am Vortag eingetragen → heute Rest 81 mg mit Jetzt-Linie im
  Tagebuch; Simulation mit und ohne echte Werte, nach dem Simulieren keine neue Einnahme im Tagebuch.

## Version 1.256.1 (08.12.2026): FAQ auf dem Stand der Bedienungsanleitung (PC 1.0.320)

- `docs/BEDIENUNGSANLEITUNG.md` auf Stand 1.0.319 gebracht (Wunsch des Nutzers 08.12.2026 08:54): neuer Abschnitt
  „Neu seit Version 1.0.303“, Reiter von Training, Nutrition, Body, Health, Superhuman und iCoach.me wie in der App,
  NEAT, Cardio, Pläne-Kalender, Y-Tracking, Koffein, Ersatzwert, Updates per Klick, Import/Export als eigener
  Menüpunkt.
- FAQ (`src/domain/appFaq.ts`, am Handy über `pcdomain.js`): 12 Antworten aktualisiert (u. a. Update, Training
  starten, Cardio, Plan, NEAT, RPE, Kalender, Strichcode, Etikett, Checklisten, orange Punkte, Mahlzeit eintragen)
  und 17 neue Fragen (Karten zuklappen, Reiter umsortieren, Erklärtexte hinter ⓘ, Prime/Charged, Bestwerte, Diese
  Woche, Herzfrequenz je Disziplin, Tätigkeiten, Datenbank-Galerie, Y-Tracking, ganzer Tag aus Bild, Rezepte teilen,
  Supplements vergleichen, Koffein vom Vortag, Koffein-Simulation, Ersatzwert, Masterclass). Suchtests in
  `appFaq.test.ts`.

## Version 1.257.0 (08.12.2026): Training der Uhr in der Einheit, Kalender als eigene Karte, Cardio live, Feiertage (PC 1.0.321)

- **Training der Uhr zuordnen** (`watchlink.js`, Regeln in `pcdomain.js` aus `src/domain/watchLink.ts`): In jeder
  Einheit (laufend, nachgetragen, bearbeitet) steht unter den Übungen der Abschnitt „Training der Uhr“, sobald es an
  dem Tag ein Training der Uhr gibt. Auswahl → es steht unter den Übungen; leere Felder (Beginn, Dauer) und ein leerer
  Cardio-Block (Dauer, Strecke, Ø/max Puls, kcal) kommen aus der Uhr. Neue Einheiten merken sich die Wahl und ordnen
  beim Speichern zu (dann darf die Einheit ohne eigenen Satz sein, `checkWorkout(…, { allowEmpty })`). Eine
  automatisch angelegte, unveränderte Einheit dieses Trainings verschwindet; „Zuordnung lösen“ legt sie wieder an.
  Die Ansicht einer Einheit zeigt zugeordnete Trainings der Uhr.
- **Neue Trainings aus dem Polar-Datenexport am Handy** bekommen wie am PC von selbst eine Einheit (`autoAdoptNew`):
  Begann am selben Tag eine Einheit höchstens 20 Minuten früher oder später, wird zugeordnet, sonst angelegt
  (Krafttraining ohne Übungen, sonst Cardio mit einem Block). `polarexport.js` meldet dafür `newExerciseIds`.
- **Kalender** der Einheiten als eigene Karte unter „Trainingseinheiten“ (Umschalter Liste/Kalender entfällt).
- **Cardio erfassen** (`cardiolive.js`): Die Kachel öffnet eine Einheit, in der Übung und Art gewählt werden –
  „Live aufzeichnen“ (Puls über Web Bluetooth von Brustgurt, Uhr im Übertragungsmodus oder Armband; Zeit, Puls, Ø und
  Max laufend, „Aufzeichnung beenden“ schreibt Dauer, Ø und max. Puls in den Block) oder „Nachtragen“. Am iPhone ist
  „Live aufzeichnen“ ausgegraut mit Hinweis (Safari bietet Web-Apps kein Bluetooth). Die Auswahl unter
  „Trainingstag wählen“ enthält kein Cardio mehr.

- **Feiertage** (Regeln in `pcdomain.js` aus `src/domain/holidays.ts`: Ostersonntag nach Gauß/Meeus, 13 bundesweite
  Feiertage in Österreich, 9 in Deutschland, dazu die eines gewählten Bundeslands): In Checklisten → Wochen- bzw.
  Monatsübersicht steht an jedem Feiertag „Feiertag: …“ mit Land, der Tag ist farbig hinterlegt, die Kurzübersicht
  zählt mit; in der Monatsansicht erscheinen Feiertage auch ohne weitere Termine. „Feiertage: … Ändern“ wählt
  Österreich, Deutschland und das Bundesland (`S.prefs.holidays`, nur dieses Handy).
- **Hinweis am Vortag**: In der Overview (Karte „Erinnerungen“) den ganzen Vortag „Morgen ist Feiertag“; dazu die
  neue Erinnerung „Feiertag morgen“ (Settings → Erinnerungen, eingeschaltet, 18:00 Uhr) als Benachrichtigung –
  `reminders.ts` mit der Art `holiday`, Text aus `devsettings.js` (`holidayTomorrowText`).

## Version 1.258.0 (08.12.2026): Karten zuklappen repariert, Uhr → Übung, Mobilität, erledigte Termine (PC 1.0.322)

- **Karten zuklappen funktioniert wieder** (`app.css`): Seit 1.239.0 setzte der Pfeil im Kartenkopf zwar
  `data-collapsed`, es fehlten aber die CSS-Regeln, die den Inhalt ausblenden – auf keiner Seite klappte etwas zu.
  Die Regeln entsprechen jetzt dem PC (`.card[data-collapsed] > :not([data-collapse-head])`). Per Playwright auf
  21 Ansichten geprüft (jeder Pfeil klappt zu und wieder auf).
- **Training der Uhr in Übung übernehmen** (`watchlink.js` → `applyToExercise`, Regel wie `applyWatchToExercise` in
  `src/domain/watchLink.ts`): In der Zeile eines zugeordneten Trainings „In Übung übernehmen …“ – alle Werte der
  Uhr in die gewählte Cardio-Übung (bei mehreren Blöcken nur Puls und kcal in Block 1). Funktioniert auch beim
  Bearbeiten einer Einheit vom PC mit einem Training der Uhr vom PC.
- **Mobilität als eigene Art** (`pcoverview.js` `workoutSummary` mit `mobilitySets`/`mobilitySeconds`, Rechnung in
  `weekOverview`): Art je Einheit z. B. „Cardio + Mobilität“, in „Diese Woche“ eigene Kachel und Balkenteil.
- **Erledigte Termine nur einmal** (`plannedDone` aus `src/domain/plannedDone.ts`): Pläne-Kalender
  (`plancalendar.js`) und Wochen-/Monatsübersicht der Checklisten (über `schedule.buildSchedule`) zeigen einen
  durchgeführten geplanten Termin nur noch als erfasste Einheit (gleicher Trainingstag `plan_day_id` oder gleicher
  Name am selben Tag).

- **Blutdruck mit eigener Messmethode, Uhrzeit und Messbedingung** (`body.js` `entryMetaHtml`, `bodydata.js`
  `sectionKeyOf`/`methodTopicOf`; wie PC 1.0.322): Abschnitt „bp“ unter den Vitalwerten, Methoden aus Settings →
  Messmethoden → Blutdruck (`pcsettings.js` Thema `bloodPressure`) und bisher verwendete. Dabei behoben: Eine zuerst
  gewählte Messmethode oder Uhrzeit ging beim automatischen Speichern verloren, solange im Abschnitt noch kein Wert
  stand (`autoSave` behält sie jetzt).
- **Erklärtexte hinter dem ⓘ:** rund 30 weitere Hinweise (`card-info`), u. a. Herzfrequenzzonen (`heartfields.js`;
  der Hinweis auf einen fehlenden Ruhepuls bleibt sichtbar), Auswertungen unter Training, Laborreferenzen, Supplemente.

### Stand unter den Erinnerungen

- **Settings → Erinnerungen** (`settingsview.js`, Text aus `devsettings.js` → `reminderStatusText`): Unter „Feiertag
  morgen“ steht der nächste Feiertag nach der Auswahl dieses Handys (z. B. „Nächster Feiertag: Christtag (AT) ·
  1. Weihnachtstag (DE) am 25.12.2026“), unter „Nächste Hormongabe“ – wie am PC – die nächste Gabe je Präparat laut
     bisherigem Abstand. Am PC stand die nächste Gabe bisher unter der letzten Zeile und wirkte dadurch wie ein Teil
     von „Feiertag morgen“; sie steht jetzt direkt unter ihrer eigenen Zeile.

## Version 1.259.0 (08.12.2026): Hersteller Hoist im Startpaket

- **Startpaket** (`startpaket.json`, mit `scripts/tools/handy/startpaket-erzeugen.py` neu erzeugt): Schema 101,
  3.322 Maschinen (+93 Hoist Fitness: Commercial Freeweight, ROC-IT Selectorized, Club Line, ROC-IT Plate Loaded,
  HD Dual, Multi-Jungle, LeMond Series), 56 Lebensmittel, 212 Übungen, 140 Sportarten. Gilt für neue Konten ohne PC;
  Konten mit PC bekommen die Geräte mit der nächsten Datei vom PC.
- **Maschinenbilder:** Nachtrag mit den Hoist-Bildern (Import/Export → Maschinenbilder → „Alle laden“).
- `sw.js` 1.259.0, damit das neue Startpaket geladen wird.

## Version 1.260.0 (08.12.2026): Prime schlanker, Kernwerte-Raster, Funktionstests (wie PC 1.0.323)

- **Prime-Kernwerte** (`primecore.js`, Regeln `D.coreValues`): oben auf „Heute“ zehn Kacheln – Schlaf, HRV,
  Ruhepuls, Schritte, Gewicht, Erholung, Eiweiß, Training, Blutdruck, Alkohol; Gewicht, Blutdruck und Erholung direkt
  in der Kachel eintragen.
- **Prime nur das Grundlegende** (`D.appMode`): ohne Training → Datenbank und Stage, Body → Lebensstil und
  Messgrößen, Health nur Blutabnahmen und Termine, Tagebuch ohne „Ballaststoffe, Zucker, Salz“, Menü ohne
  Superhuman und iCoach.me (`nav.js` `setPrimeHidden`; Superhuman bleibt bei fälliger HRT-Gabe).
- **Funktionstests** (`longevityview.js`, `D.functionTests`): Sitting-Rising-Test, Einbeinstand, Sit-and-Reach als
  Kacheln im Überblick; Messgrößen ergänzt `bodydata.js` (`withFunctionTestMetrics`), solange die Daten aus einem
  älteren Stand stammen. Startpaket Schema 102.
- Geplante Termine eines Plantags erst nach Tipp auf 🗓 (`trainingplans.js`); Hinweise außerhalb von Karten hinter ⓘ
  (`infonotes.js`); Trennstrich über „Blutdruck“ (`body.js`).
- `sw.js` 1.260.0.

## Version 1.261.0 (09.12.2026): alkoholfrei, Trainings in den To-dos, Ziel-Umrandung, ein Bilderpaket (wie PC 1.0.324)

- **Alkoholfrei** (`settingsview.js` Profil, `ui.alcohol_free`): Prime-Kernwerte ohne Alkohol-Kachel, 0,0 g je Tag.
- **Geplante Trainings in den To-dos** (`todos.js` `plannedTodosFor`, Regeln `D.plannedTodos`): unter „Automatisch aus
  der App“, abgehakt durch die erfasste Einheit oder von Hand (`ui.training_checked`, geht an den PC); „Heute
  einzutragen“ ohne Trainings; offene Punkte (`openitems.js`) nach derselben Regel.
- **Kernwerte**: Schritte und Eiweiß unter Tagesziel orange umrandet (`is-partial`).
- **Maschinenbilder**: wieder ein Gesamtpaket „Alle Maschinen“ statt Gesamtpaket plus Nachträge.
- `sw.js` 1.261.0.

## Version 1.262.0 (09.12.2026): Spiroergometrie, Energiekurve, Trainingsgrafiken, Messmethoden (wie PC 1.0.325)

- **Spiroergometrie** (`spiroview.js`, neu; Tabelle `spiro_test`, Schema 104): Karte im Überblick von Body &
  Longevity (auch in Prime) mit Kennwerten, kcal/min-Diagramm aus Fett und Kohlenhydraten, Zonen-Vorschlag
  („Als Zonen übernehmen“ wie am PC), Liste der Tests und Formular mit Einlesen (PDF-Text über `D.pdfToText`, CSV,
  eingefügter Text; Regeln `D.spiro`). VO2max als Messwert mit Methode „Spiroergometrie“ (`BD.saveValue`/`removeValue`).
  Befund-PDF bleibt auf dem Handy (IndexedDB `spiroFile:<id>`). `healthdata.js` (`saveSpiro`, `deleteSpiro`,
  `setSpiroFile`), `pcdb.js` KEEP_TABLES, `pending.js`, `accountexport.js`, `core.js` TABLE_SINCE 104.
- **Trainings der Uhr** (`heart.js`): Herzfrequenz vor den Zonen der Uhr mit % HFmax rechts, kleinste Herzfrequenz,
  „Verbrauchte Energie“ (Kohlenhydrate/Eiweiß/Fett laut Polar, Schema 103) und Energiekurve kcal/min (`D.energyCurve`,
  mit Spiroergometrie aus deren Stufen). `wearabledata.js` neu gebündelt.
- **Arztbericht** (`health.js`): letzte Spiroergometrie im Zeitraum.
- **Messmethoden** (`settingsview.js`, Vorschlag A): je Thema eine Zeile mit Chips und „+ Add“ (kleines Feld in der
  Zeile, gespeichert beim Verlassen).
- `sw.js` 1.262.0.

## Version 1.263.0 (09.12.2026): Erklärgrafiken der Funktionstests (wie PC 1.0.326)

- **Funktionstests** (`functionguide.js`, neu): Sitting-Rising-Test, Einbeinstand und Sit-and-Reach haben je eine
  Erklärgrafik (vom Nutzer, auf 1600 px WebP verkleinert, je ~85 KB, `icons/funktionstest-*.webp`, in `sw.js`
  vorgehalten). Kachel im Longevity-Überblick: „🖼 So wird getestet“ (`longevityview.js`); Verlauf der Messgröße
  (`body.js` `viewBodyMetric`): Vorschau über die ganze Breite. Antippen öffnet die Grafik groß mit Zoom
  (`openImageZoom`, Aktion `ft-guide` in `appactions.js`).
- `sw.js` 1.263.0.

## Version 1.264.0 (09.12.2026): Sit-and-Reach-Grafik passend zur Messung (wie PC 1.0.327)

- `icons/funktionstest-sit-and-reach.webp` neu: Skala und Texte wie die Normwerte der App (am Kasten abgelesen,
  Fußsohlen bei 26 cm, bester von zwei Versuchen) statt „cm ab Fußsohle“; Bildbeschreibung in `functionguide.js`.
- `sw.js` 1.264.0.

## Version 1.265.0 (09.12.2026): Split Meal, Reiter-Regel, Trainingseinheiten nach Entwurf A (wie PC 1.0.328)

- **Split Meal und Kästchen** (`mealplate.js`): Jede Zeile auf dem Teller (Lebensmittel, Schnelleintrag, Supplement,
  Koffein) hat ein Kästchen, beim Öffnen alle angehakt. „Aus den Zutaten ein Gericht anlegen“ nimmt nur angehakte Zeilen.
  „✂️ Split Meal“: Hauptregler (5-%-Schritte) und je Zeile ein Regler, Tag und Uhrzeit; der Anteil geht als neue
  Mahlzeit „Split Meal“ (bzw. „Split Meal 2“ …, `D.mealSplit.nextSplitMealName` über die Mahlzeiten des Tages am
  Handy und vom PC) mit `N.extraKey(name)`, der Rest wird wie gewohnt eingetragen. Gemeinsames Speichern in
  `storePlate()` (Lebensmittel, Schnelleintrag, Supplemente, Koffein). Regler zeichnen beim Ziehen nicht neu.
- **Reiter-Regel** (`tabreset.js`, `app.js`, `navshell.js`): Ein Tipp auf den schon offenen Reiter oder Unterreiter
  (auch im Fach) verwirft offene Bearbeitungen, Entwürfe, Auswahl und Detailansichten (`S.*Edit|Draft|Open|Pick|Form|
Sel|Detail|More`, ohne Menü, Fächer und Settings-Gruppen) und zeichnet die Seite neu; ebenso der Bereich im Menü
  bzw. in der unteren Leiste, wenn er schon offen ist.
- **Training → Einheiten, Entwurf A** (`training.js`): Startkarte mit „Heute“/„Nächstes Training“, Titel, Plan, Grund,
  Erholung der Zielmuskeln als Chips, „Training starten“, Gym, Restday und Krankheit in der Karte; darunter die Kacheln
  „Anderer Plan-Tag“, „Freies Training“, „Nachtragen“, „Cardio erfassen“. Liste nach Tagen gruppiert
  (`D.workoutDayGroups`), ganze Zeile öffnet die Einheit, „♥ HF“ rechts; keine Sortierauswahl mehr. Die ersten 20
  Einheiten sind sichtbar (`data-limit-sel` in `infonotes.js`).
- `pcdomain.js`: `mealSplit`, `workoutDayGroups`; `todayStart` liefert `lead` und `title`.
- `sw.js` 1.265.0.

## Version 1.266.0 (09.12.2026): Alkohol (wie PC 1.0.329)

- **Daten** (`alcoholdata.js`, neu, mit Test): Tabelle `alcohol_intake` vom PC, am Handy eingetragene Getränke in
  `S.alcohol` (Speicher „alcohol“), Löschvermerke; gehen mit „Körperwerte … senden“ an den PC (`transferview.js`,
  `pending.js`, `appbase.js`), nach neuen Daten vom PC aufgeräumt (`catalogload.js`). `core.js` TABLE_SINCE 105,
  `accountexport.js` DATA_TABLES, `pcsettings.js` „ui.alcohol“.
- **Ansicht** (`alcoholview.js`, neu): Karte „Alkohol“ in Overview (`alcohol-status`) und im Tagebuch unter Koffein,
  Sleep „Alkohol vor dem Schlafen“, iCoach.me → Widgets „Alkohol-Simulation“ (nichts gespeichert, Abbau je Stunde als
  Einstellung). Rechnung aus `D.alcohol` (pcdomain). Mit „Ich lebe alkoholfrei“ alles ausgeblendet.
- **Zusammenhänge**: kcal der Getränke in der Tagessumme (`diary.js`) und in `P.dailyTotals` (`pcdb.js`, `db.alcohol`),
  Gramm in Prime-Kernwerten (`primecore.js`) und Verbindungen (`connMicro`), Hinweis „Gestern … g Alkohol“ auf der
  Startkarte im Training ab 20 g (`training.js`).
- `sw.js` 1.266.0.

## Version 1.266.1 (09.12.2026): Gericht als eine Zeile, Rubriken, Vorschlag A (wie PC 1.0.330)

- **Gericht als eine Zeile** (`mealplate.js`): Ein Gericht aus der Suche liegt als eine Zeile auf dem Teller
  (`plt-dishrow`, Etikett „Gericht · Mahlzeit“), Zutaten zugeklappt (`plt-dish-toggle`), Portionen rechnen alle
  Zutaten und Supplemente um, „Als einzelne Zeilen eintragen“ (`plt-dish-loose`), „✕“ entfernt das Gericht. Die
  Gruppe geht mit `dish_key`/`dish_name`/`dish_portions` an den PC (`nutrition.dishColumns`, `supplements.js`,
  geplante Mahlzeiten in `diaryactions.js`, Gerichte in `recipesui.js`).
- **Rubriken** (`food.category`): Feld „Rubrik“ im Lebensmittel-Formular (`food.js`, Vorschläge über
  `D.foodCategory`), Etikett in der Suche statt „Mahlzeit“, Suche findet die Rubrik, Filter „Rubrik“ in der
  Lebensmitteldatenbank (`nutridb.js`). Hersteller-Pakete (`vendor.js`) und Datenbank-Dateien (`catalogfile.js`)
  übernehmen die Rubrik.
- **Vorschlag A**: „+ Add“ (eigene Mahlzeit, Einschränkung), „✎“ für „Ausschnitt ändern“; Import/Export
  (`main.transfer-page`) mit gleich großen Knöpfen, „Maschinen-Datei importieren …“.
- Test `dish.test.mjs`; `sw.js` 1.266.1.

## Version 1.267.0 (09.12.2026): „Ultima Edition“ statt „Masterclass“ (wie PC 1.0.331)

- Alle sichtbaren Texte nennen die sieben Bände „Ultima Edition“: Kopf in iCoach.me (`icoach.js`), Buch-Verweis am
  Messwert (`parity.masterclassLinkHtml`), Suche (`searchview.js`), Ziel-Empfehlungen (`extras.js`, `goalsparity.js`),
  Trainingsregeln (`trainingadvice.js`), Infotext iCoach.me (`infonotes.js`), Fragen-Dateien über die Website.

## Version 1.299.0 (12.12.2026): Grafiken im Querformat bildschirmfüllend, Zeitstrahl als Gantt-Zeilen

- Handy quer (Querformat bis 600 px Höhe): Kopf und untere Leiste verschwinden, der Inhalt nutzt die ganze
  Breite (`app.css`).
- `chartfull.js`: Die Grafik im Blick (mindestens zur Hälfte sichtbar, Mitte am nächsten zur Bildmitte) erscheint
  beim Querdrehen bildschirmfüllend; quer angetippte Grafiken ebenso. Zoomen mit zwei Fingern, Doppeltippen
  oder − / +, mit ‹ › zur vorigen/nächsten Grafik der Seite; zurück ins Hochformat schließt die Ansicht.
- Gilt für alle Grafiken: jedes SVG ab 200 × 60 px und die HTML-Grafiken aus `chartrule.js` `HTML_CHARTS`
  (Dichte-Band „Letztes Training“ samt Achse und Legende, Tages-, Stufen-, Recovery-, NEAT- und Wochenbalken).
  HTML-Grafiken werden als Ganzes vergrößert (CSS `zoom`), SVGs breiter gezeichnet (`mapzoom.js` `openChartView`).
- Tests `chartfull.test.mjs`.
- „Letztes Training“: Zeitstrahl als Gantt-Zeilen (wie PC 1.0.359, Wunsch des Nutzers, Vorschlag 1): je Übung eine
  Zeile mit vollem Namen und „n Sätze · Dauer“ darüber, Sätze und bewertete Pausen auf der gemeinsamen Zeitachse,
  der Übungswechsel als gestrichelte Einleitung vor dem ersten Satz und „Wechsel m:ss“ rechts im Kopf (⚠ bei mehr
  als 25 % über den Vorgaben). `lastworkout.js` `timelineSvg`, CSS `.lw-gantt`, `.lw-gr-*`, `.lw-gaxis`.

## Version 1.298.3 (12.12.2026): Mikrobiom liest die Zutaten trotz „Allergene laut Zutaten“

- `ingredientsOf` (PC-Domäne, über `pcdomain.js` auch am Handy): Ein „Zutaten:“ direkt nach „laut“, „aus den/der“,
  „in den“ oder „nach“ ist ein Verweis, keine Zutatenliste – gelesen wird die nächste echte Liste. Vorher zählte
  bei den Gewürzpaketen (Gewürze der Welt, Babette's) nur „Allergene laut Zutaten: Sesam, Senf …“.
- Pakete Gewürze der Welt und Babette's: Allergenzeile heißt jetzt „Allergene: …“.

## Version 1.298.2 (12.12.2026): Herstellerpakete Rabeko, Gewürze der Welt, Babette's

- `pakete/Rabeko.json` (in `pakete/index.json`, Schlüssel `rabeko`): 35 Lebensmittel von rabekoshop.be – Zero-Saucen,
  Dressings, Light-Konfitüren (Polyole in den Notizen), Kochsprays (aus Zutaten berechnet), Proteinaufstrich.
  Erzeuger `scripts/tools/hersteller-pakete/rabeko-erzeugen.py`, Rohdaten mit Prüfsumme.
- `pakete/GewuerzeDerWelt.json` (Schlüssel `gewuerze-der-welt`): 302 Gewürze, Kräuter, Mischungen, Pfeffer, Salze,
  Chilis und Currys von gewuerze-der-welt.net mit Zutaten, Ursprungsland und – wo die Seite sie unter
  „Pflichtangaben“ nennt – Nährwerten je 100 g (73 Produkte).
- `pakete/Babettes.json` (Schlüssel `babettes`): 274 Gewürze und Mischungen von babettes.at mit Zutaten, Spurenhinweis
  und Nährwerten, wo angegeben (10 Produkte).
  Erzeuger beider Pakete `scripts/tools/hersteller-pakete/gewuerzshops-erzeugen.py`, Rohdaten mit Prüfsumme.

## Version 1.298.1 (12.12.2026): Mikrobiom-Karte – Beschriftung im Ring

- Overview → Mikrobiom: „Darm-Score“ im kleinen Ring ragte bei großer Schrift in die Grafik. Jetzt kleiner, mit
  Umbruchstelle (`Darm-<wbr>Score`) und begrenzter Breite (`app.css` `.gut-ring__label span`).

## Version 1.298.0 (12.12.2026): Gedanke des Tages, Bücherliste hinter ⓘ (wie PC 1.0.357)

- Body & Longevity → Gewohnheiten & Lebensstil: „Gedanke des Tages“ (`bodyparity.js` `dailyThoughtHtml`, Rechnung
  `src/domain/dailyThought.ts` über `D.dailyThought`). 365 eigene Denkanstöße (`dailyThoughtTexts.ts`), je Kalendertag
  einer; Reihenfolge je Runde fest gemischt, Wiederholung erst nach allen – PC und Handy zeigen denselben.
  Die Flamme aus dem Logo (`icons/flamme.png`) legt eine Notiz von heute an (Thema Sonstiges, Text
  „Gedanke des Tages: …“, Aktion `bp-thought-save`); gespeichert = Flamme farbig.
- Letztes Training (`lastworkout.js` `contextOf`): Muskelkater/Schmerz je Region der letzten 7 Tage geht als
  `context.soreness` in `workoutAnalysis` (`soreGroupsOf`): heute eingetragen → weniger Volumen statt Wochenziel
  aufholen; nur ältere Einträge → Fazit und iCoach fragen nach, ob die Beschwerden noch bestehen.
- Supplementdatenbank → Vergleichen (`nutridb.js` `viewSuppCompare`): je Spalte „Vergleichen je [Menge] Einheit“
  (`S.suppCmpAmt`, umgerechnet mit `D.supplementCompare.scaledForCompare`, nur für den Vergleich), „Mengen zurücksetzen“.
- Ask iCoach.me (`icoach.js`): die lange Bücherliste steht hinter „ⓘ … Fragen aus … Büchern“ (wie PC).

## Version 1.297.0 (12.12.2026): Abgleich – der neueste Zeitstempel gewinnt (wie PC 1.0.356)

- Grundsatz des Nutzers (12.12.2026 12:14): „Egal von welchem Gerät, der letzte aktuellere Zeitstempel gewinnt.“
  Neues Modul `syncrule.js` (+ Test): `localYields` (übertragen: weicht bei PC ≥; nicht übertragen: weicht bei
  echt neuerem PC), `deletionYields` (Löschvermerk weicht einer späteren Änderung am PC), Vergleich als Zeitpunkt
  (Stände ohne Millisekunden), `pcLookup` über Kennung oder fachlichen Schlüssel (wie `NATURAL_KEYS` am PC).
- Angewendet in allen `prune…`: Training (`pruneTrain`, inkl. Löschvermerke), Gyms, Ernährung (Mahlzeiten-Zeile,
  Lebensmittel, geplante Mahlzeiten, Löschvermerke), Wasser, Fasttracking, Supplements (Einnahmen, Stacks,
  Löschvermerke), Gerichte, Körperwerte (auch Anzeige), Tagesziele, Lebensstil/Messgrößen, Einstellungen und Profil,
  Logs, To-dos, Checklisten, Koffein, Alkohol, Glukose, Health, Superhuman.
- Herstellerpaket „dasGym das Anabol“ (`pakete/dasGym-das-Anabol.json`, jetzt in `pakete/index.json`): 35 Gerichte
  und Getränke der PROBOWL-Karte; Nährwerte je Portion laut Karte (Portion = Rechengröße), Kaffees aus Milch- und
  Espressomenge berechnet; Zutaten, Allergene, Preis in den Notizen. Erzeuger `scripts/tools/hersteller-pakete/dasgym-erzeugen.py`.

## Version 1.296.0 (12.12.2026): Letztes Training – Cardio, Pulskurve, ⓘ Dichte (wie PC 1.0.355)

- Training → Auswertung → „Letztes Training“ (`lastworkout.js`, Rechnung `src/domain/cardioAnalysis.ts`):
  Cardio-Einheiten bekommen eigene Kacheln (Strecke, Ø Leistung, Watt bzw. Meter je Herzschlag mit Δ zur letzten
  Einheit derselben Art), gemischte Einheiten die Kachel „Cardio“ mit Anteil. Zeit in Pulszonen (aus der Pulskurve,
  sonst je Block), Tabelle „Cardio gegenüber letztem Mal“, Kraft-Tabelle nur mit Kraftübungen.
- Mit Pulsdaten: „Puls über die Einheit“ mit Zonenbändern, Cardio-/Kraft-Streifen, Cardio-Anteil, Belastung (TRIMP)
  und Ø Puls-Erholung; das Zeitband zeigt dann keine eigene Pulslinie mehr. `heartOn` liefert dafür auch HFmax,
  Ruhepuls und Geschlecht.
- Kachel „Dichte“ mit ⓘ-Erklärung; das große Warndreieck in der Legende ist weg (die kleinen im Zeitband bleiben).
- Abgleich Pläne (`trainingdata.js`, Meldung 12.12.2026 11:43: am PC auf 12:00 verlegter Termin kam nicht an):
  `pruneTrain` verwirft einen übertragenen Handy-Termin auch, wenn der PC an derselben Stelle (Trainingstag +
  Position) einen mindestens so neuen Termin mit eigener Kennung hat; `stalePlanIds` wertet alle Handy-Zeilen eines
  Plans (nicht nur die Plan-Zeile) gegen den Stand vom PC.

## Version 1.295.0 (12.12.2026): „Training nachtragen“ in der Startkarte (wie PC 1.0.354)

- Training → Einheiten, Karte „Nächstes Training“: unter Restday/Krankheit neuer Knopf „Training nachtragen“ in
  PulseBlue #02A5DD, so groß wie „Training starten“ (`.start-card__backfill`). Öffnet das Nachtragen-Formular mit dem
  geplanten Trainingstag vorgewählt (`openBackfill(date, dayId)`, Aktion `train-backfill-plan`). Dunkle Schrift
  (#0B1B33 hell, #04121C dunkel), weil Weiß auf PulseBlue nur 2,8 : 1 Kontrast hätte.

## Version 1.294.0 (12.12.2026): Magazin „Vier Tests für ein langes Leben“ und Longevity-Marker (wie PC 1.0.353)

- Body & Longevity → Dashboard: Karte „Longevity-Marker“ oben (Vorschlag A vom 12.12.2026, `bodydash.js`
  `markersCardHtml`, Rechnung `src/domain/longevityMarkers.ts`): VO2max, Griffkraft, Sitting-Rising, Einbeinstand und
  Sit-and-Reach mit Einordnung nach Alter und Geschlecht; „Was brauchst du mit 80?“ (wann die VO2max 15–18 ml/kg/min
  erreicht, Modell 10 % je Jahrzehnt ab 30); Band „Funktionstests fällig“ alle 2 Wochen. Fällige Tests (nur schon einmal
  gemessene: Griffkraft, Sitting-Rising, Einbeinstand, Sit-and-Reach) zusätzlich als offener Punkt bei Body → Erfassen
  (`openitems.js`).

- iCoach.me → Magazin → Longevity: neues Heft (17 Seiten, dunkler LIFESPAN-Stil) zu VO2max, Sitting-Rising-Test,
  Einbeinstand und Sit-and-Reach, Griffkraft als fünfter Marker, Altersprofil und Messprotokoll. Titelbild
  `icoach/magazin/vier-tests.jpg`, PDF unter `media/icoach/magazin/vier-tests.pdf`.

## Version 1.293.0 (12.12.2026): Recovery → Anwendungen fertig (wie PC 1.0.352)

- „Diese Woche“: Wochenziel Saunabesuche unter dem Ring wählbar (1–7, `ui.recovery_sauna_goal`, mit dem PC abgeglichen;
  die Favoriten `ui.recovery_favorites` jetzt ebenfalls). Heute geschätzter Schweiß und Salz („≈ 550 ml Schweiß · 1,1 g Salz“).
- Einträge: Hinweis „Alkohol und Hitze am selben Tag“ (gelbes Dreieck), je Eintrag Gramm Alkohol, Schweiß/Salz und bei
  Körperbehandlung/Kälte die Muskelkater-Regionen des Tages; Filter „Gym“ (Alle, je Gym, ohne Gym).
- Neue Karte „Nächte danach“: HRV und Ruhepuls vom Morgen danach und Schlaf der Nacht nach Sauna bzw. Kälte gegen Nächte
  ohne (8 Wochen, ab 3 Nächten je Seite).
- Wasserhaushalt: der Schweiß aus Sauna/Wärme des Tages kommt zum Trinkziel dazu („Ziel 2,8 l (2,5 l + 300 ml Sauna)“).

## Version 1.292.0 (12.12.2026): Schritt-Äquivalent, Normwerte, Body-Dashboard, Zeitband (wie PC 1.0.351)

- Schritt-Äquivalent aus Cardio (`stepequiv.js`, Rechnung `src/domain/stepEquivalent.ts`): Overview → NEAT zwei Ringe
  „Schritte“ und „Bewegung gesamt“; Training → NEAT geteilter Balken und Aufstellung „So wird gerechnet“. Minuten ×
  (MET − 1) ÷ 2 × 100, MET aus dem Mehrverbrauch des Blocks, sonst MET der Art; Gehen/Laufen/Treppe ohne Äquivalent.
  Settings → Tagesziele „Schrittziel zählt Cardio mit“ (`ui.steps_goal_mode`, mit dem PC abgeglichen).
- Body & Longevity → Erfassen: unter VO2max und den Funktionstests „Besser als 50 % … · beste 10 % …“ der Alters- und
  Geschlechtsgruppe (`functionTests.functionNormHint`).
- Body & Longevity → Dashboard: vier Kernwerte oben, darunter Sachgruppen zum Aufklappen (Zustand je Gerät); im
  Verlauf einer Messgröße „Im Dashboard oben als Kernwert zeigen“.
- Training → Auswertung → Letztes Training: Zeitband je Übung mit Pausendauer und Übungswechsel; gelbes Dreieck, wenn
  ein Wechsel länger als 1,25 × Ø Satzpausen-Vorgabe der Übungen davor und danach dauert.
- Maschinendatenbank: „‹ Zurück zur Datenbank“ springt wieder ganz nach oben.

## Version 1.291.0 (11.12.2026): Bewegungsmuster für 967 neue Geräte (wie PC 1.0.350)

- Körperkarte und Biomechanik: die am 11.12. aufgenommenen Klassiker (Arsenal, Nebula, Kieser, Cybex Classic/VR,
  Paramount, Body Masters, Flex, Icarian, Magnum, Muscle D, Legend u. a.) und drei Atlantis-Geräte stehen auf einer
  festen Liste (`src/domain/machinePatternsKlassiker.ts`, über `pcdomain.js`): 758 mit Muster, 120 Kombigeräte,
  89 Mehrzweckgeräte ohne festes Muster.

## Version 1.290.0 (11.12.2026): Startpaket mit 4.389 Maschinen, Maschinenbilder als neues Gesamtpaket

- `startpaket.json`: Maschinentabelle aus der aktuellen `maschinen_master.json` (4.389 statt 3.422 Maschinen:
  +964 Klassiker und Bodybuilding-Marken wie Arsenal Strength, Nebula, Kieser, Cybex Classic/VR, Paramount, Body Masters,
  Flex Fitness, Icarian, Magnum, Muscle D, Legend; +3 Atlantis). Muskelgruppen jetzt bei allen Kraft- und
  Funktionsgeräten ausgefüllt. Übrige Tabellen unverändert (Schema 112).
- Maschinenbilder: ein neues Gesamtpaket „Alle Maschinen“ (`bilderpakete-erzeugen.cmd`), die Nachträge entfallen.

## Version 1.289.0 (11.12.2026): Timing, Restpause/Drop und Auswertung „Letztes Training“ (wie PC 1.0.349)

- Übung im Training: vier Reiter mit Symbolen in einer Zeile (`workoutview.js` `exTabsHtml`, Entwurf B) –
  Geräteeinstellungen, Widerstand (Profile, Drop-Gewicht in %), Timing (Satzpause, Zeit pro Wiederholung,
  Unilateral: Seitenwechsel und Pause, Restpause- und Drop-Kurzpause), Notiz. Immer nur Symbole; Punkt = Werte
  eingetragen, nochmal tippen klappt zu (`ex-tab`, `S.exTab`). Das Feld „Pause (Sekunden)“ ist jetzt die Satzpause
  unter Timing. Timing als JSON in `we.timing` (PC Schema 112, Spalte `workout_exercise.timing`).
- Satzarten: „8+3+2“ im Feld Wdh. = Restpause, „10+8+6“ mit „60+50+40“ = Drop (`D.setTiming.readSetEntry`,
  Spalte `workout_set.parts`); Chip zum Wechseln (`set-kind`), nach dem Abhaken „+ Drop“ (−20 %, auf 2,5 kg) und
  „+ RP“ (`set-add-block`) mit Kurzpause im Timer. Volumen zählt alle Blöcke (`core.partsExtraVolume`).
- „Einseitig“ heißt jetzt „Unilateral“.
- Training → Auswertung ganz oben: `lastworkout.js` „Letztes Training“ (Zeitstrahl mit Puls, Sätzen und Pausen,
  Pausen gegen die Satzpause mit Pulserholung, Leistung gegenüber letztem Mal mit e1RM-Verlauf, Muskeln und
  Wochenstand, letzte Mahlzeit, Fazit, iCoach-Kommentar lokal gespeichert). Rechnung `D.workoutAnalysis`.

## Version 1.286.0 (11.12.2026): Farbpunkte je Einheit, keine doppelten Termine, Restday nur einmal verschieben

- Wunsch 11.12.2026 14:50: In „Diese Woche“ ein Farbpunkt je Einheit des Tages (zweimal Kraft + Morgenroutine =
  drei Punkte), Recovery als Mobilität, Restday/Krankheit als eigener Punkt (`wk-day__dots`, `wk-dot--*`).
- Fehler 11.12.2026 14:43 (doppelte Termine im Plan-Kalender): Das Handy hatte am 09.12. eigene Kopien der Termine
  von „Project Vienna“ angelegt; beim Abgleich kamen sie am PC zusätzlich dazu. `rowsOf` lässt einen am Handy
  gespeicherten Termin jetzt den vom PC an derselben Stelle (Trainingstag + Position) ersetzen; der PC ordnet
  solche Termine beim Abgleich ebenso zu (1.0.347). `plannedEntries` zeigt gleiche Termine nur einmal.
- Fehler 11.12.2026 14:45 (Restday am 15. mit Trainings): Der Restday vom 10.12. war am PC und danach am Handy
  verschoben worden – Restdays rückten zweimal. Verschobene Tage stehen jetzt in `ui.training_shifted_days`
  (abgeglichen); ein Tag wird nur einmal verschoben (`restShift.wasShifted`).

## Version 1.285.0 (11.12.2026): Wochenübersicht zeigt den Tag, Einheiten-Liste gibt den Bildlauf frei

- Wunsch 11.12.2026 14:32 (Video): Tag in „Diese Woche“ antippen sprang direkt in die erste Einheit des Tages.
  Jetzt öffnet sich unter der Wochenleiste der Tag: alle Einheiten mit Uhrzeit, Gym, Art und Minuten zum Auswählen,
  dazu Restday/Krankheit, Mobility aus Recovery und „+ Einheit nachtragen“. Erneutes Antippen oder ✕ schließt
  (Aktion `train-week-day`, Zustand `S.trainWeekDay`).
- Beim Scrollen in der Einheiten-Liste verschwand der Kopf „Trainingseinheiten“ und war nur über den Reiter
  „Training“ wieder erreichbar: die Liste hielt den Bildlauf fest (`overscroll-behavior: contain`) und war höher
  als der Bildschirm. Jetzt läuft der Bildlauf am Listenanfang auf die Seite weiter und die Liste ist höchstens
  70 % der Bildschirmhöhe; der Kopf bleibt nicht fixiert, ist aber durch Hochscrollen immer erreichbar.

## Version 1.284.0 (11.12.2026): Persönliche Zugangscodes – Freischaltung der App

- Wunsch 11.12.2026 12:59–13:07: 8-stelliger Code je Nutzer aus seiner E-Mail, am PC erzeugt, einmalige
  Freischaltung auf Website und Handy-App, unbefristet; der gemeinsame Website-Code gilt parallel weiter.
- Online liegt das Programm nur noch verschlüsselt (`app.bundle.enc`, AES-256-GCM); `app/index.html` lädt
  `zugang-laden.js`: beim ersten Öffnen E-Mail + Code (oder gemeinsamer Website-Code), danach merkt sich das Gerät
  den App-Schlüssel (`localStorage` `lsp-app-key`). Rechenregeln in `zugangkrypto.js` (+ `zugang.test.mjs`).
- Verschlüsselt wird beim Hochladen (65 → `scripts/tools/zugang/app-verschluesseln.mjs`) mit
  `privat/Zugaenge/app-schluessel.json`; ohne diese Datei bleibt die App unverschlüsselt. `zugang.json`
  (Einträge je Nutzer, ohne E-Mail-Adressen) kommt in den Wurzelordner der Website.
- Codes erzeugen, Nutzer entfernen: `privat/Zugaenge/Zugaenge.html` (nur am PC, nicht in Git, Tresor mit
  Admin-Passwort). Lokal (mobile/index.html) lädt die App weiter `app.bundle.js` direkt.
- `sw.js`: Bündel-Dateien werden gespeichert, soweit vorhanden (`BUNDLE_FILES`).

## Version 1.283.0 (11.12.2026): Beinbeuger mit eigenem Übungsnamen bleibt Beinbeuger (wie PC 1.0.346)

- Meldung 11.12.2026 11:59: „PRIME Fitness Plate Loaded | Prone Leg Curl“ mit dem eigenen Namen „Prime Prone Curl“
  zeigte in der Muskel-Körperkarte den Bizeps. Ursache: Das Wort „Curl“ im eigenen Teil des Übungsnamens ging vor
  dem Muster der Maschine. Jetzt (`src/domain/gripFocus.ts` über `pcdomain.js`/`focusdata.js`): „Curl“ macht einen
  Beinbeuger nicht zum Bizepscurl, und „Prone/Lying/Kneeling Curl“, „Curl liegend“ zählen als Beinbeuger liegend.

## Version 1.282.0 (11.12.2026): Restday verschiebt Einheiten auch rückwirkend (wie PC 1.0.345)

- Meldung 11.12.2026 11:23: Restday am 10.12. eingetragen, die geplanten Einheiten blieben stehen und am 11.12. stand
  der falsche Trainingstag. Ursachen: Nur Tage ab heute fragten nach dem Verschieben; die Rückfrage stand oben über
  dem Kalender und blieb beim Tippen weiter unten unbemerkt.
- Restday (Kachel im Kalender) fragt jetzt auch für vergangene Tage, wenn dort noch offene Einheiten stehen; die
  Rückfrage scrollt ins Bild (`showShiftAsk`, auch beim Knopf „Restday“ unter Einheiten).
- Tag mit Restday/Krankheit und offenen Einheiten: Knopf „Geplante Einheiten einen Tag verschieben“
  (`pcal-rest-shift`), danach „Rückgängig“.

## Version 1.281.0 (11.12.2026): Health › Mikrobiom – Karte „Pflanzen heute“ (wie PC)

- Neue Karte über „Pflanzen dieser Woche“: alle Pflanzen des gewählten Tages nach Gruppen mit Pflanzenpunkten
  und Ballaststoffen; kräftig umrandet = an diesem Tag zum ersten Mal seit 5 Wochen. Darunter die Lebensmittel,
  die als fermentiert, präbiotisch oder polyphenolreich zählen. Für einen anderen Tag heißt sie „Pflanzen am …“.
- Rechnung `gutWeek(…).today` aus `src/domain/microbiome.ts` (über `pcdomain.js`), Karte `todayCardHtml`.

## Version 1.280.0 (11.12.2026): Magazin „Darm & Mikrobiom“ (wie PC)

- iCoach.me → Magazin: neues Heft „Darm & Mikrobiom“ (`darm-mikrobiom`, Gesundheit & Werte, 27 Seiten, 2,0 MB) ganz
  oben – Eintrag aus `src/domain/magazines.ts` über `pcdomain.js`; Titelbild `icoach/magazin/darm-mikrobiom.jpg`,
  PDF unter `media/icoach/magazin/darm-mikrobiom.pdf` (über `logs/website/upload/media-neu`).
- Body & Longevity › Messgrößen: Namen mit weichen Trennstellen (`D.softHyphenate`), damit „Skelettmuskulatur“
  bei 320 px nicht mit einem einzelnen Buchstaben umbricht (Befund der Layoutprüfung).

## Version 1.279.0 (11.12.2026): 99 Precor-Geräte aus dem Katalog 2026 (wie PC-Maschinendatenbank)

- `startpaket.json`: 99 neue Precor-Geräte (3.422 Maschinen, Schema unverändert) – Resolute Selectorized (23), Vitality
  Selectorized (18), Discovery Plate Loaded (18), Discovery Benches & Racks (16), Vitality Benches & Racks (10),
  Resolute Multi-Station (5), Dual Adjustable Pulley, FTS Glide, Functional Training (6) und der Crosstrainer
  „800 Elliptical Fixed Handlebars (EFX 883 / EFX 833)“. Nur die Maschinentabelle wurde ergänzt (Reihenfolge wie
  `maschinen_master.json`), alles andere ist unverändert.
- **Maschinenbilder:** Nachtrag mit den Precor-Bildern (Import/Export → Maschinenbilder → „Alle laden“).

## Version 1.278.0 (10.12.2026): KH als Rest, NEAT ↔ Recovery, Mobility (wie PC 1.0.342)

- Tagesziele: Kohlenhydrate „Rest der Kalorien“ (`goals.js`, `goalsui.js`, `pcdb.goalFor`), Hinweis bei Abweichung.
- Recovery-Anwendungen zählen im Verbrauch und in den Tagesverläufen (`pcdb.energyFor`, `activitiesWithRecovery`);
  NEAT-Schlagwort öffnet die Recovery-Maske (`recsessview.bridgeFormHtml`, `nrs-open`), Zeilen „aus Recovery“.
- Mobility: Recovery „Diese Woche“ mit Trainingsminuten, Einträge „aus Training“; Training „Diese Woche“ mit
  Mobility aus Recovery (`weekOverviewHtml(…, recovery)`).

## Version 1.277.0 (10.12.2026): Ein Restday überall, Temperaturen, Overview-Karte Mikrobiom (wie PC 1.0.341)

- Restday aus dem Kalender für heute oder früher wird sofort Tageshinweis (`plancalendar.js` `setOff`); geplante
  Restdays werden beim Start an ihrem Tag eingetragen (`promotePlannedRest`, `app.js`); „Entfernen“ am Tageshinweis.
- Auswahl „Art“ mit üblicher Temperatur (`recsessview.js`, `kindOptionLabel`).
- Overview-Karte „Mikrobiom“ (`microbiome.overviewGutBody`, `.ov-gut*`), Link zu Health → Mikrobiom.

## Version 1.276.0 (10.12.2026): Anwendungen, Restday verschiebt, Auswahl aufheben (wie PC 1.0.340)

- Recovery → Anwendungen (`recsessview.js`, in `logs.sessions` → `recovery_session`), Startpaket Schema 110.
- Restday/Krankheit verschiebt geplante Einheiten mit Rückfrage und „Rückgängig“ (`plancalendar.js`, `trainingactions.js`).
- Teller: „Auswahl aufheben“ / „Alle auswählen“ (`mealplate.js`).
- `TR.savePlan` schreibt nur Geändertes; „An den PC senden“ zählt nach Dingen (`pending.pendingSummary`).

## Version 1.275.0 (10.12.2026): Erklärung zur Zutatenliste (wie PC 1.0.339)

- Lebensmittel-Formular (`food.js`): unter „Notiz“ aufklappbar „ⓘ So legst du die Zutaten an“
  (`.notes-help`, Text `D.microbiome.INGREDIENTS_HELP` wie das ⓘ am PC).

## Version 1.274.0 (10.12.2026): Gewürz-Pakete Ankerkraut und Bremer Gewürzhandel (wie PC 1.0.338)

- Zwei neue Hersteller-Pakete unter `pakete/` (`Ankerkraut.json` 377, `BremerGewuerzhandel.json` 359 Einträge, in
  `index.json`), installierbar unter Settings → Herstellerpakete; je Eintrag Rubrik, Gebinde und Zutatenliste.
- Mikrobiom (über `pcdomain.js`): Gewürze mit Zutatenliste zählen die Liste, aus dem Namen nur Gewürze und Kräuter;
  „Paprika“ in Gewürzen zählt als Paprikapulver; Gewürz-Rubriken sind kein Alkohol und nach dem Namen nicht
  hochverarbeitet.

## Version 1.273.0 (10.12.2026): Tätigkeiten mit Zeitraum, Mikrobiom mit 426 Pflanzen (wie PC 1.0.337)

- **Zeitraum bei Tätigkeiten** (Training → Cardio & NEAT → NEAT): Felder „von“ und „bis“ (`data-nfield="start"|"end"`)
  vor Minuten und MET; `trainingactions.neatActInput` rechnet mit `D.neatActivities.withActivityStart/End/Minutes`
  und zieht die anderen Felder ohne Neuaufbau nach. Gespeichert wird `neat_activity.start_time` (PC-Schema 109,
  `trainingdata.saveNeatActivities`, Uhrzeit geprüft). `trainingdata.neatPeriodKnown(raw)`: möglich mit PC-Daten ab
  Schemastand 109 (PC 1.0.337) oder in einem Konto am Handy; sonst sind die Felder aus und darunter steht
  `NEAT_PERIOD_STALE` – eine Rückgabedatei mit älterem Stand würde der PC ablehnen („unbekanntes Feld“).
- Eingabe ohne Stolpern: Nach dem Namen trägt die App MET-Wert und Häkchen ohne Neuaufbau nach (das als Nächstes
  angetippte Feld behält den Fokus). Beim Sofort-Speichern bleibt eine begonnene neue Tätigkeit (Name ohne Minuten)
  Entwurf, bis sie vollständig ist – die Meldung „Bitte die Minuten eingeben“ erscheint nicht mehr mitten in der
  Eingabe; der Rest des Formulars wird trotzdem gespeichert (`train-neat-save`, `hold`).
- Zeitleisten: `overview.dayEvents` gibt die Tätigkeiten an `D.dayTimelineAll.dayTimeline` (Art `activity`, Symbol
  Fußspuren in `daytimeline.js`, `.dtl--activity`, `.dtl-card--activity`); `mealtimeline.js` zeichnet sie mit
  `D.workoutTimeline.activityBars` als Balken `.mtl-train--activity` („👣 Staubsaugen · 09:10–09:40“, nur zum
  Ansehen, zählt beim Zusammenklappen der Schlafzeit als belegt).
- Zugeklappte Tätigkeit: Name und Kurzfassung (jetzt mit Zeitraum) brechen gemeinsam um (`.neat-act__text`), der Pfeil
  bleibt rechts in der Mitte.
- `startpaket.json` neu erzeugt (`scripts/tools/handy/startpaket-erzeugen.py`, Schema 109, 3.322 Maschinen, 56
  Lebensmittel, 212 Übungen, 140 Sportarten; sieben Five-Geräte mit dasGym-Nummer): Die Kontodatei eines Kontos am
  Handy trägt damit den Schemastand 109 und kennt Alkohol, Verdauungstagebuch, Spiroergometrie und den Zeitraum.
- **Mikrobiom** (`pcdomain.js` neu): 426 Pflanzen statt 190, deutsche und englische Namen, Mischungen,
  Sammelbegriffe; Säfte, Aromen, „…geschmack“ und Sorten von Sportnahrung zählen nicht als Pflanze; „Schwein …“ kein
  Alkohol, Rucola/Wiener Schnitzel/„chocolate“ nicht hochverarbeitet (Einzelheiten `docs/claude/funktionen.md`).
- Versionsnummer: `core.MOBILE_VERSION` stand seit 1.234.0 still (Settings → Hilfe und der Startbildschirm zeigten
  „1.234.0“); jetzt 1.273.0, ein Test hält sie mit `sw.js` gleich.
- Tests `trainingdata.test.mjs` (Zeitraum, ältere PC-Daten, Konto am Handy), `core.test.mjs` (Startpaket trägt den
  Schemastand der neuesten Migration; Version = `sw.js`); `sw.js` 1.273.0.

## Version 1.272.0 (10.12.2026): Muster für sechs Hoist-Bänke (wie PC 1.0.336)

- `pcdomain.js` neu erzeugt: `gripFocus` kennt feste Bewegungsmuster für Hoist Olympic Flat/Incline/Decline Bench,
  3-Way Olympic Bench, Back Hyper und Adjustable Decline Ab Bench (`machinePatternsHoist.ts`).

## Version 1.271.0 (10.12.2026): Trainings der Uhr bearbeiten, Kalender wischen (wie PC 1.0.335)

- `swipeedit.js` (neu): Zeilen mit `data-swipe-edit` / `data-swipe-del` („aktion|arg“) – nach rechts wischen =
  bearbeiten, nach links = löschen mit Rückfrage (wie `mealtimeline.js`); eingebunden in `app.js` (`initSwipeEdit`).
- `plancalendar.js`: Termine der Tagesansicht ohne Stift, wischen öffnet das Formular (`pcal-swipe-edit`) bzw. die
  Rückfrage zum Löschen (`pcal-swipe-del`); antippen wie bisher.
- `watchparity.js`: Trainings der Uhr – Dauer ändern (`wx-edit`, `wx-dur-save`, setzt `duration_edited`) und löschen
  (`wx-del-ask`, `wx-del`, setzt `hidden` und löst `workout_id`); geht als Zeile mit „An den PC senden“ zurück
  (PC-Schema 108). `heart.js`, `watchlink.js` zeigen gelöschte nicht, `polarexport.js` legt sie nicht neu an.
- `pending.js`: `TABLE_AREA` – Zyklus-Einträge stehen unter Health statt Superhuman (Test in `pending.test.mjs`).
- `app.css`: Kopfzeile mit Knopf und Pfeil zum Zuklappen bleibt einzeilig; Liste der Trainings der Uhr ohne Punkte.

## Version 1.270.0 (10.12.2026): Health mit Labor, Mikrobiom und Zyklus (wie PC 1.0.334)

- Health in Gruppen wie am PC (`health.js` `HEALTH_GROUPS`, `healthNav`): Blutabnahmen · Labor (Unterreiter Verlauf,
  Termine, Import, Parameter, Arztbericht; zuletzt gewählter bleibt gemerkt) · Heart · Mikrobiom · Blutzucker ·
  Zyklus · Once in a Lifetime. Die Kennungen der Unterreiter bleiben (`S.healthTab`).
- `microbiome.js` (neu): Health → Mikrobiom nach Vorschlag A („Score-Cockpit“) – Darm-Score aus
  `D.microbiome.gutWeek` (Tage aus `pcdb.mealDay`, Rubrik und Zutaten aus der Lebensmitteldatenbank, Alkohol aus
  `alcoholdata.js`), Pflanzen der Woche, „Neu ausprobieren“, Monats-Heatmap (`gutMonth`), Verdauungstagebuch mit
  Bristol-Bildern (`bristolIcon`) und Stuhltests (Befund im Gerätespeicher `gutFile:<id>`), Tabelle der Bausteine,
  Punkte je Gewürz (`ui.microbiome_spice`, im Abgleich).
- `healthdata.js`: Tabelle `gut_log` (`gutOf`, `saveGut`, `setGutFile`, `deleteGut`), geht mit „An den PC senden“
  (PC-Schema 107, `core.TABLE_SINCE`).
- „+“ → **Verdauung** (`nav.QUICK`, `navshell.quickGo`) und Suche „Verdauung“ öffnen einen neuen Eintrag.
- Zyklus von Superhuman nach Health verschoben (`cycle.js` unverändert, Daten weiter in `superdata.js`).
- `vendor.completingNotes` ergänzt bei installierten Paketen die „Zutaten (typische Zusammensetzung …)“ der
  Küchengewürz-Mischungen (Paket „Küchengewürze“ 2026.12.09.2).

## Version 1.269.0 (09.12.2026): Settings nach Vorschlag A, Tag im Überblick, Wasser-Erinnerung (wie PC 1.0.333)

- `daytimeline.js` (neu): Overview → Karte „Tag im Überblick“ (`timeline`) mit Liste bzw. Zeitleiste
  (`D.dayTimelineView.layoutDay`); Einträge in `overview.js` `dayEvents` (Schlaf, Naps, Mahlzeiten, Training, Koffein,
  Supplemente, Messwerte, Blutzucker, mit Secret Protocols HRT und Protokoll), Schalter `ov-day-view`.
- `rowicons.js` (neu): `srowHtml` (Zeile mit Symbol, Wert und Stift `srow-edit`; das Feld bleibt verborgen im
  Dokument) und `switchInput` (Kontrollkästchen als Schalter). Settings-Gruppen `ich/ziele/erfassen/app/weiteres`;
  Profil, Konten, Trainingsprofil, Tagesziele (Zeilen, Eiweiß je kg mit letztem Gewicht), Wochenziele, Hauptziele,
  Mahlzeiten (Chips), Workout-Richtwerte, Schnellerfassung, Quick Fill (neu, `ui.quick_fill` im Abgleich),
  Erinnerungen (mit Wasser), Darstellung, Tageswechsel, Cardio, Herzfrequenz je Disziplin, Datensicherung,
  Secret Protocols, Bildersuche als Zeilen.
- Wasser-Erinnerung: `devprefs.setReminder` mit `everyH`/`until`, `remindersDue` je fälliger Zeit.

## Version 1.268.0 (09.12.2026): Import/Export nach Vorschlag A (wie PC 1.0.332)

- `transferview.js`: Statusleiste `.xstat` mit vier Kacheln (Letzte Sicherung, An den PC, Daten vom PC,
  Maschinenbilder; Logik `D.transferStatus`), darunter `.xrows` mit je einer Zeile `.xrow` (Beschriftung, Pfeil,
  Stand, Knopf). Inhalt erst beim Öffnen (`xrow-toggle`, Kachel → `xrow-pick`, offene Zeilen in `S.transferOpen`).
  Datensicherung als Zeile mit „Jetzt sichern“ (`backupCard({ inRow: true })`), Rückfrage beim Wiederherstellen
  öffnet die Zeile von selbst.
- `mealtimeline.js`: Naps (`db.naps`, `D.workoutTimeline.napBars`) als Balken `.mtl-train--nap` im Tagesverlauf.
- Dunkler Modus: Karte „Nächstes Training“ bleibt dunkel (`--ci-recovery` wird im dunklen Modus hell), Gym-Auswahl lesbar.

## Version 1.300.0 (13.12.2026): Tagesverlauf mit zwei Spuren, Energiebilanz, Stack-Erinnerung, PDF-Auswahl

- Nutrition → Tagesverlauf: Training, Nap und Alltagsbewegung haben eine eigene schmale Spur links
  (Symbol und Beginn, Antippen zeigt Name und Zeitraum); die Mahlzeiten liegen rechts daneben und
  werden nie mehr überdeckt (wie PC 1.0.360).
- Nutrition → Verlauf: Energie je Tag mit Strich für den Verbrauch; rot = Überschuss, grün
  gestrichelt = Defizit, Zahl darüber. Tabelle mit „Verbrauch“ und „Bilanz“, Summe und rechnerische
  Gewichtsänderung im Hinweis.
- Supplement-Stack: „Erinnern, falls nicht eingenommen bis“ (Uhrzeit). Steht der Stack bis dahin
  nicht im Tagebuch, meldet sich Handy bzw. PC einmal am Tag (Feld `remind_by`, Schema 113 am PC).
- Meine Gyms → Maschinenliste als PDF: Angaben per Häkchen wählbar (Gym-Nr., Bild, Name,
  Hersteller, Notiz im Gym, Info, Einstellungen, Bestwerte).

## Version 1.301.0 (13.12.2026): Hinweis auf am PC zurückgehaltene Dateien

- Hält der PC eine Rückgabedatei vom Handy zurück (z. B. „1 möglicher doppelter Eintrag“), steht
  das ab PC 1.0.361 in der Handy-Datei (`exchangeHeld`). Die Übersicht am Handy zeigt dann einen
  Hinweis mit Dateiname und Grund (`homeview.exchangeHeldHtml`), bis die Datei am PC übernommen
  oder übersprungen ist. Anlass: Mahlzeit „Post-Workout“ vom 12.12.2026 fehlte am PC.

## Version 1.302.0 (13.12.2026): Muskelerholung nach Satz-Regel, Muskelkater nach Plan, Stack-Rhythmus

- Muskelerholung (Recovery, Training-Start) wie PC 1.0.362: Konto offener Sätze je Muskel. Arbeitssätze
  zählen mit Muskelanteil und RPE (ab 8 voll, 7 halb, 6 ein Viertel, darunter nicht), Cardio mit seinen
  Satz-Äquivalenten; Abbau 1,5 Sätze pro Tag (Trainingsprofil), fit bei höchstens 0,7 offenen Sätzen;
  Muskelkater über 6 überstimmt (`recoverycockpit.muscleRecoveryOptions`).
- Muskelkater-Karte in Recovery: nach der nächsten geplanten Einheit gefiltert (`soreness.sessionSoreness`);
  nicht betroffene Regionen zugeklappt, Schmerz immer sichtbar; Restday nur, wenn die stark betroffenen
  großen Regionen trainiert werden. Ohne Plan wie bisher.
- Settings → Trainingsprofil: „Regeneration je Muskel“ (Arbeitssätze pro Tag).
- Supplement-Stacks: Rhythmus (täglich, alle 2–5 Tage, wöchentlich, alle 2 Wochen) mit Beginn
  „ab heute“/„ab morgen“; Erinnerung nur an fälligen Tagen; Liste zeigt „heute fällig“ bzw. den nächsten
  Tag. Feld „Erinnern bis“ gekürzt. Startpaket auf Schema 114.
- Mikrobiom: Abkürzungen („u.“, „ca.“, „bzw.“) beenden die Zutatenliste nicht mehr (Pflanzen aus Gewürzmischungen).

## Version 1.303.0 (13.12.2026): Mobility als eigene Art, Körperkarte mit Ansicht-Auswahl, neuer Name

- Maschinen haben eine Hauptart (PC 1.0.363, Schema 115, Spalte `machine.kind`): Kraft, Cardio,
  Mobility, Functional. Five und die Dehngeräte (gym80 Mobility Qube, Technogym Flexability, Precor
  StretchTrainer, MedX Super Stretch, DRAX GoFlex, Life Fitness Flexibility Trainer) sind Mobility;
  Übungen an diesen Maschinen zählen als Mobility (`core.buildMachineExercise`), nicht als Kraft.
- Neue Gruppe „Mobility-Tools“ (Faszienrolle, Faszienball, Duoball, Mobility-Band, Mobility-Stab,
  Dehngurt, Slant Board, Yoga-Block).
- Mobility-Sätze: Haltezeit (m:ss), Wiederholungen, Dehngefühl 1–10 und Seite (links, rechts,
  beidseitig; Spalte `workout_set.side`); nach links folgt rechts.
- Körperkarte (Übersicht, Auswertung, Einheit): Drop-down Kraft | Cardio | Mobility | Kraft + Cardio |
  Gesamt (`cardiomap.bodyMapModeSelectHtml`), Standard Kraft + Cardio, zuletzt gewählte je Gerät
  gespeichert. Startpaket Schema 115.
- Neuer Name „Jumyō Stark Prinzip“ (kurz „JSP OS“) mit neuem Logo; technische Kennungen (Speicher-Schlüssel,
  Dateiformate, Ordner `lifespan`) bleiben, Rückgabedateien heißen `JSP-OS-Handy-…`, alte `LIFESPAN-Handy-…` werden
  weiter gelesen.

## Version 1.303.1 (13.12.2026): Strichcodes aus Herstellerpaketen, Herkunft Open Food Facts (wie PC 1.0.364)

- Herstellerpakete dürfen je Lebensmittel `barcodes` (EAN/GTIN) mitbringen. `vendor.planInstall` übernimmt gültige
  Codes, die noch keinem Lebensmittel gehören (PC-Katalog und Handy, `ctx.barcodes`), `applyInstall` legt sie in
  `local.barcodes` ab (`sent: true`, `pkg`): Scanner und Suche finden das Paketprodukt am Strichcode; der PC merkt
  sich die Codes beim Installieren des Pakets selbst.
- Ergänzen einer neuen Paketversion hängt „Ergänzt aus Open Food Facts (Code …: …).“ an die Notiz an, wenn er fehlt.
- Hintergrund: Doppelte Produkte aus Open Food Facts wurden mit den Paketen zusammengeführt (fehlende Nährwerte im
  Paket ergänzt, Pakete 2026.12.13.1) und stehen nicht mehr in der Open-Food-Facts-Liste (Skript 56, Ausnahmeliste).
- Tests: `vendor.test.mjs` (Strichcodes und Herkunftssatz).

## Version 1.303.2 (13.12.2026): Gesamtpakete „Eat and Drink Expansion Pack“ und „Supplement Expansion Pack“, Overview merkt sich offene Karten

- Import/Export → Pakete zeigt nur noch zwei Gesamtpakete: alle Lebensmittel (9.572 aus 31 Herstellerpaketen) und
  alle Supplements (5.763 aus 18) – erzeugt von `scripts/tools/hersteller-pakete/gesamtpakete-erzeugen.py`
  (läuft am Ende von `off-ergaenzen.py`). IDs, Notizen und Strichcodes bleiben wie in den Einzelpaketen; wer
  Einzelpakete installiert hat, bekommt nichts doppelt. Einzelpakete gehen weiter über „Paketdatei wählen“.
- Höchstzahl der Einträge je Paket 20.000 statt 5.000 (`vendor.MAX_ITEMS`, wie PC 1.0.364); die Liste zeigt die
  Dateigröße.
- Tests: `vendor.test.mjs` (Gesamtpakete mit mehr als 5.000 Einträgen).
- Overview „Reduziert“: Auf- und zugeklappte Karten bleiben so, wie man sie zuletzt gelassen hat (bisher waren dort
  nach jedem Neuzeichnen alle wieder zu). Gespeichert je Handy unter `lifespan.overview.reducedOpen` (geöffnete
  Karten); die normale Overview merkt sich wie bisher die zugeklappten (`lifespan.overview.collapsed`).

## Version 1.303.3 (13.12.2026): Gedanke des Tages in den Checklisten (wie PC 1.0.364)

- Checklisten: Über „Heute“ steht der Gedanke des Tages (`bodyparity.dailyThoughtHtml`, nur für den heutigen Tag).
  Die Flamme legt – wie unter Body & Longevity → Lebensstil – nur die Notiz unter „Gewohnheiten & Lebensstil“ an.

## Version 1.336.0 (16.12.2026): Videoauswertung nach der Aufnahme (wie PC 1.0.398, Entwurf A)

- Nach dem Beenden einer Videoaufnahme erkennt die App die Körperpunkte im Video (MediaPipe Pose, Ordner `pose/`, Apache 2.0, ~12 MB; erst bei der ersten Auswertung geladen, eigener Speicher `lifespan-pose-…` im Service Worker, beim Versionswechsel behalten) und rechnet für 15 Grundübungen Wiederholungen, Tempo und Bewegungsumfang aus (`videoanalysis.js`, Regeln `pcdomain.js` → `videoAnalysis`).
- Karte in der Übung: Fortschritt, Kennzahlen, Balken je Wiederholung; „In Satz übernehmen“ setzt Wdh. und Tempo-Notiz im nächsten offenen Satz.

## Version 1.335.0 (16.12.2026): Videoaufnahme im Training (wie PC 1.0.397)

- Ist für eine Übung die Kamera an (Reiter „Sensorik“), steht in der Übung „● Video“ (`videorec.js`). Während der Aufnahme kleines Vorschaubild unten rechts: Kachel, Kreis oder Punkt (Settings → Sensorik, `sensorik.defaults.preview`). MediaRecorder (MP4 bevorzugt, sonst WebM), Bildschirm bleibt an.
- Nach dem Beenden: „Sichern“ (Teilen-Menü, z. B. „Video sichern“ in Fotos; sonst Herunterladen) oder „Verwerfen“. Übung aus dem Training entfernt oder Training beendet → Aufnahme endet.

## Version 1.334.0 (16.12.2026): Sensorik (wie PC 1.0.396, Entwurf A)

- Reiter „Sensorik“ in der Übung (Symbol nach Vorlage des Nutzers, `sensorik.js`): oben der Bewegungssensor (Messort, Schieberegler Empfindlichkeit Grob–Fein in 5 Stufen, Live-Test, unilateral erste Seite), Trennstrich, darunter die Kamera (an/aus, Hochkant oder Querformat, Live-Vorschau). Werte je Übung in `S.prefs.sensorik`, sonst die Vorgaben.
- Settings → App → Sensorik: Bewegungssensor an/aus, Vorgabe Empfindlichkeit mit Live-Test, Kamera vorschlagen, Format mit Live-Vorschau.
- Der Zähler (`repSensor`) bekommt die Empfindlichkeit der Übung; Ändern startet eine laufende Messung neu.

## Version 1.333.0 (16.12.2026): Weight Stack empfindlicher (wie PC 1.0.395)

- Bewegungssensor am Weight Stack: die Zählung über die Drehung des Handys spricht schon auf wenig Kippen an (`repSensor` STACK_ROT: ab 2 °/s, Bewegung ab 1,2°; vorher 6 °/s und 4° wie Loading Pin). Loading Pin und Body unverändert.

## Version 1.332.0 (16.12.2026): Auswertung Wasserhaushalt (wie PC 1.0.394)

- Nutrition → Auswerten → „Wasserhaushalt“ (neues Modul `waterreview.js`, Regeln aus `pcdomain.js` → `hydration`): Kennzahlen, Tagesmengen (Wasser, Getränke, Lebensmittel) mit Ziel, Trinkrhythmus ab dem Tagesbeginn mit dem Fenster vor dem Schlafen, Körperwasser (ICW, ECW, ECW/TBW), Natrium mit Folgetag, Kalium : Natrium, Koffein & Alkohol, Training, Schlaf, Monatskalender.
- Fenster vor dem Schlafen: 1, 2 oder 3 Stunden (gemerkt in den Einstellungen des Handys, Vorgabe 2). Schlafenszeit: echte Zubettgehzeit der Nacht, sonst Mittel der letzten 14 Nächte, sonst Tagesbeginn minus Schlafziel.

## Version 1.331.0 (16.12.2026): Mobility-Tests und -Programme (wie PC 1.0.393)

- Body & Longevity → Überblick: neue Karte „Mobility-Check“ mit vier Tests (Knie zur Wand links/rechts, Hocke halten, Arme an der Wand, Hängen) gegen ein festes Ziel; die fünf Messgrößen sind mitgeliefert (PC Schema 118, `bodydata.js` ergänzt sie in älteren Daten).
- Training → Pläne: „Mobility-Programme“ (neues Modul `mobprograms.js`) mit acht Vorlagen. „Übernehmen“ legt einen eigenen Plan „Mobility · …“ an, „Starten“ beginnt eine Einheit, „Fortschritt“ zeigt Wochenbalken und Vorher-nachher der Tests.
- Im Training: bei Mobilisationen „Nachtest“ besser / gleich / schlechter (Zeile in der Notiz der Übung).
- Training → Auswertung: Karte „Was wirkt bei dir“ aus den Nachtests (`pcoverview.setLog` liefert dafür `exerciseNotes`).

## Version 1.330.0 (16.12.2026): Getränke unter Nutrition zählen zum Wasserhaushalt (wie PC 1.0.392)

- Milch, Haferdrink, Mandeldrink, Saft … zählen mit ihrem Wasser zum Trinkziel. Ohne Wasserangabe schätzt die App das Wasser aus den Nährwerten.
- Beim Lebensmittel: „Zählt als Getränk“ (Automatisch / Ja / Nein). Ein Kaffee-Getränk, das schon über Koffein zum Wasser zählt, zählt nicht doppelt.
- Wasser-Karte zeigt „Aus Nutrition: …“, der Tagesverlauf zeigt die Getränke in der Wasser-Spalte.
- Health → Mikrobiom steht auch unter Erfassen: Verdauungstagebuch, „Neu ausprobieren“ und die Zusammensetzung des Scores.
- Erfassen | Auswerten oben auf den Seiten gibt es am Handy schon; am PC kommt der Knopf „Zur Auswertung“ / „Zum Erfassen“ dazu.
- Menü: „Erfassen“ hat ein eigenes Symbol (Notizbuch mit Stift), Nutrition steht dort zuerst.

## Version 1.329.0 (16.12.2026): Sechs Mobility-Magazine (wie PC 1.0.391)

- iCoach.me → Magazin, Kategorie Training: „Gelenke verschrauben“ (`gelenke-verschrauben`, 11 Seiten), „Die Bewegungs-Hierarchie“ (`bewegungshierarchie`, 10), „Die tiefe Hocke“ (`tiefe-hocke`, 11), „Überkopf frei“ (`ueberkopf-frei`, 11), „Sitzen ohne Schaden“ (`sitzen-ohne-schaden`, 10), „Der Werkzeugkasten“ (`werkzeugkasten`, 12). Titelbilder unter `icoach/magazin/<id>.jpg`, PDFs auf der Website unter `media/icoach/magazin/<id>.pdf`.

## Version 1.328.0 (16.12.2026): Mobilisations-Bibliothek, Technik der Grundübungen, Magazin „Die Midline“ (wie PC 1.0.390)

- Neues Modul `mobguide.js` (Daten und Regeln aus `pcdomain.js` → `mobilityGuide`): 65 Mobilisationen in 13 Zonen und die Technik von 23 Grundübungen (Kategorie 1–3, Aufbau, Fehlerbilder mit Korrektur und Zonen).
- Training → Datenbank → Übungsdatenbank: aufklappbar „Anleitung“ (Mobilisation) bzw. „Technik und Fehlerbilder“ an jeder passenden Übung; Bereich „Mobility“ mit Filtern Zone, Methode, Hilfsmittel (`S.trainExZone`, `trainExMethod`, `trainExTool`) und den Grundregeln. Zonen in den Fehlerbildern sind Knöpfe (`mob-zone`) und zeigen die Mobilisationen dieser Zone.
- Laufendes Training: dieselbe Anleitung eingeklappt unter dem Kopf der Übung. Übung hinzufügen: Kästchen „Nur Mobility“ (`S.prefs.pickMobility`) listet alle Mobilisationen nach Zonen.
- Startpaket (Konto ohne PC): Bibliotheksstand 3 mit den 65 Mobilisationen (Typ Mobilität, Bereich Mobility).
- Magazin „Die Midline – Wirbelsäule verankern“ (Training, 13 Seiten): Titelbild `icoach/magazin/midline.jpg`, PDF auf der Website unter `media/icoach/magazin/midline.pdf`.

## Version 1.327.0 (16.12.2026): Sensor zählt an Weight Stack und Body auch über die Drehung (wie PC 1.0.388/1.0.389)

- Weight Stack und Body zählten am iPhone kaum Wiederholungen: Bei ruhigem Tempo ist die Beschleunigung kaum messbar. Jetzt zählen beide zusätzlich über die Drehung des Handys (wie Loading Pin), es gilt das stärkere Ergebnis.

## Version 1.326.0 (16.12.2026): Schritte der Uhr nur nach Bestätigung (wie PC 1.0.388)

- Meldet Polar (über den PC) für einen Tag andere Schritte als deine Eingabe, fragt die App unter Overview und Training → Cardio & NEAT: „Übernehmen“ oder „Meine behalten“. Behältst du deine, bleiben sie stehen; erst ein neuer Wert der Uhr fragt wieder.

## Version 1.325.0 (15.12.2026): Once in a Lifetime nach Ausfüllstand (wie PC 1.0.387)

- Health → Once in a Lifetime: Unter „Erfassen“ stehen nur noch die offenen Bereiche. Jeder ausgefüllte Bereich wandert unter „Auswerten“ (dort weiter bearbeitbar). Ist nichts mehr offen, verschwindet der Reiter aus „Erfassen“.
- Mikrobiom steht unter „Auswerten“, die Checkliste von Superhuman unter „Erfassen“.
- Bewegungssensor: Beim Start der Messung verlässt die App das aktive Eingabefeld. Sonst fragte das iPhone beim Stoßen am Weight Stack „Eingeben widerrufen“ und das Fenster hielt die Zählung auf.

## Version 1.324.0 (15.12.2026): Unilaterale Sätze mit dem Sensor (wie PC 1.0.386)

- Unilaterale Sätze: „× 10“ heißt 10 Wiederholungen je Seite. Nach „Seite 1 fertig“ läuft der Seitenwechsel (Zeit aus dem Timing der Übung: Seitenwechsel + Unilateral-Pause). Danach misst der Sensor am Weight Stack Seite 2 weiter; an Loading Pin und Body fragt die App kurz „Seite 2 gleich?“ – mit − / +, „Seite 2 messen“ oder übernehmen. Erst dann ist der Satz abgehakt und die Pause beginnt.
- Wiederholungen je Seite werden getrennt gespeichert (R/L am Satz, auch von Hand). Welche Seite zuerst kommt, stellst du je Übung im Reiter „≋ Bewegungssensor“ ein (Standard rechts).
- Nach der Pause misst der Sensor immer den nächsten offenen Satz – auch wenn du Sätze gelöscht oder hinzugefügt hast. Ist die Übung fertig, startest du ihn an der nächsten Übung mit „≋ Sensor“, sobald das Handy am Messort ist.

## Version 1.323.0 (15.12.2026): Erfassen und Auswertung getrennt (wie PC 1.0.385, Entwurf C)

- Oben auf Training, Nutrition, Sleep, Recovery, Body & Longevity, Health und Superhuman: Schalter „Erfassen | Auswerten“. Erfassen zeigt die Eingaben und den heutigen Stand, Auswerten die Verläufe und Diagramme.
- Body & Longevity öffnet mit „Erfassen“. Superhuman: unter Erfassen HRT, Protokoll und Substanzen, der Rest unter Auswerten. Im Menü steht Superhuman jetzt bei den Bereichen zum Erfassen.
- Recovery: Anwendungen (Sauna, Kälte …) stehen im selben Raster wie die übrigen Karten und lassen sich überallhin verschieben.
- „Einnahme erfassen“ aufgebaut wie die Hormongabe: Substanz · Einnahme · Anwendung, mit „Angaben der letzten Einnahme übernehmen“.

## Version 1.322.0 (15.12.2026): Messort des Sensors je Übung (wie PC 1.0.384)

- Training: fünfter Reiter „≋ Bewegungssensor“ in der Übung (nur mit eingeschaltetem Sensor). Dort wählst du, wo das Handy misst: Weight Stack, Loading Pin oder Body. Die App merkt sich die Wahl je Übung und übernimmt sie beim nächsten Mal; ohne Wahl schlägt sie den Messort nach dem Gerät vor.
- Weight Stack: hoch ist konzentrisch, die Drehung zählt nicht. Loading Pin: gemessen wird die Drehung des Hebels. Body: konzentrische Richtung aus der Übung (z. B. Latzug: runter).
- „≋ Sensor“ steht ganz links am Satz. Tempo als exzentrisch · halten · konzentrisch.

## Version 1.321.0 (15.12.2026): Tempo im Nachhinein ausgewertet (wie PC 1.0.383)

- Training: Live zeigt der Sensor nur noch die Wiederholungen und „Bewegung“ oder „Ruhe“. Ab, halten und hoch rechnet die App nach jeder Wiederholung aus den Beschleunigungsstößen (Halten = Zeit zwischen zwei Bewegungen).
- Ohne Erlaubnis erklärt die App jetzt richtig: App ganz schließen, wieder öffnen, „≋ Sensor“ tippen, „Erlauben“.

## Version 1.320.0 (15.12.2026): Sensor einmal je Übung, Haltezeit genauer (wie PC 1.0.382)

- Training: Schalter „≋ Bewegungssensor“ oben; „≋ Sensor“ einmal je Übung tippen – nach Abhaken oder „Fertig“ läuft die Pause, danach zählt der Sensor den nächsten Satz von selbst. „Sensor aus“ beendet ihn.
- Haltezeit: Ruhe wird über die Drehrate erkannt; Halten wird nicht mehr als Bewegung gewertet.

## Version 1.319.0 (15.12.2026): Bewegungssensor am Satz (wie PC 1.0.381)

- Training: Chip „≋ Sensor“ am offenen Satz zählt Wiederholungen und misst das Tempo (ab, halten, hoch) über den Bewegungssensor (`repsensor.js`, Rechnung `pcdomain.repSensor`). „Fertig · eintragen“ setzt die Wiederholungen, schreibt Tempo und Zeit unter Spannung in die Satz-Notiz und hakt ab. Das iPhone fragt beim ersten Mal nach „Bewegung und Ausrichtung“.

## Version 1.318.0 (15.12.2026): abgehakte Sätze eingeklappt (wie PC 1.0.380)

- Training: Abgehakte Sätze stehen als eine Zeile („66,25 kg × 10 · RPE 9“); Tippen klappt sie auf, „Zuklappen“ wieder zu.

## Version 1.317.0 (15.12.2026): Menü ohne Gruppen-Überschriften (wie PC 1.0.379)

- Menü: Überschriften Heute, Erfassen, Auswerten und Wissen entfernt; Reihenfolge nach Gruppen bleibt.

## Version 1.316.0 (15.12.2026): Koffein-Wasser im Tagesverlauf, Glas 0,25 l (wie PC 1.0.378)

- Tagesverlauf: Wasser aus Koffein-Getränken steht in der Wasser-Spalte neben dem Kaffee (gestrichelt, mit Menge); Wasser-Symbole zeigen die Menge.
- Neue Glasgröße 0,25 l.

## Version 1.315.0 (15.12.2026): Feinschliff Navigation (wie PC 1.0.377)

- Menü: Bereiche in der Reihenfolge der Gruppe (Insights vor Superhuman). „Heute in 3 Sätzen“ nennt gleiche offene Punkte nur einmal.

## Version 1.314.0 (15.12.2026): Menü in vier Gruppen (wie PC 1.0.376)

- Menü: Bereiche unter den Überschriften Heute, Erfassen, Auswerten und Wissen; Settings am Ende.

## Version 1.313.0 (15.12.2026): restliche Prüfpunkte (wie PC 1.0.375)

- Verläufe (Gewicht, Körperwerte, Vitalwerte, Herz): zweite Zyklushälfte als Band (`cyclebands.js`, `trendSvg` `bands`).
- Einflussmatrix: Zeile „Hoher Stress“. Mahlzeit: Hinweis „Allergie: …“ aus den Allergietests (`allergydata.js`).
- Body → Dashboard: „Was sagt deine Waage?“ (`bodydash.scaleStoryHtml`).

## Version 1.312.0 (15.12.2026): Prüfbericht Teil 3 (wie PC 1.0.374)

- Insights → Einflussmatrix: Zeile „Zweite Zyklushälfte“ (nur mit sichtbarem Zyklus-Reiter).
- Health → Mikrobiom: Karte „Mögliche Auslöser“ (Beschwerden gegen das Essen des Vortags).
- Training → Fortschritt: Vorauswahl der Leitübung (meistgenutzte Grundübung), bei Isolationsübungen Hinweis statt
  1RM; 1RM-Zielvorschlag aus der Leitübung. Wochenberichte vom PC zeigen den neuen Abschnitt „Genuss, Darm, Zyklus
  und Anwendungen“.

## Version 1.311.0 (15.12.2026): Prüfbericht Teil 2 (wie PC 1.0.373)

- Overview (volle Ansicht): „Heute in 3 Sätzen“ über den Karten; Arbeitssätze je Muskelgruppe nach den Gruppen der
  App. Insights: „Handlungsbedarf“ oben und Bereichsauswahl (Alle, Woche & Berichte, Training, Ernährung & Körper,
  Schlaf & Erholung; gemerkt für die Sitzung).
- Arztbericht mit Supplementen, Verdauung, Zyklus und einmaligen Befunden (`pcoverview.doctorReportData` liefert die
  Supplement-Tage). Einschlafdauer aus der Uhr für Nächte ohne eigene Angabe. Gewichtstrend aus einer Quelle.

## Version 1.310.0 (15.12.2026): Verbesserungen aus dem Prüfbericht (wie PC 1.0.372)

- Overview: leere Karten zusammengefasst unter „N Karten noch ohne Daten“; eingeklappte Titel brechen um statt
  abgeschnitten zu werden; bei einem Konto am Handy kein Hinweis „Stand der Daten vom PC“.
- Quick Fill: Startwerte fragen einen nie erfassten Wert nicht nach (neues Konto: keine „20 Werte fehlen“).
- Health: „Arztbericht“ als eigener Reiter. Recovery: Anwendungen (Sauna, Kälte …) unter dem Status.
- Insights → Ziele: Hinweis, wenn der Startwert über dem aktuellen Stand liegt; 1RM-Vorschlag aus dem Median der
  letzten 3 Einheiten. Gewichtstrend mit Ziellinie, Pausen-Diagramm mit Dauer je Balken, Mahlzeiten-Tagesverlauf
  mit Hinweisen nur zum nächsten Training, Korrelation in Worten, Koffein unter 1 mg als „< 1“.

## Version 1.309.0 (14.12.2026): Magazin „Alles an einem Ort“ (wie PC 1.0.371)

- iCoach.Me → Magazine: neues Heft „Alles an einem Ort – Jumyō Stark Prinzip“ (Titelbild
  `icoach/magazin/alles-an-einem-ort.jpg`, PDF auf der Website; Daten aus `pcdomain.js`, `magazines.MAGAZINES`).

## Version 1.308.0 (14.12.2026): Quick Fill mit Regel je Wert (wie PC 1.0.370)

- Settings → Quick Fill: alle Rhythmen (täglich bis jährlich), Uhrzeit je Wert, Tageswerte (Erholung, Tagesstatus,
  Schritte, Darm, Zyklus, Check-in-Fotos) und Ruhezeit – gleiche Einstellung wie am PC (`ui.quick_fill`).
- „Werte nachtragen“: Tageswerte mit „Eintragen“ (springt zur Stelle) und „überspringen“, „Später erinnern (1 Std.)“.
- Erinnerungen gebündelt je Uhrzeit als Hinweis bzw. Benachrichtigung (`devsettings.fillRemindersDue`, Regeln aus
  `pcdomain.js` → `quickFillDay`), nicht in der Ruhezeit.

## Version 1.307.0 (14.12.2026): Magazin und Protokoll „Wasserfasten“ (wie PC 1.0.369)

- iCoach.Me → Magazine: neues Heft „Wasserfasten – 14 Tage nur Wasser“ (Titelbild `icoach/magazin/wasserfasten.jpg`,
  PDF auf der Website). Body & Longevity → Protocols: neues Protokoll „Wasserfasten“ mit Plan zum Abhaken
  (Daten aus `pcdomain.js`, `protocols.PROTOCOLS`).

## Version 1.306.0 (14.12.2026): geteiltes Rezept als Freitext eintragen (wie PC 1.0.368)

- Freitext im Mahlzeit-Erfassen erkennt einen geteilten Rezepttext („Teilen → Text kopieren“ bzw. WhatsApp/E-Mail) Zutat
  für Zutat (genau über Name und Marke), Menge für eine Portion; Supplemente des Rezepts als Hinweiszeile. Regeln aus
  `pcdomain.js` (`mealQuick.parseSharedRecipeText`).

## Version 1.305.0 (14.12.2026): Teilen per WhatsApp/E-Mail, Mahlzeit mit Uhrzeit, Salz und Supplemente im Rezept (wie PC 1.0.367)

- Vorlagen & Rezepte → „Teilen“ öffnet eine Auswahl: WhatsApp, E-Mail, „Weitere Apps …“ (Teilen-Menü), Text kopieren,
  Datei für JSP OS (`recipeshare.js` `shareText`, `whatsappUrl`, `mailtoUrl` + Test).
- „Eintragen …“ eines Gerichts: Mahlzeiten mit belegt/frei und Uhrzeit für den gewählten Tag (`food.js` `mealOptionsFor`).
- Rezept-Editor: Zutatensuche zeigt auch Supplemente und BLS 4.0; „Salz“ findet Speisesalz zuerst (`bls.js` `exactWords`,
  `blsui.js` `blsUseTargets`).
- Magazine und Ultima-Bände mit neuem Logo und Namen; neues Kreatin-Heft.

## Version 1.304.0 (14.12.2026): bessere Suche (wie PC 1.0.366)

- Lebensmittel, Supplements, Gerichte, BLS und Open Food Facts: Bindestrich, Punkt, Klammern … zählen wie ein Leerzeichen
  („vital universal“ findet „Vital-Universal“), ohne Leerzeichen geht auch („erdnussbutter“), „ß“ = „ss“ (auch in der
  Lebensmittelsuche, dort fehlte es) und „ae/oe/ue“ = „ä/ö/ü“ („kaese“ findet „Käse“). Neues Modul `textsearch.js`
  (+ Test), gleiche Regeln wie `src/domain/search.ts` und `off.rs`.
- Außerdem (Wünsche 14.12.2026, Rechnung aus pcdomain.js `D.foodSearch`, Wortliste `src/domain/foodSearchWords.json`):
  Tippfehler nur ohne andere Treffer („hafeflocken“), gleichbedeutende Wörter (Topfen = Quark, Paradeiser = Tomate,
  Whey = Molkenprotein, Chicken = Hähnchen …), Einzahl/Mehrzahl, Merkmale wie „vegan“/„bio“ auch in den Notizen,
  Nährwert-Filter („protein>30“, „kcal<100“), Zahlen tolerant („500g“ = „500 g“), Reihenfolge genau → Anfang →
  verwendet → eigene, gefundene Stelle fett (Tracker, Datenbank, BLS, Open Food Facts). Kurze Suchwörter (1–2 Zeichen)
  nur am Wortanfang („ei“ findet nicht mehr „Reis“).

## Version 1.303.5 (14.12.2026): Datenprüfung im Weekly Report fragt bei Schmerzen nach (wie PC 1.0.365)

- Weekly Report → Datenprüfung: Sinkt das höchste Arbeitsgewicht einer Übung um mehr als 20 % und war in den 14 Tagen
  davor ein Schmerz an einer beteiligten Stelle notiert (z. B. Rücken bei Legcurl, Unterarm bei Pronation), steht der
  Punkt als „rückfrage“ mit „Wegen Schmerzen (…) bewusst reduziert?“ statt als „offen“ da und zählt nicht als Fehler
  (`pcdomain.js` neu erzeugt, `dataReview.ts`). Bewerten und kommentieren geht am PC unter Insights → Datenprüfung.
- Nährwert-Pakete 2026.12.14.1: Fettsäuren-Summe nie über dem Fett (Wiberg-Öle, dm, Sweets, Gesamtpakete).

## Version 1.303.4 (13.12.2026): neue Adresse im Text, Alkohol-Simulation immer unter Widgets (wie PC 1.0.364)

- Start → „Wo sind meine Daten?“: Die App wird von jsp-os.github.io geladen (bisher lifespan-os.github.io).
- iCoach.me → Widgets: Die Alkohol-Simulation steht jetzt immer da, auch mit „Ich lebe alkoholfrei“ (dann mit Hinweis);
  Overview, Tagebuch und Sleep bleiben in diesem Fall ohne Alkohol (`alcoholview.alcoholWidgetHtml`).

## Version 1.337.0 (16.12.2026): Front- oder Rückkamera (wie PC 1.0.399)

- Settings → Sensorik → Kamera: Vorgabe Rückkamera oder Frontkamera; im Reiter „Sensorik“ der Übung eigens wählbar (`snk-facing`, `snk-def-facing`).
- Live-Vorschau und Videoaufnahme nutzen `videoConstraints(format, facing)` aus `pcdomain.js`; eine laufende Vorschau wechselt sofort die Kamera. Die Frontkamera wird nur in der Vorschau gespiegelt.

## Version 1.338.0 (16.12.2026): Tageswerte unter Auswerten, Erklärungen, Magazin-Link (wie PC 1.0.400)

- Tagessumme, Ballaststoffe/Zucker/Salz und Mikronährstoffe stehen unter Auswerten → Nutrition (`food-totals`, `food-fiber`, `food-micros`, `diary.js` → `viewDiary(review)`); im Tagebuch führt „Σ Tageswerte“ dorthin.
- „i“ je Wert (`pcview.js` → `infoMark`): Darm-Score-Teilwerte, Ampel und Details der Ballaststoffe & Co., „Weitere Nährwerte“.
- Darm-Score: „Ballaststoffe“ springt zu Auswerten → Nutrition → Ballaststoffe; „Weiterlesen im Magazin „Darm & Mikrobiom““ (`icoach.js` → `magazineLinkHtml`).

## Version 1.339.0 (16.12.2026): Built to Move – Magazine, Band 8, Magazin-Links (wie PC 1.0.401)

- Fünf neue Magazine (Titelbilder in `icoach/magazin/`, PDFs über die Website), Band 8 in Ask iCoach.me (`icoach/icoachme-faq-ultima8.json`, ohne PDF – nicht unter Downloads).
- Magazine des Reiters unten (`app.js` → `magazineSpot`, `icoach.js` → `magazineLinksHtml`, Liste aus `pcdomain.js` → `magazineLinks`).

## Version 1.340.0 (16.12.2026): Built to Move – Übungen, Tests, Obst & Gemüse (wie PC 1.0.402)

- Startpaket: Bibliothek Stand 4 (24 neue Übungen), zehn neue Messgrößen (Schema 119); ältere Daten ergänzt `bodydata.js` (`BTM_TEST_METRIC_ROWS`).
- Body & Longevity → Auswerten: Karte „Built to Move“ (`btmTiles`, schlechtere Seite, teils „weniger ist besser“).
- Nutrition → Auswerten → Ballaststoffe: „Obst & Gemüse“ (`veg800CardHtml`, Ziel 800 g, Linie 400 g).

## Version 1.341.0 (16.12.2026): 21-Tage-Built-to-Move-Challenge (wie PC 1.0.403)

- Body & Longevity → Protocols: Karte „21-Tage-Built-to-Move-Challenge“ (`protocolsview.js` → `challengeHtml`, Entwurf A „Kalender-Raster“): starten (Startdatum wählbar), 21 Tageskacheln, Tagesansicht zum Abhaken, Mobilisationen öffnen die Übungsdatenbank, ab Tag 21 Vorher-nachher. Fortschritt im Feld `challenge` von `ui.protocols` (`pcdomain.js` → `btmChallenge`).
- To-dos: „Built to Move – Tag N“ unter „Automatisch aus der App“ (`todos.js` → `challengeTodoRows`), Antippen öffnet die Tageskachel.

## Version 1.342.0 (17.12.2026): eine Datei an den PC, Mikrobiom „So holst du mehr Punkte“ (wie PC 1.0.404)

- An den PC senden: nur noch „Alles senden“ – eine Datei „JSP OS Handy-Daten …“ mit Trainings, Ernährung, Körperwerten und allem Übrigen (`transferview.js` → `sendFile("all")`, `core.js` → `dedupeTables`: gleiche Einträge aus mehreren Teilen werden zusammengeführt). „Alles erneut senden“ statt drei Knöpfen. Der PC importiert die Datei wie bisher mit „Abgleichen“.
- Health → Mikrobiom: Karte „So holst du mehr Punkte“ in Erfassen und Auswerten (`microbiome.js` → `stepsCardHtml`, Logik `pcdomain.js` → `microbiomeSteps.gutNextSteps`).

## Version 1.343.0 (17.12.2026): Sensor-Diagnose, Frage beim Abschließen, Plan als PDF (wie PC 1.0.405)

- Settings → Sensorik → Diagnose: Schalter „Diagnosemodus“. Bei jedem gemessenen Satz speichert die App die echten Sensordaten (`repsensor.js` → `setDiagnosis`, `sensordiag.js`, Speicher-Schlüssel `sensorDiag`, höchstens 40 Sätze) mit Messort, Empfindlichkeit, gezählten und eingetragenen Wiederholungen; „Als Datei teilen“ erzeugt „JSP OS Sensor-Diagnose ….json“.
- Training beenden aus einem Plan: Frage „Wie sollen die Werte von heute gespeichert werden?“ (Entwurf A): nur diese Einheit, Werte in den Trainingstag oder alles (Übungen, Reihenfolge, Satzzahl, Einstellungen, Notizen) – `workoutview.js` → `adoptChoiceHtml`, `training.js` → `adoptWorkout(w, full)`. Andere Trainingstage bleiben unverändert.
- Training → Pläne: Knopf „Als PDF“ (Layout A, Tabelle zum Mitschreiben) mit Auswahl der Tage, Richtwerte, Einstellungen, Notizen, leere Spalten und Format (`planpdf.js`, Rechnung `pcdomain.js` → `planPdf`).
- Import/Export: Hinweis auf den einen Export am PC.

## Version 1.344.0 (17.12.2026): Challenge mit Erklärungen und Links, Plan-PDF neu, „+ Blähungen“ (wie PC 1.0.406)

- 21-Tage-Challenge: je Punkt „So geht’s“ und Link (`protocolsview.js` → `helpHtml`, `btm-link`); „Test eintragen“ öffnet „Werte erfassen“ mit dem Feld des Tests (`body.js` → `bodyOpenEntry(metricId)`); Mobilisationen klappen mit Anleitung auf (`btm-mob`, `mobguide.js` → `mobHtml`); „‹ Zurück zur 21-Tage-Challenge“ unter dem Kopf (`appbase.js`, `btm-back`). Protocols auch in Prime.
- Trainingsplan als PDF: Kompakt-Karten ohne leere Spalten, Protokoll quer mit Spalten; Bilder der Maschinen per Häkchen (`planpdf.js`, `gymsui.js` → `jpegPdfImage`).
- Mikrobiom: „Zur Karte →“ zu „Mögliche Auslöser“ (`gut-triggers`), „+ Blähungen“ im Verdauungstagebuch (Kurzform ohne Stuhlform).

## Version 1.345.0 (17.12.2026): Plan-Übernahme mit „übertragen“, Reihenfolge auf Import/Export (wie PC 1.0.407)

- Training beenden aus einem Plan: nur diese Einheit · alles in den Trainingstag · alles übernehmen und übertragen (`training.js` → `adoptWorkoutSpread`, `spreadValues`).
- Import/Export: „↕ Reihenfolge ändern“ öffnet die Anordnung der Zeilen (`transferview.js`, `layout-edit`).

## Version 1.346.0 (17.12.2026): Challenge hakt selbst ab, MET-Minuten, Quick Fill Stuhlgang und Blähungen (wie PC 1.0.408)

- 21-Tage-Challenge: Test, 30 Minuten Bodensitzen (NEAT) und Mobilisation werden selbst abgehakt (`protocolsview.js` → `autoChecked`); „Sitzzeit eintragen“ füllt die Tätigkeit „Bodensitzen, Positionen wechseln“ (MET 1,8) unter NEAT vor.
- Cardio-Block: Feld „MET-min“ (`cardiofields.js`, Spalte `device_met_min`); Kalorien daraus, wenn weder Leistung, Tempo noch Puls da sind (`pcdb.js` → `blockEnergy`); Cardio-Liste zeigt MET-min.
- Wochenziel „Ausdauer“ in MET-Minuten (600, Stufe 1200) mit Haken „Kraft an 2 Tagen“; Settings → Wochenziele: Minuten moderat × 4.
- Quick Fill: „Stuhlgang (Bristol-Typ)“ und „Blähungen“ direkt auswählen, gespeichert im Verdauungstagebuch (`extras.js`).

## Version 1.347.0 (17.12.2026): Neues Lebensmittel direkt aus der Suche (wie PC 1.0.409)

- „⊕“ vor dem Scanner in „Mahlzeit erfassen“ öffnet die Kurzmaske: Name aus der Suche, Marke, Werte je 100 g/ml inkl. Salz, Zutaten, Portion, EAN; „Speichern und auf den Teller“ (`mealplate.js`, `nutrition.js` → `quickFoodForm`).
- Ohne Werte gespeichert = unvollständig (Spalte `incomplete`): Hinweis „Produktdaten vervollständigen“ unter Nutrition und in der Overview, Knopf öffnet direkt die Bearbeitung (`food.js` → `incompleteFoodsHtml`).

## Version 1.348.0 (17.12.2026): Kalender – heute deutlicher, Vergangenes blasser (wie PC 1.0.410)

- Trainingskalender: heute mit dickerem orangem Rahmen, vergangene Tage blasser (`plancalendar.js` → `is-past`).

## Version 1.349.0 (17.12.2026): Health → Allergien (wie PC 1.0.411)

- Neuer Reiter „Allergien“ (`allergyview.js`): „Das meidet JSP OS für dich“, Einträge mit Sorte oder ganzer Gruppe (Nussregel), Kreuzallergien zum Nachfragen, Notfallkarte als PDF (Teilen), Pollenzeit gegen HRV/Schlaf, IgE-Wert aus dem Labor. Gespeichert in `ui.allergies` (geht mit den Einstellungen an den PC).
- Hinweise bei Lebensmitteln und Supplements (`allergydata.js`), Mikrobiom ohne Gemiedenes und mit Ersatz-Tipps, „vielleicht eintragen?“ unter „Mögliche Auslöser“, To-dos für Notfall-Pen und Hypo-Termin, Allergien im Arztbericht, Suche „Allergie“ öffnet einen neuen Eintrag.

## Version 1.350.0 (17.12.2026): 21-Tage-Challenge – mehr selbst abhaken, Einheit starten (wie PC 1.0.412)

- Selbst abgehakt werden jetzt auch Schritte-Zielband, 800 g Obst und Gemüse, Proteinziel, Schlafregeln und Arbeiten im Stehen (`protocolsview.js` → `habitsFor`).
- „▶ Als Einheit starten“ unter den Mobilisationen des Tages startet eine Einheit mit diesen Übungen (über `X.startWorkout`, kein zyklischer Import von `workoutview.js`).
- Vorher-nachher ab Tag 21 mit Schritten, Obst und Gemüse, Protein und Schlaf (Woche 1 gegen Woche 3); Quick Fill fragt während der Challenge abends die Sitzstunden ab.

## Version 1.351.0 (17.12.2026): 50 Tage Happy Life (wie PC 1.0.413)

- Neue Karte „50 Tage Happy Life“ unter Body & Longevity → Protocols (`protocolsview.js` → `happyHtml`, Logik `D.happyLife`): starten mit Datum, pausieren, beenden, Tageskarte mit Gedanke, Übung, Abendfrage, Stimmung, Lieblingsgedanke und WHO-5 an Tag 1/25/50, Kalender, Stimmungskurve, Rückblick an Tag 50.
- To-do „Happy Life – Tag N: Frage“ in den Checklisten (`todos.js`), Antippen öffnet den Tag.
- Fünf Mind-Hefte im Magazin; „Zum Heft“ und „Begleitheft“ öffnen das PDF auf der Website (`media/icoach/magazin/`).
- Happy Life: Kennzahlen heißen Etappe, Glücksgedanken, Leuchtspur und Stimmungsbarometer.
- `ui.protocols` wird je Teil zusammengeführt (Zeitstempel je Tag, `MERGE_KEYS` in `pcsettings.js`): Haken an PC und Handy am selben Tag bleiben beide.
- Wasser als Zutat: „Wasser“ (ab „was“) steht in der Lebensmittelsuche ganz oben und zählt zum Wasserhaushalt.
- Altes Angebot „Richtwerte übernehmen“ (`trainAdopt`) entfernt – wurde nicht mehr ausgelöst.

## Version 1.352.0 (17.12.2026): Die 10 Vitalparameter (wie PC 1.0.414)

- Body & Longevity → Überblick: neue Karte „Die 10 Vitalparameter“ als Zeilen mit Band (`longevityview.js` → `vitalsHtml`, Logik `D.vitalSigns`), „üben →“ klappt die Übung auf.
- Ganz unten: „Vitalparameter: Referenzwerte und Quellen“ mit Einteilung und Quellen.

## Version 1.353.0 (18.12.2026): Zurück an den letzten Ort (wie PC 1.0.415)

- Der Zurück-Knopf im Kopf führt an den zuletzt besuchten Ort samt Reiter und Karte (`navback.js`, letzte zwei Orte, Aktion `nav-back`); ohne gemerkten Ort wie bisher zur festen Seite.

## Version 1.354.0 (18.12.2026): Kacheln, Phasen-Auswahl, Mahlzeiten über Wasser (wie PC 1.0.416)

- 21 Tage Challenge und 50 Tage Happy Life als Kacheln in den Longevity-Protokollen, Inhalt erst nach Klick.
- Sleep → Auswerten → „Anteile der Phasen“: startet mit der letzten Nacht, Auswahl jeder Nacht oder Durchschnitt (`S.sleepPhase`).
- Tagebuch: Mahlzeiten direkt über dem Wasserhaushalt (`cardpair.js`).

## Version 1.355.0 (18.12.2026): Polar direkt abrufen (wie PC 1.0.417)

- Import/Export → Polar: Adresse des eigenen Polar-Vermittlers (Cloudflare Worker), „Mit Polar verbinden“ (Kopplung über `/pair`), „Abrufen“, „Trennen“ (`polarrelay.js`, `polarrelaycore.js`, Speicher „polarRelay“, geht nicht an den PC).
- „Abrufen“ auch unter Training → Einheiten; neue Trainings der Uhr werden wie beim Polar-Datenexport Einheiten.
- Hilfe: Abschnitt „Polar am Handy (optional)“. Anleitung `docs/POLAR-VERMITTLER.md`.

## Version 1.355.1 (18.12.2026): „Mit Polar verbinden“ öffnet das Fenster sicher

- Das Polar-Fenster öffnet jetzt direkt im Tippen (vorher blockierte Safari es nach einem Speichervorgang ohne Meldung); ist das Fenster gesperrt, öffnet die App die Polar-Seite selbst.

## Version 1.356.0 (18.12.2026): Sitzstunden unter Alltagsbewegung (wie PC 1.0.418)

- Training → Alltagsbewegung: Feld „Sitzstunden“ bei „Weitere Alltagsbewegung“; derselbe Körperwert wie unter Body & Longevity (`sittingOf`, `saveSitting`, Logik `sittingField` aus pcdomain). Nur Sitzstunden an einem Tag: nur der Körperwert wird gespeichert.

## Version 1.357.0 (18.12.2026): VO2max-Schätzung aus der Brustgurt-Messung (wie PC 1.0.419)

- Brustgurt-Baustein: VO2max nach Uth (15,3 × HFmax ÷ Ruhepuls) mit Rechenweg; „Werte übernehmen“ speichert sie mit der Methode „Schätzung Brustgurt (Uth)“, ohne einen gemessenen Wert des Tages zu überschreiben (`strapVo2`, `strapVo2Info`, Logik `vo2Estimate` aus pcdomain).

## Version 1.357.1 (18.12.2026): Waagen-Karte umbenannt (wie PC 1.0.420)

- Body → Werte erfassen: Karte „Aus Waagen-App übernehmen“, Knopf „Bild oder PDF wählen“ (vorher „Aus Bild übernehmen“ / „PDF einfügen“).

## Version 1.358.0 (18.12.2026): Training verschieben, Meal teilen, Polar-Normalbereich (wie PC 1.0.421)

- Training → Einheiten:
  - „Verschieben · Restday · Krankheit“ über den Einheiten des Tages, alle geplanten Einheiten von heute.
  - Liste der letzten zwei Tage, ältere beim Weiterscrollen; „Diese Woche“ darunter.
  - Dialog „Einheiten verschieben“ (Einheiten wählen, Zieltag, „Folgende Einheiten rücken mit“).
  - Restday und Krankheit verschieben sofort mit „Rückgängig“.
  - Code: `openMove`, `applyMove`, `offShift`, `moveDialogHtml`, `moveChange` in `plancalendar.js`.
- Pläne → Kalender: Kacheln „Verschieben“ und „Krankheit“ neben „Restday“.
- Nutrition: „Meal teilen“ neben „Split Meal“ (Datei über das Teilen-Menü oder Text) und „Geteilte Mahlzeit öffnen“ beim Freitext (in die Mahlzeit übernehmen oder als Gericht speichern). Code: `mealplate.js` und `recipeshare.js` (`buildMealShare`, `ensureFoods`).
- Alltagsbewegung: Hinweis, wenn die Sitzstunden mit Bewegung länger sind als die wache Zeit.
- Gemessene Erholung zeigt den Polar-Normalbereich und pNN50. Der Brustgurt zeigt pNN50. `wearabledata.js` wurde neu gebündelt.

## Version 1.358.1 (18.12.2026): „Meal teilen“ linksbündig (wie PC 1.0.422)

- Die Knöpfe im Fenster „Meal teilen“ sind jetzt linksbündig und gleich breit.

## Version 1.359.0 (18.12.2026): Powernap (wie PC 1.0.424)

- Recovery → Erfassen: Kachel „Powernap“ (`naptile.js`) mit Empfehlung, Nap-Fenster auf der Tagesachse, Dauer 20/30/45/90, Brustgurt vorher und nachher (`strapFor` in `cheststrap.js`, ohne VO2max), Wecker-Leiste `#napbar` und Gefühl 1–5. Der Wecker klingelt nur, solange die App offen ist.
- Nickerchen speichern die Powernap-Werte (`NAP_EXTRA` in `logsdata.js`; nur gesetzte Felder gehen an den PC). Startpaket auf Schema 122.
- Tagesaussage mit Powernap-Zeile, Startkarte unter Training mit Hinweis auf Schlafträgheit, Sleep → Auswerten „Nickerchen und die nächste Nacht“.
- Magazin „Powernap und Recovery“ (Titelbild `icoach/magazin/powernap.jpg`).

## Version 1.359.1 (18.12.2026): „Powernap starten“ unter Sleep (wie PC 1.0.425)

- Sleep → Erfassen: Knopf „Powernap starten“ neben „Nap erfassen“, springt zur Powernap-Kachel unter Recovery (`nap-goto` in `naptile.js`).

## Version 1.359.2 (18.12.2026): Bedienung vereinheitlicht (wie PC 1.0.426)

- Training: Tagesknöpfe mit Symbol über dem Text (`.day-actions__ic`), nichts wird abgeschnitten.
- Health → Blutabnahmen: „+ Neue Blutabnahme“ als eigener Knopf unter der Überschrift (`.lab-new`).
- Sleep/Recovery: Hinweis ohne Einträge steht unter den Kacheln.
- Reihenfolge der Knöpfe wie am PC (Hauptknopf zuerst).

## Version 1.359.3 (18.12.2026): Sofort speichern, Teil 1 (wie PC 1.0.427)

- Ohne Speichern-Knopf (`autosave.js`): Allergien, Zyklus-Tag und -Profil, Mikrobiom, Supplement-Datenbank, Stacks, Prime-Kacheln Gewicht/Blutdruck, Recovery-Sessions.
- Powernap-Kachel: speichert gleich nach dem Aufwachen; Gefühl und Nachher-Messung ändern den Nap, „Fertig“ schließt, „Verwerfen“ entfernt ihn wieder.

## Version 1.359.4 (19.12.2026): Übertragung mit To-do-Listen

- Fehler behoben: Enthielt „An den PC senden“ To-dos einer eigenen Liste (z. B. Einkaufsliste), fehlte die Liste in der Datei und der PC lehnte die ganze Datei ab („To-dos, Eintrag …: verweist auf einen Eintrag, der in der Datei fehlt“). Die Liste wird jetzt mitgeschickt (`TRAIN_REFERENCES` todo → todo_list, `referencedRow`).

## Version 1.359.5 (19.12.2026): Sofort speichern, Teil 2 (wie PC 1.0.428)

- Einheit bearbeiten oder nachtragen: jede gültige Änderung geht gleich in die Trainingsliste; „Fertig“ schließt ab, beim laufenden Training „Training beenden“.
- Ohne Speichern-Knopf: Alkohol, Rezepte, Konto umbenennen, Bild-Schlüssel.
- Teller: „Mahlzeit eintragen“, Kurzmaske „Auf den Teller“.
- Übertragung: Das Handy behält die To-do-Listen vom PC (`todo_list` in `KEEP_TABLES`); der PC ergänzt beim Abgleich fehlende Listen selbst (PC 1.0.428).

## 1.359.6 (19.12.2026, PC 1.0.430): Sitzen ohne Arbeit

Training → NEAT: Feld „Sitzstunden (ohne Arbeit)“ = gespeicherte Sitzstunden gesamt − Arbeit (Büro); Speichern schreibt die Summe (`privateSittingText`, `D.sittingField.totalSittingHours`). Zählt in „Zusammen“ und im Zeitbalken als eigener Abschnitt mit Legende.

## 1.360.0 (19.12.2026, PC 1.0.431): Zusatz zum Wasser

Tagesverlauf → 💧: „Zusatz“ mit „ohne“ (vorausgewählt), den zuletzt benutzten Zusätzen und einer Suche nur nach Lebensmitteln, die zum Wasser passen (`D.waterAddon`). Der Zusatz kommt als Eintrag in die gewählte Mahlzeit, das Glas verweist darauf (`water_intake.addon_item_id`, Schema 123); sein Wasser zählt nicht doppelt. Lebensmittel-Formular: Schalter „Passt zum Wasser“ (`water_addon`).

## 1.360.1 (19.12.2026, PC 1.0.432)

Zusatz zum Wasser: „Blaubeere Kokos“ und andere Sirupe mit Kokos im Namen erscheinen wieder; Konzentrate (Vital Zero Drink Eistee) bekommen eine eigene Menge statt der Menge des Glases. Neue Herstellerpakete fyl und BODYLAB Zero im Eat and Drink Expansion Pack.

## 1.378.7 (24.12.2026, PC 1.0.472): Magazin „Muskelproteinsynthese im Schlaf“

- iCoach.me → Magazin: neues Heft oben (6 Seiten, Ernährung). Titelbild `icoach/magazin/muskelproteinsynthese-im-schlaf.jpg`, PDF unter `media/icoach/magazin/`.
- Titel der Hefte trennen an Wortfugen (`D.softHyphenate`), damit lange Wörter auf schmalen Handys neben dem Titelbild Platz haben.
- Overview → Erinnerungen: Auf schmalen Handys (320 px) rutscht der Knopf unter den Text; „Morgen ist Feiertag“ wurde gequetscht.

## 1.378.6 (23.12.2026, PC 1.0.471): Superhuman – Einnahme erfassen wie die HRT-Gabe

- „Einnahme erfassen“ in drei Karten wie „Hormongabe erfassen“: Substanz und Nachweis (Angaben der Substanz zum Lesen, Verfallshinweis, letzte Einnahme übernehmen, „Substanz bearbeiten“), Einnahme (Datum, Uhrzeit, Status, Injektionsvolumen, Menge), Anwendung (Ort mit Auswahl, Kanüle mit Übersicht, Beobachtungen, Notiz). Injektionsvolumen und Kanüle nur bei s.c./i.m./i.v.; bei Einheit mg und Konzentration wird die Menge berechnet (`D.protocol.entryComputedAmount`).
- Substanz bearbeiten: Gruppe „Präparat und Nachweis“ (Hersteller, Charge, Verfallsdatum, Ampullenvolumen, Wirkstoffkonzentration).
- `superdata.js` sendet die neuen Spalten nur ab PC-Schema 129; mit älterem PC-Stand bleiben die Felder verborgen bzw. werden nicht gesendet.

## 1.378.5 (23.12.2026, PC 1.0.470): To-dos auf einen anderen Tag verschieben

- Checklisten → To-dos des Tages: neuer Knopf 📅 in jeder offenen Zeile. Er öffnet unter der Liste „Verschieben auf …“ mit Schnellwahl (Morgen, Übermorgen, Nächster Montag, In 1 Woche) und Monatskalender; Punkte unter dem Datum = offene To-dos an dem Tag. Vergangene Tage und der Ausgangstag sind gesperrt.
- Mehrfachauswahl: Solange „Verschieben“ offen ist, wählt Antippen weitere offene To-dos aus (Haken), die Knöpfe sind ausgeblendet. Ein Tipp auf einen Tag verschiebt alle; danach „N To-dos auf … verschoben · Rückgängig“.
- Logik `T.moveTodosToDate` (todosdata.js, wie `move_todos_to_date` in checklist.rs): Erledigte bleiben, gleicher Text am Zieltag wird zusammengelegt (Löschvermerk an den PC), sonst ans Ende des Tages. Schnellwahl, Punkte und Meldung aus `D.todoShift` (src/domain/todoShift.ts). Aktionen heißen `todo-mv*` (`todo-shift` ist der Wochenwechsel).

## 1.378.4 (23.12.2026, PC 1.0.469): Bereiche anordnen mit Inhalt, frei nebeneinander

- Anordnen (3 Sekunden halten): zugeklappte Karten zeigen beim Anordnen ihren Inhalt als Miniatur statt nur der Kopfzeile (`html:not([data-arranging])` vor der Regel für `data-collapsed`).
- Gleiche Engine wie am PC (`cardArrangeEngine` über `pcdomain.js`): auf breiten Fenstern (ab 900 px, z. B. Tablet quer) an den linken oder rechten Rand einer Karte ziehen legt sie daneben, der Knopf „½“ schaltet die Breite (⅓ → ½ → ⅔ → ganz). Am Handy hochkant bleibt es einspaltig: ziehen davor oder dahinter, keine Breitenknöpfe. Breiten werden in `ui.cardArrange` mitgespeichert (`widths`).

## 1.378.3 (23.12.2026, PC 1.0.468): Fotos in den Protokoll-Kopfbildern, Datenprüfung erkennt Gegenspieler

- Body & Longevity → Protocols: zwölf Protokolle zeigen ein Foto zum Thema (Unsplash/Pexels, vom Nutzer ausgewählt) statt der Landschaft – `protokoll/<id>-m.webp` (960 × 600), offline vorgeladen. Charged: langsamer Zoom und Lichtpunkte, Prime still. 50 Tage Happy Life behält die Landschaft.
- Gleiche Logik wie am PC (`D.dataCheck`): Übungen mit „…maschine“ im Namen galten nicht mehr fälschlich als Unterarm-, Bizeps- oder Ellbogen-Übung („chin“ nur am Wortanfang). Schmerz-Rückfragen mit Gegenspielern (Rücken ↔ Bauch, Bizeps ↔ Trizeps) gibt es am PC unter Insights → Datenprüfung.

## 1.378.2 (23.12.2026, Handy allein): Haltezeit in Minuten und Sekunden, Abschließen mit klarer Meldung

- Mobility-Sätze zeigten die Haltezeit mit dem Minuten-Format der Schlafdauer: 180 s erschien als „3 h“. Jetzt m:ss (`D.cardio.formatDuration`, wie am PC), Eingabe weiter „0:45“ (m:ss) oder Minuten. „Letztes Mal“ zeigt bei Mobility Haltezeit und Wiederholungen statt „1×– kg“.
- Eine nicht lesbare Haltezeit (z. B. nach Bearbeiten von „3 h“) blockierte „Fertig“ mit „Dauer: Wert ist ungültig (erlaubt 1 bis 86400)“. Die Meldung nennt jetzt Übung, Satz und Format; das Feld ist rot markiert. Test `mobilityhold.test.mjs`.

## 1.378.1 (23.12.2026, Handy allein): Seite bleibt nach „Ziehen zum Aktualisieren“

- Pull to refresh lädt die App neu und öffnet danach dieselbe Seite samt Reiter (z. B. Body & Longevity → Protocols) und Karte an derselben Stelle – vorher landete man immer in der Overview (Meldung des Nutzers 23.12.2026). Neues Modul `reloadplace.js`: Ort im Sitzungsspeicher, gilt 2 Minuten, nur im selben Konto, nur für Seiten ohne offene Bearbeitung („Werte erfassen“ öffnet frisch); Test `reloadplace.test.mjs`.

## 1.378.0 (23.12.2026, PC 1.0.467): Protokoll „50 Tage Besser“

- Body & Longevity → Protocols: neue Kachel „50 Tage Besser“ – 50 Tage je fünf Minuten (Gedanke, Übung, Abendfrage), vier Teile und ein Abschlusstag, Stimmung, Standort-Check an Tag 1, 25 und 50. Ansicht A „Der Weg“: jeder Tag eine Etappe mit eigenem Landschaftsbild, Bilder künftiger Tage verborgen.
- Markup und Logik wie am PC aus `src/domain/besserView.ts` und `besser.ts` (D.besserView, D.besser), Aktionen `bs-…` in `protocolsview.js`. In Prime stehen die Bilder still, in Charged bewegen sie sich immer (auch bei „weniger Bewegung“ und „Animationen aus“).
- To-dos: „Besser – Tag N: Frage“, solange das Protokoll läuft. Overview „Meine Protokolle“ zeigt die Etappe. Fortschritt in `ui.protocols` (`besser`), Zusammenführen PC ↔ Handy je Tag.
- Begleitheft „50 Tage Besser“ (59 Seiten) im Magazin, „Zum Heft · Seite n“ springt auf die Tagesseite.
- Alle übrigen Protokolle (10 Longevity-Protokolle, 21 Tage Challenge, Happy Life, Matcha Ritual) bekommen ein eigenes Kopfbild zum Thema (Variante A, Wunsch 23.12. 07:07): Landschaft aus `src/domain/protokollSzene.ts`, darauf Name, Kernsatz, Kennzahlen, Fortschritt und nächster Schritt (`protokollHero.ts`, D.protokollHero). Prime still, Charged bewegt.
- Body aus Menü und unterer Leiste öffnet die Seite mit Reitern (Reiter „Erfassen“) statt direkt das Formular „Werte erfassen“ – mit offenem Punkt war Protocols vorher nicht erreichbar (Meldung 23.12. 07:18).
- Overview-Karten mit eigenem Kopf (details) haben nur noch einen Klappknopf: die graue Pfeiltaste; die Karten-Engine setzt dort keinen zweiten mehr (Wunsch 23.12. 07:14).

## 1.377.5 (23.12.2026, PC 1.0.466): Bewegung und Rückmeldung (Paket B), Meine Protokolle, genommene Stacks

- Paket B (Wahl des Nutzers 22.12. 23:37), Logik in `src/ui/motion.ts` (D.motion): Umschalter (Prime | Charged, Segmente) gleiten mit Feder, Knöpfe geben beim Drücken nach, Speichern pulsiert (Meldung) bzw. schüttelt bei Fehler, Zahlen zählen beim ersten Anzeigen hoch, Ringe füllen sich, Seitenwechsel gleiten herein, „Lädt …“ als schimmernder Platzhalter, Gummiband am Rand (Android; iPhone federt selbst), Wischen federt zurück, Konfetti beim letzten Satz, Bestwert-Satz leuchtet kurz auf (ohne Konfetti), Pausentimer als Ring mit warmem Puls in den letzten 5 Sekunden, leere Zustände mit Fitness-Illustration, Pull to refresh (Logo dehnt sich, lädt neu), kurze Vibration (Android). Einstellung „Animationen: Voll / Reduziert / Aus“ unter Darstellung.
- Overview „Meine Protokolle“: laufende Protokolle mit Fortschritt, Antippen öffnet sie.
- Supplements: in „Stack übernehmen“ stehen schon genommene Stacks orange mit „– genommen (Uhrzeit)“.

## 1.377.4 (22.12.2026, PC 1.0.465): Pausen-Signal, Insights ohne Überlappung, Präparat-Notiz, Blutabnahmen im Wirkstoffspiegel

- Pausen-Signal: heller Doppelton vor dem Klang, etwas lauter (Begrenzer gegen Übersteuern), Pausenleiste blinkt dreimal ohne Antippen. Neue Einstellungskarte „Pausen-Signal“: „Musik beim Signal kurz leiser (Test)“ (Audio-Session „transient“, auf dem iPhone nicht verlässlich) und „Mitteilung am Pausenende“ (mit Erlaubnis). Keine Wiederholung.
- Insights: Hinweis „kein Nachweis einer Ursache“ nur noch einmal am Ende eines Bereichs.
- Blutabnahmen: „Werte eintragen“ entfällt (Bearbeiten reicht), Löschen als Symbol-Knopf in der Knopfzeile.
- Hormongabe: Notiz zum gespeicherten Präparat (mehrzeilig), wird bei der Auswahl des Präparats immer angezeigt.
- Wirkstoffspiegel: gestrichelte Markierung je Blutabnahme im Verlauf, mit Legende und Liste.
- Recovery: Verlaufsgrafiken mit Achsen und Wert beim Antippen; Recovery-Verlauf mit Skala 0/50/100.
- Grafiken (`insightbars.js`): „Supplemente und Schlaf“ als Unterschied-Skala (Schlaf/HRV umschaltbar, Antippen zeigt Mit/ohne-Balken), Zusammenhänge als Balken nach Stärke, „Gemessene Erholung“ als Zeilen mit Band (Normalbereich, Ø 28 Tage, heute, Δ). Aufbau-Animation einmal je Sitzung.

## 1.377.3

- Detailkacheln (Lebensmittel, Supplements): lange Bezeichnungen werden nicht mehr mitten im Wort getrennt, der Wert rutscht bei Platzmangel in die nächste Zeile (wie PC 1.0.464).
- Layout-Prüfung wieder ohne Funde: Erklärungen („i“) in „Ballaststoffe, Zucker, Salz“ und bei den weiteren Nährwerten über die ganze Zeile, Quick-Fill-Tageswerte untereinander, Bewegungssensor-Schalter als Fließtext, zugeklappte Overview-Zeilen ohne einzelne Buchstaben.

## 1.377.2 (22.12.2026, PC 1.0.463): Blutabnahme mit Teilüberschriften und vorbelegtem Referenzbereich

- Health → Blutabnahme: Parameter aus einem Testset bzw. einer ganzen Gruppe stehen unter einer Teilüberschrift (`D.labPanels.groupedRows`, `group` je Zeile); beim Bearbeiten werden Zeilen einem Set zugeordnet, wenn mindestens 80 % seiner Parameter da sind (`assignPanelGroups`). Neue Zeilen bekommen den Referenzbereich nach Geschlecht und Alter laut Profil vorbelegt, wo einer hinterlegt ist (`emptyResultDraft` mit `defaultRange`). Kopf: „Versand ans Labor“, „Befund erhalten“.

## 1.377.1 (22.12.2026, PC 1.0.462): Magazin „Hochkrüppeln oder Technik?“

- iCoach.Me → Magazin: neues Heft „Hochkrüppeln oder Technik?“ (Training, 10 Seiten) ganz oben; Titelbild `icoach/magazin/hochkrueppeln-oder-technik.jpg`, PDF über die Website (`media/icoach/magazin/`). Liste aus `D.magazines`.

## 1.377.0 (22.12.2026, PC 1.0.461): Blutabnahme ohne Werte, Werte nachtragen nach Bereichen, Einrichtung, Geburtstag

- Health → Blutabnahme: Anlegen ohne Werte (die Werte kommen später vom Labor); Felder „Versand / Übergabe ans Labor“ und „Befund erhalten“; erwartete Parameter werden gemerkt und beim Nachtragen als leere Zeilen gezeigt. Nach 14 Tagen ohne Werte Hinweis „Werte noch offen“ (Liste, Details, offene Punkte). Parameter kompakt untereinander (`.lab-row--compact`). Die neuen Spalten (`sent_date`, `result_date`, `expected`) gehen erst an den PC, wenn dessen Export Schema 127 hat (`drawColumns`). Test `healthdata.test.mjs`.
- Werte nachtragen: fehlende Werte nach Bereichen sortiert (`D.quickFill.sectionsOf`); je Bereich und je Gruppe „überspringen“ oder „verschieben“ auf einen Tag im Kalender (`postponeSkips`, Art `until`).
- Erste Schritte (Konto ohne PC) als Assistent wie am PC: Willkommen, Profil, Ziele, Messen, Training, Fertig mit Fortschritt, „Zurück“/„Weiter“ und „Später fortsetzen“; das Profil gilt erst mit genauem Geburtsdatum als erledigt; neuer Schritt „Erste Körpermessung“.
- Geburtstag: am Geburtstag lebensfrohe Wünsche in der Overview („Danke!“ blendet bis zum nächsten Jahr aus, `D.birthday`); Profil nur mit Jahrgang → Bitte um das genaue Datum.
- Overview: Karten ohne Daten bleiben an ihrem Platz in der festgelegten Anordnung (kein Abschnitt „noch ohne Daten“ mehr).
- Neues Herstellerpaket Servivita (30 kalorienarme Saucen und Sirupe) im Eat and Drink Expansion Pack.
- Training → Pläne → Kalender: Kachel-Leiste mit Plan-Reitern (Entwurf B, `D.planPalette`): Pläne mit mehreren Tagen je ein Reiter, eintägige unter „Einzelne Einheiten“, dazu „Alle“; Verschieben, Restday und Krankheit stehen immer rechts daneben. Gewählter Reiter bleibt (`prefs.pcalTab`).

## 1.376.3 (22.12.2026, PC 1.0.460): Supplements und Schnellerfassung mit Speichern, Version in Settings

- Supplements gehören jetzt zum Entwurf mit „Speichern“ (`nutridraft.js` `DRAFT_KEYS` + `supp`): Einnahmen, Stacks und Supplementdatenbank gelten wie Wasser, Koffein und Mahlzeiten erst nach „Speichern“.
- Schnell-erfassen-Blatt („Eingabe für alles“): Wasser, Koffein, Supplements und Fasttracking landen im Entwurf (`isActive` auch bei offenem Blatt); die Leiste „N Änderungen nicht gespeichert“ steht im Blatt (`.nd-bar--sheet`). Schließen (Knopf, Hintergrund, Esc) mit offenen Änderungen fragt: speichern, verwerfen oder bleiben (`closeQuick` in `navshell.js`). Jedes Ziel außerhalb von Nutrition fragt bei offenen Änderungen nach (`leavesDraftArea`); die Leiste bleibt auf allen Seiten sichtbar, solange etwas offen ist.
- Neue Grunddaten vom PC schreiben Supplements direkt (`catalogload.js`).
- Settings: Versionsnummer klein links neben der Figur im Kopf (`.top__version`).

## 1.376.2 (22.12.2026, PC 1.0.459): Testsets unter Health → Blutabnahme

- Neue Blutabnahme: „Testset hinzufügen“ mit den 12 Labortests von Doctrinus (Gesundheitsprofil 6/12/16 für Männer bzw. Frauen nach dem Profil, Herz, Leber & Niere, Mikronährstoffe, STI, HPV, Zahn). Alle Parameter des Tests kommen als leere Zeilen, „Labor / Praxis“ wird mit „Doctrinus“ vorbelegt; nicht gemessene Werte bleiben einfach leer. Regeln `labPanels` in `pcdomain.js`.
- STI und HPV: Auswahl „negativ/positiv“ (gespeichert 0/1, Einheit „pos./neg.“), Anzeige als Wort, positiv wird markiert.
- Quotienten (T/E2, P/E2, T/P, E2/P): Eingabefeld wie im Befund; wahlweise „Quotienten aus den Werten berechnen“ (Gerätewahl, `.lab-ratio-auto`).
- Neue Parameter kommen mit dem PC-Export ab 1.0.459; fehlen sie, nennt der Hinweis unter dem Set die fehlenden Namen.

## 1.376.1 (22.12.2026, PC 1.0.458): Teil 1 + Teil 2 sind ein Trainingstag

- Ein großes Training, das über den Tag in „Teil 1“ und „Teil 2“ gesplittet ist (z. B. „OK 3 · Teil 1“ / „OK 3 · Teil 2“), zählt in der Wochenübersicht (Training) und bei den Wochenzielen (Overview) als eine Einheit; beide Teile bleiben als eigene Einträge sichtbar und behalten ihre eigene Workout-Mahlzeit. Regeln `splitSessions` in `pcdomain.js` (über `weekOverview`, `dashboard.weeklyGoals`).

## 1.376.0 (21.12.2026, PC 1.0.457): Verbesserungen aus dem Praxistest

- Mahlzeit erfassen: Bei leerem Teller wird nicht mehr die schon belegte Mahlzeit vorgeschlagen, sondern die nächste freie (`food.js` `freeMealKey`, wie PC `freeSlotIndex`); eine selbst gewählte Mahlzeit bleibt.
- Freitext: Grundlebensmittel vor Marken und Gerichten, Stück und Scheiben ohne hinterlegte Portion über übliche Gewichte („3 Eier“ = 165 g, `pieceWeight`), ml-Hinweis bei Lebensmitteln in g – Regeln in `pcdomain.js` (`mealQuick`). Noch nicht übernommene BLS-Lebensmittel werden mit erkannt und beim Eintragen angelegt (`qmBlsFoods`, `blsUseFood`). Eine eingetragene Menge hakt die Zeile an.
- Teller: Hinweis, dass die Häkchen nur für Gericht/Split gelten („Häkchen entfernen“ statt „Auswahl aufheben“).
- Body: unter „Körperfett“ Fettmasse und fettfreie Masse in kg (`bodyFatMassHint`).
- Overview: „Noch kein Erholungswert – dafür braucht es … und einige Vergleichstage“.
- „Wie gestern / Wie letzten …“: ein Lebensmittel, das an dem Tag mehrfach eingetragen war, steht als eine Zeile mit der Summe (`mealItemsOn` über `pcdomain.js`).

## 1.375.2 (21.12.2026, PC 1.0.455): Uhrzeit für Gläser ohne Uhrzeit nachtragen

- Tagesverlauf: Gläser ohne Uhrzeit (z. B. am PC über „Wasserhaushalt“ für einen vergangenen Tag eingetragen) stehen jetzt unter „Ohne Uhrzeit: 💧 Wasser · 0,5 l“. Antippen öffnet das Blatt direkt mit dem Uhrzeit-Feld; „Fertig“ speichert (`P.moveWaterGlass`), danach steht das Glas im Verlauf. Regel `untimedGlasses` in `pcdomain.js`.

## 1.375.1 (21.12.2026, PC 1.0.452): Tee mit Geschmacksnamen als Zusatz zum Wasser

- Zusatz zum Wasser: Ein Tee (Rubrik Tee oder Name endet auf „tee“/„tea“) erscheint in der Suche, auch wenn der Name „Chocolate“, „Caramel“ o. Ä. enthält (z. B. „Meßmer Hygge-Style Chocolate“). Regel `autoWaterAddon` in `pcdomain.js`.

## 1.375.0 (21.12.2026, PC 1.0.451): Kingsgym-Geräte in der Maschinendatenbank

- Startpaket mit 4.817 Maschinen (neu: 44 Geräte von Kingsgym/REXGYM); `pcdomain.js`/`focusdata.js` mit den neuen Bewegungsmustern (`machinePatternsKingsgym.ts`).

## 1.374.0 (21.12.2026, PC 1.0.450): Overview-Karten führen zur Seite des Tages

- Pfeil „›“ im Kopf der Overview-Karten (`overview.js` `cardGoAttrs`, Ziele aus `D.overviewLinks` wie am PC): Ernährung → Tagebuch des gewählten Tags (`data-diary-date` setzt `S.diaryDate`), NEAT → Training · NEAT des Tags, Mikrobiom → Health · Mikrobiom usw. Der Klick klappt die Karte nicht um.
- Test `overviewlinks.test.mjs`.

## 1.373.0 (21.12.2026, PC 1.0.449): „Mahlzeit eintragen“ speichert

- „Mahlzeit eintragen“ im Teller speichert jetzt gleich den ganzen Nutrition-Entwurf (`mealplate.save` → `ND.saveDraft`); danach steht nicht mehr „N Änderungen nicht gespeichert“ da.
- Suche wie PC 1.0.449: Zwischenspeicher zusätzlich nach Textinhalt (`pcdomain.js`).

## 1.372.0 (21.12.2026, PC 1.0.448): Lebensmittelsuche ohne Haken

- Die Suche merkt sich den gefalteten Suchtext je Lebensmittel (`pcdomain.js`, aus `foodSearch.ts`), statt ihn bei jedem Buchstaben für die ganze Datenbank neu zu rechnen; geänderte Namen, Marken und Notizen werden erkannt.
- Nach dem Laden des Katalogs bereitet `nutrition.warmFoodSearch` (aus `appbase.refreshCatalog`) die Lebensmittel vom PC im Hintergrund in kleinen Schritten vor (`textsearch.warmSearch`), damit auch der erste Buchstabe flott ist.
- Trefferreihenfolge und Suchregeln unverändert. Test in `nutrition.test.mjs`.

## 1.371.0 (20.12.2026, PC 1.0.447): Trinkziel zählt alles Getrunkene

- Overview → Streaks „Trinkziel“ und die Trinkmenge der Overview lesen die Tagesmenge wie die Karte Wasserhaushalt: Gläser, Koffein-Getränke mit „zählt zum Wasser“ und Getränke aus Nutrition (`pcoverview.js` `dashboardFor` über `P.waterDay`, wie PC `water::day_totals`). Vorher zählten nur die Gläser (Meldung 20.12.: 3,71 l getrunken, Streak „54 % heute“).
- `TABLE_SINCE` kennt `nutrition_draft_log` (Schema 125, nur am PC); Startpaket auf Schema 125 neu erzeugt. Test in `pcoverview.test.mjs`.

## 1.370.0 (20.12.2026, PC 1.0.445): Regel Beinbeuger in gedehnter Position

- Insights: TR-UE-003 nur noch bei ausschließlich liegendem Beinbeuger; sitzender Beinbeuger, Kreuzheben, Hyperextension, Reverse Hyper (gym80 Sliding Hip Extension) und Nordic-Varianten zählen (über `pcdomain.js`).

## 1.369.0 (20.12.2026, PC 1.0.444): Schrägbankdrücken am Namen erkannt

- Insights/Trainingsberater: „Incline Chest Press“ u. ä. zählt als Schrägbankdrücken (`NAME_PATTERNS`); „Gym80 Legcurl“ an der sitzenden gym80 3003 bleibt sitzend (`keepsMachineVariant`) – beides über `pcdomain.js`.

## 1.368.0 (20.12.2026, PC 1.0.443): Nutrition mit Speichern-Knopf

- `nutridraft.js`: Alle Eintragungen im Menü Nutrition (Mahlzeiten, Mengen, Uhrzeit, „Wie gestern“, Schnell erfassen, Fasttracking, Wasser, Koffein, Alkohol) sammeln sich bis „Speichern“ in der Leiste unten; „Verwerfen“ lädt den gespeicherten Stand. Verlassen von Nutrition fragt nach; der Entwurf übersteht das Schließen der App (`nutritionDraft`). `store.js`: `setDraftHook`, `setDirect`.
- Mahlzeitenliste: angetippte Mahlzeit aus dem Tagesverlauf oben und orange umrandet, ausgefüllte nach Uhrzeit, freie unter „Noch frei“ (`D.slotGroups`).

## 1.367.0 (20.12.2026, PC 1.0.442): Happy Life abgehakt bei beantworteter Abendfrage

- To-dos: „Happy Life – Tag N“ ist abgehakt, sobald die Übung erledigt oder die Abendfrage beantwortet ist (`D.happyLife.happyTodo`).

## 1.366.0 (20.12.2026, PC 1.0.441): Nummern mit „/“ suchbar

- Übungsauswahl: Maschinennummern mit „/“ wie „40 / 147“ werden mit jedem Teil gefunden (`numberParts` in `core.js`, auch als `exact` für `smartFilter`).
- Magazin „Matcha and the Ritual“ mit Einladung, das Protokoll in der App auszuprobieren.

## 1.365.0 (20.12.2026, PC 1.0.440): Matcha Ritual, Magazin, Sonnentor

- Protocols → „Matcha Ritual“ (`protocolsview.js` `matchaHtml`, Logik `D.matchaRitual`): sechs Schritte, Zubereitung, Menge, Fokus/Ruhe, Notiz, Monatskalender, Verlauf; Koffein als Einnahme über `caffeinedata.js` (Getränk `matcha`).
- Magazin „Matcha and the Ritual“ (Cover `icoach/magazin/matcha-ritual.jpg`, PDF unter `media/icoach/magazin/`).
- Paket Sonnentor einzeln in `pakete/index.json`; Startpaket mit Matcha-Pulver, Milchsorten und 6 Vorlagen „Matcha Latte“.

## 1.364.0 (20.12.2026, PC 1.0.439): Generische Tees, Koffein der Tees mit Glas-Uhrzeit

- Startpaket mit 27 generischen Tees (Hersteller „Generisch“, Standardrezeptur in der Notiz, Koffein je 100 ml).
- Koffein eines Tees als Zusatz zum Wasser zählt im Zeitstrahl mit der Uhrzeit seines Glases (`caffeinedata.nutritionIntakes`, Test).

## 1.363.0 (20.12.2026, PC 1.0.437): 377 neue Geräte mit Muskelfokus

- Startpaket mit 4.773 Maschinen (377 neu aus dem renewfit-Abgleich: Matrix Aura/Ultra/Versa/Magnum und x-Serien, Technogym Element+/Kinesis/Excite+, Life Fitness Pro 2/Optima/Signature/Silver, Cooper, Athletic Performance u. a.).
- Bewegungsmuster und Muskelverteilung der neuen Kraftgeräte über `pcdomain.js` (`machinePatternsRenewfit.ts`) und `focusdata.js`.

## 1.362.0 (20.12.2026, PC 1.0.436): Zusätze zum Wasser ohne Mahlzeit

- Ein Zusatz zum Wasser (Tee, Sirup …) legt keine Mahlzeit mehr an: Er kommt in den Behälter des Tages (`meal.water_addons = 1`, Schema 124; `nutrition.js` `addToAddonBox`, Name „Zusätze (Tee, Sirups)“). Mit PC-Daten vor Schema 124 entsteht stattdessen eine eigene Mahlzeit mit diesem Namen.
- Der Behälter steht nicht unter den Mahlzeiten (`D.daySlots` blendet `waterAddons` aus, `pcdb.mealOf` liefert das Kennzeichen), zählt aber zu Kalorien, Nährwerten und Koffein.
- Neue Zeile „Zusätze (Tee, Sirups)“ unter „Koffein“ (`diarycaffeine.js` `addonSlotHtml`): eingeklappt Anzahl, kcal und Zucker; aufgeklappt Uhrzeit, Name, Menge, Glas, kcal; ✕ entfernt nur den Zusatz (`dad-del`), „+ Zusatz“ öffnet das Wasser im Tagesverlauf (`mtl-addon-new`).
- Hinweis am Wassertropfen mit kcal; Symbole Kaffeebohne vor „Koffein“ und Teebeutel vor „Zusätze“ (`drinkicons.js`).
- Wasserhaushalt-Auswertung: Karte „Zusätze (Tee, Sirups)“ (`hydration.addonStats`).
- Startpaket auf Schema 124 neu erzeugt. Test `zusaetze.test.mjs`.

## 1.361.0 (20.12.2026, PC 1.0.435): Brustgurt in „Werte nachtragen“

- Sind Ruhepuls oder HRV heute fällig, steht im Abschnitt „Heute fällig“ der Knopf „Messung mit Brustgurt“ statt „Upload“. Er öffnet gleich das Messfenster (`cheststrap.js`, `strapFor`); „Werte übernehmen“ trägt Ruhepuls und HRV ein und speichert sofort, mit der Methode „Brustgurt“ (von Hand geänderte Werte ohne Methode). VO2max-Schätzung nach Uth wie im Formular „ANS-Werte erfassen“.
- „Upload“ (Waagen-Bild) erscheint nur noch, wenn heute auch andere Werte fällig sind. Test `quickfillstrap.test.mjs`.

## 1.360.2 (19.12.2026, PC 1.0.434): Supermarkt-Pakete

- Herstellerpakete dürfen bis zu 60.000 Einträge und 64 MB haben (`vendor.js`, vorher 20.000 / 20 MB): das Eat and Drink Expansion Pack hat mit BILLA (komplett), MPREIS und dennree 24.184 Lebensmittel.
- Die Paketliste (`pakete/index.json`) zeigt BILLA, MPREIS und dennree zusätzlich einzeln.

## 1.379.0 (24.12.2026, PC 1.0.473): Training, Sleep und Recovery – jeder Tag ist da

- Training → Erfassen → Einheiten: „Nächstes Training“ steht ganz oben, Verschieben/Restday/Krankheit darunter. Die abgeschlossenen Trainings stehen als Wochen (`D.workoutWeeks`), je Tag eine Zeile, jede Einheit ein farbiger Block (Kraft, Cardio, Mobilität). Leere Tage haben „Eintragen“.
- Sleep → Erfassen: „Letzte Nacht und 7 Tage“ zeigt eine Nacht groß und sieben Tage als Balken (`D.sleepWeek`); Tippen wählt den Tag, leere Tage lassen sich nachtragen, die Pfeile blättern wochenweise. Die Karte „Einträge“ entfällt.
- Recovery → Erfassen: Knopf „Anwendung erfassen“ springt zum Formular; „Anderen Tag erfassen“ entfällt, weil jeder Tag in „Einschätzungen“ steht (`D.everyDay`).
- Knöpfe der drei Seiten mit Symbolen.

## 1.379.1 (24.12.2026, PC 1.0.474): „Diese Woche“ über dem Wochenraster

- Training → Einheiten: Die Summen der Woche (Kraft, Cardio, Mobilität, Gesamt, Zeitanteil, Vorwoche) stehen in der Karte „Trainingseinheiten“ direkt über den Wochen. Der Tagesstreifen Mo–So mit der Tagesauswahl entfällt, die Tage zeigt das Raster.

## 1.380.0 (24.12.2026, PC 1.0.475): Polars Einstufung, MET-Minuten der Woche

- Health → Heart, „Gemessene Erholung heute“: Polars Einstufung als Karte (`polarRatingsHtml` in `heart.js`, `.prate`): Ring mit Nightly Recharge, daneben Nervensystem und Schlaf, darunter Belastungsstatus und Wachheit. Bis 360 px Breite steht das Band der Messwerte unter der Zeile.
- Training → „Diese Woche“: Cardio mit MET-Minuten statt Ø Watt.
- `wearabledata.js` aus `wearable.ts`, `wearableMore.ts`, `glucose.ts`, `nightInfo.ts` neu erzeugt.

## 1.380.1 (24.12.2026, PC 1.0.476): Stoppuhr an Zeitfeldern, Gewichtsvergleich

- `stopwatch.js` (Rechnung `src/domain/stopwatch.ts`): Felder mit Einheit s (Einbeinstand, Hocke halten, Hängen, Atem anhalten) haben im Feld eine Stoppuhr: 3-2-1, läuft, anhalten, weiter, verwerfen, übernehmen. Übernehmen löst `input` und `change` am Feld aus. Kasten des Felds: Klasse `sw-box`.
- Insights → Empfehlungen: lädt 21 statt 14 Tage (`ADVICE_LOAD_DAYS`), damit „Abnahme je Woche“ vergleichen kann. Wochenkarten mit eigener Kennung (`weekSectionCardId`).
- Nutrition: „Wasserhaushalt“ vor „Verlauf“. Herzfrequenz-Zonen bei 320 px ohne Überlauf.

## 1.381.0 (24.12.2026, PC 1.0.477): „Wie üblich um diese Zeit“

- `oneinput.js` (`usualHtml`, Aktion `usual-add`; Regel `src/domain/usualNow.ts`): Vorschläge oben im Blatt „Schnell erfassen“ für Koffein, Wasser und Stacks, die in den letzten 14 Tagen meist um diese Uhrzeit eingetragen wurden. Eintragen wie „Eingabe für alles“ (Entwurf, Speichern über die Leiste).
- Tipps im Blatt laufen über `navshell.js`: neue Aktionen dort eintragen, sonst kommen sie nicht an.
- Blatt „Schnell erfassen“: Höchsthöhe mit Bildlauf (ragte bei viel Inhalt oben aus dem Bild). Neues Symbol `pill`.

## 1.382.0 (25.12.2026, PC 1.0.478): Posing-Bühne mit Durchgang, Inhalt der Vorschläge

- `posing.js` neu: große Figur (`poseBodySvg` aus `src/domain/poseBody.ts`), Figur/Mein Foto/Übereinander, „Üben“ als geführter Durchgang (`src/domain/posingRun.ts`), Woche. Speicher nur `ui.posing_phone` (in `SYNC_KEYS`), angezeigt wird die Summe mit `ui.posing` vom PC. Test `posing.test.mjs`.
- `mealcontents.js` (neu): Pfeil neben „Wie immer“, „Oft gegessen“, „Wie gestern“ klappt die Lebensmittel mit Menge und kcal auf (`mealplate.js`, `diary.js`; Regel `usualContents` in `src/domain/mealBuilder.ts`).

## 1.383.0 (25.12.2026, PC 1.0.479): Maschinendatenbank geprüft, Schnell, Ellipse, Icarian unter Precor

- `trainingdb.js`: Filter „Art“, Sortieren, „Archivierte anzeigen“, „+ Übung an dieser Maschine“; die Suche zeichnet nur Treffer und Anzahl neu; „Fertig“ nach dem Bearbeiten einer Übung führt zurück zur Maschine.
- `app.css`: Druck-Effekt nur noch auf kleinen Kacheln (die ganze Karte `.ov-card` schrumpfte, die Liste sprang unter dem Finger weg).
- `autosave.js`: `restoreTyping` – Eingaben während des automatischen Speicherns gehen nicht mehr verloren (alle Formulare).
- „+“ → Koffein öffnet das Formular im Tagebuch (`newCaffeineToday`, `diarycaffeine.js`), nicht mehr den Simulator. Test `schnellwege.test.mjs`.
- `machinesync.js`: Art der Maschine (`kindFrom`) beim Aktualisieren und beim Master-Import; eigene Wahl bleibt. `startpaket.json`: 5.053 Maschinen mit richtiger Art (vorher alle „strength“).

## 1.384.0 (25.12.2026, PC 1.0.480): Training und Nutrition durchgeprüft

- NEAT, neue Tätigkeit: begonnene Angaben (auch nur MET oder „von“) bleiben beim automatischen Speichern stehen (`trainingdata.holdNewActivity`); übernommen wird beim Verlassen des Teilformulars (`data-autosave-leave` in `autosave.js`).
- Nutrition: Die Speichern-Leiste erscheint beim Tippen ohne Neuzeichnen (`showDraftBarOnly` in `app.js`), das Feld behält den Fokus. Tippen in einem Feld zählt als eine Änderung (`nutridraft.js`).
- Alkohol: Knopf „Eintragen“ für vorausgefüllte Werte (auch am PC).
- Meine Gyms: Entfernen wirkt auch bei Maschinen der Referenzliste, die am PC noch fehlen (`gymsdata.removeEntryRow`).
- Klapp-Pfeil: immer oben rechts; in Karten mit inneren Blöcken an der Überschrift der Karte (`cardCollapseEngine.ts`).
- Anzeige: Abschnitt „1.384.0“ am Ende von `app.css` (Cardio-Balken, Mengenfeld, Nährstoff-Felder, Tabellen, 320 px).

## 1.385.0 (25.12.2026, PC 1.0.481): Technogym Isotonic Line, Muskelfokus der neuen Maschinen vollständig

- Startpaket: 5.104 Maschinen (+51 Technogym Isotonic Line); Muskelgruppen von 11 heute angelegten Geräten berichtigt (vorher „Ganzkörper“ ohne Anteil auf der Körperkarte bzw. unvollständig).
- Bewegungsmuster (`focusdata.js`, `pcdomain.js`): 51 Isotonic-Geräte, dazu Seitneigen, Rücken- & Lateral-Bank und Latzug & Dips von Schnell, Hip Extension (PIG 22) von Ellipse.
- Crosstrainer mit „Crossover“ im Namen zeigen keine Butterfly-Verteilung mehr.

## 1.386.0 (25.12.2026, PC 1.0.482): Maschinensuche – je genauer, desto besser

- Maschinenliste und Geräteauswahl (`machines.searchMachines`, `smartSearch.ts`): Hersteller, Linie und Nummer gelten auch bei übersetzten Begriffen; „Arm Curl“ gehört zu „Bizepscurl“.
- Passt kein Gerät zu allen Wörtern (Tippfehler, unbekanntes Wort), erscheinen die besten Treffer mit Hinweis statt einer leeren Liste (`bestMatches`).

## 1.386.1 (26.12.2026): Muskelfokus für ältere Racks, Multipressen und Seilzüge

- Startpaket: 176 ältere Geräte haben echte Muskelgruppen statt „Ganzkörper“ bzw. einer leeren Angabe und zählen damit auf der Körperkarte. Am Handy über „Maschinen aktualisieren“.

## 1.387.0 (26.12.2026, PC 1.0.483): Hersteller David

- Startpaket: 5.143 Maschinen (+39 David: 15 Oldschool Serie, 19 G-Serie, 5 Cardio Line).
- Bewegungsmuster (`focusdata.js`, `pcdomain.js`): 34 David-Kraftgeräte.
- Übungen mit „Innenrotation“ zeigen nicht mehr die Verteilung der Rumpfdrehung.
- Supplement-Stacks: Wer einen Stack in einer Mahlzeit eingetragen hat, bekommt ihn überall als genommen angezeigt (Auswahl, Erinnerung, „Wie üblich“); „Eingabe für alles“ trägt ihn nicht doppelt ein. Erkannt am Inhalt (`stacksTakenOn(intakes, stacks)`).

## 1.388.0 (26.12.2026): Mahlzeit erfassen

- Menge ändern rechnet kcal, Nährwerte und Summe sofort beim Tippen neu (`refreshValues` in `mealplate.js`); vorher blieben sie stehen.
- „Fertig“ ist immer da: Suchfeld, „Fertig“ und Teller-Zeile bleiben beim Blättern durch die Treffer oben stehen; beides springt zu den Mengen.
- Schmale Handys: Suchfeld in voller Breite, kcal unter der Menge.
- Supplements einzeln erfassen: „Fertig“ steht immer unter dem Formular.
- Erholung heute: nach einem Nickerchen „Am Morgen → Jetzt“ (`napNowHtml` in `recoverycockpit.js`, Rechnung `napRecovery` aus `pcdomain.js`).
- Startpaket: 5.144 Maschinen (+ Schnell Wadenheben); Bild im Nachtrag zum Bilderpaket.

## 1.389.0 (26.12.2026, PC 1.0.485): Hersteller DHZ Fitness

- Startpaket: 5.669 Maschinen (+493 DHZ Fitness in 23 Serien, +32 aus renewfit.com, davon 26 klassische Technogym Selection).
- Bewegungsmuster (`focusdata.js`, `pcdomain.js`): 480 DHZ-Einträge ohne Cardio, davon 337 mit Muster.
- Schlafziel mit Nickerchen: Wochenziele, Streak, Weekly Report und Challenge zählen Nacht und Nickerchen zusammen. Morgenwert und Tagesaussage bleiben beim Nachtschlaf.
- Proteinziel: erreicht ab 95 % (`dayGoal.proteinReached`, ± 5 %), auch über + 5 %.
- Doppelte Einheiten (`workoutDuplicates.ts`): Hinweis unter „Training“ mit „Löschen“ und „Beide behalten“, Rückfrage beim Speichern; Trainings der Uhr neben einer eingetragenen Einheit werden dieser zugeordnet (`mergeWatchDoubles`); je Tag nur ein Restday. „Verwerfen“ holt den Stand davor zurück bzw. entfernt den Nachtrag. „NaN min“ und „0 min“ in den Sätzen behoben.

## 1.390.0 (26.12.2026, PC 1.0.486): Hersteller Teca Fitness, TRUE Stretch Cage

- Startpaket: 5.807 Maschinen (+137 Teca Fitness in 11 Serien, +1 TRUE Stretch Cage als Mobility).
- Bewegungsmuster (`focusdata.js`, `pcdomain.js`): 137 Teca-Geräte, davon 118 mit Muster.

## 1.391.0 (26.12.2026, PC 1.0.487): Funktionsprüfung, „Fertig“ in allen Formularen, FLAME SPORT

- Neue Einträge haben in allen Formularen mit automatischem Speichern einen sichtbaren Knopf „Fertig“ (`autosave.js`,
  `finishForm`); vorher gab es in rund 20 Formularen nur „Abbrechen“. Fehlt eine Pflichtangabe, steht dort welche.
- „Fertig“, während noch im Feld getippt wird, speichert zuerst das Feld. Zeigt ein Feld eine Fehlermeldung, schließt
  „Fertig“ erst beim zweiten Druck.
- Tageswechsel bei offener App (`appday.js`, `rollDay`): Ansichten auf „heute“ gehen auf den neuen Tag.
- Kalender: Tage der Nachbarmonate lassen sich öffnen. iCoach.me ohne Internet: kein Programmfehler mehr.
- Startpaket: 5.950 Maschinen (+143 FLAME SPORT). Muster: 121 mit, 22 ohne.
- Funktionsprüfung: `scripts/27-funktion-pruefen.cmd`, Werkzeuge in `scripts/tools/funktion/`.

## 1.392.0 (26.12.2026, PC 1.0.488): drei Geräte

- Startpaket: 5.953 Maschinen (+3): Nautilus Dual Pulley Row Tower (Rudern), Nautilus F3AT (ohne festes Muster) und AnyFit
  Pec Fly / Rear Delt PE111 (Kombination Butterfly / Reverse Butterfly).
- Nach Mitternacht vor dem Tageswechsel zählt der Tag weiter (`minuteOfDay`): NEAT meldete „kein Schlafende bekannt“; ebenso
  Schritte über den Tag, Powernap und Koffein-Simulation.
- Heißt eine Übung wie ihr Gerät, steht der Name nur einmal da (`exerciseWithMachine`).

## 1.393.0 (27.12.2026, PC 1.0.489): Eingabe im Satz ohne Sprung

- Beim Tippen bleibt die Seite beim Feld (`navshell.js`, `holdField`/`backToField`): Verschwindet das Feld nach einer Ziffer
  aus dem Bild, ohne dass selbst gescrollt wurde, geht es zurück an die Stelle von vorher.
- Bei offener Tastatur sind die Pausenleiste und „Training beenden“ ausgeblendet (`body.is-typing`), nach dem Schließen löst
  `settleViewport` einen stehengebliebenen Versatz.
- Startpaket: 5.954 Maschinen (+1): Cybex Free Weight Olympic Incline Bench (Schrägbankdrücken).

## 1.394.0 (27.12.2026, PC 1.0.490): vier Ellipse-Geräte

- Startpaket: 5.958 Maschinen (+4): Ellipse Plate Loaded Pulldown, Row, Rear Kick und Shoulder Press, mit Fotos des Nutzers.

## 1.395.0 (27.12.2026, PC 1.0.491): kleinere Austauschdateien

- `pcfile.js`: Dateien vom PC gepackt oder nicht, vollständig oder nur Änderungen. Die geladenen Dateien bleiben als `pcbase`
  in der IndexedDB (nicht in der Sicherung); nur wenn das klappt, trägt der Katalog `fileId`.
- „An den PC senden“: ohne Zeilen, die der PC laut seiner letzten Datei gleich alt oder neuer hat, gepackt, mit Bestätigung
  `phone: { device, base }`. Erst, wenn der PC Dateien mit Kennung schreibt. „Alles erneut senden“ schickt weiter alles.
- Lebensmittel aus Herstellerpaketen, die der PC genauso hat, gelten nicht mehr als offen (vorher fast 20.000 je Datei).

## 1.396.0 (28.12.2026, PC 1.0.492): Werte nachtragen, Wachphasen, gym80 Sygnum Classic Line, Torque

- Neun neue Geräte mit festem Muskelfokus, Startpaket mit 5.976 Maschinen; die Bilder kommen als Nachtrag.
- Neun Einzelgeräte von Torque Fitness (Mag-Force) unter „Functional & Performance“.
- „Werte nachtragen“: Gespeichertes bleibt stehen und lässt sich ändern, bis die Seite verlassen wird (`S.qf.kept`, `leaveQuickFill`).
- Bis zu 200 Wachphasen je Nacht (vorher 50), wie PC Schema 130.

## 1.396.1 (28.12.2026, PC 1.0.493): Zeitangaben in Ortszeit, SportsArt Strength

- „Polar … zuletzt“ (Import/Export) zeigte UTC, also eine Stunde zu früh; jetzt Ortszeit (`localDateTimeOf`, `localDateOf` aus dem Rechenkern).
- Dasselbe für das Datum bei Checklisten („geändert am“), Mobility-Programmen (Start), Einwilligung der Empfehlungen, „Gyms teilen“
  und Lebensmitteln aus dem Mahlzeit-Foto: kurz nach Mitternacht stand dort der Vortag.
- 75 Kraftgeräte von SportsArt und die Leg Raise von Life Fitness mit Muskelfokus, Startpaket mit 6.052 Maschinen; die Bilder kommen als Nachtrag.

## 1.396.2 (28.12.2026, PC 1.0.494): Nautilus Nitro, Precor Icarian Smith Machine

- Zwölf Nitro-Geräte und die Icarian Smith Machine mit Muskelfokus, Startpaket mit 6.065 Maschinen; die Bilder kommen als Nachtrag.

## 1.396.3 (28.12.2026, PC 1.0.495): Ring „Nightly Recharge“, Life Fitness MJ5

- „beeinträchtigt“ steht fest getrennt im Ring und ragt nicht mehr in die Bögen.
- Life Fitness Signature Series 5 Stack Tower MJ5, Startpaket mit 6.066 Maschinen; das Bild kommt als Nachtrag.
- Meine Gyms: Sortierung der Maschinenliste als PDF wählbar (Muskelgruppe, A–Z, Hersteller, Gym-Nr., Bauart, Bewegungsmuster).

## 1.397.0 (28.12.2026, PC 1.0.496): Laborbefund (PDF) einlesen

- Health → Blutabnahmen → „Befund einlesen (PDF)“: Werte aus dem Befund mit Vorschau in die angelegte Blutabnahme eintragen (`viewLabReport` in `health.js`, Logik `D.labReportPdf`).
- Der PDF-Leser öffnet jetzt auch komprimierte PDFs im Browser.

## 1.397.1 (28.12.2026, PC 1.0.497): Cardiogeräte des gewählten Gyms

- Die Geräteauswahl einer Cardio-Übung zeigt zuerst die im Gym der Einheit hinterlegten Cardiogeräte.

## 1.398.0 (28.12.2026, PC 1.0.498): Ø MET und Spitzengeschwindigkeit

- Cardio-Block: „Ø MET“ und „MET-min“ rechnen sich gegenseitig über die Dauer (`syncMet` in `cardiofields.js`); neues Feld „Spitze (km/h)“ (Schema 131).

## 1.399.0 (30.12.2026, PC 1.0.499): Umsetzungsliste 29.12. und neue Maschine im Training

- Powernap-Tipp in der Tagesaussage nur, wenn das Schlafziel nicht erreicht ist; ohne Schlafdaten kein Tipp.
- Buch-Quellen mit Seitenangabe öffnen die Seite im Buch (`icoach.sourcePage`, `bookSourceLink`, PC `bookLinks.ts`).
- Kalender: Fach „Training planen“ von unten, gewählte Kachel in voller Farbe, Monat wischen.
- Startzeit und Gesamtdauer beim Beenden und oben beim Bearbeiten.
- Muskelangaben von 9 Maschinen berichtigt (Master, Master-Editor, Startpaket); Übungen, die den Text unverändert übernommen haben, gehen beim Import mit (`follow_muscles`, `followMuscles`). Wächter: `machineMuscleCheck.test.ts`.
- Neue Maschine im laufenden Training (Regeln `newMachine.ts`, Kern `machine_create.rs`, PC `NewMachineDialog.tsx`, Handy `newmachine.js`): Pflicht ist nur der Name, dazu alle Angaben, Bild, geschätzter Muskelfokus, ähnliche Maschinen, Aufnahme ins Gym. In der Datenbank: „unvollständig“, gesammelter Export ohne Notizen und Nummern, Zusammenführen mit der offiziellen Maschine nur nach Bestätigung.
- Heißt am Handy eine Übung an beiden Maschinen gleich, bekommt die mitgebrachte „(eigene)“; der PC führt beide Verläufe zusammen.
- Übungen an Cardiogeräten werden als Cardio angelegt (vorher Kraft); bestehende Übungen bleiben unverändert.
- Fächer von unten: Text im dunklen Design lesbar (`--fg` statt fester Farbe).

## 1.399.1 (30.12.2026, PC 1.0.500): Ganzes Maschinenbild und Fach „Neue Maschine“

- Maschinenbild: Das ganze Bild gilt sofort (`wholePhoto` in `photocrop.js`), „Zuschneiden“ ist freiwillig (Rahmen „Wie das Bild“, Quer, Quadrat, Hochkant) und geht vom Original aus. Eigene Bilder werden in Listen vollständig gezeigt.
- Fach „Neue Maschine“ füllt den Bildschirm bis unter die Statusleiste; „Name“ bekommt gleich beim Antippen den Fokus, nicht mehr die Suche dahinter. Bei offener Tastatur verlängert sich der untere Rand (`--kb`).
- Muskelangaben von 19 weiteren Maschinen berichtigt.

## 1.399.2 (30.12.2026, PC 1.0.501): Teuwsen, Galaxy Sport, Rubrik „Zubehör“

- 98 Geräte von Teuwsen (vor allem Ellipse-Line) und 44 von Galaxy Sport mit Muskelfokus, Startpaket mit 6.208 Maschinen; die Bilder kommen als Nachtrag.
- Neue Bauart „Zubehör“ in der Geräteauswahl (`gymMachinePick.ts`), erster Eintrag: Kurzhantelsatz.
- Laborbefund (PDF): fT3, fT4, LH, FSH, HbA1c in mmol/mol und LDL („Low Density Lipoprotein“) werden gelesen; Zeilen mit unbekannter Einheit stehen unter „Nicht zugeordnet“.

## 1.399.3 (31.12.2026, PC 1.0.502): Ältere Geräte von Schnell

- 157 ältere Geräte und Zubehörteile von Schnell (Target Line bis 2020, Compact-Line, Euro-Line, Scheibengeräte, Junior-Line, Therapie, Bänke) mit Muskelfokus, Startpaket mit 6.365 Maschinen; die Bilder kommen als Nachtrag.

## 1.399.4 (31.12.2026, PC 1.0.503): Knopf im Tagesverlauf per Tippen holen

- Tagebuch → Tagesverlauf: Tippen auf eine freie Stelle setzt den orangen Knopf an diese Uhrzeit; ziehen stellt ihn genau ein, antippen trägt ein (`FREE_SPOT` in `mealtimeline.js`).

## 1.399.5 (31.12.2026, PC 1.0.504): David, gym80, milon, Magnum, Flex Fitness, Keiser

- 429 Geräte mit Muskelfokus, Startpaket mit 6.794 Maschinen; die Bilder kommen als Nachtrag.

## 1.400.0 (31.12.2026, PC 1.0.505): Übung wischen

- Im Training: Übung nach rechts wischen = Maschine bearbeiten, nach links = entfernen mit Rückfrage (`machinequick.js`). Tippen auf das Bild an der Übung zeigt es groß.

## 1.400.1 (31.12.2026, PC 1.0.506): Panatta, Legend, Atlantis, Hoist, Gymleco

- 423 Geräte mit Muskelfokus, Startpaket mit 7.217 Maschinen; die Bilder kommen als Nachtrag.
- Eat and Drink Expansion Pack mit prepmymeal (87 Gerichte); prepmymeal-Einträge fehlen dafür in der Open-Food-Facts-Liste.

## 1.400.2 (31.12.2026): Einheit zeigt dieselben Übungen wie die Liste

- Befund des Nutzers 16:34: Liste 5 Übungen, geöffnete Einheit 4. Die Handy-Kopie einer Einheit wurde nie mit dem PC-Stand abgeglichen; die
  Liste zählte beide Stände zusammen, die Ansicht nur die Handy-Kopie.
- `core.mergePcWorkouts` (Aufruf in `refreshCatalog`): je Übung und Satz gilt der neuere Stand, Übungen vom PC kommen dazu, am Handy danach
  Entferntes bleibt weg – dieselben Regeln wie der Abgleich am PC. Eine laufende Bearbeitung bleibt unberührt.
- `pcdb.makeDb`: Einheiten vom Handy zählen genau mit ihren eigenen Übungen und Sätzen.
- Ansicht der Einheit: „Am Handy entfernt, am PC noch vorhanden“ mit „Zurückholen“ (`restore-exercise`).
- Löschvermerke vom PC für Übungen, Sätze und Gym-Maschinen bleiben im Handy-Katalog (ab der nächsten geladenen Datei).

## 1.401.0 (31.12.2026, PC 1.0.507): Magazin „Muskeln – Motor des Lebens“

- iCoach.Me → Magazin, Longevity, 7 Seiten. Titelbild `icoach/magazin/muskeln-motor-des-lebens.jpg`, PDF unter `media/icoach/magazin/`.

## 1.402.0 (31.12.2026, PC 1.0.508): Doppelte Einträge zusammenführen

- Herstellerpakete nennen unter `merged` frühere, doppelte Einträge. `vendor.js` führt am Handy angelegte zusammen (Mahlzeiten, Rezepte, Pläne,
  Einnahmen, Stacks, Strichcodes ziehen um); Einträge vom PC führt der PC zusammen. Vorschau und Meldung nennen die Zahl.
- `itemmerge.js`: Vom PC zusammengeführte Einträge (`vereint.*` in den Einstellungen) werden beim Laden der PC-Datei umgestellt.
- `machinesync.js` `MERGED_MACHINES`: 30 doppelte Maschinen (DHZ, Teca); Übungen und Gym-Einträge ziehen um.
- Ablaufprüfung: „Herstellerpaket führt doppelte Einträge zusammen“ (`scripts/tools/funktion/ablaeufe.mjs`).

## 1.402.1 (31.12.2026, PC 1.0.509): Nap zählt in der Tagesaussage

- `connections.js` `verdictData`: Schlaf und Erholungswert mit den Nickerchen des Tages, der Morgenwert steht dabei.

## 1.403.0 (31.12.2026): Durch die Maschinenbilder blättern

Wunsch des Nutzers 31.12.2026 21:33 (Aufnahme). Bild in der Maschinendatenbank angetippt: nach rechts wischen = nächste, nach links = vorige
Maschine der Auswahl (Suche, Filter, Sortierung), nur Maschinen mit Bild; auch in den Listen unter „Meine Gyms“. ‹ › und Pfeiltasten gehen auch.
Mehrere Bilder einer Maschine: Bild antippen. Nach dem Schließen steht die Liste bei der zuletzt gezeigten Maschine. Achtung: In den Details
einer Maschine ist es seit 1.217.0 umgekehrt (nach links = nächste).

## 1.403.1 (31.12.2026): Training im Tagesverlauf mit der eingetragenen Dauer

Nutrition → Tagesverlauf und Herzfrequenz der Einheit nehmen Beginn und Dauer aus Training; die Stoppuhr (Start bis Abschluss) zählt
nur, wenn nichts eingetragen ist.

## 1.404.0 (01.01.2027, PC 1.0.512): Magazin „Stoffwechsel – kleine Hebel“

- iCoach.Me → Magazin, Gesundheit & Werte, 17 Seiten. Titelbild `icoach/magazin/stoffwechsel-kleine-hebel.jpg`, PDF unter `media/icoach/magazin/`.

## 1.405.0 (01.01.2027, PC 1.0.513): Ultima Edition Band 9

- Ask iCoach.me lädt `icoach/icoachme-faq-ultima9.json` (157 Fragen), Downloads zeigt Band 9 (PDF unter `media/icoach/books/`). Beides legt Skript 65 beim Hochladen ab.

## 1.406.0 (01.01.2027, PC 1.0.514): Evolve-Modul „Stoffwechsel“

- Evolve: Modul „Stoffwechsel“ und Kacheln für sieben Module, die bisher nur über die Suche erreichbar waren (`COACH_MODULES`).

## 1.407.0 (01.01.2027, PC 1.0.515): Magazin „Leverage – Die Kraft des Hebels“

- iCoach.Me → Magazin, Training, 10 Seiten. Titelbild `icoach/magazin/leverage-kraft-des-hebels.jpg`, PDF unter `media/icoach/magazin/`.

## 1.408.0 (01.01.2027, PC 1.0.516): Umstände der Blutabnahme, hs-CRP aus zwei Messungen

- Health → Blutabnahmen: unter den Werten „Umstände der Abnahme“ (`circumstancesHtml` in `health.js`, Rechnung `domain/labCircumstances.ts`) aus den vorhandenen Einträgen.
- Body → Longevity, Gesamtbild: hs-CRP wird erst ab zwei verwertbaren Messungen eingeordnet, dann mit deren Mittel.

## 1.409.0 (01.01.2027): Auffangnetz gegen Datenverlust und stumme Fehler

- `store.js`: Das iPhone kann die Verbindung zum Gerätespeicher im Hintergrund schließen (WebKit 197050, 273827). Die App verbindet sich jetzt neu und wiederholt den Vorgang; ein älteres Schreiben überschreibt nie ein neueres. Voller Speicher (`onabort`) wird gemeldet statt ewig zu warten.
- `safeguard.js` (neu): rote Leiste „Noch nicht gespeichert“ mit Wiederholung alle 5 s und Knopf, Notkopie in `localStorage` (`jsp-notkopie`, ohne Katalog), die der nächste Start zurückholt; Seite mit Ausweg, wenn eine Ansicht nicht gezeichnet werden kann; Fehlerprotokoll unter Settings → Weiteres (höchstens 20, nur auf dem Gerät).
- Drei feste Abläufe in `scripts/tools/funktion/ablaeufe.mjs`; `FUNKTION_MOBILE=<Ordner>` prüft einen anderen App-Ordner.
- Tempo und Wege (Meldungen 01.01.2027): neue Seiten werden einmal statt zweimal gezeichnet (`settlePlace`), Insights berechnet nur Karten des gewählten Bereichs, „Datenqualität · Details“ springt zur Karte, Energieverbrauch führt zur Tagessumme. Die Tagesaussage nennt „Gebremst durch“ nur, was keine rote Ampelzeile zeigt. Drei weitere feste Abläufe.

## 1.410.0 (01.01.2027, PC 1.0.518): Karten über Blöcke hinweg, Muskelkater am Körper, Gerät oder Übung

- Bereiche anordnen: jede Karte lässt sich an jede Stelle der Seite ziehen, auch aus einem anderen Block (`startArranger`, `domain/cardLayout.ts`); ein gestrichelter Rahmen zeigt das Ziel.
- Muskelkater je Region: Muskel am Körper antippen (`sorenessmap.js`).
- Datenbank → eigene Maschinen: „Gerät oder Übung?“ (`ownexercises.js`, `releaseMachines` in `trainingdata.js`).
- Mikrobiom: Kacheln „So holst du mehr Punkte“, Ballaststoffe des Tages mit Link; Nap-Link → Erfassen · Sleep.
- 36 ältere Technogym-Geräte, Startpaket mit 7.223 Maschinen; die Bilder kommen als Nachtrag.
- NEAT: Training und Nickerchen gehen von der Zeit zum Verteilen ab (`awakeBarHtml`), Nickerchen als Zeile bei den Tätigkeiten; RPE-Grafik unter den Sätzen.
- Trainingskalender: geplante Termine am Griff auf einen anderen Tag ziehen (`plancalendar.js` `moveEntry`).

## 1.410.1 (01.01.2027, PC 1.0.519): Tee zählt nicht als Obst und Gemüse

- Gemeinsame Regel `D.veg800.vegItems` und `isTeaFood` (pcdomain); Ablauf „Obst & Gemüse: Tee zählt nicht“.

## 1.411.0 (01.01.2027, PC 1.0.520): Schema ab einem gewählten Tag

- Kalender der Pläne → Schema übernehmen: „Erkennen ab … bis“ (`schemeRangeHtml`, Regel `schemeFromRange`).

## 1.412.0 (02.01.2027, PC 1.0.521): Star Trac, Flex Fitness, Freemotion, Strive

- 119 neue Kraftgeräte, Startpaket mit 7.342 Maschinen; 15 vorhandene Geräte mit Nummer und Herstellerangaben. Die Bilder kommen als Nachtrag.

## 1.412.1 (02.01.2027): Herstellerbilder zuerst

- 15 zusammengeführte Maschinen zeigen das Herstellerbild als Hauptbild (Nachtrag zum Bilderpaket); zwei Flex-Geräte im Startpaket berichtigt.

## 1.413.0 (02.01.2027, PC 1.0.522): Eingelesene Waagenwerte werden gespeichert

- Werte nachtragen → Upload speichert sofort (`quickFillUpload`, Regel `D.scaleFill.planScaleFill`); vorher blieben die Werte ungespeichert in den Feldern.

## 1.414.0 (02.01.2027, PC 1.0.523): Messblatt in „Werte erfassen“

- Zeilen „Messwert | Zuletzt | Neu | Änderung“; letzter Wert und Änderung erst nach der Eingabe, auch bei Griffkraft und „Werte nachtragen“.
- „… auswerten →“ am Ende jedes Bereichs öffnet das Dashboard nur mit diesem Bereich; „Zurück zum Erfassen“ führt wieder hin.
- „… – letzte Werte“ steht jetzt unter Auswerten → Verlauf (wie am PC). Werte immer mit allen Nachkommastellen.
- Abläufe „Werte erfassen …“ und „Ausrichtung …“ in `scripts/tools/funktion/ablaeufe.mjs`.

## 1.415.0 (02.01.2027, PC 1.0.524): Datenqualität ohne den laufenden Tag

- „Tag unvollständig erfasst?“ erst ab dem Folgetag (`domain/dataQuality.ts`, wie am PC).

## 1.416.0 (02.01.2027, PC 1.0.525): Handlungsbedarf verständlicher

- Insights → Handlungsbedarf als Karten mit Satz, Hauptzahl, Messband und Schritten; Werte und Fundstellen zugeklappt unter „Warum?“ (wie am PC).
- Krafterhalt in der Diät nennt Fett, Magermasse und Wasser laut Waage; knapp über 1 % und überwiegend Wasser ist nur ein Hinweis.
- Muskelerholung: Angabe in einer Zeile, Balken darunter.

## 1.417.0 (02.01.2027, PC 1.0.526): Auswertungen im Wochenblick, Schrittziel als Referenz

- Insights, Sleep, Recovery, Training → Auswertung und Health → Blutwerte im Wochenblick (`weekboard.js`, Regeln `domain/weekBoard.ts`, `weekBoards.ts`, `labBoard.ts`): sechs Kacheln, Verlauf über acht Wochen, Zeilen und Knöpfe öffnen die bisherigen Karten. Karten werden erst beim Öffnen berechnet (Funktion statt HTML).
- Schritte werden am Tagesschrittziel gemessen (`domain/stepsGoal.ts`, `cardiosteps.js`): weniger als vorher, aber über dem Ziel ist ein Hinweis unter „Handlungsbedarf“.
