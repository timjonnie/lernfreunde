# Fahrplan Lernfreunde

Ziel: ein fertiges Produkt, das jede Familie, Schule oder Förderstelle nutzen kann –
im Web und als App im App Store und bei Google Play.

## Phase 1 – Sauberes Projekt und Hosting ✅
- Eine 1,3-MB-HTML-Datei zerlegt in Code, Gestaltung, Bilder und Töne
- Schriften selbst ausgeliefert statt von Google (DSGVO)
- Automatische Veröffentlichung auf GitHub Pages, Netlify entfällt

## Phase 2 – Stimme (läuft)
- ✅ Skript + GitHub-Workflow „Stimmen erzeugen“: erzeugt fehlende Clips mit Juna,
  so viele das Guthaben erlaubt, und macht beim nächsten Lauf weiter
- ⏳ Clips mit Free-Credits erzeugen (nur zum Entwickeln; vor dem Verkauf mit
  bezahltem Tarif neu erzeugen – Free-Clips sind nicht kommerziell lizenziert)
- Heute sind nur 20 Sätze aufgenommen; alles andere spricht die Gerätestimme
  (klingt je nach Gerät sehr unterschiedlich).
- Alle benötigten Texte aufnehmen (die App kennt ihre Liste selbst: `voiceInventory()`,
  rund 400 Einträge: Sätze, Zahlen 0–100, Buchstaben, Silben, Wörter).
- Ganze Sätze aufnehmen statt Satzbausteine aneinanderzureihen – klingt natürlicher.
- ✅ Buchstaben als **Laut** sprechen („mmm“) statt mit dem Buchstabennamen („em“) –
  wichtig für das Lesenlernen nach Anlaut-Methode. Schalter im Erwachsenenbereich.
  Laut-Tabelle in `src/content.js` (`LAUT`); nach den ersten Aufnahmen anhören und nachschärfen,
  besonders die kurzen Laute B, D, G, K, P, T.

## Phase 3 – Gestaltung und Bedienung (UI/UX) (läuft)
- ✅ Tim-Kipper-CI: App-Icon, Favicon, Farben (Nachtblau, Buntstift-Orange), Schrift Lexend
- ✅ Maskottchen: der Dino aus „Mal mit mir!“ in CI-Farben – Startseite, Ergebnis-Bildschirm, als Ausmalbild
- ✅ Neue Startseite: Wortmarke, Dino mit Sprechblase, Kinder-Karten mit Sternen und „Weiter bei …“
- ✅ Sticker-Album: 31 Sticker aus den Malbüchern für geschaffte Lektionen, fertige Bilder und Bastelarbeiten
- ✅ Erwachsenenbereich mit Reitern (Lernstand, Einstellungen, Drucken & Bücher); Lernstand pro
  Buchstabe, Silbe, Zahlenbereich, Rechenart und Wort – „sitzt / fast / übt noch“, Liste „Übt noch“
- ✅ Kinderleichte Navigation: „Was machen wir heute?“ mit vier großen Bilder-Kacheln und
  großem Weiter-Knopf direkt zur nächsten Übung; Lektionen als Kacheln; einheitliche Kopfleiste;
  Hinweise für Erwachsene nur noch im Erwachsenenbereich
- ✅ App-Icon mit dem Dino (auch maskierbar für Android)
- ✅ Offline nutzbar und installierbar (Service Worker über vite-plugin-pwa, Manifest, Icons)

## Phase 4 – Inhalte vervollständigen
- ✅ Lesen: neue Lektionen J V C, X Y Q und SCH EI AU – mit Motiven aus „Malen und lernen“
  (Chamäleon, Jacke, Vogel, Xylofon, Yak, Qualle) als Bilder, Ausmalbilder und Sticker
- ✅ Anlaut korrigiert: Auto, Eis, Ei gehören zu AU/EI statt A/E
- ✅ Kapitel „Sätze“: 2 Lektionen mit 12 Sätzen – Sätze lesen (Wort für Wort vorgelesen), Satz und Bild, Lückensatz
- Lesen: Ä, Ö, Ü, ß, EU, CH, PF im Wort
- ✅ Rechnen: Plus/Minus mit Zehnerübergang (erst bis 10 auffüllen), Rechnen mit Zehnern,
  Plus und Minus bis 100 (Zehner und Einer getrennt), Einmaleins 2/5/10 und alle Reihen (Gruppen-Punktefeld)
- Weitere Ausmalbilder und Bastelideen aus den Büchern

## Phase 5 – Konten und Datenbank (läuft)
- ✅ Firebase (Frankfurt): Konten für Eltern bzw. Lehrkräfte mit E-Mail und Passwort, Kinder ohne Konto
- ✅ Abgleich von Profilen, Einstellungen, Lernstand und Stickern; offline nutzbar, Zusammenführen ohne Datenverlust
- ✅ Profile vom Gerät ins Konto übernehmen, Abmelden entfernt sie vom Gerät, Konto und alle Daten löschen
- ✅ Sicherheitsregeln mit Tests im Emulator, automatisches Einspielen per GitHub-Workflow
- ✅ Entwürfe Datenschutzerklärung und Impressum (Platzhalter für Anschrift und E-Mail)
- Später: Klassen mit mehreren Lehrkräften, Anmeldung per E-Mail-Link

## Gebärden (DGS)
- ✅ Bereich „Gebärden“ wie ein Sprachkurs: 9 Einheiten mit 60 Gebärden, Lernpfad, Tages-Serie und Tagesziel
- ✅ Je Einheit: Kennenlernen (auch Zeitlupe), „Was bedeutet das?“, „Welche Gebärde?“; Sterne, Sticker, Lernstand, Konto-Abgleich
- ✅ Gebärde neben dem Wort in den Lese-Übungen (abschaltbar)
- ✅ Nur Videos mit kommerziell nutzbarer Lizenz (SignDict.org, CC BY-SA / CC BY), Quellen in der App und im Impressum
- Offen: Zahlen 1–10, Fingeralphabet und Alltagsgebärden wie essen, trinken, schlafen, spielen – dafür gibt es bei
  SignDict nur Videos mit „nicht kommerziell“ (CC BY-NC-SA, z. B. gebaerdenlernen.de, GebLex). Möglich: Nutzungsrecht
  bei den Urhebern anfragen oder eigene Videos mit einer gehörlosen Gebärdensprachlerin aufnehmen

## Phase 6 – App-Stores (läuft)
- ✅ Capacitor: Android- und iOS-Projekt (`de.timkipper.lernfreunde`), Icons und Startbildschirm mit dem Dino
- ✅ App-Anpassungen: Gerätestimme als Ersatz, Android-Zurück-Taste, kein Drucken, Anmeldung für iOS
- ✅ Workflow baut Test-APK und signiertes Play-Bundle; iOS-Prüfbau von Hand
- Anleitung und Store-Texte: [docs/STORES.md](STORES.md)
- Offen: Upload-Schlüssel, Store-Einträge, Screenshots, Tests über das Konto des Papas
