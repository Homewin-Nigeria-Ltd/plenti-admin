"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { AlertCircle, Eye, EyeOff } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export default function SetPasswordForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const token = (searchParams.get("token") ?? "").trim();
  const email = (searchParams.get("email") ?? "").trim();

  const [password, setPassword] = React.useState("");
  const [confirmPassword, setConfirmPassword] = React.useState("");
  const [showPassword, setShowPassword] = React.useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = React.useState(false);
  const [submitting, setSubmitting] = React.useState(false);
  const [errorMessage, setErrorMessage] = React.useState<string | null>(null);

  const missingLinkParams = !token || !email;

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setErrorMessage(null);

    if (missingLinkParams) {
      setErrorMessage(
        "This invitation link is invalid or incomplete. Please request a new invite.",
      );
      return;
    }

    if (!password || password.length < 8) {
      setErrorMessage("Password must be at least 8 characters long.");
      return;
    }

    if (password !== confirmPassword) {
      setErrorMessage("Passwords do not match.");
      return;
    }

    setSubmitting(true);
    try {
      const response = await fetch("/api/auth/set-password", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json",
        },
        body: JSON.stringify({
          email,
          token,
          password,
          password_confirmation: confirmPassword,
        }),
      });

      const data = await response.json().catch(() => ({}));

      if (!response.ok) {
        const message =
          (typeof data?.message === "string" && data.message.trim()) ||
          "Could not set password. This link may have expired or already been used.";
        setErrorMessage(message);
        toast.error(message);
        return;
      }

      toast.success(
        (typeof data?.message === "string" && data.message.trim()) ||
          "Password set successfully. You can now sign in.",
      );
      router.push("/login");
    } catch {
      const message = "Unable to set password right now. Please try again.";
      setErrorMessage(message);
      toast.error(message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-5">
      {missingLinkParams ? (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-xl border border-[#FECDCA] bg-[#FEF3F2] px-3.5 py-3 text-[13px] text-[#B42318]"
        >
          <AlertCircle className="mt-0.5 size-4 shrink-0" />
          <p>
            This invitation link is missing required details. Check the link in
            your email or ask an administrator for a new invite.
          </p>
        </div>
      ) : null}

      {errorMessage ? (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-xl border border-[#FECDCA] bg-[#FEF3F2] px-3.5 py-3 text-[13px] text-[#B42318]"
        >
          <AlertCircle className="mt-0.5 size-4 shrink-0" />
          <p>{errorMessage}</p>
        </div>
      ) : null}

      {email ? (
        <div className="space-y-1.5">
          <Label htmlFor="set-password-email" className="text-[13px] font-medium text-[#344054]">
            Work email
          </Label>
          <Input
            id="set-password-email"
            type="email"
            value={email}
            readOnly
            disabled
            className="h-11 rounded-lg border-[#E4E6EB] bg-[#F9FAFB] text-[14px] text-[#667085]"
          />
        </div>
      ) : null}

      <div className="space-y-1.5">
        <Label htmlFor="set-password-new" className="text-[13px] font-medium text-[#344054]">
          New password
        </Label>
        <div className="relative">
          <Input
            id="set-password-new"
            type={showPassword ? "text" : "password"}
            autoComplete="new-password"
            placeholder="Enter a strong password"
            value={password}
            onChange={(event) => {
              setPassword(event.target.value);
              if (errorMessage) setErrorMessage(null);
            }}
            disabled={missingLinkParams || submitting}
            className="h-11 rounded-lg border-[#D0D5DD] pr-10 text-[14px]"
            required
          />
          <button
            type="button"
            onClick={() => setShowPassword((prev) => !prev)}
            aria-label={showPassword ? "Hide password" : "Show password"}
            className="absolute right-3 top-1/2 -translate-y-1/2 text-[#98A2B3] hover:text-[#344054]"
          >
            {showPassword ? (
              <EyeOff className="size-4" />
            ) : (
              <Eye className="size-4" />
            )}
          </button>
        </div>
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="set-password-confirm" className="text-[13px] font-medium text-[#344054]">
          Confirm password
        </Label>
        <div className="relative">
          <Input
            id="set-password-confirm"
            type={showConfirmPassword ? "text" : "password"}
            autoComplete="new-password"
            placeholder="Re-enter your password"
            value={confirmPassword}
            onChange={(event) => {
              setConfirmPassword(event.target.value);
              if (errorMessage) setErrorMessage(null);
            }}
            disabled={missingLinkParams || submitting}
            className="h-11 rounded-lg border-[#D0D5DD] pr-10 text-[14px]"
            required
          />
          <button
            type="button"
            onClick={() => setShowConfirmPassword((prev) => !prev)}
            aria-label={
              showConfirmPassword
                ? "Hide confirm password"
                : "Show confirm password"
            }
            className="absolute right-3 top-1/2 -translate-y-1/2 text-[#98A2B3] hover:text-[#344054]"
          >
            {showConfirmPassword ? (
              <EyeOff className="size-4" />
            ) : (
              <Eye className="size-4" />
            )}
          </button>
        </div>
      </div>

      <Button
        type="submit"
        disabled={missingLinkParams || submitting}
        className="h-11 w-full rounded-lg bg-[#2F5BDB] text-[14px] font-medium text-white hover:bg-[#2549B8]"
      >
        {submitting ? "Setting password…" : "Set password"}
      </Button>

      <div className="flex items-center justify-between text-[12px] text-[#667085]">
        <span>Invite links work once and expire after 48 hours.</span>
        <Link
          href="/login"
          className="font-medium text-[#2F5BDB] hover:underline"
        >
          Back to sign in
        </Link>
      </div>
    </form>
  );
}
