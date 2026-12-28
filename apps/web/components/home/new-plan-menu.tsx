"use client"

import * as React from "react"
import { useTranslation } from "react-i18next"
import { Plus } from "@untitledui/icons"

import { PlanPromptForm } from "@/components/home/plan-prompt-form"
import { Button } from "@workspace/ui/components/button"
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@workspace/ui/components/dialog"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@workspace/ui/components/dropdown-menu"

export function NewPlanMenu({
  onCreateBlankPlan,
}: {
  onCreateBlankPlan: () => void
}) {
  const { t } = useTranslation()
  const [isDialogOpen, setIsDialogOpen] = React.useState(false)
  const dialogTitle = t("app.home.plan.title", {
    defaultValue: "What do you need to get done?",
  })

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger
          render={
            <Button
              variant="outline"
              size="sm"
              className="flex-1 justify-start border-sidebar-border hover:bg-sidebar-accent hover:text-sidebar-accent-foreground"
            />
          }
        >
          <Plus data-icon="inline-start" />
          <span>{t("app.actions.newPlan", { defaultValue: "New Plan" })}</span>
        </DropdownMenuTrigger>
        <DropdownMenuContent className="w-64">
          <DropdownMenuGroup>
            <DropdownMenuItem
              className="flex-col items-start gap-0.5 py-2"
              onClick={() => setIsDialogOpen(true)}
            >
              <span className="font-medium">
                {t("app.newPlanMenu.ai", { defaultValue: "Draft with AI" })}
              </span>
              <span className="text-xs text-muted-foreground">
                {t("app.newPlanMenu.aiHint", {
                  defaultValue: "Describe a goal or paste a brief",
                })}
              </span>
            </DropdownMenuItem>
            <DropdownMenuItem
              className="flex-col items-start gap-0.5 py-2"
              onClick={onCreateBlankPlan}
            >
              <span className="font-medium">
                {t("app.newPlanMenu.blank", { defaultValue: "Blank plan" })}
              </span>
              <span className="text-xs text-muted-foreground">
                {t("app.newPlanMenu.blankHint", {
                  defaultValue: "Write the steps yourself",
                })}
              </span>
            </DropdownMenuItem>
          </DropdownMenuGroup>
        </DropdownMenuContent>
      </DropdownMenu>

      <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>{dialogTitle}</DialogTitle>
          </DialogHeader>
          <PlanPromptForm
            layout="area"
            label={dialogTitle}
            autoFocus
            onSubmitted={() => setIsDialogOpen(false)}
          />
        </DialogContent>
      </Dialog>
    </>
  )
}
