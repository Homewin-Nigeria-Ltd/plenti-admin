"use client";

import CategoryContent from "@/components/product/CategoryContent";
import { cn } from "@/lib/utils";
import { useCategoryStore } from "@/store/useCategoryStore";
import * as React from "react";

export default function CategoriesManagementContent() {
  const [activeTab, setActiveTab] = React.useState<"parent" | "sub">("parent");
  const { parentCategories, subCategories, fetchCategories } = useCategoryStore();

  React.useEffect(() => {
    void fetchCategories({ type: "parent" });
    void fetchCategories({ type: "sub" });
  }, [fetchCategories]);

  const parentCount = parentCategories.length;
  const subCount = subCategories.length;

  return (
    <div className="min-w-0 space-y-4 sm:space-y-5">
      <div>
        <h1 className="text-[24px] leading-8 font-semibold tracking-tight text-[#101828]">
          Categories
        </h1>
        <p className="mt-1 text-sm text-[#667085]">
          {parentCount} parent · {subCount} sub-categories
        </p>
      </div>

      <div className="flex min-w-0 items-center gap-1 overflow-x-auto">
        <button
          type="button"
          onClick={() => setActiveTab("parent")}
          className={cn(
            "inline-flex shrink-0 items-center gap-1.5 rounded-full px-3 py-1.5 text-[13px] font-medium whitespace-nowrap",
            activeTab === "parent"
              ? "bg-primary text-white"
              : "text-[#667085] hover:bg-[#F2F4F7]",
          )}
        >
          Parent categories
          <span
            className={cn(
              "text-[12px]",
              activeTab === "parent" ? "text-white/80" : "text-[#98A2B3]",
            )}
          >
            {parentCount}
          </span>
        </button>
        <button
          type="button"
          onClick={() => setActiveTab("sub")}
          className={cn(
            "inline-flex shrink-0 items-center gap-1.5 rounded-full px-3 py-1.5 text-[13px] font-medium whitespace-nowrap",
            activeTab === "sub"
              ? "bg-primary text-white"
              : "text-[#667085] hover:bg-[#F2F4F7]",
          )}
        >
          Sub-categories
          <span
            className={cn(
              "text-[12px]",
              activeTab === "sub" ? "text-white/80" : "text-[#98A2B3]",
            )}
          >
            {subCount}
          </span>
        </button>
      </div>

      {activeTab === "parent" ? (
        <CategoryContent kind="parent" />
      ) : (
        <CategoryContent kind="sub" />
      )}
    </div>
  );
}
