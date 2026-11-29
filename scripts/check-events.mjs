import fs from "node:fs";

const eventsFile = "data/events.json";
const raw = JSON.parse(fs.readFileSync(eventsFile, "utf8"));
if (!Array.isArray(raw.events)) throw new Error("events.json: events doit être un tableau");

const ids = new Set();\nconst urls = new Set();
const categories = new Set(["auto", "noel", "spectacle", "concert", "montagne", "sport", "culture", "brocante", "marche", "fete", "autre"]);
const datePattern = /^\d{4}-\d{2}-\d{2}$/;
let errors = 0;
for (const [i, event] of raw.events.entries()) {
  const prefix = `Événement #${i + 1}`;
  for (const key of ["id", "title", "start", "end", "city", "category", "url"]) {
    if (typeof event[key] !== "string" || !event[key].trim()) {
      console.error(`${prefix}: champ "${key}" manquant ou invalide`);
      errors++;
    }
  }
  if (event.id && ids.has(event.id)) { console.error(`${prefix}: ID dupliqué (${event.id})`); errors++; }
  if (event.id) ids.add(event.id);
  if (event.start && !validDate(event.start)) { console.error(`${prefix}: date start invalide (date réelle attendue au format AAAA-MM-JJ)`); errors++; }
  if (event.end && !validDate(event.end)) { console.error(`${prefix}: date end invalide (date réelle attendue au format AAAA-MM-JJ)`); errors++; }
  if (event.start && event.end && event.end < event.start) { console.error(`${prefix}: fin antérieure au début`); errors++; }
  if (event.url) { try { const u=new URL(event.url); if (!["http:","https:"].includes(u.protocol)) throw new Error(); } catch { console.error(`${prefix}: URL invalide`); errors++; }\n    if (urls.has(event.url)) { console.error(`${prefix}: URL dupliquée (${event.url})`); errors++; }\n    urls.add(event.url); }
  if (event.category && !categories.has(event.category)) { console.error(`${prefix}: catégorie inconnue (${event.category})`); errors++; }
}
if (errors) { console.error(`Validation échouée: ${errors} erreur(s).`); process.exit(1); }
console.log(`Validation OK: ${raw.events.length} événements, IDs uniques, dates et URLs valides.`);
