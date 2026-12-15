# 택틱스 교실 게임 V7

V6.1의 캐릭터와 재질을 기존 택틱스 멀티플레이 서버에 연결한 버전입니다. HTML을 단독으로 열면 방을 만들 수 없습니다.

## GitHub와 Render
1. 기존 저장소의 새 브랜치에서 이 폴더 **안의 파일과 폴더**를 저장소 최상위에 복사합니다. package.json, server.js, public, test가 나란히 있어야 합니다. public/art의 PNG 6개와 runners.json을 빠뜨리지 마세요. node_modules는 올리지 않습니다.
2. 기존 Render Web Service에서 빌드 명령은 `npm ci`, 시작 명령은 `npm start`입니다. Node 20 이상을 사용합니다. PORT는 서버가 환경 변수에서 읽습니다.
3. 자동 배포를 사용 중이면 연결된 브랜치에 반영하는 시점에 서버가 재시작될 수 있습니다. 수업을 마친 뒤 반영하세요. 이 버전도 방과 경기 상태를 서버 메모리에 보관합니다. 인스턴스는 1개로 유지하세요.
4. 배포 후 교사용 주소는 기존 도메인의 /teacher, 학생용 주소는 / 입니다. 이전 화면이 보이면 새로고침합니다. 첫 실행 시 3D용 데이터가 기기당 약 15MB 내려갑니다. 수업 전에 미리 열어 두세요.

## 로컬 실행
Node.js 20 이상이 있는 컴퓨터에서 이 폴더를 터미널로 열고 `npm ci` 후 `npm start`를 실행합니다. http://localhost:3000/teacher 에서 방을 만들고 http://localhost:3000/ 에서 입장합니다. 테스트는 개발 의존성을 설치한 상태에서 `npm test`로 실행합니다.

## 수업 진행
- 운동장, 체육관, 축구 경기장, 배구 경기장, 학교 건물 내부, 학교 숲을 선택할 수 있습니다. 20~25명은 '크게'부터 시도하세요. 학교 내부는 한 층의 교실 네 곳과 중앙 복도로 구성했습니다. 책상과 쓰러진 통나무는 점프로 넘을 수 있습니다.
- 방 코드를 공유하고 학생들이 이름과 외형을 고릅니다. 3D에서는 팀 구분을 위해 상의 바탕색을 파랑 또는 빨강으로 고정하고 선택한 색은 장식에 사용합니다. 꾸미기 미리보기와 교사 지도는 2D입니다.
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
