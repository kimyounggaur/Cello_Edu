import { displayName, noteInfoAt, placementsForMidi, positionById, scientificPitch } from '../../../lib/celloData';
import { handImageUrl, handOptions } from '../../../lib/hands';
import { Figure } from '../Figure';
import { Photo } from '../Photo';
import { Note, Sec } from '../parts';
import { DefaultFingeringRule } from '../figures/DefaultFingeringRule';
import { PositionWindows } from '../figures/PositionWindows';
import { SamePitchAcrossStrings } from '../figures/SamePitchAcrossStrings';
import { midiOn } from '../figures/geo';

/** "같은 현, 다른 손가락" 예시: A현에서 반음 5칸 위(D4). 1·2·3포지션이 모두 이 음을 낸다. */
const SAME_STRING_SEMITONE = 5;
/** "대표 자리" 예시: A현에서 반음 2칸 위(B3). 앱 지판에서 처음 마주치는 "1이 아니라 2" 자리다. */
const DEFAULT_RULE_SEMITONE = 2;
/** 손 사진 예시: A현에서 반음 3칸 위(C4). 같은 소리를 내는 손 모양이 네 가지다. */
const PHOTO_SEMITONE = 3;

const soundName = (midi: number) => `${scientificPitch(midi)} · ${displayName(midi % 12, 'solfegeFixed')}`;

export function SamePitch() {
  const sameStringMidi = midiOn('A', SAME_STRING_SEMITONE);
  const sameStringWhere = placementsForMidi(sameStringMidi)
    .filter((placement) => placement.string === 'A')
    .map((placement) => `${positionById(placement.position).ko} ${placement.finger}번`)
    .join(', ');
  const ruleMidi = midiOn('A', DEFAULT_RULE_SEMITONE);
  const ruleCount = placementsForMidi(ruleMidi).length;
  const photoInfo = noteInfoAt('A', PHOTO_SEMITONE);
  const photoOptions = handOptions(photoInfo);
  const photoLabels = photoOptions.map((option) => option.label);

  return (
    <>
      <Sec title="다른 현에서도 같은 소리가 나요">
        <p>
          이웃한 두 현은 5도, 곧 반음 7칸 떨어져 있어요. 그래서 낮은 현을 반음 7칸 누르면 바로 위 현의 개방현과 같은
          소리가 나요. A현 개방현의 라(A3)는 D현 위에서도 낼 수 있어요. 소리의 높이는 같고, 현이 달라서 울림이 조금 다를
          뿐이에요.
        </p>
      </Sec>
      <Figure
        alt="A현 지판과 D현 지판을 나란히 그린 그림. 왼쪽은 A현 개방현의 라, 오른쪽은 D현에서 반음 7칸 내려온 자리 3번 손가락의 라입니다. 두 마커 사이에 점선과 같다는 표시가 있고, 위쪽에 같은 소리라는 라벨과 진동수가 적혀 있습니다."
        caption="개방현으로 내는 소리를 다른 현에서는 손가락으로 눌러서 내요. 지판에서 멀리 떨어져 있어도 소리의 높이는 같아요."
      >
        <SamePitchAcrossStrings />
      </Figure>

      <Sec title="같은 현에서도 손 위치마다 달라요">
        <p>
          줄 위의 같은 점을 누르면 같은 소리가 나요. 그런데 그 점을 어느 손가락이 맡는지는 손이 있는 <b>포지션</b>에
          따라 달라져요. A현에서 반음 {SAME_STRING_SEMITONE}칸 자리({soundName(sameStringMidi)})는 {sameStringWhere},
          모두 같은 자리예요.
        </p>
      </Sec>
      <Figure
        alt="A현을 가로로 펼친 표에서 반음 5칸 열이 강조되어 있습니다. 1포지션에서는 4번, 2포지션에서는 3번, 3포지션에서는 1번 손가락이 이 칸에 놓이고, 하프 포지션과 4포지션에는 이 칸이 없어 흐리게 보입니다."
        caption={`강조한 칸은 모두 같은 소리(${soundName(sameStringMidi)})예요. 줄 위의 한 점을 포지션마다 다른 손가락이 눌러요.`}
      >
        <PositionWindows highlight={SAME_STRING_SEMITONE} />
      </Figure>

      <Sec title="앱은 어느 자리를 보여 줄까요?">
        <p>
          같은 소리를 낼 수 있는 자리가 여러 곳이어도, 지판의 동그라미와 음 카드에는 <b>한 곳</b>만 적혀요. 앱은 그중{' '}
          <b>가장 낮은 포지션</b>(하프 → 1 → 2 → 3 → 4)에서 누르는 자리를 골라요.
        </p>
        <p>
          A현 반음 {DEFAULT_RULE_SEMITONE}칸 자리({soundName(ruleMidi)})는 모두 {ruleCount}곳에서 낼 수 있고, 그중 가장
          낮은 하프 포지션의 2번이 앱에 보여요. 그래서 1포지션 기준으로는 1번인 자리가 앱에서는 "2"로 보여요.
        </p>
      </Sec>
      <Figure
        alt="B3 시를 낼 수 있는 세 자리를 위에서 아래로 늘어놓은 목록. 첫째 A현 하프 포지션 2번에 추천 표시가 있고, 둘째 A현 1포지션 1번, 셋째 D현 4포지션 3번에는 다른 운지 표시가 있습니다. 아래에 포지션이 낮은 순서가 적혀 있습니다."
        caption="맨 위가 앱이 보여 주는 대표 자리예요. 나머지도 같은 소리가 나는 자리라서, 상황에 맞춰 골라 쓸 수 있어요."
      >
        <DefaultFingeringRule />
      </Figure>
      <Note title="숫자가 다르게 보일 때">
        <p>
          다른 곳에서 1포지션 기준으로 "B는 1번"이라고 배웠다면 앱의 "2"가 낯설 수 있어요. 둘 다 같은 B를 내는 자리예요.
          앱은 그 가운데 가장 낮은 포지션을 먼저 보여 줄 뿐이에요.
        </p>
      </Note>
      <Note title="찾기 탭의 '초급 추천'은요?">
        <p>
          찾기 탭은 옥타브와 상관없이 같은 이름의 음이 나는 모든 자리를 지판에 보여 줘요. 개방현이 있는
          음(도·솔·레·라)이면 개방현을 먼저 추천하고, 없으면 같은 규칙대로 가장 낮은 포지션을 추천해요.
        </p>
      </Note>

      <Sec title="같은 소리, 다른 손 모양">
        <p>
          음 카드의 <b>크게 보기 · 다른 운지 N가지</b> 버튼을 누르면 같은 소리를 내는 다른 손 모양을 볼 수 있어요.{' '}
          {soundName(photoInfo.midi)}는 {photoOptions.length}가지예요. 맨 앞이 앱이 처음 보여 주는 <b>추천</b> 모양이고,
          나머지는 손이 놓이는 곳과 누르는 손가락이 달라요.
        </p>
      </Sec>
      <Figure
        alt={`같은 소리 ${soundName(photoInfo.midi)}를 내는 왼손 사진 ${photoOptions.length}장: ${photoLabels.join(', ')}. 첫 번째가 앱이 처음 보여 주는 추천 모양입니다.`}
        caption="앱에 들어 있는 실제 사진이에요. 소리는 모두 같지만 손의 위치와 누르는 손가락이 서로 달라요."
      >
        <div className="rb-photo-grid">
          {photoOptions.map((option) => (
            <div key={option.id} className="rb-photo-cell">
              <Photo src={handImageUrl('left', option.id)} />
              <div className="rb-photo-cap">
                {option.label}
                <small data-recommended={option.recommended}>{option.recommended ? '추천' : '다른 운지'}</small>
              </div>
            </div>
          ))}
        </div>
      </Figure>
    </>
  );
}
