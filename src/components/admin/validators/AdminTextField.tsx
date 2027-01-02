/** One labelled text field with a help line and its error. */

import {
  ADMIN_FIELD_ERROR_CLASS,
  ADMIN_INPUT_CLASS,
  ADMIN_LABEL_CLASS,
  ADMIN_TEXTAREA_CLASS,
} from "@/components/admin/validators/form-classes";

export function AdminTextField({
  id,
  label,
  help,
  max,
  multiline = false,
  value,
  error,
  inputRef,
  onChange,
}: {
  id: string;
  label: string;
  help: string;
  max: number;
  multiline?: boolean;
  value: string;
  error: string | undefined;
  inputRef: (el: HTMLInputElement | HTMLTextAreaElement | null) => void;
  onChange: (value: string) => void;
}) {
  const shared = {
    id,
    value,
    maxLength: max,
    "aria-invalid": error !== undefined,
    "aria-describedby": error !== undefined ? `${id}-error ${id}-help` : `${id}-help`,
    ref: inputRef,
  };
  return (
    <div className="flex flex-col gap-2">
      <label htmlFor={id} className={ADMIN_LABEL_CLASS}>
        {label}
      </label>
      <p id={`${id}-help`} className="font-serif text-bcc-text-secondary">
        {help}
      </p>
      {multiline ? (
        <textarea
          {...shared}
          rows={3}
          onChange={(e) => onChange(e.target.value)}
          className={ADMIN_TEXTAREA_CLASS}
        />
      ) : (
        <input
          {...shared}
          type="text"
          autoComplete="off"
          onChange={(e) => onChange(e.target.value)}
          className={ADMIN_INPUT_CLASS}
        />
      )}
      {error !== undefined && (
        <p id={`${id}-error`} role="alert" className={ADMIN_FIELD_ERROR_CLASS}>
          {error}
        </p>
      )}
    </div>
  );
}
