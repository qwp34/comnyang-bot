# 컴냥봇 🐱 — 컴퓨터공학부 학생회 인수인계 비서

카카오톡 **단톡방**에서 `/컴냥 OT` 처럼 물어보면 준비물·예산·일정·인수인계 메모를 알려주는 봇.
"작년에 종이컵 몇 개 샀어?" 같은 자연어 질문은 NAVER Cloud(HyperCLOVA X + RAG)가 답한다.

## 구조

```
comnyang-bot/
├── bot/        # 메신저봇R 스크립트 (JS) — 폰에서 도는 얇은 배달부
├── server/     # NAVER Cloud Functions 핸들러 (Node) — 명령어·데이터·AI
├── data/       # 행사 템플릿 JSON (OT, 개강총회, 새터, 엠티, 감사 …)
└── docs/       # 인수인계 원본 문서 (RAG 재료)
```

## 동작 흐름

```
단톡방 메시지 ─▶ 봇 폰 알림 ─▶ 메신저봇R(bot/) ─▶ Cloud Functions(server/)
                                                       ├─ /명령어 → data/*.json
                                                       └─ 자연어 → CLOVA Studio (RAG)
단톡방 답장 ◀─ 알림 답장 ◀─────────────────────────────┘
```

## 명령어 (1단계)

| 명령 | 설명 |
|---|---|
| `/컴냥` | 도움말 |
| `/컴냥 행사` | 등록된 행사 목록 |
| `/컴냥 OT` | 행사 상세 (준비물·예산·담당·메모) |
| `/컴냥 일정` | 다가오는 일정 D-day |
| `/컴냥 일정 추가 개강총회 2027-03-05` | 일정 등록 |
| `/컴냥 인수인계 감사` | 해당 행사 인수인계 메모 |

## 시작하기

### 1. 데이터 채우기
`data/events/*.json` 에 행사 하나당 파일 하나. `data/events/ot.json` 참고.

### 2. 서버 (NAVER Cloud Functions)
```bash
cd server
npm install
npm run dev      # 로컬 테스트: http://localhost:3000
```
`.env.example` 을 `.env` 로 복사해서 CLOVA Studio 키 입력.

### 3. 봇 폰 (메신저봇R)
- 안드로이드 공기계 + 봇 전용 카카오 계정
- 메신저봇R 설치 → 알림 접근 권한 허용 → 배터리 최적화 해제
- `bot/comnyang.js` 를 스크립트로 등록, `SERVER_URL` 수정
- 봇 계정을 학생회 단톡방에 초대

## 로드맵
- [x] 레포 생성
- [ ] 1단계: 명령어 봇 (data JSON 기반)
- [ ] 2단계: 인수인계 문서 RAG (CLOVA Studio 임베딩 + HyperCLOVA X)
- [ ] 3단계: 영수증 OCR → 정산 자동화, 학과 공지 크롤링

## 주의
- 메신저봇R 방식은 카카오 공식 API가 아님. 봇 계정 제재 가능성 0 아님.
- 예산·회의록 등 실제 데이터가 들어가므로 레포는 private 유지.
