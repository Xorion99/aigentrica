// The versions of AIgentrica in the panel (F167-12): which one is newer, and when the notice after an update shows.

const parts = (version: string) => version.split(".").map(Number);
/** true if `a` is newer than `b`; both x.y.z, as the server gives them. */
export function newer(a: string, b: string): boolean {
  const [x, y] = [parts(a), parts(b)];
  const i = x.findIndex((n, at) => n !== y[at]);
  return i >= 0 && x[i]! > y[i]!;
}

/**
 * The notice after an update, from the last version seen in this browser: it shows for a newer one. Not at the first visit
 * (nothing saved, `save`), nor back on an older version, whose news was already seen.
 */
export function noticeOf(seen: string | null, current: string): { show: boolean; save: boolean } {
  if (seen === null || !/^\d+\.\d+\.\d+$/.test(seen)) return { show: false, save: true };
  return { show: newer(current, seen), save: false };
}

/** The version to announce as not installed yet: the first newer than every one installed, also one waiting for a restart. */
export const notInstalled = (published: readonly (string | null | undefined)[], installed: readonly (string | null | undefined)[]): string | null =>
  published.find((v) => v && installed.every((i) => !i || newer(v, i))) ?? null;

const REPO = "https://github.com/flgisimone/aigentrica/releases";
export const releaseUrl = (version?: string): string => (version ? `${REPO}/tag/v${version}` : REPO);
