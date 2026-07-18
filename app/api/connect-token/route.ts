import { NextResponse } from "next/server";
import { getServerClient } from "@/lib/pipedream";
import { getExternalUserId } from "@/lib/user";
import { errorMessage } from "@/lib/safe";

/**
 * Mints a short-lived Connect token for the current external_user_id.
 *
 * This is the target of the browser SDK's `tokenCallback`. Tokens expire after
 * ~4 hours, so the SDK calls this endpoint again whenever it needs a fresh one
 * — we mint on demand, never once.
 *
 * The client secret lives only in the server client; it never reaches here's
 * response body. We return exactly what tokens.create returns:
 * { token, expiresAt, connectLinkUrl }.
 */
export async function POST() {
  try {
    const externalUserId = getExternalUserId();
    const client = getServerClient();
    const res = await client.tokens.create({ externalUserId });
    // Do NOT log `res` — it contains the token.
    return NextResponse.json(res);
  } catch (err) {
    return NextResponse.json({ error: errorMessage(err) }, { status: 500 });
  }
}
