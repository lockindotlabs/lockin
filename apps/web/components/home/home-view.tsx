"use client"

import * as React from "react"
import Link from "next/link"
import { useTranslation } from "react-i18next"
import { ChevronSelectorVertical } from "@untitledui/icons"

import { AppPageShell } from "@/components/app-page-shell"
import { PlanPromptForm } from "@/components/home/plan-prompt-form"
import {
  formatDuration,
  formatMinutes,
  type FocusSession,
} from "@/lib/focus/focus-api"
import type { PlanSummary } from "@/lib/plans/plan-repository"
import {
  buildTodayQueue,
  parseDateKey,
  sumMinutes,
  toDateKey,
  type OtherPlan,
  type QueueGroup,
  type QueueStep,
} from "@/lib/plans/today-queue"
import { buildPlanHref } from "@/lib/routing/plan-url"
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@workspace/ui/components/accordion"
import { Badge } from "@workspace/ui/components/badge"
import { Button } from "@workspace/ui/components/button"
import { Card, CardContent, CardFooter } from "@workspace/ui/components/card"
import { Checkbox } from "@workspace/ui/components/checkbox"
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@workspace/ui/components/collapsible"
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyTitle,
} from "@workspace/ui/components/empty"
import {
  Field,
  FieldContent,
  FieldGroup,
  FieldLabel,
  FieldLegend,
  FieldSet,
  FieldTitle,
} from "@workspace/ui/components/field"
import {
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupInput,
} from "@workspace/ui/components/input-group"
import {
  Item,
  ItemActions,
  ItemContent,
  ItemDescription,
  ItemGroup,
  ItemTitle,
} from "@workspace/ui/components/item"
import { Skeleton } from "@workspace/ui/components/skeleton"
import { Spinner } from "@workspace/ui/components/spinner"

const VISIBLE_GROUPS = 5
const VISIBLE_STEPS = 5

export type HomeViewProps = {
  /** Most recently opened first */
  plans: PlanSummary[]
  isLoaded: boolean
  hasError: boolean
  activeSession: FocusSession | null
  focusedSeconds: number
  isStarting: boolean
  onStartSprint: (planId: string, stepIds: string[]) => void
  onAddStep: (planId: string, title: string) => Promise<boolean>
}

export function HomeView(props: HomeViewProps) {
  const { t, i18n } = useTranslation()
  const { plans, isLoaded, hasError, activeSession, focusedSeconds } = props

  if (!isLoaded) {
    return (
      <AppPageShell contentClassName="max-w-3xl">
        <div className="flex flex-col gap-3" aria-hidden="true">
          <Skeleton className="h-4 w-48" />
          <Skeleton className="h-9 w-80 max-w-full" />
          <Skeleton className="mt-6 h-52 w-full rounded-xl" />
          <Skeleton className="h-16 w-full" />
          <Skeleton className="h-16 w-full" />
        </div>
      </AppPageShell>
    )
  }

  if (hasError) {
    return (
      <AppPageShell contentClassName="max-w-3xl">
        <Empty role="alert">
          <EmptyHeader>
            <EmptyTitle>
              <h1>
                {t("app.home.error.title", {
                  defaultValue: "Your plans didn't load",
                })}
              </h1>
            </EmptyTitle>
            <EmptyDescription>
              {t("app.home.error.description", {
                defaultValue: "Check your connection, then try again.",
              })}
            </EmptyDescription>
          </EmptyHeader>
          <EmptyContent>
            <Button variant="outline" onClick={() => window.location.reload()}>
              {t("app.home.error.retry", { defaultValue: "Try again" })}
            </Button>
          </EmptyContent>
        </Empty>
      </AppPageShell>
    )
  }

  const now = new Date()
  const queue = buildTodayQueue(plans, now)
  const today = new Intl.DateTimeFormat(i18n.language, {
    weekday: "long",
    day: "numeric",
    month: "long",
  }).format(now)
  const dayLine = [
    today,
    focusedSeconds >= 60
      ? t("app.focus.focusedToday", {
          duration: formatDuration(focusedSeconds),
          defaultValue: "{{duration}} focused today",
        })
      : null,
  ]
    .filter(Boolean)
    .join(" · ")

  return (
    <AppPageShell contentClassName="max-w-3xl">
      {activeSession && <RunningSprint session={activeSession} />}

      {queue.groups.length > 0 ? (
        <>
          <header>
            <p className="mb-2 text-sm text-muted-foreground">{dayLine}</p>
            <h1 className="text-3xl font-semibold tracking-tight text-balance">
              {t("app.home.queue.title", {
                count: queue.stepCount,
                duration: formatMinutes(queue.minutes),
                defaultValue: "{{count}} steps today, about {{duration}}",
              })}
            </h1>
            <p className="mt-2 text-sm text-muted-foreground">
              {t("app.home.queue.plans", {
                count: queue.groups.length + queue.others.length,
                due: queue.groups.length,
                defaultValue: "From {{due}} of your {{count}} plans.",
              })}
              {queue.overdueCount > 0 && (
                <>
                  {" "}
                  {t("app.home.queue.overdue", {
                    count: queue.overdueCount,
                    defaultValue: "{{count}} steps are overdue.",
                  })}
                </>
              )}
            </p>
          </header>
          <Queue {...props} groups={queue.groups} others={queue.others} />
          <PlanPromptForm
            layout="line"
            label={t("app.home.prompt.label", {
              defaultValue: "Plan something new",
            })}
          />
        </>
      ) : (
        <PlanningLead
          {...props}
          dayLine={dayLine}
          others={queue.others}
          upcoming={queue.upcoming}
        />
      )}
    </AppPageShell>
  )
}

function RunningSprint({ session }: { session: FocusSession }) {
  const { t } = useTranslation()

  return (
    <Item variant="outline">
      <ItemContent>
        <ItemTitle>
          {t("app.home.running.title", { defaultValue: "Sprint running" })}
        </ItemTitle>
        {session.plan?.name && (
          <ItemDescription>{session.plan.name}</ItemDescription>
        )}
      </ItemContent>
      <ItemActions>
        <Button
          nativeButton={false}
          render={<Link href={`/app/focus/session/${session.id}`} />}
        >
          {t("app.home.running.back", { defaultValue: "Back to sprint" })}
        </Button>
      </ItemActions>
    </Item>
  )
}

function Queue({
  groups,
  others,
  activeSession,
  isStarting,
  onStartSprint,
  onAddStep,
}: HomeViewProps & { groups: QueueGroup[]; others: OtherPlan[] }) {
  const { t } = useTranslation()
  const headingId = React.useId()
  // null: nothing chosen yet, so the first plan is open
  const [chosen, setChosen] = React.useState<string[] | null>(null)
  const [showAll, setShowAll] = React.useState(false)
  const firstPlanId = groups[0]?.planId ?? ""
  const isChosenQueued =
    chosen?.every((id) => groups.some((group) => group.planId === id)) ?? false
  const openPlans = chosen && isChosenQueued ? chosen : [firstPlanId]
  const visibleGroups = showAll ? groups : groups.slice(0, VISIBLE_GROUPS)
  const hiddenCount = groups.length - visibleGroups.length

  return (
    <section aria-labelledby={headingId} className="flex flex-col gap-2">
      <h2 id={headingId} className="sr-only">
        {t("app.home.queue.label", { defaultValue: "Today's queue" })}
      </h2>
      <Accordion value={openPlans} onValueChange={setChosen}>
        {visibleGroups.map((group) => (
          <AccordionItem key={group.planId} value={group.planId}>
            <AccordionTrigger className="items-center gap-4">
              <QueueGroupSummary
                group={group}
                isOpen={openPlans.includes(group.planId)}
              />
            </AccordionTrigger>
            {/* Padding keeps the card's ring inside the clipped panel */}
            <AccordionContent className="px-px pt-px [&_a]:no-underline">
              <QueueGroupSteps
                group={group}
                canStart={!activeSession}
                isStarting={isStarting}
                onStartSprint={onStartSprint}
                onAddStep={onAddStep}
              />
            </AccordionContent>
          </AccordionItem>
        ))}
      </Accordion>
      {hiddenCount > 0 && (
        <Button
          variant="outline"
          className="self-start"
          onClick={() => setShowAll(true)}
        >
          {t("app.home.queue.morePlans", {
            count: hiddenCount,
            defaultValue: "Show {{count}} more plans due today",
          })}
        </Button>
      )}
      {others.length > 0 && (
        <OtherPlans
          plans={others}
          label={t("app.home.others.title", {
            count: others.length,
            defaultValue: "{{count}} other plans, nothing due today",
          })}
        />
      )}
    </section>
  )
}

function QueueGroupSummary({
  group,
  isOpen,
}: {
  group: QueueGroup
  isOpen: boolean
}) {
  const { t } = useTranslation()

  return (
    <span className="flex min-w-0 flex-1 flex-wrap items-center gap-x-4 gap-y-1">
      <span className="flex min-w-0 flex-[1_1_14rem] flex-col gap-1">
        <span className="wrap-anywhere">
          <PlanTitle title={group.title} />
        </span>
        <span className="truncate font-normal text-muted-foreground">
          {isOpen ? (
            t("app.home.queue.progress", {
              completed: group.completedCount,
              total: group.totalCount,
              defaultValue: "{{completed}} of {{total}} steps done",
            })
          ) : (
            <>
              {t("app.focus.nextStep", { defaultValue: "Next:" })}{" "}
              {group.steps[0]?.title}
            </>
          )}
        </span>
      </span>
      <span className="font-normal text-muted-foreground tabular-nums">
        {t("app.focus.stepCount", {
          count: group.steps.length,
          defaultValue: "{{count}} steps",
        })}
        {" · "}
        {formatMinutes(group.minutes)}
      </span>
    </span>
  )
}

function QueueGroupSteps({
  group,
  canStart,
  isStarting,
  onStartSprint,
  onAddStep,
}: {
  group: QueueGroup
  canStart: boolean
  isStarting: boolean
  onStartSprint: HomeViewProps["onStartSprint"]
  onAddStep: HomeViewProps["onAddStep"]
}) {
  const { t } = useTranslation()
  const formatDue = useDueLabel()
  const id = React.useId()
  // Only the first step is picked until the user chooses otherwise
  const [choices, setChoices] = React.useState<Record<string, boolean>>({})
  const [showAll, setShowAll] = React.useState(false)
  const [isAdding, setIsAdding] = React.useState(false)

  const isPicked = (step: QueueStep) =>
    choices[step.id] ?? step === group.steps[0]
  const visibleSteps = showAll
    ? group.steps
    : group.steps.slice(0, VISIBLE_STEPS)
  const hiddenCount = group.steps.length - visibleSteps.length
  const picked = group.steps.filter(isPicked)

  return (
    <Card size="sm">
      <CardContent className="flex flex-col gap-4">
        <FieldSet>
          <FieldLegend className="sr-only">
            {t("app.home.queue.steps", { defaultValue: "Steps to work on" })}
          </FieldLegend>
          <FieldGroup data-slot="checkbox-group">
            {visibleSteps.map((step) => {
              const fieldId = `${id}-${step.id}`
              const title =
                step.title.trim() ||
                t("app.home.queue.untitledStep", {
                  defaultValue: "Untitled step",
                })

              return (
                <Field key={step.id} orientation="horizontal">
                  {canStart && (
                    <Checkbox
                      id={fieldId}
                      checked={isPicked(step)}
                      onCheckedChange={(checked) =>
                        setChoices((current) => ({
                          ...current,
                          [step.id]: checked,
                        }))
                      }
                    />
                  )}
                  <FieldContent className="min-w-0 flex-row flex-wrap items-center gap-x-4">
                    {canStart ? (
                      <FieldLabel
                        htmlFor={fieldId}
                        className="min-w-0 flex-[1_1_12rem] cursor-pointer font-normal wrap-anywhere"
                      >
                        {title}
                      </FieldLabel>
                    ) : (
                      <FieldTitle className="min-w-0 flex-[1_1_12rem] font-normal wrap-anywhere">
                        {title}
                      </FieldTitle>
                    )}
                    <Badge variant={step.isOverdue ? "destructive" : "outline"}>
                      {formatDue(step)}
                    </Badge>
                  </FieldContent>
                  <span className="w-14 shrink-0 text-right text-muted-foreground tabular-nums">
                    {formatMinutes(step.minutes)}
                  </span>
                </Field>
              )
            })}
          </FieldGroup>
        </FieldSet>
        {hiddenCount > 0 && (
          <Button
            variant="outline"
            size="sm"
            className="self-start"
            onClick={() => setShowAll(true)}
          >
            {t("app.home.queue.moreSteps", {
              count: hiddenCount,
              defaultValue: "Show {{count}} more steps",
            })}
          </Button>
        )}
        {isAdding && (
          <AddStepForm
            onAdd={(title) => onAddStep(group.planId, title)}
            onClose={() => setIsAdding(false)}
          />
        )}
      </CardContent>
      <CardFooter className="flex-wrap gap-2">
        {canStart && (
          <>
            <Button
              disabled={picked.length === 0 || isStarting}
              onClick={() =>
                onStartSprint(
                  group.planId,
                  picked.map((step) => step.id)
                )
              }
            >
              {isStarting && <Spinner data-icon="inline-start" aria-hidden />}
              {picked.length === 0
                ? t("app.home.queue.pickStep", {
                    defaultValue: "Tick a step to start",
                  })
                : t("app.home.queue.start", {
                    duration: formatMinutes(sumMinutes(picked)),
                    defaultValue: "Start {{duration}} sprint",
                  })}
            </Button>
            <Button
              variant="outline"
              nativeButton={false}
              render={
                <Link
                  href={`/app/focus?plan=${encodeURIComponent(group.planId)}`}
                />
              }
            >
              {t("app.home.queue.setup", {
                defaultValue: "Set time and blocked sites",
              })}
            </Button>
          </>
        )}
        {!isAdding && (
          <Button variant="ghost" onClick={() => setIsAdding(true)}>
            {t("app.home.queue.addStep", { defaultValue: "Add a step" })}
          </Button>
        )}
        <Button
          variant="ghost"
          nativeButton={false}
          render={<Link href={buildPlanHref({ planId: group.planId })} />}
        >
          {t("app.home.queue.openPlan", { defaultValue: "Open plan" })}
        </Button>
      </CardFooter>
    </Card>
  )
}

function AddStepForm({
  onAdd,
  onClose,
}: {
  onAdd: (title: string) => Promise<boolean>
  onClose: () => void
}) {
  const { t } = useTranslation()
  const id = React.useId()
  const [title, setTitle] = React.useState("")
  const [isSaving, setIsSaving] = React.useState(false)
  const label = t("app.home.queue.newStep", {
    defaultValue: "New step, due today",
  })

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()

    const nextTitle = title.trim()
    if (!nextTitle || isSaving) return

    setIsSaving(true)
    const added = await onAdd(nextTitle)
    setIsSaving(false)

    if (added) onClose()
  }

  return (
    <form onSubmit={handleSubmit}>
      <Field>
        <FieldLabel htmlFor={id}>{label}</FieldLabel>
        <InputGroup>
          <InputGroupInput
            autoFocus
            id={id}
            value={title}
            onChange={(event) => setTitle(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Escape") onClose()
            }}
          />
          <InputGroupAddon align="inline-end">
            <InputGroupButton onClick={onClose}>
              {t("app.actions.cancel", { defaultValue: "Cancel" })}
            </InputGroupButton>
            <InputGroupButton
              type="submit"
              variant="secondary"
              disabled={isSaving || title.trim().length === 0}
            >
              {isSaving && <Spinner data-icon="inline-start" aria-hidden />}
              {t("app.home.queue.saveStep", { defaultValue: "Add" })}
            </InputGroupButton>
          </InputGroupAddon>
        </InputGroup>
      </Field>
    </form>
  )
}

function OtherPlans({ plans, label }: { plans: OtherPlan[]; label: string }) {
  const { t } = useTranslation()
  const formatDue = useDueLabel()

  return (
    <Collapsible className="flex flex-col gap-2">
      <CollapsibleTrigger
        render={<Button variant="outline" className="w-full justify-between" />}
      >
        {label}
        <ChevronSelectorVertical data-icon="inline-end" aria-hidden />
      </CollapsibleTrigger>
      <CollapsibleContent>
        <ItemGroup className="gap-1">
          {plans.map((plan) => (
            <div key={plan.planId} role="listitem">
              <Item
                size="sm"
                render={<Link href={buildPlanHref({ planId: plan.planId })} />}
              >
                <ItemContent>
                  <ItemTitle>
                    <PlanTitle title={plan.title} />
                  </ItemTitle>
                </ItemContent>
                <ItemActions>
                  <Badge variant="outline">
                    {plan.next
                      ? formatDue(plan.next)
                      : plan.hasOpenSteps
                        ? t("app.home.others.noDates", {
                            defaultValue: "No dates set",
                          })
                        : t("app.home.others.noSteps", {
                            defaultValue: "No steps yet",
                          })}
                  </Badge>
                </ItemActions>
              </Item>
            </div>
          ))}
        </ItemGroup>
      </CollapsibleContent>
    </Collapsible>
  )
}

function PlanningLead({
  plans,
  dayLine,
  others,
  upcoming,
  activeSession,
  isStarting,
  onStartSprint,
}: HomeViewProps & {
  dayLine: string
  others: OtherPlan[]
  upcoming: ReturnType<typeof buildTodayQueue>["upcoming"]
}) {
  const { t } = useTranslation()
  const formatDue = useDueLabel()
  const isFirstVisit = plans.length === 0
  const title = isFirstVisit
    ? t("app.home.first.title", {
        defaultValue: "What have you been putting off?",
      })
    : t("app.home.clear.title", {
        defaultValue: "What do you want to get done next?",
      })

  return (
    <>
      <section className="flex flex-col gap-5">
        <header>
          {!isFirstVisit && (
            <p className="mb-2 text-sm text-muted-foreground">{dayLine}</p>
          )}
          <h1 className="text-3xl font-semibold tracking-tight text-balance">
            {title}
          </h1>
          <p className="mt-2 max-w-prose text-sm text-muted-foreground">
            {isFirstVisit
              ? t("app.home.first.description", {
                  defaultValue:
                    "Describe it roughly. AI drafts short steps with time estimates, and you can start on the first one.",
                })
              : t("app.home.clear.description", {
                  defaultValue: "Nothing is due today.",
                })}
          </p>
        </header>
        <PlanPromptForm
          layout="area"
          label={title}
          examples={
            isFirstVisit
              ? [
                  t("app.home.first.example1", {
                    defaultValue: "Study for finals",
                  }),
                  t("app.home.first.example2", {
                    defaultValue: "Finish my UX case study",
                  }),
                  t("app.home.first.example3", {
                    defaultValue: "Clean my room",
                  }),
                ]
              : undefined
          }
        />
        <div className="flex flex-wrap gap-2">
          <Button
            variant="outline"
            nativeButton={false}
            render={<Link href={buildPlanHref()} />}
          >
            {t("app.newPlanMenu.blank", { defaultValue: "Blank plan" })}
          </Button>
          <Button
            variant="outline"
            nativeButton={false}
            render={<Link href="/app/templates" />}
          >
            {t("app.home.first.template", {
              defaultValue: "Start from a template",
            })}
          </Button>
        </div>
      </section>

      {upcoming && (
        <section className="flex flex-col gap-3">
          <h2 className="text-sm font-medium">
            {t("app.home.clear.ahead", { defaultValue: "Or get ahead" })}
          </h2>
          <Item variant="muted">
            <ItemContent>
              <ItemTitle>{upcoming.step.title}</ItemTitle>
              <ItemDescription>
                <PlanTitle title={upcoming.planTitle} />
                {" · "}
                {formatDue(upcoming.step)}
              </ItemDescription>
            </ItemContent>
            {!activeSession && (
              <ItemActions>
                <Button
                  variant="outline"
                  disabled={isStarting}
                  onClick={() =>
                    onStartSprint(upcoming.planId, [upcoming.step.id])
                  }
                >
                  {isStarting && (
                    <Spinner data-icon="inline-start" aria-hidden />
                  )}
                  {t("app.home.queue.start", {
                    duration: formatMinutes(upcoming.step.minutes),
                    defaultValue: "Start {{duration}} sprint",
                  })}
                </Button>
              </ItemActions>
            )}
          </Item>
        </section>
      )}

      {others.length > 0 && (
        <OtherPlans
          plans={others}
          label={t("app.home.others.all", {
            count: others.length,
            defaultValue: "Your {{count}} open plans",
          })}
        />
      )}
    </>
  )
}

function PlanTitle({ title }: { title: string }) {
  const { t } = useTranslation()

  return (
    <>
      {title.trim() ||
        t("app.plan.untitled", { defaultValue: "Untitled Plan" })}
    </>
  )
}

function useDueLabel() {
  const { t, i18n } = useTranslation()

  return (step: QueueStep) => {
    const now = new Date()
    if (step.dueDate === toDateKey(now)) {
      return t("app.home.due.today", { defaultValue: "Today" })
    }

    const date = new Intl.DateTimeFormat(i18n.language, {
      day: "numeric",
      month: "short",
    }).format(parseDateKey(step.dueDate))

    if (step.isOverdue) {
      return t("app.home.due.overdue", {
        date,
        defaultValue: "Overdue, {{date}}",
      })
    }

    const tomorrow = new Date(
      now.getFullYear(),
      now.getMonth(),
      now.getDate() + 1
    )
    return step.dueDate === toDateKey(tomorrow)
      ? t("app.home.due.tomorrow", { defaultValue: "Due tomorrow" })
      : t("app.home.due.date", { date, defaultValue: "Due {{date}}" })
  }
}
