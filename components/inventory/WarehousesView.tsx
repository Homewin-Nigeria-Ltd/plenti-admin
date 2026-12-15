"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  Building2,
  Eye,
  Loader2,
  MapPin,
  Package,
  Pencil,
  Plus,
  Search,
  Trash2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { AddWarehouseModal } from "./AddWarehouseModal";
import { useInventoryStore } from "@/store/useInventoryStore";
import { cn } from "@/lib/utils";
import type { WarehouseApi } from "@/types/InventoryTypes";
import { toast } from "sonner";

export default function WarehousesView() {
  const {
    warehouses,
    loadingWarehouses,
    fetchWarehouses,
    deleteWarehouse,
    deletingWarehouse,
    warehouseCreateOpen,
    setWarehouseCreateOpen,
  } = useInventoryStore();

  const [search, setSearch] = useState("");
  const [editTarget, setEditTarget] = useState<WarehouseApi | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<WarehouseApi | null>(null);

  useEffect(() => {
    void fetchWarehouses({ per_page: 100 });
  }, [fetchWarehouses]);

  const filtered = useMemo(() => {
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

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 rounded-[14px] border border-[#EAECF0] bg-white p-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative flex-1 sm:max-w-[360px]">
          <Search className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-[#98A2B3]" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search warehouses by name, address or manager..."
            className="h-10 rounded-[8px] border-[#D0D5DD] pl-9 text-sm"
          />
        </div>
        <Button
          type="button"
          onClick={() => setWarehouseCreateOpen(true)}
          className="h-10 rounded-[8px] bg-primary px-4 text-sm font-medium text-white hover:bg-primary/90"
        >
          <Plus className="mr-1.5 size-4" />
          Add Warehouse
        </Button>
      </div>

      {loadingWarehouses && warehouses.length === 0 ? (
        <div className="flex items-center justify-center rounded-[14px] border border-[#EAECF0] bg-white py-16">
          <Loader2 className="size-6 animate-spin text-primary" />
        </div>
      ) : filtered.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-[14px] border border-[#EAECF0] bg-white px-4 py-16 text-center">
          <Building2 className="mb-3 size-10 text-[#98A2B3]" />
          <p className="text-sm font-semibold text-[#101828]">
            {warehouses.length === 0
              ? "No warehouses yet"
              : "No matching warehouses"}
          </p>
          <p className="mt-1 text-xs text-[#667085]">
            {warehouses.length === 0
              ? "Create your first warehouse to organize inventory across locations."
              : "Try adjusting your search query."}
          </p>
          {warehouses.length === 0 ? (
            <Button
              type="button"
              onClick={() => setWarehouseCreateOpen(true)}
              className="mt-4 h-10 rounded-[8px] bg-primary px-4 text-sm text-white hover:bg-primary/90"
            >
              <Plus className="mr-1.5 size-4" />
              Add Warehouse
            </Button>
          ) : null}
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {filtered.map((wh) => {
            const isActive = wh.is_active !== false;
            const addressText = wh.address || wh.location || "";
            const managerName = wh.manager_user?.name || wh.manager || "";
            const totalUnits = Number(wh.total_units ?? 0);
            const totalProducts = Number(wh.total_products ?? 0);
            return (
              <div
                key={wh.id}
                className="flex flex-col justify-between rounded-[14px] border border-[#EAECF0] bg-white p-5 transition-colors hover:border-[#D0D5DD]"
              >
                <div>
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <Link
                        href={`/inventory/warehouse/${wh.id}`}
                        className="block truncate text-[15px] font-semibold text-[#101828] hover:text-primary hover:underline"
                      >
                        {wh.name}
                      </Link>
                      {wh.is_primary ? (
                        <span className="mt-1 inline-block rounded-full bg-[#EEF4FF] px-2 py-0.5 text-[11px] font-medium text-primary">
                          Primary
                        </span>
                      ) : null}
                    </div>
                    <span
                      className={cn(
                        "shrink-0 rounded-full px-2.5 py-0.5 text-[11px] font-medium",
                        isActive
                          ? "bg-[#ECFDF3] text-[#027A48]"
                          : "bg-[#F2F4F7] text-[#475467]",
                      )}
                    >
                      {isActive ? "Active" : "Inactive"}
                    </span>
                  </div>

                  <div className="mt-3 space-y-2 text-xs text-[#475467]">
                    {addressText ? (
                      <div className="flex items-start gap-2">
                        <MapPin className="mt-0.5 size-3.5 shrink-0 text-[#98A2B3]" />
                        <span className="line-clamp-2">{addressText}</span>
                      </div>
                    ) : null}
                    <div className="flex items-center gap-2">
                      <Package className="size-3.5 shrink-0 text-[#98A2B3]" />
                      <span>
                        {totalProducts.toLocaleString("en-US")} products ·{" "}
                        {totalUnits.toLocaleString("en-US")} units
                      </span>
                    </div>
                    {wh.description ? (
                      <p className="line-clamp-2 text-[#667085]">
                        {wh.description}
                      </p>
                    ) : null}
                  </div>
                </div>

                <div className="mt-4 flex items-center justify-between border-t border-[#F2F4F7] pt-3">
                  <span className="truncate text-xs text-[#667085]">
                    {managerName
                      ? `Manager: ${managerName}`
                      : "No manager assigned"}
                  </span>
                  <div className="flex shrink-0 items-center gap-1">
                    <Link
                      href={`/inventory/warehouse/${wh.id}`}
                      aria-label={`View ${wh.name}`}
                      className="rounded-md p-1.5 text-[#667085] hover:bg-[#F2F4F7] hover:text-[#101828]"
                    >
                      <Eye className="size-4" />
                    </Link>
                    <button
                      type="button"
                      onClick={() => setEditTarget(wh)}
                      aria-label={`Edit ${wh.name}`}
                      className="rounded-md p-1.5 text-[#667085] hover:bg-[#F2F4F7] hover:text-primary"
                    >
                      <Pencil className="size-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeleteTarget(wh)}
                      aria-label={`Delete ${wh.name}`}
                      className="rounded-md p-1.5 text-[#667085] hover:bg-[#FEF3F2] hover:text-[#D92D20]"
                    >
                      <Trash2 className="size-4" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <AddWarehouseModal
        isOpen={warehouseCreateOpen}
        onClose={() => setWarehouseCreateOpen(false)}
        onSuccess={() => void fetchWarehouses({ per_page: 100 })}
      />

      <AddWarehouseModal
        isOpen={editTarget != null}
        onClose={() => setEditTarget(null)}
        warehouse={editTarget}
        onSuccess={() => {
          setEditTarget(null);
          void fetchWarehouses({ per_page: 100 });
        }}
      />

      <AlertDialog
        open={deleteTarget != null}
        onOpenChange={(open) => {
          if (!open && !deletingWarehouse) setDeleteTarget(null);
        }}
      >
        <AlertDialogContent className="rounded-[12px] border-0 p-6 sm:max-w-md">
          <AlertDialogHeader>
            <AlertDialogTitle className="text-center text-[18px] text-primary">
              Delete this warehouse?
            </AlertDialogTitle>
            <AlertDialogDescription className="text-center text-sm text-[#667085]">
              {deleteTarget?.name
                ? `"${deleteTarget.name}" will be permanently removed.`
                : "This warehouse will be permanently removed."}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter className="flex flex-row gap-3 sm:justify-center">
            <AlertDialogCancel
              disabled={deletingWarehouse}
              className="h-11 rounded-[8px] border border-primary bg-transparent text-primary hover:bg-gray-50"
            >
              Cancel
            </AlertDialogCancel>
            <Button
              type="button"
              variant="destructive"
              disabled={deletingWarehouse}
              className="h-11 rounded-[8px]"
              onClick={handleConfirmDelete}
            >
              {deletingWarehouse ? (
                <span className="inline-flex items-center gap-2">
                  <Loader2 className="size-4 animate-spin" />
                  Deleting…
                </span>
              ) : (
                "Delete Warehouse"
              )}
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
