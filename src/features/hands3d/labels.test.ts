import { PerspectiveCamera } from 'three';
import { beforeAll, beforeEach, describe, expect, test } from 'vitest';
import { openHandModel } from '../../test/handModel';
import { noteInfoAt } from '../../lib/celloData';
import { planNote } from '../performance/score';
import { type HandRig, createHandRig } from './handRig';
import { type LabelPane, createLabels } from './labels';
import { fovFor, positionAnchor, viewOf } from './views';

let rig: HandRig;
beforeAll(async () => {
  rig = createHandRig((await openHandModel()).scene);
});

/** 시점 하나로 본 칸 */
function paneOf(view: ReturnType<typeof viewOf>, width: number, height: number): LabelPane {
  const camera = new PerspectiveCamera(fovFor(view, width / height), width / height, 0.05, 8);
  camera.up.copy(view.up);
  camera.position.copy(view.position);
  camera.lookAt(view.target);
  camera.updateMatrixWorld(true);
  return { camera, left: 0, top: 0, width, height };
}

describe('왼손 위의 글자', () => {
  let box: HTMLElement;
  let labels: ReturnType<typeof createLabels>;
  beforeEach(() => {
    box = document.createElement('div');
    labels = createLabels(box, rig.left);
  });
  const shown = (selector: string) =>
    [...box.querySelectorAll<HTMLElement>(selector)].filter((element) => !element.hidden).map((el) => el.textContent);
  const write = (string: 'A' | 'C', semitone: number, pane: LabelPane | null) => {
    rig.show(planNote(noteInfoAt(string, semitone))[0]);
    labels.update(pane, rig.shown!.left.lifts, rig.glowing);
  };

  test('누른 손가락에만 번호를, 네 현에 이름을 붙이고, 울리는 현을 밝힌다', () => {
    write('A', 3, paneOf(viewOf('left', positionAnchor('p1')), 360, 360)); // 1포지션이 아니라도 이 안에 보인다
    const { finger } = noteInfoAt('A', 3);
    expect(shown('.hand-3d-finger')).toEqual(['1', '2', '3', '4'].slice(0, finger));
    expect(shown('.hand-3d-string')).toEqual(['C', 'G', 'D', 'A']);
    expect(shown('.hand-3d-string.glowing')).toEqual(['A']);
  });

  test('개방현에는 번호가 없고, 글자를 얹지 않는 시점에서는 모두 감춘다', () => {
    const pane = paneOf(viewOf('leftPane'), 360, 220);
    write('C', 0, pane);
    expect(shown('.hand-3d-finger')).toEqual([]);
    expect(shown('.hand-3d-string.glowing')).toEqual(['C']);
    write('C', 0, null);
    expect(shown('b')).toEqual([]);
  });

  test('멀리서 봐서 번호가 겹치면 소리를 정하는 손가락만 적는다', () => {
    write('A', 4, paneOf(viewOf('overview'), 300, 300));
    expect(shown('.hand-3d-finger')).toEqual([String(noteInfoAt('A', 4).finger)]);
  });

  test('화면낭독기에는 숨기고, 치우면 사라진다', () => {
    expect(box.firstElementChild?.getAttribute('aria-hidden')).toBe('true');
    labels.dispose();
    expect(box.childElementCount).toBe(0);
  });
});
