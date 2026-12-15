"use client";

import * as React from "react";
import { Download, Loader2, Trash2, X } from "lucide-react";
import { toast } from "sonner";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useProductStore } from "@/store/useProductStore";
import type {
  CreateProductExportBody,
  ProductExportFormat,
  ProductExportJob,
} from "@/types/ProductTypes";
import { cn } from "@/lib/utils";

type ProductExportModalProps = {
  open: boolean;
  onClose: () => void;
  filters: Omit<CreateProductExportBody, "format">;
  totalItems?: number;
};

function statusTone(status: string) {
  const value = status.toLowerCase();
  if (value === "completed" || value === "ready") {
    return "bg-[#ECFDF3] text-[#027A48]";
  }
  if (value === "failed" || value === "error") {
    return "bg-[#FEF3F2] text-[#B42318]";
  }
  return "bg-[#F2F4F7] text-[#344054]";
}

function formatCreatedAt(value?: string | null) {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleString("en-NG", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function isReady(job: ProductExportJob) {
  const status = job.status.toLowerCase();
  return status === "completed" || status === "ready" || status === "done";
}

function isFailed(job: ProductExportJob) {
  const status = job.status.toLowerCase();
  return status === "failed" || status === "error";
}

async function waitForExport(
  exportId: number,
  fetchExportStatus: (id: number) => Promise<ProductExportJob | null>,
) {
  let current = await fetchExportStatus(exportId);
  let tries = 0;
  while (current && !isReady(current) && !isFailed(current) && tries < 30) {
    await new Promise((resolve) => setTimeout(resolve, 900));
    current = await fetchExportStatus(exportId);
    tries += 1;
  }
  return current;
}

export function ProductExportModal({
  open,
  onClose,
  filters,
  totalItems,
}: ProductExportModalProps) {
  const {
    exportHistory,
    loadingExportHistory,
    creatingProductExport,
    fetchExportHistory,
    createProductExport,
    fetchExportStatus,
    downloadExport,
    deleteExport,
  } = useProductStore();

  const [format, setFormat] = React.useState<ProductExportFormat>("csv");
  const [busyId, setBusyId] = React.useState<number | null>(null);
  const [exporting, setExporting] = React.useState(false);

  React.useEffect(() => {
    if (!open) return;
    void fetchExportHistory();
  }, [open, fetchExportHistory]);

  const handleExport = async () => {
    setExporting(true);
    const job = await createProductExport({
      format,
      ...filters,
    });
    if (!job) {
      setExporting(false);
      toast.error("Could not start product export");
      return;
    }

    toast.message("Export started", {
      description: "Preparing your file…",
    });

    const finished = isReady(job)
      ? job
      : await waitForExport(job.id, fetchExportStatus);
    if (!finished || isFailed(finished)) {
      setExporting(false);
      toast.error(finished?.error || "Export failed");
      void fetchExportHistory();
      return;
    }

    if (isReady(finished)) {
      const ok = await downloadExport(
        finished.id,
        finished.file_name || undefined,
      );
      if (ok) toast.success("Export downloaded");
      else toast.error("Export ready, but download failed");
    }

    setExporting(false);
    void fetchExportHistory();
  };

  const handleDownload = async (job: ProductExportJob) => {
    setBusyId(job.id);
    let current = job;
    if (!isReady(current)) {
      const finished = await waitForExport(job.id, fetchExportStatus);
      if (!finished || isFailed(finished)) {
        setBusyId(null);
        toast.error(finished?.error || "Export is not ready");
        return;
      }
      current = finished;
    }
    const ok = await downloadExport(
      current.id,
      current.file_name || undefined,
    );
    setBusyId(null);
    if (ok) toast.success("Download started");
    else toast.error("Download failed");
  };

  const handleDelete = async (job: ProductExportJob) => {
    setBusyId(job.id);
    const ok = await deleteExport(job.id);
    setBusyId(null);
    if (ok) toast.success("Export deleted");
    else toast.error("Could not delete export");
  };

  const busy = exporting || creatingProductExport;

  return (
    <Dialog open={open} onOpenChange={(next) => !next && onClose()}>
      <DialogContent
        className="max-h-[90vh] w-[95vw] max-w-[560px] flex flex-col gap-0 p-0 sm:max-w-[560px]"
        showCloseButton={false}
      >
        <DialogHeader className="relative border-b border-[#EAECF0] px-5 pb-4 pt-5 sm:px-6">
          <DialogTitle className="text-xl font-semibold text-[#101828]">
            Export products
          </DialogTitle>
          <DialogDescription className="text-sm text-[#667085]">
            Download the current product list as CSV or Excel. Current filters
            are applied.
          </DialogDescription>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="absolute right-4 top-4 flex size-[30px] items-center justify-center rounded-full bg-[#E8EEFF] sm:right-5 sm:top-5"
          >
            <X className="size-4 text-[#0B1E66]" />
          </button>
        </DialogHeader>

        <div className="flex-1 space-y-5 overflow-y-auto px-5 py-4 sm:px-6">
          <div className="space-y-2">
            <Label className="text-sm font-medium text-[#344054]">
              Export format
            </Label>
            <Select
              value={format}
              onValueChange={(value) =>
                setFormat(value as ProductExportFormat)
              }
            >
              <SelectTrigger className="h-10 w-full rounded-lg border-[#E4E6EB]">
                <SelectValue placeholder="Select format" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="csv">CSV</SelectItem>
                <SelectItem value="excel">Excel</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div className="rounded-lg border border-[#EAECF0] bg-[#F9FAFB] px-4 py-3 text-sm text-[#667085]">
            <p>
              <span className="font-medium text-[#344054]">Records:</span>{" "}
              {typeof totalItems === "number"
                ? totalItems.toLocaleString("en-US")
                : "Current filtered list"}
            </p>
            <p className="mt-1">
              Category, search, and listing filters from the catalog are
              included.
            </p>
          </div>

          <div className="space-y-3">
            <div className="flex items-center justify-between gap-3">
              <p className="text-sm font-semibold text-[#101828]">
                Recent exports
              </p>
              <Button
                type="button"
                variant="ghost"
                className="h-8 px-2 text-[12px] text-[#344054]"
                disabled={loadingExportHistory}
                onClick={() => void fetchExportHistory()}
              >
                Refresh
              </Button>
            </div>

            {loadingExportHistory && exportHistory.length === 0 ? (
              <div className="flex items-center gap-2 text-sm text-[#667085]">
                <Loader2 className="size-4 animate-spin" />
                Loading history…
              </div>
            ) : exportHistory.length === 0 ? (
              <p className="text-sm text-[#667085]">No exports yet.</p>
            ) : (
              <ul className="divide-y divide-[#EAECF0] rounded-lg border border-[#EAECF0]">
                {exportHistory.slice(0, 8).map((job) => {
                  const rowBusy = busyId === job.id;
                  return (
                    <li
                      key={job.id}
                      className="flex items-start justify-between gap-3 px-3 py-3"
                    >
                      <div className="min-w-0 space-y-1">
                        <p className="truncate text-sm font-medium text-[#101828]">
                          {job.file_name || `Export #${job.id}`}
                        </p>
                        <div className="flex flex-wrap items-center gap-2 text-[12px] text-[#667085]">
                          <span
                            className={cn(
                              "inline-flex rounded-full px-2 py-0.5 font-medium capitalize",
                              statusTone(job.status),
                            )}
                          >
                            {job.status}
                          </span>
                          {job.format ? (
                            <span className="uppercase">{job.format}</span>
                          ) : null}
                          <span>{formatCreatedAt(job.created_at)}</span>
                        </div>
                      </div>
                      <div className="flex shrink-0 items-center gap-1">
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          className="size-8"
                          disabled={rowBusy || busy}
                          onClick={() => void handleDownload(job)}
                          aria-label="Download export"
                        >
                          {rowBusy ? (
                            <Loader2 className="size-4 animate-spin" />
                          ) : (
                            <Download className="size-4" />
                          )}
                        </Button>
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          className="size-8 text-[#B42318] hover:text-[#B42318]"
                          disabled={rowBusy || busy}
                          onClick={() => void handleDelete(job)}
                          aria-label="Delete export"
                        >
                          <Trash2 className="size-4" />
                        </Button>
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        </div>

        <div className="flex items-center justify-end gap-3 border-t border-[#EAECF0] px-5 py-4 sm:px-6">
          <Button type="button" variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button
            type="button"
            className="bg-primary text-white hover:bg-primary/90"
            disabled={busy}
            onClick={() => void handleExport()}
          >
            {busy ? (
              <>
                <Loader2 className="size-4 animate-spin" />
                Exporting…
              </>
            ) : (
              <>
                <Download className="size-4" />
                Export {format === "excel" ? "Excel" : "CSV"}
              </>
            )}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
