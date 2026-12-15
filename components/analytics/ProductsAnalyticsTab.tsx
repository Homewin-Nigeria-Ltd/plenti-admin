"use client";

import * as React from "react";
import { ImageIcon, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Skeleton } from "@/components/ui/skeleton";
import { useAnalyticsStore } from "@/store/useAnalyticsStore";
import api from "@/lib/api";
import { toastApiError } from "@/lib/apiError";
import { cn } from "@/lib/utils";
import { AnalyticsKpiCard } from "./AnalyticsKpiCard";
import { formatInt } from "./analyticsView";

export function ProductsAnalyticsTab() {
  const {
    products,
    loadingProducts,
    productsSortBy,
    setProductsSortBy,
    fetchProducts,
  } = useAnalyticsStore();
  const [promotingId, setPromotingId] = React.useState<number | null>(null);
  const [promotedIds, setPromotedIds] = React.useState<Record<number, boolean>>(
    {},
  );

  const handlePromote = async (productId: number, name: string) => {
    setPromotingId(productId);
    try {
      const { data } = await api.put<{ status?: string; message?: string }>(
        `/api/admin/products/${productId}/edit`,
        { is_priority: true },
      );
      if (data?.status && data.status !== "success") {
        toastApiError(data, "Could not promote product");
        return;
      }
      setPromotedIds((prev) => ({ ...prev, [productId]: true }));
      toast.success(`${name} marked as priority`);
    } catch (error) {
      toastApiError(error, "Could not promote product");
    } finally {
      setPromotingId(null);
    }
  };

  const loading = loadingProducts && !products;
  const kpis = products?.kpis;
  const bestSellers = products?.best_sellers ?? [];
  const slowMovers = products?.slow_movers;

  const onSort = (sort: "revenue" | "units") => {
    if (sort === productsSortBy) return;
    setProductsSortBy(sort);
    void fetchProducts();
  };

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <AnalyticsKpiCard
          label="Units sold"
          value={formatInt(kpis?.units_sold.count)}
          changeLabel={kpis?.units_sold.change_label}
          changePct={kpis?.units_sold.change_pct}
          loading={loading}
        />
        <AnalyticsKpiCard
          label="Products with a sale"
          value={kpis?.products_with_sale.label ?? formatInt(kpis?.products_with_sale.count)}
          sub={kpis?.products_with_sale.subtitle}
          loading={loading}
        />
        <AnalyticsKpiCard
          label="Out of stock days"
          value={formatInt(kpis?.out_of_stock_days.count)}
          changeLabel={kpis?.out_of_stock_days.change_label}
          changePct={kpis?.out_of_stock_days.change_pct}
          loading={loading}
        />
        <AnalyticsKpiCard
          label="Sell through"
          value={kpis?.sell_through.formatted ?? "-"}
          changeLabel={kpis?.sell_through.change_label}
          changePct={kpis?.sell_through.delta_pts}
          loading={loading}
        />
      </div>

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-[minmax(0,1.55fr)_minmax(300px,1fr)]">
        <section className="overflow-hidden rounded-2xl border border-[#E4E6EB] bg-white">
          <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-4">
            <h2 className="text-[15px] font-semibold text-[#101828]">
              Best sellers
            </h2>
            <div className="inline-flex rounded-lg bg-[#F2F4F7] p-0.5 text-[12px]">
              <button
                type="button"
                onClick={() => onSort("revenue")}
                className={cn(
                  "rounded-md px-2.5 py-1",
                  productsSortBy === "revenue"
                    ? "bg-white font-medium text-[#101828] shadow-xs"
                    : "text-[#667085]",
                )}
              >
                By revenue
              </button>
              <button
                type="button"
                onClick={() => onSort("units")}
                className={cn(
                  "rounded-md px-2.5 py-1",
                  productsSortBy === "units"
                    ? "bg-white font-medium text-[#101828] shadow-xs"
                    : "text-[#667085]",
                )}
              >
                By units
              </button>
            </div>
          </div>
          <div className="overflow-x-auto">
            <table className="min-w-full text-left">
              <thead>
                <tr className="border-y border-[#E4E6EB] text-[12px] font-medium text-[#667085]">
                  <th className="px-5 py-3 w-10">#</th>
                  <th className="px-5 py-3">Product</th>
                  <th className="px-5 py-3">Units</th>
                  <th className="px-5 py-3">Revenue</th>
                  <th className="px-5 py-3">Stock lasts</th>
                </tr>
              </thead>
              <tbody>
                {loading
                  ? Array.from({ length: 6 }).map((_, i) => (
                      <tr key={i} className="border-b border-[#F2F4F7]">
                        <td colSpan={5} className="px-5 py-3">
                          <Skeleton className="h-8 w-full" />
                        </td>
                      </tr>
                    ))
                  : bestSellers.map((row) => (
                      <tr
                        key={row.product_id}
                        className="border-b border-[#F2F4F7] text-[13px] last:border-0"
                      >
                        <td className="px-5 py-3 text-[#667085]">{row.rank}</td>
                        <td className="px-5 py-3">
                          <div className="flex min-w-0 items-center gap-3">
                            <Avatar className="size-9 rounded-lg">
                              {row.image_url ? (
                                <AvatarImage src={row.image_url} alt="" />
                              ) : null}
                              <AvatarFallback className="rounded-lg bg-[#F2F4F7] text-[11px] text-[#667085]">
                                {row.name.slice(0, 2).toUpperCase()}
                              </AvatarFallback>
                            </Avatar>
                            <div className="min-w-0">
                              <p className="truncate font-medium text-[#101828]">
                                {row.name}
                              </p>
                              <p className="truncate text-[12px] text-[#667085]">
                                {row.category_name || "-"}
                              </p>
                            </div>
                          </div>
                        </td>
                        <td className="px-5 py-3 text-[#475467]">
                          {formatInt(row.units_sold)}
                        </td>
                        <td className="px-5 py-3 font-medium text-[#101828]">
                          {row.revenue_formatted}
                        </td>
                        <td
                          className={cn(
                            "px-5 py-3",
                            row.stock_status === "out_of_stock" ||
                              row.stock_status === "out" ||
                              row.stock_lasts_label?.toLowerCase().includes("out")
                              ? "font-medium text-[#D92D20]"
                              : "text-[#475467]",
                          )}
                        >
                          {row.stock_lasts_label ||
                            (row.stock_lasts_days != null
                              ? `${row.stock_lasts_days} days`
                              : "-")}
                        </td>
                      </tr>
                    ))}
                {!loading && bestSellers.length === 0 ? (
                  <tr>
                    <td
                      colSpan={5}
                      className="px-5 py-8 text-center text-[13px] text-[#667085]"
                    >
                      No best sellers
                    </td>
                  </tr>
                ) : null}
              </tbody>
            </table>
          </div>
        </section>

        <section className="rounded-2xl border border-[#E4E6EB] bg-white p-5">
          <div className="flex items-start justify-between gap-3 border-b border-[#E4E6EB] pb-3">
            <h2 className="text-[15px] font-semibold text-[#101828]">
              Slow movers
            </h2>
            <p className="text-[12px] text-[#667085]">
              {slowMovers?.subtitle ??
                `No sale in ${slowMovers?.window_days ?? 30} days`}
            </p>
          </div>
          <ul className="mt-3 divide-y divide-[#F2F4F7]">
            {loading
              ? Array.from({ length: 5 }).map((_, i) => (
                  <li key={i} className="py-3">
                    <Skeleton className="h-12 w-full" />
                  </li>
                ))
              : (slowMovers?.items ?? []).map((item) => (
                  <li
                    key={item.product_id}
                    className="flex items-center justify-between gap-3 py-3"
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <Avatar className="size-10 shrink-0 rounded-lg">
                        {item.image_url ? (
                          <AvatarImage
                            src={item.image_url}
                            alt=""
                            className="object-cover"
                          />
                        ) : null}
                        <AvatarFallback className="rounded-lg bg-[#F2F4F7] text-[#98A2B3]">
                          <ImageIcon className="size-4" />
                        </AvatarFallback>
                      </Avatar>
                      <div className="min-w-0">
                        <p className="truncate text-[14px] font-medium text-[#101828]">
                          {item.name}
                        </p>
                        <p className="mt-0.5 truncate text-[12px] text-[#667085]">
                          {item.subtitle ||
                            (!item.is_published
                              ? `Unpublished · ${item.stock_on_hand ?? 0} in stock`
                              : `${item.stock_on_hand ?? 0} in stock`)}
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      disabled={
                        promotingId === item.product_id ||
                        Boolean(promotedIds[item.product_id])
                      }
                      onClick={() =>
                        void handlePromote(item.product_id, item.name)
                      }
                      className={cn(
                        "inline-flex shrink-0 items-center gap-1 text-[13px] font-medium",
                        promotedIds[item.product_id]
                          ? "cursor-default text-[#027A48]"
                          : "text-primary hover:underline disabled:opacity-60",
                      )}
                    >
                      {promotingId === item.product_id ? (
                        <>
                          <Loader2 className="size-3.5 animate-spin" />
                          Promoting…
                        </>
                      ) : promotedIds[item.product_id] ? (
                        "Promoted"
                      ) : (
                        "Promote"
                      )}
                    </button>
                  </li>
                ))}
            {!loading && (slowMovers?.items?.length ?? 0) === 0 ? (
              <li className="py-6 text-[13px] text-[#667085]">No slow movers</li>
            ) : null}
          </ul>
        </section>
      </div>
    </div>
  );
}
