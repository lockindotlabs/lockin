"use client"

import { useRef, useState } from "react"
import { Play, XIcon } from "lucide-react"
import { useTranslation } from "react-i18next"
import { Button } from "@workspace/ui/components/button"
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogTitle,
  DialogTrigger,
} from "@workspace/ui/components/dialog"

// Hosted in a Cloudflare R2 bucket behind this custom domain
const DEMO_VIDEO_SRC = "https://media.lockinlabs.online/lockin-demo.mp4"

export function DemoVideoDialog() {
  const { t } = useTranslation()
  const videoRef = useRef<HTMLVideoElement>(null)
  const [failed, setFailed] = useState(false)

  return (
    <Dialog
      onOpenChange={(open) => {
        if (open) setFailed(false)
        // Stop audio right away instead of after the exit animation
        else videoRef.current?.pause()
      }}
    >
      <DialogTrigger
        render={
          <Button
            size="lg"
            variant="outline"
            className="rounded-full will-change-transform dark:border-neutral-700 dark:text-neutral-200 dark:hover:bg-neutral-800"
          />
        }
      >
        <Play aria-hidden="true" />
        {t("landing.hero.watchDemo")}
      </DialogTrigger>

      {/* Width is also capped by viewport height so the 16:9 video always fits */}
      <DialogContent
        showCloseButton={false}
        className="gap-0 overflow-hidden bg-black p-0 ring-0 sm:max-w-[min(64rem,calc(100%-4rem),calc((100dvh-4rem)*16/9))]"
      >
        <DialogTitle className="sr-only">
          {t("landing.hero.demoVideoTitle")}
        </DialogTitle>

        {failed ? (
          <div
            role="status"
            className="flex aspect-video w-full items-center justify-center bg-muted px-14 text-center text-muted-foreground"
          >
            {t("landing.hero.demoUnavailable")}
          </div>
        ) : (
          <video
            ref={videoRef}
            src={DEMO_VIDEO_SRC}
            controls
            autoPlay
            playsInline
            aria-label={t("landing.hero.demoVideoTitle")}
            onError={() => setFailed(true)}
            className="aspect-video w-full"
          />
        )}

        {/* After the video in the DOM so it stacks on top; dark backing keeps it visible on any frame */}
        <DialogClose
          render={
            <Button
              variant="ghost"
              size="icon-sm"
              className="absolute top-3 right-3 rounded-full bg-black/60 text-white hover:bg-black/80 hover:text-white dark:hover:bg-black/80"
            />
          }
        >
          <XIcon aria-hidden="true" />
          <span className="sr-only">{t("landing.hero.closeDemo")}</span>
        </DialogClose>
      </DialogContent>
    </Dialog>
  )
}
