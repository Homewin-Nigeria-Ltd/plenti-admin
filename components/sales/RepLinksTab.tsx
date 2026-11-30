"use client";

import { useEffect, useMemo, useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { Copy, Download, MoreVertical, Search, Upload } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { cn } from "@/lib/utils";
import { Skeleton } from "@/components/ui/skeleton";
import {
  useRepLinksStore,
  type BulkUploadResult,
  type RepLinkRow,
} from "@/store/sales/useRepLinksStore";
import { PAGE_SIZE } from "@/lib/constant";
import { useDebounce } from "use-debounce";
import { SalesAvatar, StatusPill } from "./SalesPrimitives";
import { MOCK_TEAM_NAMES } from "./salesView";
import { useTeamMembersStore } from "@/store/sales/useTeamMembersStore";

export function RepLinksTab({
  addOpen,
  onAddOpenChange,
  bulkOpen,
  onBulkOpenChange,
}: {
  addOpen: boolean;
  onAddOpenChange: (open: boolean) => void;
  bulkOpen: boolean;
  onBulkOpenChange: (open: boolean) => void;
}) {
  const router = useRouter();
  const {
    links,
    summary,
    teams,
    pagination,
    loading,
    fetchLinks,
    fetchOptions,
  } = useRepLinksStore();
  const [search, setSearch] = useState("");
  const [team, setTeam] = useState("all");
  const [status, setStatus] = useState("all");
  const [page, setPage] = useState(1);
  const [ready, setReady] = useState<RepLinkRow | null>(null);
  const [reassign, setReassign] = useState<RepLinkRow | null>(null);
  const [debouncedSearch] = useDebounce(search, 400);

  useEffect(() => {
    void fetchOptions();
  }, [fetchOptions]);

  useEffect(() => {
    setPage(1);
  }, [debouncedSearch, team, status]);

  useEffect(() => {
    void fetchLinks({
      page,
      perPage: PAGE_SIZE,
      search: debouncedSearch,
      teamId: team,
      status,
    });
  }, [fetchLinks, page, debouncedSearch, team, status]);

  const teamPills = useMemo(() => {
    if (teams.length) return teams.map((item) => ({ id: String(item.id), name: item.name }));
    return MOCK_TEAM_NAMES.map((name) => ({ id: name, name }));
  }, [teams]);

  const stats = summary;
  const filtered = links;
  const total = pagination?.total ?? links.length;
  const lastPage = pagination?.last_page ?? 1;

  return (
    <div className="space-y-4">
      <p className="text-sm text-[#667085]">
        Every rep gets one trackable download link. Installs and sign-ups are credited
        to the rep who shared it.
      </p>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
        <MiniStat title="Rep links" value={String(stats.links)} hint={`${stats.active} active, ${stats.deactivated} deactivated`} />
        <MiniStat title="Link clicks" value={stats.clicks.toLocaleString()} hint="Funnel" />
        <MiniStat title="App installs" value={stats.installs.toLocaleString()} hint={stats.clicks ? `${Math.round((stats.installs / stats.clicks) * 100)}% of clicks` : "0% of clicks"} />
        <MiniStat title="Sign-ups" value={stats.signups.toLocaleString()} hint={stats.installs ? `${Math.round((stats.signups / stats.installs) * 100)}% of installs` : "0% of installs"} />
        <MiniStat title="First orders" value={stats.firstOrders.toLocaleString()} hint={stats.signups ? `${Math.round((stats.firstOrders / stats.signups) * 100)}% of sign-ups` : "0% of sign-ups"} />
      </div>

      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="relative max-w-md flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-[#98A2B3]" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search rep, link or code"
            className="h-10 rounded-lg border-[#E4E6EB] bg-white pl-9 text-[13px] shadow-none focus-visible:ring-0"
          />
        </div>
        <div className="flex flex-wrap items-center gap-1">
          <Chip active={team === "all"} onClick={() => setTeam("all")}>
            All teams
          </Chip>
          {teamPills.map((item) => (
            <Chip key={item.id} active={team === item.id} onClick={() => setTeam(item.id)}>
              {item.name}
            </Chip>
          ))}
          <Select value={status} onValueChange={setStatus}>
            <SelectTrigger className="ml-2 h-9 w-36 rounded-lg border-[#E4E6EB] text-[13px] shadow-none">
              <SelectValue placeholder="All statuses" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All statuses</SelectItem>
              <SelectItem value="active">Active</SelectItem>
              <SelectItem value="deactivated">Deactivated</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>

      <div className="overflow-hidden rounded-xl border border-[#E4E6EB] bg-white">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[900px] text-left">
            <thead>
              <tr className="border-b border-[#E4E6EB] text-[12px] font-medium text-[#667085]">
                <th className="px-4 py-3">Sales rep</th>
                <th className="px-4 py-3">Team</th>
                <th className="px-4 py-3">Download link</th>
                <th className="px-4 py-3">Clicks</th>
                <th className="px-4 py-3">Installs</th>
                <th className="px-4 py-3">Sign-ups</th>
                <th className="px-4 py-3">First orders</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3" />
              </tr>
            </thead>
            <tbody>
              {loading && links.length === 0 ? (
                <tr>
                  <td colSpan={9} className="px-4 py-6">
                    <Skeleton className="h-10 w-full" />
                  </td>
                </tr>
              ) : filtered.length === 0 ? (
                <tr>
                  <td colSpan={9} className="px-4 py-10 text-center text-sm text-[#667085]">
                    No rep links
                  </td>
                </tr>
              ) : filtered.map((link) => (
                <tr
                  key={link.id}
                  className="cursor-pointer border-b border-[#F2F4F7] last:border-0 hover:bg-[#F9FAFB]"
                  onClick={() => router.push(`/sales/rep-links/${link.id}`)}
                >
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-3">
                      <SalesAvatar name={link.name} src={link.avatarUrl} />
                      <span className="text-[13px] font-medium text-[#101828]">
                        {link.name}
                      </span>
                    </div>
                  </td>
                  <td className="px-4 py-3 text-[13px] text-[#344054]">{link.team}</td>
                  <td className="px-4 py-3">
                    <button
                      type="button"
                      className="inline-flex items-center gap-1 text-[13px] text-primary"
                      onClick={(e) => {
                        e.stopPropagation();
                        void navigator.clipboard.writeText(link.href || `plenti.link/${link.slug}`);
                        toast.success("Link copied");
                      }}
                    >
                      plenti.link/{link.slug}
                      <Copy className="size-3.5" />
                    </button>
                  </td>
                  <td className="px-4 py-3 text-[13px] text-[#344054]">{link.clicks}</td>
                  <td className="px-4 py-3 text-[13px] text-[#344054]">{link.installs}</td>
                  <td className="px-4 py-3 text-[13px] text-[#344054]">{link.signups}</td>
                  <td className="px-4 py-3 text-[13px] text-[#344054]">{link.firstOrders}</td>
                  <td className="px-4 py-3">
                    <StatusPill
                      label={link.status}
                      tone={link.status === "Active" ? "success" : "neutral"}
                    />
                  </td>
                  <td className="px-4 py-3 text-right">
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <button
                          type="button"
                          className="inline-flex size-8 items-center justify-center rounded-lg text-[#667085] hover:bg-[#F2F4F7]"
                          aria-label={`Actions for ${link.name}`}
                          onClick={(e) => e.stopPropagation()}
                        >
                          <MoreVertical className="size-4" />
                        </button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent
                        align="end"
                        className="min-w-[200px]"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <DropdownMenuItem
                          className="text-[13px] text-[#344054]"
                          onClick={(e) => {
                            e.stopPropagation();
                            setReassign(link);
                          }}
                        >
                          {link.status === "Deactivated"
                            ? "Reactivate"
                            : "Deactivate or reassign"}
                        </DropdownMenuItem>
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="flex items-center justify-between border-t border-[#E4E6EB] px-4 py-3 text-[12px] text-[#667085]">
          <p>
            Showing {filtered.length} of {total} rep links
          </p>
          <div className="flex gap-2">
            <button
              type="button"
              disabled={page <= 1}
              className="rounded-lg border border-[#E4E6EB] px-3 py-1.5 text-[13px] text-[#344054] disabled:opacity-50"
              onClick={() => setPage((prev) => Math.max(1, prev - 1))}
            >
              Previous
            </button>
            <button
              type="button"
              disabled={page >= lastPage}
              className="rounded-lg border border-[#E4E6EB] px-3 py-1.5 text-[13px] text-[#344054] disabled:opacity-50"
              onClick={() => setPage((prev) => prev + 1)}
            >
              Next
            </button>
          </div>
        </div>
      </div>

      <AddRepLinkDrawer
        open={addOpen}
        onClose={() => onAddOpenChange(false)}
        onCreated={(link) => {
          onAddOpenChange(false);
          setReady(link);
        }}
      />
      <BulkUploadModal open={bulkOpen} onClose={() => onBulkOpenChange(false)} />
      <LinkReadyModal link={ready} onClose={() => setReady(null)} />
      <DeactivateReassignModal
        link={reassign}
        onClose={() => setReassign(null)}
      />
    </div>
  );
}

function MiniStat({ title, value, hint }: { title: string; value: string; hint: string }) {
  return (
    <div className="rounded-xl border border-[#E4E6EB] bg-white p-4">
      <p className="text-[12px] text-[#667085]">{title}</p>
      <p className="mt-2 text-[22px] font-semibold text-[#101828]">{value}</p>
      <p className="mt-1 text-[12px] text-[#667085]">{hint}</p>
    </div>
  );
}

function Chip({
  active,
  onClick,
  children,
}: {
  active: boolean;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        "rounded-lg px-3 py-1.5 text-[13px] font-medium",
        active ? "bg-[#EEF4FF] text-primary" : "text-[#667085] hover:bg-[#F9FAFB]",
      )}
    >
      {children}
    </button>
  );
}

function AddRepLinkDrawer({
  open,
  onClose,
  onCreated,
}: {
  open: boolean;
  onClose: () => void;
  onCreated: (link: RepLinkRow) => void;
}) {
  const { options, optionsLoading, fetchOptions, createLink, saving } =
    useRepLinksStore();
  const { teamMembers, fetchTeamMembers } = useTeamMembersStore();
  const [repId, setRepId] = useState("");
  const [slug, setSlug] = useState("");
  const [team, setTeam] = useState("");
  const [market, setMarket] = useState("");
  const [code, setCode] = useState("");
  const [active, setActive] = useState(true);

  useEffect(() => {
    if (!open) return;
    void fetchOptions();
    void fetchTeamMembers(1, 100);
    setRepId("");
    setSlug("");
    setTeam("");
    setMarket("");
    setCode("");
    setActive(true);
  }, [open, fetchOptions, fetchTeamMembers]);

  const reps = options.reps.length
    ? options.reps
    : (Array.isArray(teamMembers) ? teamMembers : []).map((m) => ({
        id: Number(m.id),
        name: m.name,
      }));
  const teams = options.teams.length
    ? options.teams
    : MOCK_TEAM_NAMES.map((name, index) => ({ id: index + 1, name }));
  const markets = options.markets.length
    ? options.markets
    : ["Mile 3 Market", "Wuse Market", "Kwari Market"];

  const create = async () => {
    if (!repId) {
      toast.error("Choose a sales rep");
      return;
    }
    const linkSlug = slug.trim().toLowerCase().replace(/[^a-z0-9-]/g, "");
    if (!linkSlug) {
      toast.error("Enter a link name");
      return;
    }
    const created = await createLink({
      user_id: Number(repId),
      slug: linkSlug,
      ...(team ? { sales_team_id: Number(team) } : {}),
      ...(market ? { market_location: market } : {}),
      ...(code.trim() ? { code: code.trim() } : {}),
      is_active: active,
    });
    if (!created) {
      toast.error("Could not create rep link");
      return;
    }
    onCreated(created);
  };

  return (
    <Dialog open={open} onOpenChange={(isOpen) => !isOpen && onClose()}>
      <DialogContent
        showCloseButton={false}
        className="fixed inset-y-0 right-0 left-auto top-0 flex h-screen w-full max-w-[420px] translate-x-0 translate-y-0 flex-col gap-0 overflow-y-auto rounded-none border-l p-0 sm:max-w-[420px]"
      >
        <div className="px-5 py-4">
          <DialogTitle className="text-[18px] font-semibold text-[#101828]">
            Add rep link
          </DialogTitle>
          <p className="text-[13px] text-[#667085]">
            Create one trackable download link for a sales rep
          </p>
        </div>
        <div className="flex-1 space-y-4 px-5">
          <div>
            <p className="mb-1.5 text-[13px] font-medium text-[#344054]">Sales rep</p>
            <Select
              value={repId}
              onValueChange={(id) => {
                setRepId(id);
                const rep = reps.find((item) => String(item.id) === id);
                if (!rep) return;
                const token =
                  rep.name.replace(/[^a-zA-Z0-9]/g, "").slice(0, 12).toUpperCase() ||
                  "REP";
                setCode(`${token}24`);
              }}
            >
              <SelectTrigger className="h-10 w-full rounded-lg border-[#E4E6EB] text-[13px] shadow-none">
                <SelectValue placeholder="Choose a sales rep" />
              </SelectTrigger>
              <SelectContent>
                {optionsLoading && reps.length === 0 ? (
                  <SelectItem value="loading" disabled>
                    Loading…
                  </SelectItem>
                ) : (
                  reps.map((m) => (
                    <SelectItem key={m.id} value={String(m.id)}>
                      {m.name}
                    </SelectItem>
                  ))
                )}
              </SelectContent>
            </Select>
          </div>
          <div>
            <p className="mb-1.5 text-[13px] font-medium text-[#344054]">Link name</p>
            <Input
              value={slug}
              onChange={(e) => setSlug(e.target.value.toLowerCase())}
              placeholder="plenti.link/ name"
              className="h-10 rounded-lg border-[#E4E6EB] text-[13px] shadow-none"
            />
            <p className="mt-1 text-[12px] text-[#667085]">
              Short and permanent. Letters, numbers and hyphens only.
            </p>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <p className="mb-1.5 text-[13px] font-medium text-[#344054]">Team</p>
              <Select value={team} onValueChange={setTeam}>
                <SelectTrigger className="h-10 w-full rounded-lg border-[#E4E6EB] text-[13px] shadow-none">
                  <SelectValue placeholder="Select team" />
                </SelectTrigger>
                <SelectContent>
                  {teams.map((item) => (
                    <SelectItem key={item.id} value={String(item.id)}>
                      {item.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div>
              <p className="mb-1.5 text-[13px] font-medium text-[#344054]">Market location</p>
              <Select value={market} onValueChange={setMarket}>
                <SelectTrigger className="h-10 w-full rounded-lg border-[#E4E6EB] text-[13px] shadow-none">
                  <SelectValue placeholder="Select market" />
                </SelectTrigger>
                <SelectContent>
                  {markets.map((name) => (
                    <SelectItem key={name} value={name}>
                      {name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
          <div>
            <p className="mb-1.5 text-[13px] font-medium text-[#344054]">Referral code</p>
            <Input
              value={code}
              onChange={(e) => setCode(e.target.value.toUpperCase())}
              placeholder={repId ? "Created after you pick a rep" : "Pick a rep first"}
              className="h-10 rounded-lg border-[#E4E6EB] text-[13px] shadow-none"
            />
            <p className="mt-1 text-[12px] text-[#667085]">
              Backup code customers can type at sign up
            </p>
          </div>
          <div className="flex items-start justify-between gap-3 rounded-lg border border-[#E4E6EB] px-3 py-3">
            <div>
              <p className="text-[13px] font-medium text-[#101828]">Active as soon as it is created</p>
              <p className="text-[12px] text-[#667085]">
                You can deactivate or reassign it later without losing history
              </p>
            </div>
            <Switch checked={active} onCheckedChange={setActive} />
          </div>
        </div>
        <div className="mt-4 flex justify-end gap-2 border-t border-[#E4E6EB] px-5 py-4">
          <Button
            variant="outline"
            className="h-10 rounded-lg border-[#E4E6EB] text-[13px] text-[#344054]"
            onClick={onClose}
          >
            Cancel
          </Button>
          <Button
            className="h-10 rounded-lg bg-primary text-[13px] text-white hover:bg-primary/90"
            disabled={saving}
            onClick={() => void create()}
          >
            {saving ? "Creating…" : "Create link"}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

function LinkReadyModal({
  link,
  onClose,
}: {
  link: RepLinkRow | null;
  onClose: () => void;
}) {
  if (!link) return null;
  const href = link.href || `plenti.link/${link.slug}`;
  return (
    <Dialog open={!!link} onOpenChange={(open) => !open && onClose()}>
      <DialogContent
        showCloseButton={false}
        className="w-full max-w-[480px] gap-0 rounded-2xl p-0"
      >
        <div className="flex items-start justify-between px-6 pt-5">
          <div>
            <DialogTitle className="text-[18px] font-semibold text-[#101828]">
              Link ready for {link.name}
            </DialogTitle>
            <p className="text-[13px] text-[#667085]">
              Share it with customers and vendors. Every install is credited to her.
            </p>
          </div>
        </div>
        <div className="space-y-4 px-6 py-4">
          <div className="flex items-center justify-between rounded-lg border border-[#E4E6EB] px-3 py-2">
            <p className="text-[14px] font-medium text-[#101828]">{href}</p>
            <Button
              variant="outline"
              className="h-8 rounded-lg border-[#E4E6EB] text-[12px]"
              onClick={() => {
                void navigator.clipboard.writeText(href);
                toast.success("Copied");
              }}
            >
              <Copy className="size-3.5" />
              Copy
            </Button>
          </div>
          <div className="flex gap-4">
            <div className="flex size-28 items-center justify-center rounded-lg border border-[#E4E6EB] bg-[repeating-conic-gradient(#101828_0_25%,#fff_0_50%)] bg-size-[10px_10px]" />
            <div className="space-y-2 text-[13px] text-[#344054]">
              <p className="font-medium text-[#101828]">What customers get</p>
              <p>Android · Opens Google Play</p>
              <p>iPhone · Opens the App Store</p>
              <p>Desktop · Opens plenti.ng/get-the-app</p>
            </div>
          </div>
          <div className="rounded-lg bg-[#EEF4FF] px-3 py-2 text-[12px] text-[#3538CD]">
            Backup referral code: {link.referralCode}. Customers can type it at sign up
            if the link did not carry over.
          </div>
        </div>
        <div className="flex justify-end gap-2 border-t border-[#E4E6EB] px-6 py-4">
          <Button variant="outline" className="h-10 rounded-lg border-[#E4E6EB] text-[13px]">
            <Download className="size-4" />
            Download QR
          </Button>
          <Button
            className="h-10 rounded-lg bg-primary text-[13px] text-white hover:bg-primary/90"
            onClick={onClose}
          >
            Done
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

function BulkUploadModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { bulkUpload, downloadBulkTemplate, saving } = useRepLinksStore();
  const [file, setFile] = useState<File | null>(null);
  const [skipErrors, setSkipErrors] = useState(true);
  const [downloading, setDownloading] = useState(false);
  const [preview, setPreview] = useState<BulkUploadResult | null>(null);

  useEffect(() => {
    if (!open) {
      setFile(null);
      setSkipErrors(true);
      setPreview(null);
    }
  }, [open]);

  const runUpload = async (dryRun: boolean) => {
    if (!file) return;
    const result = await bulkUpload(file, { dryRun, skipErrors });
    if (!result) {
      toast.error("Could not upload rep links");
      return;
    }
    setPreview(result);
    if (dryRun) {
      toast.success(result.message || "Dry run complete");
      return;
    }
    if (!result.ok) {
      toast.error(result.message || "Could not upload rep links");
      return;
    }
    toast.success(result.message || "Rep links uploaded");
    onClose();
  };

  return (
    <Dialog open={open} onOpenChange={(isOpen) => !isOpen && onClose()}>
      <DialogContent showCloseButton={false} className="max-w-[480px] gap-0 rounded-2xl p-0">
        <div className="px-6 pt-5">
          <DialogTitle className="text-[18px] font-semibold text-[#101828]">
            Bulk upload rep links
          </DialogTitle>
          <p className="text-[13px] text-[#667085]">
            Add many reps at once from a CSV file or JSON array.
          </p>
        </div>
        <div className="space-y-3 px-6 py-4">
          <div className="flex items-center justify-between rounded-lg border border-[#E4E6EB] px-3 py-3">
            <div>
              <p className="text-[13px] font-medium text-[#101828]">CSV template</p>
              <p className="text-[12px] text-[#667085]">
                Fill it in, then upload it below. Link name is optional.
              </p>
            </div>
            <Button
              variant="outline"
              className="h-9 rounded-lg border-[#E4E6EB] text-[13px]"
              disabled={downloading}
              onClick={async () => {
                setDownloading(true);
                const ok = await downloadBulkTemplate();
                setDownloading(false);
                if (!ok) toast.error("Could not download template");
              }}
            >
              {downloading ? "Downloading…" : "Download template"}
            </Button>
          </div>
          <label className="flex min-h-36 cursor-pointer flex-col items-center justify-center rounded-xl border border-dashed border-[#D0D5DD] bg-[#F9FAFB] text-center">
            <Upload className="mb-2 size-5 text-[#98A2B3]" />
            <p className="text-[13px] font-medium text-[#101828]">
              Drop a CSV or JSON file here or browse
            </p>
            <p className="text-[12px] text-[#667085]">Up to 500 rows per file</p>
            <input
              type="file"
              accept=".csv,.json,text/csv,application/json"
              className="hidden"
              onChange={(e) => {
                setFile(e.target.files?.[0] ?? null);
                setPreview(null);
              }}
            />
          </label>
          <p className="text-[12px] text-[#667085]">
            {file?.name || "No file chosen"}
          </p>
          <div className="flex items-start justify-between gap-3 rounded-lg border border-[#E4E6EB] px-3 py-3">
            <div>
              <p className="text-[13px] font-medium text-[#101828]">Skip rows with errors</p>
              <p className="text-[12px] text-[#667085]">
                Valid rows are still created if some rows fail
              </p>
            </div>
            <Switch checked={skipErrors} onCheckedChange={setSkipErrors} />
          </div>
          {preview ? (
            <div className="rounded-lg border border-[#E4E6EB] bg-[#F9FAFB] px-3 py-3 text-[12px] text-[#344054]">
              <p className="font-medium text-[#101828]">
                {preview.dryRun ? "Preview" : "Result"} · {preview.created} created,{" "}
                {preview.skipped} skipped, {preview.failed} failed
              </p>
              {preview.errors.length ? (
                <ul className="mt-2 list-disc space-y-1 pl-4 text-[#B42318]">
                  {preview.errors.slice(0, 8).map((error) => (
                    <li key={error}>{error}</li>
                  ))}
                </ul>
              ) : null}
            </div>
          ) : null}
        </div>
        <div className="flex justify-end gap-2 border-t border-[#E4E6EB] px-6 py-4">
          <Button variant="outline" className="h-10 rounded-lg text-[13px]" onClick={onClose}>
            Cancel
          </Button>
          <Button
            variant="outline"
            className="h-10 rounded-lg border-[#E4E6EB] text-[13px] text-[#344054]"
            disabled={!file || saving}
            onClick={() => void runUpload(true)}
          >
            {saving ? "Checking…" : "Preview"}
          </Button>
          <Button
            className="h-10 rounded-lg bg-primary text-[13px] text-white hover:bg-primary/90"
            disabled={!file || saving}
            onClick={() => void runUpload(false)}
          >
            {saving ? "Uploading…" : "Upload"}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

function DeactivateReassignModal({
  link,
  onClose,
}: {
  link: RepLinkRow | null;
  onClose: () => void;
}) {
  const { toggleLink, reassignLink, saving, options, fetchOptions } =
    useRepLinksStore();
  const { teamMembers, fetchTeamMembers } = useTeamMembersStore();
  const isDeactivated = link?.status === "Deactivated";
  const [mode, setMode] = useState<"deactivate" | "reactivate" | "reassign">(
    isDeactivated ? "reactivate" : "reassign",
  );
  const [owner, setOwner] = useState("");

  useEffect(() => {
    if (!link) return;
    setMode(link.status === "Deactivated" ? "reactivate" : "reassign");
    setOwner("");
    void fetchOptions();
    void fetchTeamMembers(1, 100);
  }, [link, fetchOptions, fetchTeamMembers]);

  const candidates = useMemo(() => {
    const fromOptions = options.reps.map((rep) => ({
      id: String(rep.id),
      name: rep.name,
    }));
    const fromMembers = (Array.isArray(teamMembers) ? teamMembers : []).map(
      (member) => ({ id: String(member.id), name: member.name }),
    );
    const seen = new Set<string>();
    return [...fromOptions, ...fromMembers].filter((row) => {
      if (seen.has(row.id)) return false;
      if (link && (row.id === String(link.userId) || row.name === link.name)) {
        return false;
      }
      seen.add(row.id);
      return true;
    });
  }, [options.reps, teamMembers, link]);

  if (!link) return null;
  return (
    <Dialog open={!!link} onOpenChange={(open) => !open && onClose()}>
      <DialogContent showCloseButton={false} className="max-w-[460px] gap-0 rounded-2xl p-0">
        <div className="px-6 pt-5">
          <DialogTitle className="text-[18px] font-semibold text-[#101828]">
            {isDeactivated ? "Reactivate or reassign link" : "Deactivate or reassign link"}
          </DialogTitle>
          <p className="text-[13px] text-[#667085]">
            plenti.link/{link.slug} · {link.name} · {link.team}
          </p>
        </div>
        <div className="space-y-3 px-6 py-4">
          <RadioGroup
            value={mode}
            onValueChange={(v) => setMode(v as "deactivate" | "reactivate" | "reassign")}
          >
            {isDeactivated ? (
              <Label className="flex items-start gap-2 rounded-lg border border-[#E4E6EB] px-3 py-3 font-normal">
                <RadioGroupItem value="reactivate" />
                <span>
                  <span className="block text-[13px] font-medium text-[#101828]">Reactivate</span>
                  <span className="text-[12px] text-[#667085]">
                    The link starts sending people to the stores again. New installs and
                    sign-ups are credited to {link.name.split(" ")[0]}.
                  </span>
                </span>
              </Label>
            ) : (
              <Label className="flex items-start gap-2 rounded-lg border border-[#E4E6EB] px-3 py-3 font-normal">
                <RadioGroupItem value="deactivate" />
                <span>
                  <span className="block text-[13px] font-medium text-[#101828]">Deactivate</span>
                  <span className="text-[12px] text-[#667085]">
                    The link stops sending people to the stores and shows a “link is no longer
                    active” page. Past installs and sign-ups stay with {link.name.split(" ")[0]}.
                  </span>
                </span>
              </Label>
            )}
            <Label className="flex items-start gap-2 rounded-lg border border-[#E4E6EB] px-3 py-3 font-normal">
              <RadioGroupItem value="reassign" />
              <span className="block w-full">
                <span className="block text-[13px] font-medium text-[#101828]">
                  Reassign to another rep
                </span>
                <span className="text-[12px] text-[#667085]">
                  The link keeps working. New installs and sign-ups are credited to the new
                  owner. Past numbers stay with {link.name.split(" ")[0]}.
                </span>
                {mode === "reassign" ? (
                  <Select value={owner} onValueChange={setOwner}>
                    <SelectTrigger className="mt-2 h-10 w-full rounded-lg border-[#E4E6EB] text-[13px] shadow-none">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {candidates.map((r) => (
                        <SelectItem key={r.id} value={r.id}>
                          {r.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                ) : null}
              </span>
            </Label>
          </RadioGroup>
          <p className="text-[12px] text-[#667085]">History is never deleted</p>
        </div>
        <div className="flex justify-end gap-2 border-t border-[#E4E6EB] px-6 py-4">
          <Button variant="outline" className="h-10 rounded-lg text-[13px]" onClick={onClose}>
            Cancel
          </Button>
          <Button
            className="h-10 rounded-lg bg-primary text-[13px] text-white hover:bg-primary/90"
            disabled={saving || (mode === "reassign" && !owner)}
            onClick={async () => {
              if (!link) return;
              if (mode === "reassign") {
                const ok = await reassignLink(link.id, Number(owner));
                if (!ok) {
                  toast.error("Could not reassign link");
                  return;
                }
                toast.success("Link reassigned");
                onClose();
                return;
              }
              const ok = await toggleLink(link.id);
              if (!ok) {
                toast.error(
                  mode === "deactivate"
                    ? "Could not deactivate link"
                    : "Could not reactivate link",
                );
                return;
              }
              toast.success(
                mode === "deactivate" ? "Link deactivated" : "Link reactivated",
              );
              onClose();
            }}
          >
            {mode === "deactivate"
              ? "Deactivate"
              : mode === "reactivate"
                ? "Reactivate"
                : "Reassign link"}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
