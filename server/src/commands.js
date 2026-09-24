import { loadEvents, findEvent, matchEvent, loadSchedule, loadBudget, saveEvent, addExtra } from "./data.js";
import { formatAgenda, addMeeting, confirmEvent, getSchedule, checklist, fmt } from "./tasks.js";
import { loadOrg, saveOrg, greeting, setup, orgCommand, renameDept } from "./org.js";

const isDate = (x) => /^\d{4}-\d{2}-\d{2}$/.test(x || "");
const won = (n) => n.toLocaleString("ko-KR") + "원";

const HELP = [
  "🐱 컴냥봇 명령어 (행사 이름: OT 새터 1학기 개총 체전 엠티 2학기 종총 …  → /행사)",
  "/1학기 개총 — 브리핑 + 그 행사 명령 메뉴",
  "/1학기 개총 2027-03-11, 장소 — 날짜·장소 확정 (미정이면 미정)",
  "/1학기 개총 회의 2027-02-12 — 회의 날짜 등록 (여러 번 가능)",
  "/회의 2027-02-12 OT 1학기 개총 — 여러 행사 회의를 같은 날에",
  "/1학기 개총 회의 안건 · … 안건 추가 : 내용",
  "/1학기 개총 인수인계 추가 : 내용 — 행사 끝나고 꿀팁 남기기",
  "/1학기 개총 할일 — 챙길 것 한 번에",
  "/일정 — 올해 등록된 행사·회의",
  "/조직 — 조직도 · /조직 세팅 — 한 번에 입력 양식 · /조직 추가/삭제 <직책>",
  "/부서 기획부 문화부 — 부서 이름 바뀌면 (할 일까지 같이 바뀜)",
  "/행사 — 행사 목록",
  "/컴냥아 심심해 — 그냥 말 걸기 (너무 자주 부르면 삐진다냥)",
  "/컴냥아 핑 — 살아있나 확인 (퐁이다냥 🏓)",
  "/조용히해 — 아침 메시지·잡담 끄기 / /컴냥아 나와 — 켜기",
  "",
  "버그 신고는 qwp1@kakao.com 로 부탁한다냥 🐛",
].join("\n");

const CHAT = [
  [/안녕|하이|헬로/, ["안녕이다냥~ 🐱 오늘도 학생회 파이팅!", "냥! 왔냥? 반갑다냥 🐾"]],
  [/힘들|지쳐|피곤|죽겠/, ["힘들지냥… 😿 그래도 너희 덕에 행사가 굴러간다냥. 잠깐 쉬었다 가라냥.", "고생 많다냥. 학생회는 원래 티 안 나는 일이 제일 많다냥 🐾 근데 다 보고 있다냥."]],
  [/배고|밥|먹/, ["학생회실에 남은 간식 없냥? 🍔 없으면 싸이버거 시켜라냥 (상품수령증은 안 받아도 된다냥 ㅋ)", "밥은 먹고 하라냥. 굶고 회의하면 다 싸운다냥 🍚"]],
  [/사랑|좋아|최고|귀여/, ["냥냥… 🫣 나도 시너지 좋아한다냥.", "그런 말 하면 골골거린다냥 🐾💕"]],
  [/잘자|굿나잇|자러/, ["잘 자라냥 🌙 내일 아침 9시에 또 보자냥.", "꿈에서 영수증 정리하지 말고 푹 자라냥 😹"]],
  [/심심|놀아|뭐해/, ["나는 24시간 폰에서 대기 중이다냥 📱 /행사 쳐서 아무 행사나 구경하라냥.", "심심하면 작년 인수인계 읽어보라냥. 2025 학회장 욕 진짜 찰지다냥 ㅋㅋ"]],
  [/고마|감사|땡큐/, ["별말씀을냥 🐾 나는 응원밖에 못 한다냥. 실제로 뛰는 건 너희다냥.", "냥~ 다음에 츄르 하나 놔두라냥 🍬"]],
  [/버그|에러|고장|안 ?돼|안됨/, ["으앙 미안하다냥 😿 버그는 qwp1@kakao.com 로 캡처 보내주면 고쳐준다냥 🐛 (PR도 환영이다냥)"]],
  [/핑|ping|살아|죽었/, ["퐁이다냥! 🏓 (서버·공기계 정상 작동 중)", "살아있다냥 🏓 서버 OK, 폰 OK, 나 OK"]],
  [/누구|정체|뭐냥/, ["나는 컴퓨터공학부 학생회 치어리더 고양이 컴냥이다냥 🐱 만든 사람은… 비밀이다냥 🤫"]],
];
const CHAT_DEFAULT = ["냥? 🐱", "그렇구나냥. 근데 영수증은 챙겼냥?", "음… 나는 고양이라 잘 모르겠다냥 🐾 /행사 쳐서 일 얘기 하자냥", "냐아앙~ (알아들은 척)", "그건 회의 안건에 넣어보라냥 📝"];
function orgTemplate() {
  return ["아래 양식 복사해서 이름 채운 뒤 한 번에 올려달라냥! (없는 직책은 줄 지워도 됨)", "",
    "/조직", "학회장 이름", "부학회장 이름", "대의원 이름", "여학우부장 이름",
    "사무부장 이름", "사무차장 이름", "기획부장 이름", "기획차장 이름",
    "홍보부장 이름", "홍보차장 이름", "체육부장 이름", "체육차장 이름", "정보부장 이름", "복지부장 이름"].join("\n");
}
async function orgBulk(text) {
  const o = await loadOrg();
  const lines = text.replace(/^조직\s*/, "").split(/\n/).map((l) => l.trim()).filter(Boolean);
  const ok = [], bad = [];
  for (const l of lines) {
    const [role, ...n] = l.split(/\s+/); const name = n.join(" ");
    if (!name || name === "이름") continue;
    if (!(role in o.roles)) o.roles[role] = "";
    o.roles[role] = name; ok.push(`${role} ${name}`);
  }
  o.orgDone = true; await saveOrg(o);
  return `🏛 조직도 한 번에 등록했다냥! (${ok.length}명)\n` + ok.map((x) => "• " + x).join("\n") +
    "\n\n이제 OT 일정을 알려달라냥 (장소 미정이면 미정):\n  /OT 2027-02-10, 409호\nOT 회의 때 올해 큰 행사들 대략 일정도 잡아두면 좋다냥. 언제든 정해지면 /행사 YYYY-MM-DD, 장소 로 알려달라냥 🐾";
}

// 너무 자주 부르면 삐짐 (프로세스 메모리 기준 — 완벽하진 않아도 충분)
const calls = [];
let sulkUntil = 0;
function chat(text) {
  const now = Date.now();
  if (now < sulkUntil) { // 삐진 동안: 쿨타임 표시
    const left = Math.ceil((sulkUntil - now) / 60000);
    const lines = [`아직 화 안 풀렸다냥 😾 (남은 시간: ${left}분)`, `…읽씹이다냥. (쿨타임 ${left}분)`, `😾 (${left}분 뒤에 말 걸어라냥)`];
    return lines[Math.floor(Math.random() * lines.length)];
  }
  calls.push(now); while (calls.length && now - calls[0] > 10 * 60 * 1000) calls.shift();
  if (calls.length > 6) { sulkUntil = now + 5 * 60 * 1000; calls.length = 0; return "그만 불러라냥 😾 나도 바쁘다냥. 일해라냥!! (5분 동안 삐짐)"; }
  for (const [re, rs] of CHAT) if (re.test(text)) return rs[Math.floor(Math.random() * rs.length)];
  return CHAT_DEFAULT[Math.floor(Math.random() * CHAT_DEFAULT.length)];
}

async function mute() {
  const o = await loadOrg(); o.muted = true; await saveOrg(o);
  return "…알겠다냥 😶 조용히 있겠다냥. 명령은 계속 되고, 아침 메시지랑 잡담만 쉰다냥.\n다시 부르려면 /컴냥아 나와";
}
async function unmute() {
  const o = await loadOrg(); if (!o.muted) return "나 원래 안 조용했다냥? 🐱";
  o.muted = false; await saveOrg(o);
  return "냥!! 🐱 기다렸다냥. 다시 열심히 응원하겠다냥 🐾";
}
export async function isMuted() { return !!(await loadOrg()).muted; }

export async function handle(text) {
  // /조직 세팅 → 양식 / 여러 줄 붙여넣기 → 한 번에 등록
  if (/^조직\s*세팅/.test(text)) return orgTemplate();
  if (/^조직\s*\n/.test(text) || /^조직\s+\S+\s+\S+\s*\n/.test(text)) return orgBulk(text);
  const [cmd, ...rest] = text.split(/\s+/);
  const arg = rest.join(" ");

  if (!cmd) return (await loadOrg()).setupDone ? HELP : "아직 준비가 안 됐다냥! 먼저 /시작 <연도> <학생회 이름> 으로 알려달라냥 🐾";
  if (cmd === "시작") return setup(rest);
  if (cmd === "조직") return orgCommand(rest);
  if (cmd === "부서") return renameDept(rest[0], rest[1], loadEvents, saveEvent);
  if (cmd === "인사" || cmd === "도움말") return (await loadOrg()).setupDone ? HELP : greeting();
  if (cmd === "조용히해" || cmd === "조용히" || cmd === "닥쳐") return mute();
  if (cmd === "컴냥아" || cmd === "컴냥" || cmd === "냥") {
    if (/^(핑|ping)$/i.test(arg)) return "퐁이다냥! 🏓 (서버·공기계 정상 작동 중)";
    if (/나와|돌아와|말해도 ?돼/.test(arg)) return unmute();
    if (await isMuted()) return null;
    return chat(arg);
  }
  if (cmd === "버그" || cmd === "신고") return "이건 버그가 아니라 '숨겨진 기능'이다냥 🐛\n정 억울하면 qwp1@kakao.com 으로 캡처해서 보내든가, 아니면 레포에 직접 PR 올려라냥 💻 (컴공이잖냥)";

  if (cmd === "행사") return "📋 행사 목록 (짧은 이름으로 부르면 된다냥)\n" + loadEvents().map((e) => `• /${e.short} — ${e.name} (${e.when})`).join("\n");

  if (cmd === "일정") {
    const today = fmt(new Date());
    const events = Object.fromEntries(loadEvents().map((e) => [e.id, e]));
    const rows = (await loadSchedule()).filter((s) => events[s.event]).map((s) => {
      const e = events[s.event];
      const d = s.date ? `${s.date} @ ${s.place || "미정"}` : "날짜 미정";
      const m = s.meetings?.length ? ` / 회의 ${s.meetings.join(", ")}` : "";
      return `• ${e.name}: ${d}${m}`;
    });
    return rows.length ? "📅 올해 일정\n" + rows.join("\n") : "등록된 일정이 없다냥. /OT 2027-02-10, 409호 처럼 알려달라냥";
  }

  // /회의 2027-02-12 OT 개총
  if (cmd === "회의") {
    const date = rest.find(isDate);
    let toks = rest.filter((x) => !isDate(x)); const events = [];
    while (toks.length) { const mm = matchEvent(toks); if (!mm || !mm.event) { toks.shift(); continue; } events.push(mm.event); toks = toks.slice(mm.used); }
    if (!date || !events.length) return "형식: /회의 YYYY-MM-DD 행사1 행사2 … 예) /회의 2027-02-12 OT 1학기 개총";
    return addMeeting(events, date);
  }

  if (cmd === "예산" && rest[0] === "링크") {
    const o = await loadOrg(); o.budgetLink = rest[1] || ""; await saveOrg(o);
    return o.budgetLink ? `💰 예산 장부 링크 등록했다냥: ${o.budgetLink}` : "예산 링크 지웠다냥";
  }
  if (cmd === "예산") {
    const o = await loadOrg();
    if (o.budgetLink) return `💰 올해 예산 장부 링크다냥! 👉 ${o.budgetLink}\n(행사별 작년 실사용은 /행사 예산)`;
    const b = loadBudget();
    const total = b.items.reduce((a, i) => a + i.budget, 0);
    return [`💰 ${b.year} 사업 예산안 (이월금 ${won(b.carryover)})`, ...b.items.map((i) => `• [${i.semester}학기] ${i.name} ${won(i.budget)}`), `합계 ${won(total)}`, "", "장부는 시트로 관리하는 게 편하다냥. 링크 등록: /예산 링크 https://…"].join("\n");
  }

  // ---- 행사 우선 문법 (행사 이름은 최대 3단어) ----
  const tokens = text.split(/\s+/);
  const m = matchEvent(tokens);
  if (!m) return `'${cmd}'는 모르는 명령이다냥. / 치면 도움말, /행사 치면 행사 목록!`;
  if (m.candidates) {
    const names = m.candidates.map((id) => loadEvents().find((e) => e.id === id)).filter(Boolean);
    return `어느 거냥? 👉 ` + names.map((e) => `/${e.short}`).join(" · ");
  }
  const e = m.event, alias = e.short, sub = tokens.slice(m.used);
  if (!sub.length) return eventBrief(e, alias);
  return eventSub(e, sub, alias);
}

async function eventBrief(e, alias) {
  const s = await getSchedule(e.id);
  const lines = [`🐱 ${e.name}`, e.briefing || "", `언제: ${e.when}`];
  if (e.proactive === false && e.handover?.length) {
    lines.push("", "📝 작년엔 이랬다냥:", ...e.handover.map((h) => `  • ${h}`));
  }
  if (e.history?.length) {
    lines.push("📆 지난 기록:");
    const k = (d) => `${Number(d.slice(5, 7))}/${Number(d.slice(8, 10))}`;
    for (const h of e.history) {
      if (!h.date) { lines.push(`  • ${h.year}: ${h.note || "기록 없음"}`); continue; }
      const range = h.end ? `${k(h.date)}~${k(h.end)}` : k(h.date) + (h.time ? ` ${h.time}` : "");
      lines.push(`  • ${h.year}: ${range}${h.place ? " @ " + h.place : ""}${h.note ? ` (${h.note})` : ""}`);
    }
  }
  lines.push(s?.date ? `📅 올해: ${s.date} @ ${s.place || "미정"}` : "📅 올해: 날짜 미확정");
  if (s?.meetings?.length) lines.push(`🗓 회의: ${s.meetings.join(", ")}`);
  lines.push("", `🐾 ${e.name} 명령`,
    `/${alias} YYYY-MM-DD, 장소 — 날짜·장소 확정`,
    `/${alias} 회의 YYYY-MM-DD — 회의 날짜 등록`,
    `/${alias} 회의 안건 — 회의에서 정할 것 / 안건 추가 : 내용`,
    `/${alias} 할일 — 챙길 것 한 번에`,
    `/${alias} 인수인계 · /${alias} 인수인계 추가 : 꿀팁`,
    `/${alias} 구매목록 · /${alias} 예산`);
  return lines.join("\n");
}

function taskList(e) {
  return `📋 ${e.name} 챙길 것
` + checklist(e);
}

async function eventSub(e, rest, alias) {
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
      await addExtra(e.id, "agenda", text);
      return `✅ ${e.name} 회의 안건에 추가했다냥: ${text} (총 ${(e.agenda || []).length + 1}개)`;
    }
    return formatAgenda(e, "📝 ");
  }
  if (sub === "할일") return taskList(e);
  if (sub === "인수인계") {
    if (rest[1] === "추가") {
      const text = rest.slice(2).join(" ").replace(/^:\s*/, "").trim();
      if (!text) return `형식: /${alias} 인수인계 추가 : 내용`;
      const o = await loadOrg(); const yr = o.year || new Date().getFullYear();
      await addExtra(e.id, "handover", `${yr}: ${text}`);
      return `📝 ${e.name} 인수인계에 적어뒀다냥: "${text}"\n내년 학생회가 /${alias} 인수인계 치면 보게 된다냥 🐾`;
    }
    return `📝 ${e.name} 인수인계\n` + (e.handover || []).map((h) => `• ${h}`).join("\n") + `\n\n꿀팁 남기기: /${alias} 인수인계 추가 : 내용`;
  }
  if (sub === "구매" || sub === "구매목록" || sub === "장보기") return shoppingList(e);
  if (sub === "예산") {
    const lines = [`💰 ${e.name} 예산 참고`];
    for (const a of e.actuals || []) lines.push(`• ${a.year}: 예산 ${won(a.budget)} → 실사용 ${won(a.spent)}${a.note ? ` (${a.note})` : ""}`);
    if (e.budget?.total) lines.push(`• 올해 예산안: ${won(e.budget.total)}`);
    return lines.join("\n");
  }
  return `'${sub}'는 모르는 명령이다냥. /${alias} 치면 메뉴!`;
}

/** /새터 구매목록 — 작년 필수템, 카테고리별로 */
function shoppingList(e) {
  if (!e.purchases?.length) return `${e.short}은 작년 구매 기록이 없다냥 😿 (data/events/${e.id}.json 의 purchases)`;
  const order = ["위생·안전용품", "일회용품", "음료·식품", "비품", "상품", "레크레이션용품", "기타"];
  const by = {};
  for (const p of e.purchases) {
    const name = p.name.replace(/\s*\(.*?\)\s*/g, " ").trim(); // 괄호 설명은 뺌
    (by[p.category || "기타"] ||= new Set()).add(name);
  }
  const lines = [`오, 드디어 쇼핑 타임이냥? 🛒 작년 기준 샀던 필수템 리스트 쫙 뽑아준다냥!`, ""];
  for (const c of order) if (by[c]) lines.push(`▪ ${c}\n  ${[...by[c]].join(", ")}`);
  lines.push("", "이거 기본 베이스로 깔고 올해 예산에 맞게 알아서 잘 가감해 보라냥. 아! 쿠팡이든 마트든 영수증 바로바로 챙겨두는 거 절대 잊지 말고! 🐾");
  return lines.join("\n");
}
