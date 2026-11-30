"use client";

import { useEffect, useMemo, useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { Copy, Download, MoreVertical, Plus, Search, Upload } from "lucide-react";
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
import { useTeamMembersStore } from "@/store/sales/useTeamMembersStore";
import { useSalesTeamsStore } from "@/store/sales/useSalesTeamsStore";
import { SalesAvatar, StatusPill } from "./SalesPrimitives";
import {
  MOCK_REP_LINKS,
  MOCK_REP_LINK_STATS,
  MOCK_TEAM_NAMES,
  type MockRepLink,
} from "./salesView";

export function RepLinksTab() {
  const router = useRouter();
  const [links, setLinks] = useState<MockRepLink[]>(MOCK_REP_LINKS);
  const [search, setSearch] = useState("");
  const [team, setTeam] = useState("all");
  const [status, setStatus] = useState("all");
  const [addOpen, setAddOpen] = useState(false);
  const [bulkOpen, setBulkOpen] = useState(false);
  const [ready, setReady] = useState<MockRepLink | null>(null);
  const [reassign, setReassign] = useState<MockRepLink | null>(null);

  const filtered = useMemo(() => {
    return links.filter((link) => {
      const q = search.trim().toLowerCase();
      if (q && !`${link.name} ${link.slug} ${link.referralCode}`.toLowerCase().includes(q)) {
        return false;
      }
      if (team !== "all" && link.team !== team) return false;
      if (status === "active" && link.status !== "Active") return false;
      if (status === "deactivated" && link.status !== "Deactivated") return false;
      return true;
    });
  }, [links, search, team, status]);

  const stats = {
    ...MOCK_REP_LINK_STATS,
    links: links.length,
    active: links.filter((l) => l.status === "Active").length,
    deactivated: links.filter((l) => l.status === "Deactivated").length,
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <p className="text-sm text-[#667085]">
          Every rep gets one trackable download link. Installs and sign-ups are credited
          to the rep who shared it.
        </p>
        <div className="flex gap-2">
          <Button
            variant="outline"
            className="h-9 rounded-lg border-[#D0D5DD] bg-white text-[13px] text-[#344054]"
            onClick={() => setBulkOpen(true)}
          >
            <Upload className="size-4" />
            Bulk upload
          </Button>
          <Button
            className="h-9 rounded-lg bg-primary text-[13px] text-white hover:bg-primary/90"
            onClick={() => setAddOpen(true)}
          >
            <Plus className="size-4" />
            Add rep link
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
        <MiniStat title="Rep links" value={String(stats.links)} hint={`${stats.active} active, ${stats.deactivated} deactivated`} />
        <MiniStat title="Link clicks" value={stats.clicks.toLocaleString()} hint="1 to 17 Nov" />
        <MiniStat title="App installs" value={stats.installs.toLocaleString()} hint="60% of clicks" />
        <MiniStat title="Sign-ups" value={stats.signups.toLocaleString()} hint="75% of installs" />
        <MiniStat title="First orders" value={stats.firstOrders.toLocaleString()} hint="46% of sign-ups" />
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
          {MOCK_TEAM_NAMES.map((name) => (
            <Chip key={name} active={team === name} onClick={() => setTeam(name)}>
              {name}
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
              {filtered.map((link) => (
                <tr
                  key={link.id}
                  className="cursor-pointer border-b border-[#F2F4F7] last:border-0 hover:bg-[#F9FAFB]"
                  onClick={() => router.push(`/sales/rep-links/${link.slug}`)}
                >
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-3">
                      <SalesAvatar name={link.name} />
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
                        void navigator.clipboard.writeText(`plenti.link/${link.slug}`);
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
            Showing {filtered.length} of {links.length} rep links
          </p>
          <div className="flex gap-2">
            <button className="rounded-lg border border-[#E4E6EB] px-3 py-1.5 text-[13px] text-[#344054]">
              Previous
            </button>
            <button className="rounded-lg border border-[#E4E6EB] px-3 py-1.5 text-[13px] text-[#344054]">
              Next
            </button>
          </div>
        </div>
      </div>

      <AddRepLinkDrawer
        open={addOpen}
        onClose={() => setAddOpen(false)}
        onCreated={(link) => {
          setLinks((prev) => [link, ...prev]);
          setAddOpen(false);
          setReady(link);
        }}
      />
      <BulkUploadModal open={bulkOpen} onClose={() => setBulkOpen(false)} />
      <LinkReadyModal link={ready} onClose={() => setReady(null)} />
      <DeactivateReassignModal
        link={reassign}
        onClose={() => setReassign(null)}
        onDeactivate={() => {
          if (!reassign) return;
          setLinks((prev) =>
            prev.map((l) =>
              l.id === reassign.id ? { ...l, status: "Deactivated" } : l,
            ),
          );
          setReassign(null);
          toast.success("Link deactivated");
        }}
        onReactivate={() => {
          if (!reassign) return;
          setLinks((prev) =>
            prev.map((l) =>
              l.id === reassign.id ? { ...l, status: "Active" } : l,
            ),
          );
          setReassign(null);
          toast.success("Link reactivated");
        }}
        onReassign={(owner) => {
          if (!reassign) return;
          setLinks((prev) =>
            prev.map((l) =>
              l.id === reassign.id ? { ...l, name: owner, status: "Active" } : l,
            ),
          );
          setReassign(null);
          toast.success("Link reassigned");
        }}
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
  onCreated: (link: MockRepLink) => void;
}) {
  const { teamMembers, fetchTeamMembers } = useTeamMembersStore();
  const { teams, fetchTeams } = useSalesTeamsStore();
  const [repId, setRepId] = useState("");
  const [slug, setSlug] = useState("");
  const [team, setTeam] = useState("");
  const [market, setMarket] = useState("");
  const [active, setActive] = useState(true);

  useEffect(() => {
    if (open) {
      void fetchTeamMembers(1, 100);
      void fetchTeams();
    }
  }, [open, fetchTeamMembers, fetchTeams]);

  const members = Array.isArray(teamMembers) ? teamMembers : [];
  const selected = members.find((m) => String(m.id) === repId);

  const create = () => {
    const name = selected?.name || "Amara Okonkwo";
    const linkName =
      slug.trim() || name.split(" ")[0].toLowerCase().replace(/[^a-z0-9-]/g, "");
    onCreated({
      id: `new-${Date.now()}`,
      name,
      team: team || "Port Harcourt",
      slug: linkName,
      clicks: 0,
      installs: 0,
      signups: 0,
      firstOrders: 0,
      status: active ? "Active" : "Deactivated",
      market: market || "Mile 3 Market",
      created: "Today",
      referralCode: `${linkName.slice(0, 8).toUpperCase()}24`,
    });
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
            <Select value={repId} onValueChange={setRepId}>
              <SelectTrigger className="h-10 w-full rounded-lg border-[#E4E6EB] text-[13px] shadow-none">
                <SelectValue placeholder="Choose a sales rep" />
              </SelectTrigger>
              <SelectContent>
                {members.map((m) => (
                  <SelectItem key={m.id} value={String(m.id)}>
                    {m.name}
                  </SelectItem>
                ))}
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
                  {(teams.length ? teams.map((t) => t.name) : [...MOCK_TEAM_NAMES]).map(
                    (name) => (
                      <SelectItem key={name} value={name}>
                        {name}
                      </SelectItem>
                    ),
                  )}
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
                  {["Mile 3 Market", "Wuse Market", "Kwari Market"].map((name) => (
                    <SelectItem key={name} value={name}>
                      {name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
          <div>
            <p className="text-[13px] font-medium text-[#344054]">Referral code</p>
            <p className="text-[12px] text-[#667085]">Created after you pick a rep</p>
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
            onClick={create}
          >
            Create link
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
  link: MockRepLink | null;
  onClose: () => void;
}) {
  if (!link) return null;
  const href = `plenti.link/${link.slug}`;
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
  const [fileName, setFileName] = useState("");
  return (
    <Dialog open={open} onOpenChange={(isOpen) => !isOpen && onClose()}>
      <DialogContent showCloseButton={false} className="max-w-[480px] gap-0 rounded-2xl p-0">
        <div className="px-6 pt-5">
          <DialogTitle className="text-[18px] font-semibold text-[#101828]">
            Bulk upload rep links
          </DialogTitle>
          <p className="text-[13px] text-[#667085]">Add many reps at once from a CSV file.</p>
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
              onClick={() => toast.success("Template downloaded")}
            >
              Download template
            </Button>
          </div>
          <label className="flex min-h-36 cursor-pointer flex-col items-center justify-center rounded-xl border border-dashed border-[#D0D5DD] bg-[#F9FAFB] text-center">
            <Upload className="mb-2 size-5 text-[#98A2B3]" />
            <p className="text-[13px] font-medium text-[#101828]">
              Drop a CSV here or browse
            </p>
            <p className="text-[12px] text-[#667085]">Up to 500 rows per file</p>
            <input
              type="file"
              accept=".csv"
              className="hidden"
              onChange={(e) => setFileName(e.target.files?.[0]?.name || "")}
            />
          </label>
          <p className="text-[12px] text-[#667085]">
            {fileName || "No file chosen"}
          </p>
        </div>
        <div className="flex justify-end gap-2 border-t border-[#E4E6EB] px-6 py-4">
          <Button variant="outline" className="h-10 rounded-lg text-[13px]" onClick={onClose}>
            Cancel
          </Button>
          <Button
            className="h-10 rounded-lg bg-primary text-[13px] text-white hover:bg-primary/90"
            disabled={!fileName}
            onClick={() => {
              toast.success("Upload queued");
              onClose();
            }}
          >
            Upload
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

function DeactivateReassignModal({
  link,
  onClose,
  onDeactivate,
  onReactivate,
  onReassign,
}: {
  link: MockRepLink | null;
  onClose: () => void;
  onDeactivate: () => void;
  onReactivate: () => void;
  onReassign: (owner: string) => void;
}) {
  const isDeactivated = link?.status === "Deactivated";
  const [mode, setMode] = useState<"deactivate" | "reactivate" | "reassign">(
    isDeactivated ? "reactivate" : "reassign",
  );
  const [owner, setOwner] = useState("Yusuf Danladi");

  useEffect(() => {
    if (!link) return;
    setMode(link.status === "Deactivated" ? "reactivate" : "reassign");
  }, [link]);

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
                      {MOCK_REP_LINKS.map((r) => (
                        <SelectItem key={r.id} value={r.name}>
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
            onClick={() => {
              if (mode === "deactivate") onDeactivate();
              else if (mode === "reactivate") onReactivate();
              else onReassign(owner);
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
