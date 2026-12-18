"use client";

import { use } from "react";
import { RepLinkDetailsView } from "@/components/sales/RepLinkDetailsView";

export default function RepLinkDetailsPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = use(params);
  return <RepLinkDetailsView slug={slug} />;
}
