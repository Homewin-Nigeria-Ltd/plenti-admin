"use client";

import * as React from "react";
import dynamic from "next/dynamic";
import type { StylesConfig } from "react-select";
import { mapAdminUser, unwrapUsersList } from "@/components/user/userView";
import api from "@/lib/api";
import { Label } from "@/components/ui/label";

const AsyncSelect = dynamic(
  () => import("react-select/async").then((mod) => mod.default),
  { ssr: false },
);

export type UserOption = { value: number; label: string };

type UserRole = "customer" | "admin";

type UserSearchSelectProps = {
  role: UserRole;
  label: string;
  value: { userId: number | null; userName: string };
  onSelect: (userId: number | null, userName: string) => void;
  id?: string;
  placeholder?: string;
  emptyMessage?: string;
  noResultsMessage?: string;
  /** Visually hide the label (a parent renders its own). */
  hideLabel?: boolean;
  /** Flat 40px control matching the support redesign. */
  compact?: boolean;
  invalid?: boolean;
  leadingIcon?: React.ReactNode;
  /** "support" uses GET admin/support/search-users (q, limit). */
  source?: "users" | "support";
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

/** The search-users response shape is not documented; accept common envelopes. */
function parseSupportUsers(payload: unknown, role: UserRole): UserOption[] {
  const root = isRecord(payload) ? payload : {};
  const inner = isRecord(root.data) ? root.data : null;
  const candidates = [
    root.data,
    inner?.users,
    inner?.data,
    root.users,
    payload,
  ];
  const list = candidates.find((c): c is unknown[] => Array.isArray(c)) ?? [];
  const rows = list.filter(isRecord);

  const roleOf = (row: Record<string, unknown>) =>
    String(row.role ?? row.type ?? row.user_type ?? "").toLowerCase();
  const hasRoleInfo = rows.some((row) => roleOf(row) !== "");
  const isAdminRow = (row: Record<string, unknown>) =>
    /admin|support|agent|staff/.test(roleOf(row));

  return rows
    .filter((row) => {
      if (!hasRoleInfo) return true;
      return role === "admin" ? isAdminRow(row) : !isAdminRow(row);
    })
    .map((row) => {
      const id = Number(row.id);
      const label =
        [row.name, row.full_name, row.email, row.phone].find(
          (v): v is string => typeof v === "string" && v.trim() !== "",
        ) ?? `User ${id}`;
      return { value: id, label };
    })
    .filter((option) => Number.isFinite(option.value) && option.value > 0);
}

const DEBOUNCE_MS = 300;

const DEFAULT_MESSAGES: Record<
  UserRole,
  { placeholder: string; empty: string; noResults: string }
> = {
  customer: {
    placeholder: "Type to search customers...",
    empty: "Type to search customers",
    noResults: "No customers found",
  },
  admin: {
    placeholder: "Type to search admins...",
    empty: "Type to search admins",
    noResults: "No admins found",
  },
};

export function UserSearchSelect({
  role,
  label,
  value,
  onSelect,
  id,
  placeholder,
  emptyMessage,
  noResultsMessage,
  hideLabel = false,
  compact = false,
  invalid = false,
  leadingIcon,
  source = "users",
}: UserSearchSelectProps) {
  const inputId = id ?? (role === "customer" ? "customerName" : "assignTo");
  const messages = DEFAULT_MESSAGES[role];
  const placeholders = {
    placeholder: placeholder ?? messages.placeholder,
    empty: emptyMessage ?? messages.empty,
    noResults: noResultsMessage ?? messages.noResults,
  };

  const loadOptionsTimeoutRef = React.useRef<ReturnType<
    typeof setTimeout
  > | null>(null);
  const loadOptionsResolveRef = React.useRef<
    ((options: UserOption[]) => void) | null
  >(null);
  const loadOptionsInputRef = React.useRef<string>("");

  const loadUserOptions = React.useCallback(
    (inputValue: string): Promise<UserOption[]> =>
      new Promise((resolve) => {
        loadOptionsResolveRef.current = resolve;
        loadOptionsInputRef.current = inputValue;
        if (loadOptionsTimeoutRef.current) {
          clearTimeout(loadOptionsTimeoutRef.current);
        }

        loadOptionsTimeoutRef.current = setTimeout(() => {
          const search = loadOptionsInputRef.current.trim();
          if (!search) {
            loadOptionsResolveRef.current?.([]);
            loadOptionsResolveRef.current = null;
            return;
          }
          const request =
            source === "support"
              ? api.get("/api/admin/support/search-users", {
                  params: { q: search, limit: 10 },
                })
              : api.get("/api/admin/users", {
                  params: { search, page: 1, role },
                });
          request
            .then((res) => {
              const options: UserOption[] =
                source === "support"
                  ? parseSupportUsers(res.data, role)
                  : unwrapUsersList(res.data)
                      .map(mapAdminUser)
                      .filter(
                        (user): user is NonNullable<typeof user> =>
                          user != null,
                      )
                      .map((u) => ({ value: u.id, label: u.name }));
              loadOptionsResolveRef.current?.(options);
              loadOptionsResolveRef.current = null;
            })
            .catch(() => {
              loadOptionsResolveRef.current?.([]);
              loadOptionsResolveRef.current = null;
            });
        }, DEBOUNCE_MS);
      }),
    [role, source],
  );

  // Inline styles beat react-select defaults so the leading icon never sits on the text.
  const selectStyles = React.useMemo<StylesConfig<UserOption, false>>(
    () => ({
      control: (base) => ({
        ...base,
        minHeight: compact ? 40 : 48,
        height: compact ? 40 : 48,
        borderRadius: compact ? 8 : 6,
        borderColor: invalid ? "#F04438" : compact ? "#E4E6EB" : base.borderColor,
        boxShadow: "none",
        backgroundColor: "#fff",
        "&:hover": {
          borderColor: invalid
            ? "#F04438"
            : compact
              ? "#98A2B3"
              : base.borderColor,
        },
      }),
      valueContainer: (base) => ({
        ...base,
        paddingLeft: leadingIcon ? 36 : 12,
        paddingRight: 8,
        height: compact ? 38 : 46,
      }),
      input: (base) => ({
        ...base,
        margin: 0,
        padding: 0,
      }),
      placeholder: (base) => ({
        ...base,
        color: "#98A2B3",
        margin: 0,
      }),
      singleValue: (base) => ({
        ...base,
        margin: 0,
        color: "#101828",
      }),
      indicatorsContainer: (base) => ({
        ...base,
        height: compact ? 38 : 46,
      }),
      menu: (base) => ({
        ...base,
        zIndex: 50,
      }),
    }),
    [compact, invalid, leadingIcon],
  );

  return (
    <div className={hideLabel ? "relative" : "space-y-2"}>
      {!hideLabel && (
        <Label htmlFor={inputId} className="text-[#101928] font-medium">
          {label}
        </Label>
      )}
      <div className="relative">
        {leadingIcon ? (
          <span className="pointer-events-none absolute top-0 bottom-0 left-3 z-10 flex items-center text-[#98A2B3]">
            {leadingIcon}
          </span>
        ) : null}
        <AsyncSelect
          inputId={inputId}
          placeholder={placeholders.placeholder}
          loadOptions={loadUserOptions}
          value={
            value.userId != null
              ? { value: value.userId, label: value.userName }
              : null
          }
          onChange={(option: UserOption | null) => {
            onSelect(option?.value ?? null, option?.label ?? "");
          }}
          defaultOptions={[]}
          noOptionsMessage={({ inputValue }: { inputValue: string }) =>
            inputValue ? placeholders.noResults : placeholders.empty
          }
          loadingMessage={() => "Searching..."}
          isClearable
          onClear={() => onSelect(null, "")}
          styles={selectStyles}
          classNames={{
            control: () => (compact ? "cursor-pointer" : ""),
            menu: () =>
              "rounded-md border border-input bg-popover shadow-md",
            option: () =>
              "cursor-pointer px-3 py-2 text-sm hover:bg-accent hover:text-accent-foreground",
          }}
        />
      </div>
    </div>
  );
}
