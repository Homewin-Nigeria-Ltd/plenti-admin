import { toast } from "sonner";

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function unwrapPayload(input: unknown): Record<string, unknown> | null {
  if (!isRecord(input)) return null;
  if (isRecord(input.response) && isRecord(input.response.data)) {
    return input.response.data;
  }
  return input;
}

function collectDataMessages(
  payload: Record<string, unknown>,
  mainMessage: string | null,
): string[] {
  const out: string[] = [];
  const push = (value: unknown) => {
    if (typeof value !== "string") return;
    const trimmed = value.trim();
    if (!trimmed) return;
    if (mainMessage && trimmed === mainMessage) return;
    if (!out.includes(trimmed)) out.push(trimmed);
  };

  const inspectBag = (bag: unknown) => {
    if (typeof bag === "string") {
      push(bag);
      return;
    }
    if (Array.isArray(bag)) {
      for (const item of bag) push(item);
      return;
    }
    if (!isRecord(bag)) return;
    for (const value of Object.values(bag)) {
      if (Array.isArray(value)) {
        for (const item of value) push(item);
      } else if (typeof value === "string") {
        push(value);
      }
    }
  };

  if (payload.data !== undefined) inspectBag(payload.data);
  if (payload.errors !== undefined) inspectBag(payload.errors);

  return out;
}

export function extractApiError(
  input: unknown,
  fallback = "Request failed",
): { title: string; description?: string } {
  const payload = unwrapPayload(input);
  if (!payload) {
    if (input instanceof Error && input.message.trim()) {
      return { title: input.message.trim() };
    }
    return { title: fallback };
  }

  const mainMessage =
    typeof payload.message === "string" && payload.message.trim()
      ? payload.message.trim()
      : null;

  const details = collectDataMessages(payload, mainMessage);

  if (mainMessage && details.length > 0) {
    return { title: mainMessage, description: details.join(" • ") };
  }
  if (details.length > 0) {
    return {
      title: details[0],
      description: details.length > 1 ? details.slice(1).join(" • ") : undefined,
    };
  }
  if (mainMessage) {
    return { title: mainMessage };
  }
  return { title: fallback };
}

export function getApiErrorMessage(err: unknown): string | null {
  const payload = unwrapPayload(err);
  if (!payload) return null;
  const mainMessage =
    typeof payload.message === "string" && payload.message.trim()
      ? payload.message.trim()
      : null;
  const details = collectDataMessages(payload, mainMessage);
  if (mainMessage && details.length > 0) {
    return `${mainMessage}: ${details.join(" • ")}`;
  }
  if (details.length > 0) return details.join(" • ");
  return mainMessage;
}

export function toastApiError(input: unknown, fallback: string) {
  const { title, description } = extractApiError(input, fallback);
  toast.error(title, description ? { description } : undefined);
}
