"use client";

import React, { use, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Camera, ImagePlus, Loader2, Users } from "lucide-react";
import { BoothHeader } from "@/components/BoothHeader";
import { CameraBooth, CollabCaptureConfig } from "@/components/CameraBooth";
import { CollabShareWaiting } from "@/components/CollabShareWaiting";
import { GalleryUploader } from "@/components/GalleryUploader";
import { JoinCollabPanel } from "@/components/JoinCollabPanel";
import { StripDispenserReveal } from "@/components/StripDispenserReveal";
import { stitchHalfFrames } from "@/lib/stripRenderer";
import { CollabSessionData, LookId, PhotoFrameItem, SplitHalf } from "@/lib/types";

type BoothStage = "welcome" | "camera" | "upload" | "collab-waiting" | "preview";
type BoothMode = "solo" | "collab-host" | "collab-guest";

export default function GuestBoothPage({
  params,
  searchParams,
}: {
  params: Promise<{ sessionId: string }>;
  searchParams: Promise<{ collab?: string }>;
}) {
  const { sessionId } = use(params);
  const { collab: collabParam } = use(searchParams);
  const router = useRouter();

  const [mode, setMode] = useState<BoothMode>("solo");
  const [stage, setStage] = useState<BoothStage>("welcome");
  const [lastCaptureMode, setLastCaptureMode] = useState<"camera" | "upload">("camera");
  const [selectedLook, setSelectedLook] = useState<LookId>("warm-film");
  const [hostSide, setHostSide] = useState<SplitHalf>("left");

  const [photos, setPhotos] = useState<PhotoFrameItem[]>([]);
  const [halfPhotos, setHalfPhotos] = useState<PhotoFrameItem[]>([]);
  const [collabData, setCollabData] = useState<CollabSessionData | null>(null);
  const [loadingCollab, setLoadingCollab] = useState(collabParam === "join");
  const [savingCollab, setSavingCollab] = useState(false);
  const [collabError, setCollabError] = useState<string | null>(null);

  useEffect(() => {
    if (collabParam !== "join") return;
    let active = true;
    setLoadingCollab(true);

    fetch(`/api/collab/${sessionId}`)
      .then((r) => r.json())
      .then((data: { collab: CollabSessionData | null }) => {
        if (!active) return;
        if (!data.collab) {
          setCollabError("This split-frame invite expired or was not found.");
          setLoadingCollab(false);
          return;
        }
        setCollabData(data.collab);
        setSelectedLook(data.collab.hostLook);

        if (data.collab.status === "completed" && data.collab.mergedPhotos?.length === 4) {
          setMode("collab-guest");
          setPhotos(data.collab.mergedPhotos);
          setStage("preview");
        } else {
          setMode("collab-guest");
          setStage("welcome");
        }
        setLoadingCollab(false);
      })
      .catch(() => {
        if (!active) return;
        setCollabError("Could not load split-frame invite.");
        setLoadingCollab(false);
      });

    return () => {
      active = false;
    };
  }, [collabParam, sessionId]);

  const handlePhotosReady = async (
    captured: PhotoFrameItem[],
    source: "camera" | "upload"
  ) => {
    setLastCaptureMode(source);
    setCollabError(null);

    if (mode === "solo") {
      setPhotos(captured);
      setStage("preview");
      return;
    }

    if (mode === "collab-host") {
      setSavingCollab(true);
      try {
        const res = await fetch(`/api/collab/${sessionId}`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            role: "host",
            hostSide,
            hostLook: selectedLook,
            hostPhotos: captured,
          }),
        });
        const data = (await res.json()) as { collab?: CollabSessionData; error?: string };
        if (!res.ok || !data.collab) {
          throw new Error(data.error || "Failed to save your half of the strip.");
        }
        setHalfPhotos(captured);
        setCollabData(data.collab);
        setStage("collab-waiting");
      } catch (err) {
        setCollabError(err instanceof Error ? err.message : "Could not share frame.");
      } finally {
        setSavingCollab(false);
      }
      return;
    }

    if (mode === "collab-guest" && collabData) {
      setSavingCollab(true);
      try {
        const merged = await Promise.all(
          captured.map((guestFrame, idx) => {
            const hostFrame = collabData.hostPhotos[idx];
            return collabData.hostSide === "left"
              ? stitchHalfFrames(hostFrame, guestFrame)
              : stitchHalfFrames(guestFrame, hostFrame);
          })
        );

        const res = await fetch(`/api/collab/${sessionId}`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            role: "guest",
            guestPhotos: captured,
            mergedPhotos: merged,
          }),
        });
        const data = (await res.json()) as { collab?: CollabSessionData; error?: string };
        if (!res.ok || !data.collab) {
          throw new Error(data.error || "Failed to combine frames.");
        }

        setHalfPhotos(captured);
        setCollabData(data.collab);
        setPhotos(merged);
        setStage("preview");
      } catch (err) {
        setCollabError(err instanceof Error ? err.message : "Could not combine frames.");
      } finally {
        setSavingCollab(false);
      }
    }
  };

  const handleStartNewSession = async () => {
    try {
      const res = await fetch("/api/sessions", { method: "POST" });
      const data = (await res.json()) as { session: { id: string } };
      setPhotos([]);
      setHalfPhotos([]);
      setCollabData(null);
      setMode("solo");
      setStage("welcome");
      router.push(`/booth/${data.session.id}`);
    } catch {
      setPhotos([]);
      setHalfPhotos([]);
      setCollabData(null);
      setMode("solo");
      setStage("welcome");
      router.push(`/booth/s_${Date.now().toString(36)}`);
    }
  };

  const guestTargetSide: SplitHalf =
    collabData?.hostSide === "left" ? "right" : "left";

  const activeCollabConfig: CollabCaptureConfig | undefined =
    mode === "collab-host"
      ? {
          mySide: hostSide,
          onSideChange: (next) => setHostSide(next),
        }
      : mode === "collab-guest" && collabData
      ? {
          mySide: guestTargetSide,
          partnerPhotos: collabData.hostPhotos,
        }
      : undefined;

  return (
    <div className="min-h-screen pb-12">
      <BoothHeader
        rightSlot={
          <span className="font-mono text-[10px] uppercase tracking-widest text-booth-muted">
            {mode !== "solo" ? "SPLIT COLLAB · " : "SESSION "}
            #{sessionId.slice(0, 6).toUpperCase()}
          </span>
        }
      />

      <main className="mx-auto max-w-5xl px-4 py-6 sm:px-6 sm:py-10">
        {(loadingCollab || savingCollab) && (
          <div className="mb-6 flex items-center justify-center gap-3 rounded-sm border border-booth-border bg-white p-4 font-mono text-xs font-semibold text-booth-ink">
            <Loader2 className="h-4 w-4 animate-spin text-booth-crimson" />
            {loadingCollab ? "Loading your friend's split-frame invite..." : "Stitching your split frames together..."}
          </div>
        )}

        {collabError && (
          <div className="mb-6 rounded-sm border border-red-300 bg-red-50 p-4 text-sm text-red-800">
            {collabError}
          </div>
        )}

        {!loadingCollab && stage === "welcome" && mode === "collab-guest" && collabData && (
          <div className="grid items-center gap-8 md:grid-cols-12">
            <div className="space-y-5 md:col-span-7">
              <div className="space-y-1">
                <span className="font-mono text-[11px] font-bold uppercase tracking-[0.2em] text-booth-crimson">
                  ✦ YOU WERE INVITED TO A SPLIT-FRAME STRIP ✦
                </span>
                <h1 className="font-display text-5xl font-bold uppercase leading-[0.95] tracking-tight text-booth-crimson sm:text-6xl">
                  FILL THE
                  <br />
                  OTHER HALF
                </h1>
              </div>

              <p className="max-w-md text-sm leading-relaxed text-booth-ink/85 sm:text-base">
                Your friend already took the <strong>{collabData.hostSide}</strong> half of all 4 poses.
                Take or upload your <strong>{guestTargetSide}</strong> half alongside them, then preview &amp; print the combined strip!
              </p>

              <div className="flex flex-col gap-3 sm:flex-row">
                <button
                  type="button"
                  onClick={() => setStage("camera")}
                  className="inline-flex flex-1 items-center justify-center gap-2 rounded-sm bg-booth-crimson px-5 py-4 font-display text-lg font-bold uppercase tracking-wider text-booth-cream shadow-sm transition-colors hover:bg-booth-crimsonDark"
                >
                  <Camera className="h-5 w-5" />
                  TAKE MY HALF →
                </button>
                <button
                  type="button"
                  onClick={() => setStage("upload")}
                  className="inline-flex flex-1 items-center justify-center gap-2 rounded-sm border-2 border-booth-ink bg-white px-5 py-4 font-display text-lg font-bold uppercase tracking-wider text-booth-ink transition-colors hover:bg-booth-parchment"
                >
                  <ImagePlus className="h-5 w-5" />
                  UPLOAD MY HALF
                </button>
              </div>
            </div>

            <div className="flex flex-col items-center md:col-span-5">
              <div className="w-52 rounded-sm border border-booth-ink/25 bg-white p-3 shadow-[8px_8px_0px_rgba(30,27,24,0.12)]">
                <div className="space-y-2">
                  {collabData.hostPhotos.map((hp, idx) => (
                    <div
                      key={hp.id}
                      className="grid aspect-[4/3] grid-cols-2 overflow-hidden border border-booth-border bg-booth-cream"
                    >
                      {collabData.hostSide === "left" ? (
                        <>
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img src={hp.dataUrl} alt={`Friend pose ${idx + 1}`} className="h-full w-full object-cover" />
                          <div className="flex items-center justify-center border-l border-dashed border-booth-crimson/40 bg-booth-parchment/70 font-mono text-[8px] font-bold text-booth-crimson">
                            YOU
                          </div>
                        </>
                      ) : (
                        <>
                          <div className="flex items-center justify-center border-r border-dashed border-booth-crimson/40 bg-booth-parchment/70 font-mono text-[8px] font-bold text-booth-crimson">
                            YOU
                          </div>
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img src={hp.dataUrl} alt={`Friend pose ${idx + 1}`} className="h-full w-full object-cover" />
                        </>
                      )}
                    </div>
                  ))}
                </div>
                <div className="mt-2.5 text-center font-mono text-[9px] font-bold uppercase tracking-widest text-booth-ink">
                  READY FOR YOUR HALF
                </div>
              </div>
            </div>
          </div>
        )}

        {!loadingCollab && stage === "welcome" && mode !== "collab-guest" && (
          <div className="grid items-center gap-8 md:grid-cols-12">
            {/* Editorial Welcome Card */}
            <div className="space-y-5 md:col-span-7">
              <div className="space-y-1">
                <span className="font-mono text-[11px] font-bold uppercase tracking-[0.2em] text-booth-crimson">
                  ✦ STEP INTO THE BOOTH ✦
                </span>
                <h1 className="font-display text-5xl font-bold uppercase leading-[0.95] tracking-tight text-booth-crimson sm:text-6xl">
                  4 POSES
                  <br />
                  1 STRIP
                  <br />
                  YOUR WAY
                </h1>
              </div>

              <p className="max-w-md text-sm leading-relaxed text-booth-ink/85 sm:text-base">
                Snap 4 solo poses, upload from your gallery, or take{" "}
                <strong>half the frame</strong> and share a link with a friend to
                complete the other half together!
              </p>

              <div className="rounded-sm border border-booth-border bg-booth-parchment/80 p-4">
                <div className="mb-2 font-mono text-[11px] font-bold uppercase tracking-[0.18em] text-booth-ink">
                  HOW IT WORKS
                </div>
                <ul className="space-y-1.5 text-sm text-booth-ink/90">
                  <li className="flex items-center gap-2.5">
                    <span className="font-mono text-xs font-bold text-booth-crimson">01</span>
                    <span>Take 4 poses live, upload from gallery, or split frame</span>
                  </li>
                  <li className="flex items-center gap-2.5">
                    <span className="font-mono text-xs font-bold text-booth-crimson">02</span>
                    <span>Pick a retro film look &amp; strip color</span>
                  </li>
                  <li className="flex items-center gap-2.5">
                    <span className="font-mono text-xs font-bold text-booth-crimson">03</span>
                    <span>Approve your strip &amp; tap Confirm to auto-print</span>
                  </li>
                </ul>
              </div>

              {/* Solo Options */}
              <div className="flex flex-col gap-3 sm:flex-row">
                <button
                  type="button"
                  onClick={() => {
                    setMode("solo");
                    setStage("camera");
                  }}
                  className="inline-flex flex-1 items-center justify-center gap-2 rounded-sm bg-booth-crimson px-5 py-4 font-display text-lg font-bold uppercase tracking-wider text-booth-cream shadow-sm transition-colors hover:bg-booth-crimsonDark"
                >
                  <Camera className="h-5 w-5" />
                  TAKE 4 PHOTOS →
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMode("solo");
                    setStage("upload");
                  }}
                  className="inline-flex flex-1 items-center justify-center gap-2 rounded-sm border-2 border-booth-ink bg-white px-5 py-4 font-display text-lg font-bold uppercase tracking-wider text-booth-ink transition-colors hover:bg-booth-parchment"
                >
                  <ImagePlus className="h-5 w-5" />
                  UPLOAD GALLERY
                </button>
              </div>

              {/* Split-Frame With a Friend Option */}
              <div className="rounded-sm border border-dashed border-booth-crimson/60 bg-white/80 p-3.5">
                <div className="mb-2 flex items-center justify-between">
                  <span className="inline-flex items-center gap-1.5 font-mono text-[11px] font-bold uppercase tracking-wider text-booth-crimson">
                    <Users className="h-3.5 w-3.5" />
                    NEW · SPLIT FRAME WITH A FRIEND
                  </span>
                  <span className="font-mono text-[10px] text-booth-muted">50 / 50 DUET</span>
                </div>
                <p className="mb-2.5 text-xs text-booth-muted">
                  Take your 4 poses in half the frame, then share a link so a friend fills the other half.
                </p>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setMode("collab-host");
                      setStage("camera");
                    }}
                    className="inline-flex items-center justify-center gap-1.5 rounded-sm border border-booth-crimson bg-booth-parchment/70 px-3 py-2 font-mono text-[11px] font-bold uppercase text-booth-crimson hover:bg-booth-crimson hover:text-white"
                  >
                    <Camera className="h-3.5 w-3.5" />
                    Split Camera
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setMode("collab-host");
                      setStage("upload");
                    }}
                    className="inline-flex items-center justify-center gap-1.5 rounded-sm border border-booth-ink/40 bg-white px-3 py-2 font-mono text-[11px] font-bold uppercase text-booth-ink hover:border-booth-crimson hover:text-booth-crimson"
                  >
                    <ImagePlus className="h-3.5 w-3.5" />
                    Split Gallery
                  </button>
                </div>
              </div>

              {/* Join a Friend's Existing Split-Frame Invite */}
              <JoinCollabPanel />
            </div>

            {/* Right: Decorative Strip Sample Preview */}
            <div className="flex flex-col items-center md:col-span-5">
              <div className="w-48 rounded-sm border border-booth-ink/25 bg-white p-3 shadow-[8px_8px_0px_rgba(30,27,24,0.12)]">
                <div className="space-y-2">
                  {["01 · SMILE", "02 · PEACE", "03 · CANDID", "04 · SILLY"].map((label) => (
                    <div
                      key={label}
                      className="flex aspect-[4/3] items-center justify-center border border-booth-border bg-booth-cream font-mono text-[10px] font-bold tracking-widest text-booth-muted"
                    >
                      {label}
                    </div>
                  ))}
                </div>
                <div className="mt-3 border-t border-booth-border pt-2 text-center">
                  <div className="font-display text-sm font-bold uppercase tracking-wider text-booth-ink">
                    SNAPSTRIP BOOTH
                  </div>
                  <div className="font-mono text-[9px] text-booth-muted">✦ 4 POSES · 1 STRIP ✦</div>
                </div>
              </div>
            </div>
          </div>
        )}

        {stage === "camera" && (
          <CameraBooth
            initialPhotos={
              (mode === "solo" ? photos : halfPhotos).length === 4
                ? mode === "solo"
                  ? photos
                  : halfPhotos
                : undefined
            }
            selectedLook={selectedLook}
            onLookChange={setSelectedLook}
            onComplete={(captured) => handlePhotosReady(captured, "camera")}
            onSwitchToUpload={() => setStage("upload")}
            onBack={() => setStage("welcome")}
            collabConfig={activeCollabConfig}
          />
        )}

        {stage === "upload" && (
          <GalleryUploader
            initialPhotos={
              (mode === "solo" ? photos : halfPhotos).length === 4
                ? mode === "solo"
                  ? photos
                  : halfPhotos
                : undefined
            }
            selectedLook={selectedLook}
            onLookChange={setSelectedLook}
            onComplete={(uploaded) => handlePhotosReady(uploaded, "upload")}
            onSwitchToCamera={() => setStage("camera")}
            onBack={() => setStage("welcome")}
            collabConfig={activeCollabConfig}
          />
        )}

        {stage === "collab-waiting" && (
          <CollabShareWaiting
            sessionId={sessionId}
            hostSide={hostSide}
            hostLook={selectedLook}
            hostPhotos={halfPhotos}
            onEditMyHalf={() => setStage(lastCaptureMode)}
            onCollabCompleted={(mergedPhotos) => {
              setPhotos(mergedPhotos);
              setStage("preview");
            }}
          />
        )}

        {stage === "preview" && (
          <StripDispenserReveal
            sessionId={sessionId}
            photos={photos}
            look={selectedLook}
            onEditPhotos={() =>
              mode === "collab-host"
                ? handleStartNewSession()
                : setStage(lastCaptureMode)
            }
            onStartNewSession={handleStartNewSession}
          />
        )}
      </main>
    </div>
  );
}
