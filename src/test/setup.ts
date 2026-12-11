import '@testing-library/jest-dom/vitest';

/**
 * jsdom에는 Web Audio가 없다. 소리가 나는 동작(마커 탭 등)을 테스트에서 안전하게 실행하도록
 * 최소한의 가짜 AudioContext를 전역에 둔다. 실제 음 생성 로직은 audio.ts가 그대로 실행된다.
 */
class FakeParam {
  value = 0;
  setValueAtTime() {
    return this;
  }
  exponentialRampToValueAtTime() {
    return this;
  }
  linearRampToValueAtTime() {
    return this;
  }
  cancelScheduledValues() {
    return this;
  }
}

class FakeNode {
  connect<T>(node: T): T {
    return node;
  }
  disconnect() {}
}

class FakeOscillator extends FakeNode {
  type = 'sine';
  frequency = new FakeParam();
  start() {}
  stop() {}
}

class FakeGain extends FakeNode {
  gain = new FakeParam();
}

class FakeFilter extends FakeNode {
  type = 'lowpass';
  frequency = new FakeParam();
}

class FakeAudioContext {
  state = 'running';
  currentTime = 0;
  destination = new FakeNode();
  createOscillator() {
    return new FakeOscillator();
  }
  createGain() {
    return new FakeGain();
  }
  createBiquadFilter() {
    return new FakeFilter();
  }
  resume() {
    return Promise.resolve();
  }
}

Object.defineProperty(window, 'AudioContext', { value: FakeAudioContext, configurable: true, writable: true });
