# ICT사업본부 실적관리 (공유 서버 버전)

여러 명이 접속해 같은 데이터를 수정·저장하는 웹앱. 외부 패키지 없이 Node.js 18+ 만 필요합니다.

## 로컬 실행
```
APP_PASSWORD=원하는비밀번호 node server.js
# → http://localhost:3000   (이름 = 본인 이름, 비밀번호 = APP_PASSWORD)
```
- 로그인 창의 **이름**은 저장 이력의 "저장한 사람"으로 기록됩니다. 비밀번호는 모두 같은 공용 값입니다.
- 두 사람이 겹쳐 저장하면 나중에 저장하는 사람에게 경고가 뜨고, 이력에서 언제든 되돌릴 수 있습니다.

## 환경변수
| 이름 | 설명 | 기본값 |
|---|---|---|
| `APP_PASSWORD` | 공용 접속 비밀번호 (**꼭 설정**. 비우면 누구나 접속) | 없음 |
| `DATA_DIR` | 저장 이력 폴더 | `./data` |
| `PORT` | 포트 | `3000` |

## 배포 (Render 예시)
1. 이 폴더를 GitHub **private** 저장소에 push
2. Render → New → Web Service → 저장소 선택, Runtime `Docker` (또는 Node, Start Command `node server.js`)
3. Environment: `APP_PASSWORD` 추가, `DATA_DIR=/data`
4. **Disk(유료)를 추가해 `/data`에 마운트** — 없으면 재배포/재시작 때 저장 이력이 사라집니다 (무료 플랜은 디스크 없음)
5. 발급된 https 주소를 공유

사내 서버에서는 `node server.js` 를 pm2/systemd 로 상시 실행하고, `data/` 폴더를 정기 백업하세요.

## 구성
- `public/index.html` 화면 전체 (기능은 기존과 동일, 저장만 서버로)
- `server.js` 저장 API + 로그인
