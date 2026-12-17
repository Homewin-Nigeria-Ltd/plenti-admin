"use client";

import * as React from "react";
import { Pencil, Search, Trash2 } from "lucide-react";
import { useDebounce } from "use-debounce";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { useSuppliersStore } from "@/store/useSuppliersStore";
import {
  formatSupplierDate,
  localNgPhone,
  type SupplierRow,
} from "./inventoryView";
import { SupplierFormModal } from "./SupplierFormModal";
import { DeleteSupplierModal } from "./DeleteSupplierModal";

export default function SuppliersView() {
  const {
    suppliers,
    loading,
    total,
    page,
    lastPage,
    createOpen,
    setCreateOpen,
    fetchSuppliers,
  } = useSuppliersStore();
  const [search, setSearch] = React.useState("");
  const [debouncedSearch] = useDebounce(search, 400);
  const [editing, setEditing] = React.useState<SupplierRow | null>(null);
  const [deleting, setDeleting] = React.useState<SupplierRow | null>(null);

  React.useEffect(() => {
    void fetchSuppliers(debouncedSearch, 1);
  }, [debouncedSearch, fetchSuppliers]);

  React.useEffect(() => {
    if (createOpen) setEditing(null);
  }, [createOpen]);

  React.useEffect(() => {
    return () => setCreateOpen(false);
  }, [setCreateOpen]);

  return (
    <div className="space-y-4">
      <section className="overflow-hidden rounded-xl border border-[#E4E6EB] bg-white">
        <div className="flex flex-col gap-3 px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="relative max-w-md flex-1">
            <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-[#98A2B3]" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search suppliers"
              className="h-10 rounded-lg border-[#E4E6EB] bg-white pl-9 text-[13px] shadow-none"
            />
          </div>
          <p className="text-[13px] text-[#667085]">
            {total} supplier{total === 1 ? "" : "s"}
          </p>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[640px] text-left">
            <thead>
              <tr className="border-y border-[#E4E6EB] text-[12px] font-medium text-[#667085]">
                <th className="px-4 py-3">Supplier</th>
                <th className="px-4 py-3">Phone</th>
                <th className="px-4 py-3">Address</th>
                <th className="px-4 py-3">Past deliveries</th>
                <th className="px-4 py-3">Last delivered</th>
                <th className="px-4 py-3" />
              </tr>
            </thead>
            <tbody>
              {loading && suppliers.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-6">
                    <Skeleton className="h-10 w-full" />
                  </td>
                </tr>
              ) : suppliers.length === 0 ? (
                <tr>
                  <td
                    colSpan={6}
                    className="px-4 py-10 text-center text-sm text-[#667085]"
                  >
                    No suppliers
                  </td>
                </tr>
              ) : (
                suppliers.map((row) => (
                  <tr
                    key={row.id}
                    className="border-b border-[#F2F4F7] last:border-0"
                  >
                    <td className="px-4 py-3.5 text-[13px] font-medium text-[#101828]">
                      {row.name}
                    </td>
                    <td className="px-4 py-3.5 text-[13px] text-[#344054]">
                      {localNgPhone(row.phone)}
                    </td>
                    <td className="px-4 py-3.5 text-[13px] text-[#344054]">
                      {row.address || "-"}
                    </td>
                    <td className="px-4 py-3.5 text-[13px] text-[#344054]">
                      {row.pastDeliveries}
                    </td>
                    <td className="px-4 py-3.5 text-[13px] text-[#344054]">
                      {formatSupplierDate(row.lastDeliveredAt)}
                    </td>
                    <td className="px-4 py-3.5">
                      <div className="flex justify-end gap-1">
                        <button
                          type="button"
                          className="rounded-lg p-2 text-[#98A2B3] hover:bg-[#F9FAFB] hover:text-[#344054]"
                          aria-label={`Edit ${row.name}`}
                          onClick={() => setEditing(row)}
                        >
                          <Pencil className="size-4" />
                        </button>
                        <button
                          type="button"
                          className="rounded-lg p-2 text-[#98A2B3] hover:bg-[#FEF3F2] hover:text-[#D92D20]"
                          aria-label={`Delete ${row.name}`}
                          onClick={() => setDeleting(row)}
                        >
                          <Trash2 className="size-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
        {lastPage > 1 ? (
          <div className="flex items-center justify-end gap-2 border-t border-[#E4E6EB] px-4 py-3">
            <button
              type="button"
              className="rounded-lg px-3 py-1.5 text-[13px] font-medium text-[#344054] disabled:text-[#98A2B3]"
              disabled={page <= 1 || loading}
              onClick={() => void fetchSuppliers(search, page - 1)}
            >
              Previous
            </button>
            <span className="text-[13px] text-[#667085]">
              {page} / {lastPage}
            </span>
            <button
              type="button"
              className="rounded-lg px-3 py-1.5 text-[13px] font-medium text-[#344054] disabled:text-[#98A2B3]"
              disabled={page >= lastPage || loading}
              onClick={() => void fetchSuppliers(search, page + 1)}
            >
              Next
            </button>
          </div>
        ) : null}
      </section>

      <SupplierFormModal
        open={createOpen || Boolean(editing)}
        supplier={createOpen ? null : editing}
        onClose={() => {
          setCreateOpen(false);
          setEditing(null);
        }}
      />
      <DeleteSupplierModal
        supplier={deleting}
        onClose={() => setDeleting(null)}
      />
    </div>
  );
}
