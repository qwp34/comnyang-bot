/**
 * NAVER Cloud Functions 배포 패키지 만들기
 *   npm run build  →  dist/comnyang.zip
 * Functions(Node.js 런타임)는 CommonJS `exports.main` 을 찾으므로 esbuild로 한 파일에 번들한다.
 * 행사 JSON(data/)은 zip에 같이 넣고, 상태(org/schedule)는 Object Storage.
 * zip은 adm-zip으로 만들어 OS 상관없이 "/" 경로 (윈도우 Compress-Archive는 \ 경로라 Functions가 못 품).
 */
import { build } from "esbuild";
import { mkdirSync, cpSync, rmSync, writeFileSync } from "node:fs";
import AdmZip from "adm-zip";

rmSync("dist", { recursive: true, force: true });
mkdirSync("dist/pkg", { recursive: true });

await build({
  entryPoints: ["src/index.js"], bundle: true, platform: "node", format: "cjs", target: "node18",
  outfile: "dist/pkg/index.js",
  define: { "import.meta.url": "__importMetaUrl" },
  banner: { js: "// comnyang-bot — built " + new Date().toISOString() + "\nconst __importMetaUrl = require('url').pathToFileURL(__filename).href;\nprocess.env.DATA_DIR = process.env.DATA_DIR || require('path').join(__dirname, 'data');" },
  footer: { js: "\nexports.main = main;" },
});
// 행사 JSON을 번들 옆 data/ 에 복사 (상태 파일 org/schedule 은 Object Storage 라서 제외)
cpSync("../data", "dist/pkg/data", { recursive: true, filter: (p) => !/org\.json$|schedule\.json$/.test(p) });
writeFileSync("dist/pkg/package.json", JSON.stringify({ name: "comnyang", main: "index.js" }));

const zip = new AdmZip();
zip.addLocalFolder("dist/pkg");
zip.writeZip("dist/comnyang.zip");
console.log("→ dist/comnyang.zip (Functions 액션 소스로 업로드. 진입 함수: main)");
