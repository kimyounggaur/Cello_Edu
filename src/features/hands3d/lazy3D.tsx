import { Component, type ComponentType, type ReactNode, Suspense, lazy } from 'react';
import './hands3d.css';

const FAILED = '3D 보기를 불러오지 못했어요. 인터넷 연결을 확인하고 다시 눌러 보세요.';

/** 3D 보기 조각을 못 받았을 때(오프라인 등) 화면 전체가 무너지지 않게 막는다. */
class Boundary extends Component<{ onError: () => void; children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  componentDidCatch(error: unknown) {
    console.warn('[hands] 3D 보기 조각을 불러오지 못했어요', error);
    this.props.onError();
  }
  render() {
    return this.state.failed ? null : this.props.children;
  }
}

type Screens3D = typeof import('./screens3D');

/**
 * three.js가 들어 있는 화면(screens3D.ts)을, 누를 때에만 따로 내려받는 컴포넌트로 바꾼다.
 * 조각을 받지 못하면 onUnavailable로 알린다. 부모는 3D를 접고 그 말을 보여 주면 된다.
 */
export function lazy3D<Props extends { onUnavailable: (message: string) => void }>(
  pick: (screens: Screens3D) => ComponentType<Props>,
) {
  const load = () => import('./screens3D').then((screens) => ({ default: pick(screens) }));
  // React.lazy는 한 번 실패하면 그 결과를 계속 들고 있어서, 연결이 돌아와도 다시 받으려 하지 않는다.
  // 그래서 실패하면 새로 만들어 두고, 다음에 누를 때 다시 받게 한다.
  let View = lazy(load);

  function Lazy3D(props: Props) {
    const Current = View as unknown as ComponentType<Props>;
    return (
      <Boundary
        onError={() => {
          View = lazy(load);
          props.onUnavailable(FAILED);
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
          <Current {...props} />
        </Suspense>
      </Boundary>
    );
  }
  /** 3D 버튼에 손을 대는 순간 미리 받아 둔다. 실패해도 조용히 넘긴다(누를 때 다시 시도한다). */
  Lazy3D.preload = () => {
    load().catch(() => undefined);
  };
  return Lazy3D;
}
