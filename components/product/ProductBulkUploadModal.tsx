"use client";

import * as React from "react";
import { Upload } from "lucide-react";
import { toast } from "sonner";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { useProductStore } from "@/store/useProductStore";
import type { ProductBulkUploadResult } from "@/types/ProductTypes";

const MAX_FILE_BYTES = 2 * 1024 * 1024;

type ProductBulkUploadModalProps = {
  open: boolean;
  onClose: () => void;
};

function isAllowedFile(file: File) {
  const name = file.name.toLowerCase();
  return name.endsWith(".csv") || name.endsWith(".xlsx");
}

export function ProductBulkUploadModal({
  open,
  onClose,
}: ProductBulkUploadModalProps) {
  const {
    validateProductBulkUpload,
    bulkUploadProducts,
    downloadProductBulkTemplate,
    bulkUploading,
  } = useProductStore();
  const [file, setFile] = React.useState<File | null>(null);
  const [downloading, setDownloading] = React.useState(false);
  const [validating, setValidating] = React.useState(false);
  const [preview, setPreview] = React.useState<ProductBulkUploadResult | null>(
    null,
  );
  const validateRequestId = React.useRef(0);

  React.useEffect(() => {
    if (!open) {
      validateRequestId.current += 1;
      setFile(null);
      setPreview(null);
      setValidating(false);
    }
  }, [open]);

  const chooseFile = async (next: File | null) => {
    if (!next) {
      validateRequestId.current += 1;
      setFile(null);
      setPreview(null);
      setValidating(false);
      return;
    }
    if (!isAllowedFile(next)) {
      toast.error("Upload a CSV or Excel (.xlsx) file");
      return;
    }
    if (next.size > MAX_FILE_BYTES) {
      toast.error("File must be 2 MB or smaller");
      return;
    }

    const requestId = validateRequestId.current + 1;
    validateRequestId.current = requestId;
    setFile(next);
    setPreview(null);
    setValidating(true);

    const validation = await validateProductBulkUpload(next);
    if (validateRequestId.current !== requestId) return;

    setValidating(false);
    if (!validation) {
      toast.error("Could not validate products");
      return;
    }
    setPreview(validation);
    if (!validation.ok) {
      toast.error(
        validation.errors[0] ||
          validation.message ||
          "Could not validate products",
      );
      return;
    }
    if (validation.created === 0) {
      toast.error(
        validation.errors[0] ||
          (validation.failed === 1
            ? "1 row has errors"
            : `${validation.failed} rows have errors`),
      );
    }
  };

  const runUpload = async () => {
    if (!file || !preview || preview.created === 0) return;
    const result = await bulkUploadProducts(file);
    if (!result) {
      toast.error("Could not upload products");
      return;
    }
    setPreview(result);
    if (!result.ok || result.created === 0) {
      toast.error(
        result.errors[0] || result.message || "Could not upload products",
      );
      return;
    }
    toast.success(result.message || "Products uploaded");
    if (result.failed === 0) onClose();
  };

  return (
    <Dialog open={open} onOpenChange={(isOpen) => !isOpen && onClose()}>
      <DialogContent
        showCloseButton={false}
        className="max-w-[480px] gap-0 rounded-2xl p-0"
      >
        <div className="px-6 pt-5">
          <DialogTitle className="text-[18px] font-semibold text-[#101828]">
            Bulk upload products
          </DialogTitle>
          <DialogDescription className="text-[13px] text-[#667085]">
            Add many products at once from a CSV or Excel file.
          </DialogDescription>
        </div>
        <div className="space-y-3 px-6 py-4">
          <div className="flex items-center justify-between rounded-lg border border-[#E4E6EB] px-3 py-3">
            <div>
              <p className="text-[13px] font-medium text-[#101828]">
                CSV template
              </p>
              <p className="text-[12px] text-[#667085]">
                Fill it in, then upload it below. Sub Category and Image URLs
                are required.
              </p>
            </div>
            <Button
              variant="outline"
              className="h-9 rounded-lg border-[#E4E6EB] text-[13px]"
              disabled={downloading}
              onClick={async () => {
                setDownloading(true);
                const ok = await downloadProductBulkTemplate();
                setDownloading(false);
                if (!ok) toast.error("Could not download template");
              }}
            >
              {downloading ? "Downloading…" : "Download template"}
            </Button>
          </div>
          <label className="flex min-h-36 cursor-pointer flex-col items-center justify-center rounded-xl border border-dashed border-[#D0D5DD] bg-[#F9FAFB] text-center">
            <Upload className="mb-2 size-5 text-[#98A2B3]" />
            <p className="text-[13px] font-medium text-[#101828]">
              Drop a CSV or Excel file here or browse
            </p>
            <p className="text-[12px] text-[#667085]">
              Up to 500 rows and 2 MB per file
            </p>
            <input
              type="file"
              accept=".csv,.xlsx,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
              className="hidden"
              onChange={(event) => {
                void chooseFile(event.target.files?.[0] ?? null);
                event.target.value = "";
              }}
            />
          </label>
          <p className="text-[12px] text-[#667085]">
            {validating
              ? `Checking ${file?.name ?? "file"}…`
              : file?.name || "No file chosen"}
          </p>
          {preview ? (
            <div className="rounded-lg border border-[#E4E6EB] bg-[#F9FAFB] px-3 py-3 text-[12px] text-[#344054]">
              <p className="font-medium text-[#101828]">
                {preview.dryRun ? "Validation" : "Result"} · {preview.created}{" "}
                {preview.dryRun ? "ready" : "created"}, {preview.skipped}{" "}
                skipped, {preview.failed} failed
              </p>
              {preview.errors.length ? (
                <ul className="mt-2 list-disc space-y-1 pl-4 text-[#B42318]">
                  {preview.errors.slice(0, 8).map((error) => (
                    <li key={error}>{error}</li>
                  ))}
                </ul>
              ) : null}
            </div>
          ) : null}
        </div>
        <div className="flex justify-end gap-2 border-t border-[#E4E6EB] px-6 py-4">
          <Button
            variant="outline"
            className="h-10 rounded-lg text-[13px]"
            onClick={onClose}
          >
            Cancel
          </Button>
          <Button
            className="h-10 rounded-lg bg-primary text-[13px] text-white hover:bg-primary/90"
            disabled={
              !file ||
              validating ||
              bulkUploading ||
              !preview ||
              preview.created === 0
            }
            onClick={() => void runUpload()}
          >
            {validating ? "Checking…" : bulkUploading ? "Uploading…" : "Upload"}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
