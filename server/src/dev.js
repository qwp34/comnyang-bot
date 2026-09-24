// 로컬 테스트용 미니 서버: npm run dev → POST http://localhost:3000/comnyang
import { createServer } from "node:http";
import { main } from "./index.js";

createServer((req, res) => {
  let body = "";
  req.on("data", (c) => (body += c));
  req.on("end", () => {
    const params = body ? JSON.parse(body) : {};
    res.setHeader("Content-Type", "application/json; charset=utf-8");
    main(params).then((out) => res.end(JSON.stringify(out)));
  });
}).listen(3000, () => console.log("컴냥 서버 대기 중 → http://localhost:3000"));
