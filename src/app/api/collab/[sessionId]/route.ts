import { NextRequest, NextResponse } from "next/server";
import {
  completeCollabGuest,
  getCollabSession,
  saveCollabHost,
} from "@/lib/store";
import { LookId, PhotoFrameItem, SplitHalf } from "@/lib/types";

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ sessionId: string }> }
) {
  const { sessionId } = await context.params;
  const collab = getCollabSession(sessionId);
  if (!collab) {
    return NextResponse.json({ collab: null }, { status: 200 });
  }
  return NextResponse.json({ collab });
}

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ sessionId: string }> }
) {
  try {
    const { sessionId } = await context.params;
    const body = (await req.json()) as {
      role?: "host" | "guest";
      hostSide?: SplitHalf;
      hostLook?: LookId;
      hostPhotos?: PhotoFrameItem[];
      guestPhotos?: PhotoFrameItem[];
      mergedPhotos?: PhotoFrameItem[];
    };

    if (body.role === "host") {
      if (!body.hostPhotos || body.hostPhotos.length !== 4) {
        return NextResponse.json(
          { error: "Exactly 4 host photos are required." },
          { status: 400 }
        );
      }

      const collab = saveCollabHost({
        sessionId,
        hostSide: body.hostSide === "right" ? "right" : "left",
        hostLook: body.hostLook ?? "warm-film",
        hostPhotos: body.hostPhotos,
      });
      return NextResponse.json({ collab }, { status: 201 });
    }

    if (body.role === "guest") {
      if (
        !body.guestPhotos ||
        body.guestPhotos.length !== 4 ||
        !body.mergedPhotos ||
        body.mergedPhotos.length !== 4
      ) {
        return NextResponse.json(
          { error: "Exactly 4 guest and 4 merged photos are required." },
          { status: 400 }
        );
      }

      const collab = completeCollabGuest({
        sessionId,
        guestPhotos: body.guestPhotos,
        mergedPhotos: body.mergedPhotos,
      });

      if (!collab) {
        return NextResponse.json(
          { error: "Collab session not found or expired." },
          { status: 404 }
        );
      }

      return NextResponse.json({ collab }, { status: 200 });
    }

    return NextResponse.json({ error: "Invalid collab role." }, { status: 400 });
  } catch (error) {
    console.error("POST /api/collab failed:", error);
    return NextResponse.json(
      { error: "Failed to save collab session." },
      { status: 500 }
    );
  }
}
