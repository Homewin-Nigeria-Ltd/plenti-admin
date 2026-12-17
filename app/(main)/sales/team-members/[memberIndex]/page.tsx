"use client";

import { useEffect, useState } from "react";
import { notFound } from "next/navigation";
import TeamMemberDetailsView from "@/components/sales/TeamMemberDetailsView";
import { useTeamMembersStore } from "@/store/sales/useTeamMembersStore";

type TeamMemberDetailsPageProps = {
  params: Promise<{ memberIndex: string }>;
};

export default function TeamMemberDetailsPage({
  params,
}: TeamMemberDetailsPageProps) {
  const [memberIdParam, setMemberIdParam] = useState<string>("");
  const { memberDetail, detailLoading, detailError, fetchMemberDetail } =
    useTeamMembersStore();

  useEffect(() => {
    params.then(({ memberIndex }) => {
      setMemberIdParam(memberIndex);
    });
  }, [params]);

  useEffect(() => {
    if (memberIdParam) {
      const parsedId = Number.parseInt(memberIdParam, 10);
      if (!Number.isInteger(parsedId) || parsedId < 0) {
        notFound();
      }
      fetchMemberDetail(parsedId);
    }
  }, [memberIdParam, fetchMemberDetail]);

  if (detailLoading) {
    return (
      <div className="flex items-center justify-center p-8">
        <p className="text-sm text-gray-500">Loading member details...</p>
      </div>
    );
  }

  if (detailError) {
    return (
      <div className="flex items-center justify-center p-8">
        <p className="text-sm text-red-500">Error: {detailError}</p>
      </div>
    );
  }

  if (!memberDetail) {
    return null;
  }

  const profile = memberDetail.profile ?? memberDetail.user;
  const name = profile?.name || "Sales rep";

  return (
    <TeamMemberDetailsView
      member={{
        name,
        email: profile?.email || "",
        initial: name
          .split(" ")
          .map((part) => part[0] ?? "")
          .join("")
          .toUpperCase()
          .slice(0, 2),
        status: profile?.status || "Active",
      }}
      memberDetail={memberDetail}
    />
  );
}
