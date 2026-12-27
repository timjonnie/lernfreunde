/* Holt die Gebärdenvideos für den Kurs (src/sign-course.js) von SignDict.org.
 *
 * Nur Videos mit einer Lizenz, die auch kommerzielle Nutzung erlaubt (CC BY, CC BY-SA) –
 * Videos mit „NC“ (nicht kommerziell) werden übersprungen. Jedes Video wird ohne Ton auf
 * kleine Größe gebracht (Inhalt unverändert) und mit Urheber und Lizenz in src/data/signs.js
 * eingetragen. Vorhandene Videos werden nicht neu geladen.
 *
 *   node scripts/fetch-signs.mjs          (braucht ffmpeg)
 */
import { existsSync, mkdirSync, writeFileSync, readFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { SIGN_UNITS } from "../src/sign-course.js";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const OUT = join(ROOT, "public", "assets", "signs");
const MANIFEST = join(ROOT, "src", "data", "signs.js");
const API = "https://signdict.org/graphql-api/graphiql";
mkdirSync(OUT, { recursive: true });

const slug = s => s.toLowerCase().replace(/ä/g, "ae").replace(/ö/g, "oe").replace(/ü/g, "ue").replace(/ß/g, "ss").replace(/[^a-z0-9]+/g, "-");
const commercialOk = l => /^by(-sa)?\//.test(l || "");
const old = existsSync(MANIFEST) ? JSON.parse(readFileSync(MANIFEST, "utf8").replace(/^[^=]*=\s*/, "").replace(/;\s*$/, "")) : {};

async function search(word) {
  const query = `{ search(word: ${JSON.stringify(word)}) { id text url videos { id license copyright videoUrl user { name } } } }`;
  const r = await fetch(API, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ query }) });
  return (await r.json()).data.search || [];
}

const manifest = {}, missing = [];
for (const u of SIGN_UNITS) for (const [word] of u.words) {
  if (old[word] && existsSync(join(ROOT, "public", old[word].file))) { manifest[word] = old[word]; continue; }
  const entries = (await search(word)).filter(e => e.text.toLowerCase() === word.toLowerCase());
  let pick = null;
  for (const e of entries) for (const v of e.videos || []) if (!pick && v.videoUrl && commercialOk(v.license)) pick = { e, v };
  if (!pick) { missing.push(word); continue; }
  const name = slug(word), raw = join(OUT, `${name}.src.mp4`), file = `assets/signs/${name}.mp4`, thumb = `assets/signs/${name}.jpg`;
  writeFileSync(raw, Buffer.from(await (await fetch(pick.v.videoUrl)).arrayBuffer()));
  execFileSync("ffmpeg", ["-v", "error", "-y", "-i", raw, "-an", "-vf", "scale=-2:'min(270,ih)'", "-c:v", "libx264", "-crf", "28",
    "-preset", "slow", "-pix_fmt", "yuv420p", "-movflags", "+faststart", join(ROOT, "public", file)]);
  execFileSync("ffmpeg", ["-v", "error", "-y", "-sseof", "-1.2", "-i", raw, "-frames:v", "1", "-vf", "scale=-2:270", join(ROOT, "public", thumb)]);
  execFileSync("rm", ["-f", raw]);
  manifest[word] = { file, thumb, license: pick.v.license, author: pick.v.copyright || pick.v.user?.name || "", by: pick.v.user?.name || "",
    source: `https://signdict.org/entry/${pick.e.id}` };
  console.log(`✓ ${word} – ${pick.v.license} – ${manifest[word].by}`);
}
writeFileSync(MANIFEST, `/* Gebärdenvideos von SignDict.org (DGS) mit Urheber und Lizenz – erzeugt von scripts/fetch-signs.mjs */\nexport const SIGNS = ${JSON.stringify(manifest, null, 1)};\n`);
console.log(`\n${Object.keys(manifest).length} Gebärden im Kurs.${missing.length ? " Ohne frei lizenziertes Video: " + missing.join(", ") : ""}`);
