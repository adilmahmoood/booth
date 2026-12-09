"use client";

import React, { useEffect, useState } from "react";
import QRCode from "qrcode";
import {
  Check,
  Copy,
  Loader2,
  RotateCcw,
  Share2,
  Sparkles,
  Users,
} from "lucide-react";
import { getLookPreset } from "@/lib/filters";
import { CollabSessionData, LookId, PhotoFrameItem, SplitHalf } from "@/lib/types";

interface CollabShareWaitingProps {
  sessionId: string;
  hostSide: SplitHalf;
  hostLook: LookId;
  hostPhotos: PhotoFrameItem[];
  onEditMyHalf: () => void;
  onCollabCompleted: (mergedPhotos: PhotoFrameItem[]) => void;
}

export function CollabShareWaiting({
  sessionId,
  hostSide,
  hostLook,
  hostPhotos,
  onEditMyHalf,
  onCollabCompleted,
}: CollabShareWaitingProps) {
  const [shareUrl, setShareUrl] = useState("");
  const [qrDataUrl, setQrDataUrl] = useState("");
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    const url = `${window.location.origin}/booth/${sessionId}?collab=join`;
    setShareUrl(url);
    QRCode.toDataURL(url, {
      width: 280,
      margin: 2,
      color: { dark: "#1E1B18", light: "#FFFFFF" },
    })
      .then(setQrDataUrl)
      .catch(console.error);
  }, [sessionId]);

  // Poll until friend finishes their half
  useEffect(() => {
    const timer = setInterval(async () => {
      try {
        const res = await fetch(`/api/collab/${sessionId}`);
        if (!res.ok) return;
        const data = (await res.json()) as { collab: CollabSessionData | null };
        if (data.collab?.status === "completed" && data.collab.mergedPhotos?.length === 4) {
          onCollabCompleted(data.collab.mergedPhotos);
        }
      } catch {
        // ignore transient poll errors
      }
    }, 2000);

    return () => clearInterval(timer);
  }, [sessionId, onCollabCompleted]);

  const handleCopy = async () => {
    if (!shareUrl) return;
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // ignore
    }
  };

  const handleNativeShare = async () => {
    if (!shareUrl) return;
    if (navigator.share) {
      try {
        await navigator.share({
          title: "Join my Split-Frame Photo Strip!",
          text: "I took my half of the 4-pose photo strip—open this link to take the other half!",
          url: shareUrl,
        });
      } catch {
        // user cancelled share
      }
    } else {
      handleCopy();
    }
  };

  const preset = getLookPreset(hostLook);

  return (
    <div className="space-y-6">
      <div className="text-center">
        <span className="font-mono text-[11px] font-bold uppercase tracking-[0.2em] text-booth-crimson">
          ✦ SPLIT-FRAME INVITE READY ✦
        </span>
        <h2 className="mt-1 font-display text-4xl font-bold uppercase tracking-tight text-booth-ink">
          SHARE WITH YOUR FRIEND
        </h2>
        <p className="mt-1 text-sm text-booth-muted">
          Your {hostSide} half is locked in! Send this link or let your friend scan the QR code to fill the other half.
        </p>
      </div>

      <div className="grid items-start gap-8 md:grid-cols-12">
        {/* Left: Preview of the 4 half-filled frames */}
        <div className="flex flex-col items-center md:col-span-5">
          <div className="w-56 rounded-sm border border-booth-ink/25 bg-white p-3 shadow-[8px_8px_0px_rgba(30,27,24,0.12)]">
            <div className="space-y-2">
              {hostPhotos.map((photo, idx) => (
                <div
                  key={photo.id}
                  className="grid aspect-[4/3] grid-cols-2 overflow-hidden border border-booth-border bg-booth-cream"
                >
                  {hostSide === "left" ? (
                    <>
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={photo.dataUrl}
                        alt={`Pose ${idx + 1}`}
                        className="h-full w-full object-cover"
                        style={{ filter: preset.cssFilter }}
                      />
                      <div className="flex flex-col items-center justify-center border-l border-dashed border-booth-crimson/40 bg-booth-parchment/60 p-1 text-center">
                        <Users className="h-3.5 w-3.5 text-booth-crimson/60" />
                        <span className="mt-0.5 font-mono text-[8px] font-bold uppercase text-booth-muted">
                          FRIEND
                        </span>
                      </div>
                    </>
                  ) : (
                    <>
                      <div className="flex flex-col items-center justify-center border-r border-dashed border-booth-crimson/40 bg-booth-parchment/60 p-1 text-center">
                        <Users className="h-3.5 w-3.5 text-booth-crimson/60" />
                        <span className="mt-0.5 font-mono text-[8px] font-bold uppercase text-booth-muted">
                          FRIEND
                        </span>
                      </div>
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={photo.dataUrl}
                        alt={`Pose ${idx + 1}`}
                        className="h-full w-full object-cover"
                        style={{ filter: preset.cssFilter }}
                      />
                    </>
                  )}
                </div>
              ))}
            </div>
            <div className="mt-2.5 text-center font-mono text-[9px] uppercase tracking-widest text-booth-muted">
              WAITING FOR OTHER HALF
            </div>
          </div>
        </div>

        {/* Right: QR Code + Share Link + Live Waiting Status */}
        <div className="space-y-4 rounded-sm border border-booth-border bg-booth-parchment/75 p-5 md:col-span-7">
          <div className="flex items-center gap-3 rounded-sm border border-booth-border bg-white p-3.5">
            <Loader2 className="h-5 w-5 shrink-0 animate-spin text-booth-crimson" />
            <div>
              <div className="font-mono text-xs font-bold uppercase text-booth-ink">
                Waiting for Friend to Join...
              </div>
              <div className="text-xs text-booth-muted">
                This screen updates automatically as soon as they finish their 4 poses.
              </div>
            </div>
          </div>

          <div className="flex flex-col items-center gap-4 sm:flex-row">
            <div className="flex h-44 w-44 shrink-0 items-center justify-center rounded-sm border-2 border-booth-ink bg-white p-2">
              {qrDataUrl ? (
                /* eslint-disable-next-line @next/next/no-img-element */
                <img src={qrDataUrl} alt="Friend invite QR code" className="h-full w-full" />
              ) : (
                <Loader2 className="h-6 w-6 animate-spin text-booth-crimson" />
              )}
            </div>

            <div className="w-full space-y-3">
              <div>
                <div className="font-mono text-[11px] font-bold uppercase tracking-wider text-booth-ink">
                  INVITE LINK
                </div>
                <div className="mt-1 break-all rounded-sm border border-booth-border bg-white px-2.5 py-2 font-mono text-[11px] text-booth-muted">
                  {shareUrl}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={handleNativeShare}
                  className="inline-flex items-center justify-center gap-1.5 rounded-sm bg-booth-crimson px-3 py-2.5 font-display text-sm font-bold uppercase tracking-wider text-booth-cream hover:bg-booth-crimsonDark"
                >
                  <Share2 className="h-4 w-4" />
                  Share Link
                </button>
                <button
                  type="button"
                  onClick={handleCopy}
                  className="inline-flex items-center justify-center gap-1.5 rounded-sm border border-booth-ink bg-white px-3 py-2.5 font-display text-sm font-bold uppercase tracking-wider text-booth-ink hover:bg-booth-cream"
                >
                  {copied ? (
                    <>
                      <Check className="h-4 w-4 text-emerald-600" />
                      Copied!
                    </>
                  ) : (
                    <>
                      <Copy className="h-4 w-4" />
                      Copy URL
                    </>
                  )}
                </button>
              </div>

              {shareUrl && (
                <a
                  href={shareUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 font-mono text-[11px] font-semibold text-booth-crimson hover:underline"
                >
                  <Sparkles className="h-3 w-3" />
                  Open friend view in new tab (for testing)
                </a>
              )}
            </div>
          </div>

          <div className="border-t border-booth-border pt-3">
            <button
              type="button"
              onClick={onEditMyHalf}
              className="inline-flex items-center gap-1.5 rounded-sm border border-booth-border bg-white px-3 py-2 text-xs font-semibold text-booth-ink hover:border-booth-ink"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Retake / Edit My Half
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
