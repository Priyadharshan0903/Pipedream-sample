import { NextResponse } from "next/server";
import { listActions } from "@/lib/components";
import { errorMessage } from "@/lib/safe";

/**
 * GET /api/actions?app=<slug>&q=<search>
 * Lists the actions available for an app (props stripped for a lean payload).
 */
export async function GET(req: Request) {
  try {
    const url = new URL(req.url);
    const app = url.searchParams.get("app");
    const q = url.searchParams.get("q") ?? undefined;
    if (!app) {
      return NextResponse.json(
        { error: "Missing required query param: app" },
        { status: 400 },
      );
    }
    const actions = await listActions(app, q);
    return NextResponse.json({ app, actions });
  } catch (err) {
    return NextResponse.json({ error: errorMessage(err) }, { status: 500 });
  }
}
