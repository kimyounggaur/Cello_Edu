import { useEffect, useRef, useState } from 'react';
import { handModelUrl } from '../../lib/hands';
import type { PlannedNote } from '../performance/score';
import { type CreateHandSceneOptions, type HandScene, createHandScene } from './handScene';

const NO_WEBGL = '이 기기(브라우저)에서는 3D 보기를 쓸 수 없어요.';
const NO_MODEL = '3D 모델을 불러오지 못했어요. 인터넷 연결을 확인하고 다시 눌러 보세요.';

interface Options {
  /** 보여 줄 음들. 바뀌어도 장면은 그대로 두고 자세와 시점만 바꾼다(모델을 다시 받지 않는다). */
  plan: PlannedNote[];
  framing: CreateHandSceneOptions['framing'];
  /** 3D를 쓸 수 없거나 모델을 못 받았을 때. 부모가 3D를 접고 이유를 알린다. */
  onUnavailable: (message: string) => void;
  /** 3D를 쓸 수 없는 기기에 덧붙일 말 */
  instead: string;
}

/** 3D 장면을 host 안에 만들고, 화면을 떠나면 치운다. 모델이 준비되기 전에는 scene이 null이다. */
export function useHandScene({ plan, framing, onUnavailable, instead }: Options) {
  const host = useRef<HTMLDivElement>(null);
  const [scene, setScene] = useState<HandScene | null>(null);
  const [firstPlan] = useState(plan);
  const shownPlan = useRef(firstPlan);
  const fallback = useRef({ onUnavailable, instead });
  useEffect(() => {
    // 부모가 새 함수나 다른 말을 넘겨도 3D 장면을 다시 만들지 않도록, 최신 것만 ref에 보관한다.
    fallback.current = { onUnavailable, instead };
  }, [onUnavailable, instead]);

  useEffect(() => {
    const container = host.current;
    if (!container) return undefined;
    const controller = new AbortController();
    const noWebgl = () => fallback.current.onUnavailable(`${NO_WEBGL} ${fallback.current.instead}`);
    let created: HandScene | undefined;

    createHandScene({
      container,
      modelUrl: handModelUrl(),
      plan: firstPlan,
      framing,
      signal: controller.signal,
      onContextLost: noWebgl,
    })
      .then((handScene) => {
        if (controller.signal.aborted) {
          handScene.dispose();
          return;
        }
        created = handScene;
        setScene(handScene);
      })
      .catch((error: unknown) => {
        if (controller.signal.aborted) return;
        console.warn('[hands] 3D 보기를 열지 못했어요', error);
        if (error instanceof Error && /WebGL/i.test(error.message)) noWebgl();
        else fallback.current.onUnavailable(NO_MODEL);
      });

    return () => {
      controller.abort();
      created?.dispose();
      setScene(null);
    };
  }, [firstPlan, framing]);

  useEffect(() => {
    if (!scene || shownPlan.current === plan) return;
    shownPlan.current = plan;
    scene.setPlan(plan);
  }, [scene, plan]);

  return { host, scene };
}
