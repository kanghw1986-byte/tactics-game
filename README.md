# 택틱스 교실 게임 V8.3

## 실시간 통신 최적화
- 이동, 판정, 화면 보간, 50ms 갱신 설정을 유지합니다. 서버는 바뀐 값을 한 번 계산해 같은 방의 V8.3 브라우저에 공유합니다. 전체 상태는 100회마다, 새 접속과 재동기화가 필요할 때 다시 보냅니다.
- 교사와 학생 화면, 서버, public/shared/state-wire.js, public/broadcast-feed.js를 함께 반영하세요. 구형 접속도 지원합니다. 업데이트 후에는 모든 기기에서 Ctrl+Shift+R로 새로고침하면 새 방식을 사용합니다.
- 실험 결과와 재측정 방법은 [통신 비교](TRAFFIC.md)를 참고하세요.

## TV 중계와 시상식
- 교사 화면에서 방을 만든 후 📺 중계 모드(B)를 선택하세요. 확장 디스플레이는 중계 새 창을 TV로 옮기고 F 키로 전체 화면을 켭니다. 교사 관리 창은 계속 열어 두세요. 팝업이 차단되면 같은 창에서 열립니다.
- 중계 창에서 V는 2D와 3D 전환, A는 대결 자동 확대 켜기와 끄기, P는 실제 경기 일시정지와 재개, B는 닫기입니다. 지연 중에는 P를 누른 결과가 늦게 표시됩니다. 작전 회의 건너뛰기, 수동 종료는 교사 관리 화면에서 합니다.
- 기본 5초 지연입니다. 실시간, 3초, 5초, 10초를 선택할 수 있습니다. 중계 화면에서 양 팀 위치가 보이므로 경기 중인 학생은 TV를 보지 않게 해 주세요. 관리 화면에는 실시간 경기 내용이 나오므로 TV에는 중계 창만 보여 주세요.
- 종료 시 승리팀 전체 또는 무승부 양 팀이 12초간 시상대에 나옵니다. 음악은 교사 화면의 설정을 따릅니다. 기록 보기로 건너뛰거나 다시 볼 수 있습니다. 시상식까지 마친 뒤 대기실로 돌아가세요. WebGL 2를 사용할 수 없으면 2D로 표시합니다.
- 시상식만 확인하려면 서버에서 /ceremony-preview.html 을 여세요. 학생 이름은 예시입니다.
- 배포할 때 public/broadcast-feed.js, broadcast.html, broadcast.css, broadcast.js, ceremony.js, ceremony-preview.html 및 변경한 서버와 공용 파일을 함께 반영하세요. 시상식 단독 미리보기 파일은 별도로 배포할 필요가 없습니다.

## 경기 중 새 조작
- 1인칭 시점에서 [ 키로 마우스 감도를 낮추고 ] 키로 높입니다. 기본 100%, 범위 20~250%, 한 번에 10%p씩 조절하며 브라우저에 저장합니다.
- C 키로 내 카드와 피할 상대를 확인하고 다시 눌러 가립니다. 화면 위 노란 테두리가 내 자리입니다.
- 팀원 이름과 카드를 상단에 표시합니다. ✓는 생존, ×와 취소선은 아웃입니다.
- 작전 회의, 경기, 마지막 30초에 맞춰 108, 158, 174 BPM으로 음악이 전환됩니다.
- 추가 가상 접속 시험은 node test/maps25.test.js 로 실행합니다.

## 업데이트 후 먼저 확인할 것
1. 기존 GitHub 저장소에 압축을 푼 폴더 안의 내용을 올립니다. 새 public/classroom.js와 변경된 package.json, package-lock.json을 꼭 포함하세요. 서버와 학생 화면을 함께 업데이트해야 합니다.
2. Render에서 배포가 끝나면 학생용 주소를 열고 Ctrl+Shift+R로 새로고침하세요. 입장 전과 대기실 꾸미기에서 경기용 3D 모델을 드래그해 돌리고 확대해 보세요. 팀 색상 미리보기는 실제 배정을 변경하지 않습니다. 로딩 중이거나 WebGL을 사용할 수 없을 때는 2D로 표시됩니다.
3. 교사용 화면에서 방을 만들고 QR 또는 방 코드를 공유하세요. QR은 학생 기기에서도 열리는 배포 주소에서 만드세요. 봇 4명을 추가하고 시작해 일시정지, 재개, 종료 순서로 확인하세요.
4. 대기실에서 접속이 끊긴 자리는 30초간 유지합니다. 같은 브라우저에서 재접속하세요. 미접속 정리를 누르면 그 자리가 삭제됩니다. 팀 균형 조정은 인원수와 누적 점수를 고려합니다.
5. 개인 점수는 잡기 1회당 3점, 생존 1점입니다. 최고점 중 잡기 기록이 있는 학생이 공동 MVP가 될 수 있습니다. 누적 기록은 같은 방에서 같은 참가자로 남아 있는 동안 유지됩니다.

## 서버 재시작과 저장
기본 설정에서는 별도의 데이터베이스가 필요 없습니다. 서버가 재시작되면 방과 기록이 사라집니다. 재접속은 기존 방이 남아 있을 때 가능합니다.

복구가 필요할 때만 전용 PostgreSQL 연결 문자열을 Render의 환경 변수 TACTICS_DATABASE_URL에 등록하세요. GitHub에는 올리지 마세요. 테이블 생성 권한이 필요하며 잘못된 연결 설정은 서버 시작을 막을 수 있습니다. 별도 서비스 비용과 보존 기간은 사용 전 확인하세요. 교사용 대기실에서 DB 연결 표시를 확인하세요.

약 5초마다 참가자 이름과 재접속 토큰, 경기 상태를 저장하므로 별명을 쓰고 DB 접근을 제한하세요. 채팅과 로그는 복구하지 않습니다. 마지막 활동이 3시간 이내인 방을 불러오며 진행 중이던 경기는 일시정지 상태로 엽니다. 수업 전 시험 방에서 재시작 후 복구를 확인하세요. 실제 Render DB 연동과 학교 크롬북 동시 접속은 아직 검증하지 않았습니다.
## GitHub와 Render
1. 기존 저장소의 새 브랜치에서 이 폴더 **안의 파일과 폴더**를 저장소 최상위에 복사합니다. package.json, server.js, public, test가 나란히 있어야 합니다. public/art의 PNG 6개와 runners.json을 빠뜨리지 마세요. node_modules는 올리지 않습니다.
2. 기존 Render Web Service에서 빌드 명령은 `npm ci`, 시작 명령은 `npm start`입니다. Node 20 이상을 사용합니다. PORT는 서버가 환경 변수에서 읽습니다.
3. 자동 배포를 사용 중이면 연결된 브랜치에 반영하는 시점에 서버가 재시작될 수 있습니다. 수업을 마친 뒤 반영하세요. 기본 설정에서는 방과 경기 상태를 서버 메모리에 보관합니다. 인스턴스는 1개로 유지하세요.
4. 배포 후 교사용 주소는 기존 도메인의 /teacher, 학생용 주소는 / 입니다. 이전 화면이 보이면 새로고침합니다. 첫 실행 시 3D용 데이터가 기기당 약 15MB 내려갑니다. 수업 전에 미리 열어 두세요.

## 로컬 실행
Node.js 20 이상이 있는 컴퓨터에서 이 폴더를 터미널로 열고 `npm ci` 후 `npm start`를 실행합니다. http://localhost:3000/teacher 에서 방을 만들고 http://localhost:3000/ 에서 입장합니다. 테스트는 개발 의존성을 설치한 상태에서 `npm test`로 실행합니다.

## 수업 진행
- 운동장, 체육관, 축구 경기장, 배구 경기장, 학교 건물 내부, 학교 숲을 선택할 수 있습니다. 20~25명은 '크게'부터 시도하세요. 학교 내부는 한 층의 교실 네 곳과 중앙 복도로 구성했습니다. 책상과 쓰러진 통나무는 점프로 넘을 수 있습니다.
- 방 코드를 공유하고 학생들이 이름과 외형을 고릅니다. 3D에서는 팀 구분을 위해 상의 바탕색을 파랑 또는 빨강으로 고정하고 선택한 색은 장식에 사용합니다. 교사 지도는 2D입니다.
- 팀을 정리하고 카드를 미리 나누거나 바로 시작합니다. 연습은 봇 +4 버튼을 사용하세요. 교사 화면에 카드가 보일 수 있으니 교실에 띄울 때는 카드 숨기기를 확인하세요.
- WASD 이동, Shift 달리기, Space 점프, J 또는 왼쪽 클릭 잡기, K 또는 오른쪽 클릭 스킬, V 시점 전환. 플레이 화면을 클릭하면 마우스로 둘러볼 수 있고 Esc로 풀 수 있습니다. 마우스 잠금이 차단된 경우 드래그 또는 Q/E를 사용하세요.
- 보통 달리기로 체력이 소진되면 걷기 속도가 80%로 낮아지며 30% 회복 후 다시 달릴 수 있습니다. 능력과 스킬, 위험 구역 상태에 따라 달라집니다. 스킬 첫 사용은 경기 시작 30초 후입니다.
- 학생 화면에서 음악, 효과음, 화질을 따로 설정합니다. 처음에는 자동 화질이며 느리면 절전 또는 V로 2D를 사용하세요. WebGL 2가 필요합니다. 브라우저가 오디오를 막으면 페이지를 클릭하고 음악 버튼을 확인하세요.
- 배경음악은 작전 회의, 경기, 마지막 30초에 따라 바뀝니다. 효과음은 자기 캐릭터의 이동과 착지에만 적용됩니다. 학교 내부는 단단한 복도, 체육관은 마룻바닥, 배구장은 실내 코트, 축구장은 잔디, 운동장은 흙, 숲은 낙엽 소리입니다. 교사 화면에서도 음악이 나오므로 교실 스피커와 학생 기기 중 한쪽 음악만 켜는 것을 권장합니다.

## 리소스
- Quaternius Universal Base Characters, Universal Animation Library (CC0 1.0). 원본 출처 https://github.com/Dallolz/moorfall-assets 및 https://quaternius.com/packs/universalbasecharacters.html . 두 인체 모델과 조깅 동작을 변환하고 체형과 유니폼을 조정했습니다.
- Three.js는 npm으로 설치하며 MIT 라이선스입니다. 아래에 고지문을 첨부합니다.
- 지면, 나뭇잎 및 수피는 V6.1에서 사용한 AI 생성 질감입니다. 음악과 효과음은 Web Audio로 합성합니다.
The MIT License

Copyright © 2010-2026 three.js authors

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in
all copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN
THE SOFTWARE.

