# 손 모양 에셋 (왼손 운지 · 3D)

음 상세 시트에서 "이 음은 손이 이렇게 놓입니다"를 보여 주는 이미지와 3D 모델입니다.
원본은 `Cello_Edu_Hands_PNG.zip` · `Cello_Edu_Hands_GLB.zip` 두 패키지이고, 그 안의 `README.md`·`manifest.json`이 기준 문서입니다.
(조율 C2·G2·D3·A3, 현 길이 695mm, ½~IV 포지션의 닫힌 자세. 손 크기는 성인 평균 한 가지.)

> **라이선스 확인이 필요합니다.** 두 패키지의 `README.md`·`manifest.json` 어디에도 라이선스·저작자 표기 문구가 없습니다.
> 이 파일들은 `public/`에 들어 있어 배포한 사이트에서 누구나 내려받을 수 있으니, 공개 배포를 넓히기 전에 에셋을 만든 쪽의 사용 조건을 확인해 주세요.

## 구성

| 경로                                       | 내용                                                                | 개수   | 크기                   |
| ------------------------------------------ | ------------------------------------------------------------------- | ------ | ---------------------- |
| `public/hands/left/{id}.webp`              | 왼손 클로즈업, 투명 배경, 768×768                                   | 84     | 약 1.6MB               |
| `public/hands/both/{id}.webp`              | 양손 + 첼로, 1536×768                                               | 84     | 약 3.9MB               |
| `public/hands/right/{현}.webp`             | 오른손(활 잡기) 자세                                                | 4      | 약 0.1MB               |
| `public/hands/overview/{현}.webp`          | 첼로 전체 + 양손 자세                                               | 4      | 약 0.06MB              |
| `public/models/hands/{id}.glb`             | 3D 장면(첼로 + 양손 + 활 + 카메라 3개)                              | 84     | 약 92MB (파일당 1.1MB) |
| `src/data/hands/manifest.json`             | 음이름·MIDI·주파수·손가락 상태 목록 (**앱 번들에는 들어가지 않음**) | 84항목 | 44KB                   |
| `src/data/hands/assetVersion.generated.ts` | 파일 내용 해시 (자동 생성)                                          |        |                        |

(용량의 MB는 1024×1024바이트 기준입니다.)

`id`는 `{현}-{포지션}-{손가락}` 입니다. 예) `A-p1-2` = A현 1포지션 2번 손가락, `D-open-0` = D현 개방현.
같은 음이라도 운지는 여러 개일 수 있어(시 B3 = `A-half-2`, `A-p1-1`, `D-p4-3` …) 운지 기준으로 84개를 모두 만들었습니다.
시트는 `celloData`가 고른 "초급 추천 운지"의 에셋을 먼저 보여 주고, 같은 소리를 내는 나머지 운지는 칩으로 골라 볼 수 있게 합니다.

PNG는 WebP(품질 84, 투명도 무손실)로 바꿨습니다. 168장 + 8장이 48.5MB → 5.7MB로 줄었고 PSNR 36~40dB, 투명 가장자리 차이 0입니다.

`right/`·`overview/` 8장 중 A현 2장은 룰북 9장(손 모양 화면)이 "오른손 · 활"과 "전체" 시점의 사진으로 씁니다. 음 상세 시트에서는 따로 쓰지 않습니다(양손 그림 `both/`에 오른손과 활 자세가 이미 들어 있고, 3D 보기에서 같은 시점을 볼 수 있습니다). 나머지는 나중에 "연주 자세" 안내 화면 등에 쓸 수 있게 넣어 두었습니다.

## 음 상세 시트에서의 모습

지판의 음을 누르면 나오는 시트(`NoteSheet`)에 "손 모양" 패널(`HandPanel`)이 붙습니다.
패널은 음 이름·소리 듣기 바로 아래, 주파수 카드 위에 놓여서 작은 시트의 첫 화면에서도 보입니다.

| 상태        | 시트 높이  | 보이는 것                                                                                     |
| ----------- | ---------- | --------------------------------------------------------------------------------------------- |
| 작게 (기본) | 화면의 45% | 왼손 그림 · 누르는/떠 있는 손가락 · "크게 보기 · 다른 운지 N가지" 버튼                        |
| 크게        | 화면의 88% | 왼손/양손 그림 전환 · "3D로 보기" · "같은 소리를 내는 다른 운지" 칩                           |
| 크게 + 3D   | 화면의 88% | 보는 위치(왼손·오른손·전체) · 소리 나는 현 · 오른손·활 스위치 · 끌어서 돌리기, 두 손가락 확대 |

- 640px 이상의 넓은 화면에서는 크게 볼 때 그림을 왼쪽, 설명과 칩을 오른쪽에 둡니다.
- 시트 위쪽 핸들은 전처럼 시트를 **닫습니다**. 크게/작게는 패널의 버튼으로 바꾸고, 바꿀 때 시트가 맨 위로 돌아갑니다.
- 시트를 닫았다 열거나 다른 음을 누르면 고른 운지·그림 종류·3D 상태가 모두 처음(작게, 추천 운지, 왼손 그림)으로 돌아갑니다.
- 높이가 640px 이하인 작은 폰에서는 "크게 보기" 버튼이 시트 안에서 조금 아래로 스크롤해야 보입니다. 시트가 지판을 덮지 않도록 45%를 넘기지 않게 두었습니다.
- 3D 보기를 쓸 수 없거나(WebGL 없음, 모델·3D 조각을 못 받음) 그림을 못 받으면 안내 문구를 보여 주고 그림 보기로 돌아옵니다.

### "같은 소리를 내는 다른 운지" 칩이 꼭 필요한 이유

지판 마커를 눌러 닿는 추천 운지(`noteInfoAt`)로 쓰이는 에셋은 84개 중 **35개**뿐입니다.
나머지 49개는 같은 소리의 다른 운지로만 닿습니다. 예) C4의 추천은 A현 하프 포지션 3번이고, 칩으로 A현 1포지션 2번 · A현 2포지션 1번 · D현 4포지션 4번을 더 볼 수 있습니다.
음은 32개(MIDI 36~67)이고 한 음에 운지는 1~4개입니다. 개방현은 `placementsForMidi`에 들어 있지 않아 `handOptions`가 따로 합칩니다.

## 코드에서 쓰는 법

```ts
import {
  handAssetId,
  handImageUrl,
  handModelUrl,
  handOptions,
  handAltText,
  handPlaceLabel,
  handFingerSummary,
} from '../lib/hands';

const id = handAssetId(noteInfo); // 'A-p1-2'
handImageUrl('left', id); // '/hands/left/A-p1-2.webp?v=70164e5d'
handModelUrl(id); // '/models/hands/A-p1-2.glb?v=95ce4963'
handFingerSummary(2); // { pressing: '1번 검지·2번 중지', hovering: '3번 약지·4번 새끼' }
handPlaceLabel(noteInfo); // 'A현 1포지션 2번 손가락(중지) 자리'
handOptions(noteInfo); // 같은 소리를 내는 운지들. 첫 항목이 추천 운지(recommended: true)
```

주소 뒤의 `?v=`는 파일 내용 해시입니다. 파일을 바꿔 다시 만들면 값이 바뀌어 브라우저와 서비스 워커 캐시가 자동으로 새 파일을 받습니다.

## 에셋을 새로 받았을 때

```bash
# 압축을 푼 두 폴더를 지정 (GLB는 선택)
npm run hands:prepare -- --png ~/Downloads/Cello_Edu_Hands_PNG --glb ~/Downloads/Cello_Edu_Hands_GLB

npm run hands:check   # 파일 누락·크기·버전 해시 점검 (CI에서도 실행)
npm test              # 매니페스트 ↔ celloData 계약 테스트
```

변환은 이미지 176장을 WebP로 바꾸는 데 몇 분 걸립니다(`sharp`, 압축 효율 우선 설정).
결과(`public/hands`, `public/models/hands`, `src/data/hands`)를 그대로 커밋하면 됩니다.

## 테스트가 지키는 것

`src/lib/hands.test.ts` — 에셋 ↔ celloData 계약

- 매니페스트의 84개 id가 celloData의 (현 4 × 포지션 5 × 손가락 4 + 개방현 4)와 정확히 같다.
- 항목마다 반음 위치·MIDI·주파수·음 표기(국제·계이름·한글)·한글 이름·누르는/떠 있는 손가락이 celloData 규칙과 같고, 손끝 위치 오차가 0.5mm 이하다.
- 앱이 실제로 조회하는 모든 음(12개 음이름의 운지 후보, 지판 마커 44개·compact 32개)에 손 모양 에셋이 있다.
- 이미지·모델 파일이 실제로 있고, GLB 크기가 매니페스트와 같고, WebP 한 장이 모바일에서 가볍다(왼손 ≤ 60KB, 양손 ≤ 120KB).
- 같은 소리의 운지 후보(`handOptions`)는 음마다 1~4개이고 첫 항목이 추천 운지이며, 모두 합치면 84개 id 전체가 된다. 지판 마커가 직접 가리키는 에셋은 35개다.
- 한국어 조사: 문구에 "가/는"을 쓰므로 손가락 이름이 모두 받침 없는 글자로 끝나는지 확인한다.

`src/lib/handModels.test.ts` — GLB 84개의 헤더와 JSON 조각만 읽어(모델 전체를 해석하지 않고) 3D 보기가 기대는 구조를 확인합니다.

- 루트 `CelloFingering`의 id·현·포지션·손가락 정보와 `soundingString` 이름이 파일 이름과 일치한다.
- `LeftHand`·`RightHand`·`Bow`·`Strings`·`String_{현}`·`String_{현}_Sounding`과 카메라 3개(원근, 가로세로비 1)가 있다.
- `EXT_meshopt_compression`이 필수 확장으로 선언돼 있다.
- 소리 나는 현(`String_X_Sounding`)은 지금 누르는 현 하나뿐이다.

`src/features/note-sheet/*.test.tsx` — 시트 동작: 작게/크게 전환, 칩으로 그림 바꾸기, 양손 그림, 개방현, 그림 로딩 실패, 3D를 쓸 수 없을 때(WebGL 없음·3D 조각 로딩 실패) 그림으로 돌아오기.
`src/app/App.golden.test.tsx` — 앱 화면 DOM 스냅샷(이번 작업으로 바뀐 곳은 시트 안쪽뿐).

음 데이터(`celloData.ts`)를 고치면 계약 테스트가 바로 깨집니다. 에셋이 맞는지, 데이터가 맞는지 먼저 확인한 뒤 한쪽을 고치세요.

## 3D 보기 구현 메모

- **지연 로딩.** three.js는 `HandViewer3D`·`handScene.ts`에만 있고 `React.lazy`로 불러옵니다. 처음 화면 번들(약 182kB)에는 들어가지 않고, "3D로 보기"를 누르면 조각 하나(약 673kB, gzip 169kB)와 모델 1개(약 1.1MB)를 받습니다. 버튼의 "약 1.3MB"는 이 합계이고 `HAND_3D_DOWNLOAD_MB`(`src/lib/hands.ts`)가 정합니다. three 버전을 올리면 이 숫자와 `vite.config.ts`의 `chunkSizeWarningLimit`을 같이 확인하세요.
- **조각을 못 받았을 때 다시 받기.** `React.lazy`는 한 번 실패하면 그 실패를 계속 들고 있어서 연결이 돌아와도 같은 실패만 되풀이합니다. 그래서 실패를 잡으면(`ViewerBoundary`) lazy 컴포넌트를 새로 만들어 두고, 다음에 "3D로 보기"를 누르면 다시 받습니다(`HandPanel.retry.test.tsx`가 지킴, 크롬에서 연결을 끊었다 되살려 확인). 브라우저가 실패한 모듈 요청을 새로고침 전까지 기억하는 경우에는 새로고침이 필요합니다. 버튼에 손을 올리거나 포커스하면 미리 받아 두는데, 이 미리 받기가 실패해도 조용히 넘기고 누를 때 다시 시도합니다.
- **meshopt 압축(EXT_meshopt_compression)** 이라 `GLTFLoader.setMeshoptDecoder(MeshoptDecoder)`가 꼭 필요합니다. 없으면 열리지 않습니다. 모델은 `fetch`로 직접 받아 `parseAsync`에 넘기므로 화면을 떠나면 요청을 멈출 수 있고, 서비스 워커 캐시도 그대로 탑니다.
- **시점.** GLB 안의 `Cam_LeftHand`·`Cam_RightHand`·`Cam_Overview`의 위치와 시야각을 그대로 쓰고(바라보는 점은 카메라 축 위에서 손·활 또는 첼로 전체의 거리에 맞춤), 캔버스가 세로로 길어지면 세로 시야각을 넓혀 맞춥니다. 끌어서 돌리기·두 손가락 확대는 되고 이동(pan)은 막았습니다.
- **소리 나는 현 표시.** 누르는 현은 세 토막(`String_X` 지판~손끝, `String_X_Sounding` 손끝~브릿지의 금빛 재질, `String_X_After` 브릿지 뒤)으로 나뉘어 있습니다. `_Sounding`을 숨기면 현이 끊겨 보이므로, 끌 때는 그 메시의 재질을 `String_X`의 재질로 바꾸고 켤 때 되돌립니다.
- **오른손·활 표시.** `RightHand`·`RightHand_Nails`·`Bow` 노드의 `visible`을 켜고 끕니다.
- **그리기는 필요할 때만.** 회전·크기 변경·스위치를 누를 때만 그리고(감쇠 애니메이션 없음) 가만히 있으면 GPU를 쓰지 않습니다. 픽셀 비율은 최대 2, 환경광은 three의 `RoomEnvironment` + ACES 톤매핑입니다.
- **정리.** 운지를 바꾸거나 3D를 닫으면 지오메트리·재질·텍스처·환경맵과 WebGL 컨텍스트까지 반납합니다. 운지 칩 18번 전환 + 3D↔그림 10번 왕복 뒤에도 캔버스는 1개(닫으면 0개)였고 "Too many active WebGL contexts" 경고도 없었습니다.
- Windows 기본 "3D 뷰어"는 meshopt를 지원하지 않아 GLB가 열리지 않습니다. 미리 보려면 https://gltf-viewer.donmccurdy.com 에 끌어다 놓으세요.
- 엄격한 CSP로 배포한 사이트에서 손이 흰색으로만 보이면 three.js 기본 이미지 로더 대신 `TextureLoader`를 쓰도록 바꿉니다(패키지 README의 안내).
- 노드 이름: `LeftHand`, `RightHand`, `Bow`, `Strings`(`String_{현}_Sounding`은 소리 나는 구간 표시), 카메라 `Cam_LeftHand` / `Cam_RightHand` / `Cam_Overview`.

## 브라우저에서 확인하는 방법

CI는 jsdom(WebGL 없음)이라 3D가 실제로 그려지는지는 브라우저로 봐야 합니다. `npm run build`로 만든 `dist/`를 띄워 확인합니다.

- 화면 크기: 360×780, 390×844, 1280×800, 밝은 테마. 작게(시트 45%)에서 손 그림과 "크게 보기" 버튼이 시트 안에 보이는지.
- 3D: 왼손·오른손·전체 시점이 모두 그려지는지, "소리 나는 현"을 끄면 금빛 현만 회색으로 바뀌는지.
- 오프라인: 한 번 본 음은 그림·3D가 열리고, 본 적 없는 음은 안내 문구가 나오는지.
- GPU가 없는 서버에서는 Chrome을 `--use-angle=swiftshader --enable-unsafe-swiftshader --ignore-gpu-blocklist`로 띄우면 WebGL이 소프트웨어로 돕니다. 이때 콘솔의 "GPU stall due to ReadPixels" 경고는 브라우저 내부(소프트웨어 합성)에서 나는 것이며, 앱 코드는 `readPixels`를 부르지 않습니다.

## 저장소 용량과 모델 파일 옮기기

GLB 84개(92MB)가 저장소에 들어가 `git clone`이 그만큼 무거워지고, Vercel 배포물도 그만큼 커집니다(손 모양 에셋 합계 약 98MB). 파일 대부분(약 500KB)은 모든 GLB에 똑같이 들어 있는 텍스처입니다.
나중에 부담되면 모델 파일만 저장소 밖(Vercel Blob, CDN 등)으로 옮길 수 있습니다.

1. `public/models/hands/`의 GLB를 올린다.
2. 배포 환경변수 `VITE_HANDS_GLB_BASE=https://…/cello-hands`를 정한다. (`{base}/{id}.glb?v=…`로 요청합니다.)
3. 저장소에서 `public/models/hands/`를 지우고 `hands:check`의 모델 검사를 건너뛰도록 스크립트를 조정한다.

다른 출처로 옮기면 서비스 워커는 그 요청을 건드리지 않으므로(같은 출처만 캐시) 오프라인 3D는 되지 않습니다.
이미지(WebP 5.7MB)는 계속 저장소에 두어도 부담이 없습니다.

## 서비스 워커 캐시

`public/sw.js`가 처음 본 것을 한 번 받아 두고 이후엔 캐시에서 씁니다.

- `/hands/*` 이미지: 최대 240개 (`jipan-on-hand-images-v1`)
- `/models/hands/*` 모델: 최대 16개 (`jipan-on-hand-models-v1`)
- `/assets/HandViewer3D-*.js` 3D 조각: 다른 해시 파일과 같이 `jipan-on-assets-v2`(캐시 우선)

개수 상한을 넘으면 오래된 것부터 지웁니다. 한 번 3D까지 열어 본 음은 오프라인에서도 그림과 3D가 열립니다.
3D를 한 번도 연 적 없는 기기가 오프라인이면 "3D 보기를 불러오지 못했어요" 안내가 나오고 그림은 그대로 보입니다.
