import { Component, type ReactNode, Suspense, lazy, useMemo, useState } from 'react';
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
} from '../../lib/hands';
import './hand-panel.css';

// three.js가 들어 있는 3D 보기는 "3D로 보기"를 눌렀을 때에만 따로 내려받는다.
const loadViewer = () => import('./HandViewer3D');
// React.lazy는 한 번 실패하면 그 결과를 계속 들고 있어서, 연결이 돌아와도 다시 받으려 하지 않는다.
// 그래서 실패하면 새로 만들어(refreshViewer) 다음에 "3D로 보기"를 누를 때 다시 받게 한다.
let HandViewer3D = lazy(loadViewer);
const refreshViewer = () => {
  HandViewer3D = lazy(loadViewer);
};
/** 3D 버튼에 손을 대는 순간 미리 받아 둔다. 실패해도 조용히 넘기고(누를 때 다시 시도) 화면에 영향을 주지 않는다. */
const preloadViewer = () => {
  loadViewer().catch(() => undefined);
};

/** 3D 보기 조각을 못 받았을 때(오프라인 등) 화면 전체가 무너지지 않게 막는다. */
class ViewerBoundary extends Component<
  { onError: (message: string) => void; children: ReactNode },
  { failed: boolean }
> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  componentDidCatch(error: unknown) {
    console.warn('[hands] 3D 보기 조각을 불러오지 못했어요', error);
    refreshViewer();
    this.props.onError('3D 보기를 불러오지 못했어요. 인터넷 연결을 확인하고 다시 눌러 보세요.');
  }
  render() {
    return this.state.failed ? null : this.props.children;
  }
}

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

  const selected = options.find((option) => option.id === selectedId) ?? options[0];
  // 작게 볼 때는 왼손 클로즈업만 보여 준다(양손 그림은 가로로 길어 작은 시트에 들어가지 않는다).
  const shownView: HandImageView = expanded ? view : 'left';
  const imageUrl = handImageUrl(shownView, selected.id);
  const summary = handFingerSummary(selected.info.finger);
  const place = handPlaceLabel(selected.info);
  const alternatives = options.length - 1;
  const show3dNow = expanded && show3d;

  const switchOption = (id: string) => {
    setSelectedId(id);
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
          {!show3dNow && (
            <div className="chip-row" role="group" aria-label="그림 종류">
              {(Object.keys(VIEW_LABELS) as HandImageView[]).map((name) => (
                <button
                  key={name}
                  type="button"
                  className="chip"
                  aria-pressed={view === name}
                  onClick={() => setView(name)}
                >
                  {VIEW_LABELS[name]}
                </button>
              ))}
            </div>
          )}
          <button
            type="button"
            className="chip chip-accent"
            onPointerEnter={preloadViewer}
            onFocus={preloadViewer}
            onClick={toggle3d}
          >
            {show3dNow ? <ImageIcon size={16} aria-hidden /> : <Box size={16} aria-hidden />}
            {show3dNow ? '그림으로 보기' : `3D로 보기 · 약 ${HAND_3D_DOWNLOAD_MB}MB`}
          </button>
        </div>
      )}

      <div className={`hand-stage ${show3dNow ? 'hand-stage-3d' : `hand-stage-${shownView}`}`}>
        {show3dNow ? (
          <ViewerBoundary
            key={selected.id}
            onError={(message) => {
              setShow3d(false);
              setNotice(message);
            }}
          >
            <Suspense
              fallback={
                <div className="hand-3d-stage">
                  <p className="hand-3d-status" role="status">
                    3D 보기를 준비하는 중…
                  </p>
                </div>
              }
            >
              <HandViewer3D
                assetId={selected.id}
                stringId={selected.info.string.id}
                label={place}
                onUnavailable={(message) => {
                  setShow3d(false);
                  setNotice(message);
                }}
              />
            </Suspense>
          </ViewerBoundary>
        ) : failedUrl === imageUrl ? (
          <p className="hand-image-error" role="status">
            손 모양 그림을 불러오지 못했어요. 인터넷 연결을 확인해 주세요.
          </p>
        ) : (
          <img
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
                {option.recommended && (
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
