import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  build: {
    // 3D 보기(three.js)는 "3D로 보기"를 누를 때에만 받는 별도 조각이다(약 673kB, gzip 169kB).
    // 처음 화면 번들(약 182kB)에는 들어가지 않으므로 이 조각만 경고에서 빼려고 한도를 올렸다.
    // three를 올리거나 처음 화면 번들이 커지면 이 숫자부터 다시 본다.
    chunkSizeWarningLimit: 720,
  },
  test: {
    environment: 'jsdom',
    setupFiles: './src/test/setup.ts',
    globals: true,
  },
});
