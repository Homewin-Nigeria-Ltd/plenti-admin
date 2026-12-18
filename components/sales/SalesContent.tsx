"use client";

import { useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { Download, Plus, Upload } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useSalesStore } from "@/store/sales/useSalesStore";
import { useTeamMembersStore } from "@/store/sales/useTeamMembersStore";
import { useSalesTeamsStore } from "@/store/sales/useSalesTeamsStore";
import { useWithdrawalsStore } from "@/store/sales/useWithdrawalsStore";
import { useAttributionStore } from "@/store/sales/useAttributionStore";
import { useAffiliatesStore } from "@/store/sales/useAffiliatesStore";
import { toast } from "sonner";
import { num } from "./salesView";
import { AssignTargetModal } from "./AssignTargetModal";
import { ExportDataModal } from "./ExportDataModal";
import { AddAffiliateModal } from "./AddAffiliateModal";
import OverviewTab from "./OverviewTab";
import TeamMembersTable from "./TeamMembersTable";
import LeaderboardTab from "./LeaderboardTab";
import WithdrawalRequestsTable from "./WithdrawalRequestsTable";
import AffiliatesTab from "./AffiliatesTab";
import { RepLinksTab } from "./RepLinksTab";
import { AttributionTab } from "./AttributionTab";
import { SalesTabNav, SALES_TABS, type SalesTabId } from "./SalesTabNav";

export default function SalesContent() {
  const searchParams = useSearchParams();
  const initialTab = (searchParams.get("tab") as SalesTabId) || "overview";
  const [activeTab, setActiveTab] = useState<SalesTabId>(initialTab);
  const [assignOpen, setAssignOpen] = useState(false);
  const [exportOpen, setExportOpen] = useState(false);
  const [addLinkOpen, setAddLinkOpen] = useState(false);
  const [bulkLinkOpen, setBulkLinkOpen] = useState(false);
  const [addAffiliateOpen, setAddAffiliateOpen] = useState(false);

  const { overview, loading: overviewLoading, fetchSalesOverview } =
    useSalesStore();
  const { pagination, loading: membersLoading, fetchTeamMembers } =
    useTeamMembersStore();
  const { teams, loading: teamsLoading, fetchTeams } = useSalesTeamsStore();
  const {
    summary: withdrawalsSummary,
    loading: withdrawalsLoading,
    fetchWithdrawals,
  } = useWithdrawalsStore();
  const { exporting: attributionExporting, exportAttribution } =
    useAttributionStore();
  const {
    pagination: affiliatePagination,
    loading: affiliatesLoading,
    fetchAffiliates,
  } = useAffiliatesStore();

  useEffect(() => {
    setActiveTab(SALES_TABS.some((t) => t.id === initialTab) ? initialTab : "overview");
  }, [initialTab]);

  useEffect(() => {
    if (activeTab !== "links") {
      setAddLinkOpen(false);
      setBulkLinkOpen(false);
    }
  }, [activeTab]);

  useEffect(() => {
    void fetchSalesOverview();
    void fetchTeamMembers(1, 10);
    void fetchTeams();
    void fetchWithdrawals({ page: 1, perPage: 10, forBadge: true });
    void fetchAffiliates(1, 10);
  }, [fetchSalesOverview, fetchTeamMembers, fetchTeams, fetchWithdrawals, fetchAffiliates]);

  const header = overview?.header;
  const teamCount = header
    ? num(header.teams_count)
    : teams.length || 3;
  const repCount = header
    ? num(header.reps_count)
    : pagination?.total ?? 24;
  const waitingCount = header
    ? num(header.pending_withdrawals_count)
    : withdrawalsSummary?.waiting_for_review?.count ?? null;
  const countsLoading = !header && overviewLoading;
  const repsLoading = !header && membersLoading && !pagination;
  const waitingLoading =
    !header && withdrawalsLoading && waitingCount == null;

  return (
    <div className="min-w-0 space-y-4">
      <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
        <div>
          <h1 className="text-[24px] leading-8 font-semibold tracking-tight text-[#101828]">
            Sales
          </h1>
          <p className="mt-1 text-sm text-[#667085]">
            Sales reps sell for customers on the street and earn commission -{" "}
            {countsLoading || (teamsLoading && !header && teams.length === 0)
              ? "-"
              : teamCount}{" "}
            teams, {repsLoading ? "-" : repCount} reps
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {activeTab === "links" ? (
            <>
              <Button
                variant="outline"
                className="h-9 rounded-lg border-[#D0D5DD] bg-white px-3 text-[13px] font-medium text-[#344054]"
                onClick={() => setBulkLinkOpen(true)}
              >
                <Upload className="size-4" />
                Bulk upload
              </Button>
              <Button
                className="h-9 rounded-lg bg-primary px-3 text-[13px] font-medium text-white hover:bg-primary/90"
                onClick={() => setAddLinkOpen(true)}
              >
                <Plus className="size-4" />
                Add rep link
              </Button>
            </>
          ) : activeTab === "affiliates" ? (
            <Button
              className="btn-primary h-9 rounded-lg px-3 text-[13px] font-medium"
              onClick={() => setAddAffiliateOpen(true)}
            >
              <Plus className="size-4" />
              Add affiliate
            </Button>
          ) : activeTab === "attribution" ? (
            <Button
              variant="outline"
              className="h-9 rounded-lg border-[#D0D5DD] bg-white px-3 text-[13px] font-medium text-[#344054]"
              disabled={attributionExporting}
              onClick={async () => {
                const ok = await exportAttribution();
                if (ok) toast.success("Export started");
                else toast.error("Could not export attribution");
              }}
            >
              <Download className="size-4" />
              {attributionExporting ? "Exporting…" : "Export"}
            </Button>
          ) : (
            <>
              <Button
                variant="outline"
                className="h-9 rounded-lg border-[#D0D5DD] bg-white px-3 text-[13px] font-medium text-[#344054]"
                onClick={() => setExportOpen(true)}
              >
                <Download className="size-4" />
                Export Data
              </Button>
              <Button
                className="h-9 rounded-lg bg-primary px-3 text-[13px] font-medium text-white hover:bg-primary/90"
                onClick={() => setAssignOpen(true)}
              >
                Assign Target
              </Button>
            </>
          )}
        </div>
      </div>

      <SalesTabNav
        activeTab={activeTab}
        memberCount={repsLoading ? "-" : repCount}
        waitingCount={waitingLoading ? "-" : waitingCount}
        affiliateCount={
          affiliatesLoading && !affiliatePagination
            ? "-"
            : affiliatePagination?.total ?? 0
        }
        onSelect={setActiveTab}
      />

      <div>
        {activeTab === "overview" && <OverviewTab />}
        {activeTab === "team" && <TeamMembersTable />}
        {activeTab === "leaderboard" && <LeaderboardTab />}
        {activeTab === "withdrawal" && <WithdrawalRequestsTable />}
        {activeTab === "affiliates" && <AffiliatesTab />}
        {activeTab === "links" && (
          <RepLinksTab
            addOpen={addLinkOpen}
            onAddOpenChange={setAddLinkOpen}
            bulkOpen={bulkLinkOpen}
            onBulkOpenChange={setBulkLinkOpen}
          />
        )}
        {activeTab === "attribution" && <AttributionTab />}
      </div>

      <AssignTargetModal
        isOpen={assignOpen}
        onClose={() => setAssignOpen(false)}
      />
      <ExportDataModal open={exportOpen} onClose={() => setExportOpen(false)} />
      <AddAffiliateModal
        open={addAffiliateOpen}
        onClose={() => setAddAffiliateOpen(false)}
      />
    </div>
  );
}
