"use client";

import RiderProfilePage from "@/components/rider/RiderProfilePage";
import { useParams } from "next/navigation";

export default function RiderDetailRoute() {
  const params = useParams<{ id: string }>();
  const id = Number(params.id);
  if (!Number.isFinite(id) || id <= 0) {
    return <p className="text-sm text-[#667085]">Invalid rider.</p>;
  }
  return <RiderProfilePage riderId={id} />;
}
