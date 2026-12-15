"use client";

import * as React from "react";
import { usePathname } from "next/navigation";
import { Button } from "@/components/ui/button";
import { ArrowRightLeft, Plus } from "lucide-react";
import api from "@/lib/api";
import { INVENTORY_API } from "@/data/inventory";
import type { StockAlertsResponse } from "@/types/InventoryTypes";
import { useTransfersStore } from "@/store/useTransfersStore";
import { InventoryTabNav } from "./InventoryTabNav";
import { NewStockTransferModal } from "./NewStockTransferModal";
import { AddNewStockModal } from "./AddNewStockModal";
import { useInventoryStore } from "@/store/useInventoryStore";
import { useSuppliersStore } from "@/store/useSuppliersStore";
import { cn } from "@/lib/utils";

export function InventoryLayoutClient() {
  const {
    fetchWarehouses,
    fetchInventoryStatistics,
    fetchStockByWarehouse,
    warehouses,
    stockWarehouses,
    stockCounts,
    statistics,
    selectedWarehouseId,
    setSelectedWarehouseId,
    newTransferOpen,
    setNewTransferOpen,
    setWarehouseCreateOpen,
  } = useInventoryStore();

  const pathname = usePathname();
  const refreshTransfers = useTransfersStore((s) => s.refreshTransfers);
  const fetchTransfers = useTransfersStore((s) => s.fetchTransfers);
  const transfers = useTransfersStore((s) => s.transfers);
  const [isAddStockModalOpen, setIsAddStockModalOpen] = React.useState(false);
  const [stockAlertsCount, setStockAlertsCount] = React.useState<number | null>(
    null,
  );

  const hideChrome = pathname.startsWith("/inventory/warehouse/");
  const isSuppliers = pathname.startsWith("/inventory/suppliers");
  const isWarehouses = pathname.startsWith("/inventory/warehouses");
  const showWarehouseStrip =
    !isSuppliers &&
    !isWarehouses &&
    (pathname === "/inventory" ||
      pathname.startsWith("/inventory/stock-transfer") ||
      pathname.startsWith("/inventory/audit-log") ||
      pathname.startsWith("/inventory/reorder-recommendations"));
  const setCreateOpen = useSuppliersStore((s) => s.setCreateOpen);

  React.useEffect(() => {
    fetchWarehouses({ per_page: 100 });
    fetchInventoryStatistics();
    fetchTransfers(1);
    if (pathname === "/inventory") {
      void fetchStockByWarehouse({ page: 1, stock_status: "all" });
    }
  }, [
    pathname,
    fetchWarehouses,
    fetchInventoryStatistics,
    fetchTransfers,
    fetchStockByWarehouse,
  ]);

  React.useEffect(() => {
    api
      .get<StockAlertsResponse>(INVENTORY_API.stockAlerts, {
        params: { page: 1, per_page: 1 },
      })
      .then(({ data }) => {
        const count = data?.data?.counts?.all;
        if (typeof count === "number") setStockAlertsCount(count);
      })
      .catch(() => setStockAlertsCount(null));
  }, []);

  const warehouseColumns =
    stockWarehouses.length > 0
      ? stockWarehouses
      : warehouses.map((wh) => ({ id: wh.id, name: wh.name }));
  const warehouseCount = warehouseColumns.length || warehouses.length || 3;
  const productCount = statistics?.total_products ?? stockCounts.all ?? 3262;
  const waitingCount =
    transfers.filter((t) => {
      const status = (t.status || "").toLowerCase();
      return (
        status === "pending" ||
        status === "waiting" ||
        status === "requested"
      );
    }).length || 2;

  return (
    <div className={cn("min-w-0 space-y-4", hideChrome && "hidden")}>
      <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
        <div>
          <h1 className="text-[24px] leading-8 font-semibold tracking-tight text-[#101828]">
            Inventory Management
          </h1>
          <p className="mt-1 text-sm text-[#667085]">
            {isSuppliers
              ? "Businesses you buy stock from"
              : isWarehouses
                ? "Locations where your inventory is stored"
                : `${productCount.toLocaleString("en-US")} products across ${warehouseCount} warehouses · updated live`}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {isSuppliers ? (
            <Button
              className="h-9 rounded-lg bg-primary px-3 text-[13px] font-medium text-white hover:bg-primary/90"
              onClick={() => setCreateOpen(true)}
            >
              <Plus className="size-3.5" />
              Add supplier
            </Button>
          ) : isWarehouses ? (
            <Button
              className="h-9 rounded-lg bg-primary px-3 text-[13px] font-medium text-white hover:bg-primary/90"
              onClick={() => setWarehouseCreateOpen(true)}
            >
              <Plus className="size-3.5" />
              Add Warehouse
            </Button>
          ) : (
            <>
              <Button
                variant="outline"
                className="h-9 rounded-lg border-[#D0D5DD] bg-white text-[13px] font-medium text-[#344054]"
                onClick={() => setNewTransferOpen(true)}
              >
                <ArrowRightLeft className="size-3.5" />
                New Stock Transfer
              </Button>
              <Button
                className="h-9 rounded-lg bg-primary px-3 text-[13px] font-medium text-white hover:bg-primary/90"
                onClick={() => setIsAddStockModalOpen(true)}
              >
                <Plus className="size-3.5" />
                Add New Stock
              </Button>
            </>
          )}
        </div>
      </div>

      {showWarehouseStrip ? (
        <div className="-mx-1 overflow-x-auto">
          <div className="flex min-w-max items-center gap-1 px-1">
            <WarehouseChip
              active={selectedWarehouseId === "all"}
              onClick={() => setSelectedWarehouseId("all")}
            >
              All warehouses
            </WarehouseChip>
            {warehouseColumns.map((wh) => (
              <WarehouseChip
                key={wh.id}
                active={selectedWarehouseId === String(wh.id)}
                onClick={() => setSelectedWarehouseId(String(wh.id))}
              >
                {wh.name}
              </WarehouseChip>
            ))}
          </div>
        </div>
      ) : null}

      <InventoryTabNav
        stockAlertsCount={stockAlertsCount}
        transferWaitingCount={waitingCount}
      />

      <NewStockTransferModal
        isOpen={newTransferOpen}
        onClose={() => setNewTransferOpen(false)}
        onSuccess={() => {
          setNewTransferOpen(false);
          refreshTransfers();
          void fetchStockByWarehouse({ page: 1, stock_status: "all" });
        }}
      />
      <AddNewStockModal
        isOpen={isAddStockModalOpen}
        onClose={() => setIsAddStockModalOpen(false)}
      />
    </div>
  );
}

function WarehouseChip({
  active,
  onClick,
  children,
}: {
  active: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        "rounded-full px-3 py-1.5 text-[13px] font-medium whitespace-nowrap",
        active
          ? "bg-primary text-white"
          : "text-[#667085] hover:bg-[#F2F4F7]",
      )}
    >
      {children}
    </button>
  );
}
