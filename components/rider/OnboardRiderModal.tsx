"use client";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { RIDERS_API } from "@/data/riders";
import api from "@/lib/api";
import { cn } from "@/lib/utils";
import { useRiderStore } from "@/store/useRiderStore";
import type {
  AdminRider,
  RiderDocument,
  RiderDocumentSlot,
  RiderDocumentsChecklist,
} from "@/types/RiderTypes";
import { Check, Loader2, MapPin, Phone, Upload, X } from "lucide-react";
import * as React from "react";
import { toast } from "sonner";

type VehicleTypeOption = {
  value: string;
  label: string;
  capacity_label?: string | null;
};

const ALLOWED_VEHICLE_VALUES = new Set(["motorcycle", "motorbike", "car"]);

type OnboardRiderModalProps = {
  isOpen: boolean;
  onClose: () => void;
  /** When set, the modal resumes onboarding for this rider instead of creating a new one. */
  resumeRider?: AdminRider | null;
};

function vehicleValue(raw?: string | null): string {
  const value = (raw ?? "").trim().toLowerCase();
  if (value === "car" || value.includes("car")) return "car";
  if (value === "motorcycle" || value.includes("motor") || value.includes("bike")) {
    return "motorcycle";
  }
  return "motorcycle";
}

function mergeSlots(documents: RiderDocument[]): RiderDocumentsChecklist {
  return {
    slots: DEFAULT_SLOTS.map((slot) => {
      const doc = documents.find(
        (item) => (item.document_type ?? item.type) === slot.document_type,
      );
      if (!doc) return slot;
      return {
        ...slot,
        state: doc.file_url || doc.status ? "uploaded" : slot.state,
        file_url: doc.file_url ?? null,
        attention_message: doc.attention_message ?? null,
        needs_attention: doc.needs_attention,
      };
    }),
  };
}

const DEFAULT_SLOTS: RiderDocumentSlot[] = [
  { document_type: "drivers_license", label: "Driver's licence", required: true, state: "missing" },
  { document_type: "vehicle_registration", label: "Vehicle papers", required: true, state: "missing" },
  { document_type: "passport_photo", label: "Passport photo", required: true, state: "missing" },
  { document_type: "guarantor_form", label: "Guarantor form", required: true, state: "missing" },
  { document_type: "medical_fitness", label: "Medical fitness (optional)", required: false, state: "not_added" },
];

export function OnboardRiderModal({ isOpen, onClose, resumeRider }: OnboardRiderModalProps) {
  const {
    createRider,
    updateRider,
    loadRiderForResume,
    creatingRider,
    uploadRiderDocument,
    sendOnboardingSms,
    warehouses,
    fetchRiders,
  } = useRiderStore();
  const [step, setStep] = React.useState<1 | 2>(1);
  const [riderId, setRiderId] = React.useState<number | null>(null);
  const [checklist, setChecklist] = React.useState<RiderDocumentsChecklist | null>(null);
  const [uploadingType, setUploadingType] = React.useState<string | null>(null);
  const [vehicleTypes, setVehicleTypes] = React.useState<VehicleTypeOption[]>(
    [],
  );
  const [loadingVehicleTypes, setLoadingVehicleTypes] = React.useState(false);
  const [form, setForm] = React.useState({
    full_name: "",
    phone_number: "",
    home_address: "",
    vehicle_type: "motorcycle",
    vehicle_plate_number: "",
    warehouse_id: "",
  });

  React.useEffect(() => {
    if (!isOpen) return;
    if (warehouses.length === 0) void fetchRiders({ page: 1 });
    let cancelled = false;
    setLoadingVehicleTypes(true);
    api
      .get<{ data?: VehicleTypeOption[] }>(RIDERS_API.vehicleTypes)
      .then(({ data }) => {
        if (cancelled) return;
        const raw = Array.isArray(data?.data) ? data.data : [];
        const filtered = raw.filter((item) =>
          ALLOWED_VEHICLE_VALUES.has((item.value ?? "").trim().toLowerCase()),
        );
        const options = filtered.length > 0 ? filtered : raw;
        setVehicleTypes(options);
        if (options.length > 0) {
          setForm((prev) => {
            const exists = options.some((opt) => opt.value === prev.vehicle_type);
            return exists ? prev : { ...prev, vehicle_type: options[0].value };
          });
        }
      })
      .catch(() => {
        if (!cancelled) setVehicleTypes([]);
      })
      .finally(() => {
        if (!cancelled) setLoadingVehicleTypes(false);
      });
    return () => {
      cancelled = true;
    };
  }, [isOpen, warehouses.length, fetchRiders]);

  React.useEffect(() => {
    if (!isOpen || !resumeRider) return;
    let cancelled = false;
    setRiderId(resumeRider.id);
    setForm({
      full_name: resumeRider.name ?? "",
      phone_number: resumeRider.phone_number || resumeRider.phone || "",
      home_address: resumeRider.home_address || resumeRider.address || "",
      vehicle_type: vehicleValue(resumeRider.vehicle_type),
      vehicle_plate_number: resumeRider.vehicle_plate_number ?? "",
      warehouse_id: resumeRider.warehouse_id != null ? String(resumeRider.warehouse_id) : "",
    });
    setChecklist(mergeSlots(resumeRider.documents ?? []));
    setStep(2);
    void loadRiderForResume(resumeRider.id).then((res) => {
      if (cancelled || !res) return;
      const { rider, documents } = res;
      setForm((prev) => ({
        full_name: rider.name || prev.full_name,
        phone_number: rider.phone_number || rider.phone || prev.phone_number,
        home_address: rider.home_address || rider.address || prev.home_address,
        vehicle_type: rider.vehicle_type ? vehicleValue(rider.vehicle_type) : prev.vehicle_type,
        vehicle_plate_number: rider.vehicle_plate_number || prev.vehicle_plate_number,
        warehouse_id: rider.warehouse_id != null ? String(rider.warehouse_id) : prev.warehouse_id,
      }));
      setChecklist(mergeSlots(documents));
    });
    return () => {
      cancelled = true;
    };
  }, [isOpen, resumeRider, loadRiderForResume]);

  const warehouseOptions = warehouses;
  const slots = checklist?.slots?.length ? checklist.slots : DEFAULT_SLOTS;

  const reset = () => {
    setStep(1);
    setRiderId(null);
    setChecklist(null);
    setForm({
      full_name: "",
      phone_number: "",
      home_address: "",
      vehicle_type: vehicleTypes[0]?.value ?? "motorcycle",
      vehicle_plate_number: "",
      warehouse_id: "",
    });
  };

  const handleClose = () => {
    reset();
    onClose();
  };

  const handleDetails = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!form.full_name.trim() || !form.phone_number.trim() || !form.home_address.trim()) {
      toast.error("Fill in the required rider details");
      return;
    }
    if (!form.vehicle_plate_number.trim() || !form.warehouse_id) {
      toast.error("Plate number and warehouse are required");
      return;
    }
    const details = {
      full_name: form.full_name,
      phone_number: form.phone_number,
      home_address: form.home_address,
      vehicle_type: form.vehicle_type,
      vehicle_plate_number: form.vehicle_plate_number,
      warehouse_id: Number(form.warehouse_id),
    };

    // Rider already exists (Back from step 2, or resumed) - edit instead of creating again.
    if (riderId) {
      const res = await updateRider(riderId, details);
      if (!res.ok) {
        toast.error(res.message ?? "Failed to update rider");
        return;
      }
      if (res.data?.documents_checklist) setChecklist(res.data.documents_checklist);
      setStep(2);
      return;
    }

    const res = await createRider({ ...details, send_sms: false });
    if (!res.ok || !res.data?.id) {
      toast.error(res.message ?? "Failed to add rider");
      return;
    }
    setRiderId(res.data.id);
    setChecklist(res.data.documents_checklist ?? null);
    setStep(2);
  };

  const handleUpload = async (slot: RiderDocumentSlot, file: File) => {
    if (!riderId) return;
    setUploadingType(slot.document_type);
    const res = await uploadRiderDocument(riderId, {
      document_type: slot.document_type,
      file,
    });
    setUploadingType(null);
    if (!res.ok) {
      toast.error(res.message ?? "Upload failed");
      return;
    }
    if (res.checklist) setChecklist(res.checklist);
    toast.success(res.message ?? "Uploaded");
  };

  const handleSmsLater = async () => {
    if (!riderId) return handleClose();
    const res = await sendOnboardingSms(riderId);
    if (res.ok) toast.success(res.message ?? "SMS sent");
    else toast.error(res.message ?? "Failed to send SMS");
    handleClose();
  };

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && handleClose()}>
      <DialogContent
        className="flex max-h-[90vh] w-[95vw] max-w-[640px] flex-col overflow-hidden p-0 sm:max-w-[640px]"
        showCloseButton={false}
      >
        <DialogHeader className="relative px-6 pt-6 pb-0">
          <button
            type="button"
            onClick={handleClose}
            className="absolute top-4 right-4 text-[#667085]"
            aria-label="Close"
          >
            <X className="size-4" />
          </button>
          <DialogTitle className="text-[18px] font-semibold text-[#101828]">
            {resumeRider ? "Resume onboarding" : "Onboard New Rider"}
          </DialogTitle>
          <DialogDescription className="text-[13px] text-[#667085]">
            {resumeRider
              ? `Pick up where ${resumeRider.name} left off`
              : "They get an SMS with a link to finish anything you skip"}
          </DialogDescription>
          <div className="mt-4 flex items-center gap-4 text-[13px]">
            <span className={cn("flex items-center gap-2", step === 1 ? "text-primary" : "text-[#027A48]")}>
              <span
                className={cn(
                  "flex size-5 items-center justify-center rounded-full text-[11px] font-semibold",
                  step === 1 ? "bg-primary text-white" : "bg-[#ECFDF3] text-[#027A48]",
                )}
              >
                {step === 1 ? "1" : <Check className="size-3" />}
              </span>
              Rider details
            </span>
            <span className="h-px w-8 bg-[#E4E6EB]" />
            <span className={cn("flex items-center gap-2", step === 2 ? "text-primary" : "text-[#667085]")}>
              <span
                className={cn(
                  "flex size-5 items-center justify-center rounded-full text-[11px] font-semibold",
                  step === 2 ? "bg-primary text-white" : "bg-[#F2F4F7] text-[#667085]",
                )}
              >
                2
              </span>
              Documents
            </span>
          </div>
        </DialogHeader>

        {step === 1 ? (
          <form onSubmit={handleDetails} className="flex min-h-0 flex-1 flex-col">
            <div className="flex-1 space-y-4 overflow-y-auto px-6 py-5">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <Label className="text-[13px]">
                    Full name <span className="text-[#D92D20]">*</span>
                  </Label>
                  <Input
                    value={form.full_name}
                    onChange={(e) => setForm((prev) => ({ ...prev, full_name: e.target.value }))}
                    className="mt-1.5 h-11 rounded-lg"
                  />
                </div>
                <div>
                  <Label className="text-[13px]">
                    Phone <span className="text-[#D92D20]">*</span>
                  </Label>
                  <div className="relative mt-1.5">
                    <Phone className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-[#98A2B3]" />
                    <Input
                      value={form.phone_number}
                      onChange={(e) => setForm((prev) => ({ ...prev, phone_number: e.target.value }))}
                      className="h-11 rounded-lg pl-9"
                    />
                  </div>
                  <p className="mt-1 text-[12px] text-[#98A2B3]">Used to log in to the Rider app</p>
                </div>
              </div>
              <div>
                <Label className="text-[13px]">
                  Home address <span className="text-[#D92D20]">*</span>
                </Label>
                <div className="relative mt-1.5">
                  <MapPin className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-[#98A2B3]" />
                  <Input
                    value={form.home_address}
                    onChange={(e) => setForm((prev) => ({ ...prev, home_address: e.target.value }))}
                    className="h-11 rounded-lg pl-9"
                  />
                </div>
              </div>
              <div>
                <p className="mb-2 text-[13px] font-medium">
                  Vehicle <span className="text-[#D92D20]">*</span>
                </p>
                {loadingVehicleTypes && vehicleTypes.length === 0 ? (
                  <div className="flex items-center gap-2 rounded-xl border border-[#E4E6EB] px-3 py-3 text-[13px] text-[#667085]">
                    <Loader2 className="size-4 animate-spin text-primary" />
                    Loading vehicle types…
                  </div>
                ) : (
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                    {vehicleTypes.map((vehicle) => (
                      <button
                        key={vehicle.value}
                        type="button"
                        onClick={() =>
                          setForm((prev) => ({
                            ...prev,
                            vehicle_type: vehicle.value,
                          }))
                        }
                        className={cn(
                          "rounded-xl border px-3 py-3 text-left cursor-pointer",
                          form.vehicle_type === vehicle.value
                            ? "border-primary bg-[#EEF4FF]"
                            : "border-[#E4E6EB]",
                        )}
                      >
                        <p className="text-[13px] font-medium text-[#101828]">
                          {vehicle.label}
                        </p>
                        {vehicle.capacity_label ? (
                          <p className="text-[12px] text-[#667085]">
                            {vehicle.capacity_label}
                          </p>
                        ) : null}
                      </button>
                    ))}
                  </div>
                )}
              </div>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <Label className="text-[13px]">
                    Plate number <span className="text-[#D92D20]">*</span>
                  </Label>
                  <Input
                    value={form.vehicle_plate_number}
                    onChange={(e) =>
                      setForm((prev) => ({ ...prev, vehicle_plate_number: e.target.value }))
                    }
                    className="mt-1.5 h-11 rounded-lg"
                  />
                </div>
                <div>
                  <Label className="text-[13px]">
                    Warehouse <span className="text-[#D92D20]">*</span>
                  </Label>
                  <select
                    value={form.warehouse_id}
                    onChange={(e) => setForm((prev) => ({ ...prev, warehouse_id: e.target.value }))}
                    className="mt-1.5 h-11 w-full rounded-lg border border-[#D0D5DD] bg-white px-3 text-[13px]"
                  >
                    <option value="">Select warehouse</option>
                    {warehouseOptions.map((warehouse) => (
                      <option key={warehouse.id} value={warehouse.id}>
                        {warehouse.name}
                      </option>
                    ))}
                  </select>
                  <p className="mt-1 text-[12px] text-[#98A2B3]">
                    Gets broadcasts only within 100 m of it
                  </p>
                </div>
              </div>
            </div>
            <div className="flex justify-end gap-2 border-t border-[#EAECF0] px-6 py-4">
              <Button type="button" variant="outline" className="h-10 rounded-lg" onClick={handleClose}>
                Cancel
              </Button>
              <Button type="submit" disabled={creatingRider} className="btn-primary h-10 rounded-lg">
                {creatingRider ? "Saving…" : riderId ? "Save and continue" : "Next: Documents"}
              </Button>
            </div>
          </form>
        ) : (
          <div className="flex min-h-0 flex-1 flex-col">
            <div className="flex-1 space-y-2 overflow-y-auto px-6 py-5">
              {slots.map((slot) => (
                <DocumentSlotRow
                  key={slot.document_type}
                  slot={slot}
                  uploading={uploadingType === slot.document_type}
                  onFile={(file) => void handleUpload(slot, file)}
                />
              ))}
            </div>
            <div className="flex items-center justify-between gap-2 border-t border-[#EAECF0] px-6 py-4">
              <Button type="button" variant="outline" className="h-10 rounded-lg" onClick={() => setStep(1)}>
                Back
              </Button>
              <div className="flex gap-2">
                <Button type="button" variant="outline" className="h-10 rounded-lg" onClick={() => void handleSmsLater()}>
                  Send SMS, finish later
                </Button>
                <Button type="button" className="btn-primary h-10 rounded-lg" onClick={handleClose}>
                  Add rider
                </Button>
              </div>
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}

function DocumentSlotRow({
  slot,
  uploading,
  onFile,
}: {
  slot: RiderDocumentSlot;
  uploading: boolean;
  onFile: (file: File) => void;
}) {
  const inputRef = React.useRef<HTMLInputElement>(null);
  const ready = slot.state === "uploaded" || Boolean(slot.file_url);
  return (
    <div className="flex items-center gap-3 rounded-xl border border-[#E4E6EB] px-3 py-3">
      <span
        className={cn(
          "flex size-6 items-center justify-center rounded-full",
          ready ? "bg-[#ECFDF3] text-[#027A48]" : "bg-[#F2F4F7] text-[#98A2B3]",
        )}
      >
        <Check className="size-3.5" />
      </span>
      <div className="min-w-0 flex-1">
        <p className="text-[13px] font-medium text-[#101828]">{slot.label}</p>
        <p className="text-[12px] text-[#98A2B3]">
          {uploading
            ? "Uploading…"
            : slot.attention_message || (ready ? "Uploaded" : "Not added yet")}
        </p>
      </div>
      <input
        ref={inputRef}
        type="file"
        accept="image/*,application/pdf"
        className="hidden"
        onChange={(event) => {
          const file = event.target.files?.[0];
          event.target.value = "";
          if (file) onFile(file);
        }}
      />
      <Button
        type="button"
        variant="outline"
        className="h-8 rounded-lg px-3 text-[12px]"
        onClick={() => inputRef.current?.click()}
      >
        <Upload className="size-3.5" />
        {ready ? "Replace" : "Upload"}
      </Button>
    </div>
  );
}
