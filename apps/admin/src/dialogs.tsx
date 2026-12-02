import { useEffect, useRef, useState } from 'react';

/**
 * Panelning o'z tasdiq va xabar oynalari. Brauzerning confirm()/alert() oynalari ba'zi
 * brauzerlarda bloklanadi (tugma "ishlamay" qoladi), ko'rinishi ham har xil.
 */
interface Request {
  title: string;
  text?: string;
  okLabel: string;
  /** false bo'lsa faqat "Tushunarli" tugmasi (xabar) */
  cancellable: boolean;
  done: (ok: boolean) => void;
}

let show: ((request: Request) => void) | null = null;

const open = (request: Omit<Request, 'done'>) =>
  new Promise<boolean>((resolve) => (show ? show({ ...request, done: resolve }) : resolve(false)));

export const ask = (title: string, text?: string, okLabel = 'Ha') => open({ title, text, okLabel, cancellable: true });
export const notify = (title: string, text?: string) => open({ title, text, okLabel: 'Tushunarli', cancellable: false });

export function DialogHost() {
  const [queue, setQueue] = useState<Request[]>([]);
  const ref = useRef<HTMLDialogElement>(null);
  const current = queue[0];

  useEffect(() => {
    show = (request) => setQueue((all) => [...all, request]);
    return () => { show = null; };
  }, []);

  useEffect(() => {
    if (current && ref.current && !ref.current.open) ref.current.showModal();
  }, [current]);

  if (!current) return null;
  const answer = (ok: boolean) => {
    ref.current?.close();
    current.done(ok);
    setQueue((all) => all.slice(1));
  };

  return (
    <dialog ref={ref} className="confirm" onCancel={(e) => { e.preventDefault(); answer(false); }}>
      <div className="confirm-body">
        <div>
          <h3>{current.title}</h3>
          {current.text && <p>{current.text}</p>}
        </div>
        <div className="row">
          {/* Xavfli amal tasodifan Enter bilan bajarilmasin: fokus "Bekor qilish"da */}
          {current.cancellable && <button type="button" className="ghost" autoFocus onClick={() => answer(false)}>Bekor qilish</button>}
          <button type="button" autoFocus={!current.cancellable} onClick={() => answer(true)}>{current.okLabel}</button>
        </div>
      </div>
    </dialog>
  );
}
