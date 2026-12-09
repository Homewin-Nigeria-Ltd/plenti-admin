"use client";

import Navbar from "@/components/common/Navbar";
import Sidebar from "@/components/common/Sidebar";
import { cn } from "@/lib/utils";
import { usePathname } from "next/navigation";
import * as React from "react";

export default function AppShell({
  children,
}: {
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const [mobileNavOpen, setMobileNavOpen] = React.useState(false);

  React.useEffect(() => {
    setMobileNavOpen(false);
  }, [pathname]);

  React.useEffect(() => {
    if (!mobileNavOpen) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setMobileNavOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = previous;
      window.removeEventListener("keydown", onKey);
    };
  }, [mobileNavOpen]);

  return (
    <div className="flex min-h-dvh min-w-0 [--sidebar-width:264px] [--navbar-height:4rem]">
      <Sidebar
        mobileOpen={mobileNavOpen}
        onMobileClose={() => setMobileNavOpen(false)}
      />
      <div className="flex min-h-dvh min-w-0 flex-1 flex-col">
        <Navbar onMenuClick={() => setMobileNavOpen(true)} />
        <main
          className={cn(
            "min-w-0 flex-1 overflow-auto p-4 sm:p-6",
            pathname === "/dashboard" ||
            pathname.startsWith("/dashboard/") ||
            pathname === "/order" ||
            pathname.startsWith("/order/") ||
            pathname === "/configuration" ||
            pathname.startsWith("/configuration/") ||
            pathname === "/inventory" ||
            pathname.startsWith("/inventory/") ||
            pathname === "/marketing" ||
            pathname.startsWith("/marketing/") ||
            pathname === "/finance" ||
            pathname.startsWith("/finance/") ||
            pathname === "/user" ||
            pathname.startsWith("/user/") ||
            pathname === "/product" ||
            pathname.startsWith("/product/") ||
            pathname === "/rider" ||
            pathname.startsWith("/rider/") ||
            pathname === "/customer" ||
            pathname.startsWith("/customer/") ||
            pathname === "/analytics" ||
            pathname.startsWith("/analytics/") ||
            pathname === "/notification" ||
            pathname.startsWith("/notification/")
              ? "bg-[#F7F8FA]"
              : "bg-white",
          )}
        >
          {children}
        </main>
      </div>
    </div>
  );
}
