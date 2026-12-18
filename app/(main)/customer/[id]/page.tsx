"use client";

import { useParams } from "next/navigation";
import TicketDetailView from "@/components/customer/TicketDetailView";

export default function CustomerTicketDetailRoute() {
  const params = useParams<{ id: string }>();
  const id = Number(params.id);
  if (!Number.isFinite(id) || id <= 0) {
    return <p className="text-sm text-[#667085]">Invalid ticket.</p>;
  }
  return <TicketDetailView ticketId={id} />;
}
