import { POSITIONS } from '../../../lib/celloData';
import { Figure } from '../Figure';
import { STRING_LENGTH_CM } from '../figures/geo';
import { Note, Sec } from '../parts';
import { FrameOnFourStrings } from '../figures/FrameOnFourStrings';
import { PositionWindows } from '../figures/PositionWindows';
import { SpacingShrinks } from '../figures/SpacingShrinks';

export function Positions() {
  return (
    <>
      <Sec title="포지션: 손이 지판 어디에 있나">
        <p>
          왼손을 지판 어디쯤에 두었는지를 <b>포지션</b>이라고 해요. 기준은 <b>1번 손가락이 놓이는 자리</b>예요. 포지션이
          바뀌면 1·2·3·4번 손가락 틀이 같은 모양 그대로 옆으로 옮겨 가요.
        </p>
      </Sec>
      <Figure
        alt="A현을 가로로 펼쳐 놓은 표. 위에 개방현에서 반음 몇 칸인지와 그 자리의 음 이름이 있고, 아래로 하프, 1, 2, 3, 4포지션 다섯 줄이 있습니다. 각 줄에서 1번부터 4번 손가락이 놓이는 칸이 표시되어 있고, 포지션이 높아질수록 같은 네 칸 묶음이 오른쪽으로 옮겨 갑니다."
        caption="가로로 펼친 A현이에요. 같은 네 칸 묶음(1·2·3·4번)이 포지션마다 한 칸씩, 또는 두 칸씩 옮겨 가요."
      >
        <PositionWindows />
      </Figure>
      <ul>
        {POSITIONS.map((position) => (
          <li key={position.id}>
            <b>{`${position.label} · ${position.ko}`}</b>: 1번 손가락이 개방현보다 반음 {position.firstFingerSemitone}칸
            높은 자리에 놓여요.
          </li>
        ))}
      </ul>
      <Note title="하프 포지션이 뭐예요?">
        <p>
          1포지션보다 반음 한 칸 아래에 손을 두는 자세예요. 1번이 개방현 바로 옆에 붙어요. 이름 그대로 1포지션의 "절반"
          쯤 되는 자리예요.
        </p>
      </Note>

      <Sec title="같은 모양, 줄마다 다른 음">
        <p>
          포지션은 한 줄만이 아니라 <b>네 줄 모두</b>에 같은 모양으로 적용돼요. 1포지션이면 어느 줄이든 1번이 개방현보다
          반음 두 칸 높은 자리에 놓여요. 줄마다 개방현 음이 다르기 때문에, 같은 번호여도 나는 음은 달라요.
        </p>
      </Sec>
      <Figure
        alt="C, G, D, A 네 줄을 나란히 그린 지판. 각 줄의 맨 위에 개방현 0이 있고, 그 아래에 1포지션의 1번부터 4번 손가락 자리가 네 줄 모두 같은 높이에 같은 모양으로 놓여 있습니다. 같은 번호라도 줄마다 음 이름이 다릅니다."
        caption="옆으로 나란한 동그라미는 같은 높이, 같은 손가락 번호예요. 현이 바뀌면 음 이름만 5도씩 달라져요."
      >
        <FrameOnFourStrings />
      </Figure>

      <Sec title="높은 포지션일수록 손가락이 촘촘해져요">
        <p>
          줄은 눌러서 짧아질수록 반음 한 칸이 차지하는 거리도 줄어들어요. 그래서 너트에서 멀어질수록(높은 포지션일수록)
          손가락 사이를 더 좁혀야 해요. 같은 1→4번 손가락인데도 폭이 달라지는 것을 그림의 숫자로 확인해 보세요.
        </p>
      </Sec>
      <Figure
        alt="지판을 가로로 그린 그림. 너트에서 반음 0칸부터 12칸까지 눈금이 있고 오른쪽으로 갈수록 눈금 간격이 좁아집니다. 1포지션과 4포지션의 1번에서 4번 손가락이 차지하는 길이가 각각 표시되어 있고 4포지션이 더 짧습니다."
        caption={`줄 길이를 ${STRING_LENGTH_CM}cm로 잡은 예시예요. 실제 폭은 악기 크기와 줄 길이에 따라 조금씩 달라요.`}
      >
        <SpacingShrinks />
      </Figure>

      <Sec title="포지션을 옮길 때는 손 전체가 가요">
        <p>
          손가락만 뻗지 않고 <b>엄지와 팔까지 함께</b> 옮겨요. 누르던 손가락은 힘만 빼서 줄을 스치고, 목 뒤의 엄지도
          힘을 풀고 손을 따라 미끄러져요. 새 자리에 도착하면 손가락이 다시 줄을 눌러요.
        </p>
      </Sec>
      <Note title="앱에서는">
        <p>
          음계 탭의 <b>자리 옮기기</b>를 양손 3D로 보면, 1포지션과 4포지션을 오가는 손을 볼 수 있어요. <b>느리게 ½</b>를
          켜면 엄지와 팔이 함께 가는 모습이 더 잘 보여요.
        </p>
      </Note>
    </>
  );
}
