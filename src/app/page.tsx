"use client";

import React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Camera, QrCode, Sparkles } from "lucide-react";
import { BoothHeader } from "@/components/BoothHeader";
import { BoothIllustration } from "@/components/BoothIllustration";
import { JoinCollabPanel } from "@/components/JoinCollabPanel";

export default function HomePage() {
  const router = useRouter();

  const handleStartDirectSession = async () => {
    try {
      const res = await fetch("/api/sessions", { method: "POST" });
      const data = (await res.json()) as { session: { id: string } };
      router.push(`/booth/${data.session.id}`);
    } catch {
      router.push(`/booth/demo-${Date.now().toString(36)}`);
    }
  };

  return (
    <div className="min-h-screen">
      <BoothHeader
        rightSlot={
          <Link
            href="/kiosk"
            className="inline-flex items-center gap-1.5 rounded-sm border border-booth-ink/30 bg-white px-3 py-1.5 font-mono text-[11px] font-bold uppercase tracking-wider text-booth-ink hover:border-booth-crimson hover:text-booth-crimson"
          >
            <QrCode className="h-3.5 w-3.5" />
            Kiosk QR Mode
          </Link>
        }
      />

      <main className="mx-auto max-w-5xl px-4 py-10 sm:px-6 sm:py-14">
        <div className="grid items-center gap-10 md:grid-cols-12">
          {/* Left Editorial Pitch (Reference Video Style) */}
          <div className="space-y-6 md:col-span-7">
            <div className="space-y-1">
              <div className="font-mono text-xs font-bold uppercase tracking-[0.2em] text-booth-crimson">
                ✦ QR-TRIGGERED PHOTO BOOTH ✦
              </div>
              <h1 className="font-display text-5xl font-bold uppercase leading-[0.95] tracking-tight text-booth-crimson sm:text-7xl">
                4 POSES
                <br />
                1 STRIP
                <br />
                AUTO PRINT
              </h1>
            </div>

            <p className="max-w-lg text-base leading-relaxed text-booth-ink/85">
              Scan the booth QR code on your phone, snap 4 live poses, upload
              from your gallery, or split the frame 50/50 with a friend—then
              preview your photo strip and confirm to print automatically.
            </p>

            {/* How It Works Card */}
            <div className="max-w-md rounded-sm border border-booth-border bg-booth-parchment/80 p-4">
              <div className="mb-2.5 font-mono text-[11px] font-bold uppercase tracking-[0.18em] text-booth-ink">
                HOW IT WORKS
              </div>
              <ul className="space-y-2 text-sm text-booth-ink/90">
                <li className="flex items-center gap-2.5">
                  <span className="font-mono text-xs font-bold text-booth-crimson">01</span>
                  <span>Scan the QR code from the Kiosk display</span>
                </li>
                <li className="flex items-center gap-2.5">
                  <span className="font-mono text-xs font-bold text-booth-crimson">02</span>
                  <span>Take 4 live photos or upload from gallery</span>
                </li>
                <li className="flex items-center gap-2.5">
                  <span className="font-mono text-xs font-bold text-booth-crimson">03</span>
                  <span>Inspect your dispensed 4-photo strip</span>
                </li>
                <li className="flex items-center gap-2.5">
                  <span className="font-mono text-xs font-bold text-booth-crimson">04</span>
                  <span>Tap Confirm &amp; Print — prints instantly!</span>
                </li>
              </ul>
            </div>

            {/* Action Buttons */}
            <div className="flex flex-wrap items-center gap-3 pt-1">
              <Link
                href="/kiosk"
                className="inline-flex items-center gap-2 rounded-sm bg-booth-crimson px-6 py-3.5 font-display text-lg font-bold uppercase tracking-wider text-booth-cream shadow-sm transition-colors hover:bg-booth-crimsonDark"
              >
                <QrCode className="h-5 w-5" />
                OPEN KIOSK QR DISPLAY →
              </Link>

              <button
                type="button"
                onClick={handleStartDirectSession}
                className="inline-flex items-center gap-2 rounded-sm border border-booth-ink/40 bg-white px-5 py-3.5 font-display text-lg font-bold uppercase tracking-wider text-booth-ink transition-colors hover:border-booth-crimson hover:text-booth-crimson"
              >
                <Camera className="h-5 w-5" />
                TRY BOOTH NOW
              </button>
            </div>

            {/* Join a Friend's Split Frame */}
            <JoinCollabPanel className="max-w-md" />
          </div>

          {/* Right: Retro Booth Cabinet Graphic */}
          <div className="flex flex-col items-center md:col-span-5">
            <BoothIllustration />
            <p className="mt-4 flex items-center gap-1.5 font-mono text-[11px] uppercase tracking-widest text-booth-muted">
              <Sparkles className="h-3.5 w-3.5 text-booth-crimson" />
              Works on iOS, Android &amp; Desktop
            </p>
          </div>
        </div>
      </main>
    </div>
  );
}
