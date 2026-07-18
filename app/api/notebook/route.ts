import { NextResponse } from "next/server";
import { getExternalUserId } from "@/lib/user";
import { getNotebook, saveNotebook } from "@/lib/notebook";
import { errorMessage } from "@/lib/safe";

/**
 * GET  /api/notebook?key=<componentKey>  → { content, updatedAt }
 * PUT  /api/notebook  { key, content }   → saves the markdown scratchpad
 */
export async function GET(req: Request) {
  try {
    const key = new URL(req.url).searchParams.get("key");
    if (!key) {
      return NextResponse.json({ error: "Missing key" }, { status: 400 });
    }
    const externalUserId = getExternalUserId();
    return NextResponse.json(getNotebook(externalUserId, key));
  } catch (err) {
    return NextResponse.json({ error: errorMessage(err) }, { status: 500 });
  }
}

export async function PUT(req: Request) {
  try {
    const body = await req.json();
    const { key, content } = body ?? {};
    if (!key) {
      return NextResponse.json({ error: "Missing key" }, { status: 400 });
    }
    const externalUserId = getExternalUserId();
    const saved = saveNotebook(externalUserId, key, content ?? "");
    return NextResponse.json(saved);
  } catch (err) {
    return NextResponse.json({ error: errorMessage(err) }, { status: 500 });
  }
}
