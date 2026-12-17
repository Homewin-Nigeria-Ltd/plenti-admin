"use client";

import * as React from "react";
import Link from "next/link";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { Skeleton } from "@/components/ui/skeleton";
import { Info } from "lucide-react";
import {
  defaultAlertRows,
  useAlertSettingsStore,
  type AlertChannels,
  type AlertSettingRow,
} from "@/store/useAlertSettingsStore";

export default function Notifications() {
  const { rows, loading, saving, fetchAlertSettings, saveAlertSettings } =
    useAlertSettingsStore();
  const [draft, setDraft] = React.useState<AlertSettingRow[]>(defaultAlertRows());
  const [saved, setSaved] = React.useState<AlertSettingRow[]>(defaultAlertRows());

  React.useEffect(() => {
    void fetchAlertSettings();
  }, [fetchAlertSettings]);

  React.useEffect(() => {
    if (!rows.length) return;
    setDraft(rows);
    setSaved(rows);
  }, [rows]);

  const dirty = JSON.stringify(draft) !== JSON.stringify(saved);

  const setChannel = (
    event: AlertSettingRow["event"],
    key: keyof AlertChannels,
    value: boolean,
  ) => {
    setDraft((prev) =>
      prev.map((row) => (row.event === event ? { ...row, [key]: value } : row)),
    );
  };

  const handleDiscard = () => setDraft(saved);

  const handleSave = async () => {
    const ok = await saveAlertSettings(draft);
    if (ok) {
      setSaved(draft);
      toast.success("Alert settings saved");
      return;
    }
    toast.error(
      useAlertSettingsStore.getState().error || "Could not save alert settings",
    );
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h1 className="text-[24px] leading-8 font-semibold tracking-tight text-[#101828]">
            Notifications
          </h1>
          <p className="mt-1 text-sm text-[#667085]">
            Alerts the admin team gets
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button
            type="button"
            variant="outline"
            className="h-9 rounded-lg border-[#D0D5DD] bg-white px-3 text-[13px] font-medium text-[#344054]"
            disabled={!dirty || saving}
            onClick={handleDiscard}
          >
            Discard
          </Button>
          <Button
            type="button"
            className="h-9 rounded-lg bg-primary px-3 text-[13px] font-medium text-white hover:bg-primary/90"
            disabled={!dirty || saving}
            onClick={() => void handleSave()}
          >
            {saving ? "Saving…" : "Save changes"}
          </Button>
        </div>
      </div>

      <section className="overflow-hidden rounded-xl border border-[#E4E6EB] bg-white">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[720px] text-left">
            <thead>
              <tr className="border-b border-[#E4E6EB] text-[12px] font-medium text-[#667085]">
                <th className="px-4 py-3 font-medium">When this happens</th>
                <th className="px-4 py-3 text-center font-medium">In dashboard</th>
                <th className="px-4 py-3 text-center font-medium">Sound</th>
                <th className="px-4 py-3 text-center font-medium">Email</th>
                <th className="px-4 py-3 text-center font-medium">SMS</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                Array.from({ length: 6 }).map((_, index) => (
                  <tr key={`alert-skel-${index}`}>
                    <td colSpan={5} className="px-4 py-3">
                      <Skeleton className="h-10 w-full" />
                    </td>
                  </tr>
                ))
              ) : (
                draft.map((row) => (
                  <tr
                    key={row.event}
                    className="border-b border-[#F2F4F7] last:border-0"
                  >
                    <td className="px-4 py-3.5">
                      <p className="text-[13px] font-medium text-[#101828]">
                        {row.title}
                      </p>
                      <p className="text-[12px] text-[#667085]">{row.audience}</p>
                    </td>
                    <ChannelToggle
                      checked={row.in_dashboard}
                      label={`${row.title} in dashboard`}
                      onChange={(value) =>
                        setChannel(row.event, "in_dashboard", value)
                      }
                    />
                    <ChannelToggle
                      checked={row.sound}
                      label={`${row.title} sound`}
                      onChange={(value) => setChannel(row.event, "sound", value)}
                    />
                    <ChannelToggle
                      checked={row.email}
                      label={`${row.title} email`}
                      onChange={(value) => setChannel(row.event, "email", value)}
                    />
                    <ChannelToggle
                      checked={row.sms}
                      label={`${row.title} SMS`}
                      onChange={(value) => setChannel(row.event, "sms", value)}
                    />
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>

      <p className="flex items-start gap-2 rounded-full border border-[#E4E6EB] bg-white px-3 py-2 text-[12px] text-[#667085] sm:items-center">
        <Info className="mt-0.5 size-4 shrink-0 text-[#98A2B3] sm:mt-0" />
        <span>
          These are for the admin team. Messages to customers, riders and vendors
          are set in{" "}
          <Link href="/notification" className="font-medium text-primary">
            Notification
          </Link>
          .
        </span>
      </p>
    </div>
  );
}

function ChannelToggle({
  checked,
  label,
  onChange,
}: {
  checked: boolean;
  label: string;
  onChange: (value: boolean) => void;
}) {
  return (
    <td className="px-4 py-3.5 text-center">
      <Switch
        checked={checked}
        onCheckedChange={onChange}
        aria-label={label}
        className="mx-auto"
      />
    </td>
  );
}
