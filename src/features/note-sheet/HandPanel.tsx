import { useMemo, useState } from 'react';
import { Box, ChevronDown, ChevronUp, Image as ImageIcon } from 'lucide-react';
import type { NoteInfo } from '../../lib/celloData';
import {
  HAND_3D_DOWNLOAD_MB,
  type HandImageView,
  handAltText,
  handFingerSummary,
  handImageUrl,
  handOptions,
  handPlaceLabel,
  hasHandImage,
} from '../../lib/hands';
import { lazy3D } from '../hands3d/lazy3D';
import './hand-panel.css';

const HandViewer3D = lazy3D((screens) => screens.HandViewer3D);

const VIEW_LABELS: Record<HandImageView, string> = { left: '왼손', both: '양손' };

export function HandPanel({
  info,
  expanded,
  onExpandedChange,
}: {
  info: NoteInfo;
  expanded: boolean;
  onExpandedChange: (expanded: boolean) => void;
}) {
  const options = useMemo(() => handOptions(info), [info]);
  const [selectedId, setSelectedId] = useState(options[0].id);
  const [view, setView] = useState<HandImageView>('left');
  const [show3d, setShow3d] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [failedUrl, setFailedUrl] = useState<string | null>(null);
  const [retryCount, setRetryCount] = useState(0);

  const selected = options.find((option) => option.id === selectedId) ?? options[0];
  // 작게 볼 때는 왼손 클로즈업만 보여 준다(양손 그림은 가로로 길어 작은 시트에 들어가지 않는다).
  const shownView: HandImageView = expanded ? view : 'left';
  const imageUrl = handImageUrl(shownView, selected.id);
  const summary = handFingerSummary(selected.info.finger);
  const place = handPlaceLabel(selected.info);
  const alternatives = options.length - 1;
  const show3dNow = expanded && show3d;
  const drawn = hasHandImage(selected.info);
  const show3dLabel = `3D로 보기 · 약 ${HAND_3D_DOWNLOAD_MB}MB`;

  const switchOption = (id: string) => {
    setSelectedId(id);
    setFailedUrl(null);
    setNotice(null);
  };
  const toggle3d = () => {
    setNotice(null);
    setShow3d((current) => !current);
  };

  return (
    <section className="hand-panel" data-expanded={expanded} aria-label="손 모양">
      {expanded && (
        <div className="hand-tools">
          {!show3dNow && drawn && (
            <div className="chip-row" role="group" aria-label="그림 종류">
              {(Object.keys(VIEW_LABELS) as HandImageView[]).map((name) => (
                <button
                  key={name}
                  type="button"
                  className="chip"
                  aria-pressed={view === name}
                  onClick={() => {
                    setFailedUrl(null);
                    setView(name);
                  }}
                >
                  {VIEW_LABELS[name]}
                </button>
              ))}
            </div>
          )}
          <button
            type="button"
            className="chip chip-accent"
            onPointerEnter={HandViewer3D.preload}
            onFocus={HandViewer3D.preload}
            onClick={toggle3d}
          >
            {show3dNow && drawn ? <ImageIcon size={16} aria-hidden /> : <Box size={16} aria-hidden />}
            {!show3dNow ? show3dLabel : drawn ? '그림으로 보기' : '3D 접기'}
          </button>
        </div>
      )}

      <div className={`hand-stage ${show3dNow ? 'hand-stage-3d' : `hand-stage-${shownView}`}`}>
        {show3dNow ? (
          <HandViewer3D
            info={selected.info}
            onUnavailable={(message) => {
              setShow3d(false);
              setNotice(message);
            }}
          />
        ) : !drawn ? (
          <div className="hand-image-error">
            <p>벌린 손은 그림 대신 3D로 보여 드려요.</p>
            {!expanded && (
              <button
                type="button"
                className="chip"
                onPointerEnter={HandViewer3D.preload}
                onFocus={HandViewer3D.preload}
                onClick={() => {
                  setNotice(null);
                  setShow3d(true);
                  onExpandedChange(true);
                }}
              >
                <Box size={16} aria-hidden />
                {show3dLabel}
              </button>
            )}
          </div>
        ) : failedUrl === imageUrl ? (
          <div className="hand-image-error" role="status">
            <p>손 모양 그림을 불러오지 못했어요. 인터넷 연결을 확인해 주세요.</p>
            <button
              type="button"
              className="chip"
              onClick={() => {
                setFailedUrl(null);
                setRetryCount((count) => count + 1);
              }}
            >
              다시 시도
            </button>
          </div>
        ) : (
          <img
            key={`${imageUrl}-${retryCount}`}
            className="hand-image"
            src={imageUrl}
            alt={handAltText(selected.info, shownView)}
            width={shownView === 'both' ? 1536 : 768}
            height={768}
            decoding="async"
            onError={() => setFailedUrl(imageUrl)}
          />
        )}
      </div>

      <div className="hand-info">
        <p className="hand-title">{place}</p>
        <dl className="hand-fingers">
          <div>
            <dt>누르는 손가락</dt>
            <dd>{summary.pressing}</dd>
          </div>
          <div>
            <dt>떠 있는 손가락</dt>
            <dd>{summary.hovering}</dd>
          </div>
        </dl>
        {notice && (
          <p className="hand-notice" role="status">
            {notice}
          </p>
        )}
      </div>

      <button
        type="button"
        className="mini-button hand-expand"
        aria-expanded={expanded}
        onClick={() => onExpandedChange(!expanded)}
      >
        {expanded ? <ChevronDown size={16} aria-hidden /> : <ChevronUp size={16} aria-hidden />}
        {expanded ? '작게 보기' : alternatives > 0 ? `크게 보기 · 다른 운지 ${alternatives}가지` : '크게 보기'}
      </button>

      {expanded && (
        <div className="hand-options">
          <p className="hand-options-title">
            {alternatives > 0 ? '같은 소리를 내는 다른 운지' : '이 소리를 내는 운지는 이것뿐이에요'}
          </p>
          <div className="chip-row" role="group" aria-label="같은 소리를 내는 운지">
            {options.map((option) => (
              <button
                key={option.id}
                type="button"
                className="chip"
                aria-pressed={option.id === selected.id}
                onClick={() => switchOption(option.id)}
              >
                {option.label}
                {option.recommended && !option.info.stretch && (
                  <>
                    {' '}
                    <span className="chip-tag">추천</span>
                  </>
                )}
              </button>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}
