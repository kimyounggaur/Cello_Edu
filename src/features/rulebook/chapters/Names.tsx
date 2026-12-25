import { KO_LETTER, SCALES, SOLFEGE_FIXED } from '../../../lib/celloData';
import { Figure } from '../Figure';
import { Note, Sec } from '../parts';
import { FixedVsMovable } from '../figures/FixedVsMovable';
import { LabelSystems } from '../figures/LabelSystems';
import { NameTable } from '../figures/NameTable';
import { OctaveLadder } from '../figures/OctaveLadder';
import { SharpFlatPair } from '../figures/SharpFlatPair';

const LETTERS = Object.keys(KO_LETTER).join(' ');
const HANGUL_LETTERS = Object.values(KO_LETTER).join(' ');
const SOLFEGE = Object.values(SOLFEGE_FIXED).join(' ');
const SCALE_NAMES = SCALES.map((scale) => scale.name.split(' · ')[0]).join(', ');

export function Names() {
  return (
    <>
      <Sec title="한 음, 세 가지 이름">
        <p>
          같은 음을 부르는 이름이 세 가지 있어요. 영문 음이름 <b>{LETTERS}</b>, 한글 음이름 <b>{HANGUL_LETTERS}</b>,
          노래할 때 쓰는 계이름 <b>{SOLFEGE}</b>예요. 모두 건반의 같은 키를 가리키는 서로 다른 말이에요.
        </p>
      </Sec>
      <Figure
        alt={`흰 건반 일곱 개 아래에 이름이 세 줄로 적혀 있습니다. 영문 음이름은 ${LETTERS}, 한글 음이름은 ${HANGUL_LETTERS}, 계이름은 ${SOLFEGE}입니다.`}
        caption="같은 건반 아래에 세 줄로 적은 이름이에요. 세로로 읽으면 한 음의 세 가지 이름이 돼요."
      >
        <NameTable />
      </Figure>

      <Sec title="검은 건반의 이름: ♯과 ♭">
        <p>
          흰 건반 사이의 검은 건반은 이름이 둘이에요. 왼쪽 흰 건반에서 반음 올리면 <b>♯(샵)</b>, 오른쪽 흰 건반에서 반음
          내리면 <b>♭(플랫)</b>이에요. 같은 소리를 어느 쪽에서 보느냐의 차이일 뿐이에요. 앱에서는 더 보기 탭의
          '표기'에서 ♯과 ♭ 중 보이는 쪽을 고를 수 있어요.
        </p>
      </Sec>
      <Figure
        alt="도, 레, 미 흰 건반 사이에 검은 건반 두 개가 있는 그림. 첫 번째 검은 건반에는 C♯과 D♭이 함께 적혀 있고, C에서 반음 올리면 ♯, D에서 반음 내리면 ♭이라는 설명과 화살표가 있습니다. 두 번째 검은 건반은 D♯과 E♭입니다."
        caption="검은 건반 하나에 이름이 둘이에요. C♯과 D♭은 같은 소리예요."
      >
        <SharpFlatPair />
      </Figure>

      <Sec title="지판의 글자를 바꾸는 선택 상자">
        <p>상단 헤더의 선택 상자에서 지판에 보이는 글자의 방식을 바꿀 수 있어요. 소리는 그대로고 글자만 바뀌어요.</p>
        <ul>
          <li>
            <b>도레미</b>: 계이름이에요. 도는 언제나 C예요.
          </li>
          <li>
            <b>CDE</b>: 영문 음이름이에요.
          </li>
          <li>
            <b>다라마</b>: 한글 음이름이에요.
          </li>
          <li>
            <b>이동도</b>: 곡의 으뜸음을 도로 읽는 방식이에요.
          </li>
        </ul>
      </Sec>
      <Figure
        alt="상단 헤더 선택 상자의 네 가지 방식인 도레미, CDE, 다라마, 이동도를 위에 나열하고, 그 아래에 같은 자리의 동그라미가 방식마다 어떤 글자로 바뀌는지 두 줄로 보여 주는 그림. 개방현은 라, A, 가, 라이고 반음 1칸 자리는 라♯, A#, 가♯, 라#입니다."
        caption="A현 개방현과 반음 1칸 자리의 동그라미예요. 방식을 바꿔도 소리는 같고 글자만 달라져요."
      >
        <LabelSystems />
      </Figure>

      <Sec title="고정도와 이동도">
        <p>
          <b>고정도</b>는 도가 언제나 C예요. <b>이동도</b>는 곡의 으뜸음(그 조에서 가장 기본이 되는 음)이 도가 되어서,
          조가 바뀌면 도레미의 자리도 함께 옮겨 가요. 사장조(G Major)에서는 G가 도예요. 어떤 장조든 같은 계이름으로 읽을
          수 있다는 점이 이동도의 장점이에요.
        </p>
      </Sec>
      <Figure
        alt="사장조 한 옥타브의 여덟 음을 세 줄로 적은 그림. 영문은 G A B C D E F♯ G, 고정도는 솔 라 시 도 레 미 파♯ 솔, 이동도는 도 레 미 파 솔 라 시 도입니다. 고정도에서는 도가 C 한 곳에만, 이동도에서는 처음과 끝에 강조되어 있습니다."
        caption="같은 사장조 음계예요. 고정도에서는 도가 C에 있고, 이동도에서는 으뜸음 G가 도가 돼요."
      >
        <FixedVsMovable />
      </Figure>
      <Note title="앱의 이동도는요">
        <p>
          음계 탭에서 이동도를 고르면 그 곡의 으뜸음이 도가 돼요. 사장조 음계는 위 그림처럼, 라장조로 켜는 비행기는 미
          레 도 레로 읽어요. 다른 탭은 으뜸음이 C로 정해져 있어서 도레미와 거의 같게 보여요(♯ 글자 모양만 조금 달라요).
        </p>
      </Note>

      <Sec title="옥타브와 이름 뒤의 숫자">
        <p>
          음 이름 뒤의 숫자는 몇 번째 옥타브인지를 나타내요. 음 카드의 큰 글자 "A3 / 라"가 이 표기예요. 한 옥타브
          올라가면 숫자가 1 늘고, 진동수는 2배가 되고, 건반으로는 반음 12칸 위예요. 숫자는 C에서 바뀌어서 B3 다음 음이
          C4예요. 첼로의 C현은 C2, 피아노의 가운데 도는 C4예요.
        </p>
      </Sec>
      <Figure
        alt="C2, C3, C4 세 음의 진동수를 막대로 비교한 그림. C2는 65.41헤르츠로 첼로 C현 개방현이고, C3는 130.81헤르츠, C4는 261.63헤르츠로 피아노의 가운데 도입니다. 한 단계 올라갈 때마다 막대 길이가 두 배가 됩니다."
        caption="막대 길이는 진동수에 비례해요. 한 옥타브 올라갈 때마다 두 배가 돼요."
      >
        <OctaveLadder />
      </Figure>
      <Note title="음계 이름에도 한글 음이름이 쓰여요">
        <p>음계 탭의 {SCALE_NAMES}은 C·G·D 장조를 한글 음이름으로 부른 이름이에요.</p>
      </Note>
    </>
  );
}
