"use client";

import dynamic from "next/dynamic";
import { RiderTabNav } from "@/components/rider/RiderTabNav";
import { Button } from "@/components/ui/button";
import { usePathname } from "next/navigation";
import { UserPlus } from "lucide-react";
import * as React from "react";
import { useRiderStore } from "@/store/useRiderStore";
import { formatSummaryLine } from "./riderView";

const OnboardRiderModal = dynamic(
  () => import("./OnboardRiderModal").then((mod) => mod.OnboardRiderModal),
  { ssr: false },
);

export function RiderLayoutClient({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const [onboardOpen, setOnboardOpen] = React.useState(false);
  const summary = useRiderStore((state) => state.summary);
  const isDetail = /^\/rider\/\d+/.test(pathname);

  if (isDetail) return <>{children}</>;

  return (
    <div className="min-w-0 space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h1 className="text-[22px] font-semibold text-[#101828]">Riders</h1>
          <p className="mt-0.5 text-[13px] text-[#667085]">{formatSummaryLine(summary)}</p>
        </div>
        <Button
          onClick={() => setOnboardOpen(true)}
          className="btn-primary h-10 w-full rounded-lg sm:w-auto"
        >
          <UserPlus className="size-4" />
          Onboard New Rider
        </Button>
      </div>

      <RiderTabNav />
      {children}

      <OnboardRiderModal
        isOpen={onboardOpen}
        onClose={() => setOnboardOpen(false)}
      />
    </div>
  );
}
