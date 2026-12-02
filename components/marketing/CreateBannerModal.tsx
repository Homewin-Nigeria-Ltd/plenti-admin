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
import { Check, Upload, X } from "lucide-react";
import { toast } from "sonner";
import { useMarketingStore } from "@/store/useMarketingStore";
import { useFilePreview } from "@/lib/useFilePreview";
import { uploadImage } from "@/lib/upload";
import { cn } from "@/lib/utils";
import type { Banner } from "@/types/MarketingTypes";

type CreateBannerModalProps = {
  isOpen: boolean;
  onClose: () => void;
  banner?: Banner | null;
};

function placementKey(value: string, position: number): string {
  return `${value}::${position}`;
}

function parsePlacementKey(key: string): { value: string; position: number } | null {
  const idx = key.lastIndexOf("::");
  if (idx < 0) return null;
  const value = key.slice(0, idx);
  const position = Number(key.slice(idx + 2));
  if (!value || !Number.isFinite(position)) return null;
  return { value, position };
}

function isAllAudience(value: string): boolean {
  return ["all", "all_customers", "everyone"].includes(value.trim().toLowerCase());
}

function toDateTimeLocal(iso?: string | null): string {
  if (!iso) return "";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  const kb = bytes / 1024;
  if (kb < 1024) return `${Math.round(kb)} KB`;
  return `${(kb / 1024).toFixed(1).replace(/\.0$/, "")} MB`;
}

function useImageMeta(file: File | null) {
  const [meta, setMeta] = React.useState<{ width: number; height: number } | null>(
    null,
  );

  React.useEffect(() => {
    if (!file) {
      setMeta(null);
      return;
    }
    const url = URL.createObjectURL(file);
    const img = new window.Image();
    img.onload = () => {
      setMeta({ width: img.naturalWidth, height: img.naturalHeight });
      URL.revokeObjectURL(url);
    };
    img.onerror = () => {
      setMeta(null);
      URL.revokeObjectURL(url);
    };
    img.src = url;
    return () => URL.revokeObjectURL(url);
  }, [file]);

  return meta;
}

export function CreateBannerModal({ isOpen, onClose, banner = null }: CreateBannerModalProps) {
  const {
    createBanner,
    updateBanner,
    creatingBanner,
    updatingBanner,
    fetchBannerOptions,
    bannerOptions,
  } = useMarketingStore();
  const isEdit = Boolean(banner);
  const [title, setTitle] = React.useState("");
  const [placement, setPlacement] = React.useState("");
  const [linkType, setLinkType] = React.useState("");
  const [linkUrl, setLinkUrl] = React.useState("");
  const [startsAt, setStartsAt] = React.useState("");
  const [endsAt, setEndsAt] = React.useState("");
  const [audiences, setAudiences] = React.useState<string[]>([]);
  const [selectedFile, setSelectedFile] = React.useState<File | null>(null);
  const [uploading, setUploading] = React.useState(false);
  const fileInputRef = React.useRef<HTMLInputElement | null>(null);
  const previewUrl = useFilePreview(selectedFile);
  const imageMeta = useImageMeta(selectedFile);

  const reset = () => {
    setTitle("");
    setPlacement("");
    setLinkType("");
    setLinkUrl("");
    setStartsAt("");
    setEndsAt("");
    setAudiences([]);
    setSelectedFile(null);
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  React.useEffect(() => {
    if (!isOpen) return;
    void fetchBannerOptions();
    if (banner) {
      setTitle(banner.title ?? "");
      setLinkType(banner.link_type ?? "");
      setLinkUrl(banner.link_url || banner.redirect_url || "");
      setStartsAt(toDateTimeLocal(banner.starts_at));
      setEndsAt(toDateTimeLocal(banner.ends_at));
      setAudiences(banner.target_cities ?? []);
      setPlacement(
        placementKey(banner.screen_location || banner.slot || "home", banner.position || 1),
      );
      setSelectedFile(null);
      if (fileInputRef.current) fileInputRef.current.value = "";
      return;
    }
    reset();
  }, [isOpen, banner, fetchBannerOptions]);

  const placements = bannerOptions.placements;
  const linkTypes = bannerOptions.link_type_options;
  const audienceOptions = bannerOptions.audiences;
  const hasAllAudience = audienceOptions.some((item) => isAllAudience(item.value));

  React.useEffect(() => {
    if (!placements.length) return;
    setPlacement((current) => {
      if (current && placements.some((item) => placementKey(item.value, item.position) === current)) {
        return current;
      }
      const first = placements[0];
      return first ? placementKey(first.value, first.position) : "";
    });
  }, [placements]);

  const handleClose = () => {
    reset();
    onClose();
  };

  const handleFile = (file: File | undefined | null) => {
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      toast.error("Choose a JPG or PNG image");
      return;
    }
    setSelectedFile(file);
  };

  const submit = async (asDraft: boolean) => {
    if (!title.trim()) {
      toast.error("Enter a banner name");
      return;
    }
    if (!linkType) {
      toast.error("Choose what tapping opens");
      return;
    }
    let imageUrl = banner?.image_url ?? "";
    if (selectedFile) {
      setUploading(true);
      const uploaded = await uploadImage(selectedFile, "banners");
      setUploading(false);
      if (!uploaded.ok) {
        toast.error(uploaded.error);
        return;
      }
      imageUrl = uploaded.url;
    }
    if (!imageUrl) {
      toast.error("Add a banner image");
      return;
    }
    const url = linkUrl.trim();
    const selected = parsePlacementKey(placement);
    const startIso = startsAt ? new Date(startsAt).toISOString() : null;
    const endIso = endsAt ? new Date(endsAt).toISOString() : null;
    const targetCities = audiences.filter((item) => !isAllAudience(item));
    const payload = {
      title: title.trim(),
      image_url: imageUrl,
      link_type: linkType,
      link_url: linkType === "none" ? null : url || null,
      screen_location: selected?.value ?? null,
      position: selected?.position ?? null,
      is_active: !asDraft,
      start_date: startIso,
      end_date: endIso,
      target_cities: targetCities,
      slot: selected?.value,
      redirect_url: linkType === "none" ? null : url || null,
      starts_at: startIso,
      ends_at: endIso,
    };
    const ok = banner
      ? await updateBanner(banner.id, payload)
      : await createBanner(payload);
    if (!ok) {
      toast.error(banner ? "Failed to update banner" : "Failed to create banner");
      return;
    }
    toast.success(
      banner
        ? "Banner updated"
        : asDraft
          ? "Banner saved as draft"
          : "Banner scheduled",
    );
    handleClose();
  };

  const toggleAudience = (value: string) => {
    if (isAllAudience(value)) {
      setAudiences([]);
      return;
    }
    setAudiences((prev) =>
      prev.includes(value) ? prev.filter((item) => item !== value) : [...prev.filter((item) => !isAllAudience(item)), value],
    );
  };

  const allCustomers = audiences.length === 0;
  const saving = creatingBanner || updatingBanner || uploading;
  const imageSrc = previewUrl || banner?.image_url || "";
  const hasImage = Boolean(selectedFile || banner?.image_url);

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && handleClose()}>
      <DialogContent
        showCloseButton={false}
        className="max-h-[92vh] w-[95vw] max-w-[920px] sm:max-w-[920px] overflow-y-auto p-0"
      >
        <DialogHeader className="relative border-b border-[#EAECF0] px-6 py-5">
            <DialogTitle className="text-[18px] font-semibold text-[#101828]">
            {isEdit ? "Edit banner" : "New banner"}
          </DialogTitle>
          <DialogDescription className="text-[13px] text-[#667085]">
            Shown in the customer app
          </DialogDescription>
          <button
            type="button"
            onClick={handleClose}
            className="absolute top-5 right-5 size-8 rounded-full bg-primary/10 flex items-center justify-center"
            aria-label="Close"
          >
            <X className="size-4 text-primary" />
          </button>
        </DialogHeader>

        <div className="grid gap-6 px-6 py-5 lg:grid-cols-[1fr_220px]">
          <div className="space-y-4">
            <div>
              <Label className="text-[13px] font-medium">
                Banner image <span className="text-[#D92D20]">*</span>
              </Label>
              {hasImage ? (
                <div className="mt-2 flex items-center gap-3 rounded-xl border border-[#EAECF0] bg-white px-3 py-3">
                  <div
                    className="size-12 shrink-0 overflow-hidden rounded-lg bg-[#F2F4F7]"
                    style={
                      imageSrc
                        ? {
                            backgroundImage: `url(${imageSrc})`,
                            backgroundSize: "cover",
                            backgroundPosition: "center",
                          }
                        : undefined
                    }
                  />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[13px] font-medium text-[#101828]">
                      {selectedFile?.name || "Current image"}
                    </p>
                    <p className="mt-0.5 text-[12px] text-[#667085]">
                      {selectedFile && imageMeta
                        ? `${imageMeta.width} × ${imageMeta.height} · ${formatFileSize(selectedFile.size)}`
                        : "Replace to change this image"}
                    </p>
                  </div>
                  <Button
                    type="button"
                    variant="outline"
                    className="h-9 rounded-lg"
                    onClick={() => fileInputRef.current?.click()}
                  >
                    Replace
                  </Button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  onDragOver={(e) => e.preventDefault()}
                  onDrop={(e) => {
                    e.preventDefault();
                    handleFile(e.dataTransfer.files[0]);
                  }}
                  className="mt-2 flex w-full flex-col items-center justify-center rounded-xl border border-dashed border-[#D0D5DD] bg-[#F9FAFB] px-4 py-8 text-center"
                >
                  <Upload className="mb-2 size-5 text-[#667085]" />
                  <p className="text-[13px] text-[#344054]">Drop an image or browse</p>
                </button>
              )}
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => handleFile(e.target.files?.[0] ?? null)}
              />
              <p className="mt-2 text-[12px] text-[#98A2B3]">
                {bannerOptions.image_hint ||
                  "1200 × 400 or larger, JPG or PNG, under 2 MB. Keep text inside the middle 80%."}
              </p>
            </div>

            <div>
              <Label className="text-[13px]">
                Name <span className="text-[#D92D20]">*</span>
              </Label>
              <Input
                className="mt-1.5 h-11 rounded-lg"
                placeholder="Enter name"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
              />
              <p className="mt-1 text-[12px] text-[#98A2B3]">Only admins see this</p>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <Label className="text-[13px]">Where it shows</Label>
                <select
                  value={placement}
                  onChange={(e) => setPlacement(e.target.value)}
                  className="mt-1.5 h-11 w-full rounded-lg border border-[#D0D5DD] bg-white px-3 text-[13px]"
                >
                  {placements.map((option) => (
                    <option
                      key={placementKey(option.value, option.position)}
                      value={placementKey(option.value, option.position)}
                    >
                      {option.label}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <Label className="text-[13px]">
                  Tapping opens <span className="text-[#D92D20]">*</span>
                </Label>
                <select
                  value={linkType}
                  onChange={(e) => {
                    setLinkType(e.target.value);
                    setLinkUrl("");
                  }}
                  className="mt-1.5 h-11 w-full rounded-lg border border-[#D0D5DD] bg-white px-3 text-[13px]"
                >
                  <option value="">Choose a screen</option>
                  {linkTypes.map((type) => (
                    <option key={type.value} value={type.value}>
                      {type.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {linkType && linkType !== "none" ? (
              <div>
                <Label className="text-[13px]">
                  {linkType === "category" ? "Category link" : "Link"}
                </Label>
                <Input
                  className="mt-1.5 h-11 rounded-lg"
                  placeholder={
                    linkType === "category"
                      ? "Enter category link"
                      : "Enter link"
                  }
                  value={linkUrl}
                  onChange={(e) => setLinkUrl(e.target.value)}
                />
              </div>
            ) : null}

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <Label className="text-[13px]">Starts</Label>
                <Input
                  type="datetime-local"
                  className="mt-1.5 h-11 rounded-lg"
                  value={startsAt}
                  onChange={(e) => setStartsAt(e.target.value)}
                />
              </div>
              <div>
                <Label className="text-[13px]">Ends</Label>
                <Input
                  type="datetime-local"
                  className="mt-1.5 h-11 rounded-lg"
                  value={endsAt}
                  onChange={(e) => setEndsAt(e.target.value)}
                />
              </div>
            </div>

            <div>
              <Label className="text-[13px]">Who sees it</Label>
              <div className="mt-2 flex flex-wrap gap-2">
                {!hasAllAudience ? (
                  <button
                    type="button"
                    onClick={() => setAudiences([])}
                    className={cn(
                      "inline-flex h-8 items-center gap-1 rounded-full border px-3 text-[12px] font-medium",
                      allCustomers
                        ? "border-primary bg-primary/10 text-primary"
                        : "border-[#EAECF0] text-[#344054]",
                    )}
                  >
                    {allCustomers ? <Check className="size-3.5" strokeWidth={2.5} /> : null}
                    All customers
                  </button>
                ) : null}
                {audienceOptions.map((item) => {
                  const selected = isAllAudience(item.value)
                    ? allCustomers
                    : audiences.includes(item.value);
                  return (
                    <button
                      key={item.value}
                      type="button"
                      onClick={() => toggleAudience(item.value)}
                      className={cn(
                        "inline-flex h-8 items-center gap-1 rounded-full border px-3 text-[12px] font-medium",
                        selected
                          ? "border-primary bg-primary/10 text-primary"
                          : "border-[#EAECF0] text-[#344054]",
                      )}
                    >
                      {selected ? <Check className="size-3.5" strokeWidth={2.5} /> : null}
                      {item.label}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          <div className="hidden lg:block">
            <p className="mb-2 text-[12px] font-medium text-[#667085]">Preview</p>
            <div className="mx-auto w-[196px] overflow-hidden rounded-[32px] border-[8px] border-[#101828] bg-[#F2F4F7]">
              <div className="bg-white px-3 pt-2.5 pb-2">
                <div className="flex items-center justify-between text-[10px] font-medium text-[#101828]">
                  <span>9:41</span>
                  <span>Plenti</span>
                </div>
                <div className="mt-2 flex h-7 items-center rounded-full bg-[#F2F4F7] px-3 text-[10px] text-[#98A2B3]">
                  Search
                </div>
              </div>
              <div className="space-y-2 px-2 pb-3 pt-2">
                <div
                  className="h-[86px] overflow-hidden rounded-xl bg-[#C7D2FE]"
                  style={
                    imageSrc
                      ? {
                          backgroundImage: `url(${imageSrc})`,
                          backgroundSize: "cover",
                          backgroundPosition: "center",
                        }
                      : undefined
                  }
                />
                <div className="grid grid-cols-2 gap-2">
                  <div className="h-16 rounded-xl bg-[#E4E6EB]" />
                  <div className="h-16 rounded-xl bg-[#E4E6EB]" />
                  <div className="h-16 rounded-xl bg-[#E4E6EB]" />
                  <div className="h-16 rounded-xl bg-[#E4E6EB]" />
                </div>
              </div>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#EAECF0] px-6 py-4">
          <Button
            type="button"
            variant="ghost"
            className="h-10"
            disabled={saving}
            onClick={() => submit(true)}
          >
            Save as draft
          </Button>
          <div className="flex gap-2">
            <Button type="button" variant="outline" className="h-10 rounded-lg" onClick={handleClose}>
              Cancel
            </Button>
            <Button
              type="button"
              className="h-10 rounded-lg btn-primary"
              disabled={saving}
              onClick={() => submit(false)}
            >
              {saving ? "Saving…" : isEdit ? "Save banner" : "Schedule banner"}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
