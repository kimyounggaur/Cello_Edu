# 음악 데이터 출처와 반영 방식

## 로컬 자료

- `01 Source/첼로_표준_운지법(Gemini).html`
- `01 Source/첼로_표준_운지법(Claude).html`
- `01 Source/첼로_표준_운지법(Chat_GPT).html`
- `docs/spec/첼로운지법_마스터프롬프트_통합본(오퍼스48).md`

## 앱에 반영한 공통 결론

1. 첼로 표준 조율은 낮은 현부터 C2-G2-D3-A3입니다.
2. 각 현은 완전5도 간격입니다.
3. ½~IV 넥 포지션의 닫힌 자세에서 1·2·3·4번 손가락은 연속 반음입니다.
4. 1포지션의 대표 예시는 A현 1번=B3=시, D현 1번=E3=미, G현 4번=C3=도입니다.
5. 첼로는 무프렛 악기이므로 앱에서는 “프렛” 대신 “손가락 자리”, “반음 위치”, “위치 표시선”을 씁니다.
6. ♯와 ♭는 같은 음높이의 다른 표기이며, 앱 설정에서 선호 표기를 바꿀 수 있습니다.

## 음계 탭의 노래

저작권이 끝난 가락만 쓰고 **가사는 싣지 않습니다**(우리말 노랫말에는 저작권이 남아 있을 수 있습니다). 저작재산권은 지은이가 죽은 뒤 70년까지입니다(찾기쉬운 생활법령정보, easylaw.go.kr).

| 노래        | 원곡                                 | 앱의 조    | 가락을 견준 자료                                                                                              |
| ----------- | ------------------------------------ | ---------- | ------------------------------------------------------------------------------------------------------------- |
| 비행기      | 미국 동요 Mary Had a Little Lamb     | 라장조 4/4 | [다음 카페의 계이름 악보](https://m.cafe.daum.net/promoms/5MMj/265)                                           |
| 나비야      | 독일 민요 Hänschen klein             | 라장조 4/4 | [계이름 문답](https://tip.daum.net/question/38728616), [계이름 악보](https://m.blog.daum.net/arto000175/2066) |
| 작은별      | 프랑스 민요 Ah! vous dirai-je, maman | 라장조 4/4 | 널리 알려진 가락                                                                                              |
| 환희의 송가 | 베토벤 교향곡 9번 4악장(1824)        | 라장조 4/4 | rain1024.github.io의 ABC 악보                                                                                 |
| 아리랑      | 우리 민요                            | 사장조 3/4 | [Folk Tune Finder 7558](https://www.folktunefinder.com/tunes/7558). 셋잇단 꾸밈음은 한 음으로 줄임            |

운지는 모두 1포지션의 닫힌 손이고, 한 음에 한 활입니다. 출판된 교재의 편곡이나 활 순서를 옮긴 것이 아닙니다.

## 벌림과 자리 옮기기

- 앞벌림: 1번은 남고 2·3·4번과 엄지가 앞으로 갑니다. 뒤벌림: 엄지는 남고 1번만 뒤로 뻗습니다. — [SBO Magazine](https://sbomagazine.com/?p=2209), cellofun.eu의 벌림 글
- 자리 옮기기: 엄지가 손을 이끌고, 누르던 손가락은 현을 떠나지 않은 채 미끄러지고, 새 손가락은 도착해서 누릅니다. — Davidoff, [Violoncell-Schule](https://uidaho.pressbooks.pub/violoncellschule/?p=54), [The Instrumentalist](https://theinstrumentalist.com/?p=4386), [The Strad](https://www.thestrad.com/playing-hub/8-ways-to-teach-cello-students-how-to-shift-confidently/188.article)
- 라장조 두 옥타브(C현 · G현 앞벌림 1·2·4)와 내림나장조(D현 · A현 뒤벌림 1번)의 운지는 1포지션에서 그 음들을 짚는 표준 벌림입니다.

## 코드 위치

- `src/lib/celloData.ts`: 조율, 포지션, 음이름, 계이름, 주파수, 스케일
- `src/lib/pieces.ts`: 음계 탭에서 켜는 음계 · 벌림 · 자리 옮기기 · 노래
- `src/lib/practice.ts`: 퀴즈 생성과 오답 피드백
- `src/app/App.tsx`: 지판, 찾기, 연습, 음계, 더보기 화면
