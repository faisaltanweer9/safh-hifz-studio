import { NextRequest, NextResponse } from "next/server";

export const dynamic = "force-dynamic";

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ roomId: string }> },
) {
  const { roomId } = await context.params;
  return NextResponse.json(
    {
      ok: false,
      code: "RETIRED_ENDPOINT",
      roomId,
      message:
        "Friend Rooms have moved to private invitation-based Learning Circles at /circles.",
    },
    { status: 410 },
  );
}

export async function POST(
  _request: NextRequest,
  context: { params: Promise<{ roomId: string }> },
) {
  const { roomId } = await context.params;
  return NextResponse.json(
    {
      ok: false,
      code: "RETIRED_ENDPOINT",
      roomId,
      message:
        "Friend Rooms have moved to private invitation-based Learning Circles at /circles.",
    },
    { status: 410 },
  );
}
