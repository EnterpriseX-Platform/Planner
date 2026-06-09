"use client";
import clsx from "clsx";
import type { InputHTMLAttributes, SelectHTMLAttributes, TextareaHTMLAttributes } from "react";

const base =
  "w-full rounded-md border hairline bg-paper px-2.5 h-8 text-[13px] text-ink " +
  "placeholder:text-muted/70 focus:outline-none focus:border-accent " +
  "hover:border-[var(--color-muted-soft)] transition";

export function Input(props: InputHTMLAttributes<HTMLInputElement>) {
  return <input {...props} className={clsx(base, props.className)} />;
}

export function Select(props: SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <select
      {...props}
      className={clsx(base, "pr-8 appearance-none bg-no-repeat", props.className)}
    />
  );
}

export function Textarea(props: TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return (
    <textarea
      {...props}
      className={clsx(base.replace("h-8", "min-h-[76px] py-2 leading-relaxed"), props.className)}
    />
  );
}

export function Field({
  label,
  children,
  hint,
  required,
}: {
  label: string;
  children: React.ReactNode;
  hint?: string;
  required?: boolean;
}) {
  return (
    <label className="block">
      <div className="mb-1 flex items-baseline gap-1">
        <span className="text-[11px] font-medium text-muted tracking-tight">{label}</span>
        {required && <span className="text-accent text-[10px]">*</span>}
      </div>
      {children}
      {hint && <div className="mt-1 text-[11.5px] text-muted">{hint}</div>}
    </label>
  );
}
