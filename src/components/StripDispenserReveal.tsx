"use client";

import React, { useEffect, useState } from "react";
import {
  CheckCircle2,
  Download,
  Loader2,
  Printer,
  RotateCcw,
  Sparkles,
  AlertCircle,
} from "lucide-react";
import { STRIP_THEMES } from "@/lib/filters";
import { renderPhotoStrip, renderPrintableSheet } from "@/lib/stripRenderer";
import {
  LookId,
  PhotoFrameItem,
  PrintJob,
  PrintLayoutMode,
  StripThemeId,
} from "@/lib/types";

interface StripDispenserRevealProps {
  sessionId: string;
  photos: PhotoFrameItem[];
  look: LookId;
  onEditPhotos: () => void;
  onStartNewSession?: () => void;
}

export function StripDispenserReveal({
  sessionId,
  photos,
  look,
  onEditPhotos,
  onStartNewSession,
}: StripDispenserRevealProps) {
  const [theme, setTheme] = useState<StripThemeId>("cream");
  const [caption, setCaption] = useState(
    process.env.NEXT_PUBLIC_BOOTH_FOOTER || "SNAPSTRIP • WINTER '26"
  );
  const [layout, setLayout] = useState<PrintLayoutMode>("4x6-double");
  const [stripDataUrl, setStripDataUrl] = useState<string | null>(null);
  const [rendering, setRendering] = useState(true);
  const [revealKey, setRevealKey] = useState(0);

  const [submitting, setSubmitting] = useState(false);
  const [printJob, setPrintJob] = useState<PrintJob | null>(null);
  const [printError, setPrintError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    setRendering(true);
    renderPhotoStrip({ photos, look, theme, caption })
      .then((url) => {
        if (!active) return;
        setStripDataUrl(url);
        setRendering(false);
      })
      .catch((err) => {
        console.error(err);
        if (active) setRendering(false);
      });

    return () => {
      active = false;
    };
  }, [photos, look, theme, caption]);

  // Poll print job status once submitted
  useEffect(() => {
    if (!printJob) return;
    if (printJob.status === "completed" || printJob.status === "failed") return;

    const timer = setInterval(async () => {
      try {
        const res = await fetch(`/api/print/${printJob.id}`);
        if (!res.ok) return;
        const data = (await res.json()) as { job: PrintJob };
        setPrintJob(data.job);
      } catch {
        // ignore transient network glitches while polling
      }
    }, 1500);

    return () => clearInterval(timer);
  }, [printJob]);

  const handleSaveDigital = () => {
    if (!stripDataUrl) return;
    const link = document.createElement("a");
    link.href = stripDataUrl;
    link.download = `snapstrip-${sessionId}.png`;
    link.click();
  };

  const handleConfirmAndPrint = async () => {
    if (!stripDataUrl || submitting || printJob) return;
    setSubmitting(true);
    setPrintError(null);

    try {
      const printableImage = await renderPrintableSheet(stripDataUrl, layout);
      const res = await fetch("/api/print", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          sessionId,
          imageBase64: printableImage,
          layout,
          theme,
          look,
          caption,
        }),
      });

      const data = (await res.json()) as { job?: PrintJob; error?: string };
      if (!res.ok || !data.job) {
        throw new Error(data.error || "Failed to send strip to printer.");
      }

      setPrintJob(data.job);
    } catch (err) {
      setPrintError(err instanceof Error ? err.message : "Could not print right now.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="text-center">
        <span className="font-mono text-[11px] font-bold uppercase tracking-[0.18em] text-booth-crimson">
          {printJob ? "AUTO-PRINT CONFIRMED" : "PREVIEW & APPROVE"}
        </span>
        <h2 className="font-display text-3xl font-bold uppercase tracking-tight text-booth-ink sm:text-4xl">
          {printJob ? "PRINTING YOUR STRIP" : "LOOKING GOOD?"}
        </h2>
        <p className="mt-1 text-sm text-booth-muted">
          {printJob
            ? "Your physical photo strip has been sent straight to the booth printer."
            : "Inspect your strip below. Confirm when ready to print automatically."}
        </p>
      </div>

      {/* Main Split: Dispenser Reveal + Customization/Print Controls */}
      <div className="grid items-start gap-8 md:grid-cols-12">
        {/* Dispenser Slot & Animated Strip */}
        <div className="flex flex-col items-center md:col-span-6">
          {/* Physical Dispenser Slot */}
          <div className="relative z-10 w-64 rounded-t-sm border border-booth-ink/80 bg-[#DDD3C1] px-4 pb-2 pt-2.5 shadow-sm">
            <div className="mb-1.5 flex items-center justify-between font-mono text-[9px] font-bold tracking-[0.2em] text-booth-ink">
              <span>PHOTOS</span>
              <span>300 DPI</span>
            </div>
            <div className="h-3.5 w-full rounded-sm border border-booth-ink bg-[#171514] shadow-inner" />
          </div>

          {/* Strip Sliding Out */}
          <div className="relative -mt-1 w-56 overflow-hidden pb-4 pt-1">
            {rendering || !stripDataUrl ? (
              <div className="flex h-[480px] w-full flex-col items-center justify-center gap-2 border border-booth-border bg-white text-booth-muted">
                <Loader2 className="h-6 w-6 animate-spin text-booth-crimson" />
                <span className="font-mono text-xs">Developing strip...</span>
              </div>
            ) : (
              /* eslint-disable-next-line @next/next/no-img-element */
              <img
                key={revealKey}
                src={stripDataUrl}
                alt="Your 4-photo strip"
                className="animate-dispense-strip w-full border border-booth-ink/15 shadow-[0_14px_30px_rgba(30,27,24,0.18)]"
              />
            )}
          </div>
        </div>

        {/* Controls & Approval Actions */}
        <div className="space-y-5 rounded-sm border border-booth-border bg-booth-parchment/70 p-5 md:col-span-6">
          {!printJob ? (
            <>
              {/* Strip Theme Picker */}
              <div className="space-y-2">
                <label className="block font-mono text-[11px] font-bold uppercase tracking-[0.16em] text-booth-ink">
                  STRIP PAPER THEME
                </label>
                <div className="grid grid-cols-2 gap-2">
                  {STRIP_THEMES.map((t) => (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => {
                        setTheme(t.id);
                        setRevealKey((k) => k + 1);
                      }}
                      className={`flex items-center gap-2 rounded-sm border px-3 py-2 text-xs font-semibold transition-all ${
                        theme === t.id
                          ? "border-booth-crimson bg-white text-booth-crimson shadow-sm"
                          : "border-booth-border bg-white/70 text-booth-ink hover:border-booth-ink/40"
                      }`}
                    >
                      <span
                        className="h-3.5 w-3.5 rounded-full border border-black/20"
                        style={{ backgroundColor: t.background }}
                      />
                      {t.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Strip Footer Caption */}
              <div className="space-y-1.5">
                <label className="block font-mono text-[11px] font-bold uppercase tracking-[0.16em] text-booth-ink">
                  STRIP FOOTER CAPTION
                </label>
                <input
                  type="text"
                  maxLength={28}
                  value={caption}
                  onChange={(e) => setCaption(e.target.value)}
                  placeholder="SNAPSTRIP • WINTER '26"
                  className="w-full rounded-sm border border-booth-border bg-white px-3 py-2 font-mono text-xs uppercase text-booth-ink focus:border-booth-crimson focus:outline-none"
                />
              </div>

              {/* Print Paper Format */}
              <div className="space-y-1.5">
                <label className="block font-mono text-[11px] font-bold uppercase tracking-[0.16em] text-booth-ink">
                  PRINTER SHEET FORMAT
                </label>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setLayout("4x6-double")}
                    className={`rounded-sm border px-3 py-2 text-left text-xs ${
                      layout === "4x6-double"
                        ? "border-booth-crimson bg-white font-bold text-booth-crimson"
                        : "border-booth-border bg-white/70 text-booth-ink"
                    }`}
                  >
                    <div>4×6&quot; Double (2-Up)</div>
                    <div className="text-[10px] font-normal text-booth-muted">
                      2 strips side-by-side
                    </div>
                  </button>
                  <button
                    type="button"
                    onClick={() => setLayout("2x6-single")}
                    className={`rounded-sm border px-3 py-2 text-left text-xs ${
                      layout === "2x6-single"
                        ? "border-booth-crimson bg-white font-bold text-booth-crimson"
                        : "border-booth-border bg-white/70 text-booth-ink"
                    }`}
                  >
                    <div>2×6&quot; Single Strip</div>
                    <div className="text-[10px] font-normal text-booth-muted">
                      Native thermal cutter
                    </div>
                  </button>
                </div>
              </div>

              {printError && (
                <div className="flex items-start gap-2 rounded-sm border border-red-300 bg-red-50 p-3 text-xs text-red-800">
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                  <span>{printError}</span>
                </div>
              )}

              {/* Primary Approval CTA */}
              <div className="space-y-2.5 pt-2">
                <button
                  type="button"
                  disabled={rendering || submitting || !stripDataUrl}
                  onClick={handleConfirmAndPrint}
                  className="flex w-full items-center justify-center gap-2 rounded-sm bg-booth-crimson px-5 py-4 font-display text-xl font-bold uppercase tracking-wider text-booth-cream shadow-md transition-colors hover:bg-booth-crimsonDark disabled:opacity-50"
                >
                  {submitting ? (
                    <>
                      <Loader2 className="h-5 w-5 animate-spin" />
                      SENDING TO PRINTER...
                    </>
                  ) : (
                    <>
                      <Printer className="h-5 w-5" />
                      CONFIRM &amp; PRINT STRIP
                    </>
                  )}
                </button>

                <div className="grid grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    onClick={onEditPhotos}
                    className="inline-flex items-center justify-center gap-1.5 rounded-sm border border-booth-border bg-white px-3 py-2.5 text-xs font-semibold text-booth-ink hover:border-booth-ink"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    Retake / Edit
                  </button>
                  <button
                    type="button"
                    disabled={!stripDataUrl}
                    onClick={handleSaveDigital}
                    className="inline-flex items-center justify-center gap-1.5 rounded-sm border border-booth-border bg-white px-3 py-2.5 text-xs font-semibold text-booth-ink hover:border-booth-ink disabled:opacity-50"
                  >
                    <Download className="h-3.5 w-3.5" />
                    Save Digital
                  </button>
                </div>
              </div>
            </>
          ) : (
            /* Live Print Job Status Panel */
            <div className="space-y-4">
              <div className="rounded-sm border border-booth-border bg-white p-4">
                <div className="flex items-center gap-3">
                  {printJob.status === "completed" ? (
                    <CheckCircle2 className="h-8 w-8 shrink-0 text-emerald-600" />
                  ) : printJob.status === "failed" ? (
                    <AlertCircle className="h-8 w-8 shrink-0 text-booth-crimson" />
                  ) : (
                    <Loader2 className="h-8 w-8 shrink-0 animate-spin text-booth-crimson" />
                  )}
                  <div>
                    <div className="font-mono text-[11px] font-bold uppercase tracking-wider text-booth-muted">
                      JOB #{printJob.id.slice(-5).toUpperCase()}
                    </div>
                    <div className="font-display text-2xl font-bold uppercase text-booth-ink">
                      {printJob.status === "queued" && "Queued for Printer..."}
                      {printJob.status === "printing" && "Printing Your Strip..."}
                      {printJob.status === "completed" && "Printed! Pick Up At Booth"}
                      {printJob.status === "failed" && "Printer Error"}
                    </div>
                  </div>
                </div>

                {printJob.status === "queued" && (
                  <p className="mt-3 text-xs text-booth-muted">
                    Waiting for the booth print agent to pick up your job. Make sure{" "}
                    <code className="rounded bg-booth-cream px-1 py-0.5 font-mono text-[11px]">
                      npm run print-agent
                    </code>{" "}
                    is running on the booth PC.
                  </p>
                )}

                {printJob.errorMessage && (
                  <p className="mt-2 text-xs text-red-700">{printJob.errorMessage}</p>
                )}
              </div>

              <button
                type="button"
                disabled={!stripDataUrl}
                onClick={handleSaveDigital}
                className="flex w-full items-center justify-center gap-2 rounded-sm border border-booth-ink bg-white px-4 py-3 text-xs font-bold uppercase tracking-wider text-booth-ink hover:bg-booth-cream"
              >
                <Download className="h-4 w-4" />
                Save Digital Strip to Phone
              </button>

              {onStartNewSession && (
                <button
                  type="button"
                  onClick={onStartNewSession}
                  className="flex w-full items-center justify-center gap-2 rounded-sm bg-booth-crimson px-4 py-3 text-xs font-bold uppercase tracking-wider text-booth-cream hover:bg-booth-crimsonDark"
                >
                  <Sparkles className="h-4 w-4" />
                  Start Another Session
                </button>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
