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
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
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
import { Check, ChevronsUpDown, ExternalLink, X, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { INVENTORY_API, warehousePath } from "@/data/inventory";
import type {
  CreateWarehouseRequest,
  WarehouseApi,
} from "@/types/InventoryTypes";
import api from "@/lib/api";
import { toastApiError } from "@/lib/apiError";
import { cn } from "@/lib/utils";
import { useAccountStore } from "@/store/useAccountStore";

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

function parseCoordinate(raw: string): number | undefined {
  const t = raw.trim();
  if (t === "") return undefined;
  const n = Number(t);
  return Number.isFinite(n) ? n : undefined;
}

export function AddWarehouseModal({
  isOpen,
  onClose,
  warehouse = null,
  onSuccess,
}: AddWarehouseModalProps) {
  const isEditing = warehouse != null;
  const account = useAccountStore((state) => state.account);
  const isAdminUser = (account?.role ?? "").toLowerCase() === "admin";
  const [name, setName] = React.useState("");
  const [managerUserId, setManagerUserId] = React.useState("");
  const [address, setAddress] = React.useState("");
  const [latInput, setLatInput] = React.useState("");
  const [lngInput, setLngInput] = React.useState("");
  const [isPrimary, setIsPrimary] = React.useState(false);
  const [isActive, setIsActive] = React.useState(true);
  const [description, setDescription] = React.useState("");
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
      setLatInput(
        warehouse.lat != null && Number.isFinite(Number(warehouse.lat))
          ? String(warehouse.lat)
          : "",
      );
      setLngInput(
        warehouse.lng != null && Number.isFinite(Number(warehouse.lng))
          ? String(warehouse.lng)
          : "",
      );
      setIsPrimary(Boolean(warehouse.is_primary));
      setIsActive(warehouse.is_active !== false);
      setDescription(warehouse.description ?? "");
    } else {
      setName("");
      setManagerUserId("");
      setAddress("");
      setLatInput("");
      setLngInput("");
      setIsPrimary(false);
      setIsActive(true);
      setDescription("");
    }
    setOpenManager(false);
  }, [isOpen, warehouse]);

  React.useEffect(() => {
    if (!isOpen || !isAdminUser) return;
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
  }, [isOpen, isAdminUser]);

  React.useEffect(() => {
    if (!isAdminUser) {
      setManagerUserId("");
      setOpenManager(false);
    }
  }, [isAdminUser]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);

    try {
      const lat = parseCoordinate(latInput);
      const lng = parseCoordinate(lngInput);
      if (lat !== undefined && lng === undefined) {
        toast.error("Enter longitude as well, or clear latitude.");
        setIsSubmitting(false);
        return;
      }
      if (lng !== undefined && lat === undefined) {
        toast.error("Enter latitude as well, or clear longitude.");
        setIsSubmitting(false);
        return;
      }

      const resolvedManagerUserId = managerUserId.trim()
        ? Number(managerUserId)
        : !isAdminUser && account?.id
          ? Number(account.id)
          : undefined;

      const trimmedAddress = address.trim();
      const payload: CreateWarehouseRequest & { is_active?: boolean } = {
        name: name.trim(),
        address: trimmedAddress,
        location: trimmedAddress,
        description: description.trim(),
        is_primary: isPrimary,
        ...(isEditing ? { is_active: isActive } : {}),
        ...(lat !== undefined && lng !== undefined ? { lat, lng } : {}),
        ...(typeof resolvedManagerUserId === "number" &&
        Number.isFinite(resolvedManagerUserId)
          ? { manager_user_id: resolvedManagerUserId }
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
        toast.success(
          isEditing
            ? "Warehouse updated successfully"
            : "Warehouse created successfully",
        );
        onClose();
        onSuccess?.();
      } else {
        toastApiError(
          data,
          isEditing
            ? "Failed to update warehouse"
            : "Failed to create warehouse",
        );
      }
    } catch (error) {
      toastApiError(
        error,
        isEditing ? "Failed to update warehouse" : "Failed to create warehouse",
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleClose = () => {
    if (!isSubmitting) {
      onClose();
    }
  };

  const selectedManagerLabel =
    managerOptions.find((m) => String(m.id) === managerUserId)?.displayName ||
    (warehouse && managerUserId
      ? warehouse.manager_user?.name || warehouse.manager || ""
      : "");

  return (
    <Dialog open={isOpen} onOpenChange={handleClose}>
      <DialogContent
        className="flex max-h-[90vh] w-[95vw] max-w-139.25 flex-col p-0 sm:w-139.25 sm:max-w-139.25"
        showCloseButton={false}
      >
        <DialogHeader className="relative border-b border-neutral-100 px-4 pt-4 pb-4 sm:px-6 sm:pt-6">
          <DialogTitle className="text-xl font-semibold sm:text-2xl">
            {isEditing ? "Edit Warehouse" : "Add Warehouse"}
          </DialogTitle>
          <DialogDescription className="text-xs text-neutral-500 sm:text-sm">
            {isEditing
              ? "Update warehouse details and coordinates"
              : "Create a new warehouse location"}
          </DialogDescription>
          <button
            type="button"
            onClick={handleClose}
            aria-label="Close dialog"
            disabled={isSubmitting}
            className="absolute top-4 right-4 flex size-7.5 items-center justify-center rounded-full bg-[#E8EEFF] text-primary disabled:opacity-50 sm:top-6 sm:right-6"
          >
            <X className="size-5 cursor-pointer" />
          </button>
        </DialogHeader>

        <form
          id="add-warehouse-form"
          onSubmit={handleSubmit}
          className="flex-1 space-y-4 overflow-y-auto px-4 py-4 sm:space-y-6 sm:px-6"
        >
          <div className="space-y-2">
            <Label htmlFor="warehouse-name">Warehouse Name</Label>
            <Input
              id="warehouse-name"
              placeholder="Lagos Main Warehouse"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="form-control"
              required
              disabled={isSubmitting}
            />
          </div>

          {isAdminUser && (
            <div className="space-y-2">
              <Label htmlFor="manager">Manager</Label>
              <Popover modal open={openManager} onOpenChange={setOpenManager}>
                <PopoverTrigger asChild>
                  <Button
                    id="manager"
                    type="button"
                    variant="outline"
                    role="combobox"
                    aria-expanded={openManager}
                    disabled={isSubmitting || loadingManagers}
                    className={cn(
                      "form-control w-full justify-between font-normal",
                      !managerUserId && "text-muted-foreground",
                    )}
                  >
                    {loadingManagers
                      ? "Loading managers..."
                      : selectedManagerLabel || "Select manager"}
                    <ChevronsUpDown className="ml-2 size-4 shrink-0 opacity-50" />
                  </Button>
                </PopoverTrigger>
                <PopoverContent
                  className="pointer-events-auto w-(--radix-popover-trigger-width) p-0"
                  align="start"
                >
                  <Command>
                    <CommandInput
                      placeholder="Search manager..."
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
            </div>
          )}

          <div className="space-y-2">
            <Label htmlFor="warehouse-address">Address</Label>
            <Input
              id="warehouse-address"
              placeholder="Street, city, state"
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              className="form-control"
              required
              disabled={isSubmitting}
            />
          </div>

          <div className="rounded-lg border border-[#E8EEFF] bg-[#F9FAFF] px-3 py-2.5 text-xs leading-relaxed text-[#667085]">
            <span className="font-medium text-[#101928]">Coordinates tip:</span>{" "}
            Search your address on{" "}
            <a
              href="https://www.google.com/maps"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 font-semibold text-primary underline underline-offset-2 hover:text-primary/90"
            >
              Google Maps
              <ExternalLink className="size-3 shrink-0" aria-hidden />
            </a>
            , then right-click the place marker and copy latitude / longitude
            into the fields below.
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="warehouse-lat">Latitude</Label>
              <Input
                id="warehouse-lat"
                type="number"
                step="any"
                placeholder="e.g. 6.5244"
                value={latInput}
                onChange={(e) => setLatInput(e.target.value)}
                className="form-control"
                disabled={isSubmitting}
                autoComplete="off"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="warehouse-lng">Longitude</Label>
              <Input
                id="warehouse-lng"
                type="number"
                step="any"
                placeholder="e.g. 3.3792"
                value={lngInput}
                onChange={(e) => setLngInput(e.target.value)}
                className="form-control"
                disabled={isSubmitting}
                autoComplete="off"
              />
            </div>
          </div>
          <p className="-mt-2 text-xs text-neutral-500">
            Optional. Leave both empty if coordinates are not set yet.
          </p>

          <div className="flex items-center justify-between gap-4 rounded-lg border border-neutral-200 px-3 py-2.5">
            <div className="space-y-0.5">
              <Label
                htmlFor="warehouse-primary"
                className="text-sm font-medium"
              >
                Primary warehouse
              </Label>
              <p className="text-xs text-neutral-500">
                Mark as the default warehouse when applicable.
              </p>
            </div>
            <Switch
              id="warehouse-primary"
              checked={isPrimary}
              onCheckedChange={setIsPrimary}
              disabled={isSubmitting}
            />
          </div>

          {isEditing && (
            <div className="flex items-center justify-between gap-4 rounded-lg border border-neutral-200 px-3 py-2.5">
              <div className="space-y-0.5">
                <Label
                  htmlFor="warehouse-active"
                  className="text-sm font-medium"
                >
                  Active status
                </Label>
                <p className="text-xs text-neutral-500">
                  Inactive warehouses are hidden from fulfillment assignments.
                </p>
              </div>
              <Switch
                id="warehouse-active"
                checked={isActive}
                onCheckedChange={setIsActive}
                disabled={isSubmitting}
              />
            </div>
          )}

          <div className="space-y-2">
            <Label htmlFor="description">Description</Label>
            <textarea
              id="description"
              placeholder="Main distribution center"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="form-control min-h-25 w-full resize-none"
              required={!isEditing}
              disabled={isSubmitting}
            />
          </div>

          <div className="flex gap-3 pt-4">
            <Button
              type="button"
              variant="outline"
              onClick={handleClose}
              disabled={isSubmitting}
              className="flex-1"
            >
              Cancel
            </Button>
            <Button
              type="submit"
              disabled={isSubmitting}
              className="flex-1 bg-primary text-white hover:bg-primary/90"
            >
              {isSubmitting ? (
                <span className="flex items-center gap-2">
                  <Loader2 className="size-4 animate-spin" />
                  {isEditing ? "Saving..." : "Creating..."}
                </span>
              ) : isEditing ? (
                "Save Changes"
              ) : (
                "Create Warehouse"
              )}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
