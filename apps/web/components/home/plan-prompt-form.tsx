"use client"

import * as React from "react"
import { useRouter } from "next/navigation"
import { useTranslation } from "react-i18next"
import { toast } from "sonner"

import { createDbChat } from "@/lib/chat/db-chat-client"
import { savePendingAskPrompt } from "@/lib/chat/pending-ask-prompt"
import { buildAskHref } from "@/lib/routing/ask-url"
import { Button } from "@workspace/ui/components/button"
import {
  Field,
  FieldDescription,
  FieldGroup,
  FieldLabel,
} from "@workspace/ui/components/field"
import {
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupInput,
  InputGroupTextarea,
} from "@workspace/ui/components/input-group"
import { Spinner } from "@workspace/ui/components/spinner"

type PlanPromptFormProps = {
  /** "line" sits under the queue; "area" is for screens where planning leads. */
  layout: "line" | "area"
  label: string
  examples?: string[]
  autoFocus?: boolean
  onSubmitted?: () => void
}

/** Takes a goal and hands it to Ask AI, which drafts the plan. */
export function PlanPromptForm({
  layout,
  label,
  examples = [],
  autoFocus,
  onSubmitted,
}: PlanPromptFormProps) {
  const { t } = useTranslation()
  const router = useRouter()
  const id = React.useId()
  const areaRef = React.useRef<HTMLTextAreaElement>(null)
  const [prompt, setPrompt] = React.useState("")
  const [isSubmitting, setIsSubmitting] = React.useState(false)

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()

    const goal = prompt.trim()
    if (!goal || isSubmitting) return

    setIsSubmitting(true)

    try {
      const chat = await createDbChat()
      savePendingAskPrompt(chat.id, goal)
      router.push(buildAskHref({ chatSessionId: chat.id }))
      onSubmitted?.()
    } catch {
      setIsSubmitting(false)
      toast.error(
        t("app.home.prompt.error", {
          defaultValue: "Couldn't start the draft. Your text is still here.",
        })
      )
    }
  }

  const placeholder = t("app.home.prompt.placeholder", {
    defaultValue: "Describe a goal or paste the brief",
  })
  const submit = (
    <InputGroupButton
      type="submit"
      size={layout === "area" ? "sm" : "xs"}
      variant={layout === "area" ? "default" : "secondary"}
      disabled={isSubmitting || prompt.trim().length === 0}
    >
      {isSubmitting && <Spinner data-icon="inline-start" aria-hidden />}
      {t("app.home.prompt.submit", { defaultValue: "Draft with AI" })}
    </InputGroupButton>
  )

  if (layout === "line") {
    return (
      <form onSubmit={handleSubmit}>
        <Field>
          <FieldLabel htmlFor={id}>{label}</FieldLabel>
          <InputGroup>
            <InputGroupInput
              id={id}
              value={prompt}
              onChange={(event) => setPrompt(event.target.value)}
              placeholder={placeholder}
            />
            <InputGroupAddon align="inline-end">{submit}</InputGroupAddon>
          </InputGroup>
        </Field>
      </form>
    )
  }

  return (
    <form onSubmit={handleSubmit}>
      <FieldGroup>
        <Field>
          <FieldLabel htmlFor={id} className="sr-only">
            {label}
          </FieldLabel>
          <InputGroup>
            <InputGroupTextarea
              ref={areaRef}
              id={id}
              value={prompt}
              onChange={(event) => setPrompt(event.target.value)}
              placeholder={placeholder}
              autoFocus={autoFocus}
              className="max-h-60 min-h-24"
              onKeyDown={(event) => {
                if (
                  event.key === "Enter" &&
                  !event.shiftKey &&
                  !event.nativeEvent.isComposing
                ) {
                  event.preventDefault()
                  event.currentTarget.form?.requestSubmit()
                }
              }}
            />
            <InputGroupAddon align="block-end" className="justify-end">
              {submit}
            </InputGroupAddon>
          </InputGroup>
        </Field>
        {examples.length > 0 && (
          <Field>
            <FieldDescription>
              {t("app.home.first.examples", {
                defaultValue: "Or try one of these",
              })}
            </FieldDescription>
            <div className="flex flex-wrap gap-2">
              {examples.map((example) => (
                <Button
                  key={example}
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    setPrompt(example)
                    areaRef.current?.focus()
                  }}
                >
                  {example}
                </Button>
              ))}
            </div>
          </Field>
        )}
      </FieldGroup>
    </form>
  )
}
