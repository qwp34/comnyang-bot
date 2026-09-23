import { loadEvents, findEvent, loadSchedule, loadBudget } from "./data.js";

const HELP = [
  "🐱 컴냥봇 명령어",
  "/컴냥 행사 — 등록된 행사 목록",
  "/컴냥 OT — 행사 상세 (준비물·예산·체크리스트)",
  "/컴냥 일정 — 다가오는 일정",
  "/컴냥 인수인계 OT — 그 행사 인수인계 메모",
  "/컴냥 구매 새터 — 그 행사 쿠팡/마트 구매 리스트",
  "/컴냥 예산 — 2026 사업 예산안",
  "그 외 질문은 그냥 말로 물어보라냥 (2단계 예정)",
].join("\n");

function won(n) { return n.toLocaleString("ko-KR") + "원"; }

function dday(dateStr) {
  const d = Math.ceil((new Date(dateStr) - new Date()) / 86400000);
  return d === 0 ? "D-Day" : d > 0 ? `D-${d}` : `D+${-d}`;
}

export function handle(text) {
  const [cmd, ...rest] = text.split(/\s+/);
  const arg = rest.join(" ");

  if (!cmd) return HELP;

  if (cmd === "행사") {
    return "📋 등록된 행사\n" + loadEvents().map((e) => `• ${e.name} (${e.when})`).join("\n");
  }

  if (cmd === "일정") {
    if (rest[0] === "추가") return "일정 추가는 아직 준비 중이냥 🐾 (data/schedule.json 직접 수정)";
    const items = loadSchedule()
      .filter((s) => s.date && new Date(s.date) >= new Date())
      .sort((a, b) => a.date.localeCompare(b.date));
    const todo = loadSchedule().filter((s) => !s.date);
    if (!items.length && !todo.length) return "다가오는 일정이 없다냥 😺";
    if (!items.length) return "날짜 잡힌 일정은 없고, 날짜 미정: " + todo.map((s) => s.title).join(", ") + " 🐾";
    return "📅 다가오는 일정\n" + items.map((s) => `• ${s.title} ${s.date} (${dday(s.date)})`).join("\n");
  }

  if (cmd === "예산") {
    const b = loadBudget();
    const total = b.items.reduce((a, i) => a + i.budget, 0);
    return [`💰 ${b.year} 사업 예산안 (이월금 ${won(b.carryover)})`,
      ...b.items.map((i) => `• [${i.semester}학기] ${i.name} ${won(i.budget)}`),
      `합계 ${won(total)}`].join("\n");
  }

  if (cmd === "구매") {
    const e = findEvent(arg);
    if (!e) return `'${arg}' 행사를 못 찾겠다냥 😿`;
    if (!e.purchases?.length) return `${e.name} 구매 리스트는 아직 없다냥`;
    return `🛒 ${e.name} 구매 리스트\n` + e.purchases.map((p) =>
      `• ${p.name}${p.qty ? ` ${p.qty}${p.unit || ""}` : ""}${p.cost ? ` (${won(p.cost)})` : ""}${p.source ? ` [${p.source}]` : ""}`).join("\n");
  }

  if (cmd === "인수인계") {
    const e = findEvent(arg);
    if (!e) return `'${arg}' 행사를 못 찾겠다냥 😿`;
    return `📝 ${e.name} 인수인계\n` + (e.handover || []).map((h) => `• ${h}`).join("\n");
  }

  const e = findEvent(cmd);
  if (e) {
    const lines = [`🐱 ${e.name}`, `언제: ${e.when} / 담당: ${e.owner}`];
    if (e.history?.length) {
      lines.push("지난 기록:");
      for (const h of e.history) {
        const range = h.end ? `${h.date}~${h.end.slice(5)}` : h.date + (h.time ? ` ${h.time}` : "");
        lines.push(`  • ${h.year}: ${range}${h.place ? " @ " + h.place : ""}${h.note ? ` (${h.note})` : ""}`);
      }
    }
    if (e.budget?.items?.length) {
      lines.push(`예산: ${won(e.budget.total)}`);
      for (const i of e.budget.items) lines.push(`  - ${i.name} ${i.qty}${i.unit} (${won(i.cost)})`);
    } else {
      lines.push("예산/준비물: 아직 안 적혀 있다냥 (data/events/" + e.id + ".json)");
    }
    if (e.checklist?.length) {
      lines.push("체크리스트:");
      for (const c of e.checklist) lines.push(`  ☐ ${c}`);
    }
    return lines.join("\n");
  }

  return `'${cmd}'는 모르는 명령이다냥. /컴냥 치면 도움말!`;
}
