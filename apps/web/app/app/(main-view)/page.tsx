"use client"

import * as React from "react"
import { useAuth } from "@clerk/nextjs"
import { useRouter } from "next/navigation"
import { useTranslation } from "react-i18next"
import { toast } from "sonner"

import { HomeView } from "@/components/home/home-view"
import {
  effortTodaySeconds,
  fetchFocusBlockSettings,
  fetchFocusSessions,
  fetchPlanWithSteps,
  type FocusSession,
} from "@/lib/focus/focus-api"
import { startSprint } from "@/lib/focus/start-sprint"
import { getPlan, savePlan } from "@/lib/plans/plan-repository"
import { useRecentlyOpenedPlans } from "@/lib/plans/recently-opened-plans"
import { toDateKey } from "@/lib/plans/today-queue"
import { usePlanSummaries } from "@/lib/plans/use-plan-summaries"

const NEW_STEP_MINUTES = 25

export default function Page() {
  const { t } = useTranslation()
  const { getToken } = useAuth()
  const router = useRouter()
  const { plans, isLoaded, hasError } = usePlanSummaries()
  const recentPlans = useRecentlyOpenedPlans(plans)
  const [sessions, setSessions] = React.useState<FocusSession[]>([])
  const [isStarting, setIsStarting] = React.useState(false)

  React.useEffect(() => {
    let isActive = true

    void fetchFocusSessions(getToken).then((nextSessions) => {
      if (isActive) setSessions(nextSessions)
    })

    return () => {
      isActive = false
    }
  }, [getToken])

  const handleStartSprint = async (planId: string, stepIds: string[]) => {
    if (isStarting) return
    setIsStarting(true)

    const [plan, blockSettings] = await Promise.all([
      fetchPlanWithSteps(planId, getToken),
      fetchFocusBlockSettings(getToken),
    ])
    const steps = (plan?.steps ?? []).filter((step) =>
      stepIds.includes(step.id)
    )
    const session =
      plan && steps.length > 0
        ? await startSprint({
            plan,
            steps,
            durationSeconds:
              steps.reduce((sum, step) => sum + step.estimatedMinutes, 0) * 60,
            blockSettings,
            getToken,
          })
        : null

    if (session) {
      router.push(`/app/focus/session/${session.id}`)
      return
    }

    setIsStarting(false)
    toast.error(
      t("app.home.error.start", {
        defaultValue: "The sprint didn't start. Try again.",
      })
    )
  }

  const handleAddStep = async (planId: string, title: string) => {
    try {
      const plan = await getPlan(planId)
      if (!plan) throw new Error("Plan not found")

      await savePlan({
        ...plan,
        tasks: [
          ...plan.tasks,
          {
            id: crypto.randomUUID(),
            title,
            description: "",
            dueDate: toDateKey(new Date()),
            durationMinutes: NEW_STEP_MINUTES,
            isCompleted: false,
          },
        ],
      })
      return true
    } catch {
      toast.error(
        t("app.home.error.addStep", {
          defaultValue: "The step wasn't added. Try again.",
        })
      )
      return false
    }
  }

  return (
    <HomeView
      plans={recentPlans}
      isLoaded={isLoaded}
      hasError={hasError}
      activeSession={sessions.find((session) => !session.endedAt) ?? null}
      focusedSeconds={effortTodaySeconds(sessions)}
      isStarting={isStarting}
      onStartSprint={handleStartSprint}
      onAddStep={handleAddStep}
    />
  )
}
