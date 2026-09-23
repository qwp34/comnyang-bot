import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..", "..", "data");

export function loadEvents() {
  const dir = join(ROOT, "events");
  return readdirSync(dir)
    .filter((f) => f.endsWith(".json") && !f.startsWith("_"))
    .map((f) => JSON.parse(readFileSync(join(dir, f), "utf8")));
}

export function findEvent(query) {
  const q = query.trim().toLowerCase();
  return loadEvents().find(
    (e) => e.id === q || e.name.toLowerCase() === q || (e.aliases || []).some((a) => a.toLowerCase() === q)
  );
}

export function loadSchedule() {
  return JSON.parse(readFileSync(join(ROOT, "schedule.json"), "utf8"));
}

export function loadBudget() {
  return JSON.parse(readFileSync(join(ROOT, "budget-2026.json"), "utf8"));
}

export function saveSchedule(list) {
  writeFileSync(join(ROOT, "schedule.json"), JSON.stringify(list, null, 2));
}

export function saveEvent(e) {
  writeFileSync(join(ROOT, "events", e.id + ".json"), JSON.stringify(e, null, 2) + "\n");
}
