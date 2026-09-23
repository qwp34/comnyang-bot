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

const norm = (s) => s.trim().toLowerCase().replace(/\s+/g, "");
export function findEvent(query) {
  const q = norm(query);
  return loadEvents().find(
    (e) => e.id === q || norm(e.name) === q || (e.aliases || []).some((a) => norm(a) === q)
  );
}

/** "개총" 처럼 1·2학기가 겹치는 이름 → 후보 id 배열 */
export function ambiguous(query) {
  try {
    const m = JSON.parse(readFileSync(join(ROOT, "ambiguous.json"), "utf8"));
    return m[norm(query)] || null;
  } catch { return null; }
}

/**
 * 토큰 배열 앞에서 행사 이름을 최대 3단어까지 매칭.
 * 반환: { event, used } | { candidates, used } | null
 */
export function matchEvent(tokens) {
  for (let n = Math.min(3, tokens.length); n >= 1; n--) {
    const q = tokens.slice(0, n).join(" ");
    const e = findEvent(q);
    if (e) return { event: e, used: n };
    const c = ambiguous(q);
    if (c) return { candidates: c, used: n };
  }
  return null;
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
