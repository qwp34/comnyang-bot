import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import { readState, writeState } from "./storage.js";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = process.env.DATA_DIR || join(dirname(fileURLToPath(import.meta.url)), "..", "..", "data");

/** 봇이 추가한 안건·인수인계는 zip 안 JSON이 아니라 Object Storage(extras.json)에 쌓인다.
 *  { [eventId]: { agenda: [...], handover: [...] } }  — loadEvents 가 합쳐서 돌려줌 */
let extras = {};
export async function primeExtras() { extras = await readState("extras.json", {}); }
export async function addExtra(eventId, field, text) {
  extras = await readState("extras.json", {});
  ((extras[eventId] ||= {})[field] ||= []).push(text);
  await writeState("extras.json", extras);
}
/** 날짜 확정 시 그 해 기록을 history에 (같은 해면 덮어씀) */
export async function setHistory(eventId, entry) {
  extras = await readState("extras.json", {});
  const h = ((extras[eventId] ||= {}).history ||= []).filter((x) => x.year !== entry.year);
  h.push(entry); extras[eventId].history = h;
  await writeState("extras.json", extras);
}

export function loadEvents() {
  const dir = join(ROOT, "events");
  return readdirSync(dir)
    .filter((f) => f.endsWith(".json") && !f.startsWith("_"))
    .map((f) => {
      const e = JSON.parse(readFileSync(join(dir, f), "utf8"));
      const x = extras[e.id];
      if (x) {
        e.agenda = [...(e.agenda || []), ...(x.agenda || [])];
        e.handover = [...(e.handover || []), ...(x.handover || [])];
        const yrs = new Set((x.history || []).map((h) => h.year));
        e.history = [...(e.history || []).filter((h) => !yrs.has(h.year)), ...(x.history || [])].sort((a, b) => a.year - b.year);
      }
      return e;
    });
}

const norm = (s) => s.trim().toLowerCase().replace(/\s+/g, "")
  .replace(/^일학기/, "1학기").replace(/^이학기/, "2학기").replace(/^1학기개강총회|^1학기개총/, "1학기개총").replace(/^2학기개강총회|^2학기개총/, "2학기개총")
  .replace(/^엠티$|^mt$/, "엠티").replace(/^오티$|^ot$/, "ot").replace(/^새내기배움터$/, "새터");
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

export async function loadSchedule() {
  return readState("schedule.json", []);
}

export function loadBudget() {
  return JSON.parse(readFileSync(join(ROOT, "budget-2026.json"), "utf8"));
}

export async function saveSchedule(list) {
  await writeState("schedule.json", list);
}

export function saveEvent(e) {
  writeFileSync(join(ROOT, "events", e.id + ".json"), JSON.stringify(e, null, 2) + "\n");
}
