import React from "react";
import Image from "next/image";

export function BrandMark({ className = "w-8 h-8" }: { className?: string }) {
  return (
    <svg viewBox="0 0 40 40" className={className} aria-hidden="true">
      <path className="fill-terracotta" d="M3 18.4c0-2.6.8-4.2 2.9-6L15.8 4a6.5 6.5 0 0 1 8.4 0l9.9 8.4c2.1 1.8 2.9 3.4 2.9 6V30a7 7 0 0 1-7 7H10a7 7 0 0 1-7-7Z" />
      <path className="fill-on-accent" d="M20 30c-1.2-.9-8-5.3-8-10.1 0-4.8 5.7-6.1 8-2.3 2.3-3.8 8-2.5 8 2.3 0 4.8-6.8 9.2-8 10.1Z" />
    </svg>
  );
}

export function WishdayCats({ className }: { className: string }) {
  return (
    <Image
      loading="eager"
      src="/wishday-cats.webp"
      alt=""
      width={1200}
      height={800}
      className={className}
    />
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
