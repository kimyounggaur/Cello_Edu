import { useState } from 'react';
import { BookOpen, Gauge, RotateCcw, Settings } from 'lucide-react';
import { POSITIONS, type PositionId } from '../../lib/celloData';
import { useProgress } from '../../store/useProgress';
import { useSettings } from '../../store/useSettings';
import type { MarkerOptions } from '../fingerboard/types';
import { PositionFrame } from './PositionFrame';

export function MorePage({ markerOptions }: { markerOptions: MarkerOptions }) {
  const settings = useSettings();
  const progress = useProgress();
  const [positionId, setPositionId] = useState<PositionId>('p1');
  const position = POSITIONS.find((item) => item.id === positionId) ?? POSITIONS[1];

  return (
    <section className="page-stack" aria-labelledby="more-title">
      <div className="section-head">
        <h2 id="more-title">포지션 · 레퍼런스 · 설정</h2>
        <p>자료 폴더의 표준 운지표 기준: ½~IV 포지션, 닫힌 자세, 완전5도 조율.</p>
      </div>
      <article className="reference-card">
        <div className="card-title">
          <Gauge size={20} aria-hidden />
          <h3>포지션 트레이너</h3>
        </div>
        <div className="segmented">
          {POSITIONS.map((item) => (
            <button
              key={item.id}
              type="button"
              className={item.id === positionId ? 'active' : ''}
              onClick={() => setPositionId(item.id)}
            >
              {item.label}
            </button>
          ))}
        </div>
        <PositionFrame position={position} markerOptions={markerOptions} />
      </article>
      <article className="reference-card">
        <div className="card-title">
          <BookOpen size={20} aria-hidden />
          <h3>검증 메모</h3>
        </div>
        <ul className="plain-list">
          <li>C2·G2·D3·A3 표준 조율, 각 현 완전5도.</li>
          <li>닫힌 자세는 1·2·3·4가 모두 반음 간격입니다.</li>
          <li>앞벌림은 1번 고정, 2·3·4를 반음 앞으로 이동합니다.</li>
          <li>뒤벌림은 1번만 반음 뒤로 이동합니다.</li>
        </ul>
      </article>
      <article className="reference-card">
        <div className="card-title">
          <Settings size={20} aria-hidden />
          <h3>모바일 설정</h3>
        </div>
        <div className="settings-grid">
          <label>
            표기
            <select
              value={settings.accidental}
              onChange={(event) => settings.setAccidental(event.target.value as 'sharp' | 'flat')}
            >
              <option value="sharp">올림표 ♯</option>
              <option value="flat">내림표 ♭</option>
            </select>
          </label>
          <label>
            볼륨
            <input
              type="range"
              min="-36"
              max="0"
              value={settings.volume}
              onChange={(event) => settings.setVolume(Number(event.target.value))}
            />
          </label>
          <label className="toggle-row">
            <input
              type="checkbox"
              checked={settings.muted}
              onChange={(event) => settings.setMuted(event.target.checked)}
            />
            음소거
          </label>
          <label className="toggle-row">
            <input
              type="checkbox"
              checked={settings.haptics}
              onChange={(event) => settings.setHaptics(event.target.checked)}
            />
            햅틱
          </label>
          <label className="toggle-row">
            <input
              type="checkbox"
              checked={settings.reduceMotion}
              onChange={(event) => settings.setReduceMotion(event.target.checked)}
            />
            모션 줄이기
          </label>
        </div>
        <button className="secondary-button" type="button" onClick={progress.reset}>
          <RotateCcw size={16} aria-hidden />
          진도 초기화
        </button>
      </article>
    </section>
  );
}
