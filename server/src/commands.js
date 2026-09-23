import { loadEvents, findEvent, loadSchedule } from "./data.js";

const HELP = [
  "🐱 컴냥봇 명령어",
  "/컴냥 행사 — 등록된 행사 목록",
  "/컴냥 OT — 행사 상세 (준비물·예산·체크리스트)",
  "/컴냥 일정 — 다가오는 일정",
  "/컴냥 인수인계 OT — 그 행사 인수인계 메모",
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
      .filter((s) => new Date(s.date) >= new Date())
      .sort((a, b) => a.date.localeCompare(b.date));
    if (!items.length) return "다가오는 일정이 없다냥 😺";
    return "📅 다가오는 일정\n" + items.map((s) => `• ${s.title} ${s.date} (${dday(s.date)})`).join("\n");
  }

  if (cmd === "인수인계") {
    const e = findEvent(arg);
    if (!e) return `'${arg}' 행사를 못 찾겠다냥 😿`;
    return `📝 ${e.name} 인수인계\n` + (e.handover || []).map((h) => `• ${h}`).join("\n");
  }

  const e = findEvent(cmd);
  if (e) {
    const items = e.budget.items.map((i) => `  - ${i.name} ${i.qty}${i.unit} (${won(i.cost)})`).join("\n");
    return [
      `🐱 ${e.name}`,
      `언제: ${e.when} / 담당: ${e.owner}`,
      `예산: ${won(e.budget.total)}`,
      items,
      `체크리스트:`,
      ...e.checklist.map((c) => `  ☐ ${c}`),
    ].join("\n");
  }

  return `'${cmd}'는 모르는 명령이다냥. /컴냥 치면 도움말!`;
}
