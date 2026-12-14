"use client";

import { useFormatter, useTranslations } from "next-intl";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { formatDate, formatDateTime } from "@/lib/format";
import { formatKpiHours } from "../format";
import type { ProjectRating, ReviewRow, ReviewTask } from "../types";

export function ReviewScores({ review }: { review: ReviewRow }) {
  const t = useTranslations("Kpi");
  const format = useFormatter();
  const formatScore = (score: number | null) => score === null ? "–" : format.number(score);
  const scores = [
    {
      label: t("onTime"),
      score: review.onTimeScore,
      context: review.taskMinutes === 0 ? t("noTasks") : t("onTimeHours", {
        onTime: formatKpiHours(review.onTimeMinutes, format),
        total: formatKpiHours(review.taskMinutes, format),
      }),
    },
    {
      label: t("attendance"),
      score: review.attendanceScore,
      context: t("attendanceDays", { paid: formatScore(review.paidUnits), standard: formatScore(review.standardDays) }),
    },
    {
      label: t("pmScore"),
      score: review.ratingScore,
      context: review.ratingProjects === 0 ? t("noProjectsToRate") : t("ratingProgress", {
        rated: format.number(review.ratedProjects),
        total: format.number(review.ratingProjects),
      }),
    },
  ];
  return (
    <div className="max-w-3xl space-y-3 rounded-xl border bg-card p-4">
      <dl>
        <dt className="text-sm text-muted-foreground">{t("final")}</dt>
        <dd className="text-3xl font-bold tabular-nums">{formatScore(review.finalCoefficient)}</dd>
      </dl>
      <dl className="border-t pt-1 sm:grid sm:grid-cols-[auto_minmax(0,1fr)_auto]">
        {scores.map(({ label, score, context }) => (
          <div key={label} className="grid grid-cols-[minmax(0,1fr)_auto] items-baseline gap-x-4 gap-y-1 py-2 sm:col-span-full sm:grid-cols-subgrid">
            <dt className="text-sm font-medium">{label}</dt>
            <dd className="col-start-1 row-start-2 text-sm text-muted-foreground sm:col-start-2 sm:row-start-1">{context}</dd>
            <dd className="col-start-2 row-start-1 text-right text-sm tabular-nums sm:col-start-3">{formatScore(score)}</dd>
          </div>
        ))}
      </dl>
      <p className="text-sm text-muted-foreground">{t("coefficientHint")}</p>
      {review.adjustedCoefficient !== null ? (
        <div className="space-y-1 text-sm">
          <p className="tabular-nums">{t("adjustmentSummary", {
            machine: formatScore(review.machineCoefficient),
            adjusted: formatScore(review.adjustedCoefficient),
          })}</p>
          {review.adjustReason && (
            <p className="break-words">{t("adjustmentReason", { reason: review.adjustReason })}{review.adjustedByName && ` · ${review.adjustedByName}`}</p>
          )}
        </div>
      ) : null}
      {review.pmNotRated && <Badge variant="warning">{t("missingRatings")}</Badge>}
      {review.lockedAt && (
        <p className="text-sm text-muted-foreground">{t("lockedAt", { date: formatDateTime(review.lockedAt) })}{review.lockedByName && ` · ${review.lockedByName}`}</p>
      )}
    </div>
  );
}

export function CountedTasks({ tasks }: { tasks: ReviewTask[] }) {
  const t = useTranslations("Kpi");
  const format = useFormatter();
  return (
    <section className="space-y-3">
      <h2 className="font-semibold">{t("tasks")}</h2>
      {!tasks.length ? <p className="text-sm text-muted-foreground">{t("noTasks")}</p> : (
        <div className="rounded-xl border bg-card">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{t("task")}</TableHead>
                <TableHead>{t("baselineHours")}</TableHead>
                <TableHead>{t("baselineDue")}</TableHead>
                <TableHead>{t("completed")}</TableHead>
                <TableHead>{t("result")}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {tasks.map((task) => (
                <TableRow key={task.taskId}>
                  <TableCell><div className="font-medium">{task.taskKey ?? "—"}</div>{task.projectCode}</TableCell>
                  <TableCell>
                    {task.baselineMinutes === null ? "–" : formatKpiHours(task.baselineMinutes, format)}
                    {task.noBaseline && <div className="text-xs text-muted-foreground">{t("noBaseline")}</div>}
                  </TableCell>
                  <TableCell>{formatDate(task.baselineDueDate)}</TableCell>
                  <TableCell>{formatDateTime(task.completedAt)}</TableCell>
                  <TableCell><Badge variant={task.onTime ? "success" : "warning"}>{t(task.onTime ? "onTime" : "late")}</Badge></TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}
    </section>
  );
}

export function ProjectRatings({ ratings }: { ratings: ProjectRating[] }) {
  const t = useTranslations("Kpi");
  return (
    <section className="space-y-2">
      <h2 className="font-semibold">{t("projectRatings")}</h2>
      {!ratings.length ? <p className="text-sm text-muted-foreground">{t("noRatings")}</p> : (
        <ul className="divide-y rounded-lg border bg-card">
          {ratings.map((rating) => (
            <li className="flex items-start justify-between gap-3 p-3" key={rating.projectId}>
              <div className="min-w-0 break-words">
                <p className="font-medium">{rating.projectName ?? rating.projectCode ?? "—"}</p>
                {rating.raterName && <p className="text-xs text-muted-foreground">{rating.raterName}</p>}
                {rating.note && <p className="mt-1 text-sm">{rating.note}</p>}
              </div>
              <Badge variant="outline">{t("ratingValue", { rating: rating.rating })}</Badge>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
