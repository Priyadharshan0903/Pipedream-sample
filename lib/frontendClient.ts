"use client";

import { createFrontendClient } from "@pipedream/sdk/browser";

/**
 * Browser-side Pipedream client. Used ONLY for the Connect popup flow
 * (connectAccount). Everything else — listing accounts, components, running
 * actions — goes through our own server routes so the client secret never
 * leaves the server.
 *
 * The tokenCallback is invoked by the SDK whenever it needs a token (including
 * after the ~4h expiry). It hits our server route, which mints a fresh one.
 */
export function makeFrontendClient(
  externalUserId: string,
  projectEnvironment: "development" | "production",
) {
  return createFrontendClient({
    externalUserId,
    projectEnvironment,
    tokenCallback: async () => {
      const res = await fetch("/api/connect-token", { method: "POST" });
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        throw new Error(body.error || `Failed to mint connect token (${res.status})`);
      }
      // Shape: { token, expiresAt, connectLinkUrl }. Never log this.
      return res.json();
    },
  });
}
