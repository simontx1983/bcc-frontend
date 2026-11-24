/**
 * AdminNoteField — the optional free-text note on a validator admin write
 * (revoke, cancel, staff team add and remove). Plain text, at most
 * `ADMIN_NOTE_MAX` characters, as every admin route accepts. A 422 on the
 * note lands back here through `error`.
 */

import {
  ADMIN_FIELD_ERROR_CLASS,
  ADMIN_LABEL_CLASS,
  ADMIN_TEXTAREA_CLASS,
} from "@/components/admin/validators/form-classes";

/** The server's cap on every admin note. */
export const ADMIN_NOTE_MAX = 2000;

export interface AdminNoteFieldProps {
  id: string;
  /** The label in the admin label style, e.g. "NOTE". "(optional)" follows it. */
  label: string;
  value: string;
  onChange: (value: string) => void;
  error: string | undefined;
  textareaRef: React.Ref<HTMLTextAreaElement>;
  placeholder?: string;
}

export function AdminNoteField({
  id,
  label,
  value,
  onChange,
  error,
  textareaRef,
  placeholder,
}: AdminNoteFieldProps) {
  return (
    <div className="flex flex-col gap-2">
      <label htmlFor={id} className={ADMIN_LABEL_CLASS}>
        {label} <span className="tracking-normal">(optional)</span>
      </label>
      <textarea
        ref={textareaRef}
        id={id}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        rows={2}
        maxLength={ADMIN_NOTE_MAX}
        placeholder={placeholder}
        aria-invalid={error !== undefined}
        aria-describedby={error !== undefined ? `${id}-error` : undefined}
        className={ADMIN_TEXTAREA_CLASS}
      />
      {error !== undefined && (
        <p id={`${id}-error`} role="alert" className={ADMIN_FIELD_ERROR_CLASS}>
          {error}
        </p>
      )}
    </div>
  );
}
