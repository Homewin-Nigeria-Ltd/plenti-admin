"use client";

import * as React from "react";
import dynamic from "next/dynamic";
import { useUserStore } from "@/store/useUserStore";
import { Skeleton } from "@/components/ui/skeleton";

const ViewUser = dynamic(() => import("@/components/user/ViewUser"), {
  ssr: false,
  loading: () => (
    <div className="text-sm text-neutral-500">Loading user details...</div>
  ),
});

export default function UserDetailsContainer({ userId }: { userId: string }) {
  const id = Number(userId);
  const { customerProfile, loadingSingleUser, fetchSingleUser, clearSingleUser } =
    useUserStore();
  const [hasRequested, setHasRequested] = React.useState(false);

  React.useEffect(() => {
    if (!Number.isFinite(id) || id <= 0) return;
    setHasRequested(true);
    void fetchSingleUser(id);
    return () => clearSingleUser();
  }, [id, fetchSingleUser, clearSingleUser]);

  if (!Number.isFinite(id) || id <= 0) {
    return <div className="text-sm text-neutral-500">Invalid user id.</div>;
  }

  if (!hasRequested || (loadingSingleUser && !customerProfile)) {
    return (
      <div className="space-y-5">
        <div className="flex items-center gap-4">
          <Skeleton className="size-14 rounded-full" />
          <div className="space-y-2">
            <Skeleton className="h-6 w-48" />
            <Skeleton className="h-3 w-64" />
          </div>
        </div>
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          {Array.from({ length: 4 }).map((_, idx) => (
            <Skeleton key={idx} className="h-24 rounded-xl" />
          ))}
        </div>
        <Skeleton className="h-64 rounded-xl" />
      </div>
    );
  }

  if (!customerProfile) {
    return <div className="text-sm text-neutral-500">User not found.</div>;
  }

  return <ViewUser profile={customerProfile} />;
}
