import { readFileSync, writeFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { loadEvents, loadSchedule, saveSchedule } from "./data.js";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..", "..", "data");
const DONE = join(ROOT, "done.json");

export const fmt = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
const addDays = (dateStr, n) => { const d = new Date(dateStr + "T00:00:00"); d.setDate(d.getDate() + n); return d; };
export const dLabel = (o) => (o === 0 ? "D-Day" : o < 0 ? `D${o}` : `D+${o}`);
const isDate = (x) => /^\d{4}-\d{2}-\d{2}$/.test(x || "");

export function loadDone() { try { return JSON.parse(readFileSync(DONE, "utf8")); } catch { return {}; } }
export function saveDone(d) { writeFileSync(DONE, JSON.stringify(d, null, 2)); }

/** schedule.json 항목 찾기/만들기: { event, date|null, place, estimated, meetings[] } */
export function getSchedule(eventId, create = false) {
  const list = loadSchedule();
  let s = list.find((x) => x.event === eventId);
  if (!s && create) { s = { event: eventId, date: null, place: null, meetings: [] }; list.push(s); saveSchedule(list); }
  return s;
}
export function updateSchedule(eventId, patch) {
  const list = loadSchedule();
  let s = list.find((x) => x.event === eventId);
  if (!s) { s = { event: eventId, date: null, place: null, meetings: [] }; list.push(s); }
  Object.assign(s, patch); saveSchedule(list); return s;
}

/** 확정 날짜 없으면 typical(MM-DD)로 올해/내년 예상 날짜 */
export function effectiveDate(e, s, today) {
  if (s?.date) return { date: s.date, estimated: false };
  if (!e.typical) return null;
  const y = Number(today.slice(0, 4));
  let d = `${y}-${e.typical}`;
  if (d < today) d = `${y + 1}-${e.typical}`;
  return { date: d, estimated: true };
}

/** 모든 할 일(날짜 붙은). 확정 전 행사는 '회의 언제' 프롬프트만 */
export function allTasks(today = fmt(new Date())) {
  const done = loadDone();
  const sched = Object.fromEntries(loadSchedule().map((s) => [s.event, s]));
  const out = [];
  for (const e of loadEvents()) {
    const s = sched[e.id];
    const ed = effectiveDate(e, s, today);
    if (!ed || !e.tasks) continue;
    e.tasks.forEach((t, i) => {
      if (t.kind === "meeting") {
        if (s?.meetings?.length) return;         // 회의 잡혔으면 안 물어봄
      } else if (ed.estimated) return;           // 확정 전엔 일반 할 일 안 냄
      const key = `${e.id}:${ed.date}:${i}`;
      out.push({ key, event: e.name, short: e.short, eventId: e.id, eventDate: ed.date, estimated: ed.estimated,
        offset: t.offset, task: t.task, dept: t.dept, kind: t.kind, due: fmt(addDays(ed.date, t.offset)), done: !!done[key], idx: i });
    });
  }
  return out.sort((a, b) => a.due.localeCompare(b.due));
}

export function groupByDept(list, showDate = false) {
  const order = ["다같이", "학회장", "부학회장", "대의원", "사무부", "기획부", "홍보부", "체육부", "여학우부장", "정보부", "복지부"];
  const by = {};
  for (const x of list) (by[x.dept || "공통"] ||= []).push(x);
  const keys = Object.keys(by).sort((a, b) => (order.indexOf(a) + 99) % 99 - (order.indexOf(b) + 99) % 99);
  return keys.map((d) => `${d} 할일:\n` + by[d].map((x) =>
    `  ☐ [${x.event} ${dLabel(x.offset)} (${x.idx + 1})] ${x.task}${showDate ? ` (${x.due})` : ""}`).join("\n")).join("\n");
}

/** 오늘 회의인 행사들 */
export function meetingsToday(today) {
  const events = Object.fromEntries(loadEvents().map((e) => [e.id, e]));
  return loadSchedule().filter((s) => (s.meetings || []).includes(today) && events[s.event]).map((s) => events[s.event]);
}

export function formatAgenda(e, prefix = "") {
  return [`${prefix}${e.name} 회의 안건`, ...(e.agenda || []).map((a, i) => `  ${i + 1}. ${a}`)].join("\n");
}

export function formatMeetingDay(events) {
  const names = events.map((e) => e.name).join("·");
  const parts = [`📝 오늘 ${names} 회의날인 거 알고 있냥? 🐱`];
  for (const e of events) parts.push(formatAgenda(e, "▶ "));
  parts.push("", "회의 끝나면 이렇게 알려달라냥 (장소 미정이면 미정):");
  for (const e of events) parts.push(`  /${e.short} YYYY-MM-DD, 장소`);
  parts.push("추가 안건은 /행사 회의 안건 추가 : 내용");
  return parts.join("\n");
}

export function formatReminder(today = fmt(new Date())) {
  const t = allTasks(today).filter((x) => !x.done);
  const meetingPrompts = t.filter((x) => x.kind === "meeting" && x.due <= today);
  const rest = t.filter((x) => x.kind !== "meeting");
  const overdue = rest.filter((x) => x.due < today);
  const todays = rest.filter((x) => x.due === today);
  const soon = rest.filter((x) => x.due > today && x.due <= fmt(addDays(today, 3)));
  const meetings = meetingsToday(today);
  if (!meetingPrompts.length && !overdue.length && !todays.length && !soon.length && !meetings.length) return null;

  const msgs = [];
  for (const e of meetings.length ? [meetings] : []) msgs.push(formatMeetingDay(e));
  for (const x of meetingPrompts) msgs.push(`[${x.event} ${dLabel(x.offset)}${x.estimated ? " (예상)" : ""}]\n${x.task}\n(→ /${x.short} 회의 YYYY-MM-DD)`);
  if (overdue.length || todays.length || soon.length) {
    const parts = [`🐱 ${today} 컴냥 리마인더`];
    if (overdue.length) parts.push("⚠️ 밀린 일", groupByDept(overdue, true));
    if (todays.length) parts.push("📌 오늘", groupByDept(todays, false));
    if (soon.length) parts.push("👀 3일 내", groupByDept(soon, true));
    parts.push("완료하면 /행사 완료 <번호>");
    msgs.push(parts.join("\n"));
  }
  return msgs;
}

export function upcoming(days = 14, today = fmt(new Date())) {
  const end = fmt(addDays(today, days));
  return allTasks(today).filter((x) => !x.done && x.kind !== "meeting" && x.due <= end);
}

export function markDone(eventQuery, idx, findEvent) {
  const e = findEvent(eventQuery);
  if (!e) return `'${eventQuery}' 행사를 못 찾겠다냥 😿`;
  const s = getSchedule(e.id);
  if (!s?.date) return `${e.name} 날짜가 아직 확정 안 됐다냥 (→ /${e.short} YYYY-MM-DD, 장소)`;
  const t = e.tasks?.[idx - 1];
  if (!t) return `${e.name} 할 일 ${idx}번이 없다냥`;
  const done = loadDone();
  done[`${e.id}:${s.date}:${idx - 1}`] = new Date().toISOString();
  saveDone(done);
  return `✅ [${e.name}] ${t.task} — 완료했다냥!`;
}

/** 회의 날짜 등록 (여러 행사 동시 가능) */
export function addMeeting(events, date) {
  for (const e of events) {
    const s = getSchedule(e.id, true);
    if (!s.meetings.includes(date)) s.meetings.push(date);
    updateSchedule(e.id, { meetings: s.meetings.sort() });
  }
  const names = events.map((e) => e.name).join("·");
  return `📅 ${names} 회의 ${date} 등록했다냥! 그날 아침에 안건 알려주겠다냥 🐾\n미리 보려면 /${events[0].short} 회의 안건`;
}

/** 행사 날짜·장소 확정 */
export function confirmEvent(e, date, place) {
  updateSchedule(e.id, { date, place: place || "미정" });
  const first = Math.min(...e.tasks.filter((t) => t.kind !== "meeting").map((t) => t.offset));
  return `✅ ${e.name} ${date} @ ${place || "미정"} 확정했다냥!\n이제 D${first}부터 부서별 할 일을 아침마다 알려주겠다냥 🐾 (미리 보기: /${e.short} 할일)`;
}
