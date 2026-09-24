/**
 * NAVER Cloud Functions 엔트리포인트 (Node.js 런타임, 진입 함수 main)
 *
 * 요청 (params):
 *   { text }               → { reply }          단톡방 명령 ("/" 뗀 나머지)
 *   { action: "reminder" } → { replies: [...] }  봇 폰이 매일 아침 호출. 없으면 []
 *
 * 설정은 액션의 "기본 파라미터"로 넣는다 (Functions는 환경변수 대신 이걸 씀):
 *   NCP_ACCESS_KEY, NCP_SECRET_KEY, NCP_BUCKET(기본 comnyang), NCP_ENDPOINT(기본 kr.object.ncloudstorage.com)
 *   BOT_TOKEN — 봇 폰만 아는 비밀 문자열. 요청의 token 과 다르면 거절.
 */
import { handle, isMuted } from "./commands.js";
import { primeExtras } from "./data.js";
import { formatReminder } from "./tasks.js";

const CONFIG_KEYS = ["NCP_ACCESS_KEY", "NCP_SECRET_KEY", "NCP_BUCKET", "NCP_ENDPOINT"];

export async function main(params = {}) {
  for (const k of CONFIG_KEYS) if (params[k] && !process.env[k]) process.env[k] = params[k];
  if (params.BOT_TOKEN && params.token !== params.BOT_TOKEN) return { error: "unauthorized" };

  try {
    await primeExtras(); // 봇이 추가한 안건·인수인계 불러오기
    if (params.action === "reminder") return { replies: (await isMuted()) ? [] : ((await formatReminder(params.today)) || []) };
    if (params.action === "ping") return { ok: true, storage: process.env.NCP_ACCESS_KEY ? "object-storage" : "local" };
    return { reply: (await handle((params.text || "").trim())) || null }; // null = 아무 말 안 함
  } catch (e) {
    return { reply: "컴냥이 잠깐 삐끗했다냥 😿 " + (e.message || e), error: String(e) };
  }
}
