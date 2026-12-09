"use client";

import { useCallback, useMemo, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { CalendarRangeIcon, XIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { ListSkeleton } from "@/components/shared/skeletons";
import { EmptyState, ErrorState } from "@/components/shared/states";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { todayIsoDate } from "@/lib/format";
import { useProjectTimeline, useWorkErrorMessage } from "../work-hooks";
import { hoursText } from "../work-rules";
import type { Project } from "../types";
import type { ProjectTimeline, TimelinePerson, TimelineTask } from "../work-types";
import {
  PersonAvatar,
  SummaryBar,
  TaskBar,
  TimelineFrame,
  TimelineLegend,
  TimelineRow,
  TimelineToolbar,
  ZoneChip,
} from "../timeline/timeline-parts";
import { parseZoom, shiftedFrom, timelineWindow, type TimelineWindow, type Zoom } from "../timeline/timeline-scale";
import { SimpleSelect } from "./simple-select";

/** Giá trị "Mọi người" của ô lọc người (không có trên URL). */
const EVERYONE = "all";

type Props = {
  project: Project;
  onOpenTask: (key: string) => void;
  /** Mở tab Danh sách (dòng "Chưa lên lịch"). */
  onShowList: () => void;
};

/**
 * Tab "Lịch" của dự án (Gantt, workload bước 5): việc lá theo ngày hiệu lực, nhóm theo người, tô theo giai đoạn, vạch hôm
 * nay, dải sprint. Chỉ xem: bấm thanh để mở chi tiết việc. Mức phóng to, ngày đầu và người đang lọc nằm trên URL
 * (?zoom=&from=&person=). Trợ lý AI mở tab này với ?person= khi PM bấm một người: PM xem được việc của thành viên trong
 * dự án dù không xem được lịch phân bổ của họ trên mọi dự án.
 */
export function ProjectTimelineTab({ project, onOpenTask, onShowList }: Props) {
  const t = useTranslations("Timeline");
  const errorMessage = useWorkErrorMessage();
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const today = todayIsoDate();
  const zoom = parseZoom(params.get("zoom"));
  const window = timelineWindow(zoom, params.get("from"), today);
  const timeline = useProjectTimeline(project.id, window.from, window.to);
  const [showDone, setShowDone] = useState(true);
  const person = params.get("person");

  const update = useCallback(
    (changes: Record<string, string | null>) => {
      const next = new URLSearchParams(params.toString());
      for (const [key, value] of Object.entries(changes)) {
        if (value) next.set(key, value);
        else next.delete(key);
      }
      router.replace(`${pathname}?${next.toString()}`, { scroll: false });
    },
    [params, pathname, router],
  );

  return (
    <div className="grid gap-3">
      <div className="overflow-hidden rounded-xl border bg-card shadow-sm">
        <TimelineToolbar
          window={window}
          zoom={zoom}
          onZoom={(value: Zoom) => update({ zoom: value === "month" ? null : value, from: null })}
          onShift={(direction) => update({ from: shiftedFrom(window.from, zoom, direction) })}
          onToday={() => update({ from: null })}
        >
          {timeline.data && timeline.data.people.length > 1 && (
            <SimpleSelect
              size="sm"
              className="w-48"
              value={person ?? EVERYONE}
              onChange={(value) => update({ person: value === EVERYONE ? null : value })}
              options={[
                { value: EVERYONE, label: t("everyone") },
                ...timeline.data.people.map((p) => ({ value: p.person.id, label: p.person.fullName })),
              ]}
            />
          )}
          <label className="flex items-center gap-2 text-sm text-muted-foreground">
            <Checkbox checked={showDone} onCheckedChange={(checked) => setShowDone(checked === true)} />
            {t("showDone")}
          </label>
        </TimelineToolbar>
        {timeline.isPending ? (
          <ListSkeleton rows={6} className="p-3" />
        ) : timeline.isError ? (
          <ErrorState error={timeline.error} title={errorMessage(timeline.error)} onRetry={() => timeline.refetch()} className="m-4" />
        ) : (
          <>
            {/* Người trên URL không còn trong dự án (link cũ): ô chọn không có tên, báo và cho bỏ lọc. */}
            {person && !timeline.data.people.some((p) => p.person.id === person) && (
              <PersonFilter
                name={timeline.data.people.find((p) => p.person.id === person)?.person.fullName ?? null}
                onClear={() => update({ person: null })}
              />
            )}
            <TimelineBody
              data={timeline.data}
              window={window}
              zoom={zoom}
              today={today}
              showDone={showDone}
              person={person}
              onOpenTask={onOpenTask}
              onShowList={onShowList}
            />
          </>
        )}
      </div>
      <TimelineLegend />
    </div>
  );
}

type Group = { key: string; person: TimelinePerson | null; tasks: TimelineTask[] };

/** Dải "Chỉ xem việc của …" khi lọc theo một người, kèm nút về cả dự án. */
function PersonFilter({ name, onClear }: { name: string | null; onClear: () => void }) {
  const t = useTranslations("Timeline");
  return (
    <div className="flex flex-wrap items-center justify-between gap-2 border-b bg-primary/5 px-4 py-2 text-sm">
      <span>{name ? t("personFilter", { name }) : t("personFilterUnknown")}</span>
      <Button size="sm" variant="ghost" onClick={onClear}>
        <XIcon /> {t("personFilterClear")}
      </Button>
    </div>
  );
}

function TimelineBody({
  data,
  window,
  zoom,
  today,
  showDone,
  person,
  onOpenTask,
  onShowList,
}: {
  data: ProjectTimeline;
  window: TimelineWindow;
  zoom: Zoom;
  today: string;
  showDone: boolean;
  /** Chỉ hiện việc của người này (null = cả dự án). */
  person: string | null;
  onOpenTask: (key: string) => void;
  onShowList: () => void;
}) {
  const t = useTranslations("Timeline");
  const groups = useMemo(() => groupByPerson(data, showDone, person), [data, showDone, person]);
  const names = useMemo(() => new Map(data.people.map((p) => [p.person.id, p.person.fullName])), [data.people]);
  const empty = groups.every((group) => group.tasks.length === 0);

  return (
    <>
      {empty ? (
        <EmptyState icon={<CalendarRangeIcon />} title={t("emptyTitle")} description={t("emptyDescription")} />
      ) : (
        <TimelineFrame window={window} zoom={zoom} today={today} corner={t("cornerPeople")} sprints={data.sprints}>
          {groups.map((group) =>
            group.tasks.length === 0 && group.person === null ? null : (
              <div key={group.key}>
                <TimelineRow group trackClassName="h-12" label={<GroupLabel group={group} />}>
                  {group.tasks.length > 0 && (
                    <SummaryBar
                      start={group.tasks.reduce((min, task) => ((task.start ?? task.end) < min ? (task.start ?? task.end) : min), group.tasks[0].start ?? group.tasks[0].end)}
                      end={group.tasks.reduce((max, task) => (task.end > max ? task.end : max), group.tasks[0].end)}
                      window={window}
                    />
                  )}
                </TimelineRow>
                {group.tasks.map((task) => (
                  <TimelineRow
                    key={task.id}
                    label={
                      <button
                        type="button"
                        onClick={() => onOpenTask(task.key)}
                        className="flex min-w-0 items-center gap-2 rounded-sm pl-10 text-left hover:text-primary focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none max-sm:pl-2"
                      >
                        <span className="shrink-0 font-mono text-[11px] text-muted-foreground">{task.key}</span>
                        <span className={`truncate text-sm ${task.status === "DONE" ? "text-muted-foreground line-through decoration-muted-foreground/40" : ""}`}>
                          {task.title}
                        </span>
                      </button>
                    }
                  >
                    <TaskBar
                      task={task}
                      window={window}
                      today={today}
                      assigneeName={task.assigneeId ? (names.get(task.assigneeId) ?? null) : null}
                      onOpen={onOpenTask}
                    />
                  </TimelineRow>
                ))}
              </div>
            ),
          )}
        </TimelineFrame>
      )}
      <div className="flex flex-wrap items-center justify-between gap-2 border-t bg-muted/30 px-4 py-2.5 text-sm">
        {data.unscheduledCount > 0 ? (
          <button type="button" onClick={onShowList} className="font-medium text-primary hover:underline">
            {t("unscheduled", { count: data.unscheduledCount })}
          </button>
        ) : (
          <span className="text-muted-foreground">{t("allScheduled")}</span>
        )}
        <span className="text-muted-foreground">{t("clickHint")}</span>
      </div>
    </>
  );
}

function GroupLabel({ group }: { group: Group }) {
  const t = useTranslations("Timeline");
  if (group.person === null) {
    return (
      <>
        <span className="flex size-8 shrink-0 items-center justify-center rounded-full border border-dashed text-xs text-muted-foreground" aria-hidden>
          ?
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-sm font-semibold">{t("unassigned")}</span>
          <span className="block text-xs text-muted-foreground">{t("taskCount", { count: group.tasks.length })}</span>
        </span>
      </>
    );
  }
  const { person, zone, openTaskCount, remainingMinutes, role } = group.person;
  return (
    <>
      <PersonAvatar name={person.fullName} seed={person.id} imageUrl={person.avatarUrl} />
      <span className="min-w-0 flex-1">
        <span className="block truncate text-sm font-semibold">{person.fullName}</span>
        <span className="flex min-w-0 items-center gap-1.5 text-xs text-muted-foreground">
          {zone && <ZoneChip zone={zone} className="px-1.5 py-0 text-[10px]" />}
          <span className="truncate">
            {role === null ? t("leftProject") : t("personSummary", { count: openTaskCount, hours: hoursText(remainingMinutes) })}
          </span>
        </span>
      </span>
    </>
  );
}

/**
 * Nhóm việc theo người theo thứ tự backend trả (thành viên trước, theo tên); việc chưa giao ở cuối. Có `person` thì chỉ
 * giữ nhóm của người đó.
 */
export function groupByPerson(data: ProjectTimeline, showDone: boolean, person: string | null = null): Group[] {
  const tasks = showDone ? data.tasks : data.tasks.filter((task) => task.status !== "DONE");
  const known = new Set(data.people.map((p) => p.person.id));
  const groups: Group[] = data.people.map((person) => ({
    key: person.person.id,
    person,
    tasks: tasks.filter((task) => task.assigneeId === person.person.id),
  }));
  const rest = tasks.filter((task) => task.assigneeId === null || !known.has(task.assigneeId));
  if (person) return groups.filter((group) => group.key === person);
  if (rest.length > 0) groups.push({ key: "unassigned", person: null, tasks: rest });
  return groups;
}
