/** three.js의 셰이더에서 한 곳을 바꿔 끼운다. 바꿀 자리가 없으면(three를 올려 코드가 달라졌으면) 조용히 넘어가지 않고 알린다. */
export function patch(source: string, from: string | RegExp, to: string) {
  const patched = source.replace(from, to);
  if (patched === source) throw new Error(`three.js 셰이더에서 바꿀 자리를 찾지 못했어요: ${from}`);
  return patched;
}
