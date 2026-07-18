import { NextResponse } from "next/server";
import { runAction } from "@/lib/config";
import { getExternalUserId } from "@/lib/user";
import { saveRun } from "@/lib/runs";
import { errorMessage } from "@/lib/safe";

/**
 * POST /api/actions/run
 * Fires the action against the connected account and returns the result plus
 * wall-clock duration. Third-party failures come back with statusCode + body.
 * Body: { key, version?, configuredProps, dynamicPropsId? }
 */
export async function POST(req: Request) {
  try {
    const body = await req.json();
    const { key, version, configuredProps, dynamicPropsId } = body ?? {};
    if (!key) {
      return NextResponse.json(
        { error: "Missing required field: key" },
        { status: 400 },
      );
    }
    const externalUserId = getExternalUserId();
    const result = await runAction({
      key,
      version,
      externalUserId,
      configuredProps: configuredProps ?? {},
      dynamicPropsId,
    });
    // Persist every run so it can be re-run and diffed.
    const saved = saveRun({
      externalUserId,
      componentKey: key,
      componentVersion: version,
      configuredProps: configuredProps ?? {},
      result,
    });
    return NextResponse.json({ ...result, runId: saved.id });
  } catch (err) {
    return NextResponse.json({ error: errorMessage(err) }, { status: 500 });
  }
}
