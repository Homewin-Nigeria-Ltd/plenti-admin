"use client";

import * as React from "react";
import { Pencil, Search } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";
import { useNotificationsStore } from "@/store/useNotificationsStore";
import type { NotificationTemplate } from "@/types/NotificationTypes";
import { cn } from "@/lib/utils";
import { ChannelPills, StatusDotPill } from "../ChannelPills";
import {
  formatRelativeEdited,
  NOTIFICATION_DESIGN_DEFAULTS,
  TEMPLATE_CATEGORY_FILTERS,
  templateCategory,
  type TemplateCategoryId,
} from "../notificationView";

type TemplatesTabProps = {
  onEdit: (template: NotificationTemplate) => void;
};

export function TemplatesTab({ onEdit }: TemplatesTabProps) {
  const getTemplates = useNotificationsStore((s) => s.getTemplates);
  const templates = useNotificationsStore((s) => s.templates);
  const [loading, setLoading] = React.useState(true);
  const [search, setSearch] = React.useState("");
  const [category, setCategory] = React.useState<TemplateCategoryId>("all");

  React.useEffect(() => {
    void (async () => {
      setLoading(true);
      await getTemplates();
      setLoading(false);
    })();
  }, [getTemplates]);

  const filtered = templates.filter((template) => {
    const cat = templateCategory(template);
    if (category !== "all" && cat !== category && cat !== "all") return false;
    if (!search.trim()) return true;
    const q = search.toLowerCase();
    return (
      template.name.toLowerCase().includes(q) ||
      template.message.toLowerCase().includes(q) ||
      template.title.toLowerCase().includes(q)
    );
  });

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
        <div className="relative w-full lg:max-w-sm">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-[#98A2B3]" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search templates"
            className="h-10 w-full rounded-lg border border-[#E4E6EB] bg-white pl-9 pr-3 text-[14px] text-[#101828] outline-none placeholder:text-[#98A2B3]"
          />
        </div>
        <div className="flex max-w-full gap-1 overflow-x-auto">
          {TEMPLATE_CATEGORY_FILTERS.map((chip) => (
            <button
              key={chip.id}
              type="button"
              onClick={() => setCategory(chip.id)}
              className={cn(
                "h-8 shrink-0 rounded-lg px-3 text-[13px] font-medium",
                category === chip.id
                  ? "bg-[#EEF4FF] text-primary"
                  : "text-[#667085] hover:bg-[#F2F4F7]",
              )}
            >
              {chip.label}
            </button>
          ))}
        </div>
      </div>

      <div className="overflow-hidden rounded-2xl border border-[#E4E6EB] bg-white">
        <div className="overflow-x-auto">
          <table className="min-w-full text-left">
            <thead>
              <tr className="border-b border-[#E4E6EB] text-[12px] font-medium text-[#667085]">
                <th className="px-4 py-3">Template</th>
                <th className="px-4 py-3">Sent when</th>
                <th className="px-4 py-3">Channels</th>
                <th className="px-4 py-3">Edited</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3" />
              </tr>
            </thead>
            <tbody>
              {loading
                ? Array.from({ length: 6 }).map((_, i) => (
                    <tr key={i} className="border-b border-[#F2F4F7]">
                      <td colSpan={6} className="px-4 py-3">
                        <Skeleton className="h-10 w-full" />
                      </td>
                    </tr>
                  ))
                : filtered.map((template) => (
                    <tr
                      key={template.id}
                      className="border-b border-[#F2F4F7] last:border-0 hover:bg-[#F9FAFB]"
                    >
                      <td className="max-w-[280px] px-4 py-3">
                        <p className="text-[14px] font-medium text-[#101828]">
                          {template.name}
                        </p>
                        <p className="mt-0.5 line-clamp-1 text-[12px] text-[#667085]">
                          {template.message || template.title}
                        </p>
                      </td>
                      <td className="px-4 py-3 text-[13px] text-[#475467]">
                        {template.trigger
                          ? template.trigger.replace(/_/g, " ")
                          : NOTIFICATION_DESIGN_DEFAULTS.templateTriggers[
                              template.type
                            ] || "Triggered by system events"}
                      </td>
                      <td className="px-4 py-3">
                        <ChannelPills
                          channels={
                            template.channels?.length
                              ? template.channels
                              : template.channel
                          }
                        />
                      </td>
                      <td className="px-4 py-3 text-[13px] text-[#475467]">
                        {formatRelativeEdited(
                          template.updated_at || template.last_used_at,
                        )}
                      </td>
                      <td className="px-4 py-3">
                        <StatusDotPill
                          label={template.is_active ? "Active" : "Draft"}
                          tone={template.is_active ? "success" : "warning"}
                        />
                      </td>
                      <td className="px-4 py-3 text-right">
                        <button
                          type="button"
                          aria-label={`Edit ${template.name}`}
                          onClick={() => onEdit(template)}
                          className="inline-flex size-8 items-center justify-center rounded-lg text-[#667085] hover:bg-[#F2F4F7]"
                        >
                          <Pencil className="size-4" />
                        </button>
                      </td>
                    </tr>
                  ))}
              {!loading && filtered.length === 0 ? (
                <tr>
                  <td
                    colSpan={6}
                    className="px-4 py-10 text-center text-[13px] text-[#667085]"
                  >
                    No templates found
                  </td>
                </tr>
              ) : null}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
