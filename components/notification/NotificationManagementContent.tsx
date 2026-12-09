"use client";

import * as React from "react";
import { Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useNotificationsStore } from "@/store/useNotificationsStore";
import type {
  CreateCampaignPayload,
  CreateTemplateRequest,
  NotificationTemplate,
} from "@/types/NotificationTypes";
import { NotificationTabNav } from "./NotificationTabNav";
import type { NotificationTabId } from "./notificationView";
import { TemplatesTab } from "./Template/TemplatesTab";
import CreateTemplateModal from "./Template/CreateTemplateModal";
import { CampaignsTab } from "./Campaign/CampaignsTab";
import CreateCampaignModal from "./Campaign/CreateCampaignModal";
import { QuickSendTab } from "./QuickSend/QuickSendTab";
import { AuditLogTab } from "./Audit/AuditLogTab";

export default function NotificationManagementContent() {
  const createTemplate = useNotificationsStore((s) => s.createTemplate);
  const editTemplate = useNotificationsStore((s) => s.editTemplate);
  const createCampaign = useNotificationsStore((s) => s.createCampaign);
  const getTemplates = useNotificationsStore((s) => s.getTemplates);
  const getCampaigns = useNotificationsStore((s) => s.getCampaigns);

  const [activeTab, setActiveTab] =
    React.useState<NotificationTabId>("template");
  const [templateModalOpen, setTemplateModalOpen] = React.useState(false);
  const [editingTemplate, setEditingTemplate] =
    React.useState<NotificationTemplate | null>(null);
  const [campaignModalOpen, setCampaignModalOpen] = React.useState(false);
  const [loadingCampaign, setLoadingCampaign] = React.useState(false);

  const primaryCta =
    activeTab === "template"
      ? { label: "New template", onClick: () => openNewTemplate() }
      : { label: "New campaign", onClick: () => setCampaignModalOpen(true) };

  function openNewTemplate() {
    setEditingTemplate(null);
    setTemplateModalOpen(true);
  }

  function openEditTemplate(template: NotificationTemplate) {
    setEditingTemplate(template);
    setTemplateModalOpen(true);
  }

  const handleTemplateSubmit = async (data: CreateTemplateRequest) => {
    const ok = editingTemplate
      ? await editTemplate(editingTemplate.id, data)
      : await createTemplate(data);
    if (ok) {
      setTemplateModalOpen(false);
      setEditingTemplate(null);
      await getTemplates();
    }
  };

  const handleCampaignSubmit = async (data: CreateCampaignPayload) => {
    setLoadingCampaign(true);
    const ok = await createCampaign(data).finally(() =>
      setLoadingCampaign(false),
    );
    if (ok) {
      setCampaignModalOpen(false);
      await getCampaigns();
      setActiveTab("campaign");
    }
  };

  return (
    <div className="min-w-0 space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h1 className="text-[24px] font-semibold leading-8 tracking-tight text-[#101828]">
            Notification
          </h1>
          <p className="mt-1 text-[14px] text-[#667085]">
            Messages Plenti sends to customers, riders, sales reps and vendors.
          </p>
        </div>
        <Button
          type="button"
          onClick={primaryCta.onClick}
          className="h-10 shrink-0 rounded-lg bg-primary px-4 text-[14px] font-medium text-white hover:bg-primary/90"
        >
          <Plus className="size-4" />
          {primaryCta.label}
        </Button>
      </div>

      <NotificationTabNav activeTab={activeTab} onSelect={setActiveTab} />

      {activeTab === "template" ? (
        <TemplatesTab onEdit={openEditTemplate} />
      ) : null}
      {activeTab === "campaign" ? <CampaignsTab /> : null}
      {activeTab === "quick-send" ? <QuickSendTab /> : null}
      {activeTab === "audit" ? <AuditLogTab /> : null}

      <CreateTemplateModal
        open={templateModalOpen}
        onOpenChange={(open) => {
          setTemplateModalOpen(open);
          if (!open) setEditingTemplate(null);
        }}
        onSubmit={handleTemplateSubmit}
        template={editingTemplate}
      />
      <CreateCampaignModal
        open={campaignModalOpen}
        onOpenChange={setCampaignModalOpen}
        onSubmit={handleCampaignSubmit}
        loading={loadingCampaign}
      />
    </div>
  );
}
