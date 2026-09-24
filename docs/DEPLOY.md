# 배포 가이드 — NAVER Cloud Platform 🐾

봇 폰 없이도 여기까지 하면 `curl` 로 컴냥이랑 대화할 수 있다. 크레딧은 거의 안 든다 (Functions 무료구간 + Object Storage 몇십 원).

```
봇 폰 ──HTTPS──▶ API Gateway ──▶ Cloud Functions (comnyang 액션)
                                      │ 행사 JSON: zip 안에 포함
                                      └─▶ Object Storage (버킷 comnyang / state/org.json, state/schedule.json)
```

## 0. 준비
- NCP 콘솔 로그인, 결제수단 등록돼 있어야 함 (웰컴 크레딧이 먼저 차감됨)
- 로컬: `cd server && npm install && npm run build` → `server/dist/comnyang.zip` (약 280KB, adm-zip으로 만들어 윈도우에서도 OK)
  - Windows는 PowerShell `Compress-Archive` 로 자동 압축됨 (zip 명령 불필요)

## 1. Object Storage (상태 저장)
1. 콘솔 → Storage → Object Storage → **버킷 생성**: 이름 `comnyang`, 공개 안 함
2. 마이페이지 → **인증키 관리** → API 인증키 생성 → Access Key / Secret Key 복사 (Secret은 이때만 보임)
3. (선택) 버킷에 `state/` 폴더 안 만들어도 됨. 첫 `/시작` 때 자동 생성.

## 2. Cloud Functions (서버)
1. 콘솔 → Compute → Cloud Functions → **패키지 생성**: `comnyang`
2. 패키지 안에 **액션 생성**
   - 이름 `bot`, 런타임 **nodejs:22**, VPC/Subnet은 위에서 만든 private 서브넷
   - 소스: **zip 업로드** → `comnyang.zip`, 진입점 `main`
   - 메모리 256MB, 타임아웃 10초면 충분
   - **기본 파라미터** (JSON):
     ```json
     {
       "NCP_ACCESS_KEY": "여기에 Access Key",
       "NCP_SECRET_KEY": "여기에 Secret Key",
       "NCP_BUCKET": "comnyang",
       "BOT_TOKEN": "아무 긴 비밀문자열 (봇 폰과 같게)"
     }
     ```
3. 액션 화면에서 **실행** 탭 → 파라미터 `{"action":"ping","token":"비밀문자열"}` → 결과 `{"ok":true,"storage":"object-storage"}` 나오면 성공
4. `{"text":"","token":"…"}` → "아직 준비가 안 됐다냥! 먼저 /시작 …" 나오면 완성

## 3. API Gateway (외부 URL)
Functions 액션은 밖에서 바로 못 부르고 API Gateway를 통해 부른다.
1. 콘솔 → Application Services → API Gateway → **API 생성**: `comnyang`
2. Resource `/comnyang` 추가 → Method **POST** 추가
   - 통합 타입: **Cloud Functions**, 위에서 만든 `comnyang/bot` 액션 선택
3. Stage 생성 (예: `v1`) → **배포**
4. Stage의 **Invoke URL** 복사 → `https://xxxx.apigw.ntruss.com/bot/v1/comnyang` 형태
5. **꼭 `?blocking=true&result=true` 붙이기** — 안 붙이면 결과 대신 `activationId`만 돌아옴 (비동기)
5. (권장) API Key 는 안 걸어도 됨 — BOT_TOKEN 이 그 역할. 대신 Stage 설정에서 **초당 호출 제한** 정도만.

## 4. curl 로 테스트 (봇 폰 대신)
```bash
URL="https://xxxx.apigw.ntruss.com/bot/v1/comnyang?blocking=true&result=true"
TOKEN="비밀문자열"
post() { curl -s -X POST "$URL" -H "Content-Type: application/json" -d "{\"token\":\"$TOKEN\",\"text\":\"$1\"}"; echo; }

post "시작 2027 시너지"
post "조직 학회장 홍길동"
post "조직 완료"
post "OT 2027-02-10, 409호"
post "일정"
post "1학기 개총 회의 안건"
curl -s -X POST "$URL" -H "Content-Type: application/json" -d "{\"token\":\"$TOKEN\",\"action\":\"reminder\",\"today\":\"2027-02-10\"}"
```
PowerShell은 curl 따옴표가 깨지니 이걸로:
```powershell
$URL = "https://xxxx.apigw.ntruss.com/bot/v1/comnyang?blocking=true&result=true"
function post($t) { $b='{"token":"비밀문자열","text":"'+$t+'"}'; Invoke-RestMethod -Method Post -Uri $URL -ContentType "application/json; charset=utf-8" -Body ([System.Text.Encoding]::UTF8.GetBytes($b)) }
post "1학기 개총"
```

## 5. 봇 폰 붙일 때 (나중에)
- `bot/comnyang.js` 의 `SERVER_URL` = Invoke URL, `BOT_TOKEN` = 같은 비밀문자열, `ROOM` = 단톡방 이름 그대로
- 메신저봇R 에 스크립트 등록 → 컴파일 → 방에서 `/` 쳐보기

## 6. 업데이트할 때
행사 JSON 고치거나 코드 바꾸면: `npm run build` → 액션 화면에서 zip 다시 업로드 → 끝. 상태(org/schedule)는 Object Storage에 있어서 안 날아감.

## 비용 감각
- Cloud Functions: 월 100만 호출 무료. 학생회 단톡방이면 0원.
- Object Storage: 파일 2개, 하루 몇십 번 읽기 → 월 몇십 원.
- API Gateway: 월 100만 호출까지 무료 구간.
→ 크레딧은 2단계(CLOVA Studio RAG) 때 쓰면 된다냥.
