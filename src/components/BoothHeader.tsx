import Link from "next/link";
import React from "react";

interface BoothHeaderProps {
  title?: string;
  rightSlot?: React.ReactNode;
}

export function BoothHeader({
  title = process.env.NEXT_PUBLIC_BOOTH_TITLE || "SNAPSTRIP BOOTH",
  rightSlot,
}: BoothHeaderProps) {
  return (
    <header className="no-print border-b border-booth-border bg-booth-cream/90 backdrop-blur-sm">
      <div className="mx-auto flex max-w-5xl items-center justify-between px-4 py-3 sm:px-6">
        <Link href="/" className="group flex items-center gap-2">
          <span className="text-sm text-booth-crimson transition-transform group-hover:rotate-45">
            ✦
          </span>
          <span className="border border-booth-ink/25 bg-booth-parchment px-2.5 py-0.5 font-mono text-xs font-bold uppercase tracking-[0.18em] text-booth-ink">
            {title}
          </span>
          <span className="text-sm text-booth-crimson transition-transform group-hover:-rotate-45">
            ✦
          </span>
        </Link>

        <div className="flex items-center gap-2">{rightSlot}</div>
      </div>
    </header>
  );
}
