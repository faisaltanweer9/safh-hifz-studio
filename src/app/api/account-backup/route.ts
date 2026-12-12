import { NextRequest } from "next/server";

import {
  readAccountBackup,
  validateIncomingBackupPayload,
  writeAccountBackup,
} from "@/lib/account-backup-store";
import { resolveSessionIsolationKey } from "@/lib/data";
import { withSessionJson } from "@/lib/route-helpers";
import { getSession } from "@/lib/session";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const sessionContext = await getSession(request);
  if (!sessionContext.session.userSession) {
    return withSessionJson(
      sessionContext,
      {
        error: "Sign in with Quran ID to restore your cloud backup.",
        signedIn: false,
      },
      401,
    );
  }

  const accountKey = await resolveSessionIsolationKey(sessionContext.session);
  if (!accountKey) {
    return withSessionJson(
      sessionContext,
      {
        error: "Could not resolve Quran ID identity for cloud backup.",
      },
      400,
    );
  }

  const result = await readAccountBackup(accountKey);
  return withSessionJson(sessionContext, {
    ok: true,
    backup: result.backup,
    persistenceMode: result.persistenceMode,
    persistenceReady: result.persistenceReady,
  });
}

export async function POST(request: NextRequest) {
  const sessionContext = await getSession(request);
  if (!sessionContext.session.userSession) {
    return withSessionJson(
      sessionContext,
      { error: "Sign in with Quran ID to back up your progress." },
      401,
    );
  }

  const accountKey = await resolveSessionIsolationKey(sessionContext.session);
  if (!accountKey) {
    return withSessionJson(
      sessionContext,
      { error: "Could not resolve Quran ID identity for cloud backup." },
      400,
    );
  }

  const rawBody = await request.json().catch(() => null);
  const { snapshot, error } = validateIncomingBackupPayload(rawBody);
  if (!snapshot) {
    return withSessionJson(
      sessionContext,
      { error: error ?? "Invalid backup payload." },
      400,
    );
  }

  const written = await writeAccountBackup(accountKey, snapshot);
  if (!written.persistenceReady) {
    return withSessionJson(
      sessionContext,
      {
        ok: false,
        persistenceMode: written.persistenceMode,
        persistenceReady: false,
        error: "Persistent Redis cloud backup is not configured on this server.",
      },
      503,
    );
  }

  return withSessionJson(sessionContext, {
    ok: true,
    updatedAt: written.backup.updatedAt,
    performance: written.backup.performance,
    persistenceMode: written.persistenceMode,
    persistenceReady: written.persistenceReady,
    backup: written.backup,
  });
}
