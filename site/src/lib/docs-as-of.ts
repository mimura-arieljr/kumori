// Month of the newest lesson check, such as "December 2026" (UTC, so the build machine's zone does not matter).
export function docsAsOf(lastChecked: string[]): string {
  if (lastChecked.length === 0) throw new Error('docsAsOf needs at least one date');
  const newest = [...lastChecked].sort().at(-1)!;
  return new Date(`${newest}T00:00:00Z`).toLocaleDateString('en-GB', { month: 'long', year: 'numeric', timeZone: 'UTC' });
}
