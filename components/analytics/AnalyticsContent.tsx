"use client";

import * as React from "react";
import { useSearchParams, useRouter } from "next/navigation";
import { format, parseISO, isValid } from "date-fns";
import { CalendarDays, CalendarIcon, ChevronDown, Download } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Calendar } from "@/components/ui/calendar";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useAnalyticsStore } from "@/store/useAnalyticsStore";
import type {
  AnalyticsPeriod,
  AnalyticsTabId,
  AnalyticsWarehouseOption,
} from "@/types/AnalyticsTypes";
import { cn } from "@/lib/utils";
import { ANALYTICS_TABS, TAB_PERIOD_OPTIONS } from "./analyticsView";
import { AnalyticsTabNav } from "./AnalyticsTabNav";
import { SalesAnalyticsTab } from "./SalesAnalyticsTab";
import { ProductsAnalyticsTab } from "./ProductsAnalyticsTab";
import { CustomersAnalyticsTab } from "./CustomersAnalyticsTab";
import { DeliveryAnalyticsTab } from "./DeliveryAnalyticsTab";
import { VendorsAnalyticsTab } from "./VendorsAnalyticsTab";
import { PayLaterAnalyticsTab } from "./PayLaterAnalyticsTab";
import { ExportReportModal } from "./ExportReportModal";

function isTabId(value: string | null): value is AnalyticsTabId {
  return ANALYTICS_TABS.some((tab) => tab.id === value);
}

function parseYmd(value: string): Date | undefined {
  if (!value) return undefined;
  const date = parseISO(value);
  return isValid(date) ? date : undefined;
}

function toYmd(date: Date | undefined): string {
  return date && isValid(date) ? format(date, "yyyy-MM-dd") : "";
}

export default function AnalyticsContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const tabParam = searchParams.get("tab");
  const [activeTab, setActiveTab] = React.useState<AnalyticsTabId>(
    isTabId(tabParam) ? tabParam : "sales",
  );
  const [exportOpen, setExportOpen] = React.useState(false);
  const [startOpen, setStartOpen] = React.useState(false);
  const [endOpen, setEndOpen] = React.useState(false);

  const {
    period,
    startDate,
    endDate,
    warehouseId,
    setPeriod,
    setCustomRange,
    setWarehouseId,
    sales,
    products,
    customers,
    delivery,
    vendors,
    fetchSales,
    fetchProducts,
    fetchCustomers,
    fetchDelivery,
    fetchVendors,
    vendorId,
    categoryId,
  } = useAnalyticsStore();

  React.useEffect(() => {
    if (isTabId(tabParam) && tabParam !== activeTab) {
      setActiveTab(tabParam);
    }
  }, [tabParam, activeTab]);

  const selectTab = (id: AnalyticsTabId) => {
    setActiveTab(id);
    router.replace(`/analytics?tab=${id}`);
  };

  const customReady =
    period !== "custom" || (Boolean(startDate) && Boolean(endDate));

  // Sales also supplies filters.warehouses for the global warehouse dropdown.
  React.useEffect(() => {
    if (!customReady) return;
    void fetchSales();
  }, [period, startDate, endDate, warehouseId, customReady, fetchSales]);

  React.useEffect(() => {
    if (!customReady) return;
    if (activeTab === "products") void fetchProducts();
    if (activeTab === "customers") void fetchCustomers();
    if (activeTab === "delivery") void fetchDelivery();
    if (activeTab === "vendors") void fetchVendors();
  }, [
    activeTab,
    period,
    startDate,
    endDate,
    warehouseId,
    vendorId,
    categoryId,
    customReady,
    fetchProducts,
    fetchCustomers,
    fetchDelivery,
    fetchVendors,
  ]);

  const warehouses: AnalyticsWarehouseOption[] =
    sales?.filters.warehouses?.length
      ? sales.filters.warehouses
      : vendors?.filters.warehouses?.length
        ? vendors.filters.warehouses
        : products?.filters.warehouses?.length
          ? products.filters.warehouses
          : customers?.filters.warehouses?.length
            ? customers.filters.warehouses
            : delivery?.filters.warehouses?.length
              ? delivery.filters.warehouses
              : [];

  const headerSubtitle =
    activeTab === "pay_later"
      ? "Pay later portfolio · last 6 months"
      : activeTab === "sales"
        ? sales?.filters.header_subtitle
        : activeTab === "products"
          ? products?.filters.header_subtitle
          : activeTab === "customers"
            ? customers?.filters.header_subtitle
            : activeTab === "delivery"
              ? delivery?.filters.header_subtitle
              : vendors?.filters.header_subtitle;

  const handleExportReport = async () => {
    if (activeTab === "pay_later") {
      setExportOpen(true);
      return;
    }
    setExportOpen(true);
  };

  return (
    <div className="min-w-0 space-y-5">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
        <div>
          <h1 className="text-[24px] font-semibold leading-8 text-[#101828]">
            Analytics & Reporting
          </h1>
          <p className="mt-1 text-[14px] text-[#667085]">
            {headerSubtitle || "All warehouses"}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <CalendarDays className="pointer-events-none absolute left-3 top-1/2 size-3.5 -translate-y-1/2 text-[#667085]" />
            <select
              value={period}
              onChange={(event) =>
                setPeriod(event.target.value as AnalyticsPeriod)
              }
              aria-label="Period"
              className="h-10 appearance-none rounded-lg border border-[#E4E6EB] bg-white pl-9 pr-8 text-[13px] text-[#344054] outline-none"
            >
              {TAB_PERIOD_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
            <ChevronDown className="pointer-events-none absolute right-2.5 top-1/2 size-3.5 -translate-y-1/2 text-[#98A2B3]" />
          </div>

          <Select
            value={warehouseId != null ? String(warehouseId) : "all"}
            onValueChange={(value) =>
              setWarehouseId(value === "all" ? null : Number(value))
            }
          >
            <SelectTrigger className="h-10 w-[170px] rounded-lg border-[#E4E6EB] bg-white text-[13px]">
              <SelectValue placeholder="All warehouses" />
            </SelectTrigger>
            <SelectContent position="popper">
              <SelectItem value="all">All warehouses</SelectItem>
              {warehouses.map((wh) => (
                <SelectItem key={wh.id} value={String(wh.id)}>
                  {wh.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          <Button
            type="button"
            onClick={() => void handleExportReport()}
            className="h-10 rounded-lg bg-primary px-4 text-[13px] font-medium text-white hover:bg-primary/90"
          >
            <Download className="size-4" />
            Export report
          </Button>
        </div>
      </div>

      {period === "custom" ? (
        <div className="flex flex-wrap items-center gap-2">
          <Popover open={startOpen} onOpenChange={setStartOpen}>
            <PopoverTrigger asChild>
              <Button
                type="button"
                variant="outline"
                className={cn(
                  "h-10 min-w-[160px] justify-start rounded-lg border-[#E4E6EB] bg-white px-3 text-[13px] font-normal text-[#344054]",
                  !startDate && "text-[#98A2B3]",
                )}
              >
                <CalendarIcon className="size-4 text-[#98A2B3]" />
                {startDate
                  ? format(parseISO(startDate), "d MMM yyyy")
                  : "Start date"}
              </Button>
            </PopoverTrigger>
            <PopoverContent className="w-auto p-0" align="start">
              <Calendar
                mode="single"
                selected={parseYmd(startDate)}
                onSelect={(date) => {
                  setCustomRange(toYmd(date), endDate);
                  setStartOpen(false);
                }}
                disabled={(date) => {
                  const end = parseYmd(endDate);
                  return end ? date > end : false;
                }}
              />
            </PopoverContent>
          </Popover>
          <span className="text-[12px] text-[#667085]">to</span>
          <Popover open={endOpen} onOpenChange={setEndOpen}>
            <PopoverTrigger asChild>
              <Button
                type="button"
                variant="outline"
                className={cn(
                  "h-10 min-w-[160px] justify-start rounded-lg border-[#E4E6EB] bg-white px-3 text-[13px] font-normal text-[#344054]",
                  !endDate && "text-[#98A2B3]",
                )}
              >
                <CalendarIcon className="size-4 text-[#98A2B3]" />
                {endDate
                  ? format(parseISO(endDate), "d MMM yyyy")
                  : "End date"}
              </Button>
            </PopoverTrigger>
            <PopoverContent className="w-auto p-0" align="start">
              <Calendar
                mode="single"
                selected={parseYmd(endDate)}
                onSelect={(date) => {
                  setCustomRange(startDate, toYmd(date));
                  setEndOpen(false);
                }}
                disabled={(date) => {
                  const start = parseYmd(startDate);
                  return start ? date < start : false;
                }}
              />
            </PopoverContent>
          </Popover>
        </div>
      ) : null}

      <AnalyticsTabNav activeTab={activeTab} onSelect={selectTab} />

      {activeTab === "sales" ? <SalesAnalyticsTab /> : null}
      {activeTab === "products" ? <ProductsAnalyticsTab /> : null}
      {activeTab === "customers" ? <CustomersAnalyticsTab /> : null}
      {activeTab === "delivery" ? <DeliveryAnalyticsTab /> : null}
      {activeTab === "vendors" ? <VendorsAnalyticsTab /> : null}
      {activeTab === "pay_later" ? <PayLaterAnalyticsTab /> : null}

      <ExportReportModal
        open={exportOpen}
        onClose={() => setExportOpen(false)}
        warehouses={warehouses}
        defaultWarehouseId={warehouseId}
      />
    </div>
  );
}
