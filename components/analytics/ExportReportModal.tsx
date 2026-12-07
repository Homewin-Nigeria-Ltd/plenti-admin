"use client";

import * as React from "react";
import { Download, Mail, X } from "lucide-react";
import { toast } from "sonner";
import { useDebouncedCallback } from "use-debounce";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Switch } from "@/components/ui/switch";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useAnalyticsStore } from "@/store/useAnalyticsStore";
import type {
  AnalyticsExportFormat,
  AnalyticsExportPeriod,
  AnalyticsReportKey,
  AnalyticsWarehouseOption,
} from "@/types/AnalyticsTypes";
import { cn } from "@/lib/utils";
import { EXPORT_PERIOD_OPTIONS, EXPORT_REPORT_OPTIONS } from "./analyticsView";

type ExportReportModalProps = {
  open: boolean;
  onClose: () => void;
  warehouses: AnalyticsWarehouseOption[];
  defaultWarehouseId: number | null;
};

export function ExportReportModal({
  open,
  onClose,
  warehouses,
  defaultWarehouseId,
}: ExportReportModalProps) {
  const {
    fetchExportEstimate,
    exportEstimate,
    loadingExportEstimate,
    createExport,
    creatingExport,
    fetchExportStatus,
    downloadExport,
  } = useAnalyticsStore();

  const [reports, setReports] = React.useState<AnalyticsReportKey[]>([
    "sales",
    "products",
    "delivery",
  ]);
  const [period, setPeriod] =
    React.useState<AnalyticsExportPeriod>("past_month");
  const [startDate, setStartDate] = React.useState("");
  const [endDate, setEndDate] = React.useState("");
  const [warehouseId, setWarehouseId] = React.useState<number | null>(
    defaultWarehouseId,
  );
  const [format, setFormat] = React.useState<AnalyticsExportFormat>("excel");
  const [scheduleWeekly, setScheduleWeekly] = React.useState(true);
  const [emails, setEmails] = React.useState("");
  const [busy, setBusy] = React.useState(false);

  React.useEffect(() => {
    if (!open) return;
    setWarehouseId(defaultWarehouseId);
  }, [open, defaultWarehouseId]);

  const refreshEstimate = useDebouncedCallback(() => {
    if (!open || reports.length === 0) return;
    void fetchExportEstimate({
      reports,
      period,
      start_date: startDate || undefined,
      end_date: endDate || undefined,
      warehouse_id: warehouseId,
    });
  }, 300);

  React.useEffect(() => {
    refreshEstimate();
  }, [open, reports, period, startDate, endDate, warehouseId, refreshEstimate]);

  const toggleReport = (id: AnalyticsReportKey, checked: boolean) => {
    setReports((prev) =>
      checked ? [...prev, id] : prev.filter((item) => item !== id),
    );
  };

  const handleExport = async () => {
    if (reports.length === 0) {
      toast.error("Pick at least one report");
      return;
    }
    const recipients = emails
      .split(/[,;\s]+/)
      .map((e) => e.trim())
      .filter(Boolean);
    if (scheduleWeekly && recipients.length === 0) {
      toast.error("Add at least one email for the weekly schedule");
      return;
    }

    setBusy(true);
    const job = await createExport({
      reports,
      period,
      ...(period === "custom"
        ? { start_date: startDate, end_date: endDate }
        : {}),
      warehouse_id: warehouseId && warehouseId > 0 ? warehouseId : 0,
      format,
      schedule_weekly: scheduleWeekly,
      ...(recipients.length > 0 ? { email_recipients: recipients } : {}),
    });

    if (!job) {
      setBusy(false);
      toast.error("Could not start export");
      return;
    }

    let current = job;
    let tries = 0;
    while (
      current.status !== "completed" &&
      current.status !== "failed" &&
      tries < 20
    ) {
      await new Promise((r) => setTimeout(r, 800));
      const next = await fetchExportStatus(current.export_id);
      if (!next) break;
      current = next;
      tries += 1;
    }

    if (current.status === "completed") {
      const ok = await downloadExport(
        current.export_id,
        current.file_name || undefined,
      );
      toast.success(ok ? "Export ready" : "Export built — download failed");
      if (ok) onClose();
    } else {
      toast.message(
        current.current_step_label ||
          "Export is still building. Check back shortly.",
      );
    }
    setBusy(false);
  };

  return (
    <Dialog open={open} onOpenChange={(isOpen) => !isOpen && onClose()}>
      <DialogContent
        showCloseButton={false}
        className="flex max-h-[min(92dvh,720px)] w-[calc(100%-1rem)] max-w-lg flex-col gap-0 overflow-hidden rounded-2xl border-[#E4E6EB] p-0 sm:w-full sm:max-w-lg"
      >
        <div className="flex shrink-0 items-start justify-between gap-3 px-4 pt-5 sm:px-6 sm:pt-6">
          <div className="min-w-0">
            <DialogTitle className="text-[18px] font-semibold text-[#101828]">
              Export report
            </DialogTitle>
            <DialogDescription className="mt-0.5 text-[13px] text-[#667085]">
              A spreadsheet of the numbers behind each report
            </DialogDescription>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="flex size-8 shrink-0 items-center justify-center rounded-lg text-[#667085] hover:bg-[#F2F4F7]"
          >
            <X className="size-4" />
          </button>
        </div>

        <div className="min-h-0 flex-1 space-y-5 overflow-y-auto overscroll-contain px-4 py-4 sm:px-6 sm:py-5">
          <div>
            <p className="mb-2 text-[13px] font-medium text-[#344054]">Reports</p>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {EXPORT_REPORT_OPTIONS.map((option) => {
                const checked = reports.includes(option.id);
                return (
                  <label
                    key={option.id}
                    className="flex cursor-pointer items-center gap-2 rounded-lg border border-[#E4E6EB] px-3 py-2.5 text-[13px] text-[#101828]"
                  >
                    <Checkbox
                      checked={checked}
                      onCheckedChange={(value) =>
                        toggleReport(option.id, value === true)
                      }
                    />
                    {option.label}
                  </label>
                );
              })}
            </div>
          </div>

          <div>
            <p className="mb-2 text-[13px] font-medium text-[#344054]">Period</p>
            <div className="flex flex-wrap gap-1.5">
              {EXPORT_PERIOD_OPTIONS.map((option) => (
                <button
                  key={option.value}
                  type="button"
                  onClick={() => setPeriod(option.value)}
                  className={cn(
                    "rounded-lg px-2.5 py-1.5 text-[12px] font-medium",
                    period === option.value
                      ? "bg-primary text-white"
                      : "bg-[#F2F4F7] text-[#475467]",
                  )}
                >
                  {option.label}
                </button>
              ))}
            </div>
            {period === "custom" ? (
              <div className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-2">
                <input
                  type="date"
                  value={startDate}
                  onChange={(e) => setStartDate(e.target.value)}
                  className="h-9 w-full rounded-lg border border-[#E4E6EB] px-2 text-[13px]"
                />
                <input
                  type="date"
                  value={endDate}
                  onChange={(e) => setEndDate(e.target.value)}
                  className="h-9 w-full rounded-lg border border-[#E4E6EB] px-2 text-[13px]"
                />
              </div>
            ) : (
              <p className="mt-2 text-[12px] text-[#667085]">
                {exportEstimate?.date_range_label || "Date range from filters"}
              </p>
            )}
          </div>

          <div>
            <p className="mb-2 text-[13px] font-medium text-[#344054]">
              Warehouses
            </p>
            <Select
              value={warehouseId != null ? String(warehouseId) : "all"}
              onValueChange={(value) =>
                setWarehouseId(value === "all" ? null : Number(value))
              }
            >
              <SelectTrigger className="h-10 w-full rounded-lg border-[#E4E6EB] bg-white text-[13px]">
                <SelectValue placeholder="All warehouses" />
              </SelectTrigger>
              <SelectContent position="popper" className="max-h-60">
                <SelectItem value="all">
                  All warehouses
                  {warehouses.length > 0 ? ` (${warehouses.length})` : ""}
                </SelectItem>
                {warehouses.map((wh) => (
                  <SelectItem key={wh.id} value={String(wh.id)}>
                    {wh.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div>
            <p className="mb-2 text-[13px] font-medium text-[#344054]">Format</p>
            <div className="inline-flex max-w-full flex-wrap rounded-lg bg-[#F2F4F7] p-0.5">
              {(
                [
                  { id: "csv", label: "CSV" },
                  { id: "excel", label: "Excel" },
                  { id: "pdf", label: "PDF" },
                ] as const
              ).map((option) => (
                <button
                  key={option.id}
                  type="button"
                  onClick={() => setFormat(option.id)}
                  className={cn(
                    "rounded-md px-3 py-1.5 text-[12px] font-medium",
                    format === option.id
                      ? "bg-white text-[#101828] shadow-sm"
                      : "text-[#667085]",
                  )}
                >
                  {option.label}
                </button>
              ))}
            </div>
          </div>

          <div className="rounded-xl border border-[#E4E6EB] p-3">
            <div className="flex items-start justify-between gap-3 sm:items-center">
              <div className="min-w-0">
                <p className="text-[13px] font-medium text-[#101828]">
                  Send this every Monday
                </p>
                <p className="text-[12px] text-[#667085]">
                  Past 7 days, emailed at 8:00 AM
                </p>
              </div>
              <Switch
                checked={scheduleWeekly}
                onCheckedChange={setScheduleWeekly}
                className="shrink-0"
              />
            </div>
            {scheduleWeekly ? (
              <div className="relative mt-3">
                <Mail className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-[#98A2B3]" />
                <input
                  value={emails}
                  onChange={(e) => setEmails(e.target.value)}
                  placeholder="adaeze@plenti.ng, finance@plenti.ng"
                  className="h-10 w-full rounded-lg border border-[#E4E6EB] bg-white pl-9 pr-3 text-[13px] outline-none placeholder:text-[#98A2B3]"
                />
              </div>
            ) : null}
          </div>
        </div>

        <div className="flex shrink-0 flex-col gap-3 border-t border-[#E4E6EB] px-4 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-6">
          <p className="text-[12px] text-[#667085]">
            {loadingExportEstimate
              ? "Estimating rows…"
              : exportEstimate?.estimated_rows_label ||
                (reports.length === 0 ? "Pick reports" : "—")}
          </p>
          <div className="flex items-center justify-end gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={onClose}
              className="h-10 flex-1 rounded-lg border-[#E4E6EB] px-4 text-[14px] font-medium text-[#344054] sm:flex-none"
            >
              Cancel
            </Button>
            <Button
              type="button"
              disabled={busy || creatingExport || reports.length === 0}
              onClick={() => void handleExport()}
              className="h-10 flex-1 rounded-lg bg-primary px-4 text-[14px] font-medium text-white hover:bg-primary/90 disabled:opacity-70 sm:flex-none"
            >
              <Download className="size-4" />
              {busy || creatingExport ? "Exporting…" : "Export"}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
