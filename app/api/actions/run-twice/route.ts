import { NextResponse } from "next/server";
import { runAction } from "@/lib/config";
import { getExternalUserId } from "@/lib/user";
import { saveRun } from "@/lib/runs";
import { classifyRunTwice, diffJson, verdictLabel } from "@/lib/diff";
import { errorMessage } from "@/lib/safe";

/**
 * POST /api/actions/run-twice
 * Fires the same action twice back-to-back, persists both runs, diffs the two
 * results, and labels the outcome (identical / timestamps-ids only / material).
 * This is how you find out whether an action is actually idempotent.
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
    const args = {
      key,
      version,
      externalUserId,
      configuredProps: configuredProps ?? {},
      dynamicPropsId,
    };

    const first = await runAction(args);
    const second = await runAction(args);

    const a = saveRun({
      externalUserId,
      componentKey: key,
      componentVersion: version,
      configuredProps: configuredProps ?? {},
      result: first,
      label: "run-twice a",
    });
    const b = saveRun({
      externalUserId,
      componentKey: key,
      componentVersion: version,
      configuredProps: configuredProps ?? {},
      result: second,
      label: "run-twice b",
    });

    // Diff the return values (the meaningful payload), not our wrapper metadata.
    const diff = diffJson(first.ret, second.ret);
    const verdict = classifyRunTwice(diff);

    return NextResponse.json({
      first: { ...first, runId: a.id },
      second: { ...second, runId: b.id },
      diff,
      verdict,
      verdictLabel: verdictLabel(verdict),
    });
  } catch (err) {
    return NextResponse.json({ error: errorMessage(err) }, { status: 500 });
  }
}
