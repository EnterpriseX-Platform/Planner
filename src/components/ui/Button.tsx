"use client";
import clsx from "clsx";
import type { ButtonHTMLAttributes, ReactNode } from "react";

type Variant = "primary" | "ghost" | "outline" | "subtle" | "danger";
type Size = "sm" | "md";

type Props = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: Variant;
  size?: Size;
};

export function Button({ variant = "outline", size = "md", className, children, ...rest }: Props) {
  return (
    <button
      {...rest}
      className={clsx(
        "inline-flex items-center gap-1.5 font-medium select-none rounded-md transition",
        "disabled:opacity-50 disabled:cursor-not-allowed",
        size === "sm" ? "h-7 px-2.5 text-[12px]" : "h-8 px-3 text-[12.5px]",
        variant === "primary" && "bg-ink text-paper hover:opacity-90",
        variant === "outline" &&
          "border hairline bg-paper text-ink hover:border-[var(--color-muted-soft)]",
        variant === "ghost" && "text-ink-soft hover:bg-paper-deep",
        variant === "subtle" && "bg-paper-deep text-ink-soft hover:bg-[var(--color-panel)]",
        variant === "danger" && "text-[#E5484D] hover:bg-[#FEEBEC]",
        className,
      )}
    >
      {children}
    </button>
  );
}

export function IconButton({
  children,
  className,
  ...rest
}: ButtonHTMLAttributes<HTMLButtonElement> & { children: ReactNode }) {
  return (
    <button
      {...rest}
      className={clsx(
        "inline-flex h-7 w-7 items-center justify-center rounded-md",
        "text-muted hover:text-ink hover:bg-paper-deep transition",
        className,
      )}
    >
      {children}
    </button>
  );
}
