# 손 모양 에셋 (왼손 운지 · 3D)

음 상세 시트에서 "이 음은 손이 이렇게 놓입니다"를 보여 주는 이미지와 3D 모델입니다.
원본은 `Cello_Edu_Hands_PNG.zip` · `Cello_Edu_Hands_GLB.zip` 두 패키지이고, 그 안의 `README.md`·`manifest.json`이 기준 문서입니다.
(조율 C2·G2·D3·A3, 현 길이 695mm, ½~IV 포지션의 닫힌 자세. 손 크기는 성인 평균 한 가지.)

## 구성

| 경로                                       | 내용                                                                | 개수   | 크기                   |
| ------------------------------------------ | ------------------------------------------------------------------- | ------ | ---------------------- |
| `public/hands/left/{id}.webp`              | 왼손 클로즈업, 투명 배경, 768×768                                   | 84     | 약 1.6MB               |
| `public/hands/both/{id}.webp`              | 양손 + 첼로, 1536×768                                               | 84     | 약 3.9MB               |
| `public/hands/right/{현}.webp`             | 오른손(활 잡기) 자세                                                | 4      | 약 0.1MB               |
| `public/hands/overview/{현}.webp`          | 첼로 전체 + 양손 자세                                               | 4      | 약 0.1MB               |
| `public/models/hands/{id}.glb`             | 3D 장면(첼로 + 양손 + 활 + 카메라 3개)                              | 84     | 약 92MB (파일당 1.1MB) |
| `src/data/hands/manifest.json`             | 음이름·MIDI·주파수·손가락 상태 목록 (**앱 번들에는 들어가지 않음**) | 84항목 | 44KB                   |
| `src/data/hands/assetVersion.generated.ts` | 파일 내용 해시 (자동 생성)                                          |        |                        |

(용량의 MB는 1024×1024바이트 기준입니다.)

`id`는 `{현}-{포지션}-{손가락}` 입니다. 예) `A-p1-2` = A현 1포지션 2번 손가락, `D-open-0` = D현 개방현.
같은 음이라도 운지는 여러 개일 수 있어(시 B3 = `A-half-2`, `A-p1-1`, `D-p4-3` …) 운지 기준으로 84개를 모두 만들었습니다.
화면에서는 `celloData`가 고른 "초급 추천 운지"의 id로 파일을 찾습니다.

PNG는 WebP(품질 84, 투명도 무손실)로 바꿨습니다. 168장 + 8장이 48.5MB → 5.7MB로 줄었고 PSNR 36~40dB, 투명 가장자리 차이 0입니다.

## 코드에서 쓰는 법

```ts
import { handAssetId, handImageUrl, handModelUrl, handAltText, handFingerStates } from '../lib/hands';

const id = handAssetId(noteInfo); // 'A-p1-2'
handImageUrl('left', id); // '/hands/left/A-p1-2.webp?v=70164e5d'
handModelUrl(id); // '/models/hands/A-p1-2.glb?v=95ce4963'
handFingerStates(2); // { pressing: [1, 2], hovering: [3, 4] }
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

## 계약 테스트가 지키는 것 (`src/lib/hands.test.ts`)

- 매니페스트의 84개 id가 celloData의 (현 4 × 포지션 5 × 손가락 4 + 개방현 4)와 정확히 같다.
- 항목마다 반음 위치·MIDI·주파수·음 표기(국제·계이름·한글)·한글 이름·누르는/떠 있는 손가락이 celloData 규칙과 같다.
- 앱이 실제로 조회하는 모든 음(12개 음이름의 운지 후보, 지판 마커 44개·compact 32개)에 손 모양 에셋이 있다.
- 이미지·모델 파일이 실제로 있고, GLB 크기가 매니페스트와 같고, WebP 한 장이 모바일에서 가볍다(왼손 ≤ 60KB, 양손 ≤ 120KB).

음 데이터(`celloData.ts`)를 고치면 여기서 바로 깨집니다. 에셋이 맞는지, 데이터가 맞는지 먼저 확인한 뒤 한쪽을 고치세요.

## 3D 모델(GLB)을 쓸 때 알아 둘 점

- **meshopt 압축(EXT_meshopt_compression)** 이라 three.js에서는 `GLTFLoader.setMeshoptDecoder(MeshoptDecoder)`가 꼭 필요합니다. 없으면 열리지 않습니다.
- Windows 기본 "3D 뷰어"는 meshopt를 지원하지 않아 열리지 않습니다. 미리 보려면 https://gltf-viewer.donmccurdy.com 에 끌어다 놓으세요.
- 엄격한 CSP로 배포한 사이트에서 손이 흰색으로만 보이면 three.js 기본 이미지 로더 대신 `TextureLoader`를 쓰도록 바꿉니다.
- GLB 하나에 첼로 전체가 들어 있어 파일마다 약 1.1MB입니다. 앱은 보고 있는 음의 파일만 불러옵니다(3D 보기를 누를 때).
- 노드 이름: `LeftHand`, `RightHand`, `Bow`, `Strings`(`String_{현}_Sounding`은 소리 나는 구간 표시 — 켜고 끌 수 있음), 카메라 `Cam_LeftHand` / `Cam_RightHand` / `Cam_Overview`.

## 저장소 용량과 모델 파일 옮기기

GLB 84개(92MB)가 저장소에 들어가 `git clone`이 그만큼 무거워집니다. 파일 대부분(약 500KB)은 모든 GLB에 똑같이 들어 있는 텍스처입니다.
나중에 부담되면 모델 파일만 저장소 밖(Vercel Blob, CDN 등)으로 옮길 수 있습니다.

1. `public/models/hands/`의 GLB를 올린다.
2. 배포 환경변수 `VITE_HANDS_GLB_BASE=https://…/cello-hands`를 정한다. (`{base}/{id}.glb?v=…`로 요청합니다.)
3. 저장소에서 `public/models/hands/`를 지우고 `hands:check`의 모델 검사를 건너뛰도록 스크립트를 조정한다.

이미지(WebP 5.7MB)는 계속 저장소에 두어도 부담이 없습니다.

## 서비스 워커 캐시

`public/sw.js`가 `/hands/*`(이미지, 최대 240개)와 `/models/hands/*`(모델, 최대 16개)를 처음 볼 때 한 번 받아 두고 이후엔 캐시에서 씁니다.
한 번 본 음은 오프라인에서도 손 모양이 보입니다. 개수 상한을 넘으면 오래된 것부터 지웁니다.
