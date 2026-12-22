/**
 * three.js를 쓰는 화면들. 한 조각으로 묶어 내려받는다.
 * 따로 나누면, 음계 탭의 3D만 열어 본 폰에서는 인터넷 없이 음 상세 시트의 3D가 열리지 않는다.
 * 이 파일을 직접 가져오면 처음 화면 번들에 three.js가 섞인다. lazy3D로만 쓴다.
 */
export { default as HandViewer3D } from '../note-sheet/HandViewer3D';
export { default as ScaleStage } from './ScaleStage';
