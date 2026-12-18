"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import InventoryTableWrapper from "./InventoryTableWrapper";
import { AddWarehouseModal } from "./AddWarehouseModal";
import { useInventoryStore } from "@/store/useInventoryStore";
import { Button } from "@/components/ui/button";
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { ArrowLeft, Loader2, Pencil, Trash2 } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";
import { toast } from "sonner";

type WarehouseDetailViewProps = {
  warehouseId: string;
};

export default function WarehouseDetailView({
  warehouseId,
}: WarehouseDetailViewProps) {
  const router = useRouter();
  const {
    fetchInventoryStatistics,
    warehouses,
    loadingWarehouses,
    fetchWarehouses,
    deleteWarehouse,
    deletingWarehouse,
  } = useInventoryStore();

  const [editOpen, setEditOpen] = React.useState(false);
  const [deleteOpen, setDeleteOpen] = React.useState(false);

  React.useEffect(() => {
    fetchInventoryStatistics();
    fetchWarehouses({ per_page: 100 });
  }, [fetchInventoryStatistics, fetchWarehouses]);

  const warehouse = React.useMemo(() => {
    return warehouses.find((w) => String(w.id) === warehouseId);
  }, [warehouses, warehouseId]);

  const handleConfirmDelete = async () => {
    if (!warehouse) return;
    const ok = await deleteWarehouse(warehouse.id);
    if (ok) {
      toast.success("Warehouse deleted");
      setDeleteOpen(false);
      router.push("/inventory/warehouses");
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start gap-4">
        <Button
          variant="ghost"
          size="icon"
          onClick={() => router.back()}
          className="shrink-0"
        >
          <ArrowLeft className="size-5" />
        </Button>
        <div className="min-w-0 flex-1">
          {loadingWarehouses && !warehouse ? (
            <div className="space-y-2">
              <Skeleton className="h-7 w-64" />
              <Skeleton className="h-4 w-48" />
            </div>
          ) : warehouse ? (
            <div>
              <h1 className="text-2xl font-semibold text-[#101928]">
                {warehouse.name}
              </h1>
              <p className="mt-1 text-sm text-neutral-500">
                {warehouse.address || warehouse.location}
                {warehouse.is_primary ? " · Primary" : ""} · Manager:{" "}
                {warehouse.manager_user?.name || warehouse.manager || "—"}
              </p>
              {warehouse.lat != null &&
                warehouse.lng != null &&
                Number.isFinite(Number(warehouse.lat)) &&
                Number.isFinite(Number(warehouse.lng)) && (
                  <p className="mt-1 font-mono text-xs text-neutral-500">
                    {Number(warehouse.lat)}, {Number(warehouse.lng)}
                  </p>
                )}
              {warehouse.description && (
                <p className="mt-2 text-sm text-neutral-600">
                  {warehouse.description}
                </p>
              )}
            </div>
          ) : (
            <div>
              <h1 className="text-2xl font-semibold text-[#101928]">
                Warehouse Not Found
              </h1>
            </div>
          )}
        </div>

        {warehouse ? (
          <div className="flex shrink-0 items-center gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setEditOpen(true)}
              className="h-9 rounded-lg border-[#D0D5DD] bg-white text-[13px] font-medium text-[#344054]"
            >
              <Pencil className="mr-1.5 size-3.5" />
              Edit Warehouse
            </Button>
            <Button
              type="button"
              variant="destructive"
              onClick={() => setDeleteOpen(true)}
              className="h-9 rounded-lg text-[13px] font-medium"
            >
              <Trash2 className="mr-1.5 size-3.5" />
              Delete
            </Button>
          </div>
        ) : null}
      </div>

      <div className="space-y-4">
        <InventoryTableWrapper
          onAddStockClick={() => {}}
          warehouseId={warehouseId}
        />
      </div>

      <AddWarehouseModal
        isOpen={editOpen}
        onClose={() => setEditOpen(false)}
        warehouse={warehouse ?? null}
        onSuccess={() => {
          setEditOpen(false);
          void fetchWarehouses({ per_page: 100 });
        }}
      />

      <AlertDialog
        open={deleteOpen}
        onOpenChange={(open) => {
          if (!open && !deletingWarehouse) setDeleteOpen(false);
        }}
      >
        <AlertDialogContent className="rounded-[12px] border-0 p-6 sm:max-w-md">
          <AlertDialogHeader>
            <AlertDialogTitle className="text-center text-[18px] text-primary">
              Delete this warehouse?
            </AlertDialogTitle>
            <AlertDialogDescription className="text-center text-sm text-[#667085]">
              {warehouse?.name
                ? `"${warehouse.name}" will be permanently removed.`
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
