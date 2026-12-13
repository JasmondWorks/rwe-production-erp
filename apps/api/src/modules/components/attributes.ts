import type { CategoryField } from '@erp/contracts/modules/categories/dtos/index';

import type { ErrorDetail } from '../../shared/errors/app-error.js';

/**
 * Checks a component's attribute values against its category's fields.
 *
 * Blanks are dropped from `values`, so an untouched optional input is simply
 * absent rather than stored as "".
 */
export function checkAttributes(
  fields: readonly CategoryField[],
  input: Readonly<Record<string, string>>,
): { values: Record<string, string>; problems: ErrorDetail[] } {
  const values: Record<string, string> = {};
  const problems: ErrorDetail[] = [];
  const reject = (key: string, message: string) =>
    problems.push({ in: 'body', path: `attributes.${key}`, message });

  const known = new Set(fields.map((field) => field.key));
  for (const key of Object.keys(input)) {
    if (!known.has(key)) reject(key, 'Not a field of this category');
  }

  for (const field of fields) {
    const value = input[field.key] ?? '';
    if (value === '') {
      if (field.required) reject(field.key, `${field.label} is required`);
    } else if (field.type === 'number' && !Number.isFinite(Number(value))) {
      reject(field.key, `${field.label} must be a number`);
    } else if (field.type === 'select' && !field.options?.includes(value)) {
      reject(field.key, `${field.label} must be one of the listed choices`);
    } else {
      values[field.key] = value;
    }
  }

  return { values, problems };
}
