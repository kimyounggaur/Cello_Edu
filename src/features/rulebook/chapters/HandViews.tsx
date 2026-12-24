import { HAND_3D_DOWNLOAD_MB, handImageUrl, handPostureUrl } from '../../../lib/hands';
import { Figure } from '../Figure';
import { Photo } from '../Photo';
import { Note, Sec } from '../parts';
import { HandViewSteps } from '../figures/HandViewSteps';
import { PressingRule } from '../figures/PressingRule';
import { Viewer3DControls } from '../figures/Viewer3DControls';

export function HandViews() {
  return (
    <>
      <Sec title="손 모양은 세 단계로 보여요">
        <p>
          지판에서 음을 누르면 나오는 음 카드에 <b>손 모양</b> 패널이 붙어 있어요. 처음에는 왼손 사진과 손가락 설명만
          보이는 작은 화면이고, 버튼을 눌러 한 단계씩 더 자세히 볼 수 있어요.
        </p>
      </Sec>
      <Figure
        alt={`손 모양 패널의 세 단계를 위에서 아래로 이은 그림. 첫째 작게 보기는 왼손 사진과 누르는 손가락, 떠 있는 손가락을 보여 주고, "크게 보기 · 다른 운지 N가지" 버튼으로 둘째 단계로 갑니다. 둘째 크게 보기는 왼손과 양손 사진 바꾸기, 같은 소리를 내는 다른 운지 고르기를 보여 주고, "3D로 보기 · 약 ${HAND_3D_DOWNLOAD_MB}MB" 버튼으로 셋째 단계로 갑니다. 셋째 3D 보기는 이 음 연주 보기, 다섯 가지 보는 위치, 소리 나는 현과 오른손·활 스위치, 끌어서 돌리기를 보여 줍니다.`}
        caption="화살표 옆이 단계를 올리는 버튼의 글자예요. 되돌아올 때는 '작게 보기', '그림으로 보기' 버튼을 눌러요."
      >
        <HandViewSteps />
      </Figure>

      <Sec title="왼손 사진과 양손 사진">
        <p>
          크게 보기에서 그림 종류를 <b>양손</b>으로 바꾸면 왼손(지판)과 오른손(활)을 함께 볼 수 있어요. 아래 사진은 A현
          1포지션 2번 손가락 자리예요.
        </p>
      </Sec>
      <Figure
        alt="A현 1포지션 2번 손가락 자리의 양손 사진. 왼쪽 절반에는 지판 위의 왼손이, 오른쪽 절반에는 활을 잡은 오른손이 보입니다."
        caption="양손 사진이에요. 왼쪽이 지판 위의 왼손, 오른쪽이 활을 잡은 오른손이에요."
      >
        <Photo src={handImageUrl('both', 'A-p1-2')} ratio="2" />
      </Figure>

      <Sec title="누르는 손가락, 떠 있는 손가락">
        <p>
          손 모양 패널의 설명 글에는 <b>누르는 손가락</b>과 <b>떠 있는 손가락</b> 두 줄이 있어요. N번 손가락 자리를 보여
          주는 사진에서는 1번부터 N번까지가 모두 줄 위에 놓이고, 나머지는 줄 위에 떠 있어요. 개방현은 손가락이 모두 떠
          있어요.
        </p>
      </Sec>
      <Figure
        alt="검지 1, 중지 2, 약지 3, 새끼 4 손가락을 가로로 놓고, 개방현부터 4번 자리까지 다섯 줄을 세로로 놓은 표. 개방현에서는 네 손가락이 모두 떠 있고, 1번 자리에서는 1번만, 2번 자리에서는 1·2번이, 3번 자리에서는 1·2·3번이, 4번 자리에서는 1·2·3·4번이 줄 위에 놓입니다. 나머지는 떠 있고, 그 자리를 맡은 손가락에는 금빛 테두리가 있습니다."
        caption="금빛 테두리는 그 자리를 맡은 손가락이에요. 앞 번호 손가락들은 함께 줄 위에 놓여 있어요."
      >
        <PressingRule />
      </Figure>

      <Sec title="3D로 돌려 보기">
        <p>
          <b>3D로 보기</b>를 누르면 3D 모델을 내려받아 보여 줘요(버튼에 내려받는 크기가 적혀 있어요). 처음 한 번만
          시간이 조금 걸리고, 그다음부터는 어느 운지를 골라도 손이 바로 바뀌어요. 손가락으로 돌리고, 확대하고, 보는
          위치를 바꿔 가며 손 모양을 구석구석 살필 수 있어요.
        </p>
      </Sec>
      <Figure
        alt="3D 보기 화면의 조작을 번호로 짚은 그림. 1번은 3D 장면을 좌우로 끌어서 돌리는 화살표, 2번은 두 손가락을 벌려 확대하는 화살표, 3번은 이 음 연주 보기 버튼, 4번은 보는 위치를 고르는 왼손, 오른손, 양손, 전체, 내 눈 칩, 5번은 소리 나는 현과 오른손·활 스위치입니다."
        caption="번호는 아래 설명과 같아요."
      >
        <Viewer3DControls />
      </Figure>
      <ol className="rb-callouts">
        <li>
          <b>끌어서 돌리기</b>: 장면을 손가락으로 끌면(마우스는 드래그) 돌아가요. 지판 뒤쪽이나 옆에서 손 모양을 볼 수
          있어요.
        </li>
        <li>
          <b>확대 · 축소</b>: 두 손가락을 벌리거나 모으면(마우스는 휠) 가까이, 멀리 볼 수 있어요.
        </li>
        <li>
          <b>이 음 연주 보기</b>: 손가락이 내려와 줄을 누르고 활을 한 번 긋는 모습을 소리와 함께 천천히 보여 줘요.
        </li>
        <li>
          <b>보는 위치</b>: 왼손, 오른손, 양손, 전체, 내 눈 중에서 골라요. 고르면 그 장면에 맞는 위치로 시점이 옮겨
          가요. 양손은 화면을 둘로 나눠 두 손을 함께 보여 주고, 끌어서 돌릴 수는 없어요. 내 눈은 연주하는 사람이
          내려다보는 모습이라 줄이 왼쪽부터 A·D·G·C로 보여요.
        </li>
        <li>
          <b>소리 나는 현 · 오른손·활</b>: 소리 나는 현은 지금 울리는 현을 금빛으로 표시해요. 오른손·활은 오른손과 활을
          보이거나 숨겨요.
        </li>
      </ol>
      <Figure
        alt="A현 연주 자세 사진 두 장. 왼쪽은 오른손이 활을 잡고 현 위에 놓인 모습이고, 오른쪽은 첼로 전체와 양손이 작게 보이는 모습입니다."
        caption="활을 잡은 오른손과 전체 모습이에요. 3D 보기의 '오른손'과 '전체'에서 돌려 가며 자세히 볼 수 있어요."
      >
        <div className="rb-photo-grid rb-photo-grid-top">
          <div className="rb-photo-cell">
            <Photo src={handPostureUrl('right', 'A')} />
            <div className="rb-photo-cap">오른손 · 활</div>
          </div>
          <div className="rb-photo-cell">
            <Photo src={handPostureUrl('overview', 'A')} ratio="tall" />
            <div className="rb-photo-cap">전체</div>
          </div>
        </div>
      </Figure>
      <Note title="3D가 열리지 않을 때">
        <p>
          기기가 3D(WebGL)를 지원하지 않거나 모델을 내려받지 못하면 안내 문구가 나오고 그림 보기로 돌아가요. 인터넷
          연결을 확인하고 다시 눌러 보세요.
        </p>
      </Note>
    </>
  );
}
