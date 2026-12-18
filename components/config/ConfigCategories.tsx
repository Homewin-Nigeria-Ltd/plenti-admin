"use client";

import * as React from "react";
import Image from "next/image";
import Link from "next/link";
import { toast } from "sonner";
import {
  ChevronDown,
  ChevronRight,
  GripVertical,
  ImageIcon,
  Pencil,
  Plus,
  Search,
  Trash2,
} from "lucide-react";
import { CreateCategoryModal } from "@/components/product/CreateCategoryModal";
import {
  AlertDialog,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { Switch } from "@/components/ui/switch";
import {
  categoryImageUrl,
  formatCategoryCount,
} from "@/lib/mappers/categories";
import { cn } from "@/lib/utils";
import { uploadImage } from "@/lib/upload";
import { useCategoryStore } from "@/store/useCategoryStore";
import type { AdminCategory } from "@/types/ProductTypes";

function plural(count: number, one: string, many: string) {
  return `${formatCategoryCount(count)} ${count === 1 ? one : many}`;
}

function siblingNameTaken(
  name: string,
  siblings: AdminCategory[],
  ignoreId?: number,
) {
  const needle = name.trim().toLowerCase();
  if (!needle) return false;
  return siblings.some(
    (item) =>
      item.id !== ignoreId && item.name.trim().toLowerCase() === needle,
  );
}

function duplicateNameMessage(name: string) {
  const trimmed = name.trim();
  if (trimmed.toLowerCase() === "fans") {
    return `"Fans" already exists here. Try "Standing fans" or "Ceiling fans".`;
  }
  return `"${trimmed}" already exists here. Try a more specific name.`;
}

function orderedChildren(
  children: AdminCategory[],
  order: number[] | undefined,
) {
  if (!order?.length) return children;
  const byId = new Map(children.map((item) => [item.id, item]));
  const seen = new Set<number>();
  const next: AdminCategory[] = [];
  for (const id of order) {
    const item = byId.get(id);
    if (!item) continue;
    next.push(item);
    seen.add(id);
  }
  for (const item of children) {
    if (!seen.has(item.id)) next.push(item);
  }
  return next;
}

export default function ConfigCategories() {
  const {
    parentCategories,
    subCategories,
    loadingCategories,
    creatingCategory,
    updatingCategory,
    deletingById,
    fetchCategories,
    fetchCategoryById,
    detailCategory,
    createCategory,
    updateCategory,
    deleteCategory,
    fetchDeleteCheck,
    clearDeleteCheck,
    deleteCheck,
    loadingDeleteCheck,
    deleteCheckError,
    toggleCategoryVisibility,
    togglingVisibilityId,
  } = useCategoryStore();

  const [search, setSearch] = React.useState("");
  const [selectedId, setSelectedId] = React.useState<number | null>(null);
  const [addParentOpen, setAddParentOpen] = React.useState(false);
  const [editParentOpen, setEditParentOpen] = React.useState(false);
  const [pendingDelete, setPendingDelete] = React.useState<{
    id: number;
    name: string;
    kind: "parent" | "sub";
  } | null>(null);
  const [deleteProducts, setDeleteProducts] = React.useState(false);
  const [deleteSubcategories, setDeleteSubcategories] = React.useState(false);
  const [nameDraft, setNameDraft] = React.useState("");
  const [nameError, setNameError] = React.useState<string | null>(null);
  const [orderByParent, setOrderByParent] = React.useState<
    Record<number, number[]>
  >({});
  const [subName, setSubName] = React.useState("");
  const [subError, setSubError] = React.useState<string | null>(null);
  const [editingSubId, setEditingSubId] = React.useState<number | null>(null);
  const [editingSubName, setEditingSubName] = React.useState("");
  const [draggingId, setDraggingId] = React.useState<number | null>(null);
  const [uploadingImage, setUploadingImage] = React.useState(false);
  const fileInputRef = React.useRef<HTMLInputElement>(null);

  React.useEffect(() => {
    void fetchCategories({ type: "parent" });
    void fetchCategories({ type: "sub" });
  }, [fetchCategories]);

  const parents = React.useMemo(
    () => parentCategories.filter((cat) => cat.parent_id == null),
    [parentCategories],
  );

  const childrenByParent = React.useMemo(() => {
    const map = new Map<number, AdminCategory[]>();
    for (const sub of subCategories) {
      if (sub.parent_id == null) continue;
      const list = map.get(sub.parent_id) ?? [];
      list.push(sub);
      map.set(sub.parent_id, list);
    }
    for (const parent of parents) {
      if (parent.subcategories?.length) {
        map.set(parent.id, parent.subcategories as AdminCategory[]);
      }
    }
    return map;
  }, [parents, subCategories]);

  const filteredParents = React.useMemo(() => {
    const query = search.trim().toLowerCase();
    if (!query) return parents;
    return parents.filter((parent) => {
      if (parent.name.toLowerCase().includes(query)) return true;
      return (childrenByParent.get(parent.id) ?? []).some((child) =>
        child.name.toLowerCase().includes(query),
      );
    });
  }, [parents, search, childrenByParent]);

  React.useEffect(() => {
    if (selectedId != null && parents.some((parent) => parent.id === selectedId)) {
      return;
    }
    setSelectedId(filteredParents[0]?.id ?? parents[0]?.id ?? null);
  }, [filteredParents, parents, selectedId]);

  React.useEffect(() => {
    if (selectedId == null) return;
    void fetchCategoryById(selectedId);
  }, [selectedId, fetchCategoryById]);

  const selected =
    detailCategory && detailCategory.id === selectedId
      ? detailCategory
      : (parents.find((parent) => parent.id === selectedId) ?? null);
  const selectedChildren = React.useMemo(() => {
    if (!selected) return [];
    const fromDetail =
      selected.subcategories?.length
        ? (selected.subcategories as AdminCategory[])
        : null;
    return orderedChildren(
      fromDetail ?? childrenByParent.get(selected.id) ?? [],
      orderByParent[selected.id],
    );
  }, [selected, childrenByParent, orderByParent]);

  React.useEffect(() => {
    setNameDraft(selected?.name ?? "");
    setNameError(null);
    setSubName("");
    setSubError(null);
    setEditingSubId(null);
  }, [selected?.id, selected?.name]);

  React.useEffect(() => {
    if (!pendingDelete) {
      clearDeleteCheck();
      return;
    }
    void fetchDeleteCheck(pendingDelete.id);
  }, [pendingDelete, fetchDeleteCheck, clearDeleteCheck]);

  const openDelete = (category: AdminCategory, kind: "parent" | "sub") => {
    setDeleteProducts(false);
    setDeleteSubcategories(false);
    setPendingDelete({ id: category.id, name: category.name, kind });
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
      toast.success(
        pendingDelete.kind === "sub"
          ? "Sub-category deleted"
          : "Category deleted",
      );
      if (pendingDelete.kind === "parent" && selectedId === pendingDelete.id) {
        useCategoryStore.setState({ detailCategory: null });
        setSelectedId(null);
      } else if (pendingDelete.kind === "sub" && selected) {
        void fetchCategoryById(selected.id);
      }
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

  const savingName = updatingCategory;

  const saveParentName = async () => {
    if (!selected) return;
    const next = nameDraft.trim();
    if (!next) {
      setNameError("Enter a category name");
      setNameDraft(selected.name);
      return;
    }
    if (next === selected.name) {
      setNameError(null);
      return;
    }
    if (
      siblingNameTaken(
        next,
        parents.filter((item) => item.id !== selected.id),
      )
    ) {
      setNameError(duplicateNameMessage(next));
      return;
    }
    const ok = await updateCategory(selected.id, { name: next });
    if (!ok) {
      setNameError(
        useCategoryStore.getState().updateCategoryError ??
          "Could not save category name",
      );
      return;
    }
    setNameError(null);
  };

  const handleImage = async (file: File | undefined) => {
    if (!selected || !file) return;
    if (!file.type.startsWith("image/")) {
      toast.error("Please choose an image file");
      return;
    }
    setUploadingImage(true);
    const uploaded = await uploadImage(file, "category");
    if (!uploaded.ok) {
      setUploadingImage(false);
      toast.error(uploaded.error);
      return;
    }
    const ok = await updateCategory(selected.id, { image: uploaded.url });
    setUploadingImage(false);
    if (!ok) {
      toast.error(
        useCategoryStore.getState().updateCategoryError ??
          "Could not save category image",
      );
    }
  };

  const handleAddSub = async () => {
    if (!selected) return;
    const next = subName.trim();
    if (!next) {
      setSubError("Enter a sub-category name");
      return;
    }
    if (siblingNameTaken(next, selectedChildren)) {
      setSubError(duplicateNameMessage(next));
      return;
    }
    const ok = await createCategory({
      name: next,
      parent_id: selected.id,
    });
    if (!ok) {
      setSubError(
        useCategoryStore.getState().createCategoryError ??
          "Could not add sub-category",
      );
      return;
    }
    setSubName("");
    setSubError(null);
    toast.success("Sub-category added");
  };

  const saveSubName = async (sub: AdminCategory) => {
    const next = editingSubName.trim();
    if (!next) {
      setEditingSubId(null);
      return;
    }
    if (next === sub.name) {
      setEditingSubId(null);
      return;
    }
    if (siblingNameTaken(next, selectedChildren, sub.id)) {
      toast.error(duplicateNameMessage(next));
      return;
    }
    const ok = await updateCategory(sub.id, { name: next, parent_id: sub.parent_id });
    if (!ok) {
      toast.error(
        useCategoryStore.getState().updateCategoryError ??
          "Could not rename sub-category",
      );
      return;
    }
    setEditingSubId(null);
  };

  const moveSub = (fromId: number, toId: number) => {
    if (!selected || fromId === toId) return;
    const current = selectedChildren.map((item) => item.id);
    const fromIndex = current.indexOf(fromId);
    const toIndex = current.indexOf(toId);
    if (fromIndex < 0 || toIndex < 0) return;
    const next = [...current];
    const [moved] = next.splice(fromIndex, 1);
    next.splice(toIndex, 0, moved);
    setOrderByParent((prev) => ({ ...prev, [selected.id]: next }));
  };

  const parentCount = parents.length;
  const subCount = subCategories.length;
  const loading = loadingCategories && parents.length === 0;

  return (
    <div className="min-w-0 space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h1 className="text-[24px] leading-8 font-semibold tracking-tight text-[#101828]">
            Categories
          </h1>
          <p className="mt-1 text-sm text-[#667085]">
            {loading ? (
              "-"
            ) : (
              <>
                {plural(parentCount, "category", "categories")} ·{" "}
                {plural(subCount, "sub-category", "sub-categories")} · they
                become the tabs in Product Management and the shop.
              </>
            )}
          </p>
        </div>
        <Button
          type="button"
          variant="outline"
          className="h-9 rounded-lg border-[#D0D5DD] bg-white px-3 text-[13px] font-medium text-primary hover:bg-[#EEF4FF] hover:text-primary"
          onClick={() => setAddParentOpen(true)}
        >
          <Plus className="size-3.5" />
          Add category
        </Button>
      </div>

      <div className="grid min-w-0 gap-4 xl:grid-cols-[minmax(16rem,20rem)_minmax(0,1fr)]">
        <section className="overflow-hidden rounded-xl border border-[#E4E6EB] bg-white">
          <div className="border-b border-[#E4E6EB] p-3">
            <div className="flex h-10 items-center gap-2 rounded-lg border border-[#EAECF0] bg-white px-3">
              <Search className="size-4 shrink-0 text-[#98A2B3]" />
              <Input
                className="h-9 border-0 p-0 shadow-none placeholder:text-[#98A2B3] focus-visible:ring-0"
                placeholder="Find a category"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>
          </div>
          <div className="max-h-[min(70vh,40rem)] overflow-y-auto py-1">
            {loading ? (
              <div className="space-y-2 p-3">
                <Skeleton className="h-10 w-full" />
                <Skeleton className="h-10 w-full" />
                <Skeleton className="h-10 w-full" />
              </div>
            ) : filteredParents.length === 0 ? (
              <p className="px-4 py-8 text-center text-sm text-[#667085]">
                {search.trim()
                  ? "No categories match your search"
                  : "No categories yet"}
              </p>
            ) : (
              filteredParents.map((parent) => {
                const active = parent.id === selectedId;
                const children = childrenByParent.get(parent.id) ?? [];
                return (
                  <div key={parent.id}>
                    <button
                      type="button"
                      onClick={() => setSelectedId(parent.id)}
                      className={cn(
                        "flex w-full items-center gap-2 px-3 py-2.5 text-left text-[13px]",
                        active
                          ? "border-l-2 border-primary bg-[#EEF4FF] font-medium text-primary"
                          : "border-l-2 border-transparent text-[#101828] hover:bg-[#F9FAFB]",
                      )}
                    >
                      {active ? (
                        <ChevronDown className="size-4 shrink-0 text-[#98A2B3]" />
                      ) : (
                        <ChevronRight className="size-4 shrink-0 text-[#98A2B3]" />
                      )}
                      <span className="min-w-0 flex-1 truncate">
                        {parent.name}
                      </span>
                      <span className="shrink-0 text-[12px] text-[#98A2B3]">
                        {formatCategoryCount(parent.products_count ?? 0)}
                      </span>
                    </button>
                    {active && children.length > 0 ? (
                      <ul className="bg-[#F8FAFC] pb-1">
                        {orderedChildren(
                          children,
                          orderByParent[parent.id],
                        ).map((child) => (
                          <li
                            key={child.id}
                            className="flex items-center justify-between gap-3 py-1.5 pr-3 pl-9 text-[13px] text-[#667085]"
                          >
                            <span className="min-w-0 truncate">{child.name}</span>
                            <span className="shrink-0 text-[12px] text-[#98A2B3]">
                              {formatCategoryCount(child.products_count ?? 0)}
                            </span>
                          </li>
                        ))}
                      </ul>
                    ) : null}
                  </div>
                );
              })
            )}
          </div>
        </section>

        <section className="min-w-0 rounded-xl border border-[#E4E6EB] bg-white p-4 sm:p-5">
          {!selected && !loading ? (
            <p className="py-12 text-center text-sm text-[#667085]">
              Select a category to edit it.
            </p>
          ) : loading || !selected ? (
            <div className="space-y-4">
              <Skeleton className="h-16 w-full" />
              <Skeleton className="h-20 w-full" />
              <Skeleton className="h-40 w-full" />
            </div>
          ) : (
            <div className="space-y-5">
              <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                <div className="flex min-w-0 items-start gap-3">
                  <button
                    type="button"
                    className="relative size-14 shrink-0 overflow-hidden rounded-xl border border-[#E4E6EB] bg-[#F2F4F7]"
                    aria-label="Change category image"
                    disabled={uploadingImage || savingName}
                    onClick={() => fileInputRef.current?.click()}
                  >
                    {categoryImageUrl(selected) ? (
                      <Image
                        src={categoryImageUrl(selected)!}
                        alt={selected.name}
                        fill
                        sizes="56px"
                        className="object-cover"
                        unoptimized
                      />
                    ) : (
                      <span className="flex size-full items-center justify-center">
                        <ImageIcon className="size-5 text-[#98A2B3]" />
                      </span>
                    )}
                  </button>
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/png,image/jpeg,image/jpg,image/webp"
                    className="hidden"
                    onChange={(e) => {
                      void handleImage(e.target.files?.[0]);
                      e.target.value = "";
                    }}
                  />
                  <div className="min-w-0">
                    <h2 className="truncate text-[18px] font-semibold text-[#101828]">
                      {selected.name}
                    </h2>
                    <p className="mt-0.5 text-[13px] text-[#667085]">
                      {plural(selected.products_count ?? 0, "product", "products")}{" "}
                      · {plural(selectedChildren.length, "sub-category", "sub-categories")}{" "}
                      ·{" "}
                      {selected.vendors_count === 1
                        ? "1 vendor sells here"
                        : `${formatCategoryCount(selected.vendors_count ?? 0)} vendors sell here`}
                    </p>
                  </div>
                </div>
                <div className="flex shrink-0 flex-wrap items-center gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    className="h-9 rounded-lg border-[#D0D5DD] px-3 text-[13px] font-medium text-primary hover:bg-[#EEF4FF] hover:text-primary"
                    onClick={() => setEditParentOpen(true)}
                  >
                    <Pencil className="size-3.5" />
                    Edit
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    className="h-9 rounded-lg border-[#FDA29B] px-3 text-[13px] font-medium text-[#B42318] hover:bg-[#FEF3F2] hover:text-[#B42318]"
                    disabled={Boolean(deletingById[selected.id])}
                    onClick={() => openDelete(selected, "parent")}
                  >
                    <Trash2 className="size-3.5" />
                    Delete
                  </Button>
                  <label className="flex items-center gap-2 text-[13px] font-medium text-[#344054]">
                    Visible in shop
                    <Switch
                      checked={selected.is_visible !== false}
                      disabled={togglingVisibilityId === selected.id}
                      onCheckedChange={async () => {
                        const ok = await toggleCategoryVisibility(selected.id);
                        if (!ok) {
                          toast.error("Could not update visibility");
                        }
                      }}
                      aria-label="Visible in shop"
                    />
                  </label>
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <p className="text-[12px] font-medium text-[#667085]">
                    Category name
                  </p>
                  <Input
                    value={nameDraft}
                    onChange={(e) => {
                      setNameDraft(e.target.value);
                      setNameError(null);
                    }}
                    onBlur={() => void saveParentName()}
                    aria-invalid={Boolean(nameError)}
                    className="h-10 rounded-lg border-[#EAECF0]"
                  />
                  {nameError ? (
                    <p className="text-[12px] text-[#D92D20]">{nameError}</p>
                  ) : null}
                </div>
                <div className="space-y-1.5">
                  <p className="text-[12px] font-medium text-[#667085]">
                    Vendor commission
                  </p>
                  <p className="text-[16px] font-semibold text-[#101828]">-</p>
                  <Link
                    href="/configuration/commissions-structure"
                    className="inline-block text-[12px] font-medium text-primary"
                  >
                    Set in Commission Structure
                  </Link>
                </div>
              </div>

              <div>
                <div className="mb-2 flex items-center justify-between gap-3">
                  <h3 className="text-[13px] font-semibold text-[#101828]">
                    Sub-categories
                  </h3>
                  <p className="text-[12px] text-[#98A2B3]">Drag to reorder</p>
                </div>
                <ul className="divide-y divide-[#F2F4F7] overflow-hidden rounded-xl border border-[#E4E6EB]">
                  {selectedChildren.length === 0 ? (
                    <li className="px-3 py-6 text-center text-[13px] text-[#667085]">
                      No sub-categories yet
                    </li>
                  ) : (
                    selectedChildren.map((child) => {
                      const visible = child.is_visible !== false;
                      return (
                        <li
                          key={child.id}
                          draggable
                          onDragStart={() => setDraggingId(child.id)}
                          onDragOver={(e) => e.preventDefault()}
                          onDrop={() => {
                            if (draggingId != null) moveSub(draggingId, child.id);
                            setDraggingId(null);
                          }}
                          onDragEnd={() => setDraggingId(null)}
                          className={cn(
                            "flex items-center gap-2 px-3 py-2.5",
                            draggingId === child.id && "bg-[#F9FAFB]",
                          )}
                        >
                          <GripVertical className="size-4 shrink-0 cursor-grab text-[#D0D5DD]" />
                          {editingSubId === child.id ? (
                            <Input
                              autoFocus
                              value={editingSubName}
                              onChange={(e) => setEditingSubName(e.target.value)}
                              onBlur={() => void saveSubName(child)}
                              onKeyDown={(e) => {
                                if (e.key === "Enter") {
                                  e.preventDefault();
                                  void saveSubName(child);
                                }
                                if (e.key === "Escape") setEditingSubId(null);
                              }}
                              className="h-8 rounded-lg border-[#EAECF0] text-[13px]"
                            />
                          ) : (
                            <p className="min-w-0 flex-1 truncate text-[13px] font-medium text-[#101828]">
                              {child.name}
                            </p>
                          )}
                          <span className="hidden shrink-0 text-[12px] text-[#98A2B3] sm:inline">
                            {plural(
                              child.products_count ?? 0,
                              "product",
                              "products",
                            )}
                          </span>
                          <button
                            type="button"
                            className={cn(
                              "hidden items-center gap-1.5 text-[12px] sm:inline-flex",
                              visible ? "text-[#067647]" : "text-[#667085]",
                            )}
                            disabled={togglingVisibilityId === child.id}
                            onClick={async () => {
                              const ok = await toggleCategoryVisibility(child.id);
                              if (!ok) toast.error("Could not update visibility");
                            }}
                          >
                            <span
                              className={cn(
                                "size-1.5 rounded-full",
                                visible ? "bg-[#12B76A]" : "bg-[#D0D5DD]",
                              )}
                            />
                            {visible ? "Visible" : "Hidden"}
                          </button>
                          <button
                            type="button"
                            className="flex size-7 shrink-0 items-center justify-center rounded-lg text-[#98A2B3] hover:bg-[#F2F4F7] hover:text-[#344054]"
                            aria-label={`Edit ${child.name}`}
                            onClick={() => {
                              setEditingSubId(child.id);
                              setEditingSubName(child.name);
                            }}
                          >
                            <Pencil className="size-3.5" />
                          </button>
                          <button
                            type="button"
                            className="flex size-7 shrink-0 items-center justify-center rounded-lg text-[#98A2B3] hover:bg-[#FEF3F2] hover:text-[#D92D20] disabled:opacity-50"
                            aria-label={`Delete ${child.name}`}
                            disabled={Boolean(deletingById[child.id])}
                            onClick={() => openDelete(child, "sub")}
                          >
                            <Trash2 className="size-3.5" />
                          </button>
                        </li>
                      );
                    })
                  )}
                </ul>
              </div>

              <div
                className={cn(
                  "rounded-xl border p-4",
                  subError ? "border-[#FDA29B] bg-white" : "border-[#E4E6EB]",
                )}
              >
                <h3 className="text-[13px] font-semibold text-[#101828]">
                  New sub-category in {selected.name}
                </h3>
                <label className="mt-3 block text-[12px] font-medium text-[#344054]">
                  Name
                </label>
                <Input
                  value={subName}
                  onChange={(e) => {
                    setSubName(e.target.value);
                    setSubError(null);
                  }}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      void handleAddSub();
                    }
                  }}
                  aria-invalid={Boolean(subError)}
                  className={cn(
                    "mt-1.5 h-10 rounded-lg",
                    subError
                      ? "border-[#F04438] focus-visible:border-[#F04438] focus-visible:ring-[#F04438]/20"
                      : "border-[#EAECF0]",
                  )}
                  placeholder="e.g. Fans"
                />
                {subError ? (
                  <p className="mt-1.5 text-[12px] text-[#D92D20]">{subError}</p>
                ) : null}
                <div className="mt-3 flex items-center justify-end gap-2">
                  <Button
                    type="button"
                    variant="ghost"
                    className="h-9 rounded-lg px-3 text-[13px] font-medium text-[#344054]"
                    disabled={creatingCategory}
                    onClick={() => {
                      setSubName("");
                      setSubError(null);
                    }}
                  >
                    Cancel
                  </Button>
                  <Button
                    type="button"
                    className="h-9 rounded-lg bg-primary px-3 text-[13px] font-medium text-white hover:bg-primary/90"
                    disabled={creatingCategory}
                    onClick={() => void handleAddSub()}
                  >
                    {creatingCategory ? "Adding…" : "Add"}
                  </Button>
                </div>
              </div>
            </div>
          )}
        </section>
      </div>

      <CreateCategoryModal
        isOpen={addParentOpen}
        category={null}
        mode="parent"
        onClose={() => setAddParentOpen(false)}
      />
      <CreateCategoryModal
        isOpen={editParentOpen}
        category={selected}
        mode="parent"
        onClose={() => setEditParentOpen(false)}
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
              Delete {pendingDelete?.name ?? "this category"}?
            </AlertDialogTitle>
            <AlertDialogDescription className="text-sm text-[#667085]">
              This cannot be undone. If this{" "}
              {pendingDelete?.kind === "sub" ? "sub-category" : "category"} has
              sub-categories or products, check the options below or reassign
              them first.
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
                htmlFor="config-delete-associated-subcategories"
                className="flex cursor-pointer items-start gap-2 rounded-lg border border-[#EAECF0] bg-[#F9FAFB] p-3"
              >
                <Checkbox
                  id="config-delete-associated-subcategories"
                  checked={deleteSubcategories}
                  onCheckedChange={(checked) =>
                    setDeleteSubcategories(Boolean(checked))
                  }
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
                htmlFor="config-delete-associated-products"
                className="flex cursor-pointer items-start gap-2 rounded-lg border border-[#EAECF0] bg-[#F9FAFB] p-3"
              >
                <Checkbox
                  id="config-delete-associated-products"
                  checked={deleteProducts}
                  onCheckedChange={(checked) =>
                    setDeleteProducts(Boolean(checked))
                  }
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
              {isDeleting ? "Deleting…" : "Delete"}
            </Button>
          </div>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
