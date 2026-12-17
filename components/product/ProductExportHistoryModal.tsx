"use client";

import * as React from "react";
import { Download, Loader2, Trash2, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";
import { useProductStore } from "@/store/useProductStore";
import type { ProductExportJob } from "@/types/ProductTypes";

type ProductExportHistoryModalProps = {
  isOpen: boolean;
  onClose: () => void;
};

function isReady(status: string) {
  const key = status.toLowerCase();
  return (
    key === "completed" ||
    key === "complete" ||
    key === "ready" ||
    key === "success" ||
    key === "done"
  );
}

function statusLabel(status: string) {
  const key = status.toLowerCase();
  if (isReady(key)) return "Ready";
  if (key === "failed" || key === "error") return "Failed";
  if (key === "processing") return "Processing";
  if (key === "pending") return "Pending";
  return status || "Unknown";
}

function statusClass(status: string) {
  const key = status.toLowerCase();
  if (isReady(key)) return "bg-[#ECFDF3] text-[#027A48]";
  if (key === "failed" || key === "error") return "bg-[#FEE4E2] text-[#B42318]";
  if (key === "processing") return "bg-[#FEF0C7] text-[#B54708]";
  return "bg-[#F2F4F7] text-[#475467]";
}

function formatWhen(value: string | null | undefined) {
  if (!value) return "-";
  const date = new Date(value);
  if (!Number.isFinite(date.getTime())) return value;
  return date.toLocaleString();
}

export default function ProductExportHistoryModal({
  isOpen,
  onClose,
}: ProductExportHistoryModalProps) {
  const {
    exportJobs,
    exportJobsPage,
    exportJobsLastPage,
    exportJobsTotal,
    loadingExportJobs,
    exportJobsError,
    fetchProductExports,
    downloadProductExport,
    deleteProductExport,
  } = useProductStore();
  const [busyId, setBusyId] = React.useState<number | null>(null);

  React.useEffect(() => {
    if (!isOpen) return;
    void fetchProductExports(1);
  }, [isOpen, fetchProductExports]);

  const handleDownload = async (job: ProductExportJob) => {
    setBusyId(job.id);
    try {
      const ok = await downloadProductExport(job.id);
      if (ok) toast.success("Download started");
      else toast.error("Failed to download export");
    } finally {
      setBusyId(null);
    }
  };

  const handleDelete = async (job: ProductExportJob) => {
    setBusyId(job.id);
    try {
      const ok = await deleteProductExport(job.id);
      if (ok) toast.success("Export deleted");
      else toast.error("Failed to delete export");
    } finally {
      setBusyId(null);
    }
  };

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
      <DialogContent
        className="max-h-[90vh] flex flex-col p-0 w-[95vw] max-w-[560px]"
        showCloseButton={false}
      >
        <DialogHeader className="relative border-b border-neutral-100 px-4 pb-4 pt-4 sm:px-6 sm:pt-6">
          <DialogTitle className="text-xl font-semibold text-[#101928]">
            Product export history
          </DialogTitle>
          <DialogDescription className="text-sm text-[#667085]">
            Download completed exports or remove old jobs.
          </DialogDescription>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="absolute right-4 top-4 flex size-[30px] items-center justify-center rounded-full bg-[#E8EEFF] sm:right-6 sm:top-6"
          >
            <X className="size-4 text-[#0B1E66]" />
          </button>
        </DialogHeader>

        <div className="flex-1 overflow-y-auto px-4 py-4 sm:px-6">
          {loadingExportJobs && exportJobs.length === 0 ? (
            <div className="space-y-2">
              {Array.from({ length: 4 }).map((_, index) => (
                <Skeleton key={index} className="h-16 w-full rounded-xl" />
              ))}
            </div>
          ) : exportJobsError ? (
            <p className="py-8 text-center text-sm text-[#D92D20]">
              {exportJobsError}
            </p>
          ) : exportJobs.length === 0 ? (
            <p className="py-8 text-center text-sm text-[#667085]">
              No product exports yet
            </p>
          ) : (
            <ul className="space-y-2">
              {exportJobs.map((job) => {
                const busy = busyId === job.id;
                const ready = isReady(job.status);
                return (
                  <li
                    key={job.id}
                    className="flex items-center gap-3 rounded-xl border border-[#E4E6EB] px-3 py-3"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="truncate text-[13px] font-medium text-[#101828]">
                          {job.file_name || `Export #${job.id}`}
                        </p>
                        <span
                          className={cn(
                            "inline-flex rounded-md px-2 py-0.5 text-[11px] font-medium",
                            statusClass(job.status),
                          )}
                        >
                          {statusLabel(job.status)}
                        </span>
                      </div>
                      <p className="mt-1 text-[12px] text-[#667085]">
                        {job.format?.toUpperCase() || "CSV"}
                        {job.total_records != null
                          ? ` · ${job.processed_records ?? 0}/${job.total_records} records`
                          : ""}
                        {" · "}
                        {formatWhen(job.completed_at || job.created_at)}
                      </p>
                    </div>
                    <div className="flex shrink-0 items-center gap-1">
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        className="h-8 px-2"
                        disabled={!ready || busy}
                        onClick={() => void handleDownload(job)}
                      >
                        {busy ? (
                          <Loader2 className="size-3.5 animate-spin" />
                        ) : (
                          <Download className="size-3.5" />
                        )}
                      </Button>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        className="h-8 px-2 text-[#D92D20]"
                        disabled={busy}
                        onClick={() => void handleDelete(job)}
                      >
                        <Trash2 className="size-3.5" />
                      </Button>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        {exportJobsLastPage > 1 ? (
          <div className="flex items-center justify-between gap-3 border-t border-[#E4E6EB] px-4 py-3 text-[12px] text-[#667085] sm:px-6">
            <span>
              Page {exportJobsPage} of {exportJobsLastPage}
              {exportJobsTotal > 0
                ? ` · ${exportJobsTotal.toLocaleString()} total`
                : ""}
            </span>
            <div className="flex items-center gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={loadingExportJobs || exportJobsPage <= 1}
                onClick={() => void fetchProductExports(exportJobsPage - 1)}
              >
                Previous
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={
                  loadingExportJobs || exportJobsPage >= exportJobsLastPage
                }
                onClick={() => void fetchProductExports(exportJobsPage + 1)}
              >
                Next
              </Button>
            </div>
          </div>
        ) : null}
      </DialogContent>
    </Dialog>
  );
}
