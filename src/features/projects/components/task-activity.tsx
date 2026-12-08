import { useId, useState, type ReactNode } from "react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { ErrorState, LoadingState } from "@/components/shared/states";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { formatDateTime } from "@/lib/format";
import { addComment } from "../work-api";
import { useComments, useEvents, useWorkErrorMessage, useWorkMutation } from "../work-hooks";
import type { Task } from "../work-types";
import { PersonChip } from "./badges";
import { EventLine } from "./overview-tab";

export function TaskActivity({ task, renderHeader }: { task: Task; renderHeader: (action: ReactNode) => ReactNode }) {
  const t = useTranslations("ProjectWork");
  const errorMessage = useWorkErrorMessage();
  const taskId = task.card.id;
  const comments = useComments(taskId);
  const events = useEvents(taskId);
  const timelineId = useId();
  const [body, setBody] = useState("");
  const [showActivity, setShowActivity] = useState(true);
  const add = useWorkMutation(() => addComment(taskId, body));

  const timeline = [
    ...(comments.data ?? []).map((comment) => ({ comment, timestamp: comment.createdAt })),
    ...(showActivity ? (events.data ?? []).map((event) => ({ event, timestamp: event.occurredAt })) : []),
  ].sort((a, b) => Date.parse(b.timestamp) - Date.parse(a.timestamp));

  return (
    <section className="grid min-w-0 grid-cols-1 gap-3">
      {renderHeader(
        <Button
          size="xs"
          variant="ghost"
          aria-expanded={showActivity}
          aria-controls={timelineId}
          onClick={() => setShowActivity((visible) => !visible)}
        >
          {t(showActivity ? "hideActivity" : "showActivity")}
        </Button>,
      )}
      {task.can.comment && (
        <div className="grid gap-2">
          <Textarea
            rows={2}
            className="bg-background"
            aria-label={t("commentPlaceholder")}
            placeholder={t("commentPlaceholder")}
            value={body}
            onChange={(event) => setBody(event.target.value)}
          />
          <div>
            <Button
              size="sm"
              disabled={!body.trim() || add.isPending}
              onClick={() => add.mutate(undefined, { onSuccess: () => setBody(""), onError: (error) => toast.error(errorMessage(error)) })}
            >
              {t("send")}
            </Button>
          </div>
        </div>
      )}
      <div id={timelineId} className="grid gap-2">
        {(comments.isPending || (showActivity && events.isPending)) && <LoadingState className="py-2" />}
        {comments.isError && <ErrorState error={comments.error} onRetry={() => comments.refetch()} />}
        {showActivity && events.isError && <ErrorState error={events.error} onRetry={() => events.refetch()} />}
        {!timeline.length && comments.isSuccess && (!showActivity || events.isSuccess) && (
          <p className="text-sm text-muted-foreground">{t(showActivity ? "noActivity" : "noComments")}</p>
        )}
        {timeline.length > 0 && (
          <ul className="grid min-w-0 gap-3.5 text-sm wrap-anywhere">
            {timeline.map((entry) =>
              "event" in entry ? (
                <EventLine key={`event-${entry.event.id}`} event={entry.event} stacked />
              ) : (
                <li key={`comment-${entry.comment.id}`} className="grid gap-1">
                  <span className="flex flex-wrap items-center gap-2">
                    <PersonChip person={entry.comment.author} />
                    <time dateTime={entry.timestamp} className="text-xs text-muted-foreground">{formatDateTime(entry.timestamp)}</time>
                  </span>
                  <p className="wrap-break-word whitespace-pre-wrap">{entry.comment.body}</p>
                </li>
              ),
            )}
          </ul>
        )}
      </div>
    </section>
  );
}
