import { readFileSync, writeFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
const FILE = join(dirname(fileURLToPath(import.meta.url)), "..", "..", "data", "org.json");
export function loadOrg() { return JSON.parse(readFileSync(FILE, "utf8")); }
export function saveOrg(o) { writeFileSync(FILE, JSON.stringify(o, null, 2)); }

/** 부서명 → 담당자 이름 (있으면 "홍보부(김OO)" 없으면 "홍보부") */
export function who(dept) {
  const o = loadOrg();
  const n = o.roles?.[dept];
  return n ? `${dept}(${n})` : dept;
}

export function greeting() {
  const o = loadOrg();
  const team = o.name ? `${o.name} 여러분` : "여러분";
  return [
    `${team} 잘 부탁한다냥~ 🐱`,
    `나는 ${o.year || "올해"} 컴퓨터공학부 학생회 행사 진행을 도울 컴냥이다냥.`,
    "행사 날짜만 알려주면 회의 언제 할지, 부서별로 뭘 해야 하는지 매일 아침 알려줄게냥!",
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
export function setup(args) {
  const [year, ...rest] = args;
  const name = rest.join(" ");
  if (!/^\d{4}$/.test(year || "") || !name) return "형식: /시작 <연도> <학생회 이름>  예) /시작 2027 시너지";
  const o = loadOrg(); o.year = Number(year); o.name = name; o.setupDone = true; saveOrg(o);
  return greeting();
}

/** /조직  |  /조직 <직책> <이름> */
export function orgCommand(args) {
  const o = loadOrg();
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
    return `🏛 ${o.year || ""} ${o.name || "학생회"} 조직도\n` + lines.join("\n") + "\n\n수정: /조직 <직책> <이름>";
  }
  const [role, ...rest] = args; const name = rest.join(" ");
  if (role === "완료") {
    o.orgDone = true; saveOrg(o);
    const filled = Object.entries(o.roles).filter(([, n]) => n).map(([r, n]) => `${r} ${n}`).join(", ");
    return `🏛 조직도 등록 끝! (${filled || "아직 비어있음"})\n\n이제 OT 일정을 알려달라냥 (장소 미정이면 미정):\n  /OT 2027-02-10, 409호\n그 뒤로는 행사마다 회의 언제 할지 내가 먼저 물어보겠다냥 🐾`;
  }
  if (!(role in o.roles)) return `'${role}' 직책이 없다냥. 가능: ${Object.keys(o.roles).join(", ")}`;
  if (!name) return `형식: /조직 ${role} <이름>`;
  o.roles[role] = name; saveOrg(o);
  return `✅ ${role} = ${name} 등록했다냥!`;
}
