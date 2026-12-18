"use client";

import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { AlertCircle, ArrowLeft, Lock, RotateCcw, X } from "lucide-react";
import { useRouter } from "next/navigation";

export type AdminDetailsData = {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
  department: string;
  roleTitle: string;
  position: string;
  createdBy: string;
  createdAt: string;
  avatarUrl?: string | null;
  isDeactivated?: boolean;
};

type AdminDetailsProps = {
  data: AdminDetailsData;
  onDeactivate?: () => void;
  onReactivate?: () => void;
  acting?: boolean;
  actionError?: string | null;
  onDismissError?: () => void;
};

const Field = ({
  //   label,
  value,
  className,
}: {
  label: string;
  value: string;
  className?: string;
}) => (
  <div
    className={cn(
      "bg-[#F2F4F7] rounded-md px-4 py-3 text-sm text-[#667085]",
      className
    )}
  >
    {value || "—"}
  </div>
);

const getInitials = (first: string, last: string) =>
  `${first?.[0] ?? ""}${last?.[0] ?? ""}`.toUpperCase() || "A";

export default function AdminDetails({
  data,
  onDeactivate,
  onReactivate,
  acting = false,
  actionError,
  onDismissError,
}: AdminDetailsProps) {
  const router = useRouter();

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          onClick={() => router.back()}
          className="inline-flex items-center gap-2 text-sm text-[#101928] hover:text-[#0B1E66]"
        >
          <ArrowLeft className="size-4" />
          Back
        </button>
        {data.isDeactivated && onReactivate ? (
          <Button
            type="button"
            variant="outline"
            disabled={acting}
            onClick={onReactivate}
            className="h-9 rounded-lg border-[#E4E6EB] text-[13px] text-[#027A48] hover:bg-[#ECFDF3]"
          >
            <RotateCcw className="size-4" />
            Reactivate admin
          </Button>
        ) : onDeactivate ? (
          <Button
            type="button"
            variant="outline"
            disabled={acting}
            onClick={onDeactivate}
            className="h-9 rounded-lg border-[#FECDCA] text-[13px] text-[#D92D20] hover:bg-[#FEF3F2] hover:text-[#B42318]"
          >
            <Lock className="size-4" />
            Deactivate admin
          </Button>
        ) : null}
      </div>

      {actionError ? (
        <div
          role="alert"
          className="flex items-start justify-between gap-3 rounded-xl border border-[#FECDCA] bg-[#FEF3F2] px-4 py-3 text-[13px] text-[#B42318]"
        >
          <div className="flex items-start gap-2.5">
            <AlertCircle className="mt-0.5 size-4 shrink-0" />
            <p>{actionError}</p>
          </div>
          {onDismissError ? (
            <button
              type="button"
              onClick={onDismissError}
              aria-label="Dismiss error"
              className="text-[#B42318]/70 hover:text-[#B42318]"
            >
              <X className="size-4" />
            </button>
          ) : null}
        </div>
      ) : null}
      <div className="flex flex-col items-center">
        <Avatar className="size-20">
          {data.avatarUrl ? (
            <AvatarImage
              src={data.avatarUrl}
              alt={`${data.firstName} ${data.lastName}`}
            />
          ) : null}
          <AvatarFallback className="bg-[#E8EEFF] text-[#0B1E66] text-2xl font-semibold">
            {getInitials(data.firstName, data.lastName)}
          </AvatarFallback>
        </Avatar>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <Field label="First name" value={data.firstName} />
        <Field label="Last name" value={data.lastName} />
        <Field label="Email" value={data.email} className="md:col-span-2" />
        <Field label="Department" value={data.department} />
        <Field label="Role" value={data.roleTitle} />
        <Field
          label="Position"
          value={data.position}
          className="md:col-span-2"
        />
      </div>

      <p className="text-xs text-[#667085]">
        Account created by{" "}
        <span className="text-[#101828] font-medium">{data.createdBy}</span> on{" "}
        {data.createdAt}
      </p>
      {/* To be worked on later  */}
      {/* 
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-center">
        <div className="lg:col-span-2 space-y-2">
          <h3 className="text-sm font-semibold text-[#101828]">
            Account Management
          </h3>
          <p className="text-xs text-[#667085] max-w-xl">
            These options are essential for administrators to maintain control
            over user accounts and ensure the security and integrity of the
            platform.
          </p>
        </div>
        <div className="flex flex-col gap-3">
          <button className="h-10 rounded-md bg-[#ECFDF3] text-[#027A48] text-sm font-medium flex items-center justify-center">
            Approve
          </button>
          <button className="h-10 rounded-md bg-[#FEE4E2] text-[#B42318] text-sm font-medium flex items-center justify-center">
            Reject Account
          </button>
          <button
            className="h-10 rounded-md bg-[#F2F4F7] text-[#98A2B3] text-sm font-medium flex items-center justify-center"
            disabled
          >
            Suspend
          </button>
        </div>
      </div> */}
    </div>
  );
}
