import { NextResponse } from "next/server";
import { configureProp } from "@/lib/config";
import { getExternalUserId } from "@/lib/user";
import { errorMessage } from "@/lib/safe";

/**
 * POST /api/actions/configure
 * Fetches remote options for a single prop, given the props configured so far.
 * Body: { key, version?, propName, configuredProps, query?, page?, prevContext?, dynamicPropsId? }
 */
export async function POST(req: Request) {
  try {
    const body = await req.json();
    const { key, version, propName, configuredProps, query, page, prevContext, dynamicPropsId } =
      body ?? {};
    if (!key || !propName) {
      return NextResponse.json(
        { error: "Missing required fields: key, propName" },
        { status: 400 },
      );
    }
    const externalUserId = getExternalUserId();
    const result = await configureProp({
      key,
      version,
      externalUserId,
      propName,
      configuredProps: configuredProps ?? {},
      query,
      page,
      prevContext,
      dynamicPropsId,
    });
    return NextResponse.json(result);
  } catch (err) {
    return NextResponse.json({ error: errorMessage(err) }, { status: 500 });
  }
}
