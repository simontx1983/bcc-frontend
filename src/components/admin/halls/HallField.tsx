/**
 * HallField — one labelled input of the Add a Hall and Edit forms: the
 * mono label, the input (or a serif textarea), a static hint, an optional
 * extra block (the address preview), the disabled reason, and the inline
 * error. Theme-aware app surface family; 44px controls (form-classes).
 *
 * A disabled field stays visible with its reason under it (F-321), and
 * the input points at that reason with `aria-describedby`.
 */

import type { ReactNode, Ref } from "react";

import {
  ADMIN_FIELD_ERROR_CLASS,
  ADMIN_INPUT_CLASS,
  ADMIN_LABEL_CLASS,
  ADMIN_TEXTAREA_CLASS,
} from "@/components/admin/validators/form-classes";
import { DisabledReason } from "@/components/ui/DisabledReason";

const DISABLED_CLASS = " disabled:cursor-not-allowed disabled:opacity-50";

interface HallFieldBaseProps {
  id: string;
  /** Upper-case micro-label, e.g. "NAME". */
  label: string;
  value: string;
  onChange: (value: string) => void;
  maxLength: number;
  hint?: string | undefined;
  /** Shown under the input when the field is invalid. */
  error?: string | undefined;
  /** Non-null disables the field and explains why. */
  disabledReason?: string | null | undefined;
  /** Rendered under the hint, e.g. the address preview; describe it with `extraId`. */
  extra?: ReactNode;
  extraId?: string | undefined;
}

type HallFieldProps = HallFieldBaseProps &
  (
    | { multiline?: false; inputRef?: Ref<HTMLInputElement>; autoCapitalizeOff?: boolean }
    | { multiline: true; textareaRef?: Ref<HTMLTextAreaElement> }
  );

export function HallField(props: HallFieldProps) {
  const { id, label, value, onChange, maxLength, hint, error, disabledReason, extra, extraId } =
    props;
  const disabled = disabledReason !== undefined && disabledReason !== null;
  const hintId = `${id}-hint`;
  const reasonId = `${id}-reason`;
  const errorId = `${id}-error`;
  const describedBy =
    [
      hint !== undefined ? hintId : null,
      extraId ?? null,
      disabled ? reasonId : null,
      error !== undefined ? errorId : null,
    ]
      .filter((v): v is string => v !== null)
      .join(" ") || undefined;

  const shared = {
    id,
    value,
    maxLength,
    disabled,
    "aria-invalid": error !== undefined,
    "aria-describedby": describedBy,
  };

  return (
    <div className="flex flex-col gap-2">
      <label htmlFor={id} className={ADMIN_LABEL_CLASS}>
        {label}
      </label>
      {props.multiline === true ? (
        <textarea
          {...shared}
          ref={props.textareaRef}
          rows={4}
          onChange={(e) => onChange(e.target.value)}
          className={ADMIN_TEXTAREA_CLASS + DISABLED_CLASS}
        />
      ) : (
        <input
          {...shared}
          ref={props.inputRef}
          type="text"
          onChange={(e) => onChange(e.target.value)}
          {...(props.autoCapitalizeOff === true
            ? { autoCapitalize: "none", autoCorrect: "off", spellCheck: false, autoComplete: "off" }
            : {})}
          className={ADMIN_INPUT_CLASS + DISABLED_CLASS}
        />
      )}
      {hint !== undefined && (
        <p id={hintId} className="bcc-mono text-[10px] tracking-[0.06em] text-bcc-text-secondary">
          {hint}
        </p>
      )}
      {extra}
      {disabled && <DisabledReason id={reasonId}>{disabledReason}</DisabledReason>}
      {error !== undefined && (
        <p id={errorId} role="alert" className={ADMIN_FIELD_ERROR_CLASS}>
          {error}
        </p>
      )}
    </div>
  );
}
