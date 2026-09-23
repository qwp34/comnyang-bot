/**
 * NAVER Cloud Functions 엔트리포인트.
 * 액션 생성 시 Node.js 런타임, main = "main".
 * 요청 body: { room, sender, text }  →  응답: { reply }
 */
import { handle } from "./commands.js";

export function main(params) {
  const text = (params.text || "").trim();
  return { reply: handle(text) };
}
