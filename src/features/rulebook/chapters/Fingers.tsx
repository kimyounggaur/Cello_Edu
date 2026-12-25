import { displayName, positionById, semitoneFor } from '../../../lib/celloData';
import { FINGER_NAMES, handImageUrl } from '../../../lib/hands';
import { Figure } from '../Figure';
import { Photo } from '../Photo';
import { Note, Sec } from '../parts';
import { ClosedHandSemitones } from '../figures/ClosedHandSemitones';
import { HandDiagram } from '../figures/HandDiagram';
import { ScalePattern } from '../figures/ScalePattern';
import { enName, midiOn } from '../figures/geo';

const FINGERS = [1, 2, 3, 4] as const;

export function Fingers() {
  const p1 = positionById('p1');
  return (
    <>
      <Sec title="손가락 번호">
        <p>
          왼손 손가락에는 번호가 있어요. <b>검지 1 · 중지 2 · 약지 3 · 새끼 4</b>예요. 엄지는 지판 뒤를 받치고 있어서
          번호가 없어요. 손가락 없이 줄 그대로 켜는 개방현은 <b>0</b>으로 적어요.
        </p>
      </Sec>
      <Figure
        alt="왼손을 손바닥 쪽에서 본 그림. 왼쪽부터 엄지(번호 없음), 검지 1번, 중지 2번, 약지 3번, 새끼 4번으로 표시되어 있습니다."
        caption="1번이 검지, 4번이 새끼예요. 번호는 앱의 동그라미에도 그대로 쓰여요."
      >
        <HandDiagram />
      </Figure>
      <Figure
        alt="A현 1포지션에서 왼손 1번부터 4번 손가락을 차례로 누른 사진 네 장. 번호가 커질수록 앞의 손가락들도 줄 위에 함께 놓여 있습니다."
        caption="앱에 들어 있는 실제 사진이에요. 4번을 누를 때는 앞의 1·2·3번도 줄 위에 함께 놓여 있어요."
      >
        <div className="rb-photo-grid">
          {FINGERS.map((finger) => {
            const midi = midiOn('A', semitoneFor(p1, finger));
            return (
              <div key={finger} className="rb-photo-cell">
                <Photo src={handImageUrl('left', `A-p1-${finger}`)} />
                <div className="rb-photo-cap">
                  {`${finger}번 · ${FINGER_NAMES[finger]}`}
                  <small>{`${enName(midi)} · ${displayName(midi % 12, 'solfegeFixed')}`}</small>
                </div>
              </div>
            );
          })}
        </div>
      </Figure>

      <Sec title="닫힌 손: 손가락 하나에 반음 한 칸">
        <p>
          손가락을 모아 줄 위에 나란히 놓으면 1·2·3·4번이 서로 <b>반음</b> 한 칸씩 떨어져요. 반음은 피아노에서 이웃한
          건반(검은 건반 포함)까지의 거리로, 첼로에서 가장 작은 음 높이 차이예요. 이 모양을 <b>닫힌 손</b>이라고 해요.
        </p>
      </Sec>
      <Figure
        alt="A현 하나를 세로로 그린 지판. 위에서부터 개방현 라, 1번 시, 2번 도, 3번 도샵, 4번 레가 있습니다. 개방현과 1번 사이는 온음이고, 1번에서 4번까지는 이웃한 손가락마다 반음입니다."
        caption="A현 1포지션이에요. 개방현에서 1번까지는 반음 두 칸(온음), 1·2·3·4번 사이는 모두 반음 한 칸이에요."
      >
        <ClosedHandSemitones />
      </Figure>
      <Note title="앱 지판의 번호와 다르게 보일 때">
        <p>
          이 그림의 번호는 <b>1포지션</b>에서 쓰는 손가락 번호예요. 앱 지판의 동그라미는 같은 음을 내는 여러 자리 중
          가장 낮은 포지션의 번호를 적기 때문에, 같은 B가 "2"로 보일 수 있어요. 7장에서 자세히 다뤄요. 음계 탭의
          지판만은 고른 곡이 쓰는 번호로 적혀 있어요.
        </p>
      </Note>

      <Sec title="음계에서는 0 · 1 · 3 · 4">
        <p>
          장음계(도레미파솔라시도)는 <b>온음 · 온음 · 반음</b>으로 이어진 네 음 묶음 둘로 이뤄져 있고, 두 묶음 사이는
          온음 하나예요. 닫힌 손으로 한 줄에서 이 묶음을 만들면 손가락은 <b>0 · 1 · 3 · 4</b>가 돼요. 2번 손가락은 이
          음계에서 쉬어요.
        </p>
      </Sec>
      <Figure
        alt="다장조 한 옥타브를 계단 모양으로 그린 그림. C현에서 도레미파를 개방현 0, 1, 3, 4번으로, G현에서 솔라시도를 개방현 0, 1, 3, 4번으로 올라갑니다. 계단 사이마다 온음 또는 반음 표시가 있고 미와 파 사이, 시와 도 사이만 반음입니다."
        caption={
          <>
            계단의 높이는 음 높이예요. <b>온</b>은 온음(반음 두 칸), <b>반</b>은 반음 한 칸이에요. 반음은 미→파, 시→도
            두 곳뿐이에요.
          </>
        }
      >
        <ScalePattern />
      </Figure>
      <Note title="두 손이 켜는 모습 보기">
        <p>
          음계 탭에서 <b>양손 3D로 보기</b>를 켜고 <b>전체 듣기</b>를 누르면, 이 순서대로 손가락이 오르내리고 활이
          오가는 모습을 볼 수 있어요. <b>다음 음</b>을 누르면 한 음씩 멈춰 가며 봐요.
        </p>
      </Note>
    </>
  );
}
