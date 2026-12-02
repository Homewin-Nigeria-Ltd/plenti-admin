"use client";

import * as React from "react";
import { Eye, EyeOff, X } from "lucide-react";
import { toast } from "sonner";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  integrationTopUpUrl,
  isMaskedSecret,
  useIntegrationSettingsStore,
  type IntegrationCard,
} from "@/store/useIntegrationSettingsStore";

type IntegrationCardModalProps = {
  card: IntegrationCard | null;
  onClose: () => void;
};

const fieldClass =
  "h-10 rounded-lg border-[#E4E6EB] bg-white text-[13px] text-[#101828] shadow-none";

export function IntegrationCardModal({ card, onClose }: IntegrationCardModalProps) {
  if (!card) return null;
  return (
    <Dialog open={Boolean(card)} onOpenChange={(next) => !next && onClose()}>
      <DialogContent
        showCloseButton={false}
        className="flex max-h-[min(90dvh,40rem)] w-[calc(100%-1.5rem)] max-w-[480px] flex-col gap-0 overflow-hidden rounded-2xl border border-[#E4E6EB] p-0 shadow-lg sm:w-full"
      >
        <Header card={card} onClose={onClose} />
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 pb-4 sm:px-5 sm:pb-5">
          {card.key === "paystack" ? (
            <PaystackForm card={card} onClose={onClose} />
          ) : card.key === "google_maps" ? (
            <GoogleMapsForm card={card} onClose={onClose} />
          ) : card.key === "email" ? (
            <EmailForm card={card} onClose={onClose} />
          ) : card.key === "termii" ? (
            <TermiiPanel card={card} />
          ) : (
            <ReadOnlyPanel card={card} />
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}

function Header({
  card,
  onClose,
}: {
  card: IntegrationCard;
  onClose: () => void;
}) {
  return (
    <div className="flex shrink-0 items-start justify-between gap-3 px-4 pt-4 sm:px-5 sm:pt-5">
      <div className="min-w-0 pr-2">
        <DialogTitle className="text-[16px] font-semibold text-[#101828]">
          {card.name}
        </DialogTitle>
        <DialogDescription className="mt-1 text-[13px] text-[#667085]">
          {card.description || card.category}
        </DialogDescription>
      </div>
      <button
        type="button"
        onClick={onClose}
        className="shrink-0 rounded-lg p-1 text-[#98A2B3] hover:bg-[#F2F4F7] hover:text-[#344054]"
        aria-label="Close"
      >
        <X className="size-4" />
      </button>
    </div>
  );
}

function PaystackForm({
  card,
  onClose,
}: {
  card: IntegrationCard;
  onClose: () => void;
}) {
  const { updatePaystack, testPaystack, saving, testing } =
    useIntegrationSettingsStore();
  const currentPublic = stringDetail(card.details, "public_key");
  const currentSecret = stringDetail(card.details, "secret_key");
  const [publicKey, setPublicKey] = React.useState(
    isMaskedSecret(currentPublic) ? "" : currentPublic,
  );
  const [secretKey, setSecretKey] = React.useState("");
  const [password, setPassword] = React.useState("");

  const save = async (event: React.FormEvent) => {
    event.preventDefault();
    try {
      await updatePaystack({
        public_key: publicKey.trim(),
        secret_key: secretKey.trim(),
        password,
      });
      toast.success("Paystack keys saved");
      onClose();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not save Paystack");
    }
  };

  const test = async () => {
    try {
      const message = await testPaystack();
      toast.success(message);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Paystack test failed");
    }
  };

  return (
    <form onSubmit={save} className="space-y-3 pt-4">
      <SummaryList card={card} omitKeys={["public_key", "secret_key"]} />
      <Field label="Public key">
        <Input
          value={publicKey}
          onChange={(e) => setPublicKey(e.target.value)}
          placeholder={currentPublic || "pk_live_xxxxxxxx"}
          className={fieldClass}
        />
      </Field>
      <SecretField
        label="Secret key"
        value={secretKey}
        onChange={setSecretKey}
        placeholder={currentSecret || "sk_live_xxxxxxxx"}
      />
      <SecretField
        label="Your password"
        value={password}
        onChange={setPassword}
        placeholder="Confirm with your password"
      />
      <Actions
        saving={saving}
        testing={testing}
        onTest={test}
        testLabel="Test connection"
        saveLabel="Save keys"
      />
    </form>
  );
}

function GoogleMapsForm({
  card,
  onClose,
}: {
  card: IntegrationCard;
  onClose: () => void;
}) {
  const { updateGoogleMaps, saving } = useIntegrationSettingsStore();
  const currentKey = stringDetail(card.details, "api_key");
  const [apiKey, setApiKey] = React.useState(
    isMaskedSecret(currentKey) ? "" : currentKey,
  );
  const [password, setPassword] = React.useState("");

  const save = async (event: React.FormEvent) => {
    event.preventDefault();
    try {
      await updateGoogleMaps({ api_key: apiKey.trim(), password });
      toast.success("Google Maps key saved");
      onClose();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not save Google Maps");
    }
  };

  return (
    <form onSubmit={save} className="space-y-3 pt-4">
      <p className="text-[12px] text-[#667085]">
        {card.summary || (currentKey ? `Current key ${currentKey}` : "")}
      </p>
      <SecretField
        label="API key"
        value={apiKey}
        onChange={setApiKey}
        placeholder={currentKey || "AIzaSy..."}
      />
      <SecretField
        label="Your password"
        value={password}
        onChange={setPassword}
        placeholder="Confirm with your password"
      />
      <div className="flex justify-stretch pt-1 sm:justify-end">
        <Button
          type="submit"
          className="h-9 w-full rounded-lg bg-primary px-3 text-[13px] font-medium text-white hover:bg-primary/90 sm:w-auto"
          disabled={saving}
        >
          {saving ? "Saving…" : "Save key"}
        </Button>
      </div>
    </form>
  );
}

function EmailForm({
  card,
  onClose,
}: {
  card: IntegrationCard;
  onClose: () => void;
}) {
  const { updateEmailSender, testEmail, saving, testing } =
    useIntegrationSettingsStore();
  const fromName = stringDetail(card.details, "from_name");
  const [fromAddress, setFromAddress] = React.useState(
    stringDetail(card.details, "from_address", "from"),
  );
  const [password, setPassword] = React.useState("");
  const [testAddress, setTestAddress] = React.useState("");

  const save = async (event: React.FormEvent) => {
    event.preventDefault();
    try {
      await updateEmailSender({
        from_address: fromAddress.trim(),
        password,
      });
      toast.success("Sending address saved");
      onClose();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not save sender");
    }
  };

  const sendTest = async () => {
    if (!testAddress.trim()) {
      toast.error("Enter a test email");
      return;
    }
    try {
      const message = await testEmail(testAddress.trim());
      toast.success(message);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Test email could not be sent");
    }
  };

  return (
    <form onSubmit={save} className="space-y-3 pt-4">
      <p className="text-[12px] text-[#667085]">
        SMTP is managed on the server. You can only change the sending address.
      </p>
      <SummaryList card={card} omitKeys={["from_address", "from_name"]} />
      {fromName ? (
        <Field label="From name">
          <Input value={fromName} disabled className={fieldClass} />
        </Field>
      ) : null}
      <Field label="Sending from">
        <Input
          type="email"
          value={fromAddress}
          onChange={(e) => setFromAddress(e.target.value)}
          placeholder="hello@plentinig.com"
          className={fieldClass}
        />
      </Field>
      <SecretField
        label="Your password"
        value={password}
        onChange={setPassword}
        placeholder="Confirm with your password"
      />
      <Field label="Send a test to">
        <Input
          type="email"
          value={testAddress}
          onChange={(e) => setTestAddress(e.target.value)}
          placeholder="adaeze@plenti.ng"
          className={fieldClass}
        />
      </Field>
      <Actions
        saving={saving}
        testing={testing}
        onTest={sendTest}
        testLabel="Send test"
        saveLabel="Save address"
      />
    </form>
  );
}

function TermiiPanel({ card }: { card: IntegrationCard }) {
  const { testTermii, testing, fetchTermiiMessageStatus } =
    useIntegrationSettingsStore();
  const topUp = integrationTopUpUrl(card.details);
  const [messageId, setMessageId] = React.useState("");
  const [phone, setPhone] = React.useState("");
  const [lookup, setLookup] = React.useState<Record<string, unknown> | null>(null);
  const [lookingUp, setLookingUp] = React.useState(false);

  const test = async () => {
    try {
      const message = await testTermii();
      toast.success(message);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Termii test failed");
    }
  };

  const checkStatus = async () => {
    if (!messageId.trim()) {
      toast.error("Enter a message id");
      return;
    }
    setLookingUp(true);
    try {
      const result = await fetchTermiiMessageStatus(
        messageId.trim(),
        phone.trim() || undefined,
      );
      setLookup(result);
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Could not look up message status",
      );
    } finally {
      setLookingUp(false);
    }
  };

  return (
    <div className="space-y-4 pt-4">
      <p className="text-[12px] text-[#667085]">
        Termii is managed on the server. Top up on Termii if the balance is low.
      </p>
      <SummaryList card={card} omitKeys={["top_up_url"]} />
      <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        {topUp ? (
          <Button
            variant="outline"
            className="h-9 w-full rounded-lg border-[#D0D5DD] bg-white px-3 text-[13px] font-medium text-[#344054] sm:w-auto"
            asChild
          >
            <a href={topUp} target="_blank" rel="noreferrer">
              Top up
            </a>
          </Button>
        ) : null}
        <Button
          type="button"
          variant="outline"
          className="h-9 w-full rounded-lg border-[#D0D5DD] bg-white px-3 text-[13px] font-medium text-[#344054] sm:w-auto"
          disabled={testing}
          onClick={() => void test()}
        >
          {testing ? "Testing…" : "Test SMS connection"}
        </Button>
      </div>
      <div className="border-t border-[#E4E6EB] pt-4">
        <p className="mb-3 text-[13px] font-medium text-[#101828]">
          Message delivery status
        </p>
        <div className="space-y-3">
          <Field label="Message id">
            <Input
              value={messageId}
              onChange={(e) => setMessageId(e.target.value)}
              className={fieldClass}
            />
          </Field>
          <Field label="Phone (optional)">
            <Input
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="0803…"
              className={fieldClass}
            />
          </Field>
          <div className="flex justify-stretch sm:justify-end">
            <Button
              type="button"
              className="h-9 w-full rounded-lg bg-primary px-3 text-[13px] font-medium text-white hover:bg-primary/90 sm:w-auto"
              disabled={lookingUp}
              onClick={() => void checkStatus()}
            >
              {lookingUp ? "Looking up…" : "Look up"}
            </Button>
          </div>
          {lookup ? (
            <pre className="max-w-full overflow-x-auto whitespace-pre-wrap break-all rounded-lg bg-[#F9FAFB] p-3 text-[12px] text-[#344054]">
              {JSON.stringify(lookup, null, 2)}
            </pre>
          ) : null}
        </div>
      </div>
    </div>
  );
}

function ReadOnlyPanel({ card }: { card: IntegrationCard }) {
  return (
    <div className="space-y-3 pt-4">
      <p className="text-[12px] text-[#667085]">
        {card.name} is managed on the server and can only be viewed.
      </p>
      <SummaryList card={card} />
    </div>
  );
}

function SummaryList({
  card,
  omitKeys = [],
}: {
  card: IntegrationCard;
  omitKeys?: string[];
}) {
  const skip = new Set(["top_up_url", "currency", ...omitKeys]);
  const rows = [
    { label: "Status", value: statusLabel(card.status) },
    { label: "Summary", value: card.summary || "-" },
    ...Object.entries(card.details)
      .filter(([key]) => !skip.has(key))
      .map(([key, value]) => ({
        label: detailLabel(key),
        value: formatDetailValue(key, value, card.details),
      }))
      .filter((row) => row.value !== ""),
  ];
  return (
    <dl className="divide-y divide-[#F2F4F7] rounded-lg border border-[#E4E6EB]">
      {rows.map((row) => (
        <div
          key={row.label}
          className="flex flex-col gap-0.5 px-3 py-2.5 sm:flex-row sm:items-start sm:justify-between sm:gap-3"
        >
          <dt className="shrink-0 text-[12px] text-[#667085]">{row.label}</dt>
          <dd className="min-w-0 text-[13px] break-words text-[#101828] sm:text-right">
            {row.value}
          </dd>
        </div>
      ))}
    </dl>
  );
}

function Actions({
  saving,
  testing,
  onTest,
  testLabel,
  saveLabel,
}: {
  saving: boolean;
  testing: boolean;
  onTest: () => void;
  testLabel: string;
  saveLabel: string;
}) {
  return (
    <div className="flex flex-col-reverse gap-2 pt-1 sm:flex-row sm:justify-end">
      <Button
        type="button"
        variant="outline"
        className="h-9 w-full rounded-lg border-[#D0D5DD] bg-white px-3 text-[13px] font-medium text-[#344054] sm:w-auto"
        disabled={testing || saving}
        onClick={onTest}
      >
        {testing ? "Testing…" : testLabel}
      </Button>
      <Button
        type="submit"
        className="h-9 w-full rounded-lg bg-primary px-3 text-[13px] font-medium text-white hover:bg-primary/90 sm:w-auto"
        disabled={saving}
      >
        {saving ? "Saving…" : saveLabel}
      </Button>
    </div>
  );
}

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

function SecretField({
  label,
  value,
  onChange,
  placeholder,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
}) {
  const [visible, setVisible] = React.useState(false);
  return (
    <label className="block">
      <span className="mb-1.5 block text-[13px] font-medium text-[#344054]">
        {label}
      </span>
      <div className="relative">
        <Input
          type={visible ? "text" : "password"}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={placeholder}
          className={`${fieldClass} pr-10`}
        />
        <button
          type="button"
          onClick={() => setVisible((v) => !v)}
          className="absolute top-1/2 right-3 -translate-y-1/2 text-[#98A2B3]"
          aria-label={visible ? "Hide" : "Show"}
        >
          {visible ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
        </button>
      </div>
    </label>
  );
}

function stringDetail(
  details: Record<string, unknown>,
  ...keys: string[]
): string {
  for (const key of keys) {
    const value = details[key];
    if (typeof value === "string" && value.trim()) return value;
  }
  return "";
}

function statusLabel(status: IntegrationCard["status"]) {
  if (status === "connected") return "Connected";
  if (status === "needs_attention") return "Needs attention";
  return "Not connected";
}

function detailLabel(key: string) {
  const labels: Record<string, string> = {
    mode: "Mode",
    public_key: "Public key",
    secret_key: "Secret key",
    api_key: "API key",
    contract_code: "Contract code",
    sender_id: "Sender ID",
    channel: "Channel",
    balance: "Balance",
    currency: "Currency",
    last_payment_at: "Last payment",
    server_key: "Server key",
    mailer: "Mailer",
    from_address: "From address",
    from_name: "From name",
  };
  return labels[key] ?? key.replace(/_/g, " ");
}

function formatDetailValue(
  key: string,
  value: unknown,
  details: Record<string, unknown>,
): string {
  if (value == null || value === "") return "-";
  if (typeof value === "object") return "";
  if (key === "balance") {
    const amount = Number(value);
    if (!Number.isFinite(amount)) return String(value);
    const currency =
      typeof details.currency === "string" ? details.currency : "NGN";
    if (currency === "NGN") {
      return `₦${amount.toLocaleString("en-NG", {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
      })}`;
    }
    return amount.toLocaleString();
  }
  if (key === "last_payment_at" && typeof value === "string") {
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return value;
    return date.toLocaleString("en-GB", {
      day: "numeric",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  }
  if (key === "mode" && typeof value === "string") {
    return value.charAt(0).toUpperCase() + value.slice(1);
  }
  if (value === 0) return "0";
  return String(value);
}
