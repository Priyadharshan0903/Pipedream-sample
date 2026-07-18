import { NextResponse } from "next/server";
import { getExternalUserId } from "@/lib/user";
import { getPipedreamEnv } from "@/lib/env";
import { errorMessage } from "@/lib/safe";

/**
 * Exposes the current external_user_id + environment to the client so the
 * browser SDK can be initialized with a real, server-authoritative id.
 * (No secrets here — only the id and the environment name.)
 */
export async function GET() {
  try {
    const externalUserId = getExternalUserId();
    const { projectEnvironment } = getPipedreamEnv();
    return NextResponse.json({ externalUserId, projectEnvironment });
  } catch (err) {
    return NextResponse.json({ error: errorMessage(err) }, { status: 500 });
  }
}
