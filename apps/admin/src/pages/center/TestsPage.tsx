import { useState } from 'react';
import { Tests } from '../admin/Tests';
import { Library } from './Library';

/** Markaz xodimi: o'z testlari (yaratish, imtihon uchun) va umumiy baza */
export function TestsPage() {
  const [view, setView] = useState<'own' | 'global'>('own');
  return (
    <>
      <div className="tabs" role="tablist">
        <button role="tab" aria-selected={view === 'own'} className={view === 'own' ? 'active' : ''} onClick={() => setView('own')}>Markaz testlari</button>
        <button role="tab" aria-selected={view === 'global'} className={view === 'global' ? 'active' : ''} onClick={() => setView('global')}>Umumiy baza</button>
      </div>
      {view === 'own' ? <Tests center /> : <Library />}
    </>
  );
}
