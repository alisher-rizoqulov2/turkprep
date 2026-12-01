import type { Center } from '../entities/center.entity';

export function centerIsOpen(center: Center, now = new Date()): boolean {
  if (!center.isActive) return false;
  return !center.expiresAt || center.expiresAt >= now.toISOString().slice(0, 10);
}
