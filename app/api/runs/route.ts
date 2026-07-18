import { NextResponse } from "next/server";
import { getExternalUserId } from "@/lib/user";
import { listRuns } from "@/lib/runs";
import { errorMessage } from "@/lib/safe";

/**
 * GET /api/runs?key=<componentKey>
 * Lists saved runs (newest first), optionally filtered by component key.
 */
export async function GET(req: Request) {
  try {
    const url = new URL(req.url);
    const key = url.searchParams.get("key") ?? undefined;
    const externalUserId = getExternalUserId();
    const runs = listRuns(externalUserId, key);
    return NextResponse.json({ runs });
  } catch (err) {
    return NextResponse.json({ error: errorMessage(err) }, { status: 500 });
  }
}
