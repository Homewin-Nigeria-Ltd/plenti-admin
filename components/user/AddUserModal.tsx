"use client";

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
import { cn } from "@/lib/utils";
import { useUserStore } from "@/store/useUserStore";
import { Mail, Send, X } from "lucide-react";
import * as React from "react";
import { toast } from "sonner";
import { MOCK_ROLE_OPTIONS, MOCK_WAREHOUSES } from "./userView";

type AddUserModalProps = {
  isOpen: boolean;
  onClose: () => void;
};

export function AddUserModal({ isOpen, onClose }: AddUserModalProps) {
  const { options, createUser, creatingUser, fetchUserOptions } = useUserStore();
  const [name, setName] = React.useState("");
  const [email, setEmail] = React.useState("");
  const [phone, setPhone] = React.useState("");
  const [roleSlug, setRoleSlug] = React.useState("");
  const [warehouseIds, setWarehouseIds] = React.useState<number[]>([]);
  const [allWarehouses, setAllWarehouses] = React.useState(true);
  const [showPermissions, setShowPermissions] = React.useState(false);
  const [fieldErrors, setFieldErrors] = React.useState<{
    email?: string;
    phone?: string;
    name?: string;
    role?: string;
  }>({});

  const roleOptions = options.roles.length > 0 ? options.roles : MOCK_ROLE_OPTIONS;
  const apiWarehouses = options.warehouses;
  const warehouses = apiWarehouses.length > 0 ? apiWarehouses : MOCK_WAREHOUSES;
  const selectedRole = roleOptions.find((role) => role.slug === roleSlug || role.name === roleSlug);

  React.useEffect(() => {
    if (!isOpen) return;
    void fetchUserOptions();
  }, [isOpen, fetchUserOptions]);

  const reset = () => {
    setName("");
    setEmail("");
    setPhone("");
    setRoleSlug("");
    setWarehouseIds([]);
    setAllWarehouses(true);
    setShowPermissions(false);
    setFieldErrors({});
  };

  const handleClose = () => {
    reset();
    onClose();
  };

  const toggleWarehouse = (id: number) => {
    setAllWarehouses(false);
    setWarehouseIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
    );
  };

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    const nextErrors: typeof fieldErrors = {};
    if (!name.trim()) nextErrors.name = "Full name is required";
    if (!email.trim()) nextErrors.email = "Work email is required";
    if (!selectedRole) nextErrors.role = "Role is required";
    setFieldErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;

    const res = await createUser({
      full_name: name.trim(),
      email: email.trim(),
      phone: phone.trim() || undefined,
      role_slug: selectedRole?.slug || undefined,
      role: selectedRole?.name,
      role_id: selectedRole?.id ?? undefined,
      all_warehouses: allWarehouses,
      warehouse_ids:
        allWarehouses || apiWarehouses.length === 0 ? undefined : warehouseIds,
    });

    if (!res.ok) {
      setFieldErrors({
        phone: res.errors?.phone?.[0],
        email: res.errors?.email?.[0],
        name: res.errors?.full_name?.[0] ?? res.errors?.name?.[0],
        role:
          res.errors?.role_slug?.[0] ??
          res.errors?.role_id?.[0] ??
          res.errors?.role?.[0],
      });
      toast.error(res.message || "Failed to add user");
      return;
    }

    toast.success(res.data.message || "Invite sent");
    handleClose();
  };

  const permissionRole = selectedRole ?? null;

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && handleClose()}>
      <DialogContent
        className="flex max-h-[90vh] w-[95vw] max-w-[560px] flex-col overflow-hidden p-0 sm:max-w-[560px]"
        showCloseButton={false}
      >
        <DialogHeader className="relative px-6 pt-6 pb-0">
          <button
            type="button"
            onClick={handleClose}
            aria-label="Close dialog"
            className="absolute top-4 right-4 flex size-8 items-center justify-center rounded-full text-[#667085] hover:bg-[#F2F4F7]"
          >
            <X className="size-4" />
          </button>
          <DialogTitle className="text-[18px] font-semibold text-[#101828]">
            Add User
          </DialogTitle>
          <DialogDescription className="text-[13px] text-[#667085]">
            They get an email to set a password and turn on 2 step login
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="flex min-h-0 flex-1 flex-col">
          <div className="flex-1 space-y-5 overflow-y-auto px-6 py-5">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <Label className="text-[13px] text-[#344054]">
                  Full name <span className="text-[#D92D20]">*</span>
                </Label>
                <Input
                  value={name}
                  onChange={(event) => setName(event.target.value)}
                  placeholder="Enter full name"
                  className="mt-1.5 h-11 rounded-lg"
                />
                {fieldErrors.name ? (
                  <p className="mt-1 text-xs text-red-500">{fieldErrors.name}</p>
                ) : null}
              </div>
              <div>
                <Label className="text-[13px] text-[#344054]">
                  Work email <span className="text-[#D92D20]">*</span>
                </Label>
                <div className="relative mt-1.5">
                  <Mail className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-[#98A2B3]" />
                  <Input
                    type="email"
                    value={email}
                    onChange={(event) => setEmail(event.target.value)}
                    placeholder="Enter work email"
                    className="h-11 rounded-lg pl-9"
                  />
                </div>
                {fieldErrors.email ? (
                  <p className="mt-1 text-xs text-red-500">{fieldErrors.email}</p>
                ) : null}
              </div>
            </div>

            <div>
              <Label className="text-[13px] text-[#344054]">Phone (optional)</Label>
              <Input
                type="tel"
                value={phone}
                onChange={(event) => setPhone(event.target.value)}
                placeholder="Enter phone"
                className="mt-1.5 h-11 rounded-lg"
              />
              {fieldErrors.phone ? (
                <p className="mt-1 text-xs text-red-500">{fieldErrors.phone}</p>
              ) : null}
            </div>

            <div>
              <p className="mb-2 text-[13px] font-medium text-[#344054]">
                Role <span className="text-[#D92D20]">*</span>
              </p>
              <div className="space-y-1">
                {roleOptions.map((role) => {
                  const checked = roleSlug === role.slug || roleSlug === role.name;
                  return (
                    <label
                      key={role.slug || role.name}
                      className="flex cursor-pointer items-start gap-3 rounded-lg px-1 py-2 hover:bg-[#F9FAFB]"
                    >
                      <input
                        type="radio"
                        name="role"
                        checked={checked}
                        onChange={() => setRoleSlug(role.slug || role.name)}
                        className="mt-1 size-4 accent-primary"
                      />
                      <span>
                        <span className="block text-[13px] font-medium text-[#101828]">
                          {role.name}
                        </span>
                        {role.description ? (
                          <span className="block text-[12px] text-[#667085]">
                            {role.description}
                          </span>
                        ) : null}
                      </span>
                    </label>
                  );
                })}
              </div>
              {fieldErrors.role ? (
                <p className="mt-1 text-xs text-red-500">{fieldErrors.role}</p>
              ) : null}
              <button
                type="button"
                className="mt-2 text-[13px] font-medium text-primary"
                onClick={() => setShowPermissions((open) => !open)}
              >
                See every permission per role
              </button>
              {showPermissions ? (
                <div className="mt-2 max-h-40 overflow-y-auto rounded-lg border border-[#E4E6EB] bg-[#F9FAFB] p-3 text-[12px] text-[#344054]">
                  {permissionRole?.permissions?.length ? (
                    <ul className="space-y-1">
                      {permissionRole.permissions.map((permission, index) => (
                        <li key={permission.id ?? `${permission.name}-${index}`}>
                          {permission.name}
                        </li>
                      ))}
                    </ul>
                  ) : selectedRole ? (
                    <p>{selectedRole.description || "Permissions follow the selected role."}</p>
                  ) : (
                    <p>Choose a role to see its permissions.</p>
                  )}
                </div>
              ) : null}
            </div>

            <div>
              <p className="mb-2 text-[13px] font-medium text-[#344054]">
                Warehouses they can see
              </p>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setAllWarehouses(true);
                    setWarehouseIds([]);
                  }}
                  className={cn(
                    "rounded-lg px-3 py-1.5 text-[13px] font-medium",
                    allWarehouses
                      ? "bg-[#101828] text-white"
                      : "border border-[#E4E6EB] text-[#344054]",
                  )}
                >
                  All
                </button>
                {warehouses.map((warehouse) => {
                  const selected = !allWarehouses && warehouseIds.includes(warehouse.id);
                  return (
                    <button
                      key={warehouse.id}
                      type="button"
                      onClick={() => toggleWarehouse(warehouse.id)}
                      className={cn(
                        "rounded-lg px-3 py-1.5 text-[13px] font-medium",
                        selected
                          ? "bg-[#101828] text-white"
                          : "border border-[#E4E6EB] text-[#344054]",
                      )}
                    >
                      {warehouse.name}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          <div className="flex items-center justify-between gap-3 border-t border-[#EAECF0] px-6 py-4">
            <p className="text-[12px] text-[#98A2B3]">Invite link works for 48 hours</p>
            <div className="flex items-center gap-2">
              <Button
                type="button"
                variant="outline"
                className="h-10 rounded-lg"
                onClick={handleClose}
              >
                Cancel
              </Button>
              <Button
                type="submit"
                disabled={creatingUser}
                className="btn-primary h-10 rounded-lg"
              >
                <Send className="size-4" />
                {creatingUser ? "Sending…" : "Send invite"}
              </Button>
            </div>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
