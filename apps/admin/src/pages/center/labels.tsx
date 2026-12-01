import type { AssignmentKind, AssignmentState, CellStatus } from '@turkprep/shared';
import { Badge } from '../../ui';

export const STATUS_LABEL: Record<CellStatus, string> = {
  done: 'Topshirgan',
  late: 'Topshirgan',
  started: 'Ishlayapti',
  pending: 'Kutilmoqda',
  missed: 'Bajarmagan',
};

export const KindBadge = ({ kind }: { kind: AssignmentKind | 'practice' }) =>
  kind === 'exam' ? <Badge tone="red">Imtihon</Badge> : kind === 'homework' ? <Badge>Vazifa</Badge> : <Badge tone="green">Mashq</Badge>;

export const StateBadge = ({ state }: { state: AssignmentState }) =>
  state === 'open' ? <Badge tone="green">Ochiq</Badge> : state === 'scheduled' ? <Badge tone="amber">Rejalashtirilgan</Badge> : <Badge>Yopilgan</Badge>;
