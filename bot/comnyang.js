/**
 * 컴냥봇 — 메신저봇R 스크립트 (얇은 배달부)
 * 1) 단톡방에서 "/..." 오면 서버에 넘기고 답 전달
 * 2) 매일 아침 REMIND_HOUR시에 서버에 리마인더 물어보고, 있으면 단톡방에 선톡
 * 로직/데이터는 전부 server/ 에 있음. 여기선 최대한 아무것도 하지 않기.
 */
const SERVER_URL = "https://gd511rphjy.apigw.ntruss.com/bot/v1/comnyang?blocking=true&result=true"; // API Gateway Invoke URL + 동기 옵션
const BOT_TOKEN = "CHANGE-ME";                                  // 서버 기본 파라미터 BOT_TOKEN 과 같게
const ROOM = "컴퓨터공학부 학생회";   // 반응할 방 이름 (정확히)
const PREFIX = "/";
const REMIND_HOUR = 9;                // 아침 9시

function post(body) {
  const res = org.jsoup.Jsoup.connect(SERVER_URL)
    .header("Content-Type", "application/json")
    .requestBody(JSON.stringify(Object.assign({ token: BOT_TOKEN }, body)))
    .ignoreContentType(true).timeout(8000).post().body().text();
  return JSON.parse(res);
}

function response(room, msg, sender, isGroupChat, replier) {
  if (room !== ROOM) return;
  if (msg.indexOf(PREFIX) !== 0) return;
  try {
    const json = post({ room: room, sender: sender, text: msg.slice(PREFIX.length).trim() });
    if (json.reply) replier.reply(json.reply); // null 이면 아무 말 안 함 (조용히 모드·삐짐)
  } catch (e) {
    replier.reply("컴냥이 서버랑 연결이 안 됐냥 😿\n" + e);
  }
}

// ---- 아침 리마인더 (선톡) ----
// Api.replyRoom 은 그 방에서 최근에 알림이 한 번이라도 왔어야 동작함.
// 방이 조용해도 보통 하루 안엔 누가 말하니까 실사용엔 문제 없음.
let lastRemindDate = "";
function tick() {
  const now = new Date();
  const today = now.getFullYear() + "-" + ("0" + (now.getMonth() + 1)).slice(-2) + "-" + ("0" + now.getDate()).slice(-2);
  if (now.getHours() !== REMIND_HOUR || lastRemindDate === today) return;
  lastRemindDate = today;
  try {
    const json = post({ action: "reminder", today: today });
    (json.replies || []).forEach(function (msg, i) {
      java.lang.Thread.sleep(i ? 1500 : 0); // 연속 전송 간격
      Api.replyRoom(ROOM, msg);
    });
  } catch (e) { Log.e("reminder fail: " + e); }
}
const timer = new java.util.Timer();
timer.schedule(new java.util.TimerTask({ run: tick }), 10000, 60 * 1000); // 1분마다 체크

function onStartCompile() { try { timer.cancel(); } catch (e) {} }
