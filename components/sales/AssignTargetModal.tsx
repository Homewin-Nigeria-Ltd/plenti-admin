"use client";

import { useEffect, useMemo, useState, type FormEvent } from "react";
import { X } from "lucide-react";
import { toast } from "sonner";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useSalesTeamsStore } from "@/store/sales/useSalesTeamsStore";
import { useTeamMembersStore } from "@/store/sales/useTeamMembersStore";
import { useTargetsStore, type PeriodType } from "@/store/sales/useTargetsStore";
import { SalesAvatar, FieldLabel, Segmented } from "./SalesPrimitives";
import {
  MOCK_MEMBER_EXTRAS,
  MOCK_TEAM_TARGETS,
  currentMonthLabel,
  daysLeftInMonth,
  formatNaira,
  formatNairaCompact,
  membersCountOf,
  monthRange,
  num,
  teamNameOf,
} from "./salesView";

type AssignTargetModalProps = {
  isOpen: boolean;
  onClose: () => void;
  initialUserId?: number;
};

type SplitMode = "equal" | "per_rep";
type Scope = "one" | "team";
type Measure = "value" | "orders";

function digitsOnly(value: string) {
  return value.replace(/[^\d]/g, "");
}

function formatGrouped(value: string) {
  const digits = digitsOnly(value);
  if (!digits) return "";
  return Number(digits).toLocaleString("en-NG");
}

function previousMonthLabel(date = new Date()) {
  return new Date(date.getFullYear(), date.getMonth() - 1, 1).toLocaleDateString(
    "en-GB",
    { month: "long" },
  );
}

function periodChoices(date = new Date()) {
  const month = currentMonthLabel(date);
  const daysLeft = daysLeftInMonth(date);
  const monthly = monthRange(date);
  const quarter = Math.floor(date.getMonth() / 3) + 1;
  const qStart = new Date(date.getFullYear(), (quarter - 1) * 3, 1);
  const qEnd = new Date(date.getFullYear(), quarter * 3, 0);
  const yStart = new Date(date.getFullYear(), 0, 1);
  const yEnd = new Date(date.getFullYear(), 11, 31);
  return [
    {
      id: "monthly",
      period: "monthly" as PeriodType,
      label: `${month} - ${daysLeft} days left`,
      start: monthly.start,
      end: monthly.end,
    },
    {
      id: "quarterly",
      period: "quarterly" as PeriodType,
      label: `Q${quarter} ${date.getFullYear()}`,
      start: `${qStart.getFullYear()}-${String(qStart.getMonth() + 1).padStart(2, "0")}-01`,
      end: `${qEnd.getFullYear()}-${String(qEnd.getMonth() + 1).padStart(2, "0")}-${String(qEnd.getDate()).padStart(2, "0")}`,
    },
    {
      id: "yearly",
      period: "yearly" as PeriodType,
      label: String(date.getFullYear()),
      start: `${yStart.getFullYear()}-01-01`,
      end: `${yEnd.getFullYear()}-12-31`,
    },
  ];
}

export function AssignTargetModal({
  isOpen,
  onClose,
  initialUserId,
}: AssignTargetModalProps) {
  const { teams, fetchTeams } = useSalesTeamsStore();
  const { teamMembers, fetchTeamMembers } = useTeamMembersStore();
  const { saving, createTarget, assignOptions, fetchAssignOptions } =
    useTargetsStore();

  const [scope, setScope] = useState<Scope>(initialUserId ? "one" : "team");
  const [teamId, setTeamId] = useState<string>("");
  const [periodId, setPeriodId] = useState<string>("");
  const [measure, setMeasure] = useState<Measure>("value");
  const [teamTarget, setTeamTarget] = useState("");
  const [split, setSplit] = useState<SplitMode>("equal");
  const [perRep, setPerRep] = useState<Record<number, string>>({});
  const [bonus, setBonus] = useState("");
  const [notifySms, setNotifySms] = useState(false);
  const [oneRepId, setOneRepId] = useState<string>(
    initialUserId ? String(initialUserId) : "",
  );
  const [error, setError] = useState<string | null>(null);
  const [attempted, setAttempted] = useState(false);

  const periods = useMemo(() => periodChoices(), []);

  useEffect(() => {
    if (!isOpen) return;
    void fetchTeams();
    void fetchTeamMembers(1, 100);
    void fetchAssignOptions();
    setError(null);
    setAttempted(false);
    setScope(initialUserId ? "one" : "team");
    setSplit("equal");
    setTeamId("");
    setPeriodId("");
    setTeamTarget("");
    setPerRep({});
    setBonus("");
    setNotifySms(false);
    setMeasure("value");
    setOneRepId(initialUserId ? String(initialUserId) : "");
  }, [isOpen, fetchTeams, fetchTeamMembers, fetchAssignOptions, initialUserId]);

  const optionTeams = Array.isArray(assignOptions?.teams)
    ? assignOptions.teams
    : [];
  const optionMembers = [
    ...(Array.isArray(assignOptions?.members) ? assignOptions.members : []),
    ...(Array.isArray(assignOptions?.users) ? assignOptions.users : []),
    ...(Array.isArray(assignOptions?.reps) ? assignOptions.reps : []),
  ];
  const teamChoices = optionTeams.length ? optionTeams : teams;
  const selectedTeam = teamChoices.find((t: any) => String(t.id) === teamId);
  const teamLabel = selectedTeam?.name || MOCK_TEAM_TARGETS[0].name;
  const selectedPeriod = periods.find((p) => p.id === periodId);

  const reps = useMemo(() => {
    const list = optionMembers.length
      ? optionMembers
      : Array.isArray(teamMembers)
        ? teamMembers
        : [];
    const filtered = selectedTeam
      ? list.filter((m) => {
          const name = teamNameOf(m, "");
          return (
            !name ||
            name
              .toLowerCase()
              .includes(teamLabel.replace(/ team$/i, "").toLowerCase())
          );
        })
      : list;
    const source = filtered.length ? filtered : list;
    return source.map((member, index) => ({
      id: member.id,
      name: member.name,
      avatarUrl: member.avatar_url,
      sold: MOCK_MEMBER_EXTRAS[index % MOCK_MEMBER_EXTRAS.length].achieved,
    }));
  }, [optionMembers, teamMembers, selectedTeam, teamLabel]);

  const targetNumber = num(digitsOnly(teamTarget));
  const equalShare = reps.length ? Math.round(targetNumber / reps.length) : 0;
  const canSplit = Boolean(teamId) && targetNumber > 0;

  const assignedTotal = useMemo(() => {
    if (split === "equal") return equalShare * reps.length;
    return reps.reduce((sum, r) => sum + num(digitsOnly(perRep[r.id] ?? "")), 0);
  }, [split, equalShare, reps, perRep]);

  const remaining = targetNumber - assignedTotal;
  const missingRep = reps.find(
    (r) => split === "per_rep" && !digitsOnly(perRep[r.id] ?? ""),
  );
  const prevMonth = previousMonthLabel();

  const sharedPayload = () => ({
    measure_by:
      measure === "value"
        ? ("sales_value" as const)
        : ("number_of_orders" as const),
    bonus_commission_rate: bonus ? Number(bonus) : null,
    notify_by_sms: notifySms,
    period: (selectedPeriod?.period ?? "monthly") as PeriodType,
    start_date: selectedPeriod?.start ?? monthRange().start,
    end_date: selectedPeriod?.end ?? monthRange().end,
  });

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setAttempted(true);
    setError(null);

    if (!teamId) {
      setError("Choose a team");
      return;
    }
    if (!periodId) {
      setError("Choose a period");
      return;
    }
    if (targetNumber <= 0) {
      setError(
        scope === "one" ? "Enter a target" : "Enter a team target",
      );
      return;
    }

    if (scope === "one") {
      if (!oneRepId) {
        setError("Choose a sales rep");
        return;
      }
      const ok = await createTarget({
        user_id: Number(oneRepId),
        sales_team_id: Number(teamId),
        target_amount: targetNumber,
        ...sharedPayload(),
      });
      if (ok) {
        toast.success("Target assigned");
        onClose();
      }
      return;
    }

    if (split === "per_rep" && missingRep) {
      setError(
        `Enter a target for ${missingRep.name.split(" ")[0]}, or turn him off for this month`,
      );
      return;
    }
    if (split === "per_rep" && remaining !== 0) {
      setError(
        `Rep targets add up to ${formatNaira(assignedTotal)}. Share the remaining ${formatNaira(Math.abs(remaining))} or lower the team target.`,
      );
      return;
    }

    if (split === "equal") {
      const ok = await createTarget({
        user_id: reps.map((r) => r.id),
        sales_team_id: Number(teamId),
        target_amount: targetNumber,
        ...sharedPayload(),
      });
      if (ok) {
        toast.success("Target assigned");
        onClose();
      }
      return;
    }

    let allOk = true;
    for (const rep of reps) {
      const amount = num(digitsOnly(perRep[rep.id] ?? ""));
      if (amount <= 0) continue;
      const ok = await createTarget({
        user_id: rep.id,
        sales_team_id: Number(teamId),
        target_amount: amount,
        ...sharedPayload(),
      });
      if (!ok) allOk = false;
    }
    if (allOk) {
      toast.success("Target assigned");
      onClose();
    }
  };

  const visibleReps = reps.slice(0, 5);
  const hiddenReps = reps.slice(5);
  const hiddenTotal =
    split === "equal"
      ? equalShare * hiddenReps.length
      : hiddenReps.reduce(
          (sum, r) => sum + num(digitsOnly(perRep[r.id] ?? "")),
          0,
        );

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
      <DialogContent
        showCloseButton={false}
        className="flex max-h-[92vh] w-full max-w-[560px] flex-col gap-0 overflow-hidden rounded-2xl p-0"
      >
        <div className="flex items-start justify-between px-6 pt-5">
          <div>
            <DialogTitle className="text-[18px] font-semibold text-[#101828]">
              Assign Target
            </DialogTitle>
            <DialogDescription className="text-[13px] text-[#667085]">
              Reps see their target and progress in the Sales Rep app
            </DialogDescription>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="inline-flex size-8 items-center justify-center rounded-lg text-[#667085] hover:bg-[#F9FAFB]"
            aria-label="Close"
          >
            <X className="size-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex min-h-0 flex-1 flex-col">
          <div className="flex-1 space-y-4 overflow-y-auto px-6 py-4">
            <div>
              <FieldLabel>Assign to</FieldLabel>
              <Segmented
                value={scope}
                onChange={(value) => {
                  setScope(value);
                  setError(null);
                  setAttempted(false);
                }}
                options={[
                  { id: "one", label: "One rep" },
                  { id: "team", label: "A whole team" },
                ]}
              />
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <FieldLabel required>Team</FieldLabel>
                <Select value={teamId || undefined} onValueChange={setTeamId}>
                  <SelectTrigger className="h-10 w-full rounded-lg border-[#E4E6EB] text-[13px] shadow-none">
                    <SelectValue placeholder="Choose team" />
                  </SelectTrigger>
                  <SelectContent>
                    {(teamChoices.length ? teamChoices : MOCK_TEAM_TARGETS).map(
                      (team: any, index: number) => {
                        const mock = MOCK_TEAM_TARGETS[index] ?? MOCK_TEAM_TARGETS[0];
                        const repsCount = membersCountOf(team, mock.reps);
                        return (
                          <SelectItem key={team.id} value={String(team.id)}>
                            {team.name} - {repsCount} reps
                          </SelectItem>
                        );
                      },
                    )}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <FieldLabel>Period</FieldLabel>
                <Select value={periodId || undefined} onValueChange={setPeriodId}>
                  <SelectTrigger className="h-10 w-full rounded-lg border-[#E4E6EB] text-[13px] shadow-none">
                    <SelectValue placeholder="Choose period" />
                  </SelectTrigger>
                  <SelectContent>
                    {periods.map((period) => (
                      <SelectItem key={period.id} value={period.id}>
                        {period.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            {scope === "one" ? (
              <div>
                <FieldLabel required>Sales rep</FieldLabel>
                <Select value={oneRepId || undefined} onValueChange={setOneRepId}>
                  <SelectTrigger className="h-10 w-full rounded-lg border-[#E4E6EB] text-[13px] shadow-none">
                    <SelectValue placeholder="Choose a sales rep" />
                  </SelectTrigger>
                  <SelectContent>
                    {reps.map((rep) => (
                      <SelectItem key={rep.id} value={String(rep.id)}>
                        {rep.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            ) : null}

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <FieldLabel>Measure by</FieldLabel>
                <Segmented
                  value={measure}
                  onChange={setMeasure}
                  options={[
                    { id: "value", label: "Sales value" },
                    { id: "orders", label: "Number of orders" },
                  ]}
                />
              </div>
              <div>
                <FieldLabel required>
                  {scope === "one" ? "Rep target" : "Team target"}
                </FieldLabel>
                <Input
                  value={formatGrouped(teamTarget)}
                  onChange={(e) => setTeamTarget(digitsOnly(e.target.value))}
                  placeholder={scope === "one" ? "Enter target" : "Enter team target"}
                  className="h-10 rounded-lg border-[#E4E6EB] text-[13px] shadow-none"
                />
                {canSplit ? (
                  <p className="mt-1 text-[12px] text-[#667085]">
                    Last month they sold {formatNairaCompact(15_200_000)}
                  </p>
                ) : null}
              </div>
            </div>

            {scope === "team" ? (
              <div>
                <div className="mb-2 flex items-center justify-between">
                  <p className="text-[13px] font-medium text-[#344054]">
                    Split between reps
                  </p>
                  <Segmented
                    value={split}
                    onChange={setSplit}
                    options={[
                      { id: "equal", label: "Equally" },
                      { id: "per_rep", label: "Set per rep" },
                    ]}
                  />
                </div>
                {!canSplit ? (
                  <div className="rounded-lg bg-[#F9FAFB] px-4 py-10 text-center text-[13px] text-[#98A2B3]">
                    Choose a team and enter a target to split it
                  </div>
                ) : (
                  <>
                    <div className="space-y-2">
                      {visibleReps.map((rep) => {
                        const empty =
                          split === "per_rep" &&
                          attempted &&
                          !digitsOnly(perRep[rep.id] ?? "");
                        return (
                          <div key={rep.id} className="flex items-center gap-3">
                            <SalesAvatar name={rep.name} src={rep.avatarUrl} />
                            <div className="min-w-0 flex-1">
                              <p className="text-[13px] font-medium text-[#101828]">
                                {rep.name}
                              </p>
                              <p className="text-[12px] text-[#667085]">
                                Sold {formatNairaCompact(rep.sold)} in {prevMonth}
                              </p>
                              {empty ? (
                                <p className="mt-0.5 text-[12px] text-[#D92D20]">
                                  Enter a target for {rep.name.split(" ")[0]}, or
                                  turn him off for this month
                                </p>
                              ) : null}
                            </div>
                            {split === "equal" ? (
                              <p className="text-[13px] text-[#344054]">
                                {formatNaira(equalShare)}
                              </p>
                            ) : (
                              <Input
                                value={formatGrouped(perRep[rep.id] ?? "")}
                                onChange={(e) =>
                                  setPerRep((prev) => ({
                                    ...prev,
                                    [rep.id]: digitsOnly(e.target.value),
                                  }))
                                }
                                placeholder="Enter amount"
                                className={`h-9 w-36 rounded-lg text-[13px] shadow-none ${
                                  empty ? "border-[#FDA29B]" : "border-[#E4E6EB]"
                                }`}
                              />
                            )}
                          </div>
                        );
                      })}
                      {hiddenReps.length > 0 ? (
                        <p className="text-[12px] text-[#667085]">
                          {hiddenReps.length} more reps ·{" "}
                          {formatNairaCompact(hiddenTotal)}
                        </p>
                      ) : null}
                    </div>
                    <div className="mt-3 flex justify-end text-[12px] font-medium text-[#344054]">
                      {formatNaira(assignedTotal)} of {formatNaira(targetNumber)}
                    </div>
                    {split === "per_rep" &&
                    targetNumber > 0 &&
                    remaining !== 0 &&
                    (attempted || assignedTotal > 0) ? (
                      <p className="mt-1 text-right text-[12px] font-medium text-[#D92D20]">
                        Rep targets add up to {formatNaira(assignedTotal)}. Share
                        the remaining {formatNaira(Math.abs(remaining))} or lower
                        the team target.
                      </p>
                    ) : null}
                  </>
                )}
              </div>
            ) : null}

            <div>
              <FieldLabel>Bonus when the target is hit (optional)</FieldLabel>
              <div className="flex items-center gap-2">
                <Select value={bonus || undefined} onValueChange={setBonus}>
                  <SelectTrigger className="h-10 w-24 rounded-lg border-[#E4E6EB] text-[13px] shadow-none">
                    <SelectValue placeholder="Choose" />
                  </SelectTrigger>
                  <SelectContent>
                    {["0", "1", "2", "3", "5"].map((v) => (
                      <SelectItem key={v} value={v}>
                        {v}%
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <p className="text-[13px] text-[#667085]">
                  extra commission on everything they sell this month
                </p>
              </div>
            </div>

            <label className="flex items-center gap-2 text-[13px] text-[#344054]">
              <Checkbox
                checked={notifySms}
                onCheckedChange={(checked) => setNotifySms(checked === true)}
              />
              Notify reps by SMS too
            </label>

            {error && scope === "one" ? (
              <p className="text-[13px] text-[#D92D20]">{error}</p>
            ) : null}
            {error && scope === "team" && !missingRep && remaining === 0 ? (
              <p className="text-[13px] text-[#D92D20]">{error}</p>
            ) : null}
          </div>

          <div className="flex justify-end gap-2 border-t border-[#E4E6EB] px-6 py-4">
            <Button
              type="button"
              variant="outline"
              className="h-10 rounded-lg border-[#E4E6EB] px-4 text-[13px] text-[#344054]"
              onClick={onClose}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              disabled={saving}
              className="h-10 rounded-lg bg-primary px-4 text-[13px] text-white hover:bg-primary/90"
            >
              {saving ? "Assigning..." : "Assign target"}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
