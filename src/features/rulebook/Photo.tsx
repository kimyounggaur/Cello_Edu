import { useState } from 'react';

/**
 * 앱에 들어 있는 손 사진을 어두운 무대 위에 올려 보여 준다. 사진의 뜻은 둘러싼 Figure의 설명(alt)이 맡는다.
 * 사진은 처음 볼 때 내려받아 기기에 저장되므로, 한 번도 본 적 없는 사진을 오프라인에서 열면 받지 못한다.
 * 그때는 빈 칸으로 두지 않고 짧은 안내를 보여 준다(룰북을 다시 열면 다시 시도한다).
 */
export function Photo({
  src,
  ratio = '1',
  errorText = '사진을 불러오지 못했어요. 인터넷에 연결한 뒤 다시 열어 보세요.',
}: {
  src: string;
  ratio?: '1' | '2' | 'tall';
  /** 받지 못했을 때 보여 줄 안내. 쓰는 곳의 낱말(사진/그림)에 맞춰 바꿀 수 있다. */
  errorText?: string;
}) {
  const [failed, setFailed] = useState(false);
  return (
    <div className={`rb-photo-stage rb-photo-${ratio}`}>
      {failed ? (
        <p className="rb-photo-error">{errorText}</p>
      ) : (
        <img
          src={src}
          alt=""
          aria-hidden="true"
          loading="lazy"
          decoding="async"
          draggable={false}
          onError={() => setFailed(true)}
        />
      )}
    </div>
  );
}
