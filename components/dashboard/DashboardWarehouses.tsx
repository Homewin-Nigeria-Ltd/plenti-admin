"use client";

import { formatCompactNaira, parseNumeric } from "@/lib/mappers/dashboard";
import type { WarehouseApi } from "@/types/InventoryTypes";
import { Warehouse } from "lucide-react";
import { useRouter } from "next/navigation";

type DashboardWarehousesProps = {
  warehouses: WarehouseApi[];
};

export default function DashboardWarehouses({
  warehouses,
}: DashboardWarehousesProps) {
  const router = useRouter();

  const cards = warehouses;

  return (
    <section>
      <div className="flex items-center justify-between gap-3 mb-3">
        <h2 className="text-sm font-semibold text-[#101828]">Warehouses</h2>
        <button
          type="button"
          className="text-[12px] font-medium text-[#2F5BDB]"
          onClick={() => router.push("/inventory")}
        >
          Search stock across warehouses
        </button>
      </div>
      {cards.length === 0 ? (
        <p className="rounded-2xl border border-[#E4E6EB] bg-white py-8 text-center text-[13px] text-[#667085]">
          No warehouses yet
        </p>
      ) : null}
      <div className="flex gap-4 overflow-x-auto pb-1 snap-x snap-mandatory">
          {cards.map((warehouse) => {
            const products = parseNumeric(warehouse.total_products);
            const value = parseNumeric(warehouse.total_worth);
            const low = parseNumeric(warehouse.low_stock_products);
            const out = parseNumeric(warehouse.out_of_stock_products);
            return (
              <article
                key={warehouse.id}
                className="min-w-[280px] w-[320px] shrink-0 snap-start rounded-2xl border border-[#E4E6EB] bg-white p-4 cursor-pointer hover:border-[#E4E6EB]"
                onClick={() => {
                  if (warehouse.id > 0) {
                    router.push(`/inventory/warehouse/${warehouse.id}`);
                  }
                }}
              >
                <div className="flex items-start gap-2.5">
                  <span className="size-9 rounded-xl bg-[#EEF2FF] text-[#2F5BDB] inline-flex items-center justify-center shrink-0">
                    <Warehouse className="size-4" />
                  </span>
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-[#101828] truncate">
                      {warehouse.name}
                    </p>
                    <p className="text-[12px] text-[#667085]">
                      {products.toLocaleString()} products
                    </p>
                  </div>
                </div>
                <div className="mt-4 flex items-end justify-between">
                  <p className="text-[12px] text-[#667085]">Stock value</p>
                  <p className="text-lg font-semibold text-[#101828]">
                    {formatCompactNaira(value)}
                  </p>
                </div>
                <div className="mt-3 flex items-center gap-3 text-[12px]">
                  <span className="inline-flex items-center gap-1.5 text-[#F79009]">
                    <span className="size-1.5 rounded-full bg-[#F79009]" />
                    {low} low
                  </span>
                  <span className="inline-flex items-center gap-1.5 text-[#F04438]">
                    <span className="size-1.5 rounded-full bg-[#F04438]" />
                    {out} out of stock
                  </span>
                </div>
              </article>
            );
          })}
        </div>
    </section>
  );
}
