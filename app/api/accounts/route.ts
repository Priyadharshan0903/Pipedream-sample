import { NextResponse } from "next/server";
import { getExternalUserId } from "@/lib/user";
import { syncAccounts } from "@/lib/accounts";
import { errorMessage } from "@/lib/safe";

/**
 * GET /api/accounts
 * Syncs the live account list from Pipedream into local pointers, then returns
 * the reconciled list. Pipedream is the source of truth; SQLite mirrors it.
 */
export async function GET() {
  try {
    const externalUserId = getExternalUserId();
    const accounts = await syncAccounts(externalUserId);
    return NextResponse.json({ externalUserId, accounts });
  } catch (err) {
    return NextResponse.json({ error: errorMessage(err) }, { status: 500 });
  }
}
