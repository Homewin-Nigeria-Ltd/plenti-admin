"use client";

import * as React from "react";
import Image from "next/image";
import { useDebounce } from "use-debounce";
import { Check, ChevronsUpDown, Loader2, Package, Plus, X } from "lucide-react";
import { toast } from "sonner";
import api from "@/lib/api";
import { INVENTORY_API } from "@/data/inventory";
import type {
  InventoryAlertChannels,
  InventoryAlertDailySummary,
  InventoryAlertOverride,
  InventoryAlertRecipientPerson,
  InventoryAlertRecipientRole,
  InventoryAlertSettings,
  InventoryAlertSettingsResponse,
  UpdateInventoryAlertSettingsBody,
} from "@/types/InventoryTypes";
import { useInventoryStore } from "@/store/useInventoryStore";
import { useProductStore } from "@/store/useProductStore";
import { useRolesStore } from "@/store/useRolesStore";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command";
import { cn } from "@/lib/utils";

type InventoryAlertSettingsModalProps = {
  open: boolean;
  onClose: () => void;
};

const DEFAULT_CHANNELS: InventoryAlertChannels = {
  dashboard: true,
  email: true,
  sms: false,
};

const DEFAULT_DAILY_SUMMARY: InventoryAlertDailySummary = {
  enabled: false,
  time: "09:00",
};

const SUMMARY_TIME_OPTIONS: Array<{ value: string; label: string }> = [
  { value: "06:00", label: "6:00 AM" },
  { value: "06:30", label: "6:30 AM" },
  { value: "07:00", label: "7:00 AM" },
  { value: "07:30", label: "7:30 AM" },
  { value: "08:00", label: "8:00 AM" },
  { value: "08:30", label: "8:30 AM" },
  { value: "09:00", label: "9:00 AM" },
  { value: "09:30", label: "9:30 AM" },
  { value: "10:00", label: "10:00 AM" },
  { value: "12:00", label: "12:00 PM" },
  { value: "15:00", label: "3:00 PM" },
  { value: "18:00", label: "6:00 PM" },
];

function format24HourTime(value: string): string {
  const match = value.match(/^(\d{1,2}):(\d{2})$/);
  if (!match) return value;
  const hour24 = Number(match[1]);
  const minute = match[2];
  const suffix = hour24 >= 12 ? "PM" : "AM";
  const hour12 = hour24 % 12 === 0 ? 12 : hour24 % 12;
  return `${hour12}:${minute} ${suffix}`;
}

function normalizeSummaryTime(raw: unknown): string {
  if (typeof raw !== "string") return DEFAULT_DAILY_SUMMARY.time;
  const trimmed = raw.trim();
  const hhmm = trimmed.match(/^(\d{1,2}):(\d{2})(?::\d{2})?$/);
  if (hhmm) {
    const h = String(Math.min(23, Math.max(0, Number(hhmm[1])))).padStart(
      2,
      "0",
    );
    return `${h}:${hhmm[2]}`;
  }
  const ampm = trimmed.match(/^(\d{1,2}):(\d{2})\s*(AM|PM)$/i);
  if (ampm) {
    let h = Number(ampm[1]) % 12;
    if (ampm[3].toUpperCase() === "PM") h += 12;
    return `${String(h).padStart(2, "0")}:${ampm[2]}`;
  }
  return DEFAULT_DAILY_SUMMARY.time;
}

function cloneSettings(settings: InventoryAlertSettings): InventoryAlertSettings {
  return JSON.parse(JSON.stringify(settings)) as InventoryAlertSettings;
}

function emptySettings(): InventoryAlertSettings {
  return {
    category_levels: [],
    default_level: 10,
    overrides: [],
    channels: { ...DEFAULT_CHANNELS },
    recipient_roles: [],
    recipient_people: [],
    daily_summary: { ...DEFAULT_DAILY_SUMMARY },
  };
}

function normalizeRecipientRoles(raw: unknown): InventoryAlertRecipientRole[] {
  if (!Array.isArray(raw)) return [];
  const out: InventoryAlertRecipientRole[] = [];
  for (const item of raw) {
    if (typeof item === "number" && Number.isFinite(item) && item > 0) {
      out.push({ id: item, name: `Role #${item}` });
      continue;
    }
    if (typeof item !== "object" || item === null) continue;
    const row = item as Record<string, unknown>;
    const id = Number(row.id ?? row.role_id);
    if (!Number.isFinite(id) || id <= 0) continue;
    const name =
      (typeof row.name === "string" && row.name.trim()) ||
      (typeof row.label === "string" && row.label.trim()) ||
      `Role #${id}`;
    out.push({ id, name });
  }
  return out;
}

function normalizeRecipientPeople(
  raw: unknown,
): InventoryAlertRecipientPerson[] {
  if (!Array.isArray(raw)) return [];
  const out: InventoryAlertRecipientPerson[] = [];
  for (const item of raw) {
    if (typeof item === "number" && Number.isFinite(item) && item > 0) {
      out.push({ id: item, name: `User #${item}` });
      continue;
    }
    if (typeof item !== "object" || item === null) continue;
    const row = item as Record<string, unknown>;
    const id = Number(row.id ?? row.user_id);
    if (!Number.isFinite(id) || id <= 0) continue;
    const name =
      (typeof row.name === "string" && row.name.trim()) ||
      (typeof row.full_name === "string" && row.full_name.trim()) ||
      (typeof row.email === "string" && row.email.trim()) ||
      `User #${id}`;
    const email =
      typeof row.email === "string" && row.email.trim()
        ? row.email.trim()
        : null;
    out.push({ id, name, email });
  }
  return out;
}

function UnitsField({
  value,
  onChange,
}: {
  value: number | null;
  onChange: (raw: string) => void;
}) {
  return (
    <div className="flex items-center gap-2">
      <Input
        type="number"
        min={0}
        value={value ?? ""}
        onChange={(e) => onChange(e.target.value)}
        className="h-9 w-[72px] rounded-lg border-[#E4E6EB] text-center text-[13px] shadow-none focus-visible:ring-0"
      />
      <span className="text-[13px] text-[#667085]">units</span>
    </div>
  );
}

export function InventoryAlertSettingsModal({
  open,
  onClose,
}: InventoryAlertSettingsModalProps) {
  const warehouses = useInventoryStore((s) => s.warehouses);
  const fetchWarehouses = useInventoryStore((s) => s.fetchWarehouses);
  const products = useProductStore((s) => s.products);
  const fetchProducts = useProductStore((s) => s.fetchProducts);
  const loadingProducts = useProductStore((s) => s.loadingProducts);
  const roles = useRolesStore((s) => s.roles);
  const fetchRoles = useRolesStore((s) => s.fetchRoles);
  const [loading, setLoading] = React.useState(false);
  const [saving, setSaving] = React.useState(false);
  const [baseline, setBaseline] = React.useState<InventoryAlertSettings>(
    emptySettings(),
  );
  const [draft, setDraft] = React.useState<InventoryAlertSettings>(emptySettings());
  const [adminUsers, setAdminUsers] = React.useState<
    InventoryAlertRecipientPerson[]
  >([]);
  const [addingOverride, setAddingOverride] = React.useState(false);
  const [productPickerOpen, setProductPickerOpen] = React.useState(false);
  const [productSearch, setProductSearch] = React.useState("");
  const [debouncedProductSearch] = useDebounce(productSearch, 300);
  const [roleMenuOpen, setRoleMenuOpen] = React.useState(false);
  const [personMenuOpen, setPersonMenuOpen] = React.useState(false);
  const [newOverride, setNewOverride] = React.useState({
    productId: "",
    productName: "",
    productSku: "" as string | null,
    productImage: "" as string | null,
    warehouseId: "all",
    level: "20",
  });

  React.useEffect(() => {
    if (!open) return;
    void fetchWarehouses({ per_page: 100 });
    void fetchRoles();
    let cancelled = false;
    api
      .get<{
        data?:
          | Array<{ id: number; name?: string; email?: string }>
          | { data?: Array<{ id: number; name?: string; email?: string }> };
      }>("/api/admin/users", { params: { type: "admin", per_page: 50 } })
      .then(({ data }) => {
        if (cancelled) return;
        const rawList = Array.isArray(data?.data)
          ? data.data
          : Array.isArray(data?.data?.data)
            ? data.data.data
            : [];
        setAdminUsers(normalizeRecipientPeople(rawList));
      })
      .catch(() => {
        if (!cancelled) setAdminUsers([]);
      });
    return () => {
      cancelled = true;
    };
  }, [open, fetchWarehouses, fetchRoles]);

  React.useEffect(() => {
    if (!open || !addingOverride) return;
    void fetchProducts({
      page: 1,
      categoryId: null,
      search: debouncedProductSearch.trim(),
      perPage: 30,
    });
  }, [open, addingOverride, debouncedProductSearch, fetchProducts]);

  React.useEffect(() => {
    if (!open) return;
    let cancelled = false;
    setLoading(true);
    setAddingOverride(false);
    setRoleMenuOpen(false);
    setProductPickerOpen(false);
    setProductSearch("");
    setNewOverride({
      productId: "",
      productName: "",
      productSku: null,
      productImage: null,
      warehouseId: "all",
      level: "20",
    });
    api
      .get<InventoryAlertSettingsResponse>(INVENTORY_API.alertSettings)
      .then(({ data }) => {
        if (cancelled) return;
        const payload = data?.data as InventoryAlertSettings & {
          recipient_role_ids?: unknown;
          roles?: unknown;
        };
        const fromApiRoles = normalizeRecipientRoles(
          payload?.recipients?.roles ??
            payload?.recipients?.role_ids ??
            payload?.recipient_roles ??
            payload?.recipient_role_ids ??
            payload?.roles,
        );
        const fromApiPeople = normalizeRecipientPeople(
          payload?.recipients?.people ??
            payload?.recipients?.users ??
            payload?.recipients?.user_ids ??
            payload?.recipient_people,
        );
        const dailySummary: InventoryAlertDailySummary = {
          enabled: Boolean(
            payload?.daily_summary?.enabled ?? DEFAULT_DAILY_SUMMARY.enabled,
          ),
          time: normalizeSummaryTime(payload?.daily_summary?.time),
        };
        const next: InventoryAlertSettings = {
          category_levels: Array.isArray(payload?.category_levels)
            ? payload.category_levels.map((row) => ({
                category_id: Number(row.category_id),
                name: row.name || `Category ${row.category_id}`,
                level:
                  row.level == null ? null : Number(row.level),
              }))
            : [],
          default_level: Number(payload?.default_level) || 10,
          overrides: Array.isArray(payload?.overrides)
            ? payload.overrides.map((row) => ({
                id: row.id,
                product: {
                  id: Number(row.product?.id),
                  name: row.product?.name || "Product",
                  sku: row.product?.sku ?? null,
                  image_url: row.product?.image_url ?? null,
                },
                warehouse: row.warehouse
                  ? {
                      id: Number(row.warehouse.id),
                      name: row.warehouse.name || "Warehouse",
                    }
                  : null,
                level: Number(row.level) || 0,
              }))
            : [],
          channels: {
            dashboard: Boolean(payload?.channels?.dashboard ?? true),
            email: Boolean(payload?.channels?.email ?? true),
            sms: Boolean(payload?.channels?.sms ?? false),
          },
          recipient_roles: fromApiRoles,
          recipient_people: fromApiPeople,
          daily_summary: dailySummary,
        };
        setBaseline(cloneSettings(next));
        setDraft(cloneSettings(next));
      })
      .catch((error) => {
        if (cancelled) return;
        console.error("Alert settings fetch error:", error);
        toast.error("Failed to load alert settings");
        setBaseline(emptySettings());
        setDraft(emptySettings());
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [open]);

  const setChannel = (key: keyof InventoryAlertChannels, value: boolean) => {
    setDraft((prev) => ({
      ...prev,
      channels: { ...prev.channels, [key]: value },
    }));
  };

  const setCategoryLevel = (categoryId: number, raw: string) => {
    setDraft((prev) => ({
      ...prev,
      category_levels: prev.category_levels.map((row) =>
        row.category_id === categoryId
          ? {
              ...row,
              level: raw.trim() === "" ? null : Number(raw),
            }
          : row,
      ),
    }));
  };

  const setOverrideLevel = (index: number, raw: string) => {
    const level = Number(raw);
    if (!Number.isFinite(level)) return;
    setDraft((prev) => ({
      ...prev,
      overrides: prev.overrides.map((row, i) =>
        i === index ? { ...row, level } : row,
      ),
    }));
  };

  const removeOverride = (index: number) => {
    setDraft((prev) => ({
      ...prev,
      overrides: prev.overrides.filter((_, i) => i !== index),
    }));
  };

  const recipientRoles = draft.recipient_roles ?? [];
  const recipientPeople = draft.recipient_people ?? [];
  const dailySummary = draft.daily_summary ?? DEFAULT_DAILY_SUMMARY;
  const selectedRoleIds = new Set(recipientRoles.map((role) => role.id));
  const selectedUserIds = new Set(recipientPeople.map((person) => person.id));
  const availableRoles = roles.filter((role) => !selectedRoleIds.has(role.id));
  const availablePeople = adminUsers.filter(
    (person) => !selectedUserIds.has(person.id),
  );
  const summaryTimeOptions = React.useMemo(() => {
    if (SUMMARY_TIME_OPTIONS.some((opt) => opt.value === dailySummary.time)) {
      return SUMMARY_TIME_OPTIONS;
    }
    return [
      ...SUMMARY_TIME_OPTIONS,
      {
        value: dailySummary.time,
        label: format24HourTime(dailySummary.time),
      },
    ].sort((a, b) => a.value.localeCompare(b.value));
  }, [dailySummary.time]);

  const addRecipientRole = (roleId: number, roleName: string) => {
    setDraft((prev) => {
      const current = prev.recipient_roles ?? [];
      if (current.some((role) => role.id === roleId)) return prev;
      return {
        ...prev,
        recipient_roles: [...current, { id: roleId, name: roleName }],
      };
    });
    setRoleMenuOpen(false);
  };

  const removeRecipientRole = (roleId: number) => {
    setDraft((prev) => ({
      ...prev,
      recipient_roles: (prev.recipient_roles ?? []).filter(
        (role) => role.id !== roleId,
      ),
    }));
  };

  const addRecipientPerson = (person: InventoryAlertRecipientPerson) => {
    setDraft((prev) => {
      const current = prev.recipient_people ?? [];
      if (current.some((item) => item.id === person.id)) return prev;
      return {
        ...prev,
        recipient_people: [...current, person],
      };
    });
    setPersonMenuOpen(false);
  };

  const removeRecipientPerson = (userId: number) => {
    setDraft((prev) => ({
      ...prev,
      recipient_people: (prev.recipient_people ?? []).filter(
        (person) => person.id !== userId,
      ),
    }));
  };

  const setDailySummary = (patch: Partial<InventoryAlertDailySummary>) => {
    setDraft((prev) => ({
      ...prev,
      daily_summary: {
        ...(prev.daily_summary ?? DEFAULT_DAILY_SUMMARY),
        ...patch,
      },
    }));
  };

  const resetNewOverride = () => {
    setNewOverride({
      productId: "",
      productName: "",
      productSku: null,
      productImage: null,
      warehouseId: "all",
      level: "20",
    });
    setProductSearch("");
    setProductPickerOpen(false);
  };

  const addOverride = () => {
    const productId = Number(newOverride.productId);
    const level = Number(newOverride.level);
    if (!Number.isFinite(productId) || productId <= 0) {
      toast.error("Pick a product");
      return;
    }
    if (!Number.isFinite(level) || level < 0) {
      toast.error("Enter a valid level");
      return;
    }
    const warehouse =
      newOverride.warehouseId === "all"
        ? null
        : warehouses.find((w) => String(w.id) === newOverride.warehouseId) ??
          null;
    const next: InventoryAlertOverride = {
      product: {
        id: productId,
        name: newOverride.productName.trim() || `Product #${productId}`,
        sku: newOverride.productSku || null,
        image_url: newOverride.productImage || null,
      },
      warehouse: warehouse
        ? { id: Number(warehouse.id), name: warehouse.name }
        : null,
      level,
    };
    setDraft((prev) => ({
      ...prev,
      overrides: [...prev.overrides, next],
    }));
    setAddingOverride(false);
    resetNewOverride();
  };

  const buildPayload = (): UpdateInventoryAlertSettingsBody => {
    const body: UpdateInventoryAlertSettingsBody = {};

    const changedCategories = draft.category_levels.filter((row) => {
      const original = baseline.category_levels.find(
        (item) => item.category_id === row.category_id,
      );
      return !original || original.level !== row.level;
    });
    if (changedCategories.length > 0) {
      body.category_levels = changedCategories.map((row) => ({
        category_id: row.category_id,
        level: row.level,
      }));
    }

    if (JSON.stringify(draft.overrides) !== JSON.stringify(baseline.overrides)) {
      body.overrides = draft.overrides.map((row) => ({
        product_id: row.product.id,
        warehouse_id: row.warehouse?.id ?? null,
        level: row.level,
      }));
    }

    const channelPatch: Partial<InventoryAlertChannels> = {};
    (["dashboard", "email", "sms"] as const).forEach((key) => {
      if (draft.channels[key] !== baseline.channels[key]) {
        channelPatch[key] = draft.channels[key];
      }
    });
    if (Object.keys(channelPatch).length > 0) {
      body.channels = channelPatch;
    }

    const draftRoleIds = (draft.recipient_roles ?? []).map((role) => role.id);
    const baselineRoleIds = (baseline.recipient_roles ?? []).map(
      (role) => role.id,
    );
    const draftUserIds = (draft.recipient_people ?? []).map(
      (person) => person.id,
    );
    const baselineUserIds = (baseline.recipient_people ?? []).map(
      (person) => person.id,
    );
    if (
      JSON.stringify(draftRoleIds) !== JSON.stringify(baselineRoleIds) ||
      JSON.stringify(draftUserIds) !== JSON.stringify(baselineUserIds)
    ) {
      body.recipients = {
        role_ids: draftRoleIds,
        user_ids: draftUserIds,
      };
    }

    const draftSummary = draft.daily_summary ?? DEFAULT_DAILY_SUMMARY;
    const baselineSummary = baseline.daily_summary ?? DEFAULT_DAILY_SUMMARY;
    if (
      draftSummary.enabled !== baselineSummary.enabled ||
      draftSummary.time !== baselineSummary.time
    ) {
      body.daily_summary = {
        enabled: draftSummary.enabled,
        time: draftSummary.time,
      };
    }

    return body;
  };

  const handleSave = async () => {
    const body = buildPayload();
    if (
      !body.category_levels &&
      !body.overrides &&
      !body.channels &&
      !body.recipients &&
      !body.daily_summary
    ) {
      onClose();
      return;
    }
    setSaving(true);
    try {
      const { data } = await api.put<InventoryAlertSettingsResponse>(
        INVENTORY_API.alertSettings,
        body,
      );
      const payload = data?.data as InventoryAlertSettings & {
        recipient_role_ids?: unknown;
        roles?: unknown;
      };
      if (payload) {
        const nextRoles = normalizeRecipientRoles(
          payload.recipients?.roles ??
            payload.recipients?.role_ids ??
            payload.recipient_roles ??
            payload.recipient_role_ids ??
            payload.roles,
        );
        const nextPeople = normalizeRecipientPeople(
          payload.recipients?.people ??
            payload.recipients?.users ??
            payload.recipients?.user_ids ??
            payload.recipient_people,
        );
        const nextSummary: InventoryAlertDailySummary = payload.daily_summary
          ? {
              enabled: Boolean(payload.daily_summary.enabled),
              time: normalizeSummaryTime(payload.daily_summary.time),
            }
          : draft.daily_summary ?? { ...DEFAULT_DAILY_SUMMARY };
        const next: InventoryAlertSettings = {
          category_levels: payload.category_levels ?? draft.category_levels,
          default_level: Number(payload.default_level) || draft.default_level,
          overrides: payload.overrides ?? draft.overrides,
          channels: {
            dashboard: Boolean(
              payload.channels?.dashboard ?? draft.channels.dashboard,
            ),
            email: Boolean(payload.channels?.email ?? draft.channels.email),
            sms: Boolean(payload.channels?.sms ?? draft.channels.sms),
          },
          recipient_roles: payload.recipients
            ? nextRoles
            : nextRoles.length > 0
              ? nextRoles
              : draft.recipient_roles ?? [],
          recipient_people: payload.recipients
            ? nextPeople
            : nextPeople.length > 0
              ? nextPeople
              : draft.recipient_people ?? [],
          daily_summary: nextSummary,
        };
        setBaseline(cloneSettings(next));
        setDraft(cloneSettings(next));
      } else {
        setBaseline(cloneSettings(draft));
      }
      toast.success("Alert settings saved");
      onClose();
    } catch (error) {
      console.error("Alert settings save error:", error);
      toast.error("Could not save alert settings");
    } finally {
      setSaving(false);
    }
  };

  const warehouseCount = warehouses.length || 3;

  return (
    <Dialog open={open} onOpenChange={(isOpen) => !isOpen && onClose()}>
      <DialogContent
        showCloseButton={false}
        className="flex max-h-[92vh] w-[95vw] max-w-[560px] flex-col gap-0 overflow-hidden rounded-2xl border-[#E4E6EB] p-0 sm:max-w-[560px]"
      >
        <DialogHeader className="relative border-b border-[#EAECF0] px-5 py-5 sm:px-6">
          <DialogTitle className="text-[18px] font-semibold tracking-tight text-[#101828]">
            Alert settings
          </DialogTitle>
          <p className="mt-0.5 text-[13px] text-[#667085]">
            When to warn, and who gets told
          </p>
          <button
            type="button"
            onClick={onClose}
            className="absolute top-5 right-5 flex size-8 items-center justify-center rounded-lg text-[#667085] hover:bg-[#F2F4F7]"
            aria-label="Close"
          >
            <X className="size-4" />
          </button>
        </DialogHeader>

        <div className="min-h-0 flex-1 space-y-6 overflow-y-auto px-5 py-5 sm:px-6">
          {loading ? (
            <div className="flex items-center gap-2 py-12 text-sm text-[#667085]">
              <Loader2 className="size-4 animate-spin" />
              Loading settings…
            </div>
          ) : (
            <>
              <section>
                <p className="text-[14px] font-semibold text-[#101828]">
                  Low stock level by category
                </p>
                <p className="mt-1 text-[13px] text-[#667085]">
                  Alert when a warehouse has fewer units than this. Products can
                  override it.
                </p>
                <div className="mt-3 divide-y divide-[#EAECF0] border-y border-[#EAECF0]">
                  {draft.category_levels.length === 0 ? (
                    <p className="py-4 text-[13px] text-[#667085]">
                      No categories returned.
                    </p>
                  ) : (
                    draft.category_levels.map((row) => (
                      <div
                        key={row.category_id}
                        className="flex items-center justify-between gap-3 py-3"
                      >
                        <p className="min-w-0 truncate text-[14px] text-[#101828]">
                          {row.name}
                        </p>
                        <UnitsField
                          value={row.level}
                          onChange={(raw) =>
                            setCategoryLevel(row.category_id, raw)
                          }
                        />
                      </div>
                    ))
                  )}
                </div>
              </section>

              <section>
                <div className="flex items-center justify-between gap-3">
                  <p className="text-[14px] font-semibold text-[#101828]">
                    Product overrides
                  </p>
                  <button
                    type="button"
                    className="text-[13px] font-medium text-primary hover:underline"
                    onClick={() => setAddingOverride((v) => !v)}
                  >
                    + Add override
                  </button>
                </div>

                {addingOverride ? (
                  <div className="mt-3 space-y-3 rounded-xl border border-[#E4E6EB] p-3">
                    <div className="space-y-1.5">
                      <p className="text-[13px] font-medium text-[#344054]">
                        Product
                      </p>
                      <Popover
                        open={productPickerOpen}
                        onOpenChange={setProductPickerOpen}
                      >
                        <PopoverTrigger asChild>
                          <Button
                            type="button"
                            variant="outline"
                            role="combobox"
                            aria-expanded={productPickerOpen}
                            className={cn(
                              "h-10 w-full justify-between rounded-lg border-[#E4E6EB] px-3 font-normal",
                              !newOverride.productId && "text-[#667085]",
                            )}
                          >
                            <span className="truncate">
                              {newOverride.productName || "Search product…"}
                            </span>
                            <ChevronsUpDown className="ml-2 size-4 shrink-0 opacity-50" />
                          </Button>
                        </PopoverTrigger>
                        <PopoverContent
                          className="w-(--radix-popover-trigger-width) p-0"
                          align="start"
                        >
                          <Command shouldFilter={false}>
                            <CommandInput
                              placeholder="Search by name or SKU…"
                              value={productSearch}
                              onValueChange={setProductSearch}
                              className="h-9"
                            />
                            <CommandList>
                              {loadingProducts ? (
                                <div className="flex items-center justify-center gap-2 py-6 text-[13px] text-[#667085]">
                                  <Loader2 className="size-4 animate-spin" />
                                  Loading products…
                                </div>
                              ) : (
                                <>
                                  <CommandEmpty>No products found.</CommandEmpty>
                                  <CommandGroup>
                                    {products.map((product) => {
                                      const id = String(product.id);
                                      const selected =
                                        newOverride.productId === id;
                                      return (
                                        <CommandItem
                                          key={id}
                                          value={`${product.name} ${product.sku ?? ""} ${id}`}
                                          onSelect={() => {
                                            setNewOverride((prev) => ({
                                              ...prev,
                                              productId: id,
                                              productName: product.name,
                                              productSku: product.sku ?? null,
                                              productImage:
                                                product.imageUrl || null,
                                            }));
                                            setProductPickerOpen(false);
                                          }}
                                        >
                                          <div className="flex min-w-0 flex-1 items-center gap-2">
                                            <div className="relative size-8 shrink-0 overflow-hidden rounded-md bg-[#F2F4F7]">
                                              {product.imageUrl ? (
                                                <Image
                                                  src={product.imageUrl}
                                                  alt=""
                                                  fill
                                                  className="object-cover"
                                                  unoptimized
                                                />
                                              ) : (
                                                <span className="flex size-full items-center justify-center text-[#98A2B3]">
                                                  <Package className="size-3.5" />
                                                </span>
                                              )}
                                            </div>
                                            <div className="min-w-0">
                                              <p className="truncate text-[13px] font-medium text-[#101828]">
                                                {product.name}
                                              </p>
                                              <p className="truncate text-[11px] text-[#98A2B3]">
                                                {product.sku || `ID ${id}`}
                                              </p>
                                            </div>
                                          </div>
                                          <Check
                                            className={cn(
                                              "ml-2 size-4 shrink-0",
                                              selected
                                                ? "opacity-100"
                                                : "opacity-0",
                                            )}
                                          />
                                        </CommandItem>
                                      );
                                    })}
                                  </CommandGroup>
                                </>
                              )}
                            </CommandList>
                          </Command>
                        </PopoverContent>
                      </Popover>
                    </div>
                    <Select
                      value={newOverride.warehouseId}
                      onValueChange={(value) =>
                        setNewOverride((prev) => ({
                          ...prev,
                          warehouseId: value,
                        }))
                      }
                    >
                      <SelectTrigger className="h-9 rounded-lg border-[#E4E6EB] text-[13px]">
                        <SelectValue placeholder="Warehouse" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="all">All warehouses</SelectItem>
                        {warehouses.map((wh) => (
                          <SelectItem key={wh.id} value={String(wh.id)}>
                            {wh.name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <div className="flex items-center justify-between gap-2">
                      <UnitsField
                        value={Number(newOverride.level) || 0}
                        onChange={(raw) =>
                          setNewOverride((prev) => ({ ...prev, level: raw }))
                        }
                      />
                      <div className="flex gap-2">
                        <Button
                          type="button"
                          variant="outline"
                          className="h-9 rounded-lg"
                          onClick={() => {
                            setAddingOverride(false);
                            resetNewOverride();
                          }}
                        >
                          Cancel
                        </Button>
                        <Button
                          type="button"
                          className="h-9 rounded-lg bg-primary text-white hover:bg-primary/90"
                          onClick={addOverride}
                        >
                          Add
                        </Button>
                      </div>
                    </div>
                  </div>
                ) : null}

                <div className="mt-3 space-y-2">
                  {draft.overrides.length === 0 && !addingOverride ? (
                    <p className="text-[13px] text-[#667085]">No overrides yet.</p>
                  ) : (
                    draft.overrides.map((row, index) => (
                      <div
                        key={`${row.product.id}-${row.warehouse?.id ?? "all"}-${index}`}
                        className="flex items-center gap-3 rounded-xl border border-[#E4E6EB] px-3 py-3"
                      >
                        <div className="relative size-10 shrink-0 overflow-hidden rounded-lg bg-[#F2F4F7]">
                          {row.product.image_url ? (
                            <Image
                              src={row.product.image_url}
                              alt=""
                              fill
                              className="object-cover"
                              unoptimized
                            />
                          ) : (
                            <span className="flex size-full items-center justify-center text-[#98A2B3]">
                              <Package className="size-4" />
                            </span>
                          )}
                        </div>
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-[14px] font-medium text-[#101828]">
                            {row.product.name}
                          </p>
                          <p className="text-[12px] text-[#667085]">
                            {row.warehouse
                              ? `${row.warehouse.name} only`
                              : "All warehouses"}
                          </p>
                        </div>
                        <UnitsField
                          value={row.level}
                          onChange={(raw) => setOverrideLevel(index, raw)}
                        />
                        <button
                          type="button"
                          aria-label="Remove override"
                          className="flex size-8 shrink-0 items-center justify-center rounded-lg text-[#98A2B3] hover:bg-[#F2F4F7] hover:text-[#B42318]"
                          onClick={() => removeOverride(index)}
                        >
                          <X className="size-4" />
                        </button>
                      </div>
                    ))
                  )}
                </div>
              </section>

              <section className="grid gap-6 sm:grid-cols-2">
                <div>
                  <p className="text-[14px] font-semibold text-[#101828]">
                    Who gets alerts
                  </p>
                  <div className="mt-3 flex flex-wrap gap-2">
                    {recipientRoles.map((role) => (
                      <span
                        key={`role-${role.id}`}
                        className="inline-flex items-center gap-1 rounded-full border border-[#B2CCFF] bg-[#EEF4FF] px-3 py-1.5 text-[12px] font-medium text-primary"
                      >
                        {role.name}
                        <button
                          type="button"
                          aria-label={`Remove ${role.name}`}
                          className="rounded-full p-0.5 text-primary/70 hover:bg-primary/10 hover:text-primary"
                          onClick={() => removeRecipientRole(role.id)}
                        >
                          <X className="size-3" />
                        </button>
                      </span>
                    ))}
                    {recipientPeople.map((person) => (
                      <span
                        key={`user-${person.id}`}
                        className="inline-flex items-center gap-1 rounded-full border border-[#D0D5DD] bg-[#F9FAFB] px-3 py-1.5 text-[12px] font-medium text-[#344054]"
                      >
                        {person.name}
                        <button
                          type="button"
                          aria-label={`Remove ${person.name}`}
                          className="rounded-full p-0.5 text-[#667085] hover:bg-[#EAECF0] hover:text-[#101828]"
                          onClick={() => removeRecipientPerson(person.id)}
                        >
                          <X className="size-3" />
                        </button>
                      </span>
                    ))}
                    <DropdownMenu
                      open={roleMenuOpen}
                      onOpenChange={setRoleMenuOpen}
                    >
                      <DropdownMenuTrigger asChild>
                        <button
                          type="button"
                          className="inline-flex items-center gap-1 rounded-full border border-dashed border-[#D0D5DD] bg-white px-3 py-1.5 text-[12px] font-medium text-[#667085] hover:border-primary hover:text-primary"
                        >
                          <Plus className="size-3.5" />
                          Role
                        </button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent
                        align="start"
                        className="max-h-64 w-56 overflow-y-auto"
                      >
                        {availableRoles.length === 0 ? (
                          <div className="px-2 py-3 text-[12px] text-[#667085]">
                            {roles.length === 0
                              ? "No roles loaded"
                              : "All roles already added"}
                          </div>
                        ) : (
                          availableRoles.map((role) => (
                            <DropdownMenuItem
                              key={role.id}
                              className="cursor-pointer text-[13px]"
                              onSelect={() =>
                                addRecipientRole(role.id, role.name)
                              }
                            >
                              {role.name}
                            </DropdownMenuItem>
                          ))
                        )}
                      </DropdownMenuContent>
                    </DropdownMenu>
                    <DropdownMenu
                      open={personMenuOpen}
                      onOpenChange={setPersonMenuOpen}
                    >
                      <DropdownMenuTrigger asChild>
                        <button
                          type="button"
                          className="inline-flex items-center gap-1 rounded-full border border-dashed border-[#D0D5DD] bg-white px-3 py-1.5 text-[12px] font-medium text-[#667085] hover:border-primary hover:text-primary"
                        >
                          <Plus className="size-3.5" />
                          Person
                        </button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent
                        align="start"
                        className="max-h-64 w-60 overflow-y-auto"
                      >
                        {availablePeople.length === 0 ? (
                          <div className="px-2 py-3 text-[12px] text-[#667085]">
                            {adminUsers.length === 0
                              ? "No admins loaded"
                              : "All admins already added"}
                          </div>
                        ) : (
                          availablePeople.map((person) => (
                            <DropdownMenuItem
                              key={person.id}
                              className="cursor-pointer text-[13px]"
                              onSelect={() => addRecipientPerson(person)}
                            >
                              <div className="min-w-0">
                                <p className="truncate font-medium text-[#101828]">
                                  {person.name}
                                </p>
                                {person.email ? (
                                  <p className="truncate text-[11px] text-[#667085]">
                                    {person.email}
                                  </p>
                                ) : null}
                              </div>
                            </DropdownMenuItem>
                          ))
                        )}
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </div>
                </div>

                <div>
                  <p className="text-[14px] font-semibold text-[#101828]">How</p>
                  <div className="mt-3 space-y-3">
                    <label className="flex items-center justify-between gap-3 text-[13px] text-[#344054]">
                      In the dashboard
                      <Switch
                        checked={draft.channels.dashboard}
                        onCheckedChange={(checked) =>
                          setChannel("dashboard", checked)
                        }
                      />
                    </label>
                    <label className="flex items-center justify-between gap-3 text-[13px] text-[#344054]">
                      Email
                      <Switch
                        checked={draft.channels.email}
                        onCheckedChange={(checked) =>
                          setChannel("email", checked)
                        }
                      />
                    </label>
                    <label className="flex items-center justify-between gap-3 text-[13px] text-[#344054]">
                      SMS for out of stock only
                      <Switch
                        checked={draft.channels.sms}
                        onCheckedChange={(checked) => setChannel("sms", checked)}
                      />
                    </label>
                  </div>
                </div>
              </section>

              <section>
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="text-[14px] font-semibold text-[#101828]">
                      Daily summary
                    </p>
                    <p className="mt-1 text-[13px] text-[#667085]">
                      One email with every alert, instead of one per product
                    </p>
                  </div>
                  <Switch
                    checked={dailySummary.enabled}
                    onCheckedChange={(enabled) => setDailySummary({ enabled })}
                  />
                </div>
                <div
                  className={cn("mt-3", !dailySummary.enabled && "opacity-50")}
                >
                  <Select
                    value={dailySummary.time}
                    onValueChange={(time) => setDailySummary({ time })}
                    disabled={!dailySummary.enabled}
                  >
                    <SelectTrigger className="h-10 w-[140px] rounded-lg border-[#E4E6EB] text-[13px]">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {summaryTimeOptions.map((option) => (
                        <SelectItem key={option.value} value={option.value}>
                          {option.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </section>
            </>
          )}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#EAECF0] px-5 py-4 sm:px-6">
          <p className="text-[12px] text-[#667085]">
            Changes apply to all {warehouseCount} warehouses.
          </p>
          <div className="flex items-center gap-2">
            <Button
              type="button"
              variant="outline"
              className="h-10 rounded-lg border-[#D0D5DD] px-4 text-[13px] font-medium text-[#344054]"
              onClick={onClose}
              disabled={saving}
            >
              Cancel
            </Button>
            <Button
              type="button"
              className="h-10 rounded-lg bg-primary px-4 text-[13px] font-medium text-white hover:bg-primary/90"
              disabled={saving}
              onClick={() => void handleSave()}
            >
              {saving ? (
                <>
                  <Loader2 className="size-4 animate-spin" />
                  Saving…
                </>
              ) : (
                "Save settings"
              )}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
