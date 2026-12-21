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
import { downloadBlob } from "@/components/sales/salesView";

const PRODUCT_BULK_TEMPLATE_CSV = [
  "Name,SKU,Barcode,Category,Sub-category,Brand,Pack size,Description,Selling price,Compare-at price,Discount (%),Stock,Weight (kg),Status,Priority,Image URLs",
  "Infinix Hot 40i 128GB,INF-H40I-128,6941812758219,Phones,Android,Infinix,128GB,Unlocked smartphone,129000,139000,7,20,0.4,Active,No,https://example.com/cover.jpg",
].join("\n");

type ProductBulkUploadModalProps = {
  open: boolean;
  onClose: () => void;
};

export function ProductBulkUploadModal({
  open,
  onClose,
}: ProductBulkUploadModalProps) {
  const [file, setFile] = React.useState<File | null>(null);
  const [downloading, setDownloading] = React.useState(false);

  React.useEffect(() => {
    if (!open) {
      setFile(null);
    }
  }, [open]);

  const notifyUnavailable = () => {
    toast.info("Product bulk upload is not available yet");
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
            Add many products at once from a CSV file or JSON array.
          </DialogDescription>
        </div>
        <div className="space-y-3 px-6 py-4">
          <div className="flex items-center justify-between rounded-lg border border-[#E4E6EB] px-3 py-3">
            <div>
              <p className="text-[13px] font-medium text-[#101828]">
                CSV template
              </p>
              <p className="text-[12px] text-[#667085]">
                Fill it in, then upload it below. SKU and barcode are optional.
              </p>
            </div>
            <Button
              variant="outline"
              className="h-9 rounded-lg border-[#E4E6EB] text-[13px]"
              disabled={downloading}
              onClick={() => {
                setDownloading(true);
                downloadBlob(
                  PRODUCT_BULK_TEMPLATE_CSV,
                  "products-template.csv",
                  "text/csv",
                );
                setDownloading(false);
              }}
            >
              {downloading ? "Downloading…" : "Download template"}
            </Button>
          </div>
          <label className="flex min-h-36 cursor-pointer flex-col items-center justify-center rounded-xl border border-dashed border-[#D0D5DD] bg-[#F9FAFB] text-center">
            <Upload className="mb-2 size-5 text-[#98A2B3]" />
            <p className="text-[13px] font-medium text-[#101828]">
              Drop a CSV or JSON file here or browse
            </p>
            <p className="text-[12px] text-[#667085]">Up to 500 rows per file</p>
            <input
              type="file"
              accept=".csv,.json,text/csv,application/json"
              className="hidden"
              onChange={(event) => {
                setFile(event.target.files?.[0] ?? null);
              }}
            />
          </label>
          <p className="text-[12px] text-[#667085]">
            {file?.name || "No file chosen"}
          </p>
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
            variant="outline"
            className="h-10 rounded-lg border-[#E4E6EB] text-[13px] text-[#344054]"
            disabled={!file}
            onClick={notifyUnavailable}
          >
            Preview
          </Button>
          <Button
            className="h-10 rounded-lg bg-primary text-[13px] text-white hover:bg-primary/90"
            disabled={!file}
            onClick={notifyUnavailable}
          >
            Upload
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
