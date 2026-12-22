import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  build: {
    // 3D 보기(three.js, hands3d/screens3D.ts)는 3D를 누를 때에만 받는 별도 조각이다(약 682kB, gzip 173kB).
    // 처음 화면 번들에는 들어가지 않으므로 이 조각만 경고에서 빼려고 한도를 올렸다.
    // three를 올리거나 처음 화면 번들이 커지면 이 숫자부터 다시 본다.
    chunkSizeWarningLimit: 720,
  },
  test: {
    environment: 'jsdom',
    setupFiles: './src/test/setup.ts',
    globals: true,
  },
});
