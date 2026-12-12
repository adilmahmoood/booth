"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Camera,
  CameraOff,
  Link2,
  Loader2,
  ScanLine,
  Users,
  X,
} from "lucide-react";
import { CollabSessionData } from "@/lib/types";

function parseSessionId(raw: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;

  const boothMatch = trimmed.match(/\/booth\/([^/?#\s]+)/i);
  if (boothMatch) return decodeURIComponent(boothMatch[1]);

  const withoutQuery = trimmed.split(/[?#]/)[0];
  const cleaned = withoutQuery.replace(/^[#/\s]+|[#/\s]+$/g, "");
  if (/^[a-zA-Z0-9_-]{3,}$/.test(cleaned)) return cleaned;
  return null;
}

interface JoinCollabPanelProps {
  className?: string;
  compact?: boolean;
}

export function JoinCollabPanel({ className = "", compact = false }: JoinCollabPanelProps) {
  const router = useRouter();

  const [input, setInput] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [checking, setChecking] = useState(false);

  const [scanning, setScanning] = useState(false);
  const [startingScan, setStartingScan] = useState(false);
  const [scanError, setScanError] = useState<string | null>(null);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const rafRef = useRef<number | null>(null);

  const stopScan = useCallback(() => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setScanning(false);
    setStartingScan(false);
  }, []);

  const goToJoin = useCallback(
    (sessionId: string) => {
      stopScan();
      router.push(`/booth/${encodeURIComponent(sessionId)}?collab=join`);
    },
    [router, stopScan]
  );

  const handleJoin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const sessionId = parseSessionId(input);
    if (!sessionId) {
      setError("Paste a valid invite link or session code from your friend.");
      return;
    }

    setChecking(true);
    try {
      const res = await fetch(`/api/collab/${encodeURIComponent(sessionId)}`);
      const data = (await res.json()) as { collab: CollabSessionData | null };
      if (!res.ok || !data.collab) {
        setError("No split-frame invite found for that link or code. Double-check it and try again.");
        return;
      }
      goToJoin(sessionId);
    } catch {
      setError("Could not check that invite. Check your connection and try again.");
    } finally {
      setChecking(false);
    }
  };

  const handleStartScan = async () => {
    setScanError(null);
    setError(null);

    if (typeof navigator === "undefined" || !navigator.mediaDevices?.getUserMedia) {
      setScanError("Camera scanning isn't supported on this device. Paste the link below instead.");
      return;
    }

    setStartingScan(true);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: "environment" } },
        audio: false,
      });
      streamRef.current = stream;
      setScanning(true);
      setStartingScan(false);
    } catch {
      setScanError("Camera access was blocked. Allow camera access or paste the link below.");
      setStartingScan(false);
    }
  };

  useEffect(() => {
    if (!scanning) return;

    const video = videoRef.current;
    const canvas = canvasRef.current;
    const stream = streamRef.current;
    if (!video || !canvas || !stream) return;

    let cancelled = false;
    let decoder: typeof import("jsqr").default | null = null;

    video.srcObject = stream;
    video.setAttribute("playsinline", "true");
    video.muted = true;
    void video.play().catch(() => undefined);

    const scanFrame = async () => {
      if (cancelled) return;

      if (!decoder) {
        const mod = await import("jsqr");
        decoder = mod.default;
      }

      if (decoder && video.readyState >= 2 && video.videoWidth > 0) {
        canvas.width = video.videoWidth;
        canvas.height = video.videoHeight;
        const ctx = canvas.getContext("2d", { willReadFrequently: true });
        if (ctx) {
          ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
          const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
          const result = decoder(
            imageData.data,
            imageData.width,
            imageData.height
          );
          if (result?.data) {
            const sessionId = parseSessionId(result.data);
            if (sessionId) {
              goToJoin(sessionId);
              return;
            }
          }
        }
      }

      rafRef.current = requestAnimationFrame(scanFrame);
    };

    rafRef.current = requestAnimationFrame(scanFrame);

    return () => {
      cancelled = true;
      if (rafRef.current !== null) {
        cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
    };
  }, [scanning, goToJoin]);

  useEffect(() => {
    return () => {
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((track) => track.stop());
        streamRef.current = null;
      }
    };
  }, []);

  return (
    <div
      className={`rounded-sm border border-dashed border-booth-crimson/60 bg-white/80 p-3.5 ${className}`}
    >
      <div className="mb-2 flex items-center justify-between">
        <span className="inline-flex items-center gap-1.5 font-mono text-[11px] font-bold uppercase tracking-wider text-booth-crimson">
          <Users className="h-3.5 w-3.5" />
          Join a friend&apos;s split frame
        </span>
        {!compact && (
          <span className="font-mono text-[10px] text-booth-muted">SCAN OR PASTE</span>
        )}
      </div>

      <p className="mb-2.5 text-xs text-booth-muted">
        Got an invite from a friend? Scan their QR code or paste their link to fill the other half.
      </p>

      <form onSubmit={handleJoin} className="space-y-2">
        <div className="flex flex-col gap-2 sm:flex-row">
          <div className="relative flex-1">
            <Link2 className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-booth-muted" />
            <input
              type="text"
              value={input}
              onChange={(e) => {
                setInput(e.target.value);
                if (error) setError(null);
              }}
              placeholder="Paste invite link or code"
              className="w-full rounded-sm border border-booth-border bg-booth-cream/50 py-2 pl-8 pr-3 font-mono text-xs text-booth-ink placeholder:text-booth-muted/70 focus:border-booth-crimson focus:outline-none"
            />
          </div>
          <button
            type="submit"
            disabled={checking}
            className="inline-flex items-center justify-center gap-1.5 rounded-sm bg-booth-crimson px-4 py-2 font-mono text-[11px] font-bold uppercase text-booth-cream hover:bg-booth-crimsonDark disabled:cursor-not-allowed disabled:opacity-60"
          >
            {checking ? (
              <>
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                Checking
              </>
            ) : (
              <>
                Join
                <Users className="h-3.5 w-3.5" />
              </>
            )}
          </button>
        </div>

        <button
          type="button"
          onClick={scanning ? stopScan : handleStartScan}
          disabled={startingScan}
          className="inline-flex w-full items-center justify-center gap-1.5 rounded-sm border border-booth-ink/40 bg-white px-3 py-2 font-mono text-[11px] font-bold uppercase text-booth-ink hover:border-booth-crimson hover:text-booth-crimson disabled:cursor-not-allowed disabled:opacity-60"
        >
          {scanning || startingScan ? (
            <>
              <CameraOff className="h-3.5 w-3.5" />
              {startingScan ? "Starting camera..." : "Stop scanning"}
            </>
          ) : (
            <>
              <ScanLine className="h-3.5 w-3.5" />
              Scan friend&apos;s QR code
            </>
          )}
        </button>
      </form>

      {error && (
        <p className="mt-2 rounded-sm border border-red-300 bg-red-50 px-2.5 py-1.5 text-[11px] text-red-800">
          {error}
        </p>
      )}

      {scanError && (
        <p className="mt-2 rounded-sm border border-amber-300 bg-amber-50 px-2.5 py-1.5 text-[11px] text-amber-800">
          {scanError}
        </p>
      )}

      {scanning && (
        <div className="relative mt-3 overflow-hidden rounded-sm border-2 border-booth-ink bg-black">
          <video ref={videoRef} className="h-56 w-full object-cover" />
          <canvas ref={canvasRef} className="hidden" />
          <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
            <div className="h-36 w-36 rounded-sm border-2 border-booth-cream/80 shadow-[0_0_0_9999px_rgba(0,0,0,0.35)]" />
          </div>
          <div className="absolute inset-x-0 bottom-0 flex items-center justify-between gap-2 bg-black/60 px-2.5 py-1.5">
            <span className="inline-flex items-center gap-1 font-mono text-[10px] font-bold uppercase tracking-wider text-booth-cream">
              <Camera className="h-3 w-3" />
              Point at your friend&apos;s QR
            </span>
            <button
              type="button"
              onClick={stopScan}
              className="inline-flex items-center gap-0.5 rounded-sm bg-booth-cream px-2 py-0.5 font-mono text-[10px] font-bold uppercase text-booth-ink"
            >
              <X className="h-3 w-3" />
              Close
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
