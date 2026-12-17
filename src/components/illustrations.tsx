import React from "react";

export function BrandMark({ className = "w-8 h-8" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 40 40"
      fill="none"
      className={className}
      aria-hidden="true"
    >
      <rect
        x="2"
        y="2"
        width="36"
        height="36"
        rx="11"
        className="fill-terracotta-soft stroke-terracotta/30"
        strokeWidth="1.5"
      />
      <path
        d="M11.5 20.5c0-4.694 3.806-8.5 8.5-8.5s8.5 3.806 8.5 8.5V29h-17v-8.5z"
        className="fill-surface stroke-terracotta"
        strokeWidth="1.9"
        strokeLinejoin="round"
      />
      <path
        d="M14.5 14.5L20 10l5.5 4.5"
        className="stroke-terracotta"
        strokeWidth="1.9"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="20" cy="21" r="2.6" className="fill-sage" />
    </svg>
  );
}

export function GiftBoxIllustration({ className = "w-28 h-28" }: { className?: string }) {
  return (
    <svg viewBox="0 0 120 120" fill="none" className={className} aria-hidden="true">
      <circle cx="60" cy="60" r="48" className="fill-soft" />
      <rect
        x="30"
        y="48"
        width="60"
        height="42"
        rx="8"
        className="fill-surface stroke-line-strong"
        strokeWidth="2"
      />
      <rect
        x="26"
        y="38"
        width="68"
        height="13"
        rx="5"
        className="fill-terracotta-soft stroke-terracotta"
        strokeWidth="2"
      />
      <path d="M60 38v52" className="stroke-terracotta" strokeWidth="2" />
      <path
        d="M60 38c-4-9-15-11-17-5s8 9 17 5zM60 38c4-9 15-11 17-5s-8 9-17 5z"
        className="fill-terracotta-soft stroke-terracotta"
        strokeWidth="2"
        strokeLinejoin="round"
      />
      <circle cx="94" cy="28" r="3" className="fill-sage" />
      <circle cx="22" cy="74" r="2.5" className="fill-terracotta/50" />
    </svg>
  );
}

export function SecretEnvelopeIllustration({
  className = "w-28 h-28",
}: {
  className?: string;
}) {
  return (
    <svg viewBox="0 0 120 120" fill="none" className={className} aria-hidden="true">
      <circle cx="60" cy="60" r="48" className="fill-secret-soft" />
      <rect
        x="26"
        y="40"
        width="68"
        height="46"
        rx="8"
        className="fill-surface stroke-secret/60"
        strokeWidth="2"
      />
      <path
        d="M27 42l33 24 33-24"
        className="stroke-secret/70"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle
        cx="60"
        cy="63"
        r="10"
        className="fill-secret-soft stroke-secret"
        strokeWidth="2"
      />
      <path
        d="M57 63a3 3 0 016 0v3h-6v-3z"
        className="fill-secret"
      />
    </svg>
  );
}

export function CalendarDoodleIllustration({
  className = "w-24 h-24",
}: {
  className?: string;
}) {
  return (
    <svg viewBox="0 0 100 100" fill="none" className={className} aria-hidden="true">
      <rect
        x="16"
        y="22"
        width="68"
        height="62"
        rx="12"
        className="fill-surface stroke-line-strong"
        strokeWidth="2"
      />
      <path
        d="M16 38h68"
        className="stroke-line-strong"
        strokeWidth="2"
      />
      <path
        d="M34 14v12M66 14v12"
        className="stroke-terracotta"
        strokeWidth="2.5"
        strokeLinecap="round"
      />
      <circle cx="35" cy="54" r="3.5" className="fill-muted" />
      <circle cx="50" cy="54" r="3.5" className="fill-terracotta" />
      <circle cx="65" cy="54" r="3.5" className="fill-muted" />
      <circle cx="35" cy="69" r="3.5" className="fill-muted" />
      <circle cx="50" cy="69" r="3.5" className="fill-sage" />
      <circle cx="65" cy="69" r="3.5" className="fill-muted" />
    </svg>
  );
}
