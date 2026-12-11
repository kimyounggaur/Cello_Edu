import { Crosshair, ListMusic, Music2, Search, Settings } from 'lucide-react';

export type TabId = 'fingerboard' | 'finder' | 'practice' | 'scales' | 'more';

export const tabs: Array<{ id: TabId; label: string; icon: typeof Music2 }> = [
  { id: 'fingerboard', label: '지판', icon: Music2 },
  { id: 'finder', label: '찾기', icon: Search },
  { id: 'practice', label: '연습', icon: Crosshair },
  { id: 'scales', label: '음계', icon: ListMusic },
  { id: 'more', label: '더보기', icon: Settings },
];
