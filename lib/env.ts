/**
 * Central place to read + validate the Pipedream server credentials.
 * These are read on the server only. The client secret must NEVER be sent to
 * the browser — nothing in this file is imported by a client component.
 */

export type ProjectEnvironment = "development" | "production";

export interface PipedreamEnv {
  clientId: string;
  clientSecret: string;
  projectId: string;
  projectEnvironment: ProjectEnvironment;
  /** Optional pinned external_user_id. If absent, one is generated + persisted. */
  externalUserId?: string;
}

function required(name: string): string {
  const v = process.env[name];
  if (!v || v.trim() === "") {
    throw new Error(
      `Missing required env var ${name}. Copy .env.local.example to .env.local and fill it in.`,
    );
  }
  return v.trim();
}

export function getPipedreamEnv(): PipedreamEnv {
  const projectEnvironment = (
    process.env.PIPEDREAM_PROJECT_ENVIRONMENT || "development"
  ).trim() as ProjectEnvironment;

  if (
    projectEnvironment !== "development" &&
    projectEnvironment !== "production"
  ) {
    throw new Error(
      `PIPEDREAM_PROJECT_ENVIRONMENT must be "development" or "production", got "${projectEnvironment}".`,
    );
  }

  return {
    clientId: required("PIPEDREAM_CLIENT_ID"),
    clientSecret: required("PIPEDREAM_CLIENT_SECRET"),
    projectId: required("PIPEDREAM_PROJECT_ID"),
    projectEnvironment,
    externalUserId: process.env.PIPEDREAM_EXTERNAL_USER_ID?.trim() || undefined,
  };
}
