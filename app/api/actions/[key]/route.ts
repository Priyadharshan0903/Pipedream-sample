import { NextResponse } from "next/server";
import { retrieveComponent } from "@/lib/components";
import { errorMessage } from "@/lib/safe";

/**
 * GET /api/actions/:key?version=<v>
 * Retrieves a component with its configurable_props (the input to the form).
 */
export async function GET(
  req: Request,
  { params }: { params: Promise<{ key: string }> },
) {
  try {
    const { key } = await params;
    const url = new URL(req.url);
    const version = url.searchParams.get("version") ?? undefined;
    const component = await retrieveComponent(decodeURIComponent(key), version);
    return NextResponse.json({ component });
  } catch (err) {
    return NextResponse.json({ error: errorMessage(err) }, { status: 500 });
  }
}
