import "./styles.css";
import "@fontsource/andika/400.css";
import "@fontsource/andika/700.css";
import "@fontsource/atkinson-hyperlegible/400.css";
import "@fontsource/atkinson-hyperlegible/700.css";
import "@fontsource/lexend/300.css";
import "@fontsource/lexend/400.css";
import "@fontsource/lexend/700.css";
import { VOICE as VOICE_CLIPS } from "./data/voice.js";
import { MOTIFS as MOTIF_LIST } from "./data/motifs.js";
import { CRAFTS } from "./data/crafts.js";
import { SIGNS } from "./data/signs.js";
import { Capacitor } from "@capacitor/core";
import { TextToSpeech } from "@capacitor-community/text-to-speech";
import { App as NativeApp } from "@capacitor/app";
import { WORDS, LETTERS, LESSONS, GAMES, PRAISE, ROUND, COLORS, TOOL_NAME, sayL, sentText, gapWord } from "./content.js";
import { normT } from "./voice-inventory.js";

/* Zeigt einen Hinweis statt einer leeren Seite, falls beim Start etwas schiefgeht */
window.addEventListener("error",e=>{const a=document.getElementById("app");if(a&&!a.children.length)a.innerHTML='<div style="padding:24px;font:18px/1.5 system-ui,sans-serif"><h1 style="font-size:1.4em">Lernfreunde konnte nicht starten</h1><p>Bitte die Seite neu laden oder einen aktuellen Browser verwenden.</p><p style="opacity:.7;font-size:.85em">Technischer Hinweis: '+String(e.message||e.error||"Unbekannter Fehler").replace(/[<>&]/g,"")+'</p></div>'});
/* ---------- Inhalte ---------- */
const learned=L=>{const i=LESSONS.indexOf(L);return L.review?LETTERS:[...new Set(LESSONS.slice(0,i+1).flatMap(x=>x.ls||[]))]};
const learnedSylls=L=>{const i=LESSONS.indexOf(L);return [...new Set(LESSONS.slice(0,i+1).flatMap(x=>x.sylls||[]))]};

/* ---------- Speicher ---------- */
const clone=x=>JSON.parse(JSON.stringify(x));
const NATIVE=Capacitor.isNativePlatform();
const DEF={subject:"lesen",name:"",face:"🦊",mode:"touch",scanMs:2000,dwellMs:1500,scanSpeak:true,choices:3,caps:true,laut:true,gebaerden:true,signDays:{},size:"normal",hc:false,calm:false,tts:true,rate:0.9,autoRead:true,sequential:false,prog:{},log:[],paint:{},gallery:[],craft:{},stickers:[],rewarded:{}};
const FACES=["🦊","🐻","🐼","🐸","🦉","🐢","🐙","🦄"];
let S={profiles:[],cur:null};
function load(){try{const r=localStorage.getItem("lernfreunde.v1");if(r)S=JSON.parse(r)}catch(e){}
 if(!S.profiles)S.profiles=[];
 if(!S.seed2){S.profiles=S.profiles.filter(p=>!(p.example&&["p1","p2"].includes(p.id)));const ago=d=>Date.now()-d*864e5;
  S.profiles.unshift(
  {...clone(DEF),id:"p1",name:"Emilia",face:"🦄",example:true,choices:3,
   prog:{l1:{entdecken:1,anlaut:5,wortbild:4},l2:{entdecken:1,anlaut:4,wortbild:3},l3:{entdecken:1}},
   log:[{g:"anlaut",l:"l1",ok:5,n:5,ts:ago(4)},{g:"wortbild",l:"l1",ok:4,n:5,ts:ago(4)},{g:"anlaut",l:"l2",ok:4,n:5,ts:ago(2)},{g:"wortbild",l:"l2",ok:3,n:5,ts:ago(1)}]},
  {...clone(DEF),id:"p2",name:"Tim",face:"🐢",example:true,mode:"scan1",choices:2,size:"gross",calm:true,sequential:true,
   prog:{l1:{entdecken:1,anlaut:3}},log:[{g:"anlaut",l:"l1",ok:3,n:5,ts:ago(1)}]});S.seed2=true;save()}
 S.profiles.forEach(p=>{for(const k in DEF)if(p[k]===undefined)p[k]=clone(DEF[k])})
 if(!S.seed3){const e=S.profiles.find(p=>p.id==="p1"&&p.example);if(e)e.items={"B:M":[4,4,0],"B:A":[5,5,0],"B:O":[3,4,0],"B:L":[3,3,0],"B:I":[2,4,0],"B:E":[4,5,0],"B:U":[1,3,0],"B:N":[1,2,0]};S.seed3=true}
 /* bestehende Profile: für schon geschaffte Lektionen nachträglich Sticker vergeben */
 S.profiles.forEach(p=>{if(p.stickerInit)return;p.stickerInit=true;LESSONS.forEach(x=>{if(doneCount(p,x)===3)giveSticker(p,"l:"+x.id,lessonPrefer(x))})});save()}
function save(){try{localStorage.setItem("lernfreunde.v1",JSON.stringify(S))}catch(e){}cloudPushSoon()}

/* ---------- Konto und Abgleich (Firebase, wird nach dem Start nachgeladen) ---------- */
/* Was ein Profil in der Datenbank speichert; gemalte Bilder (gallery, paint) bleiben auf dem Gerät */
const SYNC_KEYS=["name","face","subject","mode","scanMs","dwellMs","scanSpeak","choices","caps","laut","gebaerden","signDays","size","hc","calm","tts","rate","autoRead","sequential","letters","prog","log","craft","stickers","rewarded","items","stickerInit"];
let CLOUD=null,ACC=null,SYNC="",pushT=null,acctMsg="",acctDelArm=false;const pushed={};
const syncData=p=>{const d={};SYNC_KEYS.forEach(k=>{if(p[k]!==undefined)d[k]=p[k]});return d};
/* Zusammenführen zweier Stände desselben Profils: Fortschritt, Lernstand und Sticker gehen nie verloren,
   bei Einstellungen gewinnt der neuere Stand */
function mergeProfile(a,b){const newer=(b.updated||0)>(a.updated||0),m={};
 SYNC_KEYS.forEach(k=>{m[k]=newer&&b[k]!==undefined?b[k]:a[k]!==undefined?a[k]:b[k]});
 const prog={};new Set([...Object.keys(a.prog||{}),...Object.keys(b.prog||{})]).forEach(l=>{const x=(a.prog||{})[l]||{},y=(b.prog||{})[l]||{};prog[l]={};
  new Set([...Object.keys(x),...Object.keys(y)]).forEach(g=>{prog[l][g]=Math.max(x[g]||0,y[g]||0)})});m.prog=prog;
 const items={...(a.items||{})};Object.entries(b.items||{}).forEach(([k,v])=>{const w=items[k];if(!w||v[1]>w[1]||(v[1]===w[1]&&v[0]>w[0]))items[k]=v});m.items=items;
 m.stickers=[...new Set([...(a.stickers||[]),...(b.stickers||[])])];
 m.rewarded={...(b.rewarded||{}),...(a.rewarded||{})};
 const seen=new Set();m.log=[...(a.log||[]),...(b.log||[])].filter(r=>{const k=r.ts+r.g+r.l;if(seen.has(k))return false;seen.add(k);return true}).sort((x,y)=>x.ts-y.ts).slice(-30);
 const craft={...(b.craft||{})};Object.entries(a.craft||{}).forEach(([k,v])=>{const w=craft[k];craft[k]=w?{i:Math.max(v.i||0,w.i||0),done:!!(v.done||w.done)}:v});m.craft=craft;
 m.stickerInit=!!(a.stickerInit||b.stickerInit);m.updated=Math.max(a.updated||0,b.updated||0);return m}
function cloudPushSoon(){if(!CLOUD||!ACC)return;clearTimeout(pushT);pushT=setTimeout(()=>{if(!ACC||!CLOUD)return;const now=Date.now();
 S.profiles.filter(p=>p.owner===ACC.uid).forEach(p=>{const d=syncData(p),j=JSON.stringify(d);if(pushed[p.id]===j)return;pushed[p.id]=j;p.updated=now;CLOUD.push(p.id,{...d,updated:now})});
 try{localStorage.setItem("lernfreunde.v1",JSON.stringify(S))}catch(e){}},1200)}
/* nur Startseite und Konto-Ansicht neu zeichnen – nie mitten in einer Übung */
function cloudRefresh(){if(document.querySelector(".kids"))home();else if(document.querySelector(".atabs")&&(adultTab==="konto"||adultTab==="stand"))renderAdult()}
function onRemote(changes,removed){if(!ACC)return;
 changes.forEach(({id,data})=>{const local=S.profiles.find(p=>p.id===id);pushed[id]=JSON.stringify(syncData(data));
  if(local)Object.assign(local,mergeProfile(local,data));else S.profiles.push({...clone(DEF),...data,id,owner:ACC.uid})});
 if(removed.length){S.profiles=S.profiles.filter(p=>!(p.owner===ACC.uid&&removed.includes(p.id)));if(S.cur&&!P())S.cur=null}
 save();cloudRefresh()}
function onUser(u){const prev=ACC;ACC=u;Object.keys(pushed).forEach(k=>delete pushed[k]);
 /* Abmelden: Profile dieses Kontos verlassen das Gerät (sie bleiben im Konto gespeichert) */
 if(!u&&prev){S.profiles=S.profiles.filter(p=>p.owner!==prev.uid);if(S.cur&&!P())S.cur=null;save()}
 cloudRefresh()}
const syncText=()=>SYNC==="pending"?"⏳ Wird übertragen …":SYNC==="offline"?"Offline – wird abgeglichen, sobald Internet da ist":"✓ Alles gespeichert";
function onStatus(s){SYNC=s;const el=document.getElementById("syncst");if(el)el.textContent=syncText()}
async function cloudStart(){try{const m=await import("./cloud.js");CLOUD=m.createCloud({onUser,onRemote,onStatus});CLOUD.errText=m.errText}catch(e){CLOUD=null}}
const P=()=>S.profiles.find(p=>p.id===S.cur);

/* Lernstand pro Buchstabe, Silbe, Wort, Zahl und Rechenaufgabe: [richtig beim ersten Versuch, Versuche, zuletzt] */
function track(key,ok){const p=P();if(!p||!key)return;const it=(p.items=p.items||{})[key]=p.items[key]||[0,0,0];it[1]++;if(ok)it[0]++;it[2]=Date.now()}
/* ---------- Sprache ---------- */
/* ---------- Lehrerinnen-Stimme: aufgenommene Clips (ElevenLabs), sonst Sprachausgabe des Geräts ---------- */
const VOICE=VOICE_CLIPS;
let VKEYS=null,VMAX=1;
function voicePlan(text){if(!VKEYS){VKEYS=new Set(Object.keys(VOICE));VKEYS.forEach(k=>{VMAX=Math.max(VMAX,k.split(" ").length)})}
 const tk=normT(text),out=[];let miss=[];
 for(let i=0;i<tk.length;){let hit=false;
  for(let n=Math.min(VMAX,tk.length-i);n>0;n--){const k=tk.slice(i,i+n).join(" ");
   if(VKEYS.has(k)){if(miss.length){out.push({t:miss.join(" ")});miss=[]}out.push({k});i+=n;hit=true;break}}
  if(!hit){miss.push(tk[i]);i++}}
 if(miss.length)out.push({t:miss.join(" ")});return out}
const AU=typeof Audio!=="undefined"?new Audio():null;if(AU)AU.preload="auto";
function playClip(src,rate){return new Promise(res=>{let done=false;const fin=()=>{if(!done){done=true;res()}};
 AU.onended=fin;AU.onerror=fin;AU.src=src;try{AU.preservesPitch=true;AU.playbackRate=rate}catch(e){}
 const pr=AU.play();if(pr&&pr.catch)pr.catch(fin);setTimeout(fin,9000)})}
const Speech={voice:null,gen:0,
 init(){if(!("speechSynthesis" in window))return;const pick=()=>{const v=speechSynthesis.getVoices();
  this.voice=v.find(x=>/^de/i.test(x.lang)&&/female|anna|katja|hedda|google/i.test(x.name))||v.find(x=>/^de/i.test(x.lang))||null};
  pick();speechSynthesis.onvoiceschanged=pick},
 current:Promise.resolve(),
 stopAll(){try{AU&&AU.pause()}catch(e){}try{window.speechSynthesis&&speechSynthesis.cancel()}catch(e){}
  const NT=NATIVE?TextToSpeech:null;if(NT)NT.stop().catch(()=>{})},
 say(text,o={}){if(!o.keep)this.gen++;const p=P();document.getElementById("live").textContent=text;
  if(!p||!p.tts)return(this.current=Promise.resolve());
  if(AU&&VKEYS!==false&&Object.keys(VOICE).length){const my=this.gen;if(!o.keep)this.stopAll();
   const plan=voicePlan(text),r=(o.rate||p.rate)/0.9;
   /* Satz nicht komplett aufgenommen → ganzen Satz mit einer Stimme sprechen, kein Stimmenmix */
   if(plan.some(st=>st.t))return(this.current=this.tts(text,o));
   this.current=(async()=>{for(const st of plan){if(this.gen!==my)return;
    if(st.k)await playClip(VOICE[st.k],r);else await this.tts(st.t,o);await wait(220)}})();
   return this.current}
  return(this.current=this.tts(text,o))},
 tts(text,o={}){const p=P();
  const NT=NATIVE?TextToSpeech:null;
  if(NT){/* App-Version: native Sprachausgabe von iOS/Android */
   const r=o.rate||p.rate;NT.stop().catch(()=>{});
   return Promise.race([NT.speak({text,lang:"de-DE",rate:r,pitch:1,volume:1,category:"playback"}).catch(()=>{}),wait(800+text.length*120/r)])}
  if(!("speechSynthesis" in window))return Promise.resolve();
  speechSynthesis.cancel();
  return new Promise(res=>{const u=new SpeechSynthesisUtterance(text);u.lang="de-DE";if(this.voice)u.voice=this.voice;
   u.rate=o.rate||p.rate;let done=false;const fin=()=>{if(!done){done=true;res()}};
   u.onend=fin;u.onerror=fin;setTimeout(fin,600+text.length*110/(u.rate||1));speechSynthesis.speak(u)})}};
/* Liste aller Aufnahmen, die die App braucht (Schlüssel = normalisierter Text) */

/* ---------- Eingabe-Schicht: Tippen, Verweilen, 1-Taste-Scan, 2-Tasten-Scan ---------- */
const Input={items:[],idx:-1,timer:null,paused:false,dwellT:null,
 mode(){const p=P();return app.dataset.child&&p?p.mode:"touch"},
 stop(){clearInterval(this.timer);this.timer=null;this.items.forEach(e=>e.classList.remove("scan"));this.idx=-1},
 async refresh(){this.stop();this.items=[...app.querySelectorAll(".tgt:not([disabled])")];
  const m=this.mode();if(!m.startsWith("scan")||this.paused)return;
  const token=this.token=Symbol();await Speech.current;if(token!==this.token||this.paused)return;
  this.step(true);if(m==="scan1")this.timer=setInterval(()=>this.step(),P().scanMs)},
 step(first){if(!this.items.length)return;this.items.forEach(e=>e.classList.remove("scan"));
  this.idx=first?(this.startAt||0)%this.items.length:(this.idx+1)%this.items.length;this.startAt=0;const el=this.items[this.idx];el.classList.add("scan");el.dispatchEvent(new Event("scanfocus"));
  el.scrollIntoView({block:"nearest"});const st=el.dataset.say||el.textContent.trim();if(P().scanSpeak&&st)Speech.say(st,{rate:1.05})},
 select(){const el=this.items[this.idx];if(el){this.stop();el.click()}},
 pause(v){this.paused=v;if(v){this.token=null;this.stop()}}};
const app=document.getElementById("app");
document.addEventListener("keydown",e=>{const m=Input.mode();if(!m.startsWith("scan"))return;
 if(m==="scan1"&&(e.code==="Space"||e.key==="Enter")){e.preventDefault();if(!e.repeat)Input.select()}
 if(m==="scan2"){if(e.code==="Space"||e.key==="ArrowRight"||e.key==="Tab"){e.preventDefault();if(!e.repeat){clearInterval(Input.timer);Input.step(Input.idx<0)}}
  if(e.key==="Enter"){e.preventDefault();if(!e.repeat)Input.select()}}},true);
document.addEventListener("click",e=>{const m=Input.mode();if(!m.startsWith("scan")||!e.isTrusted)return;
 e.preventDefault();e.stopPropagation();if(!Input.paused)Input.select()},true);
app.addEventListener("pointerover",e=>{if(Input.mode()!=="dwell")return;const t=e.target.closest(".tgt");if(!t||t.disabled||t===Input.dwellEl)return;
 cancelDwell();Input.dwellEl=t;t.style.setProperty("--dwell-ms",P().dwellMs+"ms");t.classList.add("dwelling");
 Input.dwellT=setTimeout(()=>{t.classList.remove("dwelling");Input.dwellEl=null;t.click()},P().dwellMs)});
app.addEventListener("pointerout",e=>{const t=e.target.closest(".tgt");if(t&&!t.contains(e.relatedTarget))cancelDwell()});
app.addEventListener("click",cancelDwell,true);
function cancelDwell(){clearTimeout(Input.dwellT);if(Input.dwellEl)Input.dwellEl.classList.remove("dwelling");Input.dwellEl=null}

/* ---------- Hilfen ---------- */
const esc=s=>String(s).replace(/[&<>"]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]));
const shuffle=a=>{a=a.slice();for(let i=a.length-1;i>0;i--){const j=Math.random()*(i+1)|0;[a[i],a[j]]=[a[j],a[i]]}return a};
const fmt=w=>P().caps?w.toUpperCase():w;
/* Buchstabe bzw. Laut aus mehreren Buchstaben (SCH) in der eingestellten Schreibweise */
const capL=l=>l[0]+l.slice(1).toLowerCase();
const fmtL=l=>P().caps?l:capL(l)+" "+l.toLowerCase();
/* Bild zu einem Wort: Emoji oder Sticker aus den Malbüchern ("img:<id>") */
const emo=e=>e.startsWith("img:")?`<img class="wimg" src="assets/stickers/${e.slice(4)}.png" alt="">`:e;
const T=(cls,say,html,attrs="")=>`<button class="tgt ${cls}" data-say="${esc(say)}" ${attrs}>${html}<span class="dwell"><i></i></span></button>`;
function applyLook(){const p=P();document.body.dataset.size=p?p.size:"normal";document.body.dataset.hc=p&&p.hc?"1":"0";document.body.dataset.calm=p&&p.calm?"1":"0"}
function view(html,child){app.innerHTML=html;if(child)app.dataset.child="1";else delete app.dataset.child;applyLook();cancelDwell();Input.pause(false);Input.refresh()}
const bind=(id,fn)=>{const el=document.getElementById(id);if(el)el.onclick=fn};

/* ---------- Startseite ---------- */
/* Maskottchen: der Dino aus „Mal mit mir!“ in CI-Farben */
const DINO="assets/mascot/dino.png";
const dino=(cls="")=>`<img class="dino ${cls}" src="${DINO}" alt="" aria-hidden="true">`;
const starsOf=p=>LESSONS.reduce((n,x)=>n+doneCount(p,x),0);
function kidCard(p){const nx=nextLesson(p),st=starsOf(p);
 const where=nx?`Weiter: ${CHAPTERS[chOf(nx)].t} · Lektion ${lno(nx)}`:p.subject==="malen"?"Malen":p.subject==="basteln"?"Basteln":"Alles geschafft!";
 return `<button class="tgt kid" data-id="${p.id}" data-say="${esc(p.name)}"><span class="face" aria-hidden="true">${p.face}</span><span class="name">${esc(p.name)}</span>
  <span class="kidmeta"><span class="kstars" aria-label="${st} Sterne">${starSvg(true)}<b>${st}</b></span><span>${esc(where)}</span></span>${p.example?'<span class="badge">Beispielprofil</span>':""}</button>`}
function home(){S.cur=null;window.speechSynthesis?.cancel();
 view(`<header class="brandbar"><div class="wordmark" aria-label="Lernfreunde"><span class="wl">Lern</span><span class="wb">freunde</span><span class="wd">.</span></div>
 <button class="gate" id="gate" aria-label="Für Erwachsene: 2 Sekunden gedrückt halten"><i></i><span style="position:relative">Für Erwachsene · gedrückt halten</span></button></header>
 <section class="greet">${dino()}<div class="bubble"><h1>Hallo! Wer lernt heute mit mir?</h1><p>Tippe auf deinen Namen.</p></div></section>
 <div class="kids">${S.profiles.map(kidCard).join("")}</div>
 <p class="note">Lesen, Rechnen, Malen und Basteln · Alle Daten bleiben nur auf diesem Gerät.</p>`);
 app.querySelectorAll(".kid").forEach(b=>b.onclick=()=>{S.cur=b.dataset.id;save();world()});
 const g=document.getElementById("gate");let t;
 const start=e=>{if(e.repeat)return;g.classList.add("holding");t=setTimeout(()=>{g.classList.remove("holding");adult()},2000)};
 const end=()=>{clearTimeout(t);g.classList.remove("holding")};
 g.addEventListener("pointerdown",start);["pointerup","pointerleave","pointercancel"].forEach(ev=>g.addEventListener(ev,end));
 g.addEventListener("keydown",e=>{if(e.key==="Enter"||e.code==="Space"){e.preventDefault();start(e)}});g.addEventListener("keyup",end)}

/* ---------- Lektionen ---------- */
const lp=(p,L)=>p.prog[L.id]||{};
const doneCount=(p,L)=>{const g=lp(p,L),[a,b,c]=L.games;return (g[a]?1:0)+((g[b]||0)>=3?1:0)+((g[c]||0)>=3?1:0)};
const subj=x=>x.sign?"gebaerden":x.num||x.calc?"zahlen":"lesen";
const isOpen=(p,i)=>{if(!p.sequential)return true;const x=LESSONS[i],prev=LESSONS.slice(0,i).reverse().find(y=>subj(y)===subj(x));return !prev||doneCount(p,prev)===3};
const fmtL1=l=>P().caps?l:l.length>1?capL(l):l+l.toLowerCase();
const CHAPTERS=[{i:"🔤",t:"Buchstaben",d:"Laute hören und Buchstaben erkennen",s:"lesen"},{i:"🧩",t:"Silben",d:"Silben lesen und Wörter bauen",s:"lesen"},
 {i:"🔢",t:"Zahlen",d:"Zahlen bis 100 sehen, hören und erkennen",s:"zahlen"},{i:"➕",t:"Rechnen",d:"Plus, Minus und Mal – Schritt für Schritt erklärt",s:"zahlen"},
 {i:"💬",t:"Sätze",d:"Erste Sätze lesen und verstehen",s:"lesen"},
 {i:"🤟",t:"Gebärden",d:"Deutsche Gebärdensprache lernen",s:"gebaerden"}];
const chOf=x=>x.sign?5:x.sent?4:x.syl?1:x.num?2:x.calc?3:0;
const lno=x=>LESSONS.filter(y=>chOf(y)===chOf(x)).indexOf(x)+1;
const lname=x=>`${CHAPTERS[chOf(x)].t} · Lektion ${lno(x)}`;
const lglyph=x=>x.sign?x.icon:x.sent?fmtS(x.show):x.num||x.calc?x.show:x.syl?fmtSyl(x.show):x.review?(P().caps?"A – Z":"Aa – Zz"):x.ls.map(fmtL1).join(" ");
const starSvg=(on,k=0)=>`<svg viewBox="0 0 24 24" aria-hidden="true" style="animation-delay:${k*.12}s"><path class="${on?"on":"off"}" d="M12 2.5l2.9 6.1 6.6.8-4.9 4.6 1.3 6.6L12 17.3l-5.9 3.3 1.3-6.6-4.9-4.6 6.6-.8z"/></svg>`;
const nextLesson=p=>LESSONS.find((x,i)=>subj(x)===p.subject&&isOpen(p,i)&&doneCount(p,x)<3);
let L=null;
/* ---------- Kinder-Navigation: Start → Was machen wir heute? → Fach → Lektion → Übung ---------- */
const WORLDS=[{k:"lesen",i:"📖",t:"Lesen"},{k:"zahlen",i:"🔢",t:"Rechnen"},{k:"malen",i:"🎨",t:"Malen"},{k:"basteln",i:"✂️",t:"Basteln"},{k:"gebaerden",i:"🤟",t:"Gebärden"}];
/* Kopfleiste für alle Kinder-Seiten: großer Zurück-Knopf, Titel, Sticker-Album */
const kidBar=(back,backSay,title,album=true)=>`<div class="bar kidbar">${T("backbtn",backSay,`<span aria-hidden="true">◀</span> Zurück`,`id="${back}"`)}<div class="grow"><h1 class="hi">${title}</h1></div>${album?albumBtn(P()):""}</div>`;
const stepDone=(p,x,k)=>{const g=lp(p,x);return k===x.games[0]?!!g[k]:(g[k]||0)>=3};
const nextStep=(p,x)=>x.games.find(k=>!stepDone(p,x,k))||x.games[0];
/* nächste Übung für den großen Weiter-Knopf */
function nextUp(p,subject){const s=subject==="zahlen"||subject==="gebaerden"?subject:"lesen";const x=LESSONS.find((y,i)=>subj(y)===s&&isOpen(p,i)&&doneCount(p,y)<3);return x?{x,k:nextStep(p,x)}:null}
function goNext(n){const p=P();p.subject=subj(n.x);save();L=n.x;start(n.k)}
const weiterBtn=n=>n?T("primary weiter",`Weiter: ${CHAPTERS[chOf(n.x)].t}`,`<span class="wplay" aria-hidden="true">▶</span><span class="wtxt"><b>Weiter</b><span>${n.x.sign?`${n.x.icon} ${esc(n.x.t)}`:`${CHAPTERS[chOf(n.x)].i} ${CHAPTERS[chOf(n.x)].t} · <span class="wgl">${lglyph(n.x)}</span>`}</span></span>`,'id="weiter"'):"";
function world(){G=null;L=null;const p=P();const n=nextUp(p,p.subject);
 const stars=s=>LESSONS.filter(x=>subj(x)===s).reduce((a,x)=>a+doneCount(p,x),0);
 view(`${kidBar("home","Zurück zur Startseite",`${p.face} ${esc(p.name)}`)}
 <section class="greet small">${dino()}<div class="bubble"><h1>Was machen wir heute?</h1></div></section>
 ${weiterBtn(n)}
 <div class="worlds">${WORLDS.map(w=>T(`world w-${w.k}`,w.t,`<span class="wi" aria-hidden="true">${w.i}</span><b>${w.t}</b>${w.k==="lesen"||w.k==="zahlen"||w.k==="gebaerden"?`<span class="kstars">${starSvg(true)}<b>${stars(w.k)}</b></span>`:""}`,`data-w="${w.k}"`)).join("")}</div>`,true);
 Speech.say(`Hallo ${p.name}! Was machen wir heute?`);Input.refresh();
 bind("home",home);bind("album",()=>album(world));bind("weiter",()=>goNext(n));
 app.querySelectorAll("[data-w]").forEach(b=>b.onclick=()=>{p.subject=b.dataset.w;save();menu()})}
function menu(){G=null;const p=P();L=null;if(p.subject==="malen")return malMenu();if(p.subject==="basteln")return bastelMenu();
 const n=nextUp(p,p.subject),w=WORLDS.find(x=>x.k===p.subject);
 const chapter=(c,ci)=>{if(c.s!==p.subject)return "";const ls=LESSONS.filter(x=>chOf(x)===ci),done=ls.filter(x=>doneCount(p,x)===3).length;
  return `<section class="chapter c${ci+1}" aria-label="${c.t}">
  <h2 class="chtitle"><span aria-hidden="true">${c.i}</span> ${c.t} <span class="pcount">${done} / ${ls.length}</span></h2>
  <div class="ltiles">${ls.map(x=>{const i=LESSONS.indexOf(x),d=doneCount(p,x),o=isOpen(p,i),cur=n&&x===n.x;
   const st=d===3?"done":!o?"locked":cur?"current":"open";
   return T(`ltile ${st}`,`Lektion ${lno(x)}: ${x.t}${o?"":", noch gesperrt"}`,
   `<span class="ltg" aria-hidden="true">${st==="locked"?"🔒":lglyph(x)}</span><span class="lstars" aria-label="${d} von 3 Sternen">${[0,1,2].map(k=>starSvg(k<d)).join("")}</span><span class="ltt">${x.t}</span>`,
   `data-i="${i}" ${o?"":"disabled"}`)}).join("")}</div></section>`};
 view(`${kidBar("back","Zurück",`${w.i} ${w.t}`)}
 ${p.subject==="gebaerden"?signHead(p):""}${weiterBtn(n)}
 <div class="chapters">${p.subject==="gebaerden"?signPath(p,n):CHAPTERS.map(chapter).join("")}</div>`,true);
 Speech.say(`${w.t}. Welche Lektion möchtest du machen?`);Input.refresh();
 bind("back",world);bind("album",()=>album(menu));bind("weiter",()=>goNext(n));
 app.querySelectorAll("[data-i]").forEach(b=>b.onclick=()=>{L=LESSONS[+b.dataset.i];lesson()})}

function lesson(){G=null;const p=P(),g=lp(p,L),ci=chOf(L);
 const st=k=>k===L.games[0]?(g[k]?"✓ geschafft":"Noch nicht gemacht"):(g[k]!=null?`✓ Bestes Ergebnis: ${g[k]} von ${ROUND}`:"Noch nicht gemacht");
 const ok=k=>k===L.games[0]?!!g[k]:(g[k]||0)>=3;const nextStep=L.games.find(k=>!ok(k));
 let glyph;if(L.num){glyph={zentdecken:String(L.range[0]+3),wieviele:"●●●",zhoeren:"👂"}}
 else if(L.calc){glyph={sogehts:"💡",bildrechnen:L.show.replace(/\d+/g,m=>"●".repeat(Math.min(+m,3))),rechnen:L.show+" = ?"}}
 else if(L.sign){const w0=L.words[0];glyph={kennen:SIGNS[w0.w]?`<img class="sthumb" src="${SIGNS[w0.w].thumb}" alt="">`:"👀",deuten:"❓",zeigen:signPic(w0.e)}}
 else if(L.sent){glyph={satzlesen:"📖",satzbild:L.items[0].e,luecke:"…?"}}
 else if(L.syl){glyph={silben:fmtSyl(L.sylls[0]),hoeren:"👂",bauen:L.words[0].e}}
 else{const w0=WORDS.find(w=>w.l===L.ls[0]);glyph={entdecken:fmtL(L.ls[0]),anlaut:emo(w0.e),wortbild:fmt(w0.w)}}
 const icons=["👀","✏️","⭐"];
 view(`${kidBar("back","Zurück zu den Lektionen",`<span class="lbig c${ci+1}">${lglyph(L)}</span>`)}
 <div class="steps c${ci+1}">${L.games.map((k,n)=>{const x=GAMES[k],d=ok(k);
  return T(`step${d?" done":""}${k===nextStep?" next":""}`,`Schritt ${n+1}: ${x.t}`,
  `<span class="snum" aria-hidden="true">${d?"✓":n+1}</span><span class="gl" aria-hidden="true">${glyph[k]}</span><b>${x.t}</b>${k===nextStep?'<span class="go" aria-hidden="true">▶ Los</span>':""}`,`data-g="${k}"`)}).join("")}</div>`,true);
 Speech.say(L.review?`Lektion ${lno(L)}. Wir wiederholen alle Buchstaben.`:`Lektion ${lno(L)}. ${L.t}.`);Input.refresh();
 bind("back",menu);app.querySelectorAll("[data-g]").forEach(b=>b.onclick=()=>start(b.dataset.g))}

/* ---------- Spiele ---------- */
let G=null;
function start(type){if(L.sign)return startSign(type);if(L.sent)return startSent(type);if(L.syl)return startSyl(type);if(L.num)return startNum(type);if(L.calc)return startCalc(type);const ws=WORDS.filter(x=>L.ls.includes(x.l));
 if(type==="entdecken"){G={type,pages:L.ls.flatMap(l=>WORDS.filter(w=>w.l===l).slice(0,L.review?1:2)),i:0};return discover()}
 let tasks=shuffle(L.ls).map(l=>shuffle(ws.filter(w=>w.l===l))[0]).slice(0,ROUND);
 const rest=shuffle(ws.filter(w=>!tasks.includes(w)));while(tasks.length<ROUND)tasks.push(rest.pop()||shuffle(ws)[0]);
 G={type,tasks:shuffle(tasks),i:0,ok:0,wrong:0};task()}
const dotsN=(n,i)=>`<div class="dots" aria-label="${i+1} von ${n}">${Array.from({length:n},(_,k)=>`<span class="${k<i?"done":k===i?"now":""}"></span>`).join("")}</div>`;
const topbar=(mid,again=true)=>`<div class="bar">${T("","Zurück zur Lektion","◀ Lektion",'id="back"')}<div class="grow">${mid}</div>${again?T("","Nochmal hören","🔊 Nochmal",'id="again"'):""}</div>`;

function discover(){const w=G.pages[G.i],l=w.l,word=fmt(w.w),text=`${sayL(l,P().laut)} wie ${w.w}.`;
 view(`${topbar(dotsN(G.pages.length,G.i),false)}
 <div class="stage"><div class="prompt" style="flex:1"><div class="letter">${fmtL(l)}</div><div class="pic" aria-hidden="true">${emo(w.e)}</div>${signInline(w.w)}
 <div class="word"><span class="first">${word.slice(0,l.length)}</span>${word.slice(l.length)}</div></div>
 <div class="navrow">${T("","Zurück","◀ Zurück",`id="prev" ${G.i===0?"disabled":""}`)}${T("primary","Hören","🔊 Hören",'id="hear"')}${T("","Weiter","Weiter ▶",'id="next"')}</div></div>`,true);
 Speech.say(text);Input.refresh();
 bind("back",lesson);bind("hear",()=>{Speech.say(text);Input.refresh()});
 bind("prev",()=>{G.i=Math.max(0,G.i-1);discover()});
 bind("next",()=>{if(G.i<G.pages.length-1){G.i++;discover()}else{const p=P();(p.prog[L.id]=p.prog[L.id]||{}).entdecken=1;save();
  result(1,1,"Du hast alle Buchstaben angeschaut!")}})}

function task(){const p=P(),t=G.tasks[G.i];G.wrong=0;const n=Math.min(p.choices,4),known=learned(L);
 let opts,prompt,say;
 if(G.type==="anlaut"){let others=shuffle(known.filter(l=>l!==t.l));if(others.length<n-1)others=others.concat(shuffle(LETTERS.filter(l=>l!==t.l&&!others.includes(l))));
  opts=shuffle([t.l,...others.slice(0,n-1)]).map(l=>({v:l,html:fmtL(l).split(" ")[0],say:sayL(l,p.laut)}));
  prompt=`<div class="pic" aria-hidden="true">${emo(t.e)}</div><p class="ask">Womit fängt das Wort an?</p>`;say=`${t.w}. Womit fängt das Wort an?`}
 else{let others=shuffle(WORDS.filter(x=>x.l!==t.l&&known.includes(x.l)));if(others.length<n-1)others=others.concat(shuffle(WORDS.filter(x=>x.l!==t.l&&!others.includes(x))));
  opts=shuffle([t,...others.slice(0,n-1)]).map(x=>({v:x.w,html:emo(x.e),say:x.w,pict:1}));
  prompt=`<div><div class="word">${fmt(t.w)}</div><p class="ask" style="margin-inline:auto">Welches Bild passt zum Wort?</p></div>`;
  say=p.autoRead?`${t.w}. Welches Bild passt?`:"Lies das Wort. Welches Bild passt?"}
 const correct=G.type==="anlaut"?t.l:t.w;
 view(`${topbar(dotsN(G.tasks.length,G.i))}<div class="stage"><div class="prompt">${prompt}</div>
 <div class="choices" style="--n:${n}">${opts.map(o=>T("choice"+(o.pict?" pict":""),o.say,o.html,`data-v="${esc(o.v)}" aria-label="${esc(o.say)}"`)).join("")}</div>
 <div class="feedback" id="fb"></div></div>`,true);
 Speech.say(say);Input.refresh();
 bind("back",lesson);bind("again",()=>{Speech.say(say);Input.refresh()});
 app.querySelectorAll(".choice").forEach(b=>b.onclick=async()=>{const myG=G;const fb=document.getElementById("fb");
  if(b.dataset.v===correct){Input.pause(true);b.classList.add("right");track(G.type==="anlaut"||G.type==="wortbild"?"B:"+t.l:"",!G.wrong);if(!G.wrong)G.ok++;
   app.querySelectorAll(".choice").forEach(x=>x.disabled=true);
   const msg=PRAISE[Math.random()*PRAISE.length|0];fb.className="feedback ok";fb.textContent=msg+" "+(G.type==="anlaut"?`${t.w} beginnt mit ${t.l}.`:fmt(t.w));
   await Speech.say(G.type==="anlaut"?`${msg} ${t.w} beginnt mit ${sayL(t.l,p.laut)}.`:`${msg} ${t.w}.`);
   await new Promise(r=>setTimeout(r,500));if(G!==myG)return;G.i++;G.i<G.tasks.length?task():finish()}
  else{G.wrong++;b.classList.add("wrong");b.disabled=true;fb.className="feedback no";
   fb.textContent="Noch nicht. Versuch es nochmal.";Input.pause(true);
   await Speech.say(G.type==="anlaut"?`Noch nicht. Hör genau: ${t.w}.`:`Das ist ${b.dataset.v}. Versuch es nochmal.`);
   Input.pause(false);Input.refresh()}})}

function finish(){const p=P(),pr=(p.prog[L.id]=p.prog[L.id]||{});pr[G.type]=Math.max(pr[G.type]||0,G.ok);
 p.log.push({g:G.type,l:L.id,ok:G.ok,n:G.tasks.length,ts:Date.now()});p.log=p.log.slice(-30);save();
 result(G.ok,G.tasks.length,G.ok>=G.tasks.length-1?"Super gemacht!":"Gut geübt!")}
function result(ok,n,title){if(L&&L.sign)signTick(P());const p=P(),i=LESSONS.indexOf(L),complete=doneCount(p,L)===3,rew=complete&&L.ls?L.ls.map(l=>MOTIFS.find(m=>m.l===l)).find(Boolean):null,next=LESSONS.slice(i+1).find(x=>subj(x)===subj(L));
 if(complete)title=`Lektion ${lno(L)} geschafft!`;
 const got=complete?giveSticker(p,"l:"+L.id,lessonPrefer(L)):null;
 const st=Math.max(1,Math.round(ok/n*5));const star=(on,k)=>`<svg viewBox="0 0 24 24" aria-hidden="true" style="animation-delay:${k*.12}s"><path class="${on?"on":"off"}" d="M12 2.5l2.9 6.1 6.6.8-4.9 4.6 1.3 6.6L12 17.3l-5.9 3.3 1.3-6.6-4.9-4.6 6.6-.8z"/></svg>`;
 view(`<div class="result">${got?newSticker(got):dino("cheer")}<h2>${title}</h2><div class="stars" role="img" aria-label="${st} von 5 Sternen">${[0,1,2,3,4].map(k=>star(k<st,k)).join("")}</div>
 <div class="rowbtns">${complete&&next?T("primary","Nächste Lektion","Nächste Lektion ▶",'id="nextL"'):""}${T(complete&&next?"":"primary","Nochmal spielen","↻ Nochmal",'id="again2"')}${T("","Zur Lektion","Zur Lektion",'id="menu"')}${rew?T("",`${rew.w} ausmalen`,`🎨 ${rew.w} ausmalen`,'id="paintR"'):""}${got?T("","Sticker-Album","Sticker-Album",'id="album"'):""}</div></div>`,true);
 Speech.say(got?`${title} Du bekommst einen Sticker: ${got.w}.`:title);Input.refresh();bind("album",()=>album(lesson));const type=G.type;bind("paintR",()=>paintOpen(rew,lesson));bind("again2",()=>start(type));bind("menu",lesson);bind("nextL",()=>{L=next;lesson()})}

/* ---------- Sticker-Album: Sticker aus den Malbüchern für geschaffte Lektionen, Bilder und Bastelarbeiten ---------- */
const stickerUrl=id=>`assets/stickers/${id}.png`;
const lessonPrefer=x=>x.ls?MOTIFS.filter(m=>x.ls.includes(m.l)).map(m=>m.id):[];
/* vergibt höchstens einen Sticker pro Anlass (key); bevorzugt passende Motive, sonst das nächste fehlende */
function giveSticker(p,key,prefer){p.stickers=p.stickers||[];p.rewarded=p.rewarded||{};if(p.rewarded[key])return null;
 const free=MOTIFS.map(m=>m.id).filter(id=>!p.stickers.includes(id));p.rewarded[key]=1;
 if(!free.length){save();return null}
 const id=(prefer||[]).find(x=>free.includes(x))||free[0];p.stickers.push(id);save();return MOTIFS.find(m=>m.id===id)}
const newSticker=(m,small)=>`<div class="newsticker${small?" small":""}"><img src="${stickerUrl(m.id)}" alt=""><span>Neuer Sticker: <b>${esc(m.w)}</b></span></div>`;
const albumBtn=p=>T("albumbtn","Sticker-Album",`<img src="${stickerUrl((p.stickers||[]).slice(-1)[0]||"s_dino")}" alt=""> <span>${(p.stickers||[]).length} / ${MOTIFS.length}</span>`,'id="album"');
function album(back){const p=P(),have=new Set(p.stickers||[]);
 view(`<div class="bar">${T("","Zurück","◀ Zurück",'id="back"')}<div class="grow"><h1 class="hi">Mein Sticker-Album</h1></div></div>
 <p class="note">${have.size} von ${MOTIFS.length} Stickern gesammelt. Für jede geschaffte Lektion, jedes fertige Bild und jede Bastelarbeit gibt es einen neuen.</p>
 <div class="album">${MOTIFS.map(m=>have.has(m.id)
  ?`<figure class="stk have"><img src="${stickerUrl(m.id)}" alt="${esc(m.w)}"><figcaption>${esc(m.w)}</figcaption></figure>`
  :`<figure class="stk"><img src="${stickerUrl(m.id)}" alt="" aria-hidden="true"><figcaption aria-label="noch nicht gesammelt">?</figcaption></figure>`).join("")}</div>`,true);
 Speech.say(`Dein Sticker-Album. Du hast ${have.size} Sticker.`);Input.refresh();bind("back",back)}

/* ---------- Sätze lesen ---------- */
const fmtS=x=>P().caps?x.toUpperCase():x;
const sentHtml=(x,gap)=>sentText(x).split(" ").map(w=>{const core=w.replace(/[.,!?]/g,"");
 return gap&&core===gapWord(x)?`<span class="sw gap" aria-label="Lücke">___</span>${esc(w.slice(core.length))}`:`<span class="sw">${esc(fmtS(w))}</span>`}).join(" ");
/* liest einen Satz Wort für Wort vor und markiert dabei das Wort */
function readSent(x){const my=++Speech.gen;const run=(async()=>{const spans=[...app.querySelectorAll(".sent .sw")];
 for(let k=0;k<spans.length;k++){if(Speech.gen!==my)return;spans.forEach(s=>s.classList.toggle("lit",s===spans[k]));
  await Speech.say(spans[k].textContent.toLowerCase(),{keep:true});if(!P()||!P().tts)await wait(500);else await wait(120)}
 if(Speech.gen!==my)return;spans.forEach(s=>s.classList.remove("lit"));await wait(250);await Speech.say(sentText(x),{keep:true})})();
 Speech.current=run;return run}
function startSent(type){const its=L.items;
 if(type==="satzlesen"){G={type,pages:its.slice(),i:0};return discoverSent()}
 const tasks=shuffle(its).slice(0,ROUND);while(tasks.length<ROUND)tasks.push(shuffle(its)[0]);
 G={type,tasks,i:0,ok:0,wrong:0};taskSent()}
function discoverSent(){const x=G.pages[G.i];
 view(`${topbar(dotsN(G.pages.length,G.i),false)}
 <div class="stage"><div class="prompt" style="flex:1;flex-direction:column"><div class="pic" aria-hidden="true">${x.e}</div><p class="sent">${sentHtml(x)}</p></div>
 <div class="navrow">${T("","Zurück","◀ Zurück",`id="prev" ${G.i===0?"disabled":""}`)}${T("primary","Hören","🔊 Hören",'id="hear"')}${T("","Weiter","Weiter ▶",'id="next"')}</div></div>`,true);
 const speak=()=>{readSent(x);Input.refresh()};speak();
 bind("back",lesson);bind("hear",speak);bind("prev",()=>{G.i=Math.max(0,G.i-1);discoverSent()});
 bind("next",()=>{if(G.i<G.pages.length-1){G.i++;discoverSent()}else{const p=P();(p.prog[L.id]=p.prog[L.id]||{}).satzlesen=1;save();
  result(1,1,"Du hast alle Sätze gelesen!")}})}
function taskSent(){const p=P(),x=G.tasks[G.i];G.wrong=0;const n=Math.min(p.choices,4),others=shuffle(L.items.filter(y=>y!==x)).slice(0,n-1);
 let opts,prompt,say,correct;
 if(G.type==="satzbild"){correct=x.e;opts=shuffle([x,...others]).map(y=>({v:y.e,html:y.e,say:sentText(y),pict:1}));
  prompt=`<div><p class="sent">${sentHtml(x)}</p><p class="ask" style="margin-inline:auto">Welches Bild passt zum Satz?</p></div>`;
  say=p.autoRead?`${sentText(x)} Welches Bild passt?`:"Lies den Satz. Welches Bild passt?"}
 else{correct=gapWord(x);opts=shuffle([x,...others]).map(y=>({v:gapWord(y),html:esc(fmtS(gapWord(y))),say:gapWord(y)}));
  prompt=`<div class="pic" aria-hidden="true">${x.e}</div><div><p class="sent">${sentHtml(x,true)}</p><p class="ask" style="margin-inline:auto">Welches Wort fehlt?</p></div>`;
  say="Welches Wort fehlt?"}
 view(`${topbar(dotsN(G.tasks.length,G.i))}<div class="stage"><div class="prompt">${prompt}</div>
 <div class="choices${G.type==="luecke"?" words":""}" style="--n:${n}">${opts.map(o=>T("choice"+(o.pict?" pict":""),o.say,o.html,`data-v="${esc(o.v)}" aria-label="${esc(o.say)}"`)).join("")}</div>
 <div class="feedback" id="fb"></div></div>`,true);
 Speech.say(say);Input.refresh();
 bind("back",lesson);bind("again",()=>{Speech.say(say);Input.refresh()});
 app.querySelectorAll(".choice").forEach(b=>b.onclick=async()=>{const myG=G;const fb=document.getElementById("fb");
  if(b.dataset.v===correct){Input.pause(true);b.classList.add("right");track("T:"+sentText(x),!G.wrong);if(!G.wrong)G.ok++;
   app.querySelectorAll(".choice").forEach(y=>y.disabled=true);const g=app.querySelector(".sw.gap");if(g){g.textContent=fmtS(correct);g.classList.remove("gap")}
   const msg=PRAISE[Math.random()*PRAISE.length|0];fb.className="feedback ok";fb.textContent=msg;
   await Speech.say(`${msg} ${sentText(x)}`);await wait(500);if(G!==myG)return;G.i++;G.i<G.tasks.length?taskSent():finish()}
  else{G.wrong++;b.classList.add("wrong");b.disabled=true;fb.className="feedback no";fb.textContent="Noch nicht. Versuch es nochmal.";Input.pause(true);
   await Speech.say("Noch nicht. Versuch es nochmal.");Input.pause(false);Input.refresh()}})}

/* ---------- Gebärden (DGS): Kurs mit Einheiten wie bei einem Sprachkurs ---------- */
const signVid=(w,cls="",extra="")=>{const s=SIGNS[w];return s?`<video class="svid ${cls}" src="${s.file}" poster="${s.thumb}" muted loop autoplay playsinline preload="auto" aria-hidden="true" ${extra}></video>`:""};
const signPic=e=>e.startsWith("color:")?`<span class="swatch" style="--sw:${e.slice(6)}"></span>`:emo(e);
/* kleine Gebärde neben dem Bild in den Lese-Übungen (abschaltbar im Erwachsenenbereich) */
const signInline=w=>P().gebaerden&&SIGNS[w]?`<div class="sinline">${signVid(w)}</div>`:"";
const today=()=>new Date().toISOString().slice(0,10);
const SIGN_GOAL=3;
/* Tages-Serie: jede geschaffte Übung zählt für heute */
function signTick(p){const d=today();p.signDays=p.signDays||{};p.signDays[d]=(p.signDays[d]||0)+1;
 p.signDays=Object.fromEntries(Object.keys(p.signDays).sort().slice(-60).map(k=>[k,p.signDays[k]]));save()}
function signStreak(p){const days=p.signDays||{},d=new Date();let n=0;if(!days[today()])d.setDate(d.getDate()-1);
 while(days[d.toISOString().slice(0,10)]){n++;d.setDate(d.getDate()-1)}return n}
function signHead(p){const t=(p.signDays||{})[today()]||0,s=signStreak(p),units=LESSONS.filter(x=>x.sign),
  learned=units.filter(x=>stepDone(p,x,"kennen")).reduce((a,x)=>a+x.words.length,0),all=units.reduce((a,x)=>a+x.words.length,0);
 return `<div class="shead"><div class="sstat${s?" hot":""}"><span class="sic" aria-hidden="true">🔥</span><b>${s}</b><span>${s===1?"Tag":"Tage"} in Folge</span></div>
 <div class="sstat"><span class="goal" style="--g:${Math.min(1,t/SIGN_GOAL)}" aria-hidden="true"></span><b>${Math.min(t,SIGN_GOAL)} / ${SIGN_GOAL}</b><span>Tagesziel</span></div>
 <div class="sstat"><span class="sic" aria-hidden="true">🤟</span><b>${learned} / ${all}</b><span>Gebärden</span></div></div>`}
/* Lernpfad: Einheiten als große Kreise im Zickzack */
function signPath(p,n){const us=LESSONS.filter(x=>x.sign);
 return `<section class="chapter c6 spath" aria-label="Gebärden-Kurs">${us.map((x,k)=>{const i=LESSONS.indexOf(x),d=doneCount(p,x),o=isOpen(p,i),cur=n&&x===n.x;
  const st=d===3?"done":!o?"locked":cur?"current":"open";
  return `<div class="srow" style="--off:${[0,1,2,1,0,-1,-2,-1].at(k%8)}">${T(`snode ${st}`,`Einheit ${k+1}: ${x.t}${o?"":", noch gesperrt"}`,`<span class="sicon" aria-hidden="true">${st==="locked"?"🔒":x.icon}</span>`,`data-i="${i}" ${o?"":"disabled"}`)}
  <div class="slabel"><b>${esc(x.t)}</b><span class="lstars" aria-label="${d} von 3 Sternen">${[0,1,2].map(j=>starSvg(j<d)).join("")}</span>${cur?'<span class="chip">Hier geht es weiter</span>':""}</div></div>`}).join("")}</section>`}
/* falsche Antworten: erst aus der Einheit, dann aus den anderen Einheiten */
function signOthers(x,n){const pool=shuffle(L.words.filter(y=>y.w!==x.w));
 if(pool.length<n)pool.push(...shuffle(LESSONS.filter(u=>u.sign&&u!==L).flatMap(u=>u.words).filter(y=>y.w!==x.w&&!pool.some(z=>z.w===y.w))));
 return pool.slice(0,n)}
function startSign(type){const ws=L.words.filter(w=>SIGNS[w.w]);
 if(type==="kennen"){G={type,pages:ws,i:0,slow:false};return signLearn()}
 const tasks=shuffle(ws).slice(0,ROUND);while(tasks.length<ROUND)tasks.push(shuffle(ws)[0]);
 G={type,tasks,i:0,ok:0,wrong:0};signTask()}
function signLearn(){const x=G.pages[G.i],s=SIGNS[x.w];
 view(`${topbar(dotsN(G.pages.length,G.i),false)}
 <div class="stage"><div class="prompt signpage" style="flex:1">${signVid(x.w,"big",'id="sv"')}
 <div class="sside"><div class="pic" aria-hidden="true">${signPic(x.e)}</div><div class="word">${esc(fmtS(x.w))}</div></div></div>
 <p class="credit">Video: ${esc(s.author.replace(/ - dgs\.wikisign\.org$/,""))} · ${esc(s.by)} · CC ${esc(s.license.split("/")[0].toUpperCase())}</p>
 <div class="navrow">${T("","Zurück","◀ Zurück",`id="prev" ${G.i===0?"disabled":""}`)}${T("primary",G.slow?"Normal schnell":"Langsam",G.slow?"🐇 Normal":"🐢 Langsam",'id="slow"')}${T("","Weiter","Weiter ▶",'id="next"')}</div></div>`,true);
 const v=document.getElementById("sv");if(v)v.playbackRate=G.slow?0.5:1;
 Speech.say(`${x.w}.`);Input.refresh();
 bind("back",lesson);bind("slow",()=>{G.slow=!G.slow;signLearn()});bind("prev",()=>{G.i=Math.max(0,G.i-1);signLearn()});
 bind("next",()=>{if(G.i<G.pages.length-1){G.i++;signLearn()}else{const p=P();(p.prog[L.id]=p.prog[L.id]||{}).kennen=1;save();result(1,1,"Du hast alle Gebärden angeschaut!")}})}
function signTask(){const p=P(),x=G.tasks[G.i];G.wrong=0;const n=Math.min(p.choices,4),opts=shuffle([x,...signOthers(x,n-1)]);let prompt,say,choices;
 if(G.type==="deuten"){prompt=`${signVid(x.w,"big",'id="sv"')}<p class="ask">Was bedeutet die Gebärde?</p>`;say="Was bedeutet die Gebärde?";
  choices=opts.map(o=>T("choice pict schoice",o.w,`<span class="spic">${signPic(o.e)}</span><span class="sword">${esc(fmtS(o.w))}</span>`,`data-v="${esc(o.w)}" aria-label="${esc(o.w)}"`))}
 else{prompt=`<div class="pic" aria-hidden="true">${signPic(x.e)}</div><div><div class="word">${esc(fmtS(x.w))}</div><p class="ask" style="margin-inline:auto">Welche Gebärde passt?</p></div>`;say=`${x.w}. Welche Gebärde passt?`;
  choices=opts.map((o,k)=>T("choice vchoice",`Gebärde ${k+1}`,signVid(o.w),`data-v="${esc(o.w)}" aria-label="Gebärde ${k+1}"`))}
 view(`${topbar(dotsN(G.tasks.length,G.i))}<div class="stage"><div class="prompt">${prompt}</div>
 <div class="choices" style="--n:${n}">${choices.join("")}</div><div class="feedback" id="fb"></div></div>`,true);
 Speech.say(say);Input.refresh();
 bind("back",lesson);bind("again",()=>{Speech.say(say);const v=document.getElementById("sv");if(v){v.currentTime=0;v.play().catch(()=>{})}Input.refresh()});
 app.querySelectorAll(".choice").forEach(b=>b.onclick=async()=>{const myG=G;const fb=document.getElementById("fb");
  if(b.dataset.v===x.w){Input.pause(true);b.classList.add("right");track("G:"+x.w,!G.wrong);if(!G.wrong)G.ok++;app.querySelectorAll(".choice").forEach(y=>y.disabled=true);
   const msg=PRAISE[Math.random()*PRAISE.length|0];fb.className="feedback ok";fb.textContent=`${msg} ${x.w}`;
   await Speech.say(`${msg} ${x.w}.`);await wait(700);if(G!==myG)return;G.i++;G.i<G.tasks.length?signTask():finish()}
  else{G.wrong++;b.classList.add("wrong");b.disabled=true;fb.className="feedback no";fb.textContent="Noch nicht. Schau nochmal genau.";Input.pause(true);
   await Speech.say(G.type==="deuten"?`Das ist ${b.dataset.v}. Schau nochmal genau.`:"Noch nicht. Schau nochmal genau.");Input.pause(false);Input.refresh()}})}

/* ---------- Silben-Spiele ---------- */
const fmtSyl=s=>P().caps?s.toUpperCase():s.split(" ").map(t=>t[0].toUpperCase()+t.slice(1).toLowerCase()).join(" ");
const fmtSeg=s=>P().caps?s.toUpperCase():s;
const optSyl=s=>P().caps?s.toUpperCase():s.toLowerCase();
const sayS=s=>s.toLowerCase();
const arcs=(segs,filled=segs.length)=>segs.map((s,k)=>k<filled?`<span class="syl s${k%2}">${fmtSeg(s)}</span>`:`<span class="slot" aria-hidden="true"></span>`).join("");
const wait=ms=>new Promise(r=>setTimeout(r,ms));
/* liest ein Wort Silbe für Silbe vor und markiert dabei die Silbenbögen */
function readWord(w){const my=++Speech.gen;const run=(async()=>{const spans=[...app.querySelectorAll(".word .syl")];
 for(let k=0;k<w.segs.length;k++){if(Speech.gen!==my)return;spans.forEach(s=>s.classList.toggle("lit",s===spans[k]));
  await Speech.say(sayS(w.segs[k]),{keep:true});if(!P()||!P().tts)await wait(600);else await wait(150)}
 if(Speech.gen!==my)return;spans.forEach(s=>s.classList.remove("lit"));await Speech.say(w.w+".",{keep:true})})();
 Speech.current=run;return run}

function startSyl(type){const p=P();
 if(type==="silben"){G={type,pages:[...(L.cv?L.sylls.map(s=>({s})):[]),...L.words.map(w=>({w}))],i:0};return discoverSyl()}
 const src=type==="hoeren"?L.sylls:L.words;let tasks=[];while(tasks.length<ROUND)tasks.push(...shuffle(src));
 G={type,tasks:tasks.slice(0,ROUND),i:0,ok:0,wrong:0};type==="hoeren"?taskHoeren():taskBauen(true)}

function discoverSyl(){const pg=G.pages[G.i];let html;
 if(pg.s){const c=pg.s[0],v=pg.s.slice(1);
  html=`<div class="cv"><span>${fmtSeg(c)}</span><span class="plus">+</span><span>${optSyl(v)}</span><span class="plus">=</span><span class="word"><span class="syl s0">${fmtSyl(pg.s)}</span></span></div>`}
 else html=`<div class="pic" aria-hidden="true">${pg.w.e}</div>${signInline(pg.w.w)}<div class="word">${arcs(pg.w.segs)}</div>`;
 view(`${topbar(dotsN(G.pages.length,G.i),false)}
 <div class="stage"><div class="prompt" style="flex:1">${html}</div>
 <div class="navrow">${T("","Zurück","◀ Zurück",`id="prev" ${G.i===0?"disabled":""}`)}${T("primary","Hören","🔊 Hören",'id="hear"')}${T("","Weiter","Weiter ▶",'id="next"')}</div></div>`,true);
 const speak=()=>{pg.s?Speech.say(sayS(pg.s)+"."):readWord(pg.w);Input.refresh()};speak();
 bind("back",lesson);bind("hear",speak);
 bind("prev",()=>{G.i=Math.max(0,G.i-1);discoverSyl()});
 bind("next",()=>{if(G.i<G.pages.length-1){G.i++;discoverSyl()}else{const p=P();(p.prog[L.id]=p.prog[L.id]||{}).silben=1;save();
  result(1,1,"Du hast alle Silben angeschaut!")}})}

async function praiseNext(fb,text,sayFn){const myG=G;Input.pause(true);const msg=PRAISE[Math.random()*PRAISE.length|0];
 fb.className="feedback ok";fb.textContent=msg+" "+text;await Speech.say(msg,{keep:false});await sayFn();await wait(500);if(G!==myG)return;
 G.i++;G.i<G.tasks.length?(G.type==="hoeren"?taskHoeren():taskBauen(true)):finish()}

function taskHoeren(){const p=P(),t=G.tasks[G.i];G.wrong=0;const n=Math.min(p.choices,4);
 let others=shuffle(learnedSylls(L).filter(s=>s!==t));
 const opts=shuffle([t,...others.slice(0,n-1)]);const say=`Welche Silbe hörst du? ${sayS(t)}.`;
 view(`${topbar(dotsN(G.tasks.length,G.i))}<div class="stage"><div class="prompt"><div class="pic" aria-hidden="true">👂</div><p class="ask">Welche Silbe hörst du?</p></div>
 <div class="choices" style="--n:${n}">${opts.map(s=>T("choice",sayS(s),optSyl(s),`data-v="${s}" aria-label="${sayS(s)}"`)).join("")}</div>
 <div class="feedback" id="fb"></div></div>`,true);
 Speech.say(say);Input.refresh();
 bind("back",lesson);bind("again",()=>{Speech.say(sayS(t)+".");Input.refresh()});
 app.querySelectorAll(".choice").forEach(b=>b.onclick=async()=>{const myG=G;const fb=document.getElementById("fb");
  if(b.dataset.v===t){b.classList.add("right");track("S:"+t,!G.wrong);if(!G.wrong)G.ok++;app.querySelectorAll(".choice").forEach(x=>x.disabled=true);
   await praiseNext(fb,optSyl(t),()=>Speech.say(sayS(t)+".",{keep:true}))}
  else{G.wrong++;b.classList.add("wrong");b.disabled=true;fb.className="feedback no";fb.textContent="Noch nicht. Hör nochmal.";
   Input.pause(true);await Speech.say(`Noch nicht. Hör genau: ${sayS(t)}.`);Input.pause(false);Input.refresh()}})}

function taskBauen(first){const p=P(),t=G.tasks[G.i];
 if(first){G.wrong=0;G.filled=0;G.bad=[];const own=[...new Set(t.segs.map(s=>s.toUpperCase()))];
  const total=Math.min(6,Math.max(Math.min(p.choices,4),own.length+1));
  const others=shuffle(learnedSylls(L).filter(s=>!own.includes(s)));G.opts=shuffle([...own,...others.slice(0,total-own.length)])}
 const cols=G.opts.length<=4?G.opts.length:3;
 view(`${topbar(dotsN(G.tasks.length,G.i))}<div class="stage"><div class="prompt"><div class="pic" aria-hidden="true">${t.e}</div>
 <div><div class="word">${arcs(t.segs,G.filled)}</div><p class="ask" style="margin-inline:auto">Baue das Wort aus Silben.</p></div></div>
 <div class="choices" style="--n:${cols}">${G.opts.map(s=>T("choice"+(G.bad.includes(s)?" wrong":""),sayS(s),optSyl(s),`data-v="${s}" aria-label="${sayS(s)}" ${G.bad.includes(s)?"disabled":""}`)).join("")}</div>
 <div class="feedback" id="fb"></div></div>`,true);
 if(first)Speech.say(p.autoRead?`${t.w}. Baue das Wort.`:"Baue das Wort.");Input.refresh();
 bind("back",lesson);bind("again",()=>{readWord(t);Input.refresh()});
 app.querySelectorAll(".choice").forEach(b=>b.onclick=async()=>{const myG=G;const fb=document.getElementById("fb"),exp=t.segs[G.filled].toUpperCase();
  Input.pause(true);
  if(b.dataset.v===exp){G.filled++;G.bad=[];
   if(G.filled<t.segs.length){await Speech.say(sayS(exp)+".");if(G!==myG)return;taskBauen(false);return}
   track("W:"+t.w,!G.wrong);if(!G.wrong)G.ok++;taskBauen(false);Input.pause(true);app.querySelectorAll(".choice").forEach(x=>x.disabled=true);
   await praiseNext(document.getElementById("fb"),fmt(t.w),()=>readWord(t))}
  else{G.wrong++;G.bad.push(b.dataset.v);b.classList.add("wrong");b.disabled=true;fb.className="feedback no";fb.textContent="Noch nicht. Hör genau.";
   await Speech.say("Noch nicht. Hör genau.");await readWord(t);Input.pause(false);Input.refresh()}})}

/* ---------- Zahlen & Rechnen ---------- */
const zw=n=>n===1?"ein":String(n);
const opWord=op=>op==="+"?"plus":op==="-"?"minus":"mal";
const opSym=op=>op==="+"?"+":op==="-"?"−":"·";
const sayEq=(t,withRes)=>`${t.a} ${opWord(t.op)} ${t.b}${withRes?` ist ${res(t)}`:""}`;
const res=t=>t.op==="+"?t.a+t.b:t.op==="-"?t.a-t.b:t.a*t.b;
const showEq=(t,r)=>`${t.a} ${opSym(t.op)} ${t.b} = ${r===undefined?'<span class="q">?</span>':r}`;
/* Zehnerfeld (2 × 5, "Kraft der Fünf"); bis 20 zwei Felder */
function frames(cells,split){const nf=Math.max(1,Math.ceil(cells.length/10));let h="";
 for(let f=0;f<nf;f++){h+=`<div class="frame${split&&f===0?" ten":""}">`;for(let k=0;k<10;k++){const c=cells[f*10+k];h+=`<span class="cell">${c?`<i class="dot ${c}"></i>`:""}</span>`}h+="</div>"}
 return `<div class="frames" aria-hidden="true">${h}</div>`}
/* ab 21: Zehnerstangen und Einerwürfel */
function rods(n,goneT=0,goneU=0){const t=Math.floor(n/10),u=n%10;
 return `<div class="rods" aria-hidden="true">${Array.from({length:t},(_,k)=>`<span class="rod${k>=t-goneT?" gone":""}">${"<i></i>".repeat(10)}</span>`).join("")}${u?`<span class="units">${Array.from({length:u},(_,k)=>`<i${k>=u-goneU?' class="gone"':""}></i>`).join("")}</span>`:""}</div>`}
/* Einmaleins: a Gruppen mit je b Punkten */
const groups=(a,b)=>`<div class="groups" style="--gs:${Math.max(a,b)>=8?12:Math.max(a,b)>=6?15:20}px" aria-hidden="true">${Array.from({length:a},()=>`<span class="grp">${"<i></i>".repeat(b)}</span>`).join("")}</div>`;
/* Bild zu einer Aufgabe: Zehnerfeld bis 20, darüber Stangen und Würfel, beim Mal Gruppen */
function calcPic(t){if(t.op==="·")return groups(t.a,t.b);
 if(t.a<=20&&t.b<=20)return frames(t.op==="+"?[...Array(t.a).fill("d1"),...Array(t.b).fill("d2")]:[...Array(t.a-t.b).fill("d1"),...Array(t.b).fill("gone")]);
 return t.op==="+"?`<div class="rodsum">${rods(t.a)}<span class="plus">+</span>${rods(t.b)}</div>`:rods(t.a,Math.floor(t.b/10),t.b%10)}
const qty=n=>n<=20?frames(Array(n).fill("d1")):rods(n);
const zeText=n=>{const z=Math.floor(n/10),u=n%10;return n<10?"":n===100?"10 Zehner":`${z} Zehner${u?` · ${u} Einer`:""}`};
const zeSay=n=>{const z=Math.floor(n/10),u=n%10;return n<10?"":n===100?"10 Zehner.":`${zw(z)} Zehner${u?` und ${zw(u)} Einer`:""}.`.replace(/^./,c=>c.toUpperCase())};
const rnd=(a,b)=>a+Math.floor(Math.random()*(b-a+1));
const reverse=n=>n>=12&&n<100&&n%10&&Math.floor(n/10)!==n%10?(n%10)*10+Math.floor(n/10):null;

function numOpts(n,count,lo,hi){const c=[];const add=v=>{if(v!==n&&v>=0&&v<=100&&!c.includes(v))c.push(v)};
 const r=reverse(n);if(r!==null)add(r);[1,-1,2,-2,10,-10,3,-3].forEach(d=>add(n+d));
 const near=c.filter(v=>v>=lo-2&&v<=hi+2);return shuffle([n,...(near.length>=count-1?near:c).slice(0,count-1)])}
function calcOpts(t,count){const r=res(t),c=[];const add=v=>{if(v!==r&&v>=0&&!c.includes(v))c.push(v)};
 if(t.op==="-")add(t.a+t.b);if(t.op==="·"){add(r+t.b);add(r-t.b);add(t.a+t.b)}if(t.b>=10&&t.op!=="·"){add(r+10);add(r-10)}[1,-1,2,-2,3].forEach(d=>add(r+d));return shuffle([r,...c.slice(0,count-1)])}
function genCalc(L){let a,b;const op=L.ops?L.ops[rnd(0,L.ops.length-1)]:L.op;
 if(L.kind==="cross"){if(op==="+"){a=rnd(2,9);b=rnd(11-a,9)}else{a=rnd(11,18);b=rnd(a-9,9);if(b<=a-10)b=a-9}return {a,b,op}}
 if(L.kind==="tens"){if(op==="+"){a=10*rnd(1,8);b=10*rnd(1,9-a/10)}else{a=10*rnd(2,9);b=10*rnd(1,a/10-1)}return {a,b,op}}
 if(L.kind==="h"){const z=rnd(2,8),u=rnd(1,8),k=rnd(0,2);a=10*z+u;
  if(k===2&&op==="+")b=10*rnd(1,9-z);else if(op==="+")b=rnd(1,9-u);else if(k===2)b=10*rnd(1,z-1);else{a=10*z+rnd(2,9);b=rnd(1,a%10-1)}return {a,b,op}}
 if(L.kind==="mul"){b=L.facs[rnd(0,L.facs.length-1)];a=rnd(1,10);return {a,b,op:"·"}}
 if(L.op==="+"){if(L.teen){const u=rnd(1,8);a=10+u;b=rnd(1,9-u)}else{a=rnd(1,L.max-1);b=rnd(1,L.max-a)}}
 else{if(L.teen){const u=rnd(2,9);a=10+u;b=rnd(1,u)}else{a=rnd(2,L.max);b=rnd(1,a-1)}}
 return {a,b,op:L.op}}
function calcTasks(L,n){const out=[],seen=new Set();let guard=0;while(out.length<n&&guard++<200){const t=genCalc(L),k=t.a+t.op+t.b;if(!seen.has(k)){seen.add(k);out.push(t)}}return out}

/* Schritte einer Erklärung: Menge zeigen, dazu-/wegnehmen, bei Zahlen über 10 in Zehner und Einer zerlegen */
function calcSteps(t){const {a,b}=t,r=res(t),s=[],A=Array(a).fill("d1"),z=n=>Math.floor(n/10),e=n=>n%10,zw1=n=>n===1?"ein":String(n);
 if(t.op==="·"){const seq=Array.from({length:a},(_,k)=>(k+1)*b).join(", ");
  s.push({html:groups(a,b),eq:`${a} · ${b}`,say:a===1?`1 mal ${b} heißt: eine Gruppe mit ${b}.`:`${a} mal ${b} heißt: ${a} Gruppen mit je ${b}.`});
  s.push({html:groups(a,b),eq:`${a} · ${b}`,say:`Wir zählen immer ${b} weiter: ${seq}.`});
  s.push({html:groups(a,b),eq:`${a} · ${b} = ${r}`,say:`Also ist ${a} mal ${b} gleich ${r}.`});return s}
 if(a>20||b>20||r>20){const tens=b%10===0;
  s.push({html:rods(a),eq:`${a}`,say:e(a)?`${a} sind ${zw1(z(a))} Zehner und ${zw1(e(a))} Einer.`:`${a} sind ${zw1(z(a))} Zehner.`});
  if(t.op==="+"){s.push({html:`<div class="rodsum">${rods(a)}<span class="plus">+</span>${rods(b)}</div>`,eq:`${a} + ${b}`,say:tens?(z(b)===1?"Dazu kommt ein Zehner.":`Dazu kommen ${z(b)} Zehner.`):(b===1?"Dazu kommt ein Einer.":`Dazu kommen ${b} Einer.`)});
   s.push({html:rods(r),eq:`${a} + ${b}`,say:tens?`${z(a)} Zehner plus ${z(b)} Zehner sind ${z(r)} Zehner.`:`${e(a)} Einer plus ${b} Einer sind ${e(r)} Einer.`})}
  else{s.push({html:rods(a,z(b)*(tens?1:0),tens?0:b),eq:`${a} − ${b}`,say:tens?(z(b)===1?"Wir nehmen einen Zehner weg.":`Wir nehmen ${z(b)} Zehner weg.`):(b===1?"Wir nehmen einen Einer weg.":`Wir nehmen ${b} Einer weg.`)});
   s.push({html:rods(r),eq:`${a} − ${b}`,say:tens?`${z(a)} Zehner minus ${z(b)} Zehner sind ${z(r)} Zehner.`:`${e(a)} Einer minus ${b} Einer ${e(r)===1?"ist ein Einer":`sind ${e(r)} Einer`}.`})}
  s.push({html:rods(r),eq:showEq(t,r).replace(/<[^>]+>/g,""),say:`Also ist ${sayEq(t)} gleich ${r}.`});return s}
 if(t.op==="+"&&a<10&&r>10){const f=10-a,rest=b-f,C=[...A,...Array(b).fill("d2")];
  s.push({cells:A,eq:`${a}`,say:`Das sind ${a}.`});
  s.push({cells:[...A,...Array(f).fill("d2")],split:1,eq:`${a} + ${f} = 10`,say:`Wir füllen bis 10 auf: ${a} plus ${f} sind 10.`});
  s.push({cells:C,split:1,eq:`10 + ${rest}`,say:`${b} sind ${f} und ${rest}. Dann kommen noch ${rest} dazu.`});
  s.push({cells:C,split:1,eq:`${a} + ${b} = ${r}`,say:`10 und ${rest} sind ${r}. Also ist ${a} plus ${b} gleich ${r}.`});return s}
 if(t.op==="-"&&a>10&&r<10){const u=a-10,rest=b-u;
  s.push({cells:A,eq:`${a}`,say:`Das sind ${a}.`});
  s.push({cells:[...Array(10).fill("d1"),...Array(u).fill("gone")],split:1,eq:`${a} − ${u} = 10`,say:`Erst bis 10: ${a} minus ${u} sind 10.`});
  s.push({cells:[...Array(r).fill("d1"),...Array(b).fill("gone")],split:1,eq:`10 − ${rest}`,say:`${b} sind ${u} und ${rest}. Dann nehmen wir noch ${rest} weg.`});
  s.push({cells:[...Array(r).fill("d1"),...Array(b).fill("gone")],split:1,eq:`${a} − ${b} = ${r}`,say:`Also ist ${a} minus ${b} gleich ${r}.`});return s}
 if(t.op==="+"){const C=[...A,...Array(b).fill("d2")];
  s.push({cells:A,eq:`${a}`,say:a===1?"Das ist einer.":`Das sind ${a}.`});
  s.push({cells:C,eq:`${a} + ${b}`,say:b===1?"Dazu kommt noch einer.":`Dazu kommen ${b}.`});
  if(a>10){const u=a-10;s.push({cells:C,split:1,eq:`${a} + ${b}`,say:`${a} sind 10 und ${u}. ${u} plus ${b} sind ${u+b}.`});
   s.push({cells:C,split:1,eq:`${a} + ${b} = ${r}`,say:`10 und ${u+b} sind ${r}. Also ist ${a} plus ${b} gleich ${r}.`})}
  else s.push({cells:C,eq:`${a} + ${b} = ${r}`,say:`Zusammen sind es ${r}. ${a} plus ${b} ist ${r}.`})}
 else{const C=[...Array(a-b).fill("d1"),...Array(b).fill("gone")];
  s.push({cells:A,eq:`${a}`,say:`Das sind ${a}.`});
  s.push({cells:C,eq:`${a} − ${b}`,say:b===1?"Wir nehmen einen weg.":`Wir nehmen ${b} weg.`});
  if(a>10){const u=a-10;s.push({cells:C,split:1,eq:`${a} − ${b}`,say:`${a} sind 10 und ${u}. ${u} minus ${b} sind ${u-b}.`});
   s.push({cells:C,split:1,eq:`${a} − ${b} = ${r}`,say:`10 und ${u-b} sind ${r}. Also ist ${a} minus ${b} gleich ${r}.`})}
  else s.push({cells:C,eq:`${a} − ${b} = ${r}`,say:`Übrig bleiben ${r}. ${a} minus ${b} ist ${r}.`})}
 return s}
function explainRun(t,box){const my=++Speech.gen;const steps=calcSteps(t);
 const run=(async()=>{for(const st of steps){if(Speech.gen!==my)return;
  box.innerHTML=`<div class="eqline">${st.eq}</div>${st.html||frames(st.cells,st.split)}<p class="say">${st.say}</p>`;
  await Speech.say(st.say,{keep:true});await wait((P()&&P().tts)?350:1800)}})();
 Speech.current=run;return run}

function startNum(type){const [lo,hi]=L.range;
 if(type==="zentdecken"){G={type,pages:L.pages,i:0};return discoverNum()}
 const pool=shuffle(Array.from({length:hi-lo+1},(_,k)=>lo+k));G={type,tasks:pool.slice(0,ROUND),i:0,ok:0,wrong:0};taskNum()}
function startCalc(type){if(type==="sogehts"){G={type,pages:calcTasks(L,4),i:0};return discoverCalc()}
 G={type,tasks:calcTasks(L,ROUND),i:0,ok:0,wrong:0};taskCalc()}

function discoverNum(){const n=G.pages[G.i];const text=n===0?"0. Hier ist kein Punkt.":`${n}. ${zeSay(n)}`.trim();
 view(`${topbar(dotsN(G.pages.length,G.i),false)}
 <div class="stage"><div class="prompt numpage" style="flex:1"><div class="bignum">${n}</div><div>${qty(n)}${n>=10?`<p class="zetext">${zeText(n)}</p>`:""}</div></div>
 <div class="navrow">${T("","Zurück","◀ Zurück",`id="prev" ${G.i===0?"disabled":""}`)}${T("primary","Hören","🔊 Hören",'id="hear"')}${T("","Weiter","Weiter ▶",'id="next"')}</div></div>`,true);
 const speak=()=>{Speech.say(text);Input.refresh()};speak();
 bind("back",lesson);bind("hear",speak);bind("prev",()=>{G.i=Math.max(0,G.i-1);discoverNum()});
 bind("next",()=>{if(G.i<G.pages.length-1){G.i++;discoverNum()}else{const p=P();(p.prog[L.id]=p.prog[L.id]||{}).zentdecken=1;save();result(1,1,"Du hast alle Zahlen angeschaut!")}})}

function taskNum(){const p=P(),t=G.tasks[G.i];G.wrong=0;const n=Math.min(p.choices,4),[lo,hi]=L.range;
 const opts=numOpts(t,n,lo,hi);let prompt,say;
 if(G.type==="wieviele"){prompt=`<div>${qty(t)}</div><p class="ask">Wie viele sind es?</p>`;
  say=t<=10?"Wie viele Punkte sind es?":t<=20?"Wie viele Punkte sind es? Ein volles Feld sind 10.":"Wie viele sind es? Eine Stange sind 10, ein Würfel ist 1."}
 else{prompt=`<div class="pic" aria-hidden="true">👂</div><p class="ask">Welche Zahl hörst du?</p>`;say=`Welche Zahl hörst du? ${t}.`}
 view(`${topbar(dotsN(G.tasks.length,G.i))}<div class="stage"><div class="prompt">${prompt}</div>
 <div class="choices" style="--n:${n}">${opts.map(v=>T("choice num",String(v),String(v),`data-v="${v}" aria-label="${v}"`)).join("")}</div>
 <div class="feedback" id="fb"></div></div>`,true);
 Speech.say(say);Input.refresh();
 bind("back",lesson);bind("again",()=>{Speech.say(G.type==="zhoeren"?`${t}.`:say);Input.refresh()});
 app.querySelectorAll(".choice").forEach(b=>b.onclick=async()=>{const myG=G;const fb=document.getElementById("fb"),v=+b.dataset.v;
  if(v===t){Input.pause(true);b.classList.add("right");track("Z:"+t,!G.wrong);if(!G.wrong)G.ok++;app.querySelectorAll(".choice").forEach(x=>x.disabled=true);
   const msg=PRAISE[Math.random()*PRAISE.length|0];fb.className="feedback ok";fb.textContent=`${msg} ${t}${t>=10?" – "+zeText(t):""}`;
   await Speech.say(G.type==="wieviele"?`${msg} Es sind ${t}.`:`${msg} ${t}.`);await wait(500);if(G!==myG)return;G.i++;G.i<G.tasks.length?taskNum():finish()}
  else{G.wrong++;b.classList.add("wrong");b.disabled=true;fb.className="feedback no";Input.pause(true);let s;
   const z=Math.floor(t/10),u=t%10;
   if(G.type==="zhoeren"&&reverse(t)===v){s=`Das ist ${v}. Bei ${t} hörst du zuerst die ${u}. Geschrieben wird aber zuerst die ${z}, denn das sind ${zw(z)} Zehner.`}
   else if(G.type==="zhoeren"){s=`Das ist ${v}. Hör genau: ${t}.`}
   else if(t<=10){s=`Noch nicht. Wir zählen zusammen: ${Array.from({length:t},(_,k)=>k+1).join(", ")}.`}
   else if(t<=20){s="Noch nicht. Ein volles Feld sind 10."+(u===1?" Dazu kommt noch einer.":u?` Dazu kommen ${u}.`:t===20?" Das sind 2 Zehner.":"")}
   else s=`Noch nicht. Zähle die Stangen: ${zw(z)} Zehner.`+(u?` Dann die Würfel: ${zw(u)} Einer.`:"");
   fb.textContent=s.replace(/ Wir zählen.*/,"").replace(/\. Hör genau.*/,". Hör genau hin.");
   await Speech.say(s);Input.pause(false);Input.refresh()}})}

function discoverCalc(){const t=G.pages[G.i];
 view(`${topbar(dotsN(G.pages.length,G.i),false)}
 <div class="stage"><div class="prompt explain" id="ex" style="flex:1"></div>
 <div class="navrow">${T("","Zurück","◀ Zurück",`id="prev" ${G.i===0?"disabled":""}`)}${T("primary","Nochmal erklären","🔊 Nochmal",'id="hear"')}${T("","Weiter","Weiter ▶",'id="next"')}</div></div>`,true);
 const ex=document.getElementById("ex");const go=()=>{explainRun(t,ex);Input.refresh()};go();
 bind("back",lesson);bind("hear",go);bind("prev",()=>{G.i=Math.max(0,G.i-1);discoverCalc()});
 bind("next",()=>{if(G.i<G.pages.length-1){G.i++;discoverCalc()}else{const p=P();(p.prog[L.id]=p.prog[L.id]||{}).sogehts=1;save();result(1,1,"Du kennst jetzt den Rechenweg!")}})}

function taskCalc(){const p=P(),t=G.tasks[G.i],r=res(t);G.wrong=0;const n=Math.min(p.choices,4);const opts=calcOpts(t,n);
 const pic=G.type==="bildrechnen"?calcPic(t):"";
 const say=`Wie viel ist ${sayEq(t)}?`;
 view(`${topbar(dotsN(G.tasks.length,G.i))}<div class="stage"><div class="prompt explain" id="ex"><div class="eqline big" id="eq">${showEq(t)}</div>${pic}</div>
 <div class="choices" style="--n:${n}">${opts.map(v=>T("choice num",String(v),String(v),`data-v="${v}" aria-label="${v}"`)).join("")}</div>
 <div class="feedback" id="fb"></div></div>`,true);
 Speech.say(say);Input.refresh();
 bind("back",lesson);bind("again",()=>{Speech.say(say);Input.refresh()});
 app.querySelectorAll(".choice").forEach(b=>b.onclick=async()=>{const myG=G;const fb=document.getElementById("fb"),v=+b.dataset.v;
  if(v===r){Input.pause(true);b.classList.add("right");track("R:"+L.id+":"+t.a+t.op+t.b,!G.wrong);if(!G.wrong)G.ok++;app.querySelectorAll(".choice").forEach(x=>x.disabled=true);
   const eq=document.getElementById("eq");if(eq)eq.innerHTML=showEq(t,r);
   const msg=PRAISE[Math.random()*PRAISE.length|0];fb.className="feedback ok";fb.textContent=`${msg} ${t.a} ${opSym(t.op)} ${t.b} = ${r}`;
   await Speech.say(`${msg} ${sayEq(t,true)}.`);await wait(500);if(G!==myG)return;G.i++;G.i<G.tasks.length?taskCalc():finish()}
  else{G.wrong++;b.classList.add("wrong");b.disabled=true;fb.className="feedback no";fb.textContent="Noch nicht. Ich erkläre es dir.";Input.pause(true);
   await Speech.say("Noch nicht. Ich erkläre es dir.");await explainRun(t,document.getElementById("ex"));if(G!==myG)return;
   fb.textContent="Jetzt du: Welche Zahl ist richtig?";Input.pause(false);Input.refresh()}})}

/* ---------- Bereich für Erwachsene ---------- */
/* ---------- Malen: Ausmalbilder zum Antippen und freies Malen ---------- */
/* Hinweis auf die Bücher: bewusst ohne Link (Regeln für Kinder-Apps in den Stores) */
const BOOKS={name:"Die Malbücher von Tim Kipper",
 list:[{id:"einfach",t:"Einfach malen & basteln",d:"Spezial-Ausgabe in Leichter Sprache: große Formen, dicke Linien, Malen, Schneiden und Kleben",app:"Einfache Bilder"},
  {id:"lernen",t:"Malen und lernen",d:"Reihe „Lernen“, ab 5 Jahren: Buchstaben nachspuren, Silben klatschen, Zählen und Rechnen",app:"Bilder zu den Buchstaben"},
  {id:"spass",t:"Mal mit mir!",d:"Reihe „Spaß & Entdecken“, ab 3 Jahren: Tiere und Fahrzeuge mit dicken Linien",app:"Tiere"},
  {id:"kreativ",t:"Natur & Muster",d:"Reihe „Kreativ & Entspannen“: Mandalas und Motive für Jugendliche und Erwachsene",app:""}],
 hint:"Alle Bilder stammen aus den Malbüchern von Tim Kipper: „Einfach malen & basteln“, „Malen und lernen“ und „Mal mit mir!“. Darin gibt es noch viel mehr zum Ausmalen und Basteln."};
/* Ausmalbilder aus Tims Malbüchern (motifs.js): {id,w,l,books,n,lvl,src} */
const MOTIFS=MOTIF_LIST;
const motifUrl=m=>m.src;
const LVL=["","leicht","mittel","knifflig"];
const PSZ=800;const hex=c=>[1,3,5].map(i=>parseInt(c.slice(i,i+2),16));
/* Zerlegt ein Linienbild in Flächen (funktioniert auch mit Bildern aus den Malbüchern) */
async function prepMotif(m){if(m.prep)return m.prep;
 const img=new Image();img.src=m.src;await img.decode();
 const c=document.createElement("canvas");c.width=c.height=PSZ;const g=c.getContext("2d");g.fillStyle="#fff";g.fillRect(0,0,PSZ,PSZ);g.drawImage(img,0,0,PSZ,PSZ);
 const d=g.getImageData(0,0,PSZ,PSZ).data,N=PSZ*PSZ,raw=new Int32Array(N).fill(-1),line=new Uint8Array(N);
 for(let i=0;i<N;i++)line[i]=(d[i*4]+d[i*4+1]+d[i*4+2])<510?1:0;
 const stack=new Int32Array(N),regs=[];
 for(let s=0;s<N;s++){if(line[s]||raw[s]!==-1)continue;const id=regs.length,px=[];let sp=0,sx=0,sy=0;stack[sp++]=s;raw[s]=id;
  while(sp){const p=stack[--sp],x=p%PSZ,y=(p/PSZ)|0;px.push(p);sx+=x;sy+=y;
   const nb=[x>0?p-1:-1,x<PSZ-1?p+1:-1,y>0?p-PSZ:-1,y<PSZ-1?p+PSZ:-1];
   for(const q of nb)if(q>=0&&!line[q]&&raw[q]===-1){raw[q]=id;stack[sp++]=q}}
  regs.push({px:Uint32Array.from(px),cx:sx/px.length,cy:sy/px.length})}
 const keep=regs.map((r,i)=>({r,i})).filter(o=>o.r.px.length>=150).sort((a,b)=>Math.round(a.r.cy/90)-Math.round(b.r.cy/90)||a.r.cx-b.r.cx);
 const map=new Int32Array(regs.length).fill(-1);keep.forEach((o,k)=>map[o.i]=k);
 const lab=new Int32Array(N);for(let i=0;i<N;i++)lab[i]=raw[i]<0?-1:map[raw[i]];
 const out=keep.map(o=>{const r=o.r;let best=r.px[0],bd=1e18;for(const p of r.px){const dx=p%PSZ-r.cx,dy=((p/PSZ)|0)-r.cy,dd=dx*dx+dy*dy;if(dd<bd){bd=dd;best=p}}
  return {px:r.px,ax:best%PSZ,ay:(best/PSZ)|0}});
 return (m.prep={c,lab,regs:out})}
let PM=null;
function malMenu(){const p=P();PM=null;const scan=Input.mode().startsWith("scan");
 view(`${kidBar("home","Zurück","🎨 Malen")}
 <div class="chapters malen">${BOOKS.list.filter(bk=>bk.app).map(bk=>{const ms=MOTIFS.filter(m=>m.books.includes(bk.id));if(!ms.length)return "";
  return `<section class="chapter c5" aria-label="${bk.app}"><h2 class="chtitle">${bk.app}</h2>
 <div class="motifs">${ms.map(m=>T("motif",m.w,`<span class="mthumb" aria-hidden="true"><img src="${m.src}" alt=""></span><b>${m.w}</b>${m.l&&bk.id==="lernen"?`<span class="ml">${fmtL1(m.l)} wie ${m.w}</span>`:""}<span class="lvl l${m.lvl}">${LVL[m.lvl]}</span>${p.paint&&p.paint[m.id]?'<span class="chip">angefangen</span>':""}`,`data-m="${m.id}"`)).join("")}</div></section>`}).join("")}
 <section class="chapter c5" aria-label="Freies Malen und meine Bilder"><h2 class="chtitle">Freies Malen</h2>
 <div class="motifs">${T("motif",`Freies Malen`,`<span class="mthumb big" aria-hidden="true">🖌️</span><b>Leeres Blatt</b>`,`id="free" ${scan?"disabled":""}`)}</div>
 ${p.gallery.length?'<h2 class="chtitle">Meine Bilder</h2>':""}
 <div class="gallery">${p.gallery.map((g,i)=>T("gpic",`Mein Bild ${i+1}`,`<img src="${g.img}" alt="">`,`data-g="${i}"`)).join("")}</div></section></div>`,true);
 Speech.say("Was möchtest du malen?");Input.refresh();bind("home",world);bind("album",()=>album(menu));bind("free",freePaint);
 app.querySelectorAll("[data-m]").forEach(b=>b.onclick=()=>paintOpen(MOTIFS.find(m=>m.id===b.dataset.m),malMenu));
 app.querySelectorAll("[data-g]").forEach(b=>b.onclick=()=>showPic(+b.dataset.g))}
async function paintOpen(m,ret){const p=P();const prep=await prepMotif(m);const sv=p.paint&&p.paint[m.id];
 PM={m,prep,ret:ret||malMenu,cols:sv&&sv.length===prep.regs.length?sv.slice():Array(prep.regs.length).fill(null),color:null,undo:[],phase:"color",hl:-1};
 paintView(true)}
function paintView(first){const scan=Input.mode().startsWith("scan"),area=scan&&PM.phase==="area";
 view(`<div class="bar paintbar">${T("","Zurück","◀ Bilder",`id="back" ${area?"disabled":""}`)}<div class="grow"><h1 class="hi">${PM.m.w}</h1></div>${T("","Rückgängig","↶ Rückgängig",`id="undo" ${area||!PM.undo.length?"disabled":""}`)}${T("primary","Fertig","✓ Fertig",`id="done" ${area?"disabled":""}`)}</div>
 <div class="paint"><div class="pwrap"><canvas id="pc" width="${PSZ}" height="${PSZ}" role="img" aria-label="Ausmalbild ${PM.m.w}"></canvas><canvas id="po" width="${PSZ}" height="${PSZ}" aria-hidden="true"></canvas>
 ${PM.prep.regs.map((r,i)=>`<button class="tgt reg" data-r="${i}" data-say="" style="left:${r.ax/PSZ*100}%;top:${r.ay/PSZ*100}%" aria-label="Fläche ${i+1}" ${area?"":"disabled"}></button>`).join("")}</div>
 <div class="pal" role="group" aria-label="Farben">${area?T("primary swap","Andere Farbe",`<i style="background:${PM.color}"></i><span>Andere Farbe</span>`,'id="swap"'):COLORS.map(([n,c])=>T("col"+(PM.color===c?" on":""),n,`<i style="background:${c}"></i><span>${n}</span>`,`data-c="${c}" aria-pressed="${PM.color===c}"`)).join("")}</div></div>`,true);
 paintRender();
 if(first)Speech.say(scan?"Wähle eine Farbe.":"Wähle eine Farbe. Dann tippe auf eine Fläche.");
 bind("back",()=>PM.ret());bind("done",paintDone);
 bind("undo",()=>{const u=PM.undo.pop();if(u){PM.cols[u[0]]=u[1];paintSave();paintView()}});
 bind("swap",()=>{PM.phase="color";PM.hl=-1;paintView();Speech.say("Wähle eine Farbe.")});
 app.querySelectorAll("[data-c]").forEach(b=>b.onclick=()=>{PM.color=b.dataset.c;const n=COLORS.find(x=>x[1]===PM.color)[0];
  if(scan){PM.phase="area";paintView();Speech.say(n+".")}else{app.querySelectorAll("[data-c]").forEach(x=>{x.classList.toggle("on",x===b);x.setAttribute("aria-pressed",x===b)});Speech.say(n+".")}});
 app.querySelectorAll(".reg").forEach(b=>{const i=+b.dataset.r;b.onclick=()=>{paintFill(i);Input.startAt=i+1;Input.refresh()};
  b.addEventListener("scanfocus",()=>{PM.hl=i;paintOverlay()})});
 const cv=document.getElementById("pc");
 cv.addEventListener("click",e=>{if(Input.mode().startsWith("scan"))return;const r=regAt(e);if(r>=0)paintFill(r)});
 let dw=null,dr=-1;cv.addEventListener("pointermove",e=>{if(Input.mode()!=="dwell")return;const r=regAt(e);if(r===dr)return;dr=r;clearTimeout(dw);PM.hl=r;paintOverlay();
  if(r>=0)dw=setTimeout(()=>{paintFill(r);dr=-1;PM.hl=-1;paintOverlay()},P().dwellMs)});
 cv.addEventListener("pointerleave",()=>{clearTimeout(dw);dr=-1;PM.hl=-1;paintOverlay()})}
function regAt(e){const cv=document.getElementById("pc"),b=cv.getBoundingClientRect();
 const x=Math.floor((e.clientX-b.left)/b.width*PSZ),y=Math.floor((e.clientY-b.top)/b.height*PSZ);return x<0||y<0||x>=PSZ||y>=PSZ?-1:PM.prep.lab[y*PSZ+x]}
function paintFill(i){if(!PM.color){Speech.say("Wähle zuerst eine Farbe.");return}
 if(PM.cols[i]===PM.color)return;PM.undo.push([i,PM.cols[i]]);PM.undo=PM.undo.slice(-30);PM.cols[i]=PM.color;paintSave();paintRender();
 const u=document.getElementById("undo");if(u&&!(Input.mode().startsWith("scan")&&PM.phase==="area"))u.disabled=false}
function paintSave(){const p=P();p.paint=p.paint||{};p.paint[PM.m.id]=PM.cols;save()}
function paintRender(){const cv=document.getElementById("pc");if(!cv)return;const g=cv.getContext("2d"),im=g.createImageData(PSZ,PSZ),D=im.data;D.fill(255);
 PM.prep.regs.forEach((r,i)=>{const c=PM.cols[i];if(!c)return;const [R,G2,B]=hex(c);for(const p of r.px){const k=p*4;D[k]=R;D[k+1]=G2;D[k+2]=B}});
 g.putImageData(im,0,0);g.globalCompositeOperation="multiply";g.drawImage(PM.prep.c,0,0);g.globalCompositeOperation="source-over";paintOverlay()}
function paintOverlay(){const o=document.getElementById("po");if(!o)return;const g=o.getContext("2d");g.clearRect(0,0,PSZ,PSZ);if(!(PM.hl>=0))return;
 const im=g.createImageData(PSZ,PSZ),D=im.data;for(const p of PM.prep.regs[PM.hl].px){const k=p*4;D[k]=255;D[k+1]=176;D[k+2]=0;D[k+3]=140}g.putImageData(im,0,0)}
function snapshot(){const cv=document.getElementById("pc"),t=document.createElement("canvas");t.width=t.height=600;const g=t.getContext("2d");g.fillStyle="#fff";g.fillRect(0,0,600,600);g.drawImage(cv,0,0,600,600);return t.toDataURL("image/jpeg",.85)}
function addGallery(img,m){const p=P();p.gallery=[{img,m,ts:Date.now()},...(p.gallery||[])].slice(0,12);save()}
function paintDone(){const img=snapshot();if(!PM.free&&!PM.cols.some(Boolean)){Speech.say("Male zuerst etwas an.");return}
 addGallery(img,PM.free?"frei":PM.m.id);const m=PM.m,free=PM.free,ret=PM.ret;
 const got=giveSticker(P(),free?"frei:"+new Date().toDateString():"p:"+m.id,free?[]:[m.id]);
 view(`<div class="result"><h2>Toll gemalt!</h2>${got?newSticker(got,true):""}<img class="donepic" src="${img}" alt="Dein fertiges Bild">
 <div class="rowbtns">${T("primary","Weiter malen","🎨 Weiter malen",'id="more"')}${T("","Drucken","🖨️ Drucken",'id="print"')}${T("","Zur Bildauswahl","Zur Bildauswahl",'id="menu"')}</div></div>`,true);
 Speech.say(got?`Toll gemalt! Du bekommst einen Sticker: ${got.w}.`:"Toll gemalt!");Input.refresh();
 bind("more",()=>free?freePaint():paintOpen(m,ret));bind("print",()=>printImg(img,free?"Mein Bild":m.w));bind("menu",malMenu)}
function showPic(i){const p=P(),g=p.gallery[i];if(!g)return malMenu();
 view(`<div class="result"><img class="donepic" src="${g.img}" alt="Mein Bild"><div class="rowbtns">${T("","Zurück","◀ Zurück",'id="menu"')}${T("","Drucken","🖨️ Drucken",'id="print"')}</div></div>`,true);
 Input.refresh();bind("menu",malMenu);bind("print",()=>printImg(g.img,"Mein Bild"))}
function printImg(src,title){let pr=document.getElementById("print-area");if(!pr){pr=document.createElement("div");pr.id="print-area";document.body.appendChild(pr)}
 pr.innerHTML=`<h1>${esc(title)}</h1><img src="${src}" alt=""><p>${esc(BOOKS.hint)}</p>`;const im=pr.querySelector("img");
 const go=()=>{try{window.print()}catch(e){}};im.complete?setTimeout(go,50):im.onload=go}
/* Freies Malen mit Finger oder Maus */
function freePaint(){PM={free:true,color:"#1E63C8",size:22,undo:[],ret:malMenu};
 const SZ=[["Dünn",10],["Mittel",22],["Dick",44]];
 view(`<div class="bar paintbar">${T("","Zurück","◀ Bilder",'id="back"')}<div class="grow"><h1 class="hi">Freies Malen</h1></div>${T("","Rückgängig","↶ Rückgängig",'id="undo"')}${T("","Neues Blatt","🗑 Neu",'id="clear"')}${T("primary","Fertig","✓ Fertig",'id="done"')}</div>
 <div class="paint"><div class="pwrap"><canvas id="pc" width="${PSZ}" height="${PSZ}" role="img" aria-label="Leeres Blatt zum Malen"></canvas></div>
 <div class="pal" role="group" aria-label="Farben und Pinsel">${COLORS.map(([n,c])=>T("col"+(PM.color===c?" on":""),n,`<i style="background:${c}"></i><span>${n}</span>`,`data-c="${c}"`)).join("")}
 ${SZ.map(([n,s])=>T("col sz"+(PM.size===s?" on":""),n+"er Pinsel",`<i style="width:${Math.max(10,s*.8)}px;height:${Math.max(10,s*.8)}px;background:var(--fg)"></i><span>${n}</span>`,`data-s2="${s}"`)).join("")}</div></div>`,true);
 Speech.say("Male mit dem Finger.");Input.refresh();
 const cv=document.getElementById("pc"),g=cv.getContext("2d");g.fillStyle="#fff";g.fillRect(0,0,PSZ,PSZ);g.lineCap=g.lineJoin="round";
 let down=false,last=null;const pt=e=>{const b=cv.getBoundingClientRect();return [(e.clientX-b.left)/b.width*PSZ,(e.clientY-b.top)/b.height*PSZ]};
 cv.addEventListener("pointerdown",e=>{down=true;cv.setPointerCapture(e.pointerId);PM.undo.push(g.getImageData(0,0,PSZ,PSZ));PM.undo=PM.undo.slice(-8);last=pt(e);
  g.fillStyle=PM.color;g.beginPath();g.arc(last[0],last[1],PM.size/2,0,7);g.fill()});
 cv.addEventListener("pointermove",e=>{if(!down)return;const q=pt(e);g.strokeStyle=PM.color;g.lineWidth=PM.size;g.beginPath();g.moveTo(last[0],last[1]);g.lineTo(q[0],q[1]);g.stroke();last=q});
 ["pointerup","pointercancel"].forEach(t=>cv.addEventListener(t,()=>{down=false}));
 bind("back",malMenu);bind("done",paintDone);bind("undo",()=>{const u=PM.undo.pop();if(u)g.putImageData(u,0,0)});
 let arm=false;bind("clear",()=>{if(!arm){arm=true;Speech.say("Nochmal tippen, dann ist das Blatt leer.");setTimeout(()=>arm=false,3000);return}
  PM.undo.push(g.getImageData(0,0,PSZ,PSZ));g.fillStyle="#fff";g.fillRect(0,0,PSZ,PSZ);arm=false});
 app.querySelectorAll("[data-c]").forEach(b=>b.onclick=()=>{PM.color=b.dataset.c;app.querySelectorAll("[data-c]").forEach(x=>x.classList.toggle("on",x===b));Speech.say(COLORS.find(x=>x[1]===PM.color)[0]+".")});
 app.querySelectorAll("[data-s2]").forEach(b=>b.onclick=()=>{PM.size=+b.dataset.s2;app.querySelectorAll("[data-s2]").forEach(x=>x.classList.toggle("on",x===b))})}

/* ---------- Basteln: Schritt-für-Schritt-Anleitungen mit Bastelbögen aus „Einfach malen & basteln“ ---------- */
const CR=CRAFTS;
const TOOL_SVG={
 schere:`<svg viewBox="0 0 64 64" aria-hidden="true"><g fill="none" stroke="currentColor" stroke-width="4.5" stroke-linecap="round"><circle cx="14" cy="20" r="8"/><circle cx="14" cy="44" r="8"/><path d="M21 24 L56 41 M21 40 L56 23"/></g></svg>`,
 stift:`<svg viewBox="0 0 64 64" aria-hidden="true"><g fill="none" stroke="currentColor" stroke-width="4.5" stroke-linejoin="round" stroke-linecap="round"><path d="M10 54 L14 40 L42 12 L52 22 L24 50 Z"/><path d="M36 18 L46 28 M14 40 L24 50"/></g></svg>`,
 kleber:`<svg viewBox="0 0 64 64" aria-hidden="true"><g fill="none" stroke="currentColor" stroke-width="4.5" stroke-linejoin="round" stroke-linecap="round"><rect x="21" y="24" width="22" height="34" rx="3"/><rect x="23" y="8" width="18" height="16" rx="2" fill="currentColor"/><path d="M28 36 H36 M28 44 H36"/></g></svg>`,
 bogen:`<svg viewBox="0 0 64 64" aria-hidden="true"><g fill="none" stroke="currentColor" stroke-width="4.5" stroke-linejoin="round"><path d="M14 6 H40 L52 18 V58 H14 Z"/><path d="M40 6 V18 H52"/><path d="M20 36 H46" stroke-dasharray="5 4"/></g></svg>`,
 haken:`<svg viewBox="0 0 64 64" aria-hidden="true"><circle cx="32" cy="32" r="26" fill="none" stroke="currentColor" stroke-width="4.5"/><path d="M19 33 L28 42 L46 22" fill="none" stroke="currentColor" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/></svg>`};
/* Bildausschnitte aus den Bastelbögen werden im Browser zugeschnitten */
const cropImg=(c,cls="")=>`<img class="crop ${cls}" data-p="${c.p}" data-r="${c.r.join(",")}" alt="">`;
const _pg={},_cr={};
function pageImg(k){return _pg[k]||(_pg[k]=new Promise(res=>{const im=new Image();im.onload=()=>res(im);im.onerror=()=>res(null);im.src=CR.pages[k]}))}
async function hydrateCrops(){for(const el of app.querySelectorAll("img.crop:not([src])")){const key=el.dataset.p+"|"+el.dataset.r;
 if(!_cr[key]){const im=await pageImg(el.dataset.p);if(!im)continue;const [x0,y0,x1,y1]=el.dataset.r.split(",").map(Number);
  const sw=(x1-x0)*im.width,sh=(y1-y0)*im.height,sc=Math.min(1,900/Math.max(sw,sh)),c=document.createElement("canvas");
  c.width=Math.round(sw*sc);c.height=Math.round(sh*sc);const g=c.getContext("2d");g.fillStyle="#fff";g.fillRect(0,0,c.width,c.height);
  g.drawImage(im,x0*im.width,y0*im.height,sw,sh,0,0,c.width,c.height);_cr[key]=c.toDataURL("image/png")}
 el.src=_cr[key]}}
const craftBook=()=>BOOKS.list.find(b=>b.id===(CR.book||"einfach"));
function bastelMenu(){const p=P();p.craft=p.craft||{};const bk=craftBook();
 view(`${kidBar("home","Zurück","✂️ Basteln")}
 <div class="chapters malen"><section class="chapter c6" aria-label="Basteln">
 <div class="motifs">${CR.list.map(c=>{const st=p.craft[c.id];return T("motif",c.t,`<span class="mthumb">${cropImg(c.thumb)}</span><b>${c.t}</b><span class="stufe">${"●".repeat(c.lvl)}${"○".repeat(2-c.lvl)} Stufe ${c.lvl}</span>${st&&st.done?'<span class="chip okc">✓ geschafft</span>':st&&st.i?`<span class="chip">Schritt ${st.i+1} von ${c.steps.length}</span>`:""}`,`data-k="${c.id}"`)}).join("")}</div></section>
 <section class="chapter c6" aria-label="Die Zeichen"><h2 class="chtitle">Die Zeichen</h2>
 <ul class="need">${["stift","schere","kleber","haken"].map(t=>`<li><span class="tool">${TOOL_SVG[t]}</span>${{stift:"Male das Bild an.",schere:"Schneide auf der Linie aus.",kleber:"Klebe das Teil auf.",haken:"Ich bin fertig."}[t]}</li>`).join("")}</ul>
 </section></div>`,true);
 hydrateCrops();Speech.say("Was möchtest du basteln?");Input.refresh();bind("home",world);bind("album",()=>album(menu));
 app.querySelectorAll("[data-k]").forEach(b=>b.onclick=()=>craftIntro(CR.list.find(c=>c.id===b.dataset.k)))}
function craftIntro(c){const st=P().craft[c.id]||{};const need=c.need.map(t=>t==="bogen"&&c.pages.length>1?`${c.pages.length} Bastelbögen`:TOOL_NAME[t]);
 view(`<div class="bar">${T("","Zurück zum Basteln","◀ Basteln",'id="back"')}<div class="grow"><h1 class="hi">${c.t}</h1></div></div>
 <div class="stage"><div class="cintro"><div class="cbig">${cropImg(c.thumb)}</div><div><h2>Das brauchst du:</h2>
 <ul class="need">${c.need.map((t,k)=>`<li><span class="tool">${TOOL_SVG[t]}</span>${need[k]}</li>`).join("")}</ul></div></div>
 <div class="rowbtns">${T("primary","Los geht's","Los geht's ▶",'id="go"')}${st.i&&!st.done?T("",`Weiter bei Schritt ${st.i+1}`,`Weiter bei Schritt ${st.i+1}`,'id="cont"'):""}${T("","Bastelbogen drucken","🖨️ Bastelbogen drucken",'id="print"')}</div></div>`,true);
 hydrateCrops();Speech.say(`${c.t}. Das brauchst du: ${need.join(", ")}.`);Input.refresh();
 bind("back",bastelMenu);bind("go",()=>craftStep(c,0));bind("cont",()=>craftStep(c,st.i));bind("print",()=>printPages(c.pages.map(k=>CR.pages[k])))}
function craftStep(c,i){const s=c.steps[i],p=P();p.craft[c.id]={...(p.craft[c.id]||{}),i};save();const last=i===c.steps.length-1;
 const say=`Schritt ${i+1}. ${s.text}`;
 view(`<div class="bar">${T("","Zurück zum Basteln","◀ Basteln",'id="back"')}<div class="grow">${dotsN(c.steps.length,i)}</div>${T("","Nochmal hören","🔊 Nochmal",'id="again"')}</div>
 <div class="stage cstep"><div class="ctext"><span class="tool big">${TOOL_SVG[s.tool]}</span><p><span class="badge">Schritt ${i+1} von ${c.steps.length}</span><br>${esc(s.text)}</p></div>
 <div class="cimg">${cropImg(s.img)}</div>
 ${s.paint&&MOTIFS.some(m=>m.id===s.paint)?`<div class="rowbtns">${T("","Erst in der App ausmalen","🎨 Erst in der App ausmalen",'id="paint"')}</div>`:""}
 <div class="navrow">${T("","Zurück","◀ Zurück",`id="prev" ${i===0?"disabled":""}`)}${T("","Hören","🔊 Hören",'id="hear"')}${T("primary",last?"Fertig":"Weiter",last?"✓ Fertig":"Weiter ▶",'id="next"')}</div></div>`,true);
 hydrateCrops();Speech.say(say);Input.refresh();
 bind("back",bastelMenu);bind("again",()=>{Speech.say(say);Input.refresh()});bind("hear",()=>{Speech.say(say);Input.refresh()});
 bind("prev",()=>craftStep(c,Math.max(0,i-1)));bind("next",()=>last?craftDone(c):craftStep(c,i+1));
 bind("paint",()=>paintOpen(MOTIFS.find(m=>m.id===s.paint),()=>craftStep(c,i)))}
function craftDone(c){const p=P();p.craft[c.id]={i:0,done:true};save();const got=giveSticker(p,"c:"+c.id,[]);
 view(`<div class="result">${got?newSticker(got,true):""}<h2>Du hast es geschafft!</h2><div class="stars" role="img" aria-label="3 Sterne">${[0,1,2].map(k=>starSvg(true,k)).join("")}</div>
 <div class="cdone">${cropImg(c.steps[c.steps.length-1].img)}</div>
 <div class="rowbtns">${T("primary","Noch etwas basteln","✂️ Noch etwas basteln",'id="menu"')}${T("","Nochmal von vorn","↻ Nochmal",'id="again2"')}</div></div>`,true);
 hydrateCrops();Speech.say(got?`Du hast es geschafft! Du bekommst einen Sticker: ${got.w}.`:"Du hast es geschafft! Toll gemacht.");Input.refresh();bind("menu",bastelMenu);bind("again2",()=>craftStep(c,0))}
function printPages(srcs){let pr=document.getElementById("print-area");if(!pr){pr=document.createElement("div");pr.id="print-area";document.body.appendChild(pr)}
 pr.innerHTML=srcs.map(s=>`<div class="ppage"><img src="${s}" alt=""></div>`).join("");
 const ims=[...pr.querySelectorAll("img")];Promise.all(ims.map(im=>im.complete?1:new Promise(r=>{im.onload=im.onerror=r}))).then(()=>{try{window.print()}catch(e){}})}

let editId=null,delArm=false;
function adult(){S.cur=null;editId=editId&&S.profiles.find(p=>p.id===editId)?editId:S.profiles[0]?.id;delArm=false;renderAdult()}
let adultTab="stand";
const names={entdecken:"Entdecken",anlaut:"Anlaut",wortbild:"Wort & Bild",silben:"Silben entdecken",hoeren:"Silbe hören",bauen:"Wörter bauen",zentdecken:"Zahlen entdecken",wieviele:"Wie viele?",zhoeren:"Zahl hören",sogehts:"So geht's",bildrechnen:"Rechnen mit Bildern",rechnen:"Rechnen",satzlesen:"Sätze lesen",satzbild:"Satz und Bild",luecke:"Lückensatz",kennen:"Gebärden kennenlernen",deuten:"Was bedeutet das?",zeigen:"Welche Gebärde?"};const lnum=id=>{const x=LESSONS.find(y=>y.id===id);return x?lname(x)+" · ":""};
/* Lernstand: was sitzt, was übt das Kind noch? Grundlage sind die erfassten ersten Versuche (track) */
function lernstand(p){const it=p.items||{};
 const agg=keys=>keys.reduce((a,k)=>{const v=it[k];if(v){a[0]+=v[0];a[1]+=v[1]}return a},[0,0]);
 const cls=([ok,n])=>!n?"none":n>=2&&ok/n>=.8?"good":ok/n<.6?"weak":"mid";
 const tip=([ok,n])=>n?`${ok} von ${n} beim ersten Versuch richtig`:"noch nicht geübt";
 const chip=(label,a,learn)=>`<span class="lchip ${cls(a)}${learn?" learn":""}" title="${tip(a)}">${esc(label)}<small>${a[1]?Math.round(a[0]/a[1]*100)+" %":"–"}</small></span>`;
 const keysOf=pre=>Object.keys(it).filter(k=>k.startsWith(pre));
 const sylls=[...new Set(LESSONS.flatMap(x=>x.sylls||[]))];
 const dec=[...Array(10)].map((_,d)=>[d*10,d*10+9]);
 const calcL=LESSONS.filter(x=>x.calc);
 const pretty=k=>{const [t,...r]=k.split(":");const v=r.join(":");
  return t==="G"?`Gebärde „${v}“`:t==="T"?`Satz „${v}“`:t==="B"?`Buchstabe ${v}`:t==="S"?`Silbe ${v}`:t==="W"?`Wort „${v}“`:t==="Z"?`Zahl ${v}`:t==="R"?`Aufgabe ${v.split(":")[1].replace(/([+\-·])/," $1 ").replace("-","−")}`:k};
 const weak=Object.entries(it).filter(([,v])=>v[1]>=2&&v[0]/v[1]<.6).sort((a,b)=>a[1][0]/a[1][1]-b[1][0]/b[1][1]).slice(0,8);
 const done=LESSONS.filter(x=>doneCount(p,x)===3).length,last=p.log.length?new Date(p.log[p.log.length-1].ts).toLocaleDateString("de-DE"):"–";
 const tile=(v,l)=>`<div class="tile"><b>${v}</b><span>${l}</span></div>`;
 return `<div class="lstand">
 <div class="tiles">${tile(`${done} / ${LESSONS.length}`,"Lektionen geschafft")}${tile(starsOf(p),"Sterne")}${tile(`${(p.stickers||[]).length} / ${MOTIFS.length}`,"Sticker")}${tile(last,"zuletzt gespielt")}</div>
 <p class="legend"><span class="lchip good">sitzt</span><span class="lchip mid">fast</span><span class="lchip weak">übt noch</span><span class="lchip none">noch nicht geübt</span> · Prozent = beim ersten Versuch richtig</p>
 <section><h2>Übt noch</h2>${weak.length?`<ul class="weak">${weak.map(([k,v])=>`<li><b>${esc(pretty(k))}</b> – ${tip(v)}</li>`).join("")}</ul>`:`<p class="note">Noch nichts auffällig. Hier erscheint, was beim ersten Versuch oft danebengeht.</p>`}</section>
 <section><h2>Buchstaben</h2><div class="lchips">${LETTERS.map(l=>chip(l,agg(["B:"+l]),true)).join("")}</div></section>
 <section><h2>Silben</h2><div class="lchips">${sylls.map(x=>chip(x,agg(["S:"+x]),true)).join("")}</div></section>
 <section><h2>Zahlen</h2><div class="lchips">${dec.map(([a,b])=>chip(`${a}–${b}`,agg(keysOf("Z:").filter(k=>{const n=+k.slice(2);return n>=a&&n<=b})))).join("")}${chip("100",agg(["Z:100"]))}</div></section>
 <section><h2>Rechnen</h2><div class="lchips">${calcL.map(x=>chip(x.t,agg(keysOf("R:"+x.id+":")))).join("")}</div></section>
<section><h2>Sätze</h2><div class="lchips">${LESSONS.filter(x=>x.sent).map(x=>chip(x.t,agg(x.items.map(y=>"T:"+sentText(y))))).join("")}</div></section>
<section><h2>Gebärden</h2><div class="lchips">${LESSONS.filter(x=>x.sign).map(x=>chip(x.t,agg(x.words.map(y=>"G:"+y.w)))).join("")}</div></section>
 ${keysOf("W:").length?`<section><h2>Wörter bauen</h2><div class="lchips">${keysOf("W:").map(k=>chip(k.slice(2),agg([k]),true)).join("")}</div></section>`:""}
 <div class="stats"><b>Lektionen</b><table>${LESSONS.map((x,i)=>{const g=lp(p,x);return `<tr><td>${lname(x)}</td><td>${x.t}</td><td>${"★".repeat(doneCount(p,x))}${"☆".repeat(3-doneCount(p,x))}</td></tr>`}).join("")}</table><b>Zuletzt gespielt</b>${p.log.length?`<table>${p.log.slice(-6).reverse().map(r=>`<tr><td>${new Date(r.ts).toLocaleDateString("de-DE")}</td><td>${lnum(r.l)}${names[r.g]||r.g}</td><td>${r.ok} von ${r.n} beim ersten Versuch</td></tr>`).join("")}</table>`:"<p>Noch keine Runden.</p>"}</div>
 </div>`}
/* Reiter „Konto“: anmelden, Profile übernehmen, abmelden, Konto löschen */
function accountPane(){
 if(!CLOUD)return `<section class="acct"><h2>Konto</h2><p class="note">Für Konten braucht die App einmal Internet. Ohne Konto funktioniert alles, die Daten bleiben dann nur auf diesem Gerät.</p></section>`;
 const msg=`<p class="note amsg" id="amsg" role="status">${esc(acctMsg)}</p>`;
 if(!ACC)return `<section class="acct"><h2>Mit Konto auf allen Geräten</h2>
 <p class="note">Mit einem Konto sind Profile, Fortschritt, Lernstand und Sticker auf jedem Gerät gleich – für Eltern und Lehrkräfte. Kinder brauchen kein Konto. Ohne Konto bleibt alles nur auf diesem Gerät.</p>
 <form class="settings" id="acctf" autocomplete="on"><fieldset><legend>Anmelden oder neues Konto</legend>
 <label class="f">E-Mail<input type="email" id="aemail" autocomplete="email" inputmode="email"></label>
 <label class="f">Passwort (mind. 6 Zeichen)<input type="password" id="apw" autocomplete="current-password"></label>
 <label class="c consent"><input type="checkbox" id="aconsent"><span>Nur für ein neues Konto: Ich bin erziehungsberechtigt bzw. Lehrkraft und willige ein, dass für dieses Konto die Spitznamen der Kinder, ihre Einstellungen und ihr Lernstand auf Servern in Frankfurt gespeichert werden. Mehr dazu in der <a href="datenschutz.html" target="_blank" rel="noopener">Datenschutzerklärung</a>.</span></label>
 <div class="abtns"><button type="submit" class="plain primary" id="alogin">Anmelden</button><button type="button" class="plain" id="areg">Neues Konto anlegen</button><button type="button" class="plain" id="areset">Passwort vergessen</button></div>
 ${msg}</fieldset></form></section>`;
 const loose=S.profiles.filter(x=>!x.owner&&!x.example),mine=S.profiles.filter(x=>x.owner===ACC.uid);
 return `<section class="acct"><h2>Angemeldet</h2>
 <p><b>${esc(ACC.email||"")}</b>${ACC.verified?"":" · E-Mail noch nicht bestätigt (Link im Postfach)"}</p>
 <p class="syncst" id="syncst">${syncText()}</p>
 <p class="note">${mine.length} ${mine.length===1?"Profil":"Profile"} im Konto. Änderungen werden automatisch gespeichert, auch offline – der Abgleich folgt, sobald Internet da ist.</p>
 ${loose.length?`<div class="abtns"><button type="button" class="plain primary" id="aadopt">${loose.length} ${loose.length===1?"Profil":"Profile"} von diesem Gerät ins Konto übernehmen</button></div>`:""}
 <div class="abtns"><button type="button" class="plain" id="aout">Abmelden</button></div>
 <p class="note">Beim Abmelden werden die Profile dieses Kontos von diesem Gerät entfernt. Sie bleiben im Konto und kommen beim nächsten Anmelden zurück.</p>
 <div class="abtns"><button type="button" class="plain danger" id="adel">${acctDelArm?"Wirklich alles löschen? Nochmal tippen":"Konto und alle Daten löschen"}</button></div>
 <p class="note"><a href="datenschutz.html" target="_blank" rel="noopener">Datenschutzerklärung</a> · <a href="impressum.html" target="_blank" rel="noopener">Impressum</a></p>
 ${msg}</section>`}
function bindAccount(){const say=t=>{acctMsg=t;const el=document.getElementById("amsg");if(el)el.textContent=t};
 const val=id=>(document.getElementById(id)||{}).value||"";
 const run=async(fn,ok)=>{say("Einen Moment …");try{await fn();acctMsg=ok||"";renderAdult()}catch(e){say(CLOUD.errText(e))}};
 const f=document.getElementById("acctf");if(f)f.addEventListener("submit",e=>{e.preventDefault();run(()=>CLOUD.signIn(val("aemail").trim(),val("apw")))});
 bind("areg",()=>{if(!document.getElementById("aconsent").checked){say("Für ein neues Konto bitte zuerst die Einwilligung ankreuzen.");return}
  run(()=>CLOUD.register(val("aemail").trim(),val("apw")),"Konto angelegt. Bitte die E-Mail bestätigen (Link im Postfach).")});
 bind("areset",()=>{const e=val("aemail").trim();if(!e){say("Bitte zuerst die E-Mail-Adresse eintragen.");return}
  run(()=>CLOUD.resetPassword(e),"Wir haben dir eine E-Mail zum Zurücksetzen geschickt.")});
 bind("aadopt",()=>{S.profiles.forEach(x=>{if(!x.owner&&!x.example)x.owner=ACC.uid});save();acctMsg="Profile übernommen.";renderAdult()});
 bind("aout",()=>run(()=>CLOUD.signOut()));
 bind("adel",()=>{if(!acctDelArm){acctDelArm=true;renderAdult();return}acctDelArm=false;const uid=ACC.uid;
  run(async()=>{await CLOUD.deleteAccount();S.profiles=S.profiles.filter(x=>x.owner!==uid);if(S.cur&&!P())S.cur=null;save()},"Konto und alle Daten wurden gelöscht.")})}
function renderAdult(){const p=S.profiles.find(x=>x.id===editId);
 const sel=(id,label,val,opts)=>`<label class="f">${label}<select id="${id}">${opts.map(([v,t])=>`<option value="${v}" ${String(v)===String(val)?"selected":""}>${t}</option>`).join("")}</select></label>`;
 const chk=(id,label,val)=>`<label class="c"><input type="checkbox" id="${id}" ${val?"checked":""}>${label}</label>`;
 const tabs=p?[["stand","📊 Lernstand"],["set","⚙️ Einstellungen"],["druck","🖨️ Drucken & Bücher"],["konto","👤 Konto"]]:[["konto","👤 Konto"]];if(!p)adultTab="konto";
 view(`<div class="bar"><button class="plain" id="out">⌂ Zurück zum Kinderbereich</button><div class="grow"><h1>Bereich für Erwachsene</h1></div></div>
 <div class="adult"><div class="plist">${S.profiles.map(x=>`<button data-id="${x.id}" aria-current="${x.id===editId}">${x.face} ${esc(x.name)}${x.example?' <span class="badge">Beispiel</span>':""}${x.owner?' <span title="im Konto gespeichert">☁️</span>':""}</button>`).join("")}
 <button class="plain" id="add">＋ Neues Profil</button></div>
 ${p||adultTab==="konto"?`<div class="apane"><div class="atabs" role="tablist">${tabs.map(([k,t])=>`<button type="button" role="tab" data-tab="${k}" aria-selected="${adultTab===k}">${t}</button>`).join("")}</div>
 ${adultTab==="konto"?accountPane():adultTab==="stand"?lernstand(p):adultTab==="druck"?`<form class="settings" id="f"><fieldset><legend>Malen und Basteln</legend><p class="note" style="grid-column:1/-1;margin:0">Ausmalbilder zum Ausdrucken, ohne Farbe. Mehr davon gibt es in den Malbüchern von Tim Kipper.</p>
 <div class="letters">${MOTIFS.map(m=>`<button type="button" class="plain" data-pm="${m.id}">🖨️ ${m.w}</button>`).join("")}</div>
 <p class="note" style="grid-column:1/-1;margin:0">Bastelbögen zum Ausdrucken (einseitig):</p>
 <div class="letters">${CR.list.map(c=>`<button type="button" class="plain" data-pk="${c.id}">🖨️ ${c.t}</button>`).join("")}</div>
 <div style="grid-column:1/-1"><button type="button" class="plain danger" id="delpics">${p.gallery&&p.gallery.length?`Gemalte Bilder löschen (${p.gallery.length})`:"Noch keine gemalten Bilder"}</button></div></fieldset>
 <div class="stats books"><b>📚 ${BOOKS.name}</b><p>Alle Ausmalbilder in der App stammen aus diesen Büchern. Zum Ausdrucken und Weitermalen auf Papier:</p>
 <ul>${BOOKS.list.map(bk=>`<li><b>„${bk.t}“</b> – ${bk.d}</li>`).join("")}</ul></div>
 <div class="stats books"><b>🤟 Gebärden-Videos</b><p>Deutsche Gebärdensprache (DGS) aus dem offenen Wörterbuch SignDict.org. Urheber und Lizenz je Gebärde:</p>
 <ul>${Object.entries(SIGNS).map(([w,s])=>`<li>${esc(w)}: ${esc(s.author)} (${esc(s.by)}) – <a href="https://creativecommons.org/licenses/${esc(s.license)}" target="_blank" rel="noopener">CC ${esc(s.license.split("/")[0].toUpperCase())} ${esc(s.license.split("/")[1]||"")}</a> – <a href="${esc(s.source)}" target="_blank" rel="noopener">Quelle</a></li>`).join("")}</ul></div></form>`:`<form class="settings" id="f">
 <fieldset><legend>Kind</legend><label class="f">Name<input type="text" id="name" value="${esc(p.name)}"></label>
 ${sel("face","Symbol",p.face,FACES.map(f=>[f,f]))}</fieldset>
 <fieldset><legend>Bedienung</legend>
 ${sel("mode","Bedienart",p.mode,[["touch","Tippen / Klicken"],["dwell","Verweilen (Augensteuerung, Kopfmaus)"],["scan1","1 Taste: automatischer Durchlauf"],["scan2","2 Tasten: Leertaste = weiter, Enter = wählen"]])}
 ${sel("scanMs","Durchlauf-Tempo",p.scanMs,[[1200,"schnell (1,2 s)"],[2000,"mittel (2 s)"],[3000,"langsam (3 s)"],[4500,"sehr langsam (4,5 s)"]])}
 ${sel("dwellMs","Verweilzeit",p.dwellMs,[[800,"0,8 s"],[1500,"1,5 s"],[2500,"2,5 s"]])}
 ${chk("scanSpeak","Beim Durchlauf vorlesen",p.scanSpeak)}</fieldset>
 <fieldset><legend>Aufgaben</legend>
 ${sel("choices","Antworten zur Auswahl",p.choices,[[2,"2"],[3,"3"],[4,"4"]])}
 ${sel("caps","Schrift",p.caps,[[true,"GROSSBUCHSTABEN"],[false,"Groß- und Kleinbuchstaben"]])}
 ${chk("laut","Buchstaben als Laut sprechen („mmm“ statt „em“)",p.laut)}${chk("gebaerden","Gebärden zu Wörtern zeigen",p.gebaerden)}${chk("autoRead","„Wort und Bild“: Wort vorlesen",p.autoRead)}
 ${chk("sequential","Lektionen nacheinander freischalten",p.sequential)}</fieldset>
 <fieldset><legend>Darstellung & Ton</legend>
 ${sel("size","Größe",p.size,[["normal","normal"],["gross","groß"],["sehrgross","sehr groß"]])}
 ${sel("rate","Sprechtempo",p.rate,[[0.7,"langsam"],[0.9,"normal"],[1.1,"zügig"]])}
 ${chk("tts","Sprachausgabe",p.tts)}${chk("hc","Hoher Kontrast",p.hc)}${chk("calm","Ruhig (keine Animationen)",p.calm)}</fieldset>
 <div><button class="plain danger" id="del">${delArm?"Wirklich löschen? Nochmal tippen":"Profil löschen"}</button></div>
 </form>`}</div>`:"<p>Lege ein Profil an.</p>"}</div>`,false);
 bind("out",home);bind("add",()=>{const id="p"+Date.now();S.profiles.push({...clone(DEF),id,name:"Neues Kind",face:FACES[S.profiles.length%FACES.length]});editId=id;save();renderAdult()});
 app.querySelectorAll(".plist [data-id]").forEach(b=>b.onclick=()=>{editId=b.dataset.id;delArm=false;renderAdult()});
app.querySelectorAll("[data-tab]").forEach(b=>b.onclick=()=>{adultTab=b.dataset.tab;acctMsg="";renderAdult()});
 if(adultTab==="konto")bindAccount();
 if(!p)return;
 app.querySelectorAll("[data-pm]").forEach(b=>b.onclick=()=>{const m=MOTIFS.find(x=>x.id===b.dataset.pm);printImg(motifUrl(m),m.w+" – zum Ausmalen")});
 app.querySelectorAll("[data-pk]").forEach(b=>b.onclick=()=>{const c=CR.list.find(x=>x.id===b.dataset.pk);printPages(c.pages.map(k=>CR.pages[k]))});
 bind("delpics",()=>{if(!p.gallery||!p.gallery.length)return;p.gallery=[];p.paint={};save();renderAdult()});
 bind("del",()=>{if(!delArm){delArm=true;renderAdult();return}if(p.owner&&CLOUD)CLOUD.remove(p.id);S.profiles=S.profiles.filter(x=>x.id!==p.id);editId=S.profiles[0]?.id;save();renderAdult()});
 const f=document.getElementById("f");if(!f)return;f.addEventListener("submit",e=>e.preventDefault());
 f.addEventListener("input",e=>{const el=e.target;if(el.dataset.l){p.letters=[...f.querySelectorAll("[data-l]:checked")].map(x=>x.dataset.l)}
  else if(el.type==="checkbox")p[el.id]=el.checked;
  else if(el.id==="name")p.name=el.value;
  else if(["scanMs","dwellMs","choices","rate"].includes(el.id))p[el.id]=+el.value;
  else if(el.id==="caps")p.caps=el.value==="true";
  else p[el.id]=el.value;
  p.example=false;save();if(el.id!=="name")renderAdult()});
 f.addEventListener("change",e=>{if(e.target.id==="name")renderAdult()})}

/* ---------- Store-App (Capacitor) ---------- */
if(NATIVE){document.body.dataset.native="1";
 /* Android-Zurück-Taste: eine Seite zurück statt die App zu schließen */
 NativeApp.addListener("backButton",()=>{const b=document.getElementById("back")||document.getElementById("menu")||document.getElementById("home")||document.getElementById("out");if(b)b.click()})}
else if("serviceWorker" in navigator)import("virtual:pwa-register").then(m=>m.registerSW({immediate:true})).catch(()=>{});
load();Speech.init();home();
/* Konto-Funktionen nachladen, ohne den Start zu bremsen */
setTimeout(cloudStart,300);
