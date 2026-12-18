"use client";

import * as React from "react";
import { Pencil, Search, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { AddWarehouseModal } from "./AddWarehouseModal";
import { useInventoryStore } from "@/store/useInventoryStore";
import type { WarehouseApi } from "@/types/InventoryTypes";

export default function WarehousesView() {
  const {
    warehouses,
    loadingWarehouses,
    fetchWarehouses,
    deleteWarehouse,
    deletingWarehouse,
    warehouseCreateOpen,
    setWarehouseCreateOpen,
    setNewTransferOpen,
  } = useInventoryStore();

  const [search, setSearch] = React.useState("");
  const [editTarget, setEditTarget] = React.useState<WarehouseApi | null>(null);
  const [deleteTarget, setDeleteTarget] = React.useState<WarehouseApi | null>(
    null,
  );

  React.useEffect(() => {
    void fetchWarehouses({ per_page: 100 });
  }, [fetchWarehouses]);

  React.useEffect(() => {
    if (warehouseCreateOpen) setEditTarget(null);
  }, [warehouseCreateOpen]);

  React.useEffect(() => {
    return () => setWarehouseCreateOpen(false);
  }, [setWarehouseCreateOpen]);

  const filtered = React.useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return warehouses;
    return warehouses.filter((w) =>
      [
        w.name,
        w.address,
        w.location,
        w.description,
        w.manager,
        w.manager_user?.name,
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase()
        .includes(q),
    );
  }, [warehouses, search]);

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    const ok = await deleteWarehouse(deleteTarget.id);
    if (ok) {
      toast.success("Warehouse deleted");
      setDeleteTarget(null);
    }
  };

  const deleteProductsCount = Number(deleteTarget?.total_products ?? 0);
  const deleteUnitsCount = Number(deleteTarget?.total_units ?? 0);
  const deleteHasStock = deleteProductsCount > 0 || deleteUnitsCount > 0;

  return (
    <div className="space-y-4">
      <section className="overflow-hidden rounded-xl border border-[#E4E6EB] bg-white">
        <div className="flex flex-col gap-3 px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="relative max-w-md flex-1">
            <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-[#98A2B3]" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search warehouses"
              className="h-10 rounded-lg border-[#E4E6EB] bg-white pl-9 text-[13px] shadow-none"
            />
          </div>
          <p className="text-[13px] text-[#667085]">
            {filtered.length} warehouse{filtered.length === 1 ? "" : "s"}
          </p>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[640px] text-left">
            <thead>
              <tr className="border-y border-[#E4E6EB] text-[12px] font-medium text-[#667085]">
                <th className="px-4 py-3">Warehouse</th>
                <th className="px-4 py-3">Manager</th>
                <th className="px-4 py-3">Address</th>
                <th className="px-4 py-3" />
              </tr>
            </thead>
            <tbody>
              {loadingWarehouses && warehouses.length === 0 ? (
                <tr>
                  <td colSpan={4} className="px-4 py-6">
                    <div className="space-y-2">
                      <Skeleton className="h-10 w-full" />
                      <Skeleton className="h-10 w-full" />
                      <Skeleton className="h-10 w-full" />
                    </div>
                  </td>
                </tr>
              ) : filtered.length === 0 ? (
                <tr>
                  <td
                    colSpan={4}
                    className="px-4 py-10 text-center text-sm text-[#667085]"
                  >
                    {warehouses.length === 0
                      ? "No warehouses yet"
                      : "No matching warehouses"}
                  </td>
                </tr>
              ) : (
                filtered.map((wh) => {
                  const managerName =
                    wh.manager_user?.name || wh.manager || "-";
                  const addressText = wh.address || wh.location || "-";
                  return (
                    <tr
                      key={wh.id}
                      className="border-b border-[#F2F4F7] last:border-0"
                    >
                      <td className="px-4 py-3.5 text-[13px] font-medium text-[#101828]">
                        {wh.name}
                      </td>
                      <td className="px-4 py-3.5 text-[13px] text-[#344054]">
                        {managerName}
                      </td>
                      <td className="px-4 py-3.5 text-[13px] text-[#344054]">
                        {addressText}
                      </td>
                      <td className="px-4 py-3.5">
                        <div className="flex justify-end gap-1">
                          <button
                            type="button"
                            className="rounded-lg p-2 text-[#98A2B3] hover:bg-[#F9FAFB] hover:text-[#344054]"
                            aria-label={`Edit ${wh.name}`}
                            onClick={() => setEditTarget(wh)}
                          >
                            <Pencil className="size-4" />
                          </button>
                          <button
                            type="button"
                            className="rounded-lg p-2 text-[#98A2B3] hover:bg-[#FEF3F2] hover:text-[#D92D20]"
                            aria-label={`Delete ${wh.name}`}
                            onClick={() => setDeleteTarget(wh)}
                          >
                            <Trash2 className="size-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </section>

      <AddWarehouseModal
        isOpen={warehouseCreateOpen || Boolean(editTarget)}
        warehouse={warehouseCreateOpen ? null : editTarget}
        onClose={() => {
          setWarehouseCreateOpen(false);
          setEditTarget(null);
        }}
        onSuccess={() => void fetchWarehouses({ per_page: 100 })}
      />

      <Dialog
        open={deleteTarget != null}
        onOpenChange={(next) => {
          if (!next && !deletingWarehouse) setDeleteTarget(null);
        }}
      >
        <DialogContent
          showCloseButton={false}
          className="flex w-[calc(100%-1.5rem)] max-w-[440px] flex-col gap-0 overflow-hidden rounded-2xl border border-[#E4E6EB] p-0 shadow-lg sm:w-full"
        >
          <div className="p-5 sm:p-6">
            <div className="mb-4 flex size-11 items-center justify-center rounded-full bg-[#FEF3F2]">
              <Trash2 className="size-5 text-[#D92D20]" />
            </div>
            <DialogTitle className="text-[16px] font-semibold text-[#101828]">
              Delete {deleteTarget?.name}?
            </DialogTitle>
            <DialogDescription className="mt-1.5 text-[13px] leading-relaxed text-[#667085]">
              {deleteHasStock
                ? `${deleteTarget?.name} still holds ${
                    deleteProductsCount > 0
                      ? `${deleteProductsCount.toLocaleString("en-US")} ${deleteProductsCount === 1 ? "product" : "products"}`
                      : `${deleteUnitsCount.toLocaleString("en-US")} ${deleteUnitsCount === 1 ? "unit" : "units"}`
                  }. Transfer them to another warehouse first, then delete it.`
                : "It holds no stock, so nothing needs to move. Past stock history stays in the audit log."}
            </DialogDescription>
          </div>
          <div className="flex flex-col-reverse gap-2 border-t border-[#F2F4F7] px-5 py-4 sm:flex-row sm:justify-end sm:px-6">
            <Button
              type="button"
              variant="outline"
              disabled={deletingWarehouse}
              className="h-9 w-full rounded-lg border-[#D0D5DD] bg-white px-4 text-[13px] font-medium text-[#344054] sm:w-auto"
              onClick={() => setDeleteTarget(null)}
            >
              Cancel
            </Button>
            {deleteHasStock ? (
              <Button
                type="button"
                className="h-9 w-full rounded-lg bg-primary px-4 text-[13px] font-medium text-white hover:bg-primary/90 sm:w-auto"
                onClick={() => {
                  setDeleteTarget(null);
                  setNewTransferOpen(true);
                }}
              >
                Transfer stock
              </Button>
            ) : (
              <Button
                type="button"
                disabled={deletingWarehouse}
                className="h-9 w-full rounded-lg bg-[#D92D20] px-4 text-[13px] font-medium text-white hover:bg-[#B42318] sm:w-auto"
                onClick={() => void handleConfirmDelete()}
              >
                {deletingWarehouse ? "Deleting…" : "Delete warehouse"}
              </Button>
            )}
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
