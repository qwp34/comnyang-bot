/**
 * 컴냥봇 — 메신저봇R 스크립트 (얇은 배달부)
 * 역할: 단톡방 메시지를 서버로 넘기고, 답을 그대로 전달한다.
 * 로직/데이터는 전부 server/ 에 있음. 여기선 최대한 아무것도 하지 않기.
 */
const SERVER_URL = "https://YOUR-CLOUD-FUNCTIONS-URL/comnyang"; // TODO
const ROOMS = ["컴퓨터공학부 학생회"]; // 반응할 방 이름. 비우면 모든 방
const PREFIX = "/컴냥";

function response(room, msg, sender, isGroupChat, replier) {
  if (ROOMS.length && ROOMS.indexOf(room) === -1) return;
  if (msg.indexOf(PREFIX) !== 0) return;

  const text = msg.slice(PREFIX.length).trim();
  try {
    const body = JSON.stringify({ room: room, sender: sender, text: text });
    const res = org.jsoup.Jsoup.connect(SERVER_URL)
      .header("Content-Type", "application/json")
      .requestBody(body)
      .ignoreContentType(true)
      .timeout(8000)
      .post()
      .body()
      .text();
    const json = JSON.parse(res);
    if (json.reply) replier.reply(json.reply);
  } catch (e) {
    replier.reply("컴냥이 서버랑 연결이 안 됐냥 😿\n" + e);
  }
}
