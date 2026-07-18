import { NextResponse } from "next/server";
import { runAction } from "@/lib/config";
import { getExternalUserId } from "@/lib/user";
import { getRun, saveRun } from "@/lib/runs";
import { errorMessage } from "@/lib/safe";

/**
 * POST /api/runs/:id/rerun
 * Re-runs a saved run UNCHANGED — same component key, version, and
 * configured_props — and persists the new run.
 */
export async function POST(
  _req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await params;
    const externalUserId = getExternalUserId();
    const prior = getRun(externalUserId, id);
    if (!prior) {
      return NextResponse.json({ error: "Run not found" }, { status: 404 });
    }

    const result = await runAction({
      key: prior.componentKey,
      version: prior.componentVersion ?? undefined,
      externalUserId,
      configuredProps: prior.configuredProps,
    });

    const saved = saveRun({
      externalUserId,
      componentKey: prior.componentKey,
      componentVersion: prior.componentVersion ?? undefined,
      configuredProps: prior.configuredProps,
      result,
      label: `rerun of ${prior.id.slice(0, 8)}`,
    });

    return NextResponse.json({ ...result, runId: saved.id });
  } catch (err) {
    return NextResponse.json({ error: errorMessage(err) }, { status: 500 });
  }
}
