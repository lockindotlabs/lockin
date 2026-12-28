import assert from "node:assert"
import { describe, it } from "node:test"

import type { PlanSummary } from "../lib/plans/plan-repository"
import { buildTodayQueue, toDateKey } from "../lib/plans/today-queue"

const NOW = new Date(2026, 11, 28, 14, 10)

type StepInput = [
  id: string,
  dueDate: string | null,
  minutes?: number,
  isCompleted?: boolean,
]

function plan(id: string, steps: StepInput[]): PlanSummary {
  return {
    id,
    title: id,
    taskCount: steps.length,
    updatedAt: "2026-12-27T00:00:00.000Z",
    steps: steps.map(
      ([stepId, dueDate, minutes = 25, isCompleted = false]) => ({
        id: stepId,
        title: stepId,
        isCompleted,
        dueDate: dueDate ? `${dueDate}T00:00:00.000Z` : null,
        estimatedMinutes: minutes,
      })
    ),
  }
}

describe("buildTodayQueue", () => {
  it("groups due steps from several plans and totals them", () => {
    const queue = buildTodayQueue(
      [
        plan("a", [
          ["a1", "2026-12-28", 25],
          ["a2", "2026-12-28", 20],
        ]),
        plan("b", [["b1", "2026-12-28", 30]]),
        plan("c", [["c1", "2026-12-30"]]),
      ],
      NOW
    )

    assert.deepStrictEqual(
      queue.groups.map((group) => [group.planId, group.minutes]),
      [
        ["a", 45],
        ["b", 30],
      ]
    )
    assert.strictEqual(queue.stepCount, 3)
    assert.strictEqual(queue.minutes, 75)
    assert.deepStrictEqual(
      queue.others.map((other) => other.planId),
      ["c"]
    )
  })

  it("puts plans with overdue steps first and keeps the given order otherwise", () => {
    const queue = buildTodayQueue(
      [
        plan("a", [["a1", "2026-12-28"]]),
        plan("b", [["b1", "2026-12-28"]]),
        plan("late", [
          ["today", "2026-12-28"],
          ["yesterday", "2026-12-27"],
        ]),
      ],
      NOW
    )

    assert.deepStrictEqual(
      queue.groups.map((group) => group.planId),
      ["late", "a", "b"]
    )
    assert.deepStrictEqual(
      queue.groups[0]?.steps.map((step) => [step.id, step.isOverdue]),
      [
        ["yesterday", true],
        ["today", false],
      ]
    )
    assert.strictEqual(queue.overdueCount, 1)
  })

  it("ignores completed steps and leaves out finished plans", () => {
    const queue = buildTodayQueue(
      [
        plan("finished", [["f1", "2026-12-28", 25, true]]),
        plan("a", [
          ["a1", "2026-12-28", 25, true],
          ["a2", "2026-12-28", 10],
        ]),
      ],
      NOW
    )

    assert.strictEqual(queue.stepCount, 1)
    assert.strictEqual(queue.groups[0]?.completedCount, 1)
    assert.strictEqual(queue.groups[0]?.totalCount, 2)
    assert.deepStrictEqual(queue.others, [])
  })

  it("finds the soonest upcoming step and keeps undated and empty plans", () => {
    const queue = buildTodayQueue(
      [
        plan("later", [["l1", "2027-01-05"]]),
        plan("sooner", [["s1", "2026-12-29"]]),
        plan("undated", [["u1", null]]),
        plan("empty", []),
      ],
      NOW
    )

    assert.strictEqual(queue.stepCount, 0)
    assert.strictEqual(queue.upcoming?.step.id, "s1")
    assert.deepStrictEqual(
      queue.others.map((other) => [other.planId, other.hasOpenSteps]),
      [
        ["later", true],
        ["sooner", true],
        ["undated", true],
        ["empty", false],
      ]
    )
  })

  it("uses the local calendar day for today", () => {
    assert.strictEqual(toDateKey(new Date(2026, 0, 5, 23, 59)), "2026-01-05")
  })
})
