"use client";
import {
  Bell,
  Bike,
  ChevronDown,
  ChevronRight,
  CircleHelp,
  Loader2,
  Package,
  PanelLeft,
  Search,
  ShoppingBag,
  ShoppingCart,
  User,
  Warehouse,
} from "lucide-react";
import * as React from "react";
import { usePathname, useRouter } from "next/navigation";
import { useDebounce } from "use-debounce";
import api from "@/lib/api";
import { links } from "@/components/common/SidebarLinks";
import { NotificationModal } from "@/components/common/NotificationModal";
import { useNotificationsStore } from "@/store/useNotificationsStore";
import { useAccountStore } from "@/store/useAccountStore";
import { resetAllStores } from "@/store/resetAllStores";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { toast } from "sonner";


type GlobalSearchItem = {
  type: string;
  id: number | string;
  title: string;
  subtitle?: string | null;
  image_url?: string | null;
};

type GlobalSearchGroups = {
  orders: GlobalSearchItem[];
  products: GlobalSearchItem[];
  warehouses: GlobalSearchItem[];
  customers: GlobalSearchItem[];
  riders: GlobalSearchItem[];
};

const EMPTY_SEARCH_GROUPS: GlobalSearchGroups = {
  orders: [],
  products: [],
  warehouses: [],
  customers: [],
  riders: [],
};

const SEARCH_GROUP_META: Array<{
  key: keyof GlobalSearchGroups;
  label: string;
  icon: React.ComponentType<{ className?: string; strokeWidth?: number }>;
}> = [
  { key: "orders", label: "Orders", icon: ShoppingCart },
  { key: "products", label: "Products", icon: ShoppingBag },
  { key: "warehouses", label: "Warehouses", icon: Warehouse },
  { key: "customers", label: "Customers", icon: User },
  { key: "riders", label: "Riders", icon: Bike },
];

function getSearchItemHref(
  groupKey: keyof GlobalSearchGroups,
  item: GlobalSearchItem,
): string {
  const id = encodeURIComponent(String(item.id));
  const type = (item.type || groupKey).toLowerCase();
  if (type === "order" || type === "orders") return `/order/${id}`;
  if (type === "product" || type === "products") return `/product?productId=${id}`;
  if (type === "warehouse" || type === "warehouses") {
    return `/inventory/warehouse/${id}`;
  }
  if (type === "customer" || type === "customers") return `/user/${id}`;
  if (type === "rider" || type === "riders") return `/rider/${id}`;
  return "/dashboard";
}

const formatTitle = (segment: string) =>
  segment
    .split("-")
    .map((s) => s.charAt(0).toUpperCase() + s.slice(1))
    .join(" ");

type NavbarProps = {
  onMenuClick?: () => void;
};

const Navbar = ({ onMenuClick }: NavbarProps) => {
  const pathname = usePathname() || "/";
  const router = useRouter();
  const [isNotificationOpen, setIsNotificationOpen] = React.useState(false);
  const [isLoggingOut, setIsLoggingOut] = React.useState(false);
  const [searchQuery, setSearchQuery] = React.useState("");
  const [debouncedQuery] = useDebounce(searchQuery.trim(), 250);
  const [searchOpen, setSearchOpen] = React.useState(false);
  const [searching, setSearching] = React.useState(false);
  const [searchResults, setSearchResults] =
    React.useState<GlobalSearchGroups>(EMPTY_SEARCH_GROUPS);
  const searchRef = React.useRef<HTMLInputElement>(null);
  const searchContainerRef = React.useRef<HTMLDivElement>(null);
  const unreadCount = useNotificationsStore((state) => state.unreadCount);
  const account = useAccountStore((state) => state.account);
  const segments = pathname.split("/").filter(Boolean);
  const section = segments[0] || "dashboard";
  const matchedLink = [...links]
    .sort(
      (a, b) =>
        b.href.split("?")[0].length - a.href.split("?")[0].length,
    )
    .find((l) => {
      const path = l.href.split("?")[0];
      return pathname === path || pathname.startsWith(`${path}/`);
    });
  const isSingleUserPage =
    pathname.startsWith("/user/") && pathname !== "/user";
  const isRiderSection = pathname === "/rider" || pathname.startsWith("/rider/");
  const title = isSingleUserPage
    ? "Single User"
    : isRiderSection
      ? "Rider Management"
      : (matchedLink?.name ?? formatTitle(section));

  const badgeCount = unreadCount > 0 ? unreadCount : 4;

  React.useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        searchRef.current?.focus();
        setSearchOpen(true);
      } else if (event.key === "Escape") {
        setSearchOpen(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  React.useEffect(() => {
    const onPointerDown = (event: MouseEvent) => {
      if (
        searchContainerRef.current &&
        !searchContainerRef.current.contains(event.target as Node)
      ) {
        setSearchOpen(false);
      }
    };
    document.addEventListener("mousedown", onPointerDown);
    return () => document.removeEventListener("mousedown", onPointerDown);
  }, []);

  React.useEffect(() => {
    if (!debouncedQuery) {
      setSearchResults(EMPTY_SEARCH_GROUPS);
      setSearching(false);
      return;
    }
    let cancelled = false;
    setSearching(true);
    api
      .get<{
        status?: string;
        data?: Partial<GlobalSearchGroups>;
      }>("/api/admin/search", {
        params: { q: debouncedQuery, limit: 5 },
      })
      .then(({ data }) => {
        if (cancelled) return;
        const payload = data?.data;
        setSearchResults({
          orders: Array.isArray(payload?.orders) ? payload.orders : [],
          products: Array.isArray(payload?.products) ? payload.products : [],
          warehouses: Array.isArray(payload?.warehouses)
            ? payload.warehouses
            : [],
          customers: Array.isArray(payload?.customers) ? payload.customers : [],
          riders: Array.isArray(payload?.riders) ? payload.riders : [],
        });
      })
      .catch(() => {
        if (!cancelled) setSearchResults(EMPTY_SEARCH_GROUPS);
      })
      .finally(() => {
        if (!cancelled) setSearching(false);
      });
    return () => {
      cancelled = true;
    };
  }, [debouncedQuery]);

  const populatedSearchGroups = React.useMemo(
    () =>
      SEARCH_GROUP_META.map((meta) => ({
        ...meta,
        items: searchResults[meta.key],
      })).filter((group) => group.items.length > 0),
    [searchResults],
  );

  const handleSelectSearchItem = React.useCallback(
    (groupKey: keyof GlobalSearchGroups, item: GlobalSearchItem) => {
      setSearchOpen(false);
      setSearchQuery("");
      setSearchResults(EMPTY_SEARCH_GROUPS);
      router.push(getSearchItemHref(groupKey, item));
    },
    [router],
  );

  const logout = React.useCallback(async () => {
    setIsLoggingOut(true);
    try {
      const response = await fetch("/api/auth/logout", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json",
        },
      });

      if (response.ok) {
        resetAllStores();
        toast.success("Logged out successfully");
        router.push("/login");
      } else {
        toast.error("Logout failed");
      }
    } catch (error) {
      console.error("Logout error:", error);
      toast.error("Logout failed");
    } finally {
      setIsLoggingOut(false);
    }
  }, [router]);

  return (
    <nav className="h-(--navbar-height) px-4 md:px-6 bg-white w-full flex items-center justify-between sticky top-0 z-30 gap-3 border-b border-[#EAECF0]">
      <div className="flex items-center gap-2 min-w-0">
        <button
          type="button"
          onClick={onMenuClick}
          className="lg:hidden size-8 shrink-0 rounded-md text-[#98A2B3] hover:bg-[#F2F4F7] hover:text-[#344054] flex items-center justify-center cursor-pointer"
          aria-label="Open menu"
        >
          <PanelLeft className="size-[18px]" strokeWidth={1.75} />
        </button>
        <div className="flex items-center gap-1.5 min-w-0 text-[14px] leading-none">
          <button
            type="button"
            onClick={() => router.push("/dashboard")}
            className="shrink-0 text-[#98A2B3] hover:text-[#667085] cursor-pointer"
          >
            Plenti
          </button>
          <ChevronRight className="size-3.5 shrink-0 text-[#D0D5DD]" strokeWidth={1.75} />
          <h1 className="font-medium truncate text-[#667085]">{title}</h1>
        </div>
      </div>

      <div className="flex items-center gap-3 sm:gap-4 shrink-0">
        <div
          ref={searchContainerRef}
          className="relative hidden sm:block w-[280px] md:w-[360px]"
        >
          <Search
            className="pointer-events-none absolute left-3 top-1/2 size-[14px] -translate-y-1/2 text-[#98A2B3]"
            strokeWidth={1.75}
          />
          <input
            ref={searchRef}
            type="search"
            value={searchQuery}
            onFocus={() => setSearchOpen(true)}
            onChange={(event) => {
              setSearchQuery(event.target.value);
              setSearchOpen(true);
            }}
            placeholder="Search orders, products, warehouse..."
            className="h-9 w-full rounded-lg border border-[#EAECF0] bg-[#F9FAFB] pl-9 pr-14 text-[14px] text-[#101828] placeholder:text-[14px] placeholder:text-[#98A2B3] outline-none focus:border-[#D0D5DD] focus:bg-white"
            aria-label="Search orders, products, warehouse"
          />
          <kbd className="pointer-events-none absolute right-2 top-1/2 -translate-y-1/2 inline-flex items-center rounded-md border border-[#E4E7EC] bg-white px-1.5 py-0.5 text-[11px] font-medium text-[#98A2B3]">
            ⌘K
          </kbd>

          {searchOpen && searchQuery.trim().length > 0 ? (
            <div className="absolute right-0 top-11 z-50 w-full min-w-[340px] max-w-[420px] overflow-hidden rounded-xl border border-[#EAECF0] bg-white shadow-lg">
              {searching ? (
                <div className="flex items-center justify-center gap-2 px-4 py-6 text-[13px] text-[#667085]">
                  <Loader2 className="size-4 animate-spin text-primary" />
                  Searching…
                </div>
              ) : populatedSearchGroups.length === 0 ? (
                <div className="px-4 py-6 text-center text-[13px] text-[#667085]">
                  No results found for &ldquo;{debouncedQuery || searchQuery.trim()}&rdquo;
                </div>
              ) : (
                <div className="max-h-[420px] overflow-y-auto py-1.5">
                  {populatedSearchGroups.map((group) => {
                    const GroupIcon = group.icon;
                    return (
                      <div key={group.key} className="py-1">
                        <p className="px-3.5 py-1 text-[11px] font-semibold uppercase tracking-[0.06em] text-[#98A2B3]">
                          {group.label}
                        </p>
                        {group.items.map((item) => (
                          <button
                            key={`${group.key}-${item.id}`}
                            type="button"
                            onClick={() =>
                              handleSelectSearchItem(group.key, item)
                            }
                            className="flex w-full items-center gap-2.5 px-3.5 py-2 text-left transition-colors hover:bg-[#F9FAFB] cursor-pointer"
                          >
                            {item.image_url ? (
                              // eslint-disable-next-line @next/next/no-img-element
                              <img
                                src={item.image_url}
                                alt=""
                                className="size-7 shrink-0 rounded-md object-cover bg-[#F2F4F7]"
                              />
                            ) : (
                              <span className="flex size-7 shrink-0 items-center justify-center rounded-md bg-[#F2F4F7] text-[#667085]">
                                {group.key === "products" ? (
                                  <Package className="size-3.5" strokeWidth={1.75} />
                                ) : (
                                  <GroupIcon className="size-3.5" strokeWidth={1.75} />
                                )}
                              </span>
                            )}
                            <div className="min-w-0 flex-1">
                              <p className="truncate text-[13px] font-medium text-[#101828]">
                                {item.title}
                              </p>
                              {item.subtitle ? (
                                <p className="truncate text-[12px] text-[#667085]">
                                  {item.subtitle}
                                </p>
                              ) : null}
                            </div>
                          </button>
                        ))}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          ) : null}
        </div>
        <button
          type="button"
          className="size-9 flex items-center justify-center rounded-full text-[#98A2B3] hover:bg-[#F9FAFB] hover:text-[#667085] cursor-pointer"
          aria-label="Help"
        >
          <CircleHelp className="size-5" strokeWidth={1.75} />
        </button>

        <button
          type="button"
          onClick={() => setIsNotificationOpen(true)}
          className="relative size-9 flex items-center justify-center rounded-full text-[#98A2B3] hover:bg-[#F9FAFB] hover:text-[#667085] cursor-pointer"
          aria-label="Open notifications"
        >
          <Bell className="size-5" strokeWidth={1.75} />
          <span className="absolute -top-0.5 -right-0.5 min-w-4 h-4 px-1 rounded-full bg-[#F38744] text-white text-[10px] font-semibold leading-4 text-center">
            {badgeCount}
          </span>
        </button>

        <div className="w-px h-6 bg-[#E4E7EC]" />

        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button
              type="button"
              className="flex items-center gap-1.5 rounded-full cursor-pointer outline-none focus:outline-none focus-visible:outline-none focus-visible:ring-0"
              aria-label="Account menu"
            >
              <Avatar className="size-8">
                {account?.avatar_url ? (
                  <AvatarImage src={account.avatar_url} alt={account.name} />
                ) : null}
                <AvatarFallback className="bg-[#F79009] text-white text-xs font-medium">
                  {account?.name?.[0] || ""}
                </AvatarFallback>
              </Avatar>
              <ChevronDown className="size-4 text-[#98A2B3]" strokeWidth={1.75} />
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent
            align="end"
            className="min-w-44 border border-[#D0D5DD]"
          >
            <DropdownMenuItem
              onClick={() => router.push("/configuration/account")}
            >
              Account settings
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem
              disabled={isLoggingOut}
              onClick={logout}
              className="text-[#D92D20] focus:text-[#D92D20]"
            >
              {isLoggingOut ? "Logging out..." : "Log out"}
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>

      <NotificationModal
        isOpen={isNotificationOpen}
        onClose={() => setIsNotificationOpen(false)}
      />
    </nav>
  );
};

export default Navbar;
