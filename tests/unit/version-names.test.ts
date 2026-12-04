// Which src/ directories are versions, and which is newest: .vitepress/version-names.ts.
import { describe, expect, test } from 'vitest';
import { compareVersions, isVersionName, newestVersion } from '../../.vitepress/version-names.ts';

describe('isVersionName', () => {
  test.each(['1.0', '2.3', '10.12', '1.x', '12.x'])('%s is a version', (name) => {
    expect(isVersionName(name)).toBe(true);
  });

  test.each(['1', 'v1.0', '1.X', '1.x.1', 'x.1', '1.0.0', '1.', '.1', 'demo', 'public', 'assets', ''])(
    '%s is not',
    (name) => {
      expect(isVersionName(name)).toBe(false);
    }
  );
});

describe('ordering', () => {
  test('newest first, compared as numbers', () => {
    expect(['1.0', '10.0', '9.0', '2.0', '9.10', '9.2'].sort(compareVersions)).toEqual([
      '10.0',
      '9.10',
      '9.2',
      '9.0',
      '2.0',
      '1.0',
    ]);
  });

  test('a major-only version sorts by its major, above any minor of the same major', () => {
    expect(['1.x', '2.x', '10.x', '3.x'].sort(compareVersions)).toEqual(['10.x', '3.x', '2.x', '1.x']);
    expect(['1.0', '1.x', '2.0'].sort(compareVersions)).toEqual(['2.0', '1.x', '1.0']);
  });

  test('newestVersion picks the default version', () => {
    expect(newestVersion(['1.x', '2.x'])).toBe('2.x');
    expect(newestVersion(['9.0', '10.0'])).toBe('10.0');
    expect(newestVersion([])).toBeUndefined();
  });

  test('does not reorder the list it is given', () => {
    const names = ['1.0', '2.0'];

    newestVersion(names);
    expect(names).toEqual(['1.0', '2.0']);
  });
});
