"use client";

import * as React from "react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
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
  AlertCircle,
  Check,
  ChevronsUpDown,
  Loader2,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { INVENTORY_API, warehousePath } from "@/data/inventory";
import type {
  CreateWarehouseRequest,
  WarehouseApi,
} from "@/types/InventoryTypes";
import api from "@/lib/api";
import { toastApiError } from "@/lib/apiError";
import { cn } from "@/lib/utils";
import { useInventoryStore } from "@/store/useInventoryStore";

type AddWarehouseModalProps = {
  isOpen: boolean;
  onClose: () => void;
  warehouse?: WarehouseApi | null;
  onSuccess?: () => void;
};

type ManagerOption = {
  id: number;
  name: string;
  displayName: string;
};

type FieldErrors = {
  name?: string;
  manager?: string;
  address?: string;
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function firstBagMessage(
  bag: Record<string, unknown>,
  keys: string[],
): string | undefined {
  for (const key of keys) {
    const val = bag[key];
    if (Array.isArray(val) && typeof val[0] === "string" && val[0].trim()) {
      return val[0].trim();
    }
    if (typeof val === "string" && val.trim()) {
      return val.trim();
    }
  }
  return undefined;
}

function extractFieldErrors(input: unknown): FieldErrors {
  const root = isRecord(input) ? input : null;
  const payload =
    root && isRecord(root.response) && isRecord(root.response.data)
      ? root.response.data
      : root;
  if (!payload) return {};
  const bag = isRecord(payload.errors)
    ? payload.errors
    : isRecord(payload.data)
      ? payload.data
      : null;
  if (!bag) return {};
  return {
    name: firstBagMessage(bag, ["name"]),
    manager: firstBagMessage(bag, ["manager_user_id", "manager"]),
    address: firstBagMessage(bag, ["address", "location"]),
  };
}

export function AddWarehouseModal({
  isOpen,
  onClose,
  warehouse = null,
  onSuccess,
}: AddWarehouseModalProps) {
  const isEditing = warehouse != null;
  const warehouses = useInventoryStore((s) => s.warehouses);
  const [name, setName] = React.useState("");
  const [managerUserId, setManagerUserId] = React.useState("");
  const [address, setAddress] = React.useState("");
  const [errors, setErrors] = React.useState<FieldErrors>({});
  const [isSubmitting, setIsSubmitting] = React.useState(false);
  const [managerOptions, setManagerOptions] = React.useState<ManagerOption[]>(
    [],
  );
  const [loadingManagers, setLoadingManagers] = React.useState(false);
  const [openManager, setOpenManager] = React.useState(false);

  React.useEffect(() => {
    if (!isOpen) return;
    if (warehouse) {
      setName(warehouse.name ?? "");
      const existingManagerId =
        warehouse.manager_user_id ?? warehouse.manager_user?.id ?? null;
      setManagerUserId(
        existingManagerId != null ? String(existingManagerId) : "",
      );
      setAddress(warehouse.address ?? warehouse.location ?? "");
    } else {
      setName("");
      setManagerUserId("");
      setAddress("");
    }
    setErrors({});
    setOpenManager(false);
  }, [isOpen, warehouse]);

  React.useEffect(() => {
    if (!isOpen) return;
    let cancelled = false;
    const fetchManagers = async () => {
      setLoadingManagers(true);
      try {
        const { data } = await api.get<{
          status?: string;
          code?: number;
          message?: string;
          data?: Array<
            | string
            | {
                id?: number | string | null;
                name?: string | null;
                full_name?: string | null;
                manager_code?: string | null;
                display_name?: string | null;
              }
          >;
        }>(INVENTORY_API.getWarehouseManagersList);
        if (cancelled) return;
        const list = Array.isArray(data?.data) ? data.data : [];
        const managers = list
          .map((entry): ManagerOption | null => {
            if (typeof entry === "string") return null;
            const id = Number(entry?.id);
            const mgrName = (entry?.name ?? entry?.full_name ?? "").trim();
            const displayName =
              (entry?.display_name ?? "").trim() ||
              (entry?.manager_code
                ? `${mgrName} (${String(entry.manager_code).trim()})`
                : mgrName);
            if (!Number.isFinite(id) || id <= 0 || !mgrName) return null;
            return { id, name: mgrName, displayName };
          })
          .filter((entry): entry is ManagerOption => entry !== null);
        const unique = Array.from(
          new Map(managers.map((m) => [m.id, m])).values(),
        );
        setManagerOptions(unique);
      } catch {
        if (cancelled) return;
        setManagerOptions([]);
      } finally {
        if (cancelled) return;
        setLoadingManagers(false);
      }
    };
    void fetchManagers();
    return () => {
      cancelled = true;
    };
  }, [isOpen]);

  const validate = (): FieldErrors => {
    const next: FieldErrors = {};
    const trimmedName = name.trim();
    const trimmedAddress = address.trim();

    if (!trimmedName) {
      next.name = "Enter a warehouse name.";
    } else {
      const duplicate = warehouses.some(
        (w) =>
          w.id !== warehouse?.id &&
          w.name.trim().toLowerCase() === trimmedName.toLowerCase(),
      );
      if (duplicate) {
        next.name = "A warehouse with this name already exists.";
      }
    }

    if (!managerUserId.trim()) {
      next.manager = "Choose who manages this warehouse.";
    }

    if (!trimmedAddress) {
      next.address = "Enter an address for this warehouse.";
    }

    return next;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const nextErrors = validate();
    if (nextErrors.name || nextErrors.manager || nextErrors.address) {
      setErrors(nextErrors);
      return;
    }

    setIsSubmitting(true);
    setErrors({});

    try {
      const resolvedManagerUserId = Number(managerUserId);
      const trimmedAddress = address.trim();
      const existingLat =
        warehouse?.lat != null && Number.isFinite(Number(warehouse.lat))
          ? Number(warehouse.lat)
          : undefined;
      const existingLng =
        warehouse?.lng != null && Number.isFinite(Number(warehouse.lng))
          ? Number(warehouse.lng)
          : undefined;

      const payload: CreateWarehouseRequest & { is_active?: boolean } = {
        name: name.trim(),
        address: trimmedAddress,
        location: trimmedAddress,
        description: warehouse?.description ?? "",
        is_primary: Boolean(warehouse?.is_primary),
        manager_user_id: resolvedManagerUserId,
        ...(isEditing ? { is_active: warehouse?.is_active !== false } : {}),
        ...(existingLat !== undefined && existingLng !== undefined
          ? { lat: existingLat, lng: existingLng }
          : {}),
      };

      const { data } = isEditing
        ? await api.put<{ status?: string; message?: string }>(
            warehousePath(warehouse.id),
            payload,
          )
        : await api.post<{ status?: string; message?: string }>(
            INVENTORY_API.createWarehouse,
            payload,
          );

      if (data?.status === "success" || !data?.status) {
        toast.success(isEditing ? "Warehouse updated" : "Warehouse added");
        onClose();
        onSuccess?.();
      } else {
        const apiFieldErrors = extractFieldErrors(data);
        if (
          apiFieldErrors.name ||
          apiFieldErrors.manager ||
          apiFieldErrors.address
        ) {
          setErrors(apiFieldErrors);
        } else {
          toastApiError(
            data,
            isEditing ? "Failed to update warehouse" : "Failed to add warehouse",
          );
        }
      }
    } catch (error) {
      const apiFieldErrors = extractFieldErrors(error);
      if (
        apiFieldErrors.name ||
        apiFieldErrors.manager ||
        apiFieldErrors.address
      ) {
        setErrors(apiFieldErrors);
      } else {
        toastApiError(
          error,
          isEditing ? "Failed to update warehouse" : "Failed to add warehouse",
        );
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleClose = () => {
    if (!isSubmitting) onClose();
  };

  const selectedManagerLabel =
    managerOptions.find((m) => String(m.id) === managerUserId)?.displayName ||
    (warehouse && managerUserId
      ? warehouse.manager_user?.name || warehouse.manager || ""
      : "");

  return (
    <Dialog open={isOpen} onOpenChange={(next) => !next && handleClose()}>
      <DialogContent
        showCloseButton={false}
        className="flex max-h-[min(90dvh,40rem)] w-[calc(100%-1.5rem)] max-w-[480px] flex-col gap-0 overflow-hidden rounded-2xl border border-[#E4E6EB] p-0 shadow-lg sm:w-full"
      >
        <div className="flex shrink-0 items-start justify-between gap-3 px-5 pt-5">
          <div className="min-w-0 pr-2">
            <DialogTitle className="text-[16px] font-semibold text-[#101828]">
              {isEditing ? "Edit warehouse" : "Add warehouse"}
            </DialogTitle>
            <DialogDescription className="mt-1 text-[13px] text-[#667085]">
              {isEditing
                ? "Update the warehouse name, manager or address."
                : "A name, a manager and an address are all we need for now."}
            </DialogDescription>
          </div>
          <button
            type="button"
            onClick={handleClose}
            disabled={isSubmitting}
            className="shrink-0 rounded-lg p-1 text-[#98A2B3] hover:bg-[#F2F4F7] hover:text-[#344054] disabled:opacity-50"
            aria-label="Close"
          >
            <X className="size-4" />
          </button>
        </div>

        <form
          onSubmit={handleSubmit}
          noValidate
          className="flex min-h-0 flex-1 flex-col"
        >
          <div className="min-h-0 flex-1 space-y-4 overflow-y-auto px-5 py-5">
            <div>
              <label
                htmlFor="warehouse-name"
                className="mb-1.5 block text-[13px] font-medium text-[#344054]"
              >
                Warehouse name
              </label>
              <Input
                id="warehouse-name"
                placeholder="e.g. Abuja North"
                value={name}
                onChange={(e) => {
                  setName(e.target.value);
                  if (errors.name) {
                    setErrors((prev) => ({ ...prev, name: undefined }));
                  }
                }}
                aria-invalid={Boolean(errors.name)}
                disabled={isSubmitting}
                className={cn(
                  "h-10 rounded-lg text-[13px] shadow-none",
                  errors.name
                    ? "border-[#F04438] focus-visible:border-[#F04438] focus-visible:ring-[#F04438]/20"
                    : "border-[#E4E6EB]",
                )}
              />
              {errors.name ? (
                <p className="mt-1.5 flex items-center gap-1.5 text-[12px] text-[#D92D20]">
                  <AlertCircle className="size-3.5 shrink-0" />
                  <span>{errors.name}</span>
                </p>
              ) : null}
            </div>

            <div>
              <label
                htmlFor="warehouse-manager"
                className="mb-1.5 block text-[13px] font-medium text-[#344054]"
              >
                Manager
              </label>
              <Popover modal open={openManager} onOpenChange={setOpenManager}>
                <PopoverTrigger asChild>
                  <Button
                    id="warehouse-manager"
                    type="button"
                    variant="outline"
                    role="combobox"
                    aria-expanded={openManager}
                    aria-invalid={Boolean(errors.manager)}
                    disabled={isSubmitting || loadingManagers}
                    className={cn(
                      "h-10 w-full justify-between rounded-lg bg-white px-3 text-[13px] font-normal shadow-none hover:bg-white",
                      !managerUserId ? "text-[#667085]" : "text-[#101828]",
                      errors.manager
                        ? "border-[#F04438] focus-visible:border-[#F04438] focus-visible:ring-[#F04438]/20"
                        : "border-[#E4E6EB]",
                    )}
                  >
                    <span className="truncate">
                      {loadingManagers
                        ? "Loading managers…"
                        : selectedManagerLabel || "Select a manager"}
                    </span>
                    <ChevronsUpDown className="ml-2 size-4 shrink-0 text-[#98A2B3]" />
                  </Button>
                </PopoverTrigger>
                <PopoverContent
                  className="pointer-events-auto w-(--radix-popover-trigger-width) p-0"
                  align="start"
                >
                  <Command>
                    <CommandInput
                      placeholder="Search manager…"
                      className="h-9"
                    />
                    <CommandList>
                      <CommandEmpty>No manager found.</CommandEmpty>
                      <CommandGroup>
                        {managerOptions.map((option) => (
                          <CommandItem
                            key={option.id}
                            value={`${option.name} ${option.displayName} ${option.id}`}
                            onSelect={() => {
                              setManagerUserId(String(option.id));
                              if (errors.manager) {
                                setErrors((prev) => ({
                                  ...prev,
                                  manager: undefined,
                                }));
                              }
                              setOpenManager(false);
                            }}
                          >
                            {option.displayName}
                            <Check
                              className={cn(
                                "ml-auto size-4",
                                managerUserId === String(option.id)
                                  ? "opacity-100"
                                  : "opacity-0",
                              )}
                            />
                          </CommandItem>
                        ))}
                      </CommandGroup>
                    </CommandList>
                  </Command>
                </PopoverContent>
              </Popover>
              {errors.manager ? (
                <p className="mt-1.5 flex items-center gap-1.5 text-[12px] text-[#D92D20]">
                  <AlertCircle className="size-3.5 shrink-0" />
                  <span>{errors.manager}</span>
                </p>
              ) : null}
            </div>

            <div>
              <label
                htmlFor="warehouse-address"
                className="mb-1.5 block text-[13px] font-medium text-[#344054]"
              >
                Address
              </label>
              <Input
                id="warehouse-address"
                placeholder="e.g. 5 Ring Road, Ibadan, Oyo"
                value={address}
                onChange={(e) => {
                  setAddress(e.target.value);
                  if (errors.address) {
                    setErrors((prev) => ({ ...prev, address: undefined }));
                  }
                }}
                aria-invalid={Boolean(errors.address)}
                disabled={isSubmitting}
                className={cn(
                  "h-10 rounded-lg text-[13px] shadow-none",
                  errors.address
                    ? "border-[#F04438] focus-visible:border-[#F04438] focus-visible:ring-[#F04438]/20"
                    : "border-[#E4E6EB]",
                )}
              />
              {errors.address ? (
                <p className="mt-1.5 flex items-center gap-1.5 text-[12px] text-[#D92D20]">
                  <AlertCircle className="size-3.5 shrink-0" />
                  <span>{errors.address}</span>
                </p>
              ) : null}
            </div>
          </div>

          <div className="flex flex-col-reverse gap-2 border-t border-[#F2F4F7] px-5 py-4 sm:flex-row sm:justify-end">
            <Button
              type="button"
              variant="outline"
              onClick={handleClose}
              disabled={isSubmitting}
              className="h-9 w-full rounded-lg border-[#D0D5DD] bg-white px-4 text-[13px] font-medium text-[#344054] sm:w-auto"
            >
              Cancel
            </Button>
            <Button
              type="submit"
              disabled={isSubmitting}
              className="h-9 w-full rounded-lg bg-primary px-4 text-[13px] font-medium text-white hover:bg-primary/90 sm:w-auto"
            >
              {isSubmitting ? (
                <span className="inline-flex items-center gap-2">
                  <Loader2 className="size-3.5 animate-spin" />
                  {isEditing ? "Saving…" : "Adding…"}
                </span>
              ) : isEditing ? (
                "Save changes"
              ) : (
                "Add warehouse"
              )}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
