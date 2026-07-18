import { NextResponse } from "next/server";
import { getExternalUserId } from "@/lib/user";
import { getRun } from "@/lib/runs";
import { errorMessage } from "@/lib/safe";

/**
 * GET /api/runs/:id — full saved run (configured_props + result).
 */
export async function GET(
  _req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await params;
    const externalUserId = getExternalUserId();
    const run = getRun(externalUserId, id);
    if (!run) {
      return NextResponse.json({ error: "Run not found" }, { status: 404 });
    }
    return NextResponse.json({ run });
  } catch (err) {
    return NextResponse.json({ error: errorMessage(err) }, { status: 500 });
  }
}
