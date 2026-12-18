"use client";

import { useId } from "react";
import { SCALE_LABELS, type Question } from "@/lib/usability/questions";

type Props = {
  question: Question;
  value: string | number | undefined;
  onChange: (value: string | number) => void;
  invalid: boolean;
};

/** One questionnaire field: single choice, 1–5 scale or free text. */
export function Field({ question, value, onChange, invalid }: Props) {
  const id = useId();
  const legend = (
    <legend id={`${id}-label`} className="font-medium text-stone-900">
      {question.label}
      {!question.required && <span className="ml-1 text-sm font-normal text-stone-400">(vabatahtlik)</span>}
    </legend>
  );
  const error = invalid && <p className="mt-2 text-sm text-rose-600">Palun vasta sellele küsimusele.</p>;

  if (question.kind === "choice") {
    return (
      <fieldset>
        {legend}
        <div className="mt-3 grid gap-2 sm:grid-cols-2">
          {question.options.map((option) => {
            const checked = value === option.value;
            return (
              <label
                key={option.value}
                className={`flex cursor-pointer items-center gap-3 rounded-xl px-4 py-3 ring-1 transition ${
                  checked ? "bg-emerald-50 ring-2 ring-emerald-500" : invalid ? "ring-rose-300" : "ring-stone-200 hover:bg-stone-50"
                }`}
              >
                <input
                  type="radio"
                  name={id}
                  value={option.value}
                  checked={checked}
                  onChange={() => onChange(option.value)}
                  className="h-4 w-4 accent-emerald-600"
                />
                <span className="text-stone-800">{option.label}</span>
              </label>
            );
          })}
        </div>
        {error}
      </fieldset>
    );
  }

  if (question.kind === "scale") {
    return (
      <fieldset>
        {legend}
        <div className="mt-3 grid grid-cols-5 gap-2">
          {[1, 2, 3, 4, 5].map((n) => {
            const checked = value === n;
            return (
              <label
                key={n}
                className={`flex h-12 cursor-pointer items-center justify-center rounded-xl text-lg font-semibold ring-1 transition ${
                  checked
                    ? "bg-emerald-600 text-white ring-emerald-600"
                    : invalid
                      ? "text-stone-700 ring-rose-300"
                      : "text-stone-700 ring-stone-200 hover:bg-stone-50"
                }`}
              >
                <input type="radio" name={id} value={n} checked={checked} onChange={() => onChange(n)} className="sr-only" />
                {n}
              </label>
            );
          })}
        </div>
        <div className="mt-1.5 flex justify-between text-xs text-stone-500">
          <span>{SCALE_LABELS.min}</span>
          <span>{SCALE_LABELS.max}</span>
        </div>
        {error}
      </fieldset>
    );
  }

  const common = {
    id,
    value: typeof value === "string" ? value : "",
    onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => onChange(e.target.value),
    maxLength: 4000,
    className: `mt-2 w-full rounded-xl bg-white px-4 py-3 text-base text-stone-900 ring-1 placeholder:text-stone-400 focus:outline-none focus:ring-2 focus:ring-emerald-500 ${
      invalid ? "ring-rose-300" : "ring-stone-300"
    }`,
  };
  return (
    <div>
      <label htmlFor={id} className="font-medium text-stone-900">
        {question.label}
        {!question.required && <span className="ml-1 text-sm font-normal text-stone-400">(vabatahtlik)</span>}
      </label>
      {question.hint && <p className="text-sm text-stone-500">{question.hint}</p>}
      {question.short ? <input type="text" autoComplete="off" {...common} /> : <textarea rows={3} {...common} />}
      {error}
    </div>
  );
}
