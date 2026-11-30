"use client";

import { useState } from "react";
import { X } from "lucide-react";
import { toast } from "sonner";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useSalesStore } from "@/store/sales/useSalesStore";
import { useSalesTeamsStore } from "@/store/sales/useSalesTeamsStore";
import { currentMonthLabel, monthRange } from "./salesView";
import { Segmented } from "./SalesPrimitives";

const INCLUDES = [
  { id: "sales", label: "Sales by rep", hint: "orders, value, customers" },
  { id: "commission", label: "Commission", hint: "earned, pending, paid" },
  { id: "withdrawals", label: "Withdrawals", hint: "amounts and payouts" },
  { id: "targets", label: "Targets", hint: "set and achieved" },
] as const;

export function ExportDataModal({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  const { exportSales } = useSalesStore();
  const { teams } = useSalesTeamsStore();
  const [selected, setSelected] = useState<string[]>(["sales", "commission"]);
  const [teamId, setTeamId] = useState("all");
  const [format, setFormat] = useState<"csv" | "excel" | "pdf">("csv");
  const [busy, setBusy] = useState(false);
  const range = monthRange();

  const toggle = (id: string, checked: boolean) => {
    setSelected((prev) =>
      checked ? [...prev, id] : prev.filter((item) => item !== id),
    );
  };

  const handleExport = async () => {
    setBusy(true);
    const ok = await exportSales({
      format,
      period: range.start.slice(0, 7),
      include: selected.join(","),
      ...(teamId !== "all" ? { team_id: teamId } : {}),
    });
    setBusy(false);
    if (ok) {
      toast.success("Export started");
      onClose();
    } else {
      toast.error("Could not export sales data");
    }
  };

  return (
    <Dialog open={open} onOpenChange={(isOpen) => !isOpen && onClose()}>
      <DialogContent
        showCloseButton={false}
        className="w-full max-w-[480px] gap-0 rounded-2xl p-0"
      >
        <div className="flex items-start justify-between px-6 pt-5">
          <div>
            <DialogTitle className="text-[18px] font-semibold text-[#101828]">
              Export Data
            </DialogTitle>
            <p className="text-[13px] text-[#667085]">
              Download sales team data as a spreadsheet
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="inline-flex size-8 items-center justify-center rounded-lg text-[#667085] hover:bg-[#F9FAFB]"
            aria-label="Close"
          >
            <X className="size-4" />
          </button>
        </div>

        <div className="space-y-4 px-6 py-4">
          <div>
            <p className="mb-2 text-[13px] font-medium text-[#344054]">What to include</p>
            <div className="space-y-2">
              {INCLUDES.map((item) => (
                <label
                  key={item.id}
                  className="flex items-center justify-between rounded-lg border border-[#E4E6EB] px-3 py-2.5"
                >
                  <span className="flex items-center gap-2 text-[13px] text-[#101828]">
                    <Checkbox
                      checked={selected.includes(item.id)}
                      onCheckedChange={(checked) => toggle(item.id, Boolean(checked))}
                    />
                    {item.label}
                  </span>
                  <span className="text-[12px] text-[#667085]">{item.hint}</span>
                </label>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <p className="mb-1.5 text-[13px] font-medium text-[#344054]">Period</p>
              <div className="flex h-10 items-center rounded-lg border border-[#E4E6EB] px-3 text-[13px] text-[#101828]">
                {currentMonthLabel()}
              </div>
            </div>
            <div>
              <p className="mb-1.5 text-[13px] font-medium text-[#344054]">Team</p>
              <Select value={teamId} onValueChange={setTeamId}>
                <SelectTrigger className="h-10 w-full rounded-lg border-[#E4E6EB] text-[13px] shadow-none">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All teams</SelectItem>
                  {teams.map((team) => (
                    <SelectItem key={team.id} value={String(team.id)}>
                      {team.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          <div>
            <p className="mb-1.5 text-[13px] font-medium text-[#344054]">Format</p>
            <Segmented
              value={format}
              onChange={setFormat}
              options={[
                { id: "csv", label: "CSV" },
                { id: "excel", label: "Excel" },
                { id: "pdf", label: "PDF" },
              ]}
            />
          </div>
          <p className="text-[12px] text-[#667085]">24 reps · 1,058 orders</p>
        </div>

        <div className="flex justify-end gap-2 border-t border-[#E4E6EB] px-6 py-4">
          <Button
            type="button"
            variant="outline"
            className="h-10 rounded-lg border-[#E4E6EB] text-[13px] text-[#344054]"
            onClick={onClose}
          >
            Cancel
          </Button>
          <Button
            type="button"
            disabled={busy || selected.length === 0}
            className="h-10 rounded-lg bg-primary text-[13px] text-white hover:bg-primary/90"
            onClick={handleExport}
          >
            {busy ? "Exporting..." : "Export"}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
