"use client";

import { useEffect, useState } from "react";
import { Search } from "lucide-react";
import { useDebounce } from "use-debounce";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";
import { PAGE_SIZE } from "@/lib/constant";
import { useWithdrawalsStore, type Withdrawal } from "@/store/sales/useWithdrawalsStore";
import { SalesAvatar, StatusPill } from "./SalesPrimitives";
import { ReviewWithdrawalModal } from "./ReviewWithdrawalModal";
import {
  formatNaira,
  formatNairaCompact,
  num,
  payToDetails,
  teamNameOf,
  withdrawalStatusLabel,
} from "./salesView";

type StatusFilter = "waiting" | "paid" | "declined" | "all";

export default function WithdrawalRequestsTable() {
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const [debouncedSearch] = useDebounce(search, 400);
  const [status, setStatus] = useState<StatusFilter>("waiting");
  const [selected, setSelected] = useState<Withdrawal | null>(null);
  const [reviewOpen, setReviewOpen] = useState(false);
  const { withdrawals, summary, loading, pagination, fetchWithdrawals } =
    useWithdrawalsStore();

  const statusParam =
    status === "waiting"
      ? "pending"
      : status === "paid"
        ? "approved"
        : status === "declined"
          ? "rejected"
          : "";

  useEffect(() => {
    void fetchWithdrawals({
      page,
      perPage: PAGE_SIZE,
      status: statusParam || undefined,
      search: debouncedSearch || undefined,
    });
  }, [page, statusParam, debouncedSearch, fetchWithdrawals]);

  const rows = withdrawals.map((w) => {
    const name = w.user?.name?.trim() || "-";
    const amount = num(w.amount);
    const rawBalance = w.rep_balance ?? (w as any).balance;
    const balance = rawBalance == null ? null : num(rawBalance);
    const pay = payToDetails(w.pay_to, {
      bank: "-",
      accountName: "-",
      last4: "",
    });
    const requested = w.requested_at_human || "-";
    const label = withdrawalStatusLabel(
      w.status,
      w.display_status,
      Boolean(w.exceeds_balance),
    );
    const team =
      teamNameOf(w, "") ||
      (typeof w.team === "string" ? w.team : "") ||
      "-";
    return {
      raw: w,
      name,
      team,
      amount,
      balance,
      bank: pay.bank,
      accountName: pay.accountName,
      last4: pay.last4,
      requested,
      label,
    };
  });

  const lastPage = pagination?.last_page ?? 1;
  const paidMonth = summary?.paid_this_month?.month || "-";
  const declinedMonth = summary?.declined_this_month?.month || paidMonth;
  const waitHours = summary?.average_wait ? num(summary.average_wait.hours) : null;
  const waitTarget = summary?.average_wait
    ? num(summary.average_wait.target_hours)
    : null;
  const noSummary = !summary;

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <Stat
          title="Waiting for review"
          value={
            !summary?.waiting_for_review
              ? "-"
              : String(num(summary.waiting_for_review.count))
          }
          hint={
            !summary?.waiting_for_review
              ? "-"
              : `${formatNairaCompact(num(summary.waiting_for_review.amount))} requested`
          }
        />
        <Stat
          title={`Paid in ${paidMonth}`}
          value={
            !summary?.paid_this_month
              ? "-"
              : formatNairaCompact(num(summary.paid_this_month.amount))
          }
          hint={
            !summary?.paid_this_month
              ? "-"
              : `To ${num(summary.paid_this_month.reps_count)} reps`
          }
        />
        <Stat
          title={`Declined in ${declinedMonth}`}
          value={noSummary || !summary.declined_this_month ? "-" : String(num(summary.declined_this_month.count))}
          hint={noSummary ? "-" : "Reps can see the reason"}
        />
        <Stat
          title="Average wait"
          value={
            waitHours == null
              ? "-"
              : `${waitHours} hr${waitHours === 1 ? "" : "s"}`
          }
          hint={waitTarget == null ? "-" : `Target is under ${waitTarget} hrs`}
        />
      </div>

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative max-w-md flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-[#98A2B3]" />
          <Input
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            placeholder="Search rep or reference"
            className="h-10 rounded-lg border-[#E4E6EB] bg-white pl-9 text-[13px] shadow-none focus-visible:ring-0"
          />
        </div>
        <div className="flex flex-wrap gap-1">
          {(
            [
              ["waiting", "Waiting"],
              ["paid", "Paid"],
              ["declined", "Declined"],
              ["all", "All"],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => {
                setStatus(id);
                setPage(1);
              }}
              className={cn(
                "rounded-lg px-3 py-1.5 text-[13px] font-medium",
                status === id
                  ? "bg-[#EEF4FF] text-primary"
                  : "text-[#667085] hover:bg-[#F9FAFB]",
              )}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      <div className="overflow-hidden rounded-xl border border-[#E4E6EB] bg-white">
        {loading && rows.length === 0 ? (
          <div className="space-y-2 p-4">
            {Array.from({ length: 6 }).map((_, i) => (
              <Skeleton key={i} className="h-12 w-full" />
            ))}
          </div>
        ) : rows.length === 0 ? (
          <p className="p-10 text-center text-sm text-[#667085]">
            No withdrawal requests found
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[980px] text-left">
              <thead>
                <tr className="border-b border-[#E4E6EB] text-[12px] font-medium text-[#667085]">
                  <th className="px-4 py-3">Sales rep</th>
                  <th className="px-4 py-3">Amount</th>
                  <th className="px-4 py-3">Balance</th>
                  <th className="px-4 py-3">Pay to</th>
                  <th className="px-4 py-3">Requested</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3" />
                </tr>
              </thead>
              <tbody>
                {rows.map((row) => (
                  <tr
                    key={row.raw.id}
                    className="border-b border-[#F2F4F7] last:border-0"
                  >
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-3">
                        <SalesAvatar name={row.name} src={row.raw.user?.avatar_url} />
                        <div>
                          <p className="text-[13px] font-medium text-[#101828]">
                            {row.name}
                          </p>
                          <p className="text-[12px] text-[#667085]">{row.team}</p>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3 text-[13px] font-medium text-[#101828]">
                      {formatNaira(row.amount)}
                    </td>
                    <td className="px-4 py-3 text-[13px] text-[#344054]">
                      {row.balance == null ? "-" : formatNaira(row.balance)}
                    </td>
                    <td className="px-4 py-3">
                      <p className="text-[13px] font-medium text-[#101828]">{row.bank}</p>
                      <p className="text-[12px] text-[#667085]">
                        {row.accountName} · {row.last4}
                      </p>
                    </td>
                    <td className="px-4 py-3 text-[13px] text-[#667085]">
                      {row.requested}
                    </td>
                    <td className="px-4 py-3">
                      <StatusPill
                        label={row.label}
                        tone={
                          row.label === "Paid"
                            ? "success"
                            : row.label === "Declined"
                              ? "danger"
                              : "warning"
                        }
                      />
                    </td>
                    <td className="px-4 py-3 text-right">
                      <button
                        type="button"
                        onClick={() => {
                          setSelected(row.raw);
                          setReviewOpen(true);
                        }}
                        className="text-[13px] font-medium text-primary"
                      >
                        {row.label === "Paid" || row.label === "Declined"
                          ? "View"
                          : "Review"}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <div className="flex justify-end gap-2 border-t border-[#E4E6EB] px-4 py-3">
          <button
            type="button"
            disabled={page <= 1}
            onClick={() => setPage((p) => Math.max(1, p - 1))}
            className="rounded-lg border border-[#E4E6EB] px-3 py-1.5 text-[13px] text-[#344054] disabled:opacity-40"
          >
            Previous
          </button>
          <button
            type="button"
            disabled={page >= lastPage}
            onClick={() => setPage((p) => p + 1)}
            className="rounded-lg border border-[#E4E6EB] px-3 py-1.5 text-[13px] text-[#344054] disabled:opacity-40"
          >
            Next
          </button>
        </div>
      </div>

      <ReviewWithdrawalModal
        isOpen={reviewOpen}
        onClose={() => {
          setReviewOpen(false);
          setSelected(null);
        }}
        withdrawal={selected}
        onDone={() =>
          fetchWithdrawals({
            page,
            perPage: PAGE_SIZE,
            status: statusParam || undefined,
            search: debouncedSearch || undefined,
          })
        }
      />
    </div>
  );
}

function Stat({
  title,
  value,
  hint,
}: {
  title: string;
  value: string;
  hint: string;
}) {
  return (
    <div className="rounded-xl border border-[#E4E6EB] bg-white p-4">
      <p className="text-[13px] text-[#667085]">{title}</p>
      <p className="mt-2 text-[26px] font-semibold leading-none text-[#101828]">
        {value}
      </p>
      <p className="mt-2 text-[12px] text-[#667085]">{hint}</p>
    </div>
  );
}
