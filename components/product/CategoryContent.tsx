"use client";

import { CreateCategoryModal } from "@/components/product/CreateCategoryModal";
import { Button } from "@/components/ui/button";
import {
  AlertDialog,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Checkbox } from "@/components/ui/checkbox";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { flattenAdminCategories } from "@/lib/mappers/categories";
import { getProductPermissions } from "@/lib/modulePermissions";
import { useAccountStore } from "@/store/useAccountStore";
import { useCategoryStore } from "@/store/useCategoryStore";
import type { AdminCategory } from "@/types/ProductTypes";
import { Ellipsis, Pencil, Plus, Search, Trash2 } from "lucide-react";
import Image from "next/image";
import * as React from "react";
import { toast } from "sonner";

const formatDate = (iso: string | null) => {
  if (!iso) return "-";
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) return iso;
  return parsed.toLocaleDateString("en-NG", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
};

function findCategory(
  categories: AdminCategory[],
  id: number,
): AdminCategory | null {
  for (const cat of categories) {
    if (cat.id === id) return cat;
    const sub = cat.subcategories?.find((item) => item.id === id);
    if (sub) {
      return {
        ...sub,
        parent_id: sub.parent_id ?? cat.id,
        subcategories: [],
      };
    }
  }
  return null;
}

type CategoryContentProps = {
  kind?: "parent" | "sub";
};

export default function CategoryContent({
  kind = "parent",
}: CategoryContentProps) {
  const isSub = kind === "sub";
  const entityLabel = isSub ? "sub-category" : "parent category";
  const entityLabelTitle = isSub ? "sub-category" : "parent category";
  const account = useAccountStore((state) => state.account);
  const { canCreateProducts, canEditProducts, canDeleteProducts } =
    React.useMemo(() => getProductPermissions(account), [account]);

  const {
    parentCategories,
    subCategories,
    loadingCategories,
    categoriesError,
    deletingById,
    fetchCategories,
    fetchDeleteCheck,
    clearDeleteCheck,
    deleteCheck,
    loadingDeleteCheck,
    deleteCheckError,
    deleteCategory,
  } = useCategoryStore();
  const categories = isSub ? subCategories : parentCategories;

  const [search, setSearch] = React.useState("");
  const [modalOpen, setModalOpen] = React.useState(false);
  const [editingCategory, setEditingCategory] =
    React.useState<AdminCategory | null>(null);
  const [pendingDelete, setPendingDelete] = React.useState<{
    id: number;
    name: string;
  } | null>(null);
  const [deleteProducts, setDeleteProducts] = React.useState(false);
  const [deleteSubcategories, setDeleteSubcategories] = React.useState(false);

  React.useEffect(() => {
    void fetchCategories({ type: kind });
    if (kind === "sub") {
      void fetchCategories({ type: "parent" });
    }
  }, [fetchCategories, kind]);

  React.useEffect(() => {
    if (!pendingDelete) {
      clearDeleteCheck();
      return;
    }
    void fetchDeleteCheck(pendingDelete.id);
  }, [pendingDelete, fetchDeleteCheck, clearDeleteCheck]);

  const parentNameById = React.useMemo(
    () => new Map(parentCategories.map((cat) => [cat.id, cat.name])),
    [parentCategories],
  );

  const rows = React.useMemo(() => {
    const query = search.trim().toLowerCase();
    const flattened = flattenAdminCategories(categories, parentNameById).filter(
      (row) => (isSub ? row.type === "Subcategory" : row.type === "Category"),
    );
    if (!query) return flattened;
    return flattened.filter((row) =>
      [row.name, row.slug, row.parentName]
        .join(" ")
        .toLowerCase()
        .includes(query),
    );
  }, [categories, search, parentNameById, isSub]);

  const handleEdit = (id: number) => {
    const found = findCategory(categories, id);
    if (!found) return;
    setEditingCategory(found);
    setModalOpen(true);
  };

  const confirmDelete = async () => {
    if (!pendingDelete) return;
    const ok = await deleteCategory(pendingDelete.id, {
      delete_products: Boolean(
        deleteCheck?.requires_delete_products && deleteProducts,
      ),
      delete_subcategories: Boolean(
        deleteCheck?.requires_delete_subcategories && deleteSubcategories,
      ),
    });
    if (ok) {
      toast.success(`${isSub ? "Sub-category" : "Parent category"} deleted`);
      setPendingDelete(null);
      setDeleteProducts(false);
      setDeleteSubcategories(false);
    } else {
      toast.error(
        useCategoryStore.getState().deleteCategoryError ??
          "Failed to delete category",
      );
    }
  };

  const isDeleting =
    pendingDelete != null && Boolean(deletingById[pendingDelete.id]);

  return (
    <div className="min-w-0 space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex h-10 flex-1 items-center gap-2 rounded-lg border border-[#EAECF0] bg-white px-3 max-w-full sm:max-w-md">
          <Search className="size-4 shrink-0 text-[#98A2B3]" />
          <Input
            className="h-9 border-0 p-0 shadow-none placeholder:text-[#98A2B3] focus-visible:ring-0"
            placeholder={`Search ${isSub ? "sub-categories" : "parent categories"}`}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        {canCreateProducts ? (
          <Button
            className="h-9 rounded-lg bg-primary text-[13px] font-medium text-white hover:bg-primary/90"
            onClick={() => {
              setEditingCategory(null);
              setModalOpen(true);
            }}
          >
            <Plus className="size-3.5" />
            Add {entityLabelTitle}
          </Button>
        ) : null}
      </div>

      {categoriesError ? (
        <p className="text-sm text-[#D92D20]">{categoriesError}</p>
      ) : null}

      {loadingCategories && categories.length === 0 ? (
        <div className="space-y-3 rounded-xl border border-[#EAECF0] bg-white p-4">
          <Skeleton className="h-10 w-full" />
          <Skeleton className="h-14 w-full" />
          <Skeleton className="h-14 w-full" />
          <Skeleton className="h-14 w-full" />
        </div>
      ) : rows.length === 0 ? (
        <div className="rounded-xl border border-[#EAECF0] bg-white p-12 text-center">
          <p className="text-sm font-medium text-[#101828]">
            {search.trim()
              ? `No ${isSub ? "sub-categories" : "parent categories"} match your search`
              : `No ${isSub ? "sub-categories" : "parent categories"} yet`}
          </p>
          <p className="mt-1 text-sm text-[#667085]">
            {search.trim()
              ? "Try a different keyword."
              : isSub
                ? "Create a sub-category under a parent category."
                : "Create a parent category to organize products."}
          </p>
        </div>
      ) : (
        <div className="overflow-x-auto rounded-xl border border-[#EAECF0] bg-white">
          <table className="w-full min-w-[720px] text-left">
            <thead>
              <tr className="border-b border-[#EAECF0] text-[12px] font-medium text-[#667085]">
                {isSub ? null : <th className="px-4 py-3">Image</th>}
                <th className="px-4 py-3">Name</th>
                {isSub ? (
                  <th className="px-4 py-3">Parent category</th>
                ) : (
                  <th className="px-4 py-3">Commission</th>
                )}
                <th className="px-4 py-3">Slug</th>
                <th className="px-4 py-3">Date created</th>
                <th className="w-12 px-4 py-3" />
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr
                  key={row.id}
                  className="border-b border-[#EAECF0] last:border-0"
                >
                  {isSub ? null : (
                    <td className="px-4 py-3">
                      {row.imageUrl ? (
                        <div className="relative size-10 overflow-hidden rounded-lg bg-[#F8FAFC]">
                          <Image
                            src={row.imageUrl}
                            alt={row.name}
                            fill
                            sizes="40px"
                            className="object-cover"
                            unoptimized
                          />
                        </div>
                      ) : (
                        <div className="size-10 rounded-lg bg-[#F2F4F7]" />
                      )}
                    </td>
                  )}
                  <td className="px-4 py-3 text-[13px] font-medium text-[#101828]">
                    {row.name}
                  </td>
                  {isSub ? (
                    <td className="px-4 py-3 text-[13px] text-[#344054]">
                      {row.parentName && row.parentName !== "-"
                        ? row.parentName
                        : "-"}
                    </td>
                  ) : (
                    <td className="px-4 py-3 text-[13px] text-[#344054]">
                      {row.commission_rate == null
                        ? "-"
                        : `${row.commission_rate}%`}
                    </td>
                  )}
                  <td className="px-4 py-3 text-[13px] text-[#667085]">
                    {row.slug || "-"}
                  </td>
                  <td className="px-4 py-3 text-[13px] whitespace-nowrap text-[#667085]">
                    {formatDate(row.created_at)}
                  </td>
                  <td className="px-4 py-3 text-right">
                    {canEditProducts || canDeleteProducts ? (
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <Button
                            variant="ghost"
                            size="icon-sm"
                            className="size-7 bg-transparent shadow-none"
                            aria-label={`Actions for ${row.name}`}
                          >
                            <Ellipsis className="size-4" />
                          </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent
                          align="end"
                          className="w-44 rounded-xl border border-[#EAECF0] bg-white p-1 shadow-lg"
                        >
                          {canEditProducts ? (
                            <DropdownMenuItem
                              className="gap-2.5 rounded-lg px-2.5 py-2 text-[13px] text-[#344054]"
                              onSelect={() => handleEdit(row.id)}
                            >
                              <Pencil className="size-4 text-[#667085]" />
                              Edit
                            </DropdownMenuItem>
                          ) : null}
                          {canDeleteProducts ? (
                            <>
                              {canEditProducts ? (
                                <DropdownMenuSeparator className="my-1 bg-[#F2F4F7]" />
                              ) : null}
                              <DropdownMenuItem
                                variant="destructive"
                                disabled={Boolean(deletingById[row.id])}
                                className="gap-2.5 rounded-lg px-2.5 py-2 text-[13px] text-[#D92D20] focus:text-[#D92D20]"
                                onSelect={() => {
                                  setDeleteProducts(false);
                                  setDeleteSubcategories(false);
                                  setPendingDelete({
                                    id: row.id,
                                    name: row.name,
                                  });
                                }}
                              >
                                <Trash2 className="size-4 text-[#D92D20]" />
                                Delete
                              </DropdownMenuItem>
                            </>
                          ) : null}
                        </DropdownMenuContent>
                      </DropdownMenu>
                    ) : (
                      <span className="text-[#98A2B3]">-</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <CreateCategoryModal
        isOpen={modalOpen}
        category={editingCategory}
        mode={kind}
        onClose={() => {
          setModalOpen(false);
          setEditingCategory(null);
        }}
      />

      <AlertDialog
        open={pendingDelete != null}
        onOpenChange={(open) => {
          if (!open && pendingDelete && !deletingById[pendingDelete.id]) {
            setPendingDelete(null);
            setDeleteProducts(false);
            setDeleteSubcategories(false);
          }
        }}
      >
        <AlertDialogContent className="gap-0 rounded-xl border border-[#EAECF0] p-0 sm:max-w-md">
          <AlertDialogHeader className="border-b border-[#EAECF0] px-5 py-4">
            <AlertDialogTitle className="text-[16px] font-semibold text-[#101828]">
              Delete {pendingDelete?.name ?? `this ${entityLabel}`}?
            </AlertDialogTitle>
            <AlertDialogDescription className="text-sm text-[#667085]">
              This cannot be undone. If this {entityLabel} has sub-categories or
              products, check the options below or reassign them first.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <div className="space-y-3 px-5 py-4">
            {loadingDeleteCheck ? (
              <div className="space-y-2">
                <Skeleton className="h-12 w-full" />
                <Skeleton className="h-12 w-full" />
              </div>
            ) : null}
            {deleteCheckError ? (
              <p className="text-sm text-[#D92D20]">{deleteCheckError}</p>
            ) : null}
            {deleteCheck?.requires_delete_subcategories ? (
              <label
                htmlFor="delete-associated-subcategories"
                className="flex cursor-pointer items-start gap-2 rounded-lg border border-[#EAECF0] bg-[#F9FAFB] p-3"
              >
                <Checkbox
                  id="delete-associated-subcategories"
                  checked={deleteSubcategories}
                  onCheckedChange={setDeleteSubcategories}
                  className="mt-0.5"
                />
                <span className="text-sm text-[#101828]">
                  Also delete sub-categories
                  {deleteCheck.subcategories_count
                    ? ` (${deleteCheck.subcategories_count})`
                    : ""}
                </span>
              </label>
            ) : null}
            {deleteCheck?.requires_delete_products ? (
              <label
                htmlFor="delete-associated-products"
                className="flex cursor-pointer items-start gap-2 rounded-lg border border-[#EAECF0] bg-[#F9FAFB] p-3"
              >
                <Checkbox
                  id="delete-associated-products"
                  checked={deleteProducts}
                  onCheckedChange={setDeleteProducts}
                  className="mt-0.5"
                />
                <span className="text-sm text-[#101828]">
                  Also delete the associated products
                  {deleteCheck.products_count
                    ? ` (${deleteCheck.products_count})`
                    : ""}
                </span>
              </label>
            ) : null}
          </div>
          <div className="flex items-center justify-end gap-2 border-t border-[#EAECF0] px-5 py-4">
            <Button
              type="button"
              variant="ghost"
              className="h-10 rounded-lg text-[#344054]"
              disabled={isDeleting}
              onClick={() => setPendingDelete(null)}
            >
              Cancel
            </Button>
            <Button
              type="button"
              disabled={loadingDeleteCheck || isDeleting}
              className="h-10 rounded-lg bg-[#D92D20] text-white hover:bg-[#B42318]"
              onClick={() => void confirmDelete()}
            >
              {isDeleting ? "Deleting..." : "Delete"}
            </Button>
          </div>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
