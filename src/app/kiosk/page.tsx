"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import QRCode from "qrcode";
import {
  CheckCircle2,
  ExternalLink,
  Loader2,
  Printer,
  RefreshCw,
  Wifi,
  WifiOff,
} from "lucide-react";
import { BoothHeader } from "@/components/BoothHeader";
import { BoothIllustration } from "@/components/BoothIllustration";
import { AgentHeartbeat, PrintJob } from "@/lib/types";

export default function KioskPage() {
  const [sessionId, setSessionId] = useState<string>("");
  const [baseOrigin, setBaseOrigin] = useState<string>("");
  const [qrDataUrl, setQrDataUrl] = useState<string>("");
  const [recentJobs, setRecentJobs] = useState<PrintJob[]>([]);
  const [agentOnline, setAgentOnline] = useState(false);
  const [agentInfo, setAgentInfo] = useState<AgentHeartbeat | undefined>(undefined);

  const createNewSession = useCallback(async () => {
    try {
      const res = await fetch("/api/sessions", { method: "POST" });
      const data = (await res.json()) as { session: { id: string } };
      setSessionId(data.session.id);
    } catch {
      setSessionId(`s_${Date.now().toString(36)}`);
    }
  }, []);

  useEffect(() => {
    setBaseOrigin(window.location.origin);
    createNewSession();
  }, [createNewSession]);

  const guestUrl = sessionId && baseOrigin ? `${baseOrigin}/booth/${sessionId}` : "";

  useEffect(() => {
    if (!guestUrl) return;
    QRCode.toDataURL(guestUrl, {
      width: 340,
      margin: 2,
      color: {
        dark: "#1E1B18",
        light: "#FFFFFF",
      },
    })
      .then(setQrDataUrl)
      .catch(console.error);
  }, [guestUrl]);

  // Poll print queue & print-agent heartbeat
  useEffect(() => {
    const fetchQueue = async () => {
      try {
        const res = await fetch("/api/print");
        if (!res.ok) return;
        const data = (await res.json()) as {
          jobs: PrintJob[];
          agent: { online: boolean; agent?: AgentHeartbeat };
        };
        setRecentJobs(data.jobs);
        setAgentOnline(data.agent.online);
        setAgentInfo(data.agent.agent);

        // Auto-rotate QR code once current session's strip finishes printing
        if (sessionId) {
          const currentJob = data.jobs.find((j) => j.sessionId === sessionId);
          if (currentJob && currentJob.status === "completed") {
            setTimeout(() => {
              createNewSession();
            }, 4000);
          }
        }
      } catch {
        // ignore transient errors
      }
    };

    fetchQueue();
    const timer = setInterval(fetchQueue, 2500);
    return () => clearInterval(timer);
  }, [sessionId, createNewSession]);

  return (
    <div className="min-h-screen">
      <BoothHeader
        rightSlot={
          <div className="flex items-center gap-2">
            <span
              className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 font-mono text-[10px] font-bold uppercase ${
                agentOnline
                  ? "border-emerald-300 bg-emerald-50 text-emerald-800"
                  : "border-amber-300 bg-amber-50 text-amber-800"
              }`}
            >
              {agentOnline ? (
                <>
                  <Wifi className="h-3 w-3" />
                  Print Agent Online ({agentInfo?.mode ?? "mock"})
                </>
              ) : (
                <>
                  <WifiOff className="h-3 w-3" />
                  Print Agent Offline
                </>
              )}
            </span>
          </div>
        }
      />

      <main className="mx-auto max-w-5xl px-4 py-8 sm:px-6">
        <div className="grid items-start gap-8 lg:grid-cols-12">
          {/* Left: Giant Scan-Me QR Card */}
          <div className="rounded-sm border-2 border-booth-ink bg-white p-6 text-center shadow-[8px_8px_0px_rgba(30,27,24,0.1)] lg:col-span-7">
            <div className="font-mono text-xs font-bold uppercase tracking-[0.22em] text-booth-crimson">
              ✦ STEP 01 · SCAN TO START ✦
            </div>
            <h1 className="mt-1 font-display text-4xl font-bold uppercase tracking-tight text-booth-ink sm:text-5xl">
              SCAN FOR YOUR PHOTO STRIP
            </h1>
            <p className="mt-1.5 text-sm text-booth-muted">
              Point your phone camera at this QR code to snap 4 photos or upload from your gallery.
            </p>

            <div className="mx-auto my-6 flex h-72 w-72 items-center justify-center rounded-sm border-2 border-booth-ink bg-white p-3">
              {qrDataUrl ? (
                /* eslint-disable-next-line @next/next/no-img-element */
                <img src={qrDataUrl} alt="Photo Booth Session QR Code" className="h-full w-full" />
              ) : (
                <Loader2 className="h-8 w-8 animate-spin text-booth-crimson" />
              )}
            </div>

            <div className="flex flex-wrap items-center justify-center gap-2">
              <button
                type="button"
                onClick={createNewSession}
                className="inline-flex items-center gap-1.5 rounded-sm border border-booth-border bg-booth-cream px-3 py-2 font-mono text-xs font-semibold text-booth-ink hover:border-booth-ink"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                New QR Session
              </button>
              {guestUrl && (
                <Link
                  href={`/booth/${sessionId}`}
                  className="inline-flex items-center gap-1.5 rounded-sm bg-booth-crimson px-4 py-2 font-mono text-xs font-bold uppercase text-booth-cream hover:bg-booth-crimsonDark"
                >
                  Open Guest Link
                  <ExternalLink className="h-3.5 w-3.5" />
                </Link>
              )}
            </div>

            {/* Optional Public/LAN URL Override for Local Testing */}
            <div className="mt-5 border-t border-booth-border pt-4 text-left">
              <label className="block font-mono text-[10px] font-bold uppercase tracking-wider text-booth-muted">
                QR BASE URL (OVERRIDE WITH HTTPS TUNNEL OR LAN IP IF TESTING ON PHONE)
              </label>
              <input
                type="text"
                value={baseOrigin}
                onChange={(e) => setBaseOrigin(e.target.value.replace(/\/$/, ""))}
                className="mt-1 w-full rounded-sm border border-booth-border bg-booth-cream/50 px-3 py-1.5 font-mono text-xs text-booth-ink focus:border-booth-crimson focus:outline-none"
              />
            </div>
          </div>

          {/* Right: Live Print Queue + Booth Illustration */}
          <div className="space-y-6 lg:col-span-5">
            <div className="rounded-sm border border-booth-border bg-booth-parchment/80 p-4">
              <div className="mb-3 flex items-center justify-between">
                <span className="flex items-center gap-1.5 font-mono text-xs font-bold uppercase tracking-wider text-booth-ink">
                  <Printer className="h-4 w-4 text-booth-crimson" />
                  LIVE PRINT QUEUE
                </span>
                <span className="font-mono text-[10px] text-booth-muted">
                  {recentJobs.length} recent
                </span>
              </div>

              {recentJobs.length === 0 ? (
                <div className="rounded-sm border border-dashed border-booth-border bg-booth-cream/60 py-6 text-center font-mono text-xs text-booth-muted">
                  No strips printed yet. Waiting for guests!
                </div>
              ) : (
                <ul className="space-y-2">
                  {recentJobs.slice(0, 6).map((job) => (
                    <li
                      key={job.id}
                      className="flex items-center justify-between rounded-sm border border-booth-border bg-white px-3 py-2 text-xs"
                    >
                      <div>
                        <span className="font-mono font-bold text-booth-ink">
                          #{job.id.slice(-5).toUpperCase()}
                        </span>
                        <span className="ml-2 text-booth-muted">{job.caption}</span>
                      </div>
                      <span
                        className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 font-mono text-[10px] font-bold uppercase ${
                          job.status === "completed"
                            ? "bg-emerald-100 text-emerald-800"
                            : job.status === "failed"
                            ? "bg-red-100 text-red-800"
                            : "bg-amber-100 text-amber-800"
                        }`}
                      >
                        {job.status === "completed" ? (
                          <CheckCircle2 className="h-3 w-3" />
                        ) : (
                          <Loader2 className="h-3 w-3 animate-spin" />
                        )}
                        {job.status}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <BoothIllustration />
          </div>
        </div>
      </main>
    </div>
  );
}
