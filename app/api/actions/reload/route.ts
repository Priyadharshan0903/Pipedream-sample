import { NextResponse } from "next/server";
import { reloadProps } from "@/lib/config";
import { getExternalUserId } from "@/lib/user";
import { errorMessage } from "@/lib/safe";

/**
 * POST /api/actions/reload
 * Regenerates the form after a reloadProps:true prop changes.
 * Body: { key, version?, configuredProps, dynamicPropsId? }
 * Returns the new configurable_props + a dynamic_props_id to thread onward.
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
    const result = await reloadProps({
      key,
      version,
      externalUserId,
      configuredProps: configuredProps ?? {},
      dynamicPropsId,
    });
    return NextResponse.json(result);
  } catch (err) {
    return NextResponse.json({ error: errorMessage(err) }, { status: 500 });
  }
}
