export type TabId = 'home' | 'practice' | 'results' | 'leaders' | 'profile';

export interface Target {
  kind: 'assignment' | 'practice';
  /** assignment bo'lsa vazifa id si, practice bo'lsa test id si */
  id: string;
  /** true bo'lsa natija tahlili ochiladi */
  done: boolean;
}

export type Open = (target: Target) => void;

export const apiPath = (target: Pick<Target, 'kind' | 'id'>) =>
  target.kind === 'assignment' ? `/my/assignments/${target.id}` : `/my/practice/${target.id}`;
