import { readFileSync, writeFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { loadEvents, loadSchedule, saveSchedule, setHistory } from "./data.js";

const ROOT = process.env.DATA_DIR || join(dirname(fileURLToPath(import.meta.url)), "..", "..", "data");

export const fmt = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
const addDays = (dateStr, n) => { const d = new Date(dateStr + "T00:00:00"); d.setDate(d.getDate() + n); return d; };
export const dLabel = (o) => (o === 0 ? "D-Day" : o < 0 ? `D${o}` : `D+${o}`);
const isDate = (x) => /^\d{4}-\d{2}-\d{2}$/.test(x || "");


/** schedule.json 항목 찾기/만들기: { event, date|null, place, estimated, meetings[] } */
export async function getSchedule(eventId, create = false) {
  const list = await loadSchedule();
  let s = list.find((x) => x.event === eventId);
  if (!s && create) { s = { event: eventId, date: null, place: null, meetings: [] }; list.push(s); await saveSchedule(list); }
  return s;
}
export async function updateSchedule(eventId, patch) {
  const list = await loadSchedule();
  let s = list.find((x) => x.event === eventId);
  if (!s) { s = { event: eventId, date: null, place: null, meetings: [] }; list.push(s); }
  Object.assign(s, patch); await saveSchedule(list); return s;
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
export async function allTasks(today = fmt(new Date())) {
  const sched = Object.fromEntries((await loadSchedule()).map((s) => [s.event, s]));
  const out = [];
  for (const e of loadEvents()) {
    const s = sched[e.id];
    const ed = effectiveDate(e, s, today);
    if (!ed || !e.tasks) continue;
    e.tasks.forEach((t, i) => {
      if (t.kind === "meeting") {
        if (e.proactive === false) return;           // 물어보면 답하는 행사: 먼저 안 찌름
        if (s?.meetings?.length || s?.date) return; // 회의 잡혔거나 날짜 확정이면 안 물어봄
      } else if (ed.estimated) return;              // 확정 전엔 일반 할 일 안 냄
      const key = `${e.id}:${ed.date}:${i}`;
      out.push({ key, event: e.name, short: e.short, eventId: e.id, eventDate: ed.date, estimated: ed.estimated,
        offset: t.offset, task: t.task, dept: t.dept, kind: t.kind, due: fmt(addDays(ed.date, t.offset)), idx: i });
    });
  }
  return out.sort((a, b) => a.due.localeCompare(b.due));
}

/** 오늘 회의인 행사들 */
export async function meetingsToday(today) {
  const events = Object.fromEntries(loadEvents().map((e) => [e.id, e]));
  return (await loadSchedule()).filter((s) => (s.meetings || []).includes(today) && events[s.event]).map((s) => events[s.event]);
}

export function formatAgenda(e, prefix = "") {
  return [`${prefix}${e.name} 회의 안건`, ...(e.agenda || []).map((a, i) => `  ${i + 1}. ${a}`)].join("\n");
}

export function formatMeetingDay(e) {
  return [
    `오늘 ${e.short} 회의하는 날이네! 🐱 맨땅에 헤딩하지 말라고 작년 안건 가져왔다냥~ 참고해서 알차게 회의하고 오라냥!`,
    "",
    `📄 [작년 ${e.short} 안건 요약]`,
    ...(e.agenda || []).map((a, i) => `${i + 1}. ${a}`),
    "",
    `행사 날짜랑 장소 정해지면 잊지 말고 등록해주기냥! 다른 행사 일정도 정해진 게 있으면 같이 알려달라냥~`,
    `👉 /${e.short} YYYY-MM-DD, 장소 (장소 미정이면 미정)`,
  ].join("\n");
}

const kdate = (d) => `${Number(d.slice(5, 7))}월 ${Number(d.slice(8, 10))}일`;

/** 행사 당일 필수 미션: offset 0 태스크(진행 제외) + 고정 멘트 */
function missions(e) {
  const day = (e.tasks || []).filter((t) => t.offset === 0 && t.kind !== "meeting" && !/진행$/.test(t.task)).map((t) => `* ${t.task}`);
  return [...day, "* 결제할 때 영수증 절대 사수!! (나중에 피눈물 흘린다냥)", "* 행사 무사히 끝나면 푹 쉬고 인스타 게시물 올리기"].join("\n");
}

/** 아침 메시지: ① 회의 찌르기(1회) ② 회의날 안건 ③ 행사 당일 미션. 그 외엔 조용히. */
export async function formatReminder(today = fmt(new Date())) {
  const msgs = [];
  for (const e of await meetingsToday(today)) msgs.push(formatMeetingDay(e));

  const events = loadEvents();
  const k = (d) => `${Number(d.slice(5, 7))}/${Number(d.slice(8, 10))}`;
  for (const x of (await allTasks(today)).filter((x) => x.kind === "meeting" && x.due === today)) {
    const e = events.find((e) => e.id === x.eventId);
    const past = (e?.history || []).filter((h) => h.date).slice(-2).reverse()
      .map((h, i) => `${i === 0 ? "작년" : "재작년"}엔 ${k(h.date)}${h.end ? "~" + k(h.end) : ""}`).join(", ");
    msgs.push([
      `슬슬 ${x.short} 준비할 때가 온 것 같다냥! 🐾 ${past ? past + "에 했다냥." : ""} 그 기준이면 지금이 D-${-x.offset}쯤이다냥.`,
      e?.nudgeNote || "",
      `첫 회의 날짜 정해지면 나한테 쓱 알려주라냥~`,
      `👉 /${x.short} 회의 YYYY-MM-DD`,
    ].filter(Boolean).join("\n"));
  }

  for (const s of await loadSchedule()) {
    if (s.date !== today) continue;
    const e = loadEvents().find((e) => e.id === s.event); if (!e) continue;
    msgs.push([
      `드디어 오늘이 ${e.short} D-Day다냥!! 🔥 다들 준비하느라 너무너무 고생 많았다냥.`,
      `현장 가면 엄청 정신없겠지만, 딱 이것만 잊지 말아주라냥! 📋`,
      "",
      missions(e),
      "",
      e.ddayOutro || `다들 오늘 텐션 올려서 재밌게 진행하고 오라냥! 아, 그리고 뭣보다 다들 간 건강 잘 챙기고 무사 귀환해라냥 ㅎㅎ 🍻🐾`,
    ].join("\n"));
  }
  return msgs;
}

/** 날짜 확정 시 한 번에 주는 할 일 묶음 (날짜·부서 헤더 없이) */
export function checklist(e) {
  const items = (e.tasks || []).filter((t) => t.kind !== "meeting").sort((a, b) => a.offset - b.offset);
  return items.map((t) => `• ${t.task}`).join("\n");
}

/** 회의 날짜 등록 (여러 행사 동시 가능) */
export async function addMeeting(events, date) {
  for (const e of events) {
    const s = await getSchedule(e.id, true);
    if (!s.meetings.includes(date)) s.meetings.push(date);
    await updateSchedule(e.id, { meetings: s.meetings.sort() });
  }
  const names = events.map((e) => e.short).join("·");
  return `오케이! ${kdate(date)} ${names} 회의 적어뒀다냥 📅 그날 아침에 작년 안건 들고 오겠다냥~ 🐾`;
}

/** 행사 날짜·장소 확정 */
export async function confirmEvent(e, date, place) {
  const prev = await getSchedule(e.id);
  await updateSchedule(e.id, { date, place: place || "미정" });
  await setHistory(e.id, { year: Number(date.slice(0, 4)), date, ...(place && place !== "미정" ? { place } : {}) });
  const where = place && place !== "미정" ? ` (${place})` : "";
  if (prev?.date && (prev.date !== date || (prev.place || "미정") !== (place || "미정"))) {
    return `일정이 바뀌었냥? ${kdate(date)} ${e.short}${where} 로 업데이트 완료했다냥! 📅 (전엔 ${kdate(prev.date)} @ ${prev.place || "미정"})`;
  }
  if (e.purchases?.length) {
    // 새터·MT처럼 장보기가 큰 행사: 떡밥만 툭
    return `${kdate(date)} ${e.short}${where} 캘린더에 딱 박아뒀다냥! 📅 장소 알아보느라 다들 고생했다냥.\n나중에 행사 다가와서 쿠팡 털거나 마트 장보러 갈 때, 작년에 뭐뭐 샀는지 리스트 필요하면 언제든 나를 부르라냥.\n👉 입력: /${e.short} 구매목록\n그럼 다들 남은 준비도 서로 의지하면서 파이팅이다냥! 🐾`;
  }
  return `${kdate(date)} ${e.short}${where} 캘린더에 딱 박아뒀다냥! 📅 회의하면서 역할 분담은 다들 잘 정했겠지? 준비 과정이 쪼금 힘들어도 서로서로 의지하면서 잘 해보자냥! 냥이가 뒤에서 팍팍 응원한다냥~ 🐾\n(챙길 거 한 번에 보려면 /${e.short} 할일)`;
}
