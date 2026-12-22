import { Figure } from '../Figure';
import { Note, Sec } from '../parts';
import { CelloAnatomy } from '../figures/CelloAnatomy';
import { FifthsLadder } from '../figures/FifthsLadder';
import { OpenStringsOnStaff } from '../figures/OpenStringsOnStaff';
import { PitchOnKeyboard } from '../figures/PitchOnKeyboard';

export function Strings() {
  return (
    <>
      <Sec title="첼로의 이름표">
        <p>
          오른손은 활로 줄을 긋고, 왼손은 줄을 <b>지판</b>에 눌러요. 이 앱이 보여 주는 곳이 바로 금색 테두리로 표시한
          지판이에요.
        </p>
      </Sec>
      <Figure
        alt="첼로를 세워 놓고 앞에서 본 그림. 위에서부터 스크롤, 줄감개, 너트, 지판, 브리지, f자 구멍, 몸통, 테일피스, 엔드핀의 위치가 이름표로 표시되어 있고 지판은 금색 테두리로 강조되어 있습니다."
        caption="첼로 각 부분의 이름. 왼손이 닿는 곳은 금색 테두리의 지판이에요."
      >
        <CelloAnatomy />
      </Figure>

      <Sec title="활은 두 방향">
        <p>
          활을 손잡이 쪽에서 활끝 쪽으로 그으면 <b>내림활(⊓)</b>, 활끝에서 손잡이 쪽으로 그으면 <b>올림활(V)</b>이에요.
          한 음에 한 활씩 켜면 두 방향이 번갈아 나와요. 음계 탭에서는 지금 켜는 음 옆에 이 기호가 함께 보여요.
        </p>
      </Sec>

      <Sec title="네 줄, 네 개의 개방현">
        <p>
          줄은 네 개예요. 왼손으로 누르지 않고 줄 그대로 켜는 소리를 <b>개방현</b>이라고 해요. 낮은 줄부터{' '}
          <b>C(도) · G(솔) · D(레) · A(라)</b>이고, 줄이 굵을수록 낮은 소리가 나요.
        </p>
      </Sec>
      <Figure
        alt="낮은음자리표 오선에 네 개방현의 음을 적은 그림. C2는 오선 아래 덧줄 위, G2는 맨 아래줄, D3는 가운데줄, A3는 맨 위줄에 놓여 있고, 각 음 아래에 줄 이름과 계이름이 있습니다."
        caption="악보로 쓰면 이래요. 낮은음자리표라서 낮은 소리일수록 오선 아래쪽에 놓여요."
      >
        <OpenStringsOnStaff />
      </Figure>

      <Sec title="이웃한 줄은 완전5도">
        <p>
          C에서 G, G에서 D, D에서 A로 갈 때마다 늘 같은 거리만큼 올라가요. 이 거리가 <b>완전5도</b>이고, 반음으로 세면{' '}
          <b>7칸</b>이에요. 진동수로는 약 <b>1.5배</b>씩 커져요.
        </p>
      </Sec>
      <Figure
        alt="네 줄의 개방현을 막대로 나타낸 그림. 왼쪽부터 C2 65.41헤르츠, G2 98.00헤르츠, D3 146.83헤르츠, A3 220.00헤르츠이고, 이웃한 줄 사이마다 반음 7칸, 진동수 약 1.5배라고 적혀 있습니다."
        caption="막대가 길수록 진동수가 큰 높은 소리예요. 줄이 하나씩 올라갈 때마다 1.5배쯤 커져요."
      >
        <FifthsLadder />
      </Figure>
      <Figure
        alt="피아노 건반 C2부터 A3까지에 네 개방현의 자리를 표시한 그림. C2, G2, D3, A3가 표시되어 있고 이웃한 표시 사이는 모두 반음 7칸입니다."
        caption="피아노로 보면 도에서 솔까지가 흰 건반 다섯 개(도·레·미·파·솔)라서 '5도'라고 불러요."
      >
        <PitchOnKeyboard />
      </Figure>

      <Note title="줄을 맞출 때">
        <p>
          보통 A현을 기준 음(라)에 먼저 맞추고, 나머지 줄은 이웃한 줄과 5도가 되도록 차례로 맞춰요. 네 줄이 모두 5도라서
          한 줄만 알면 나머지도 따라 정해져요.
        </p>
      </Note>
    </>
  );
}
