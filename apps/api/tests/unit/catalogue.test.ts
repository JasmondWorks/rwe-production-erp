import { describe, expect, it } from 'vitest';

import { categoryField } from '@erp/contracts/modules/categories/dtos/index';

import { CATALOGUE } from '../../prisma/catalogue.js';

/**
 * The seed validates the catalogue before it writes, but only when someone
 * runs it — against a real database, by which point a typo has already cost a
 * round trip to Neon and a confusing failure. These are the same rules at
 * build time.
 *
 * They matter more than usual now: the catalogue is the ONLY source of the
 * options a component can be composed from, so an empty or duplicated list is
 * not a cosmetic problem. It is a part somebody cannot enter.
 */
describe('catalogue', () => {
  it('has the twelve system categories, each named once', () => {
    const names = CATALOGUE.map((category) => category.name);
    expect(names).toHaveLength(12);
    expect(new Set(names).size).toBe(12);
  });

  describe.each(CATALOGUE.map((category) => [category.name, category] as const))(
    '%s',
    (_name, category) => {
      const axes = [
        ['nameOptions', category.nameOptions],
        ['valueOptions', category.valueOptions],
        ['packageOptions', category.packageOptions],
        ...category.fields.map((field) => [`field "${field.key}"`, field.options ?? []] as const),
      ] as const;

      it.each(axes)('%s is a usable option list', (_what, options) => {
        // Empty means "unconstrained", which is fine for a user-made category
        // but never for a seeded one — it would silently reopen free text.
        expect(options.length).toBeGreaterThan(0);
        expect(options.filter((option) => option.trim() === '')).toEqual([]);
        expect(new Set(options).size).toBe(options.length);
      });

      it('has unique field keys', () => {
        const keys = category.fields.map((field) => field.key);
        expect(new Set(keys).size).toBe(keys.length);
      });

      it('declares every field as a closed select', () => {
        // A number or text field renders as a free input, which is how one
        // voltage rating becomes "50", "50V" and "50 V".
        expect(category.fields.filter((field) => field.type !== 'select')).toEqual([]);
      });

      it('passes the contract schema the API validates against', () => {
        for (const field of category.fields) {
          const parsed = categoryField.safeParse(field);
          expect(parsed.success, `${field.key}: ${JSON.stringify(parsed.error?.issues)}`).toBe(true);
        }
      });
    },
  );

  it('marks a discriminator only where one is needed', () => {
    // Every rating in the SKU makes it less readable, so this stays small and
    // deliberate. If it grows, something has gone wrong.
    const discriminators = CATALOGUE.flatMap((category) =>
      category.fields.filter((field) => field.inSku).map((field) => `${category.name}/${field.key}`),
    );
    expect(discriminators).toEqual([
      'Resistors/tolerance',
      'Ceramic Capacitors/voltage',
      'Electrolytic Capacitors/voltage',
    ]);
  });
});
