import fs from "node:fs";

const eventsFile = "data/events.json";
const appFile = "www/index.html";

try {
  const html = fs.readFileSync(appFile, "utf8");
  const scripts = [...html.matchAll(/<script\\b([^>]*)>([\\s\\S]*?)<\\/script>/gi)]
    .filter((match) => !/\\bsrc\\s*=/.test(match[1]));
  if (!scripts.length) throw new Error("Aucun script intégré trouvé");
  for (const [index, match] of scripts.entries()) {
    try {
      new Function(match[2]);
    } catch (error) {
      throw new Error(`Script intégré #${index + 1}: ${error.message}`);
    }
  }
  console.log(`Syntaxe JavaScript OK: ${scripts.length} script(s) intégré(s).`);
} catch (error) {
  console.error(`Vérification JavaScript impossible: ${error.message}`);
  process.exit(1);
}

function validDate(value) {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [year, month, day] = value.split("-").map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  return date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day;
}

let raw;
try {
  raw = JSON.parse(fs.readFileSync(eventsFile, "utf8"));
} catch (error) {
  console.error(`Impossible de lire ${eventsFile}: ${error.message}`);
  process.exit(1);
}

if (!raw || !Array.isArray(raw.events)) {
  console.error("events.json: la propriété events doit être un tableau");
  process.exit(1);
}

const ids = new Set();
const urls = new Map();
const categories = new Set([
  "auto", "noel", "spectacle", "concert", "montagne", "sport",
  "culture", "brocante", "marche", "fete", "autre"
]);
let errors = 0;
let warnings = 0;

for (const [i, event] of raw.events.entries()) {
  const prefix = `Événement #${i + 1}`;

  if (!event || typeof event !== "object" || Array.isArray(event)) {
    console.error(`${prefix}: entrée invalide`);
    errors++;
    continue;
  }

  for (const key of ["id", "title", "start", "end", "city", "category", "url"]) {
    if (typeof event[key] !== "string" || !event[key].trim()) {
      console.error(`${prefix}: champ "${key}" manquant ou invalide`);
      errors++;
    }
  }

  if (event.id) {
    if (ids.has(event.id)) {
      console.error(`${prefix}: ID dupliqué (${event.id})`);
      errors++;
    }
    ids.add(event.id);
  }

  if (event.start && !validDate(event.start)) {
    console.error(`${prefix}: date de début invalide (${event.start})`);
    errors++;
  }

  if (event.end && !validDate(event.end)) {
    console.error(`${prefix}: date de fin invalide (${event.end})`);
    errors++;
  }

  if (validDate(event.start) && validDate(event.end) && event.end < event.start) {
    console.error(`${prefix}: date de fin antérieure au début`);
    errors++;
  }

  if (event.url) {
    try {
      const parsed = new URL(event.url);
      if (!["http:", "https:"].includes(parsed.protocol)) throw new Error("protocole interdit");
    } catch {
      console.error(`${prefix}: URL invalide (${event.url})`);
      errors++;
    }

    if (urls.has(event.url)) {
      warnings++;
      console.warn(`${prefix}: URL également utilisée par ${urls.get(event.url)} (page d'agenda potentiellement commune)`);
    } else {
      urls.set(event.url, event.id || prefix);
    }
  }

  if (event.category && !categories.has(event.category)) {
    console.error(`${prefix}: catégorie inconnue (${event.category})`);
    errors++;
  }
}

if (errors) {
  console.error(`Validation échouée: ${errors} erreur(s), ${warnings} avertissement(s).`);
  process.exit(1);
}

console.log(`Validation OK: ${raw.events.length} événements contrôlés, IDs et dates valides. ${warnings} avertissement(s) sur les URLs partagées.`);
