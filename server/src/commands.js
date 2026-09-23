import { loadEvents, findEvent, loadSchedule, loadBudget, saveEvent } from "./data.js";
import { upcoming, markDone, groupByDept, formatAgenda, addMeeting, confirmEvent, getSchedule, dLabel, fmt, effectiveDate } from "./tasks.js";
import { loadOrg, greeting, setup, orgCommand, renameDept } from "./org.js";

const isDate = (x) => /^\d{4}-\d{2}-\d{2}$/.test(x || "");
const won = (n) => n.toLocaleString("ko-KR") + "원";

const HELP = [
  "🐱 컴냥봇 명령어 (행사 이름 자리엔 OT·새터·개총·엠티·체전 등)",
  "/개총 — 브리핑 + 그 행사 명령 메뉴",
  "/개총 2027-03-11, 장소 — 행사 날짜·장소 확정 (미정이면 미정)",
  "/개총 회의 2027-02-12 — 회의 날짜 등록 (여러 번 가능)",
  "/회의 2027-02-12 OT 개총 — 여러 행사 회의를 같은 날에",
  "/개총 회의 안건 · /개총 회의 안건 추가 : 내용",
  "/개총 할일 · /개총 완료 3",
  "/할일 — 2주 내 전체 할 일 / /할일 홍보부",
  "/일정 — 올해 등록된 행사·회의",
  "/조직 — 조직도 · /조직 추가 문화차장 · /조직 삭제 정보부장",
  "/부서 기획부 문화부 — 부서 이름 바뀌면 (할 일까지 같이 바뀜)",
  "/행사 — 행사 목록",
].join("\n");

export function handle(text) {
  const [cmd, ...rest] = text.split(/\s+/);
  const arg = rest.join(" ");

  if (!cmd) return loadOrg().setupDone ? HELP : "아직 준비가 안 됐다냥! 먼저 /시작 <연도> <학생회 이름> 으로 알려달라냥 🐾";
  if (cmd === "시작") return setup(rest);
  if (cmd === "조직") return orgCommand(rest);
  if (cmd === "부서") return renameDept(rest[0], rest[1], loadEvents, saveEvent);
  if (cmd === "인사" || cmd === "도움말") return loadOrg().setupDone ? HELP : greeting();

  if (cmd === "행사") return "📋 행사 목록 (짧은 이름으로 부르면 된다냥)\n" + loadEvents().map((e) => `• /${e.short} — ${e.name} (${e.when})`).join("\n");

  if (cmd === "일정") {
    const today = fmt(new Date());
    const events = Object.fromEntries(loadEvents().map((e) => [e.id, e]));
    const rows = loadSchedule().filter((s) => events[s.event]).map((s) => {
      const e = events[s.event];
      const d = s.date ? `${s.date} @ ${s.place || "미정"}` : "날짜 미정";
      const m = s.meetings?.length ? ` / 회의 ${s.meetings.join(", ")}` : "";
      return `• ${e.name}: ${d}${m}`;
    });
    return rows.length ? "📅 올해 일정\n" + rows.join("\n") : "등록된 일정이 없다냥. /OT 2027-02-10, 409호 처럼 알려달라냥";
  }

  if (cmd === "할일" || cmd === "리마인더") {
    let list = upcoming(14);
    if (arg) list = list.filter((x) => x.dept === arg || x.dept?.startsWith(arg));
    if (!list.length) return "2주 안에 할 일이 없다냥 😺 (행사 날짜 확정되면 생긴다냥)";
    return `📋 2주 내 할 일${arg ? " — " + arg : ""}\n` + groupByDept(list, true);
  }

  // /회의 2027-02-12 OT 개총
  if (cmd === "회의") {
    const date = rest.find(isDate);
    const events = rest.filter((x) => !isDate(x)).map(findEvent).filter(Boolean);
    if (!date || !events.length) return "형식: /회의 YYYY-MM-DD 행사1 행사2 … 예) /회의 2027-02-12 OT 개총";
    return addMeeting(events, date);
  }

  if (cmd === "예산") {
    const b = loadBudget();
    const total = b.items.reduce((a, i) => a + i.budget, 0);
    return [`💰 ${b.year} 사업 예산안 (이월금 ${won(b.carryover)})`, ...b.items.map((i) => `• [${i.semester}학기] ${i.name} ${won(i.budget)}`), `합계 ${won(total)}`].join("\n");
  }

  // ---- 행사 우선 문법 ----
  const e = findEvent(cmd);
  if (!e) return `'${cmd}'는 모르는 명령이다냥. / 치면 도움말, /행사 치면 행사 목록!`;
  if (!rest.length) return eventBrief(e, cmd);
  return eventSub(e, rest, cmd);
}

function eventBrief(e, alias) {
  const s = getSchedule(e.id);
  const lines = [`🐱 ${e.name}`, e.briefing || "", `언제: ${e.when}`];
  if (e.history?.length) {
    lines.push("지난 기록:");
    for (const h of e.history) {
      const range = h.end ? `${h.date}~${h.end.slice(5)}` : h.date + (h.time ? ` ${h.time}` : "");
      lines.push(`  • ${h.year}: ${range}${h.place ? " @ " + h.place : ""}${h.note ? ` (${h.note})` : ""}`);
    }
  }
  lines.push(s?.date ? `📅 올해: ${s.date} @ ${s.place || "미정"}` : "📅 올해: 날짜 미확정");
  if (s?.meetings?.length) lines.push(`🗓 회의: ${s.meetings.join(", ")}`);
  lines.push("", `🐾 ${e.name} 명령`,
    `/${alias} YYYY-MM-DD, 장소 — 날짜·장소 확정`,
    `/${alias} 회의 YYYY-MM-DD — 회의 날짜 등록`,
    `/${alias} 회의 안건 — 회의에서 정할 것 / 안건 추가 : 내용`,
    `/${alias} 할일 — 부서별 할 일 / /${alias} 완료 3`,
    `/${alias} 인수인계 · /${alias} 구매 · /${alias} 예산`);
  return lines.join("\n");
}

function taskList(e) {
  const order = ["다같이", "학회장", "부학회장", "대의원", "사무부", "기획부", "홍보부", "체육부", "여학우부장", "정보부", "복지부"];
  const by = {};
  e.tasks.forEach((t, i) => { if (t.kind !== "meeting") (by[t.dept || "공통"] ||= []).push({ ...t, n: i + 1 }); });
  const lines = [`📋 ${e.name} 할 일`];
  for (const d of Object.keys(by).sort((a, b) => (order.indexOf(a) + 99) % 99 - (order.indexOf(b) + 99) % 99)) {
    lines.push(`${d} 할일:`);
    for (const t of by[d]) lines.push(`  (${t.n}) ${dLabel(t.offset)} ${t.task}`);
  }
  return lines.join("\n");
}

function eventSub(e, rest, alias) {
  const sub = rest[0];
  const joined = rest.join(" ");

  // /개총 2027-03-11, 장소
  if (isDate(sub.replace(",", ""))) {
    const date = sub.replace(",", "");
    const place = joined.slice(sub.length).replace(/^[\s,]+/, "").trim();
    return confirmEvent(e, date, place);
  }
  if (sub === "회의") {
    const date = rest.find(isDate);
    if (date) return addMeeting([e], date);
    if (rest[1] === "안건" && rest[2] === "추가") {
      const text = rest.slice(3).join(" ").replace(/^:\s*/, "").trim();
      if (!text) return `형식: /${alias} 회의 안건 추가 : 내용`;
      e.agenda = e.agenda || []; e.agenda.push(text); saveEvent(e);
      return `✅ ${e.name} 회의 안건에 추가했다냥: ${text} (총 ${e.agenda.length}개)`;
    }
    return formatAgenda(e, "📝 ");
  }
  if (sub === "할일") return taskList(e);
  if (sub === "완료") return markDone(e.id, parseInt(rest[1], 10), findEvent);
  if (sub === "인수인계") return `📝 ${e.name} 인수인계\n` + (e.handover || []).map((h) => `• ${h}`).join("\n");
  if (sub === "구매") return e.purchases?.length ? `🛒 ${e.name} 구매 리스트\n` + e.purchases.map((p) => `• ${p.name}${p.qty ? ` ${p.qty}${p.unit || ""}` : ""}${p.cost ? ` (${won(p.cost)})` : ""}${p.source ? ` [${p.source}]` : ""}`).join("\n") : `${e.name} 구매 리스트는 아직 없다냥`;
  if (sub === "예산") {
    const lines = [`💰 ${e.name} 예산 참고`];
    for (const a of e.actuals || []) lines.push(`• ${a.year}: 예산 ${won(a.budget)} → 실사용 ${won(a.spent)}${a.note ? ` (${a.note})` : ""}`);
    if (e.budget?.total) lines.push(`• 올해 예산안: ${won(e.budget.total)}`);
    return lines.join("\n");
  }
  return `'${sub}'는 모르는 명령이다냥. /${alias} 치면 메뉴!`;
}
