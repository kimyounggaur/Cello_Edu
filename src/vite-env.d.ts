/// <reference types="vite/client" />

interface Window {
  webkitAudioContext?: typeof AudioContext;
}

interface ImportMetaEnv {
  /** 3D 손 모양 모델(GLB)을 받아올 기본 주소. 비우면 같은 사이트의 /models/hands/ 를 쓴다. */
  readonly VITE_HANDS_GLB_BASE?: string;
}
