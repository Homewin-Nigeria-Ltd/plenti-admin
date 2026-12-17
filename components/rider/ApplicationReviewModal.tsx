"use client";

import { SlideOver } from "@/components/common/SlideOver";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";
import { useInventoryStore } from "@/store/useInventoryStore";
import { useRiderStore } from "@/store/useRiderStore";
import type { AdminRider, RiderRejectionOption } from "@/types/RiderTypes";
import { Check, FileText, Loader2, X } from "lucide-react";
import * as React from "react";
import { toast } from "sonner";
import { onboardingStageTone, riderAvatarTone, riderInitials } from "./riderView";

type Props = {
  rider: AdminRider | null;
  open: boolean;
  onClose: () => void;
  onReviewed?: () => void;
};

const FALLBACK_REASONS: RiderRejectionOption[] = [
  { code: "documents_not_valid", label: "Documents are not valid" },
  { code: "vehicle_below_standard", label: "Vehicle doesn't meet the standard" },
  { code: "guarantor_unreachable", label: "Guarantor could not be reached" },
  { code: "other", label: "Something else" },
];

export function ApplicationReviewDrawer({ rider, open, onClose, onReviewed }: Props) {
  const {
    applicationReview,
    loadingSingle,
    reviewingApplication,
    fetchApplicationReview,
    approveOnboardingRider,
    rejectOnboardingRider,
    requestDocuments,
    reviewDocument,
    warehouses: riderWarehouses,
  } = useRiderStore();
  const { warehouses: inventoryWarehouses, fetchWarehouses } =
    useInventoryStore();
  const [mode, setMode] = React.useState<"review" | "reject">("review");
  const [reasonCode, setReasonCode] = React.useState("vehicle_below_standard");
  const [sms, setSms] = React.useState("");
  const [allowReapply, setAllowReapply] = React.useState(true);
  const [selectedWarehouseId, setSelectedWarehouseId] = React.useState("");

  React.useEffect(() => {
    if (!open || !rider?.id) return;
    setMode("review");
    setSelectedWarehouseId(
      rider.warehouse_id != null ? String(rider.warehouse_id) : "",
    );
    void fetchApplicationReview(rider.id);
    void fetchWarehouses({ per_page: 100 });
  }, [open, rider?.id, rider?.warehouse_id, fetchApplicationReview, fetchWarehouses]);

  const warehouseOptions = React.useMemo(() => {
    const byId = new Map<number, { id: number; name: string }>();
    for (const w of inventoryWarehouses) {
      if (w?.id != null) byId.set(Number(w.id), { id: Number(w.id), name: w.name });
    }
    for (const w of riderWarehouses) {
      if (w?.id != null && !byId.has(Number(w.id))) {
        byId.set(Number(w.id), { id: Number(w.id), name: w.name });
      }
    }
    return Array.from(byId.values());
  }, [inventoryWarehouses, riderWarehouses]);

  const profile = applicationReview?.rider ?? rider;
  const documents = applicationReview?.documents ?? [];
  const checks = applicationReview?.checks;
  const reasons = applicationReview?.rejection_reason_options?.length
    ? applicationReview.rejection_reason_options
    : FALLBACK_REASONS;
  const selectedReason = reasons.find((item) => item.code === reasonCode) ?? reasons[0];
  const tone = onboardingStageTone(profile?.onboarding_stage);

  React.useEffect(() => {
    if (!profile) return;
    setSms(
      `Hi ${profile.name.split(" ")[0]}, your motorbike papers show a 2009 model. We need 2015 or newer. You can apply again with another bike.`,
    );
    if (profile.warehouse_id != null) {
      setSelectedWarehouseId((prev) => prev || String(profile.warehouse_id));
    }
  }, [profile]);

  const handleClose = () => {
    setMode("review");
    setSelectedWarehouseId("");
    onClose();
  };

  const handleApprove = async () => {
    if (!profile?.id) return;
    const warehouseId = Number(selectedWarehouseId);
    if (!Number.isFinite(warehouseId) || warehouseId <= 0) {
      toast.error("Please assign a warehouse before approving this rider");
      return;
    }
    const ok = await approveOnboardingRider(profile.id, {
      warehouse_id: warehouseId,
    });
    if (ok) {
      toast.success(`${profile.name} was approved`);
      handleClose();
      onReviewed?.();
    } else toast.error("Failed to approve rider");
  };

  const handleReject = async () => {
    if (!profile?.id || !selectedReason) return;
    const ok = await rejectOnboardingRider(profile.id, {
      reason_code: selectedReason.code,
      rejection_reason: selectedReason.label,
      sms_message: sms.trim(),
      allow_reapply: allowReapply,
      reapply_after_days: allowReapply ? 30 : undefined,
    });
    if (ok) {
      toast.success("Application closed");
      handleClose();
      onReviewed?.();
    } else toast.error("Failed to reject application");
  };

  const handleAskDocument = async () => {
    if (!profile?.id) return;
    const missing = documents
      .filter((doc) => (doc.status ?? "").toLowerCase() !== "approved")
      .map((doc) => doc.document_type)
      .filter((type): type is string => Boolean(type));
    const res = await requestDocuments(profile.id, {
      document_types: missing.length ? missing : ["medical_fitness"],
      send_sms: true,
    });
    if (res.ok) toast.success(res.message ?? "Document request sent");
    else toast.error(res.message ?? "Failed to request documents");
  };

  const handleToggleDoc = async (docId: number | undefined, status: string) => {
    if (!profile?.id || !docId) return;
    const ok = await reviewDocument(profile.id, docId, { status });
    if (!ok) toast.error("Failed to update document");
  };

  return (
    <SlideOver open={open} onClose={handleClose} title="Application review" widthClass="sm:max-w-[440px]">
      {!profile ? (
        <div className="flex flex-1 items-center justify-center p-6 text-sm text-[#667085]">
          {loadingSingle ? "Loading…" : "Application could not be loaded"}
        </div>
      ) : mode === "reject" ? (
        <div className="flex h-full flex-col">
          <div className="flex items-start gap-3 border-b border-[#E4E6EB] px-5 py-4">
            <Avatar name={profile.name} src={profile.avatar || profile.avatar_url} />
            <div className="min-w-0 flex-1">
              <p className="text-[15px] font-semibold text-[#101828]">{profile.name}</p>
              <p className={cn("text-[12px] font-medium", tone.text)}>
                {profile.onboarding_stage_label || "Documents check"}
              </p>
            </div>
            <button type="button" onClick={handleClose} className="text-[#98A2B3]">
              <X className="size-4" />
            </button>
          </div>
          <div className="flex-1 space-y-4 overflow-y-auto px-5 py-4">
            <p className="text-[13px] font-medium text-[#344054]">Why not?</p>
            <div className="space-y-2">
              {reasons.map((reason) => (
                <label key={reason.code} className="flex items-center gap-2 text-[13px] text-[#344054]">
                  <input
                    type="radio"
                    name="reject-reason"
                    checked={reasonCode === reason.code}
                    onChange={() => setReasonCode(reason.code)}
                    className="size-4 accent-primary"
                  />
                  {reason.label}
                </label>
              ))}
            </div>
            <div>
              <p className="mb-1.5 text-[13px] font-medium text-[#344054]">SMS to send</p>
              <Textarea
                value={sms}
                onChange={(event) => setSms(event.target.value)}
                className="min-h-24 rounded-lg"
              />
            </div>
            <label className="flex items-center gap-2 text-[13px] text-[#344054]">
              <input
                type="checkbox"
                checked={allowReapply}
                onChange={(event) => setAllowReapply(event.target.checked)}
                className="size-4 accent-primary"
              />
              Let them apply again after 30 days
            </label>
          </div>
          <div className="flex justify-end gap-2 border-t border-[#E4E6EB] px-5 py-4">
            <Button variant="outline" className="h-10 rounded-lg" onClick={() => setMode("review")}>
              Back
            </Button>
            <Button
              className="h-10 rounded-lg bg-[#D92D20] text-white hover:bg-[#B42318]"
              disabled={reviewingApplication}
              onClick={() => void handleReject()}
            >
              {reviewingApplication ? "Sending…" : "Send and close application"}
            </Button>
          </div>
        </div>
      ) : (
        <div className="flex h-full flex-col">
          <div className="flex items-start gap-3 border-b border-[#E4E6EB] px-5 py-4">
            <Avatar name={profile.name} src={profile.avatar || profile.avatar_url} />
            <div className="min-w-0 flex-1">
              <p className="text-[15px] font-semibold text-[#101828]">{profile.name}</p>
              <p className={cn("text-[12px] font-medium", tone.text)}>
                {profile.onboarding_stage_label || "Documents check"}
              </p>
              <p className="text-[12px] text-[#98A2B3]">
                {profile.vehicle_label || profile.vehicle_type || "-"}
                {profile.vehicle_plate_number ? ` · ${profile.vehicle_plate_number}` : ""}
                {profile.applied_ago_label ? ` · applied ${profile.applied_ago_label.toLowerCase()}` : ""}
                {profile.warehouse_name ? ` · ${profile.warehouse_name}` : ""}
              </p>
            </div>
            <button type="button" onClick={handleClose} className="text-[#98A2B3]">
              <X className="size-4" />
            </button>
          </div>

          <div className="flex-1 space-y-5 overflow-y-auto px-5 py-4">
            {loadingSingle ? (
              <div className="flex justify-center py-10">
                <Loader2 className="size-6 animate-spin text-primary" />
              </div>
            ) : (
              <>
                <div>
                  <p className="mb-2 text-[13px] font-semibold text-[#101828]">Documents</p>
                  <div className="space-y-2">
                    {documents.map((doc) => {
                      const approved = (doc.status ?? "").toLowerCase() === "approved";
                      const rejected = (doc.status ?? "").toLowerCase() === "rejected";
                      return (
                        <div
                          key={doc.id ?? doc.document_type}
                          className="flex items-center gap-3 rounded-xl border border-[#E4E6EB] px-3 py-2.5"
                        >
                          <FileText className="size-4 text-[#667085]" />
                          <div className="min-w-0 flex-1">
                            <p className="text-[13px] font-medium text-[#101828]">
                              {doc.label || doc.document_type}
                            </p>
                            <p className="text-[12px] text-[#98A2B3]">
                              {doc.subtitle || doc.verification_note || doc.status_detail || "-"}
                            </p>
                          </div>
                          {doc.file_url ? (
                            <a
                              href={doc.file_url}
                              target="_blank"
                              rel="noreferrer"
                              className="text-[13px] font-medium text-primary"
                            >
                              View
                            </a>
                          ) : null}
                          <button
                            type="button"
                            onClick={() => handleToggleDoc(doc.id, approved ? "rejected" : "approved")}
                            className={cn(
                              "flex size-6 items-center justify-center rounded-full",
                              approved ? "bg-[#ECFDF3] text-[#027A48]" : "text-[#D0D5DD]",
                            )}
                          >
                            <Check className="size-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleToggleDoc(doc.id, "rejected")}
                            className={cn(
                              "flex size-6 items-center justify-center rounded-full",
                              rejected ? "bg-[#FEF3F2] text-[#B42318]" : "text-[#D0D5DD]",
                            )}
                          >
                            <X className="size-3.5" />
                          </button>
                        </div>
                      );
                    })}
                  </div>
                </div>

                <div>
                  <p className="mb-2 text-[13px] font-semibold text-[#101828]">Checks</p>
                  <div className="space-y-2 text-[13px] text-[#344054]">
                    <p>
                      <span className="text-[#667085]">Guarantor call </span>
                      {checks?.guarantor_call?.label || "-"}
                    </p>
                    <p>
                      <span className="text-[#667085]">Phone verified </span>
                      {checks?.phone_verified?.label || "-"}
                    </p>
                    <p>
                      <span className="text-[#667085]">Lives </span>
                      {checks?.lives?.label || "-"}
                    </p>
                  </div>
                </div>

                <div className="rounded-xl border border-[#E4E6EB] bg-[#F9FAFB] p-3.5">
                  <Label
                    htmlFor="approve-rider-warehouse"
                    className="text-[13px] font-semibold text-[#101828]"
                  >
                    Assign warehouse <span className="text-[#D92D20]">*</span>
                  </Label>
                  <p className="mt-0.5 text-[12px] text-[#667085]">
                    Required before approving this rider.
                  </p>
                  <select
                    id="approve-rider-warehouse"
                    value={selectedWarehouseId}
                    onChange={(event) =>
                      setSelectedWarehouseId(event.target.value)
                    }
                    className="mt-2 h-10 w-full rounded-lg border border-[#D0D5DD] bg-white px-3 text-[13px] text-[#101828]"
                  >
                    <option value="">Select warehouse</option>
                    {warehouseOptions.map((warehouse) => (
                      <option key={warehouse.id} value={warehouse.id}>
                        {warehouse.name}
                      </option>
                    ))}
                  </select>
                </div>
              </>
            )}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#E4E6EB] px-5 py-4">
            <Button
              type="button"
              variant="outline"
              className="h-10 rounded-lg text-[#D92D20]"
              onClick={() => setMode("reject")}
            >
              Don&apos;t approve
            </Button>
            <div className="flex gap-2">
              <Button
                type="button"
                variant="outline"
                className="h-10 rounded-lg"
                onClick={() => void handleAskDocument()}
              >
                Ask for a document
              </Button>
              <Button
                type="button"
                className="btn-primary h-10 rounded-lg"
                disabled={reviewingApplication || !selectedWarehouseId}
                onClick={() => void handleApprove()}
              >
                Approve rider
              </Button>
            </div>
          </div>
        </div>
      )}
    </SlideOver>
  );
}

function Avatar({ name, src }: { name: string; src?: string | null }) {
  const tone = riderAvatarTone(name);
  if (src) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img src={src} alt={name} className="size-10 shrink-0 rounded-full object-cover" />
    );
  }
  return (
    <span
      className="inline-flex size-10 shrink-0 items-center justify-center rounded-full text-sm font-semibold"
      style={{ backgroundColor: tone.bg, color: tone.text }}
    >
      {riderInitials(name)}
    </span>
  );
}

export const ApplicationReviewModal = ApplicationReviewDrawer;
