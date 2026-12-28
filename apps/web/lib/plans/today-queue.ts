import type { PlanSummary } from "./plan-repository"

export type QueueStep = {
  id: string
  title: string
  /** Calendar date, YYYY-MM-DD */
  dueDate: string
  minutes: number
  isOverdue: boolean
}

export type QueueGroup = {
  planId: string
  title: string
  completedCount: number
  totalCount: number
  steps: QueueStep[]
  minutes: number
}

export type OtherPlan = {
  planId: string
  title: string
  /** Earliest upcoming dated step, if any */
  next: QueueStep | null
  hasOpenSteps: boolean
}

export type TodayQueue = {
  groups: QueueGroup[]
  others: OtherPlan[]
  stepCount: number
  overdueCount: number
  minutes: number
  /** The soonest dated step after today, for getting ahead */
  upcoming: { planId: string; planTitle: string; step: QueueStep } | null
}

/**
 * Due dates are stored as calendar dates at UTC midnight, so they are compared
 * as YYYY-MM-DD strings. Parsing them into local time would move them to the
 * previous day west of UTC.
 */
export function toDateKey(date: Date) {
  const month = String(date.getMonth() + 1).padStart(2, "0")
  const day = String(date.getDate()).padStart(2, "0")

  return `${date.getFullYear()}-${month}-${day}`
}

export function parseDateKey(key: string) {
  const [year = 0, month = 1, day = 1] = key.split("-").map(Number)

  return new Date(year, month - 1, day)
}

/**
 * Groups today's work by plan. Plans with overdue steps come first; otherwise
 * the order of `plans` is kept, so callers decide what "most recent" means.
 */
export function buildTodayQueue(plans: PlanSummary[], now: Date): TodayQueue {
  const today = toDateKey(now)
  const groups: QueueGroup[] = []
  const others: OtherPlan[] = []
  let upcoming: TodayQueue["upcoming"] = null

  for (const plan of plans) {
    const allSteps = plan.steps ?? []
    const openSteps = allSteps.filter((step) => !step.isCompleted)

    if (allSteps.length > 0 && openSteps.length === 0) {
      continue
    }

    const datedSteps = openSteps
      .flatMap<QueueStep>((step) => {
        if (!step.dueDate) return []

        const dueDate = step.dueDate.slice(0, 10)
        return [
          {
            id: step.id,
            title: step.title,
            dueDate,
            minutes: step.estimatedMinutes,
            isOverdue: dueDate < today,
          },
        ]
      })
      // Array.prototype.sort is stable, so steps keep plan order within a day
      .sort((a, b) => a.dueDate.localeCompare(b.dueDate))

    const dueSteps = datedSteps.filter((step) => step.dueDate <= today)
    const next = datedSteps.find((step) => step.dueDate > today) ?? null

    if (next && (!upcoming || next.dueDate < upcoming.step.dueDate)) {
      upcoming = { planId: plan.id, planTitle: plan.title, step: next }
    }

    if (dueSteps.length === 0) {
      others.push({
        planId: plan.id,
        title: plan.title,
        next,
        hasOpenSteps: openSteps.length > 0,
      })
      continue
    }

    groups.push({
      planId: plan.id,
      title: plan.title,
      completedCount: allSteps.length - openSteps.length,
      totalCount: allSteps.length,
      steps: dueSteps,
      minutes: sumMinutes(dueSteps),
    })
  }

  const hasOverdue = (group: QueueGroup) =>
    group.steps.some((step) => step.isOverdue)
  groups.sort((a, b) => Number(hasOverdue(b)) - Number(hasOverdue(a)))

  const steps = groups.flatMap((group) => group.steps)

  return {
    groups,
    others,
    stepCount: steps.length,
    overdueCount: steps.filter((step) => step.isOverdue).length,
    minutes: sumMinutes(steps),
    upcoming,
  }
}

export function sumMinutes(steps: Pick<QueueStep, "minutes">[]) {
  return steps.reduce((total, step) => total + step.minutes, 0)
}
