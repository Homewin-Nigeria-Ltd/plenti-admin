"use client";

import * as React from "react";
import {
  Laptop,
  Loader2,
  Mail,
  MapPin,
  Monitor,
  Phone,
  Smartphone,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Skeleton } from "@/components/ui/skeleton";
import { useAccountStore } from "@/store/useAccountStore";
import { hasAnyRole } from "@/lib/permissions";
import { uploadImage } from "@/lib/upload";
import { ChangePasswordModal } from "./ChangePasswordModal";
import type { AccountBusinessSettings } from "@/types/UserTypes";

const BUSINESS_DEFAULTS = {
  businessName: "Plenti Commerce Ltd",
  customerName: "Plenti",
  supportPhone: "0700 753 6841",
  supportEmail: "help@plenti.ng",
  headOffice: "22 Aba Road, Port Harcourt, Rivers",
  currency: "ngn",
  timezone: "wat",
  dateFormat: "dmy",
};

function sessionIcon(device: string | null) {
  const value = (device ?? "").toLowerCase();
  if (
    value.includes("iphone") ||
    value.includes("android") ||
    value.includes("mobile") ||
    value.includes("phone")
  ) {
    return Smartphone;
  }
  if (
    value.includes("windows") ||
    value.includes("linux") ||
    value.includes("desktop") ||
    value.includes("edge")
  ) {
    return Monitor;
  }
  return Laptop;
}

function relativeTime(iso: string | null | undefined): string | null {
  if (!iso) return null;
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return null;
  const minutes = Math.max(0, Math.floor((Date.now() - date.getTime()) / 60000));
  if (minutes < 1) return "Just now";
  if (minutes < 60) return `${minutes} min ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours} hour${hours === 1 ? "" : "s"} ago`;
  const days = Math.floor(hours / 24);
  return `${days} day${days === 1 ? "" : "s"} ago`;
}

function sessionLabel(session: {
  device: string | null;
  ip_address: string | null;
  last_used_at: string | null;
  signed_in_at: string;
  is_current: boolean;
}): string {
  const device = session.device?.trim() || "Unknown device";
  if (session.is_current) {
    return session.ip_address ? `${device} · ${session.ip_address}` : device;
  }
  const when =
    relativeTime(session.last_used_at) ?? relativeTime(session.signed_in_at);
  return when ? `${device} · ${when}` : device;
}

type FormState = {
  businessName: string;
  customerName: string;
  supportPhone: string;
  supportEmail: string;
  headOffice: string;
  currency: string;
  timezone: string;
  dateFormat: string;
  name: string;
  email: string;
  twoStep: boolean;
};

function currencyToForm(value: string) {
  const v = value.trim().toUpperCase();
  if (v === "USD") return "usd";
  return "ngn";
}

function timezoneToForm(value: string) {
  const v = value.trim().toLowerCase();
  if (v === "gmt" || v === "utc" || v === "europe/london") return "gmt";
  return "wat";
}

function dateFormatToForm(value: string) {
  const v = value.trim();
  if (v === "d/m/Y" || v === "d/m/y") return "slash";
  if (v === "Y-m-d") return "iso";
  return "dmy";
}

function currencyToApi(value: string) {
  return value === "usd" ? "USD" : "NGN";
}

function timezoneToApi(value: string) {
  return value === "gmt" ? "GMT" : "Africa/Lagos";
}

function dateFormatToApi(value: string) {
  if (value === "slash") return "d/m/Y";
  if (value === "iso") return "Y-m-d";
  return "j M Y";
}

function accountForm(
  name: string,
  email = "",
  business?: AccountBusinessSettings | null,
): FormState {
  return {
    businessName: business?.business_name || BUSINESS_DEFAULTS.businessName,
    customerName: business?.display_name || BUSINESS_DEFAULTS.customerName,
    supportPhone: business?.support_phone || BUSINESS_DEFAULTS.supportPhone,
    supportEmail: business?.support_email || BUSINESS_DEFAULTS.supportEmail,
    headOffice: business?.head_office || BUSINESS_DEFAULTS.headOffice,
    currency: business ? currencyToForm(business.currency) : BUSINESS_DEFAULTS.currency,
    timezone: business ? timezoneToForm(business.time_zone) : BUSINESS_DEFAULTS.timezone,
    dateFormat: business
      ? dateFormatToForm(business.date_format)
      : BUSINESS_DEFAULTS.dateFormat,
    name,
    email,
    twoStep: true,
  };
}

export default function AccountSettings() {
  const {
    account,
    fetchAccountSettings,
    fetchSessions,
    deleteSession,
    sessions,
    loadingSessions,
    deletingSessionId,
    businessSettings,
    saveAccountSettings,
    updatingProfile,
  } = useAccountStore();
  const [form, setForm] = React.useState<FormState>(accountForm(""));
  const [saved, setSaved] = React.useState<FormState>(accountForm(""));
  const [logoUrl, setLogoUrl] = React.useState<string | null>(null);
  const [avatarUrl, setAvatarUrl] = React.useState<string | null>(null);
  const [logoTouched, setLogoTouched] = React.useState(false);
  const [avatarTouched, setAvatarTouched] = React.useState(false);
  const [uploadingLogo, setUploadingLogo] = React.useState(false);
  const [uploadingAvatar, setUploadingAvatar] = React.useState(false);
  const [passwordOpen, setPasswordOpen] = React.useState(false);
  const [pageReady, setPageReady] = React.useState(false);
  const fileRef = React.useRef<HTMLInputElement>(null);
  const avatarRef = React.useRef<HTMLInputElement>(null);

  React.useEffect(() => {
    let cancelled = false;
    void (async () => {
      await fetchAccountSettings();
      if (!cancelled) setPageReady(true);
    })();
    void fetchSessions();
    return () => {
      cancelled = true;
    };
  }, [fetchAccountSettings, fetchSessions]);

  React.useEffect(() => {
    if (!account) return;
    const next = accountForm(account.name, account.email, businessSettings);
    setForm(next);
    setSaved(next);
    if (!logoTouched) setLogoUrl(businessSettings?.logo_url ?? null);
    if (!avatarTouched) setAvatarUrl(account.avatar_url ?? null);
  }, [account, businessSettings, logoTouched, avatarTouched]);

  const canEditBusiness =
    hasAnyRole(account, ["super-admin", "super_admin"]) ||
    /super[-_\s]?admin/i.test(account?.role ?? "") ||
    (account?.roles ?? []).some((role) =>
      /super[-_\s]?admin/i.test(`${role.slug ?? ""} ${role.name ?? ""}`),
    );

  const displayLogoUrl = logoTouched
    ? logoUrl
    : (businessSettings?.logo_url ?? logoUrl);
  const displayAvatarUrl = avatarTouched
    ? avatarUrl
    : (account?.avatar_url ?? avatarUrl);

  const imagesDirty = logoTouched || avatarTouched;
  const dirty =
    JSON.stringify(form) !== JSON.stringify(saved) || imagesDirty;

  const setField = <K extends keyof FormState>(key: K, value: FormState[K]) => {
    setForm((prev) => ({ ...prev, [key]: value }));
  };

  const handleDiscard = () => {
    setForm(saved);
    setLogoUrl(businessSettings?.logo_url ?? null);
    setAvatarUrl(account?.avatar_url ?? null);
    setLogoTouched(false);
    setAvatarTouched(false);
    if (fileRef.current) fileRef.current.value = "";
    if (avatarRef.current) avatarRef.current.value = "";
  };

  const handleSave = async () => {
    const name = form.name.trim();
    const email = form.email.trim();
    if (!name) {
      toast.error("Please enter your name");
      return;
    }
    if (!email) {
      toast.error("Please enter your email");
      return;
    }

    const payload: {
      business?: {
        logo_url: string | null;
        business_name: string;
        display_name: string;
        support_phone: string;
        support_email: string;
        head_office: string;
        currency: string;
        time_zone: string;
        date_format: string;
      };
      account: {
        name: string;
        email: string;
        avatar_url: string | null;
      };
    } = {
      account: {
        name,
        email,
        avatar_url: displayAvatarUrl,
      },
    };

    if (canEditBusiness) {
      payload.business = {
        logo_url: displayLogoUrl,
        business_name: form.businessName.trim(),
        display_name: form.customerName.trim(),
        support_phone: form.supportPhone.trim(),
        support_email: form.supportEmail.trim(),
        head_office: form.headOffice.trim(),
        currency: currencyToApi(form.currency),
        time_zone: timezoneToApi(form.timezone),
        date_format: dateFormatToApi(form.dateFormat),
      };
    }

    const ok = await saveAccountSettings(payload);
    if (!ok) {
      toast.error(
        useAccountStore.getState().updateProfileError ??
          "Could not save account settings",
      );
      return;
    }
    setSaved(form);
    setLogoTouched(false);
    setAvatarTouched(false);
    toast.success("Settings saved");
  };

  const uploadSelectedImage = async (
    file: File | undefined,
    input: HTMLInputElement | null,
    kind: "logo" | "avatar",
  ) => {
    if (input) input.value = "";
    if (!file || !file.type.startsWith("image/")) {
      if (file) toast.error("Please select a PNG or JPG.");
      return;
    }

    if (kind === "logo") setUploadingLogo(true);
    else setUploadingAvatar(true);

    const result = await uploadImage(
      file,
      kind === "logo" ? "logos" : "avatars",
    );

    if (kind === "logo") setUploadingLogo(false);
    else setUploadingAvatar(false);

    if (!result.ok) {
      toast.error(result.error);
      return;
    }

    if (kind === "logo") {
      setLogoUrl(result.url);
      setLogoTouched(true);
      toast.success("Logo ready — save changes to apply");
      return;
    }

    setAvatarUrl(result.url);
    setAvatarTouched(true);
    toast.success("Photo ready — save changes to apply");
  };

  const handleLogo = (event: React.ChangeEvent<HTMLInputElement>) => {
    void uploadSelectedImage(event.target.files?.[0], fileRef.current, "logo");
  };

  const handleAvatar = (event: React.ChangeEvent<HTMLInputElement>) => {
    void uploadSelectedImage(
      event.target.files?.[0],
      avatarRef.current,
      "avatar",
    );
  };

  const handleRemoveLogo = () => {
    setLogoUrl(null);
    setLogoTouched(true);
    if (fileRef.current) fileRef.current.value = "";
  };

  const handleRemoveAvatar = () => {
    setAvatarUrl(null);
    setAvatarTouched(true);
    if (avatarRef.current) avatarRef.current.value = "";
  };

  const accountInitials = (form.name || account?.name || "A")
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part.charAt(0).toUpperCase())
    .join("");

  const logoLetter = (form.customerName || form.businessName || "P")
    .trim()
    .charAt(0)
    .toUpperCase();

  if (!pageReady) {
    return (
      <div className="flex min-h-[360px] items-center justify-center">
        <Loader2 className="size-8 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h1 className="text-[24px] leading-8 font-semibold tracking-tight text-[#101828]">
            Account Settings
          </h1>
          <p className="mt-1 text-sm text-[#667085]">
            Business details and your own login
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button
            type="button"
            variant="outline"
            className="h-9 rounded-lg border-[#D0D5DD] bg-white px-3 text-[13px] font-medium text-[#344054]"
            disabled={!dirty || updatingProfile}
            onClick={handleDiscard}
          >
            Discard
          </Button>
          <Button
            type="button"
            className="h-9 rounded-lg bg-primary px-3 text-[13px] font-medium text-white hover:bg-primary/90"
            disabled={
              updatingProfile || uploadingLogo || uploadingAvatar || !dirty
            }
            onClick={() => void handleSave()}
          >
            {updatingProfile ? "Saving…" : "Save changes"}
          </Button>
        </div>
      </div>

      <section className="rounded-xl border border-[#E4E6EB] bg-white p-4 sm:p-5">
        <h2 className="mb-4 text-[15px] font-semibold text-[#101828]">
          Business
        </h2>
        <div className="mb-5 flex items-center gap-4">
          <button
            type="button"
            className="relative flex size-14 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-primary text-xl font-semibold text-white disabled:opacity-70"
            disabled={!canEditBusiness || uploadingLogo}
            onClick={() => fileRef.current?.click()}
          >
            {displayLogoUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={displayLogoUrl}
                alt="Business logo"
                className="size-full object-cover"
              />
            ) : (
              logoLetter
            )}
            {uploadingLogo ? (
              <span className="absolute inset-0 flex items-center justify-center bg-black/40">
                <Loader2 className="size-5 animate-spin text-white" />
              </span>
            ) : null}
          </button>
          <div>
            <p className="text-[13px] text-[#667085]">
              Logo · shows in the app, emails and invoices
            </p>
            <div className="mt-1.5 flex items-center gap-3">
              <input
                ref={fileRef}
                type="file"
                accept="image/png,image/jpeg,image/jpg,image/webp"
                className="hidden"
                onChange={handleLogo}
              />
              <button
                type="button"
                className="text-[13px] font-medium text-primary disabled:text-[#98A2B3]"
                disabled={!canEditBusiness || uploadingLogo}
                onClick={() => fileRef.current?.click()}
              >
                {uploadingLogo ? "Uploading…" : "Upload new"}
              </button>
              <button
                type="button"
                className="text-[13px] font-medium text-[#667085] disabled:text-[#98A2B3]"
                disabled={!canEditBusiness || uploadingLogo || !displayLogoUrl}
                onClick={handleRemoveLogo}
              >
                Remove
              </button>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Field label="Business name">
            <Input
              value={form.businessName}
              onChange={(e) => setField("businessName", e.target.value)}
              disabled={!canEditBusiness}
              className={fieldClass}
            />
          </Field>
          <Field label="Name customers see">
            <Input
              value={form.customerName}
              onChange={(e) => setField("customerName", e.target.value)}
              disabled={!canEditBusiness}
              className={fieldClass}
            />
          </Field>
          <Field label="Support phone">
            <IconInput icon={Phone}>
              <Input
                value={form.supportPhone}
                onChange={(e) => setField("supportPhone", e.target.value)}
                disabled={!canEditBusiness}
                className={`${fieldClass} pl-9`}
              />
            </IconInput>
          </Field>
          <Field label="Support email">
            <IconInput icon={Mail}>
              <Input
                value={form.supportEmail}
                onChange={(e) => setField("supportEmail", e.target.value)}
                disabled={!canEditBusiness}
                className={`${fieldClass} pl-9`}
              />
            </IconInput>
          </Field>
        </div>
        <div className="mt-4">
          <Field label="Head office">
            <IconInput icon={MapPin}>
              <Input
                value={form.headOffice}
                onChange={(e) => setField("headOffice", e.target.value)}
                disabled={!canEditBusiness}
                className={`${fieldClass} pl-9`}
              />
            </IconInput>
          </Field>
        </div>
        <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-3">
          <Field label="Currency">
            <Select
              value={form.currency}
              onValueChange={(value) => setField("currency", value)}
              disabled={!canEditBusiness}
            >
              <SelectTrigger className={`${fieldClass} w-full`}>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="ngn">Naira (₦)</SelectItem>
                <SelectItem value="usd">US Dollar ($)</SelectItem>
              </SelectContent>
            </Select>
          </Field>
          <Field label="Time zone">
            <Select
              value={form.timezone}
              onValueChange={(value) => setField("timezone", value)}
              disabled={!canEditBusiness}
            >
              <SelectTrigger className={`${fieldClass} w-full`}>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="wat">West Africa Time (WAT)</SelectItem>
                <SelectItem value="gmt">GMT</SelectItem>
              </SelectContent>
            </Select>
          </Field>
          <Field label="Date format">
            <Select
              value={form.dateFormat}
              onValueChange={(value) => setField("dateFormat", value)}
              disabled={!canEditBusiness}
            >
              <SelectTrigger className={`${fieldClass} w-full`}>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="dmy">6 Nov 2026</SelectItem>
                <SelectItem value="slash">06/11/2026</SelectItem>
                <SelectItem value="iso">2026-11-06</SelectItem>
              </SelectContent>
            </Select>
          </Field>
        </div>
      </section>

      <section className="rounded-xl border border-[#E4E6EB] bg-white p-4 sm:p-5">
        <h2 className="mb-4 text-[15px] font-semibold text-[#101828]">
          Your account
        </h2>
        <div className="mb-5 flex items-center gap-4">
          <button
            type="button"
            className="relative flex size-14 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-[#EEF2FF] text-lg font-semibold text-primary disabled:opacity-70"
            disabled={uploadingAvatar}
            onClick={() => avatarRef.current?.click()}
          >
            {displayAvatarUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={displayAvatarUrl}
                alt="Account photo"
                className="size-full object-cover"
              />
            ) : (
              accountInitials || "A"
            )}
            {uploadingAvatar ? (
              <span className="absolute inset-0 flex items-center justify-center bg-black/40">
                <Loader2 className="size-5 animate-spin text-white" />
              </span>
            ) : null}
          </button>
          <div>
            <p className="text-[13px] text-[#667085]">
              Photo · shown to your team
            </p>
            <div className="mt-1.5 flex items-center gap-3">
              <input
                ref={avatarRef}
                type="file"
                accept="image/png,image/jpeg,image/jpg,image/webp"
                className="hidden"
                onChange={handleAvatar}
              />
              <button
                type="button"
                className="text-[13px] font-medium text-primary disabled:text-[#98A2B3]"
                disabled={uploadingAvatar}
                onClick={() => avatarRef.current?.click()}
              >
                {uploadingAvatar ? "Uploading…" : "Upload new"}
              </button>
              <button
                type="button"
                className="text-[13px] font-medium text-[#667085] disabled:text-[#98A2B3]"
                disabled={!displayAvatarUrl || uploadingAvatar}
                onClick={handleRemoveAvatar}
              >
                Remove
              </button>
            </div>
          </div>
        </div>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Field label="Name">
            <Input
              value={form.name}
              onChange={(e) => setField("name", e.target.value)}
              className={fieldClass}
            />
          </Field>
          <Field label="Email">
            <IconInput icon={Mail}>
              <Input
                value={form.email}
                onChange={(e) => setField("email", e.target.value)}
                className={`${fieldClass} pl-9`}
              />
            </IconInput>
          </Field>
        </div>

        <div className="mt-5 flex flex-col gap-3 border-t border-[#E4E6EB] pt-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-[13px] font-medium text-[#101828]">Password</p>
            <p className="text-[12px] text-[#667085]">Changed 3 months ago</p>
          </div>
          <Button
            type="button"
            variant="outline"
            className="h-9 rounded-lg border-[#D0D5DD] bg-white px-3 text-[13px] font-medium text-[#344054]"
            onClick={() => setPasswordOpen(true)}
          >
            Change password
          </Button>
        </div>

        <div className="mt-4 flex items-center justify-between gap-3 border-t border-[#E4E6EB] pt-4">
          <div>
            <p className="text-[13px] font-medium text-[#101828]">2 step login</p>
            <p className="text-[12px] text-[#667085]">
              Code from an authenticator app every time you sign in
            </p>
          </div>
          <div className="flex items-center gap-3">
            <span
              className={`text-[13px] font-medium ${form.twoStep ? "text-[#027A48]" : "text-[#667085]"}`}
            >
              {form.twoStep ? "On" : "Off"}
            </span>
            <Switch
              checked={form.twoStep}
              onCheckedChange={(checked) => setField("twoStep", checked)}
            />
            <button
              type="button"
              className="text-[13px] font-medium text-primary"
              onClick={() =>
                toast.message("Use an authenticator app to finish 2-step login.")
              }
            >
              Manage
            </button>
          </div>
        </div>

        <div className="mt-4 border-t border-[#E4E6EB] pt-4">
          <p className="mb-3 text-[13px] font-medium text-[#101828]">
            Where you&apos;re signed in
          </p>
          {loadingSessions && sessions.length === 0 ? (
            <div className="space-y-3">
              <Skeleton className="h-8 w-full" />
              <Skeleton className="h-8 w-full" />
            </div>
          ) : sessions.length === 0 ? (
            <p className="text-[13px] text-[#667085]">No sign-ins yet</p>
          ) : (
            <ul className="divide-y divide-[#F2F4F7]">
              {sessions.map((session) => {
                const Icon = sessionIcon(session.device);
                return (
                  <li
                    key={session.id}
                    className="flex items-center justify-between gap-3 py-3 first:pt-0 last:pb-0"
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <Icon className="size-4 shrink-0 text-[#98A2B3]" />
                      <p className="truncate text-[13px] text-[#344054]">
                        {sessionLabel(session)}
                      </p>
                    </div>
                    {session.is_current ? (
                      <span className="shrink-0 text-[12px] font-medium text-[#027A48]">
                        This device
                      </span>
                    ) : (
                      <button
                        type="button"
                        className="shrink-0 text-[13px] font-medium text-primary disabled:text-[#98A2B3]"
                        disabled={deletingSessionId === session.id}
                        onClick={async () => {
                          const ok = await deleteSession(session.id);
                          if (ok) {
                            toast.success("Signed out of that device");
                            return;
                          }
                          toast.error("Could not sign out that device");
                        }}
                      >
                        {deletingSessionId === session.id
                          ? "Signing out…"
                          : "Sign out"}
                      </button>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </section>

      <ChangePasswordModal
        open={passwordOpen}
        onClose={() => setPasswordOpen(false)}
      />
    </div>
  );
}

const fieldClass =
  "h-10 rounded-lg border-[#E4E6EB] bg-white text-[13px] text-[#101828] shadow-none";

function Field({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-[13px] font-medium text-[#344054]">
        {label}
      </span>
      {children}
    </label>
  );
}

function IconInput({
  icon: Icon,
  children,
}: {
  icon: React.ComponentType<{ className?: string }>;
  children: React.ReactNode;
}) {
  return (
    <div className="relative">
      <Icon className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-[#98A2B3]" />
      {children}
    </div>
  );
}
