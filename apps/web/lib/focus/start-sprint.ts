"use client"

import type { FocusBlockSettings } from "./block-settings"
import { notifyExtensionSessionStarted } from "./extension-bridge"
import {
  startFocusSession,
  type FocusSession,
  type PlanStep,
} from "./focus-api"

/**
 * Creates a focus session and hands its steps to the session page and the
 * extension. Returns null when the session could not be created.
 */
export async function startSprint({
  plan,
  steps,
  durationSeconds,
  blockSettings,
  getToken,
}: {
  plan: { id: string; name: string }
  steps: PlanStep[]
  durationSeconds: number
  blockSettings: FocusBlockSettings
  getToken: () => Promise<string | null>
}): Promise<FocusSession | null> {
  const session = await startFocusSession(
    { planId: plan.id, plannedDuration: durationSeconds },
    getToken
  )

  if (!session) {
    return null
  }

  // Store selected steps in sessionStorage for session page
  sessionStorage.setItem(
    `lockin:session:${session.id}:steps`,
    JSON.stringify(steps)
  )

  // Backup steps and session ID in localStorage for tab-recovery
  localStorage.setItem("lockin:active_session_id", session.id)
  localStorage.setItem(
    `lockin:session:${session.id}:steps`,
    JSON.stringify(steps)
  )

  // Push the start event straight to the extension so its HUD/blocking/
  // popup mirror this sprint immediately, instead of only discovering it
  // whenever the popup happens to open and poll the server.
  notifyExtensionSessionStarted({
    sessionId: session.id,
    planId: plan.id,
    taskName: plan.name,
    duration: durationSeconds,
    startTime: new Date(session.startedAt).getTime(),
    blocklistHard: blockSettings.blocklistHard,
    blocklistSoft: blockSettings.blocklistSoft,
    tabGuard: blockSettings.tabGuard,
    tasks: steps.map((step) => ({
      id: step.id,
      label: step.title,
      done: step.status === "DONE",
      durationMinutes: step.estimatedMinutes,
    })),
  })

  return session
}
