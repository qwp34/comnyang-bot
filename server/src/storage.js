/**
 * 상태 파일(org.json, schedule.json) 저장소.
 * - 환경변수 NCP_ACCESS_KEY 가 있으면 NAVER Cloud Object Storage (S3 호환)
 * - 없으면 로컬 data/ 폴더 (개발용)
 * 행사 JSON(data/events/*)은 읽기 전용이라 항상 로컬(배포 zip에 포함).
 */
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = process.env.DATA_DIR || join(dirname(fileURLToPath(import.meta.url)), "..", "..", "data");
const USE_OS = !!process.env.NCP_ACCESS_KEY;
const BUCKET = process.env.NCP_BUCKET || "comnyang";
const ENDPOINT = process.env.NCP_ENDPOINT || "https://kr.object.ncloudstorage.com";

let s3 = null;
async function client() {
  if (s3) return s3;
  const { S3Client } = await import("@aws-sdk/client-s3");
  s3 = new S3Client({
    region: "kr-standard", endpoint: ENDPOINT, forcePathStyle: true,
    credentials: { accessKeyId: process.env.NCP_ACCESS_KEY, secretAccessKey: process.env.NCP_SECRET_KEY },
  });
  return s3;
}

// 같은 호출 안에서는 캐시 (Functions는 호출당 프로세스 재사용될 수 있어 TTL 짧게)
const cache = new Map();
const TTL = 3000;

export async function readState(name, fallback) {
  if (!USE_OS) {
    const p = join(ROOT, name);
    return existsSync(p) ? JSON.parse(readFileSync(p, "utf8")) : fallback;
  }
  const hit = cache.get(name);
  if (hit && Date.now() - hit.t < TTL) return hit.v;
  try {
    const { GetObjectCommand } = await import("@aws-sdk/client-s3");
    const res = await (await client()).send(new GetObjectCommand({ Bucket: BUCKET, Key: `state/${name}` }));
    const v = JSON.parse(await res.Body.transformToString());
    cache.set(name, { v, t: Date.now() });
    return v;
  } catch (e) {
    if (e.name === "NoSuchKey") return fallback;
    throw e;
  }
}

export async function writeState(name, value) {
  if (!USE_OS) { writeFileSync(join(ROOT, name), JSON.stringify(value, null, 2)); return; }
  const { PutObjectCommand } = await import("@aws-sdk/client-s3");
  await (await client()).send(new PutObjectCommand({ Bucket: BUCKET, Key: `state/${name}`, Body: JSON.stringify(value, null, 2), ContentType: "application/json" }));
  cache.set(name, { v: value, t: Date.now() });
}
