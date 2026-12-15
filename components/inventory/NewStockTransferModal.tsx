"use client";

import * as React from "react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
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
import {
  ArrowLeftRight,
  Check,
  ChevronsUpDown,
  Loader2,
  Plus,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { useInventoryStore } from "@/store/useInventoryStore";
import api from "@/lib/api";
import { INVENTORY_API, warehouseProductsPath } from "@/data/inventory";
import { TRANSFER_REASONS } from "./inventoryView";
import { cn } from "@/lib/utils";
import { toastApiError } from "@/lib/apiError";

type Line = { product_id: string; quantity: number };

type WarehouseProductRow = {
  id: number;
  name: string;
  sku?: string | null;
  quantity: number;
  held_for_orders: number;
};

type WarehouseProductsResponse = {
  status?: string;
  data?: {
    products?: Array<{
      id?: number | string;
      product_id?: number | string;
      name?: string | null;
      product_name?: string | null;
      sku?: string | null;
      quantity?: number | string | null;
      held_for_orders?: number | string | null;
    }>;
  };
};

type TransferDistanceResponse = {
  status?: string;
  data?: {
    distance_km?: number | null;
    duration_minutes?: number | null;
  } | null;
};

function aggregateWarehouseProducts(
  payload: WarehouseProductsResponse | undefined,
): WarehouseProductRow[] {
  const rows = payload?.data?.products;
  if (!Array.isArray(rows)) return [];
  const byId = new Map<number, WarehouseProductRow>();
  for (const raw of rows) {
    const id = Number(raw?.id ?? raw?.product_id);
    if (!Number.isFinite(id) || id <= 0) continue;
    const qty = Number(raw?.quantity ?? 0);
    const safeQty = Number.isFinite(qty) ? qty : 0;
    const held = Number(raw?.held_for_orders ?? 0);
    const safeHeld = Number.isFinite(held) ? held : 0;
    const existing = byId.get(id);
    if (existing) {
      existing.quantity += safeQty;
      if (safeHeld > existing.held_for_orders) {
        existing.held_for_orders = safeHeld;
      }
      if (!existing.sku && typeof raw?.sku === "string" && raw.sku.trim()) {
        existing.sku = raw.sku.trim();
      }
    } else {
      const name = String(
        raw?.name ?? raw?.product_name ?? `Product #${id}`,
      ).trim();
      byId.set(id, {
        id,
        name: name || `Product #${id}`,
        sku: typeof raw?.sku === "string" && raw.sku.trim() ? raw.sku.trim() : null,
        quantity: safeQty,
        held_for_orders: safeHeld,
      });
    }
  }
  return Array.from(byId.values());
}

function formatRoadDuration(
  durationMinutes: number | null | undefined,
  distanceKm?: number | null,
): string | null {
  if (typeof durationMinutes !== "number" || !Number.isFinite(durationMinutes)) {
    return null;
  }
  const mins = Math.max(1, Math.round(durationMinutes));
  let label: string;
  if (mins < 60) {
    label = `about ${mins} min by road`;
  } else {
    const hours = Math.floor(mins / 60);
    const rem = mins % 60;
    if (rem === 0) {
      label = `about ${hours} ${hours === 1 ? "hour" : "hours"} by road`;
    } else {
      label = `about ${hours}h ${rem}m by road`;
    }
  }
  if (typeof distanceKm === "number" && Number.isFinite(distanceKm)) {
    return `${label} (${distanceKm.toFixed(1)} km)`;
  }
  return label;
}

type ProductComboboxProps = {
  value: string;
  selectedProduct?: WarehouseProductRow;
  products: WarehouseProductRow[];
  loading: boolean;
  disabled: boolean;
  onSelect: (product: WarehouseProductRow) => void;
};

function ProductCombobox({
  value,
  selectedProduct,
  products,
  loading,
  disabled,
  onSelect,
}: ProductComboboxProps) {
  const [open, setOpen] = React.useState(false);
  const [query, setQuery] = React.useState("");

  React.useEffect(() => {
    if (!open) setQuery("");
  }, [open]);

  const items = React.useMemo(() => {
    const trimmed = query.trim().toLowerCase();
    if (!trimmed) return products;
    return products.filter(
      (p) =>
        p.name.toLowerCase().includes(trimmed) ||
        (p.sku ? p.sku.toLowerCase().includes(trimmed) : false),
    );
  }, [query, products]);

  return (
    <Popover open={open} onOpenChange={setOpen} modal>
      <PopoverTrigger asChild>
        <Button
          type="button"
          variant="outline"
          role="combobox"
          aria-expanded={open}
          disabled={disabled}
          className={cn(
            "h-9 w-full justify-between rounded-lg border-[#EAECF0] px-3 font-normal",
            !selectedProduct && "text-[#667085]",
          )}
        >
          <span className="truncate">
            {selectedProduct
              ? selectedProduct.name
              : loading
                ? "Loading..."
                : "Choose product"}
          </span>
          <ChevronsUpDown className="ml-2 size-4 shrink-0 opacity-50" />
        </Button>
      </PopoverTrigger>
      <PopoverContent
        className="pointer-events-auto w-(--radix-popover-trigger-width) min-w-[260px] p-0"
        align="start"
      >
        <Command shouldFilter={false}>
          <CommandInput
            placeholder="Search by name or SKU..."
            value={query}
            onValueChange={setQuery}
            className="h-9"
          />
          <CommandList onWheel={(e) => e.stopPropagation()}>
            {loading ? (
              <div className="flex items-center justify-center gap-2 py-6 text-[13px] text-[#667085]">
                <Loader2 className="size-4 animate-spin" />
                Loading products...
              </div>
            ) : (
              <>
                <CommandEmpty>No products found.</CommandEmpty>
                <CommandGroup>
                  {items.map((p) => {
                    const id = String(p.id);
                    const isSelected = value === id;
                    return (
                      <CommandItem
                        key={id}
                        value={`${p.name} ${p.sku ?? ""} ${id}`}
                        onSelect={() => {
                          onSelect(p);
                          setOpen(false);
                        }}
                      >
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-[13px] font-medium text-[#101828]">
                            {p.name}
                          </p>
                          <p className="truncate text-[11px] text-[#98A2B3]">
                            {[p.sku, `${p.quantity} available`]
                              .filter(Boolean)
                              .join(" · ")}
                          </p>
                        </div>
                        <Check
                          className={cn(
                            "ml-2 size-4 shrink-0",
                            isSelected ? "opacity-100" : "opacity-0",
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
  );
}

type NewStockTransferModalProps = {
  isOpen: boolean;
  onClose: () => void;
  onSuccess?: () => void;
};

export function NewStockTransferModal({
  isOpen,
  onClose,
  onSuccess,
}: NewStockTransferModalProps) {
  const { warehouses, fetchWarehouses } = useInventoryStore();
  const [fromId, setFromId] = React.useState("");
  const [toId, setToId] = React.useState("");
  const [reason, setReason] = React.useState("");
  const [truck, setTruck] = React.useState("");
  const [note, setNote] = React.useState("");
  const [lines, setLines] = React.useState<Line[]>([{ product_id: "", quantity: 1 }]);
  const [fromProducts, setFromProducts] = React.useState<WarehouseProductRow[]>([]);
  const [toProductsMap, setToProductsMap] = React.useState<
    Record<string, WarehouseProductRow>
  >({});
  const [loadingFromProducts, setLoadingFromProducts] = React.useState(false);
  const [routeDistance, setRouteDistance] = React.useState<{
    durationMinutes: number | null;
    distanceKm: number | null;
  } | null>(null);
  const [saving, setSaving] = React.useState(false);

  const fromProductsMap = React.useMemo(
    () =>
      Object.fromEntries(fromProducts.map((item) => [String(item.id), item])),
    [fromProducts],
  );

  React.useEffect(() => {
    if (isOpen) fetchWarehouses({ per_page: 100 });
  }, [isOpen, fetchWarehouses]);

  React.useEffect(() => {
    if (!isOpen || !fromId) {
      setFromProducts([]);
      return;
    }
    let cancelled = false;
    setLoadingFromProducts(true);
    api
      .get<WarehouseProductsResponse>(warehouseProductsPath(fromId))
      .then((res) => {
        if (!cancelled) {
          setFromProducts(aggregateWarehouseProducts(res.data));
        }
      })
      .catch(() => {
        if (!cancelled) setFromProducts([]);
      })
      .finally(() => {
        if (!cancelled) setLoadingFromProducts(false);
      });
    return () => {
      cancelled = true;
    };
  }, [isOpen, fromId]);

  React.useEffect(() => {
    if (!isOpen || !toId) {
      setToProductsMap({});
      return;
    }
    let cancelled = false;
    api
      .get<WarehouseProductsResponse>(warehouseProductsPath(toId))
      .then((res) => {
        if (cancelled) return;
        const aggregated = aggregateWarehouseProducts(res.data);
        setToProductsMap(
          Object.fromEntries(aggregated.map((item) => [String(item.id), item])),
        );
      })
      .catch(() => {
        if (!cancelled) setToProductsMap({});
      });
    return () => {
      cancelled = true;
    };
  }, [isOpen, toId]);

  React.useEffect(() => {
    if (!isOpen || !fromId || !toId || fromId === toId) {
      setRouteDistance(null);
      return;
    }
    let cancelled = false;
    api
      .get<TransferDistanceResponse>(INVENTORY_API.transferDistance, {
        params: {
          from_warehouse_id: Number(fromId),
          to_warehouse_id: Number(toId),
        },
      })
      .then((res) => {
        if (cancelled) return;
        const payload = res.data?.data;
        if (!payload || payload.duration_minutes == null) {
          setRouteDistance(null);
          return;
        }
        setRouteDistance({
          durationMinutes: payload.duration_minutes,
          distanceKm: payload.distance_km ?? null,
        });
      })
      .catch(() => {
        if (!cancelled) setRouteDistance(null);
      });
    return () => {
      cancelled = true;
    };
  }, [isOpen, fromId, toId]);

  React.useEffect(() => {
    if (isOpen) return;
    setFromId("");
    setToId("");
    setReason("");
    setTruck("");
    setNote("");
    setLines([{ product_id: "", quantity: 1 }]);
    setFromProducts([]);
    setToProductsMap({});
    setRouteDistance(null);
  }, [isOpen]);

  const handleFromChange = (nextFrom: string) => {
    setFromId(nextFrom);
    if (toId === nextFrom) setToId("");
    setLines([{ product_id: "", quantity: 1 }]);
  };

  const swapWarehouses = () => {
    const nextFrom = toId;
    const nextTo = fromId;
    setFromId(nextFrom);
    setToId(nextTo);
    setLines([{ product_id: "", quantity: 1 }]);
  };

  const units = lines.reduce((sum, line) => sum + (Number(line.quantity) || 0), 0);
  const productCount = lines.filter((l) => l.product_id).length;

  const submit = async () => {
    if (!fromId || !toId) {
      toast.error("Choose both warehouses");
      return;
    }
    if (fromId === toId) {
      toast.error("Source and destination must be different");
      return;
    }
    if (!reason) {
      toast.error("Please choose a reason");
      return;
    }
    const sanitized = lines
      .filter((item) => item.product_id && item.quantity > 0)
      .map((item) => ({
        productId: Number(item.product_id),
        qty: item.quantity,
        product_id: Number(item.product_id),
        quantity: item.quantity,
      }));
    if (sanitized.length === 0) {
      toast.error("Please add at least one product");
      return;
    }
    const overLimit = lines.find((item) => {
      if (!item.product_id) return false;
      const available = fromProductsMap[item.product_id]?.quantity ?? 0;
      return item.quantity > available;
    });
    if (overLimit) {
      const prod = fromProductsMap[overLimit.product_id];
      toast.error(
        `You can send at most ${prod?.quantity ?? 0} of ${prod?.name ?? "this product"}`,
      );
      return;
    }
    setSaving(true);
    try {
      const composedNote = [reason, truck && `Truck ${truck}`, note.trim()]
        .filter(Boolean)
        .join(" · ");
      const { data } = await api.post<{ status?: string; message?: string }>(
        INVENTORY_API.transfer,
        {
          source_warehouse_id: Number(fromId),
          destination_warehouse_id: Number(toId),
          note: composedNote || undefined,
          items: sanitized,
        },
      );
      if (data?.status !== "success") {
        toastApiError(data, "Failed to initiate transfer");
        return;
      }
      toast.success("Stock transfer requested");
      onSuccess?.();
      onClose();
    } catch (error) {
      toastApiError(error, "Failed to initiate transfer");
    } finally {
      setSaving(false);
    }
  };

  const fromName = warehouses.find((w) => String(w.id) === fromId)?.name || "source";
  const toName = warehouses.find((w) => String(w.id) === toId)?.name || "destination";

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
      <DialogContent
        className="flex max-h-[92vh] w-[95vw] max-w-[720px]! flex-col gap-0 p-0 sm:max-w-[720px]!"
        showCloseButton={false}
      >
        <DialogHeader className="relative border-b border-[#EAECF0] px-5 py-4 sm:px-6">
          <DialogTitle className="text-lg font-semibold text-[#101828]">
            Transfer stock
          </DialogTitle>
          <DialogDescription className="text-sm text-[#667085]">
            Move stock between warehouses. A manager at the sending warehouse
            approves it first.
          </DialogDescription>
          <button
            type="button"
            onClick={onClose}
            className="absolute top-4 right-4 flex size-8 items-center justify-center rounded-full bg-[#F2F4F7]"
            aria-label="Close dialog"
          >
            <X size={16} color="#344054" />
          </button>
        </DialogHeader>

        <div className="flex-1 space-y-4 overflow-y-auto px-5 py-5 sm:px-6">
          <div className="grid grid-cols-[1fr_auto_1fr] items-end gap-2">
            <label className="space-y-1.5">
              <span className="text-[13px] font-medium text-[#344054]">
                From <span className="text-[#D92D20]">*</span>
              </span>
              <Select value={fromId} onValueChange={handleFromChange}>
                <SelectTrigger className="h-10 w-full! rounded-lg border-[#EAECF0]">
                  <SelectValue placeholder="Choose a warehouse" />
                </SelectTrigger>
                <SelectContent>
                  {warehouses.map((w) => (
                    <SelectItem key={w.id} value={String(w.id)}>
                      {w.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </label>
            <button
              type="button"
              onClick={swapWarehouses}
              className="mb-1 flex size-10 items-center justify-center rounded-lg border border-[#EAECF0] text-[#667085]"
              aria-label="Swap warehouses"
            >
              <ArrowLeftRight className="size-4" />
            </button>
            <label className="space-y-1.5">
              <span className="text-[13px] font-medium text-[#344054]">
                To <span className="text-[#D92D20]">*</span>
              </span>
              <Select value={toId} onValueChange={setToId}>
                <SelectTrigger className="h-10 w-full! rounded-lg border-[#EAECF0]">
                  <SelectValue placeholder="Choose a warehouse" />
                </SelectTrigger>
                <SelectContent>
                  {warehouses
                    .filter((w) => String(w.id) !== fromId)
                    .map((w) => (
                      <SelectItem key={w.id} value={String(w.id)}>
                        {w.name}
                      </SelectItem>
                    ))}
                </SelectContent>
              </Select>
            </label>
          </div>

          <div>
            <p className="mb-2 text-[13px] font-medium text-[#344054]">
              Products <span className="text-[#D92D20]">*</span>
            </p>
            <div className="overflow-hidden rounded-xl border border-[#EAECF0]">
              <table className="w-full text-left text-[13px]">
                <thead>
                  <tr className="border-b border-[#EAECF0] bg-[#F9FAFB] text-[12px] text-[#667085]">
                    <th className="px-3 py-2">Product</th>
                    <th className="px-3 py-2">At {fromName}</th>
                    <th className="px-3 py-2">At {toName}</th>
                    <th className="px-3 py-2">Send</th>
                    <th className="w-8" />
                  </tr>
                </thead>
                <tbody>
                  {lines.map((line, index) => {
                    const product = fromProductsMap[line.product_id];
                    const atFrom = product ? product.quantity : "-";
                    const heldAtFrom = product ? product.held_for_orders : 0;
                    const atTo =
                      product && toId
                        ? (toProductsMap[line.product_id]?.quantity ?? 0)
                        : "-";
                    const maxSend = product ? product.quantity : undefined;
                    return (
                      <tr key={index} className="border-b border-[#EAECF0] last:border-0">
                        <td className="px-3 py-2">
                          <ProductCombobox
                            value={line.product_id}
                            selectedProduct={product}
                            products={fromProducts}
                            loading={loadingFromProducts}
                            disabled={!fromId}
                            onSelect={(chosen) => {
                              const id = String(chosen.id);
                              setLines((prev) =>
                                prev.map((row, i) =>
                                  i === index
                                    ? {
                                        ...row,
                                        product_id: id,
                                        quantity:
                                          chosen.quantity > 0
                                            ? Math.min(
                                                Math.max(1, row.quantity || 1),
                                                chosen.quantity,
                                              )
                                            : 0,
                                      }
                                    : row,
                                ),
                              );
                            }}
                          />
                          {product?.sku ? (
                            <p className="mt-0.5 text-[11px] text-[#98A2B3]">
                              {product.sku}
                            </p>
                          ) : null}
                        </td>
                        <td className="px-3 py-2 font-medium text-[#101828]">
                          {atFrom}
                          {heldAtFrom > 0 ? (
                            <p className="text-[11px] font-normal text-[#98A2B3]">
                              {heldAtFrom} held for orders
                            </p>
                          ) : null}
                        </td>
                        <td
                          className={cn(
                            "px-3 py-2 font-medium",
                            typeof atTo === "number" && atTo <= 0
                              ? "text-[#B42318]"
                              : "text-[#B54708]",
                          )}
                        >
                          {atTo}
                        </td>
                        <td className="px-3 py-2">
                          <Input
                            type="number"
                            min={1}
                            max={maxSend}
                            value={line.quantity}
                            onChange={(e) => {
                              const raw = Number(e.target.value) || 0;
                              const nextQty =
                                typeof maxSend === "number" && raw > maxSend
                                  ? maxSend
                                  : raw;
                              setLines((prev) =>
                                prev.map((row, i) =>
                                  i === index
                                    ? {
                                        ...row,
                                        quantity: nextQty,
                                      }
                                    : row,
                                ),
                              );
                            }}
                            className="h-9 w-20 rounded-lg border-[#EAECF0]"
                          />
                        </td>
                        <td className="px-1">
                          <button
                            type="button"
                            className="text-[#98A2B3]"
                            onClick={() =>
                              setLines((prev) =>
                                prev.length === 1
                                  ? [{ product_id: "", quantity: 1 }]
                                  : prev.filter((_, i) => i !== index),
                              )
                            }
                          >
                            <X className="size-4" />
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            <button
              type="button"
              className="mt-2 inline-flex items-center gap-1 text-sm font-medium text-primary"
              onClick={() =>
                setLines((prev) => [...prev, { product_id: "", quantity: 1 }])
              }
              disabled={!fromId}
            >
              <Plus className="size-4" />
              Add product
            </button>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <label className="space-y-1.5">
              <span className="text-[13px] font-medium text-[#344054]">
                Reason <span className="text-[#D92D20]">*</span>
              </span>
              <Select value={reason} onValueChange={setReason}>
                <SelectTrigger className="h-10 w-full! rounded-lg border-[#EAECF0]">
                  <SelectValue placeholder="Choose reason" />
                </SelectTrigger>
                <SelectContent>
                  {TRANSFER_REASONS.map((item) => (
                    <SelectItem key={item} value={item}>
                      {item}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </label>
            <label className="space-y-1.5">
              <span className="text-[13px] font-medium text-[#344054]">
                Truck or bike (optional)
              </span>
              <Input
                placeholder="Enter truck or bike"
                value={truck}
                onChange={(e) => setTruck(e.target.value)}
                className="h-10 rounded-lg border-[#EAECF0]"
              />
            </label>
          </div>

          <label className="block space-y-1.5">
            <span className="text-[13px] font-medium text-[#344054]">
              Note for the receiving team (optional)
            </span>
            <Textarea
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Write note for the receiving team"
              className="min-h-20 rounded-lg border-[#EAECF0]"
            />
          </label>
        </div>

        <div className="flex flex-col gap-2 border-t border-[#EAECF0] px-5 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-6">
          <p className="text-sm text-[#667085]">
            {(() => {
              const roadLabel = formatRoadDuration(
                routeDistance?.durationMinutes,
                routeDistance?.distanceKm,
              );
              const base = `${units} ${units === 1 ? "unit" : "units"} · ${productCount} ${productCount === 1 ? "product" : "products"}`;
              return roadLabel ? `${base} · ${roadLabel}` : base;
            })()}
          </p>
          <div className="flex gap-2">
            <Button
              type="button"
              variant="ghost"
              className="h-10 rounded-lg"
              onClick={onClose}
            >
              Cancel
            </Button>
            <Button
              type="button"
              className="h-10 rounded-lg bg-primary text-white hover:bg-primary/90"
              disabled={saving}
              onClick={submit}
            >
              {saving ? "Requesting..." : "Request transfer"}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
