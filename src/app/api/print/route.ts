import { NextRequest, NextResponse } from "next/server";
import { enqueuePrintJob, getAgentStatus, listRecentJobs } from "@/lib/store";
import { LookId, PrintLayoutMode, StripThemeId } from "@/lib/types";

export async function GET() {
  return NextResponse.json({
    jobs: listRecentJobs(12),
    agent: getAgentStatus(),
  });
}

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as {
      sessionId?: string;
      imageBase64?: string;
      layout?: PrintLayoutMode;
      theme?: StripThemeId;
      look?: LookId;
      caption?: string;
    };

    if (!body.sessionId || !body.imageBase64) {
      return NextResponse.json(
        { error: "sessionId and imageBase64 are required." },
        { status: 400 }
      );
    }

    const result = enqueuePrintJob({
      sessionId: body.sessionId,
      imageBase64: body.imageBase64,
      layout: body.layout ?? "4x6-double",
      theme: body.theme ?? "cream",
      look: body.look ?? "original",
      caption: body.caption ?? "SNAPSTRIP BOOTH",
    });

    return NextResponse.json(result, { status: result.alreadyPrinted ? 200 : 201 });
  } catch (error) {
    console.error("POST /api/print failed:", error);
    return NextResponse.json({ error: "Failed to enqueue print job." }, { status: 500 });
  }
}
