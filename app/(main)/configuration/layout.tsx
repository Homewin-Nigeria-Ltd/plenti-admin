"use client";

import { ModuleAccessGate } from "@/components/common/ModuleAccessGate";
import { ConfigSidebar } from "@/components/config/ConfigSidebar";
import * as React from "react";

export default function ConfigurationLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <ModuleAccessGate
      flag="canViewConfiguration"
      message="You do not have permission to view system configuration."
    >
      <div className="flex flex-col gap-6 lg:flex-row lg:items-start lg:gap-8">
        <ConfigSidebar />
        <div className="min-w-0 flex-1">{children}</div>
      </div>
    </ModuleAccessGate>
  );
}
