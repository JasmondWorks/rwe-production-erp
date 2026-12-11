import { describe, expect, it } from 'vitest';

import { checkAttributes } from '../../src/modules/components/attributes.js';

const FIELDS = [
  { key: 'power', label: 'Power', type: 'number' as const, required: true },
  { key: 'tol', label: 'Tolerance', type: 'select' as const, options: ['1%', '5%'], required: false },
];

const problemsFor = (input: Record<string, string>) =>
  checkAttributes(FIELDS, input).problems.map((problem) => problem.path);

describe('checkAttributes', () => {
  it('keeps valid values and drops blanks', () => {
    expect(checkAttributes(FIELDS, { power: '0.25', tol: '' })).toEqual({
      values: { power: '0.25' },
      problems: [],
    });
  });

  it('names each field that is wrong', () => {
    expect(problemsFor({})).toEqual(['attributes.power']);
    expect(problemsFor({ power: 'lots' })).toEqual(['attributes.power']);
    expect(problemsFor({ power: '1', tol: '3%' })).toEqual(['attributes.tol']);
    expect(problemsFor({ power: '1', nope: 'x' })).toEqual(['attributes.nope']);
  });
});
