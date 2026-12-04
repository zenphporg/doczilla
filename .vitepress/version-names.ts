// Which src/ directories are docs versions, and how they order. Shared by the version builder
// (bin/scripts/versionBuilder.ts) and the site config (the default version is the newest one).
//
// A version is `<major>.<minor>` (1.0, 2.3) or `<major>.x` (1.x) for docs versioned by major
// only. Ordering is numeric, so 10.0 is newer than 9.0; `x` sorts above any minor of its major.

const VERSION = /^(\d+)\.(\d+|x)$/;

export const isVersionName = (name: string): boolean => VERSION.test(name);

const parts = (name: string): [number, number] => {
  const [, major, minor] = name.match(VERSION) ?? [];

  return [Number(major ?? -1), minor === 'x' ? Infinity : Number(minor ?? -1)];
};

/** Newest first. */
export const compareVersions = (a: string, b: string): number => {
  const [aMajor, aMinor] = parts(a);
  const [bMajor, bMinor] = parts(b);

  return bMajor - aMajor || (bMinor === aMinor ? 0 : bMinor > aMinor ? 1 : -1);
};

/** The newest of `names`, or undefined when there are none. */
export const newestVersion = (names: string[]): string | undefined => [...names].sort(compareVersions)[0];
