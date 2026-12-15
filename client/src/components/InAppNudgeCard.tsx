import { X } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { trpc } from "@/lib/trpc";
import { trackEvent } from "@/lib/analytics";

type ReasonKey = "return_to_round_table" | "sentinel_slot" | "publish" | "annual_switch";

export interface InAppNudgeCardProps {
  reasonKey: ReasonKey;
  copy: string;
  href?: string;
  onDismiss?: () => void;
}

/** Inline only: it never creates a modal, overlay, toast, or notification. */
export function InAppNudgeCard({ reasonKey, copy, href, onDismiss }: InAppNudgeCardProps) {
  const dismiss = trpc.nudges.dismiss.useMutation({ onSuccess: onDismiss });
  const click = trpc.nudges.click.useMutation();

  const handleClick = () => {
    trackEvent("nudge_clicked", { reason_key: reasonKey });
    click.mutate({ reasonKey });
    if (href) window.location.assign(href);
  };

  const handleDismiss = () => {
    dismiss.mutate({ reasonKey });
  };

  return (
    <Card className="w-full border-cyan-500/25 bg-cyan-500/5 shadow-none">
      <CardContent className="flex items-center gap-3 px-4 py-3">
        {href ? (
          <button type="button" onClick={handleClick} className="min-w-0 flex-1 text-left text-sm text-foreground hover:text-cyan-200">
            {copy}
          </button>
        ) : (
          <p className="min-w-0 flex-1 text-sm text-foreground">{copy}</p>
        )}
        <Button type="button" variant="ghost" size="icon" aria-label="Dismiss" onClick={handleDismiss} disabled={dismiss.isPending}>
          <X className="h-4 w-4" />
        </Button>
      </CardContent>
    </Card>
  );
}
