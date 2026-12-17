"use client";

import { useEffect, useState } from "react";
import { MoreHorizontal, Search } from "lucide-react";
import { toast } from "sonner";
import { useDebounce } from "use-debounce";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { PAGE_SIZE } from "@/lib/constant";
import { useAffiliatesStore } from "@/store/sales/useAffiliatesStore";
import { SalesAvatar, StatusPill } from "./SalesPrimitives";
import { formatNairaCompact } from "./salesView";

function displayPhone(value?: string | null): string {
  if (!value) return "-";
  const digits = value.replace(/\D/g, "");
  let local = digits;
  if (local.startsWith("234")) local = `0${local.slice(3)}`;
  if (local.length === 11 && local.startsWith("0")) {
    return `${local.slice(0, 4)} ${local.slice(4, 7)} ${local.slice(7)}`;
  }
  return value;
}

function displayLink(link: string, handle: string): string {
  const raw = (link || `plenti.link/${handle}`).replace(/^https?:\/\//, "");
  return raw || `plenti.link/${handle}`;
}

function statusMeta(status: string): { label: string; tone: "success" | "warning" | "neutral" } {
  const raw = status.toLowerCase().replace(/_/g, " ");
  if (raw.includes("pending") || raw.includes("invite")) {
    return { label: "Invite pending", tone: "warning" };
  }
  if (raw.includes("active")) {
    return { label: "Active", tone: "success" };
  }
  if (raw.includes("inactive") || raw.includes("suspend")) {
    return { label: status, tone: "neutral" };
  }
  return { label: status || "Active", tone: "success" };
}

export default function AffiliatesTab() {
  const {
    affiliates,
    loading,
    acting,
    pagination,
    fetchAffiliates,
    resendInvite,
  } = useAffiliatesStore();
  const [search, setSearch] = useState("");
  const [debouncedSearch] = useDebounce(search, 400);
  const [page, setPage] = useState(1);
  const [resendingId, setResendingId] = useState<number | null>(null);

  useEffect(() => {
    void fetchAffiliates(page, PAGE_SIZE, debouncedSearch);
  }, [page, debouncedSearch, fetchAffiliates]);

  const total = pagination?.total ?? affiliates.length;
  const lastPage = pagination?.last_page
    ? pagination.last_page
    : pagination
      ? Math.ceil(pagination.total / (pagination.per_page || PAGE_SIZE)) || 1
      : 1;

  const handleResendInvite = async (userId: number, name: string) => {
    setResendingId(userId);
    try {
      await resendInvite(userId);
      toast.success(`Invite resent to ${name}`);
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Failed to resend invite",
      );
    } finally {
      setResendingId(null);
    }
  };

  return (
    <div className="space-y-4">
      <div className="relative max-w-md">
        <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-[#98A2B3]" />
        <Input
          value={search}
          onChange={(event) => {
            setSearch(event.target.value);
            setPage(1);
          }}
          placeholder="Search name or phone"
          className="h-10 rounded-lg border-[#E4E6EB] bg-white pl-9 text-[13px] shadow-none focus-visible:ring-0"
        />
      </div>

      <div className="overflow-hidden rounded-xl border border-[#E4E6EB] bg-white">
        {loading && affiliates.length === 0 ? (
          <div className="space-y-2 p-4">
            {Array.from({ length: 5 }).map((_, i) => (
              <Skeleton key={i} className="h-12 w-full" />
            ))}
          </div>
        ) : affiliates.length === 0 ? (
          <p className="p-10 text-center text-sm text-[#667085]">No affiliates found</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[860px] text-left">
              <thead>
                <tr className="border-b border-[#E4E6EB] text-[12px] font-medium text-[#667085]">
                  <th className="px-4 py-3">Affiliate</th>
                  <th className="px-4 py-3">Download link</th>
                  <th className="px-4 py-3">Installs</th>
                  <th className="px-4 py-3">Sign ups</th>
                  <th className="px-4 py-3">Earned</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3" />
                </tr>
              </thead>
              <tbody>
                {affiliates.map((row) => {
                  const status = statusMeta(row.status);
                  return (
                    <tr
                      key={row.id}
                      className="border-b border-[#F2F4F7] last:border-0 hover:bg-[#F9FAFB]"
                    >
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-3">
                          <SalesAvatar name={row.name} src={row.avatar_url} />
                          <div>
                            <p className="text-[13px] font-medium text-[#101828]">
                              {row.name}
                            </p>
                            <p className="text-[12px] text-[#98A2B3]">
                              {displayPhone(row.phone)}
                            </p>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3 text-[13px] text-[#344054]">
                        {displayLink(row.download_link, row.handle)}
                      </td>
                      <td className="px-4 py-3 text-[13px] text-[#344054]">
                        {row.installs}
                      </td>
                      <td className="px-4 py-3 text-[13px] text-[#344054]">
                        {row.sign_ups}
                      </td>
                      <td className="px-4 py-3 text-[13px] font-semibold text-[#101828]">
                        {formatNairaCompact(row.earned)}
                      </td>
                      <td className="px-4 py-3">
                        <StatusPill label={status.label} tone={status.tone} />
                      </td>
                      <td className="px-4 py-3 text-right">
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <button
                              type="button"
                              className="inline-flex size-8 items-center justify-center rounded-lg text-[#667085] hover:bg-[#F2F4F7]"
                              aria-label={`Actions for ${row.name}`}
                            >
                              <MoreHorizontal className="size-4" />
                            </button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent
                            align="end"
                            className="min-w-[160px]"
                          >
                            <DropdownMenuItem
                              className="text-[13px] text-[#344054]"
                              onClick={() => {
                                if (row.affiliate_login_url) {
                                  window.open(
                                    row.affiliate_login_url,
                                    "_blank",
                                    "noopener,noreferrer",
                                  );
                                  return;
                                }
                                if (row.download_link) {
                                  const href = row.download_link.startsWith("http")
                                    ? row.download_link
                                    : `https://${row.download_link}`;
                                  window.open(href, "_blank", "noopener,noreferrer");
                                }
                              }}
                            >
                              View
                            </DropdownMenuItem>
                            <DropdownMenuItem
                              className="text-[13px] text-[#344054]"
                              disabled={
                                acting ||
                                resendingId === (row.user_id ?? row.id)
                              }
                              onClick={() =>
                                void handleResendInvite(
                                  row.user_id ?? row.id,
                                  row.name,
                                )
                              }
                            >
                              {resendingId === (row.user_id ?? row.id)
                                ? "Resending…"
                                : "Resend email"}
                            </DropdownMenuItem>
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
        <div className="flex items-center justify-between border-t border-[#E4E6EB] px-4 py-3 text-[12px] text-[#667085]">
          <p>
            Showing {affiliates.length} of {total} affiliates
          </p>
          <div className="flex items-center gap-2">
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
      </div>
    </div>
  );
}
