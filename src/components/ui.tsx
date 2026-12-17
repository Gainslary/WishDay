"use client";

import React, { useEffect } from "react";
import { AnimatePresence, motion } from "motion/react";
import { X } from "lucide-react";
import { cn } from "@/lib/utils";

interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: "primary" | "secondary" | "ghost" | "sage" | "secret" | "danger";
  size?: "sm" | "md" | "lg";
}

export function Button({
  variant = "primary",
  size = "md",
  className,
  children,
  ...props
}: ButtonProps) {
  const variantStyles: Record<NonNullable<ButtonProps["variant"]>, string> = {
    primary:
      "bg-terracotta text-white hover:bg-terracotta-hover border border-transparent",
    secondary:
      "bg-surface text-ink border border-line hover:bg-soft hover:border-line-strong",
    ghost:
      "bg-transparent text-ink-secondary hover:text-ink hover:bg-soft border border-transparent",
    sage: "bg-sage text-white hover:opacity-90 border border-transparent",
    secret:
      "bg-secret text-white hover:opacity-90 border border-transparent",
    danger:
      "bg-terracotta-soft text-terracotta border border-terracotta/30 hover:bg-terracotta hover:text-white",
  };

  const sizeStyles: Record<NonNullable<ButtonProps["size"]>, string> = {
    sm: "h-8 px-3 text-xs rounded-lg gap-1.5",
    md: "h-10 px-4 text-sm rounded-xl gap-2",
    lg: "h-11 px-5 text-base rounded-xl gap-2",
  };

  return (
    <button
      className={cn(
        "inline-flex items-center justify-center font-medium whitespace-nowrap shrink-0 transition-all duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] active:scale-[0.98] disabled:opacity-50 disabled:pointer-events-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-terracotta/50 cursor-pointer",
        variantStyles[variant],
        sizeStyles[size],
        className
      )}
      {...props}
    >
      {children}
    </button>
  );
}

export function Badge({
  tone = "neutral",
  className,
  children,
}: {
  tone?: "neutral" | "terracotta" | "sage" | "secret" | "amber";
  className?: string;
  children: React.ReactNode;
}) {
  const tones = {
    neutral: "bg-soft text-ink-secondary border-line",
    terracotta: "bg-terracotta-soft text-terracotta border-terracotta/20",
    sage: "bg-sage-soft text-sage border-sage/20",
    secret: "bg-secret-soft text-secret border-secret/25",
    amber: "bg-soft text-secret border-line-strong",
  };

  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-medium border whitespace-nowrap",
        tones[tone],
        className
      )}
    >
      {children}
    </span>
  );
}

export function Input({
  className,
  ...props
}: React.InputHTMLAttributes<HTMLInputElement>) {
  return (
    <input
      className={cn(
        "w-full h-10 px-3.5 rounded-xl bg-surface text-ink text-sm border border-line placeholder:text-ink-tertiary transition-colors focus:outline-none focus:border-terracotta focus:ring-2 focus:ring-terracotta/20",
        className
      )}
      {...props}
    />
  );
}

export function Textarea({
  className,
  ...props
}: React.TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return (
    <textarea
      className={cn(
        "w-full px-3.5 py-2.5 rounded-xl bg-surface text-ink text-sm border border-line placeholder:text-ink-tertiary transition-colors focus:outline-none focus:border-terracotta focus:ring-2 focus:ring-terracotta/20 resize-y",
        className
      )}
      {...props}
    />
  );
}

export function Select({
  className,
  children,
  ...props
}: React.SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <select
      className={cn(
        "w-full h-10 px-3 rounded-xl bg-surface text-ink text-sm border border-line transition-colors focus:outline-none focus:border-terracotta focus:ring-2 focus:ring-terracotta/20",
        className
      )}
      {...props}
    >
      {children}
    </select>
  );
}

export function FieldLabel({
  children,
  required,
  hint,
}: {
  children: React.ReactNode;
  required?: boolean;
  hint?: string;
}) {
  return (
    <div className="flex items-baseline justify-between mb-1.5">
      <label className="text-sm font-medium text-ink">
        {children}
        {required && <span className="text-terracotta ml-1">*</span>}
      </label>
      {hint && <span className="text-xs text-ink-tertiary">{hint}</span>}
    </div>
  );
}

export function EmptyState({
  illustration,
  title,
  description,
  action,
}: {
  illustration?: React.ReactNode;
  title: string;
  description: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="card-surface rounded-2xl px-6 py-12 flex flex-col items-center text-center max-w-md mx-auto">
      {illustration && <div className="mb-4">{illustration}</div>}
      <h3 className="text-base font-semibold text-ink mb-1.5">{title}</h3>
      <p className="text-sm text-ink-secondary leading-6 mb-5">{description}</p>
      {action}
    </div>
  );
}

export function SkeletonCard() {
  return (
    <div className="card-surface rounded-2xl p-3 space-y-3 animate-pulse">
      <div className="aspect-[4/3] w-full rounded-xl bg-soft" />
      <div className="space-y-2 px-1 pb-1">
        <div className="h-4 w-3/4 rounded-md bg-soft" />
        <div className="h-3.5 w-1/2 rounded-md bg-soft" />
      </div>
    </div>
  );
}

export function Modal({
  open,
  onClose,
  title,
  subtitle,
  maxWidth = "max-w-xl",
  children,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  maxWidth?: string;
  children: React.ReactNode;
}) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
    };
  }, [open, onClose]);

  return (
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center sm:p-4">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.24 }}
            onClick={onClose}
            className="fixed inset-0 bg-black/40 backdrop-blur-[2px]"
          />
          <motion.div
            initial={{ opacity: 0, y: 24, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 16, scale: 0.98 }}
            transition={{ duration: 0.32, ease: [0.22, 1, 0.36, 1] }}
            className={cn(
              "relative z-10 w-full bg-surface border border-line rounded-t-3xl sm:rounded-2xl shadow-xl max-h-[90vh] flex flex-col overflow-hidden",
              maxWidth
            )}
            role="dialog"
            aria-modal="true"
            aria-label={title}
          >
            <div className="flex items-start justify-between gap-4 px-5 py-4 border-b border-line shrink-0">
              <div>
                <h2 className="text-lg font-semibold text-ink">{title}</h2>
                {subtitle && (
                  <p className="text-xs text-ink-secondary mt-0.5">{subtitle}</p>
                )}
              </div>
              <button
                type="button"
                onClick={onClose}
                className="p-1.5 rounded-lg text-ink-tertiary hover:text-ink hover:bg-soft transition-colors"
                aria-label="关闭弹窗"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="overflow-y-auto px-5 py-4 flex-1">{children}</div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}

export function UserAvatar({
  src,
  name,
  size = "md",
  className,
}: {
  src?: string | null;
  name: string;
  size?: "sm" | "md" | "lg" | "xl";
  className?: string;
}) {
  const sizes = {
    sm: "w-7 h-7 text-xs",
    md: "w-9 h-9 text-sm",
    lg: "w-12 h-12 text-base",
    xl: "w-16 h-16 text-xl",
  };

  if (src) {
    return (
      <img
        src={src}
        alt={name}
        className={cn(
          "rounded-full object-cover border border-line bg-soft shrink-0",
          sizes[size],
          className
        )}
      />
    );
  }

  return (
    <div
      className={cn(
        "rounded-full bg-terracotta-soft text-terracotta border border-terracotta/20 font-semibold flex items-center justify-center shrink-0",
        sizes[size],
        className
      )}
    >
      {name.slice(0, 1)}
    </div>
  );
}
