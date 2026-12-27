/* Gebärden-Kurs (Deutsche Gebärdensprache, DGS): Einheiten wie bei einem Sprachkurs.
   Jedes Wort braucht ein frei lizenziertes Video in src/data/signs.js (scripts/fetch-signs.mjs).
   Bild: Emoji, "img:<Sticker-ID>", "num" (Ziffer) oder "color:<hex>". */
export const SIGN_UNITS = [
  { id: "g1", t: "Hallo!", i: "👋", words: [["Hallo", "👋"], ["Danke", "🙏"], ["Bitte", "🤲"], ["Ja", "👍"], ["Nein", "👎"]] },
  { id: "g2", t: "Familie", i: "👪", words: [["Mama", "👩"], ["Papa", "👨"], ["Oma", "👵"], ["Opa", "👴"], ["Kind", "🧒"], ["Bruder", "👦"], ["Schwester", "👧"], ["Familie", "👪"]] },
  { id: "g4", t: "Farben", i: "🎨", words: [["rot", "color:#E53935"], ["blau", "color:#1E63C8"], ["gelb", "color:#FDD835"], ["grün", "color:#43A047"]] },
  { id: "g5", t: "Bauernhof", i: "🐄", words: [["Hund", "img:l_hund"], ["Pferd", "img:s_pferd"], ["Kuh", "img:s_kuh"], ["Schwein", "img:s_schwein"], ["Ente", "img:s_ente"], ["Schaf", "🐑"], ["Maus", "img:l_maus"], ["Fisch", "img:l_fisch"]] },
  { id: "g6", t: "Zoo", i: "🦒", words: [["Affe", "🐒"], ["Elefant", "img:l_elefant"], ["Tiger", "img:l_tiger"], ["Pinguin", "🐧"], ["Giraffe", "img:l_giraffe"], ["Zebra", "img:l_zebra"], ["Schnecke", "🐌"]] },
  { id: "g7", t: "Essen und Trinken", i: "🍎", words: [["Apfel", "img:l_apfel"], ["Banane", "🍌"], ["Orange", "🍊"], ["Erdbeere", "🍓"], ["Gurke", "🥒"], ["Ei", "🥚"], ["Milch", "🥛"], ["Wasser", "💧"], ["Hunger", "😋"]] },
  { id: "g8", t: "Mein Tag", i: "🏫", words: [["Kindergarten", "🧸"], ["Schule", "🏫"], ["malen", "🖍️"], ["rechnen", "➕"], ["helfen", "🤝"], ["warten", "⏳"], ["Toilette", "🚽"], ["fertig", "✅"]] },
  { id: "g9", t: "Wie geht's?", i: "😊", words: [["gut", "👌"], ["froh", "😊"], ["Name", "📛"], ["wer", "❓"], ["wo", "📍"], ["wie", "🤔"]] },
  { id: "g10", t: "Draußen", i: "☀️", words: [["Sonne", "img:l_sonne"], ["Mond", "🌙"], ["Blume", "img:e_blume"], ["Auto", "img:e_auto"], ["Zug", "🚆"]] },
];
