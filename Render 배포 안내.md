**V10.0** · A형 선수와 여섯 경기장. 게임 주소 뒤에 /tour.html 을 붙이면 맵을 둘러볼 수 있고 /gallery.html 에서 꾸미기 항목을 비교할 수 있습니다.

# 🌐 Render 무료 서버로 배포하기

인터넷 주소(예: `https://tactics-game.onrender.com`)가 생겨서, 학교 와이파이 설정과 상관없이 학생들이 접속할 수 있어요.
처음 한 번만 20~30분 정도 걸려요. 그다음부터는 주소만 열면 돼요.

---

## 1단계. GitHub에 코드 올리기
Render는 GitHub에 올린 코드를 가져가서 실행해요.

1. https://github.com 에 가입하고 로그인하세요. (무료)
2. 오른쪽 위 **[+] → New repository**를 누르세요.
   - Repository name: `tactics-game`
   - **Public**을 고르세요. Private도 되지만 Render 연결 과정이 한 단계 늘어나요.
   - [Create repository]를 누르세요.
3. 만들어진 페이지에서 **"uploading an existing file"** 링크를 누르세요.
4. **`깃허브에 올릴 파일`** 폴더를 열고, 안에 있는 **파일과 폴더 전부**를 끌어다 놓으세요.
   - `public`, `test` 폴더도 꼭 함께 끌어다 놓으세요.
   - 폴더 자체가 아니라 폴더 **안의 내용**을 끌어다 놓아야 해요. 그래야 `package.json`이 맨 위에 와요.
5. 아래 **[Commit changes]**를 누르세요.
6. 저장소 첫 화면에 `package.json`, `server.js`, `public` 폴더가 보이면 성공이에요.

## 2단계. Render에서 서버 만들기
1. https://render.com 에 가서 **[Get Started]** → **GitHub로 로그인**하세요. (무료, 카드 등록 없음)
2. 대시보드에서 **[+ New] → Web Service**를 누르세요.
3. GitHub 저장소 목록에서 `tactics-game` 옆의 **[Connect]**를 누르세요.
   - 목록에 없으면 "Configure GitHub" 같은 링크로 Render가 저장소를 볼 수 있게 허용해 주세요.
4. 설정을 아래처럼 맞추세요.

| 항목 | 값 |
|---|---|
| Name | `tactics-game` (주소에 들어가는 이름이라 원하는 영어로 바꿔도 돼요) |
| Language / Runtime | **Node** |
| Branch | `main` |
| Build Command | `npm install --omit=dev` |
| Start Command | `node server.js` |
| Instance Type | **Free** |

5. 맨 아래 **[Deploy Web Service]**를 누르세요.
6. 로그 화면에 `택틱스 게임 서버가 켜졌어요!`가 나오고, 위쪽에 **Live** 표시가 뜨면 완성이에요. (2~5분)
7. 왼쪽 위에 나오는 주소(예: `https://tactics-game-xxxx.onrender.com`)가 우리 게임 주소예요.

## 3단계. 수업할 때
- **선생님 화면**: `https://내주소.onrender.com/teacher`
- **학생 접속 주소**: `https://내주소.onrender.com` (교사 화면 위쪽에 그대로 표시돼요)
- ⚠️ **수업 시작 2~3분 전에 선생님 화면을 먼저 열어 두세요.**
  무료 서버는 15분 동안 아무도 안 쓰면 잠들고, 다시 깨어나는 데 1분 정도 걸려요.
- 학생들이 주소를 치기 어려우면 단축 주소나 QR 코드를 만들어 칠판에 붙여 두면 편해요.

## 알아 두면 좋은 점
- **서버가 잠들거나 다시 시작되면 방이 사라져요.** 경기 기록은 저장되지 않아요. 수업 중에는 학생들이 접속해 있어서 잠들지 않아요.
- 주소와 방 코드를 아는 사람은 누구나 들어올 수 있어요.
  - 방 코드는 수업 시간에만 알려 주세요.
  - 이름은 **이름만** 또는 **번호**로 쓰게 하면 개인정보 걱정이 줄어요.
  - 이상한 사람이 들어오면 교사 화면의 ✕로 내보내면 돼요.
- 무료 서버라 30명 정도 한 반 규모는 괜찮지만, 여러 반이 동시에 쓰면 느려질 수 있어요.

## 코드를 고친 뒤 다시 배포하기
GitHub 저장소에서 바뀐 파일을 다시 끌어다 놓고 [Commit changes]를 누르면, Render가 알아서 새 버전으로 다시 배포해요. (2~5분)

## 문제가 생기면
| 증상 | 해결 |
|---|---|
| 배포 로그에 `Cannot find module` | 1단계 4번에서 `public` 폴더가 빠졌거나, 파일이 폴더 안에 한 겹 더 들어갔는지 확인하세요. |
| 주소를 열면 한참 로딩만 됨 | 서버가 잠에서 깨는 중이에요. 1분 정도 기다리세요. |
| 학생이 들어왔다 나갔다 함 | 학교 와이파이가 불안정할 때 생겨요. 새로고침하면 같은 사람으로 다시 들어와요. |
