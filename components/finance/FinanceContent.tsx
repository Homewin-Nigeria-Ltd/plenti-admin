"use client";

import * as React from "react";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { getFinancePermissions } from "@/lib/modulePermissions";
import { useAccountStore } from "@/store/useAccountStore";
import { useFinanceStore } from "@/store/useFinanceStore";
import { Download, Plus } from "lucide-react";
import { currentMonthLabel } from "./financeView";
import RefundsTab from "./RefundsTab";
import VendorSettlementsTab from "./VendorSettlementsTab";
import PayLaterTab from "./PayLaterTab";
import { RequestRefundModal } from "./RequestRefundModal";
import { StartSettlementModal } from "./StartSettlementModal";

const TAB_TRIGGER =
  "h-auto flex-none rounded-none border-0 border-b-2 border-transparent bg-transparent px-3 py-2.5 text-[13px] font-medium text-[#667085] shadow-none data-[state=active]:border-primary data-[state=active]:bg-transparent data-[state=active]:text-[#101828] data-[state=active]:shadow-none";

export function FinanceContent() {
  const account = useAccountStore((state) => state.account);
  const { canViewFinanceModule, canManageFinanceRefunds } = React.useMemo(
    () => getFinancePermissions(account),
    [account],
  );
  const refundPagination = useFinanceStore((s) => s.refundPagination);
  const settlementPagination = useFinanceStore((s) => s.settlementPagination);
  const exportRefunds = useFinanceStore((s) => s.exportRefunds);
  const exportingRefunds = useFinanceStore((s) => s.exportingRefunds);
  const exportTransactions = useFinanceStore((s) => s.exportTransactions);
  const exportingTransactions = useFinanceStore((s) => s.exportingTransactions);

  const [tab, setTab] = React.useState("refunds");
  const [requestOpen, setRequestOpen] = React.useState(false);
  const [settlementOpen, setSettlementOpen] = React.useState(false);

  const refundCount = refundPagination?.totalCount ?? 0;

  const cta =
    tab === "refunds" ? (
      <div className="flex flex-wrap items-center gap-2">
        <Button
          type="button"
          variant="outline"
          className="h-10 rounded-lg"
          disabled={exportingRefunds}
          onClick={() => void exportRefunds()}
        >
          <Download className="size-4" />
          Export
        </Button>
        {canManageFinanceRefunds ? (
          <Button
            type="button"
            className="btn-primary h-10 rounded-lg"
            onClick={() => setRequestOpen(true)}
          >
            Request Refund
          </Button>
        ) : null}
      </div>
    ) : tab === "settlements" ? (
      <div className="flex flex-wrap items-center gap-2">
        <Button
          type="button"
          variant="outline"
          className="h-10 rounded-lg"
          disabled={exportingTransactions}
          onClick={() => void exportTransactions()}
        >
          Settlement report
        </Button>
        <Button
          type="button"
          className="btn-primary h-10 rounded-lg"
          onClick={() => setSettlementOpen(true)}
        >
          <Plus className="size-4" />
          Start a settlement
        </Button>
      </div>
    ) : (
      <Button
        type="button"
        variant="outline"
        className="h-10 rounded-lg"
        disabled={exportingTransactions}
        onClick={() => void exportTransactions()}
      >
        <Download className="size-4" />
        Export
      </Button>
    );

  if (!canViewFinanceModule) {
    return (
      <div className="rounded-xl border border-[#EAECF0] bg-white p-12 text-center">
        <p className="text-sm text-[#667085]">
          You do not have permission to view finance management.
        </p>
      </div>
    );
  }

  return (
    <div className="min-w-0 space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h1 className="text-[22px] font-semibold text-[#101828]">
            Finance Management
          </h1>
          <p className="mt-0.5 text-[13px] text-[#667085]">
            Money going back to customers, out to vendors and in from pay later ·{" "}
            {currentMonthLabel()} {new Date().getFullYear()}
          </p>
        </div>
        {cta}
      </div>

      <Tabs value={tab} onValueChange={setTab} className="w-full min-w-0 gap-5">
        <TabsList className="h-auto w-full justify-start gap-1 overflow-x-auto rounded-none border-b border-[#EAECF0] bg-transparent p-0">
          <TabsTrigger value="refunds" className={TAB_TRIGGER}>
            Refunds
            {refundCount ? (
              <span className="text-[13px] font-medium text-[#98A2B3]">{refundCount}</span>
            ) : null}
          </TabsTrigger>
          <TabsTrigger value="settlements" className={TAB_TRIGGER}>
            Vendor settlements
            {settlementPagination?.total ? (
              <span className="text-[13px] font-medium text-[#98A2B3]">
                {settlementPagination.total}
              </span>
            ) : null}
          </TabsTrigger>
          <TabsTrigger value="pay-later" className={TAB_TRIGGER}>
            Pay later settlement
          </TabsTrigger>
        </TabsList>

        <TabsContent value="refunds" className="mt-0">
          <RefundsTab />
        </TabsContent>
        <TabsContent value="settlements" className="mt-0">
          <VendorSettlementsTab />
        </TabsContent>
        <TabsContent value="pay-later" className="mt-0">
          <PayLaterTab />
        </TabsContent>
      </Tabs>

      <RequestRefundModal open={requestOpen} onClose={() => setRequestOpen(false)} />
      <StartSettlementModal
        open={settlementOpen}
        onClose={() => setSettlementOpen(false)}
      />
    </div>
  );
}

export default FinanceContent;
