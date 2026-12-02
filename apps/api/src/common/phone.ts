export function normalizePhone(value: string): string {
  const compact = value.trim().replace(/[\s()-]/g, '');
  return compact.startsWith('+') ? compact : '+' + compact;
}
