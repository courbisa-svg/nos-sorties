import fs from "node:fs/promises";

const PAGE_URL = "https://www.circuitpaulricard.com/fr/evenements/prochains-evenements";
const FILE = "data/events.json";

function decodeHtml(value) {
  return value
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1")
    .replace(/&nbsp;|&#160;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16)))
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)));
}

function plainText(html) {
  return decodeHtml(html.replace(/<br\s*\/?>/gi, " ").replace(/<[^>]*>/g, " "))
    .replace(/\s+/g, " ")
    .trim();
}

function normalize(value) {
  return value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
}

const monthNumbers = new Map([
  ["janvier", 1], ["janv", 1], ["fevrier", 2], ["fevr", 2], ["fev", 2], ["mars", 3],
  ["avril", 4], ["avr", 4], ["mai", 5], ["juin", 6], ["juillet", 7],
  ["juil", 7], ["aout", 8], ["septembre", 9], ["sept", 9], ["octobre", 10],
  ["oct", 10], ["novembre", 11], ["nov", 11], ["decembre", 12], ["dec", 12],
]);

function extractDates(value) {
  const text = normalize(value);
  const found = [];
  const re = /\b(\d{1,2})\s+(janvier|janv|fevrier|fevr|fev|mars|avril|avr|mai|juin|juillet|juil|aout|septembre|sept|octobre|oct|novembre|nov|decembre|dec)\s+(20\d{2})\b/g;
  let match;
  while ((match = re.exec(text)) !== null) {
    const day = Number(match[1]);
    const month = monthNumbers.get(match[2]);
    const year = Number(match[3]);
    const date = new Date(Date.UTC(year, month - 1, day));
    if (date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day) {
      found.push(date.toISOString().slice(0, 10));
    }
  }
  const numeric = /\b(\d{1,2})[/.](\d{1,2})[/.](20\d{2})\b/g;
  while ((match = numeric.exec(text)) !== null) {
    const day = Number(match[1]), month = Number(match[2]), year = Number(match[3]);
    const date = new Date(Date.UTC(year, month - 1, day));
    if (date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day) {
      found.push(date.toISOString().slice(0, 10));
    }
  }
  return [...new Set(found)].sort();
}

function titleFromSlug(slug, fallback) {
  const title = slug
    .replace(/-(\d{1,2})(?:-\d{1,2})?-(?:janvier|fevrier|mars|avril|mai|juin|juillet|aout|septembre|octobre|novembre|decembre)-20\d{2}$/i, "")
    .replace(/-/g, " ")
    .replace(/\b\w/g, (letter) => letter.toUpperCase());
  return title.length >= 5 ? title : fallback.slice(0, 180);
}

function classify(text) {
  const value = normalize(text);
  if (/quad/.test(value)) return { category: "auto", autoType: "Quad" };
  if (/moto|motocross|enduro|trial|bol d or|superbike|supersport|motard|roulage moto/.test(value)) {
    return { category: "auto", autoType: "Moto" };
  }
  if (/kart/.test(value)) return { category: "auto", autoType: "Karting" };
  if (/camion|truck/.test(value)) return { category: "auto", autoType: "Camions" };
  if (/course de cote|montee historique/.test(value)) return { category: "auto", autoType: "Course de côte" };
  if (/cyclisme|cycliste|running|course a pied|marathon|trail|sunset run/.test(value)) {
    return { category: "sport" };
  }
  if (/gt|lmp|elms|rally|racing|race testing|curbstone|course|competition|grand prix|heures du castellet|circuit|track|test days|endurance|formule|automobile|voiture|auto/.test(value)) {
    return { category: "auto", autoType: "Auto" };
  }
  return { category: "autre" };
}

const response = await fetch(PAGE_URL, {
  headers: { "User-Agent": "NosSorties/1.0 (free public event calendar reader)" },
  signal: AbortSignal.timeout(25000),
});
if (!response.ok) throw new Error("Circuit Paul Ricard HTTP " + response.status);
const html = await response.text();

const linkPattern = /<a\b[^>]*href=["']((?:https?:\/\/www\.circuitpaulricard\.com)?\/fr\/evenements\/[^"'?#]+)["'][^>]*>([\s\S]*?)<\/a>/gi;
const discovered = new Map();
let match;
while ((match = linkPattern.exec(html)) !== null) {
  const slug = match[1].split("/").filter(Boolean).pop() || "";
  const content = plainText(match[2]);
  if (!slug) continue;

  let dates = extractDates(content);
  const slugDate = slug.match(/-(\d{1,2})(?:-(\d{1,2}))?-(janvier|fevrier|mars|avril|mai|juin|juillet|aout|septembre|octobre|novembre|decembre)-20(\d{2})$/i);
  if (slugDate) {
    const month = monthNumbers.get(slugDate[3]);
    const year = 2000 + Number(slugDate[4]);
    const toIso = (day) => new Date(Date.UTC(year, month - 1, Number(day))).toISOString().slice(0, 10);
    dates = [toIso(slugDate[1]), toIso(slugDate[2] || slugDate[1])].sort();
  }
  if (!dates.length) continue;

  const url = new URL(match[1], PAGE_URL).href;
  const title = titleFromSlug(slug, content);
  const type = classify(title + " " + content);
  const description = content
    .replace(title, "")
    .replace(/\b\d+\s+(jours?|heures?|minutes?)\b/gi, "")
    .replace(/en savoir plus|billetterie/gi, "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 700);

  discovered.set(url, {
    id: "paul-ricard-" + slug,
    title,
    start: dates[0],
    end: dates[dates.length - 1],
    dept: "83",
    city: "Le Castellet",
    address: "Circuit Paul Ricard, Le Castellet (83)",
    category: type.category,
    ...(type.autoType ? { autoType: type.autoType } : {}),
    desc: description || "Événement annoncé par le Circuit Paul Ricard.",
    url,
  });
}

// Les fiches détaillées officielles permettent de confirmer les dates exactes,
 // notamment lorsque la carte de la liste n'affiche qu'une date abrégée.
for (const event of discovered.values()) {
  try {
    const detailResponse = await fetch(event.url, {
      headers: { "User-Agent": "NosSorties/1.0 (free public event calendar reader)" },
      signal: AbortSignal.timeout(12000),
    });
    if (!detailResponse.ok) continue;
    const detailHtml = await detailResponse.text();
    const heading = detailHtml.match(/<h1\b[^>]*>([\s\S]*?)<\/h1>/i);
    if (heading) {
      const detailTitle = plainText(heading[1]);
      if (detailTitle.length >= 5) event.title = detailTitle;
    }
    const headingEnd = detailHtml.search(/<\/h1>/i);
    const detailSection = detailHtml.slice(headingEnd >= 0 ? headingEnd : 0, (headingEnd >= 0 ? headingEnd : 0) + 4500);
    const detailDates = extractDates(plainText(detailSection));
    if (detailDates.length) {
      event.start = detailDates[0];
      event.end = detailDates.length > 1 ? detailDates[1] : detailDates[0];
    }
  } catch (error) {
    console.warn("Fiche officielle non disponible, conservation des dates de liste :", event.url, String(error));
  }
}

if (!discovered.size) {
  throw new Error("Aucun événement n'a été extrait du calendrier officiel : fichier JSON laissé intact.");
}

const current = JSON.parse(await fs.readFile(FILE, "utf8"));
if (!current || !Array.isArray(current.events)) throw new Error("Format data/events.json invalide.");

const byUrl = new Map(current.events.map((event) => [event.url, event]));
for (const event of discovered.values()) byUrl.set(event.url, event);

const merged = [...byUrl.values()].sort((a, b) => a.start.localeCompare(b.start) || a.title.localeCompare(b.title));
const updated = {
  ...current,
  updatedAt: new Date().toISOString(),
  events: merged,
};

await fs.writeFile(FILE, JSON.stringify(updated, null, 2) + "\n", "utf8");
console.log("Événements Paul Ricard extraits :", discovered.size);
console.log("Total des événements dans events.json :", merged.length);
