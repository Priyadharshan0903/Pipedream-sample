import { NextResponse } from "next/server";
import { getExternalUserId } from "@/lib/user";
import { disconnectAccount } from "@/lib/accounts";
import { errorMessage } from "@/lib/safe";

/**
 * DELETE /api/accounts/:id
 * Disconnects the account in Pipedream and removes the local pointer.
 */
export async function DELETE(
  _req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await params;
    const externalUserId = getExternalUserId();
    await disconnectAccount(externalUserId, id);
    return NextResponse.json({ ok: true });
  } catch (err) {
    return NextResponse.json({ error: errorMessage(err) }, { status: 500 });
  }
}
