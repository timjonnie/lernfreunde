/* Lerninhalte: Wörter, Lektionen, Spiele, Farben. Reine Daten – ohne Browser nutzbar (auch für Skripte). */
import { SIGN_UNITS } from "./sign-course.js";
import { SIGNS } from "./data/signs.js";
/* Wörter zum Anlaut: [Wort, Bild] – Bild ist ein Emoji oder "img:<Sticker-ID>" (Motiv aus den Malbüchern);
   bei Lauten aus mehreren Buchstaben (SCH, EI, AU) steht der Laut als drittes Feld */
export const WORDS=[
 ["Maus","🐭"],["Mond","🌙"],["Melone","🍉"],["Apfel","🍎"],["Affe","🐒"],["Ananas","🍍"],["Ameise","🐜"],
 ["Oma","👵"],["Ohr","👂"],["Orange","🍊"],["Oktopus","🐙"],
 ["Löwe","🦁"],["Löffel","🥄"],["Igel","🦔"],["Insel","🏝️"],["Ente","🦆"],["Erdbeere","🍓"],["Elefant","🐘"],
 ["Uhr","⏰"],["Uhu","🦉"],["Ufo","🛸"],["Nase","👃"],["Nuss","🥜"],["Rakete","🚀"],["Rose","🌹"],["Rad","🚲"],
 ["Sonne","☀️"],["Socke","🧦"],["Tomate","🍅"],["Tiger","🐅"],["Tasse","☕"],["Hund","🐕"],["Haus","🏠"],["Hut","🎩"],
 ["Ball","⚽"],["Banane","🍌"],["Baum","🌳"],["Fisch","🐟"],["Feuer","🔥"],["Fuchs","🦊"],["Katze","🐈"],["Kuh","🐄"],["Kerze","🕯️"],
 ["Pilz","🍄"],["Pinguin","🐧"],["Dino","🦕"],["Daumen","👍"],["Giraffe","🦒"],["Gurke","🥒"],["Wal","🐋"],["Wolke","☁️"],
 ["Zug","🚆"],["Zitrone","🍋"],["Zebra","🦓"],
 ["Jacke","img:l_jacke"],["Jo-Jo","🪀"],["Vogel","img:l_vogel"],["Vulkan","🌋"],["Clown","🤡"],["Chamäleon","img:l_chamaeleon"],
 ["Xylofon","img:l_xylofon"],["Yak","img:l_yak"],["Yoga","🧘"],["Qualle","img:l_qualle"],["Quadrat","🟥"],
 ["Schaf","🐑","SCH"],["Schuh","👟","SCH"],["Schere","✂️","SCH"],["Schnecke","🐌","SCH"],
 ["Eis","🍦","EI"],["Ei","🥚","EI"],["Eimer","🪣","EI"],["Auto","🚗","AU"],["Auge","👁️","AU"]
].map(([w,e,l])=>({w,e,l:l||w[0].toUpperCase()}));
export const LETTERS=[...new Set(WORDS.map(x=>x.l))];
/* Lektionen in Fibel-Reihenfolge: erst gut hörbare, dehnbare Laute, dann Stopplaute */
export const LESSONS=[
 {id:"l1",t:"Erste Laute",ls:["M","A","O"]},
 {id:"l2",t:"Neue Laute",ls:["L","I","E"]},
 {id:"l3",t:"Weiter geht's",ls:["U","N","R"]},
 {id:"l4",t:"Zischen und Hauchen",ls:["S","T","H"]},
 {id:"l5",t:"Kurze Laute",ls:["B","F","K"]},
 {id:"l6",t:"Die letzten Buchstaben",ls:["P","D","G","W","Z"]},
 {id:"l8",t:"Neue Buchstaben",ls:["J","V","C"]},
 {id:"l9",t:"Seltene Buchstaben",ls:["X","Y","Q"]},
 {id:"l10",t:"Zwei Buchstaben, ein Laut",ls:["SCH","EI","AU"]},
 {id:"l7",t:"Buchstaben wiederholen",ls:LETTERS.slice(),review:true},
 /* Silben: zuerst offene Silben (Konsonant + Vokal), dann ganze Wörter in Silben, zum Schluss lange Wörter */
 {id:"s1",t:"Silben mit M und L",syl:true,cv:true,show:"MA LI",sylls:["MA","MO","MI","ME","LA","LO","LI","LE"],
  words:[["O-ma","👵"],["La-ma","🦙"],["Li-mo","🥤"],["Ma-ma","👩"],["Me-lo-ne","🍉"]]},
 {id:"s2",t:"Silben mit N und R",syl:true,cv:true,show:"NA RO",sylls:["NA","NO","NI","NE","RA","RO","RI","RE"],
  words:[["Na-se","👃"],["Ro-se","🌹"],["Ra-ke-te","🚀"],["Ba-na-ne","🍌"],["Ro-bo-ter","🤖"]]},
 {id:"s3",t:"Silben mit S und T",syl:true,cv:true,show:"SO TA",sylls:["SA","SO","SI","SE","TA","TO","TI","TE"],
  words:[["So-fa","🛋️"],["To-ma-te","🍅"],["Tas-se","☕"],["Son-ne","☀️"],["Ti-ger","🐅"],["Sa-lat","🥗"]]},
 {id:"s4",t:"Silben mit B, F und K",syl:true,cv:true,show:"KI FO",sylls:["BA","BI","BE","FA","FO","KA","KO","KI"],
  words:[["Ki-wi","🥝"],["Ka-mel","🐪"],["Fo-to","📷"],["Ka-rot-te","🥕"],["Bie-ne","🐝"]]},
 {id:"s5",t:"Lange Wörter",syl:true,show:"GI·RAF·FE",
  words:[["Gi-raf-fe","🦒"],["Pin-gu-in","🐧"],["E-le-fant","🐘"],["Zi-tro-ne","🍋"],["Ok-to-pus","🐙"],["Ba-na-ne","🍌"]]},
 /* Zahlen: Menge (Zehnerfeld bzw. Zehnerstangen), Zahlwort und Ziffer verbinden */
 /* Sätze: kurze Sätze aus bekannten Wörtern; das Wort in [ ] ist die Lücke beim Lückensatz */
 {id:"t1",t:"Erste Sätze",sent:true,show:"Oma hat Eis.",games:["satzlesen","satzbild","luecke"],items:[
  {t:"Oma hat [Eis].",e:"👵🍦"},{t:"Die [Maus] ist im Haus.",e:"🐭🏠"},{t:"Mama liest ein [Buch].",e:"👩📖"},
  {t:"Das [Lama] trinkt Limo.",e:"🦙🥤"},{t:"Der [Hund] schläft.",e:"🐕💤"},{t:"Die [Sonne] scheint.",e:"☀️😎"}]},
 {id:"t2",t:"Mehr Sätze",sent:true,show:"Tim malt einen Dino.",games:["satzlesen","satzbild","luecke"],items:[
  {t:"Der Fisch schwimmt im [Wasser].",e:"🐟🌊"},{t:"Tim malt einen [Dino].",e:"🖍️🦕"},{t:"Das Auto ist [rot].",e:"🚗"},
  {t:"Die Katze spielt mit dem [Ball].",e:"🐈⚽"},{t:"Der Vogel sitzt auf dem [Baum].",e:"🐦🌳"},{t:"Im Winter ist es [kalt].",e:"⛄❄️"}]},
 {id:"z1",t:"Zahlen bis 10",num:true,show:"0 – 10",range:[0,10],pages:[0,1,2,3,4,5,6,7,8,9,10],games:["zentdecken","wieviele","zhoeren"]},
 {id:"z2",t:"Zahlen bis 20",num:true,show:"10 – 20",range:[10,20],pages:[10,11,12,13,14,15,16,17,18,19,20],games:["zentdecken","wieviele","zhoeren"]},
 {id:"z3",t:"Zahlen bis 50",num:true,show:"20 – 50",range:[20,50],pages:[20,23,30,34,40,46,50],games:["zentdecken","wieviele","zhoeren"]},
 {id:"z4",t:"Zahlen bis 100",num:true,show:"50 – 100",range:[50,100],pages:[50,57,60,70,72,80,90,95,100],games:["zentdecken","wieviele","zhoeren"]},
 /* Rechnen: erst mit Bildern, dann ohne; bei Fehlern wird der Rechenweg erklärt. Bis 20 ohne Zehnerübergang */
 {id:"r1",t:"Plus bis 5",calc:true,show:"2 + 3",op:"+",max:5,games:["sogehts","bildrechnen","rechnen"]},
 {id:"r2",t:"Plus bis 10",calc:true,show:"4 + 5",op:"+",max:10,games:["sogehts","bildrechnen","rechnen"]},
 {id:"r3",t:"Minus bis 10",calc:true,show:"7 − 3",op:"-",max:10,games:["sogehts","bildrechnen","rechnen"]},
 {id:"r4",t:"Plus bis 20",calc:true,show:"13 + 4",op:"+",max:20,teen:true,games:["sogehts","bildrechnen","rechnen"]},
 {id:"r5",t:"Minus bis 20",calc:true,show:"17 − 5",op:"-",max:20,teen:true,games:["sogehts","bildrechnen","rechnen"]},
 /* Zehnerübergang: erst bis 10 auffüllen bzw. bis 10 zurück, dann der Rest */
 {id:"r6",t:"Plus mit Zehnerübergang",calc:true,show:"8 + 5",op:"+",kind:"cross",games:["sogehts","bildrechnen","rechnen"]},
 {id:"r7",t:"Minus mit Zehnerübergang",calc:true,show:"13 − 5",op:"-",kind:"cross",games:["sogehts","bildrechnen","rechnen"]},
 /* bis 100: erst glatte Zehner, dann Zehner und Einer getrennt rechnen */
 {id:"r8",t:"Rechnen mit Zehnern",calc:true,show:"30 + 40",ops:["+","-"],kind:"tens",games:["sogehts","bildrechnen","rechnen"]},
 {id:"r9",t:"Plus und Minus bis 100",calc:true,show:"34 + 5",ops:["+","-"],kind:"h",games:["sogehts","bildrechnen","rechnen"]},
 /* Einmaleins: erst die Kernreihen, dann alle; Mal als Gruppen mit gleich vielen */
 {id:"r10",t:"Einmaleins: 2, 5 und 10",calc:true,show:"3 · 5",op:"·",kind:"mul",facs:[2,5,10],games:["sogehts","bildrechnen","rechnen"]},
 {id:"r11",t:"Einmaleins: alle Reihen",calc:true,show:"7 · 8",op:"·",kind:"mul",facs:[2,3,4,5,6,7,8,9,10],games:["sogehts","bildrechnen","rechnen"]},
];
LESSONS.forEach(x=>{if(!x.syl)return;x.words=x.words.map(([s,e])=>({segs:s.split("-"),w:s.replace(/-/g,""),e}));
 if(!x.cv)x.sylls=[...new Set(x.words.flatMap(w=>w.segs.map(s=>s.toUpperCase())))];
 x.games=["silben","hoeren","bauen"]});
/* Gebärden-Kurs (DGS): Einheiten mit Videos; Wörter ohne frei lizenziertes Video fallen weg */
LESSONS.push(...SIGN_UNITS.map(u=>({id:u.id,t:u.t,sign:true,icon:u.i,show:u.i,games:["kennen","deuten","zeigen"],
 words:u.words.filter(([w])=>SIGNS[w]).map(([w,e])=>({w,e}))})).filter(u=>u.words.length>=3));
LESSONS.forEach(x=>{if(!x.games)x.games=["entdecken","anlaut","wortbild"]});
export const GAMES={
 kennen:{t:"Gebärden kennenlernen",d:"Gebärde ansehen, auch in Zeitlupe"},
 deuten:{t:"Was bedeutet das?",d:"Gebärde ansehen und das passende Bild finden"},
 zeigen:{t:"Welche Gebärde?",d:"Zum Wort die passende Gebärde finden"},
 satzlesen:{t:"Sätze lesen",d:"Sätze ansehen, hören und mitlesen"},
 satzbild:{t:"Satz und Bild",d:"Den Satz lesen und das passende Bild finden"},
 luecke:{t:"Lückensatz",d:"Welches Wort fehlt im Satz?"},
 entdecken:{t:"Buchstaben entdecken",d:"Buchstabe, Bild und Wort ansehen und hören"},
 anlaut:{t:"Anlaut finden",d:"Womit fängt das Wort an?"},
 wortbild:{t:"Wort und Bild",d:"Das Wort lesen und das passende Bild finden"},
 silben:{t:"Silben entdecken",d:"Silben und Wörter ansehen und hören"},
 hoeren:{t:"Silbe hören",d:"Welche Silbe hörst du?"},
 bauen:{t:"Wörter bauen",d:"Setze das Wort aus Silben zusammen"},
 zentdecken:{t:"Zahlen entdecken",d:"Zahl, Menge und Name kennenlernen"},
 wieviele:{t:"Wie viele?",d:"Die Menge ansehen und die Zahl finden"},
 zhoeren:{t:"Zahl hören",d:"Welche Zahl hörst du?"},
 sogehts:{t:"So geht's",d:"Der Rechenweg Schritt für Schritt erklärt"},
 bildrechnen:{t:"Rechnen mit Bildern",d:"Punkte ansehen und das Ergebnis finden"},
 rechnen:{t:"Rechnen",d:"Aufgaben lösen – bei Fehlern gibt es eine Erklärung"}
};
export const PRAISE=["Ja, richtig!","Super!","Toll gemacht!","Genau!","Prima!"];
export const ROUND=5;
export const COLORS=[["Rot","#E53935"],["Orange","#FB8C00"],["Gelb","#FDD835"],["Grün","#43A047"],["Hellblau","#4FC3F7"],["Blau","#1E63C8"],["Lila","#8E44AD"],["Rosa","#F48FB1"],["Braun","#8D5A3B"],["Weiß","#FFFFFF"]];
export const TOOL_NAME={schere:"Schere",stift:"Stifte",kleber:"Kleber",bogen:"Bastelbogen",haken:"Fertig"};
/* Buchstaben als Laut sprechen (Anlaut-Methode): „mmm wie Maus“ statt „em wie Maus“.
   Schreibweise so gewählt, dass Sprachausgaben den Laut statt des Buchstabennamens sprechen.
   Klingt ein Laut falsch: hier anpassen, den Clip in public/assets/voice löschen, „Stimmen erzeugen“ neu starten. */
export const LAUT={A:"aaa",E:"eee",I:"iii",O:"ooo",U:"uuu",M:"mmmm",N:"nnnn",L:"llll",R:"rrrr",S:"ssss",F:"ffff",W:"wwww",H:"hhh",Z:"tsss",
 B:"bö",D:"dö",G:"gö",K:"kö",P:"pö",T:"tö",
 J:"jjj",V:"ffff",C:"kö",X:"ks",Y:"jjj",Q:"kwö",SCH:"schhh",EI:"ei",AU:"au"};
/* Was gesprochen wird, wenn ein Buchstabe vorkommt – je nach Einstellung Laut oder Buchstabenname */
export const sayL=(l,laut=true)=>laut&&LAUT[l]?LAUT[l]:l;
/* Satz ohne Lücken-Markierung, Lückenwort */
export const sentText=x=>x.t.replace(/[\[\]]/g,"");
export const gapWord=x=>x.t.match(/\[(.+?)\]/)[1];
