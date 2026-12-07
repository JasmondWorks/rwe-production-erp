/**
 * Structural form patterns composed from the primitives. A raw <input> in a
 * feature file means the next brand change or a11y fix has to go find it.
 *
 * Plain inputs register directly: {...register('name')}.
 * Anything with a non-native value — Select, Checkbox, Switch, Radio, Date,
 * File, MultiText, YesNo, SelectWithOther — needs a react-hook-form
 * <Controller>.
 */
export { Field, fieldAria, type FieldProps, type BaseFieldProps } from './field';
export { InputField, type InputFieldProps } from './input-field';
export { TextareaField, type TextareaFieldProps } from './textarea-field';
export { SelectField, type SelectFieldProps } from './select-field';
export { CheckboxField, type CheckboxFieldProps } from './checkbox-field';
export { SwitchField, type SwitchFieldProps } from './switch-field';
export { RadioField, type RadioFieldProps } from './radio-field';
export {
  DateField,
  todayLocal,
  toLocalDateString,
  type DateFieldProps,
} from './date-field';
export { FileField, type FileFieldProps } from './file-field';
export { YesNoField, type YesNoFieldProps } from './yes-no-field';
export {
  SelectWithOtherField,
  OTHER_VALUE,
  type SelectWithOtherFieldProps,
} from './select-with-other-field';
export { MultiTextField, type MultiTextFieldProps } from './multi-text-field';
export type { SelectOption } from './types';
