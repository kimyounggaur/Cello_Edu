import { ShaderLib } from 'three';
import { describe, expect, test } from 'vitest';
import { patchSkin } from './skin';
import { hideInside } from './sleeve';

test('소매의 안쪽을 감추는 자리도 지금 쓰는 three.js에 있다', () => {
  for (const { fragmentShader } of [ShaderLib.physical, ShaderLib.basic]) {
    const shader = { fragmentShader };
    hideInside(shader);
    expect(shader.fragmentShader).toContain('!gl_FrontFacing');
  }
});

describe('patchSkin', () => {
  test('지금 쓰는 three.js의 셰이더에서 바꿀 자리를 모두 찾는다(three를 올릴 때 여기서 먼저 알 수 있다)', () => {
    const { vertexShader, fragmentShader } = ShaderLib.physical;
    const shader = { vertexShader, fragmentShader };
    patchSkin(shader, 22);
    expect(shader.vertexShader).toContain('uniform vec4 uFrom[22]');
    expect(shader.vertexShader).toContain('vShade = openLight(');
    expect(shader.fragmentShader).toContain('soft * soft'); // 빛의 번짐
    expect(shader.fragmentShader).toMatch(/pow\( vec3\( getShadow\( directionalShadowMap/); // 그림자의 붉은 가장자리
    expect(shader.fragmentShader).toContain('reflectedLight.indirectDiffuse *= shade');
  });

  test('자리를 찾지 못하면 엉뚱한 피부를 그리지 않고 알린다', () => {
    expect(() => patchSkin({ vertexShader: 'void main() {}', fragmentShader: 'void main() {}' }, 22)).toThrow(
      '바꿀 자리를 찾지 못했어요',
    );
  });
});
