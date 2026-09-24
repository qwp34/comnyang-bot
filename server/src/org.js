import { readState, writeState } from "./storage.js";
const DEFAULT_ROLES = ["학회장","부학회장","대의원","여학우부장","사무부장","사무차장","기획부장","기획차장","홍보부장","홍보차장","체육부장","체육차장","정보부장","복지부장"];
const EMPTY = () => ({ year: null, name: null, roles: Object.fromEntries(DEFAULT_ROLES.map((r) => [r, ""])), setupDone: false });
export async function loadOrg() { return readState("org.json", EMPTY()); }
export async function saveOrg(o) { await writeState("org.json", o); }

/** 부서명 → 담당자 이름 (있으면 "홍보부(김OO)" 없으면 "홍보부") */
export function who(dept) {
  const o = loadOrg();
  const n = o.roles?.[dept];
  return n ? `${dept}(${n})` : dept;
}

export async function greeting() {
  const o = await loadOrg();
  const team = o.name ? `${o.name} 여러분` : "여러분";
  return [
    `${team} 잘 부탁한다냥~ 🐱`,
    `나는 ${o.year || "올해"} 컴퓨터공학부 학생회 행사 진행을 도울 컴냥이다냥.`,
    "회의 언제 할지 물어보고, 작년 안건 챙겨주고, 행사 때 응원하는 게 내 일이다냥!",
    "",
    "먼저 조직도부터 알려달라냥! 한 줄에 하나씩:",
    "  /조직 학회장 홍길동",
    "  /조직 사무부장 김OO",
    "  /조직 사무차장 이OO",
    "직책: 학회장 부학회장 대의원 여학우부장 / 사무·기획·홍보·체육 (부장·차장) / 정보부장 복지부장",
    "다 넣었으면 /조직 완료 라고 해달라냥 🐾",
  ].join("\n");
}

/** /시작 2027 시너지 */
export async function setup(args) {
  const [year, ...rest] = args;
  const name = rest.join(" ");
  if (!/^\d{4}$/.test(year || "") || !name) return "형식: /시작 <연도> <학생회 이름>  예) /시작 2027 시너지";
  const o = await loadOrg(); o.year = Number(year); o.name = name; o.setupDone = true; await saveOrg(o);
  return greeting();
}

/** /조직  |  /조직 <직책> <이름> */
export async function orgCommand(args) {
  const o = await loadOrg();
  if (!args.length) {
    const lines = Object.entries(o.roles).map(([r, n]) => `• ${r}: ${n || "-"}`);
    // 부서별로 부장·차장 한 줄에
    const merged = []; const seen = new Set();
    for (const [r, n] of Object.entries(o.roles)) {
      const dept = r.replace(/(부장|차장)$/, "");
      if (/(부장|차장)$/.test(r) && dept.length === 2 && o.roles[dept + "차장"] !== undefined) {
        if (seen.has(dept)) continue; seen.add(dept);
        merged.push(`• ${dept}부: 부장 ${o.roles[dept + "부장"] || "-"} / 차장 ${o.roles[dept + "차장"] || "-"}`);
      } else merged.push(`• ${r}: ${n || "-"}`);
    }
    lines.length = 0; lines.push(...merged);
    lines.push("", "직책 추가/삭제: /조직 추가 문화차장 · /조직 삭제 정보부장", "부서 이름 변경: /부서 기획부 문화부");
    return `🏛 ${o.year || ""} ${o.name || "학생회"} 조직도\n` + lines.join("\n") + "\n수정: /조직 <직책> <이름>";
  }
  const [role, ...rest] = args; const name = rest.join(" ");
  // /조직 추가 문화부장  |  /조직 삭제 정보부장
  if (role === "추가") {
    if (!name) return "형식: /조직 추가 <직책>  예) /조직 추가 문화차장";
    if (name in o.roles) return `${name}은 이미 있다냥`;
    o.roles[name] = ""; await saveOrg(o);
    return `✅ 직책 '${name}' 추가했다냥. 이름은 /조직 ${name} 홍길동`;
  }
  if (role === "삭제") {
    if (!(name in o.roles)) return `'${name}' 직책이 없다냥`;
    delete o.roles[name]; await saveOrg(o);
    return `🗑 직책 '${name}' 없앴다냥`;
  }
  if (role === "완료") {
    o.orgDone = true; await saveOrg(o);
    const filled = Object.entries(o.roles).filter(([, n]) => n).map(([r, n]) => `${r} ${n}`).join(", ");
    return `🏛 조직도 등록 끝! (${filled || "아직 비어있음"})\n\n이제 OT 일정을 알려달라냥 (장소 미정이면 미정):\n  /OT 2027-02-10, 409호\n\nOT 회의 때 올해 큰 행사들(새터·개총·체전·MT…) 대략 일정도 잡아두면 좋다냥. 언제든 행사 일정 정해지면 /행사 YYYY-MM-DD, 장소 로 알려달라냥 — 그럼 내가 챙겨주겠다냥 🐾 (매일 잔소리는 안 한다냥)`;
  }
  if (!(role in o.roles)) return `'${role}' 직책이 없다냥. 가능: ${Object.keys(o.roles).join(", ")}`;
  if (!name) return `형식: /조직 ${role} <이름>`;
  o.roles[role] = name; await saveOrg(o);
  return `✅ ${role} = ${name} 등록했다냥!`;
}

/** /부서 기획부 문화부 — 모든 행사 할 일의 부서명을 바꾸고 조직도 직책도 따라 바꿈 */
export async function renameDept(from, to, loadEvents, saveEvent) {
  if (!from || !to) return "형식: /부서 <기존 부서> <새 부서>  예) /부서 기획부 문화부";
  let n = 0;
  for (const e of loadEvents()) {
    let changed = false;
    for (const t of e.tasks || []) if (t.dept === from) { t.dept = to; changed = true; n++; }
    if (changed) saveEvent(e);
  }
  const o = await loadOrg();
  const stem = (s) => s.replace(/부$/, "");
  for (const r of Object.keys(o.roles)) {
    if (r.startsWith(stem(from))) { const nr = r.replace(stem(from), stem(to)); o.roles[nr] = o.roles[r]; delete o.roles[r]; }
  }
  await saveOrg(o);
  return `🔁 '${from}' → '${to}' 바꿨다냥 (할 일 ${n}개, 조직도 직책 포함)`;
}
