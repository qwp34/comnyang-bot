/**
 * NAVER Cloud Functions 엔트리포인트.
 * { text }              → { reply }            일반 명령
 * { action:"reminder" } → { replies: [..] }    봇 폰이 매일 아침 호출. 메시지별로 따로 보냄 (없으면 [])
 */
import { handle } from "./commands.js";
import { formatReminder } from "./tasks.js";

export function main(params) {
  if (params.action === "reminder") return { replies: formatReminder(params.today) || [] };
  return { reply: handle((params.text || "").trim()) };
}
