import { NextResponse } from "next/server";
import { listApps } from "@/lib/apps";
import { errorMessage } from "@/lib/safe";

/**
 * GET /api/apps?q=<search>&after=<cursor>
 * Lists connectable apps (cursor-paginated) for the connect-account picker.
 */
export async function GET(req: Request) {
  try {
    const url = new URL(req.url);
    const q = url.searchParams.get("q") ?? undefined;
    const after = url.searchParams.get("after") ?? undefined;
    const result = await listApps(q, after);
    return NextResponse.json(result);
  } catch (err) {
    return NextResponse.json({ error: errorMessage(err) }, { status: 500 });
  }
}
