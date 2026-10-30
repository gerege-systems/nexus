"use client";

import { useRef } from "react";

/**
 * A six-digit authenticator code as six boxes, one value (`value`: digits,
 * an empty box held as a space so the digits after it keep their places).
 * Typing moves to the next box, Backspace on an empty box to the one before,
 * and a pasted or autofilled code fills them all from where it lands.
 *
 * The group carries the field's name; each box says which digit it is.
 */
export default function CodeBoxes({
  value,
  onChange,
  label,
  meta,
  digitLabel,
  hint,
}: {
  value: string;
  onChange: (code: string) => void;
  label: string;
  meta?: string;
  digitLabel: (n: number) => string;
  hint?: string;
}) {
  const boxes = useRef<(HTMLInputElement | null)[]>([]);
  const digits = value.padEnd(6, " ").slice(0, 6).split("");
  const emit = (next: string[]) => onChange(next.join("").trimEnd());

  const put = (at: number, typed: string) => {
    const incoming = typed.replace(/\D/g, "");
    if (!incoming) return;
    const next = digits.slice();
    for (let i = 0; i < incoming.length && at + i < 6; i++) next[at + i] = incoming[i];
    emit(next);
    boxes.current[Math.min(at + incoming.length, 5)]?.focus();
  };

  return (
    <div className="cp-code" role="group" aria-label={label}>
      <span className="cp-code__head">
        <span>{label}</span>
        {meta ? <span className="cp-code__meta">{meta}</span> : null}
      </span>
      <span className="cp-code__boxes">
        {digits.map((digit, i) => (
          <input
            key={i}
            ref={(el) => {
              boxes.current[i] = el;
            }}
            aria-label={digitLabel(i + 1)}
            // A numeric keypad on a telephone, and no saved value: a one-time
            // code is not something a password manager should be filling.
            inputMode="numeric"
            autoComplete={i === 0 ? "one-time-code" : "off"}
            pattern="[0-9]*"
            required
            value={digit.trim()}
            onChange={(event) => {
              const typed = event.target.value;
              if (typed === "") {
                const next = digits.slice();
                next[i] = " ";
                emit(next);
                return;
              }
              // The box already holds a digit: what is new is the last one typed.
              put(i, typed.length > 1 && digit.trim() ? typed.replace(digit, "") || typed.slice(-1) : typed);
            }}
            onKeyDown={(event) => {
              if (event.key === "Backspace" && !digit.trim() && i > 0) boxes.current[i - 1]?.focus();
            }}
            onPaste={(event) => {
              event.preventDefault();
              put(i, event.clipboardData.getData("text"));
            }}
          />
        ))}
      </span>
      {hint ? <span className="cp-code__hint">{hint}</span> : null}
    </div>
  );
}
