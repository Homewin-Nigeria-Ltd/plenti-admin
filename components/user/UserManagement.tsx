"use client";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";
import { useUserStore } from "@/store/useUserStore";
import type { AdminUser } from "@/types/UserTypes";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { MoreHorizontal, Plus, Search } from "lucide-react";
import { useRouter, useSearchParams } from "next/navigation";
import * as React from "react";
import { toast } from "sonner";
import { useDebounce } from "use-debounce";
import { AddUserModal } from "./AddUserModal";
import { DeactivateUserModal } from "./DeactivateUserModal";
import {
  CUSTOMER_FILTERS,
  formatCount,
  isDeactivated,
  isDeleted,
  roleTone,
  statusMeta,
  userAvatarTone,
  userInitials,
} from "./userView";

type UserTab = "admin" | "customer";

export default function UserManagement() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const type: UserTab =
    searchParams.get("type") === "admin" ? "admin" : "customer";
  const [activeTab, setActiveTab] = React.useState<UserTab>(type);
  const [searchQuery, setSearchQuery] = React.useState("");
  const [isAddUserModalOpen, setIsAddUserModalOpen] = React.useState(false);
  const [roleFilter, setRoleFilter] = React.useState("all");
  const [customerFilter, setCustomerFilter] = React.useState("all");
  const [debouncedSearch] = useDebounce(searchQuery, 400);
  const [page, setPage] = React.useState(1);
  const [deactivateUser, setDeactivateUser] = React.useState<AdminUser | null>(null);

  const {
    users,
    loadingUsers,
    currentPage,
    lastPage,
    totalItems,
    tabCounts,
    roleTabs,
    fetchUsers,
    fetchUserOptions,
    reactivateUser,
    restoreUser,
    actingUser,
  } = useUserStore();

  const role = activeTab === "admin" ? "admin" : "customer";

  React.useEffect(() => {
    void fetchUserOptions();
  }, [fetchUserOptions]);

  React.useEffect(() => {
    setActiveTab(type);
  }, [type]);

  React.useEffect(() => {
    void fetchUsers({
      page,
      search: debouncedSearch,
      role,
      role_filter: role === "admin" ? roleFilter : "all",
      segment: role === "customer" ? customerFilter : "all",
    });
  }, [page, debouncedSearch, role, roleFilter, customerFilter, fetchUsers]);

  const visible = users;

  const switchTab = (next: UserTab) => {
    setActiveTab(next);
    setPage(1);
    setRoleFilter("all");
    setCustomerFilter("all");
    router.replace(`/user?type=${next}`);
  };

  const handleReactivate = async (user: AdminUser) => {
    try {
      const message = await reactivateUser(user.id);
      toast.success(message || "User reactivated");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Failed to reactivate user");
    }
  };

  const handleRestore = async (user: AdminUser) => {
    try {
      await restoreUser(user.id);
      toast.success("User restored");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Failed to restore user");
    }
  };

  const showingPage = currentPage || page;
  const last = lastPage || 1;

  return (
    <div className="min-w-0 space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h1 className="text-[22px] font-semibold text-[#101828]">User Management</h1>
          <p className="mt-0.5 text-[13px] text-[#667085]">
            Customers who buy on Plenti and the team who runs it
          </p>
        </div>
        {activeTab === "admin" ? (
          <Button
            onClick={() => setIsAddUserModalOpen(true)}
            className="btn-primary h-10 w-full rounded-lg sm:w-auto"
          >
            <Plus className="size-4" />
            Add User
          </Button>
        ) : null}
      </div>

      <nav className="w-full min-w-0 overflow-x-auto">
        <ul className="flex min-w-max gap-1 border-b border-[#EAECF0]">
          <li>
            <TabButton
              active={activeTab === "customer"}
              onClick={() => switchTab("customer")}
              label="Customers"
              count={tabCounts.customers}
            />
          </li>
          <li>
            <TabButton
              active={activeTab === "admin"}
              onClick={() => switchTab("admin")}
              label="Admin Users"
              count={tabCounts.admin_users}
            />
          </li>
        </ul>
      </nav>

      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="relative max-w-md flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-[#98A2B3]" />
          <Input
            value={searchQuery}
            onChange={(event) => {
              setSearchQuery(event.target.value);
              setPage(1);
            }}
            placeholder={
              activeTab === "admin" ? "Search name or email" : "Search name, phone or email"
            }
            className="h-10 rounded-lg border-[#E4E6EB] bg-white pl-9 text-[13px] shadow-none focus-visible:ring-0"
          />
        </div>
        <div className="flex max-w-full items-center gap-0.5 overflow-x-auto rounded-xl bg-[#F2F4F7] p-1">
          {activeTab === "admin"
            ? (roleTabs.length > 0
                ? roleTabs
                : [{ key: "all", label: "All roles", count: null }]
              ).map((chip) => (
                <FilterChip
                  key={chip.key}
                  active={roleFilter === chip.key}
                  onClick={() => {
                    setRoleFilter(chip.key);
                    setPage(1);
                  }}
                >
                  <span>{chip.label}</span>
                  {chip.count != null ? (
                    <span className="ml-1.5 text-[11px] font-normal text-[#98A2B3]">
                      {chip.count}
                    </span>
                  ) : null}
                </FilterChip>
              ))
            : CUSTOMER_FILTERS.map((chip) => (
                <FilterChip
                  key={chip.id}
                  active={customerFilter === chip.id}
                  onClick={() => {
                    setCustomerFilter(chip.id);
                    setPage(1);
                  }}
                >
                  {chip.label}
                </FilterChip>
              ))}
        </div>
      </div>

      <div className="overflow-hidden rounded-xl border border-[#E4E6EB] bg-white">
        {loadingUsers && users.length === 0 ? (
          <div className="space-y-2 p-4">
            {Array.from({ length: 6 }).map((_, i) => (
              <Skeleton key={i} className="h-12 w-full" />
            ))}
          </div>
        ) : visible.length === 0 ? (
          <p className="p-10 text-center text-sm text-[#667085]">
            {activeTab === "admin" ? "No admin users found" : "No customers found"}
          </p>
        ) : activeTab === "admin" ? (
          <AdminTable
            rows={visible}
            onOpen={(user) => router.push(`/user/admin/${user.id}`)}
            onDeactivate={setDeactivateUser}
            onReactivate={handleReactivate}
            onRestore={handleRestore}
            acting={actingUser}
          />
        ) : (
          <CustomerTable
            rows={visible}
            onOpen={(user) => router.push(`/user/${user.id}`)}
          />
        )}
        <div className="flex items-center justify-between border-t border-[#E4E6EB] px-4 py-3 text-[12px] text-[#667085]">
          <p>
            Showing {visible.length} of {formatCount(totalItems)}{" "}
            {activeTab === "admin" ? "admin users" : "customers"}
          </p>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={showingPage <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="rounded-lg border border-[#E4E6EB] px-3 py-1.5 text-[13px] text-[#344054] disabled:opacity-40"
            >
              Previous
            </button>
            <button
              type="button"
              disabled={showingPage >= last}
              onClick={() => setPage((p) => p + 1)}
              className="rounded-lg border border-[#E4E6EB] px-3 py-1.5 text-[13px] text-[#344054] disabled:opacity-40"
            >
              Next
            </button>
          </div>
        </div>
      </div>

      <AddUserModal
        isOpen={isAddUserModalOpen}
        onClose={() => setIsAddUserModalOpen(false)}
      />
      <DeactivateUserModal
        user={deactivateUser}
        open={deactivateUser != null}
        onClose={() => setDeactivateUser(null)}
      />
    </div>
  );
}

function TabButton({
  active,
  onClick,
  label,
  count,
}: {
  active: boolean;
  onClick: () => void;
  label: string;
  count: number | null;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        "-mb-px inline-flex items-center gap-1.5 border-b-2 px-3 py-2.5 text-[14px] whitespace-nowrap",
        active
          ? "border-primary font-semibold text-[#101828]"
          : "border-transparent font-medium text-[#667085] hover:text-[#101828]",
      )}
    >
      {label}
      <span className="text-[12px] font-medium text-[#98A2B3]">{formatCount(count)}</span>
    </button>
  );
}

function FilterChip({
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
        "rounded-lg px-3 py-1.5 text-[13px] font-medium whitespace-nowrap transition-colors",
        active
          ? "bg-white text-[#101828] shadow-sm"
          : "text-[#475467] hover:text-[#101828]",
      )}
    >
      {children}
    </button>
  );
}

function UserAvatar({ name, src }: { name: string; src?: string | null }) {
  const tone = userAvatarTone(name);
  if (src) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img src={src} alt={name} className="size-8 shrink-0 rounded-full object-cover" />
    );
  }
  return (
    <span
      className="inline-flex size-8 shrink-0 items-center justify-center rounded-full text-[11px] font-semibold"
      style={{ backgroundColor: tone.bg, color: tone.text }}
    >
      {userInitials(name)}
    </span>
  );
}

function StatusDot({
  label,
  tone,
}: {
  label: string;
  tone: "success" | "warning" | "danger" | "neutral" | "info";
}) {
  return (
    <span className="inline-flex items-center gap-1.5 text-[13px] text-[#344054]">
      <span
        className={cn(
          "size-1.5 rounded-full",
          tone === "success" && "bg-[#12B76A]",
          tone === "warning" && "bg-[#F79009]",
          tone === "danger" && "bg-[#F04438]",
          tone === "neutral" && "bg-[#98A2B3]",
          tone === "info" && "bg-primary",
        )}
      />
      {label}
    </span>
  );
}

function AdminTable({
  rows,
  onOpen,
  onDeactivate,
  onReactivate,
  onRestore,
  acting,
}: {
  rows: AdminUser[];
  onOpen: (user: AdminUser) => void;
  onDeactivate: (user: AdminUser) => void;
  onReactivate: (user: AdminUser) => void;
  onRestore: (user: AdminUser) => void;
  acting: boolean;
}) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[860px] text-left">
        <thead>
          <tr className="border-b border-[#E4E6EB] text-[12px] font-medium text-[#667085]">
            <th className="px-4 py-3">User</th>
            <th className="px-4 py-3">Role</th>
            <th className="px-4 py-3">Warehouses</th>
            <th className="px-4 py-3">Last active</th>
            <th className="px-4 py-3">2 step login</th>
            <th className="px-4 py-3">Status</th>
            <th className="px-4 py-3" />
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => {
            const roleName = row.role_label || row.role;
            const role = roleTone(roleName);
            const status = statusMeta(row.status, row.status_badge);
            return (
              <tr
                key={row.id}
                className="cursor-pointer border-b border-[#F2F4F7] last:border-0 hover:bg-[#F9FAFB]"
                onClick={() => onOpen(row)}
              >
                <td className="px-4 py-3">
                  <div className="flex items-center gap-3">
                    <UserAvatar name={row.name} src={row.avatar_url} />
                    <div className="min-w-0">
                      <p className="truncate text-[13px] font-medium text-[#101828]">
                        {row.name}
                      </p>
                      <p className="truncate text-[12px] text-[#98A2B3]">{row.email || "-"}</p>
                    </div>
                  </div>
                </td>
                <td className="px-4 py-3">
                  {roleName ? (
                    <span
                      className={cn(
                        "text-[13px] font-medium",
                        role.pill && "inline-flex rounded-md px-2 py-0.5 text-[12px]",
                        role.className,
                      )}
                    >
                      {roleName}
                    </span>
                  ) : (
                    <span className="text-[13px] text-[#667085]">-</span>
                  )}
                </td>
                <td className="px-4 py-3 text-[13px] text-[#344054]">
                  {row.warehouses ? (
                    <div
                      className="w-[160px] max-w-[160px] overflow-x-auto whitespace-nowrap [scrollbar-width:thin]"
                      title={row.warehouses}
                      onClick={(event) => event.stopPropagation()}
                    >
                      {row.warehouses}
                    </div>
                  ) : (
                    "-"
                  )}
                </td>
                <td className="px-4 py-3 text-[13px] text-[#344054]">
                  {row.last_active_label || "-"}
                </td>
                <td className="px-4 py-3 text-[13px]">
                  {row.two_step_label || row.two_step_login != null ? (
                    <span
                      className={
                        row.two_step_login === false
                          ? "text-[#98A2B3]"
                          : "text-[#12B76A]"
                      }
                    >
                      {row.two_step_label || (row.two_step_login ? "On" : "Off")}
                    </span>
                  ) : (
                    <span className="text-[#667085]">-</span>
                  )}
                </td>
                <td className="px-4 py-3">
                  <StatusDot label={status.label} tone={status.tone} />
                </td>
                <td className="px-4 py-3 text-right">
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <button
                        type="button"
                        className="inline-flex size-8 items-center justify-center rounded-lg text-[#667085] hover:bg-[#F2F4F7]"
                        aria-label={`Actions for ${row.name}`}
                        onClick={(event) => event.stopPropagation()}
                      >
                        <MoreHorizontal className="size-4" />
                      </button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent
                      align="end"
                      className="min-w-[140px]"
                      onClick={(event) => event.stopPropagation()}
                    >
                      {isDeleted(row.status) ? (
                        <DropdownMenuItem
                          disabled={acting}
                          onClick={() => onRestore(row)}
                        >
                          Restore
                        </DropdownMenuItem>
                      ) : isDeactivated(row.status) ? (
                        <DropdownMenuItem
                          disabled={acting}
                          onClick={() => onReactivate(row)}
                        >
                          Reactivate
                        </DropdownMenuItem>
                      ) : (
                        <DropdownMenuItem onClick={() => onDeactivate(row)}>
                          Deactivate
                        </DropdownMenuItem>
                      )}
                    </DropdownMenuContent>
                  </DropdownMenu>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

function CustomerTable({
  rows,
  onOpen,
}: {
  rows: AdminUser[];
  onOpen: (user: AdminUser) => void;
}) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[860px] text-left">
        <thead>
          <tr className="border-b border-[#E4E6EB] text-[12px] font-medium text-[#667085]">
            <th className="px-4 py-3">Customer</th>
            <th className="px-4 py-3">City</th>
            <th className="px-4 py-3">Orders</th>
            <th className="px-4 py-3">Spent</th>
            <th className="px-4 py-3">Wallet</th>
            <th className="px-4 py-3">Joined</th>
            <th className="px-4 py-3">Status</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => {
            const status = statusMeta(row.status, row.status_badge);
            return (
              <tr
                key={row.id}
                className="cursor-pointer border-b border-[#F2F4F7] last:border-0 hover:bg-[#F9FAFB]"
                onClick={() => onOpen(row)}
              >
                <td className="px-4 py-3">
                  <div className="flex items-center gap-3">
                    <UserAvatar name={row.name} src={row.avatar_url} />
                    <div className="min-w-0">
                      <p className="truncate text-[13px] font-medium text-[#101828]">
                        {row.name}
                      </p>
                      <p className="text-[12px] text-[#98A2B3]">
                        {row.masked_phone || "-"}
                      </p>
                    </div>
                  </div>
                </td>
                <td className="px-4 py-3 text-[13px] text-[#344054]">
                  {row.city || row.location || "-"}
                </td>
                <td className="px-4 py-3 text-[13px] text-[#344054]">{row.total_orders}</td>
                <td className="px-4 py-3 text-[13px] font-medium text-[#101828]">
                  {row.spent_formatted || "-"}
                </td>
                <td className="px-4 py-3 text-[13px] text-[#344054]">
                  {row.wallet_balance_formatted || "-"}
                </td>
                <td className="px-4 py-3 text-[13px] text-[#344054]">
                  {row.joined_label || "-"}
                </td>
                <td className="px-4 py-3">
                  <StatusDot label={status.label} tone={status.tone} />
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
