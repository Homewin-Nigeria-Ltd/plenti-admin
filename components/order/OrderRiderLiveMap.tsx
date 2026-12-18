"use client";

import * as React from "react";
import type { OrderRiderLocationData } from "@/types/OrderTypes";
import { Bike, ExternalLink, MapPin } from "lucide-react";

const TILE_SIZE = 256;
const MAP_HEIGHT = 208;

function isValidCoord(lat: unknown, lng: unknown): lat is number {
  return (
    typeof lat === "number" &&
    typeof lng === "number" &&
    Number.isFinite(lat) &&
    Number.isFinite(lng) &&
    Math.abs(lat) <= 85 &&
    Math.abs(lng) <= 180 &&
    !(lat === 0 && lng === 0)
  );
}

function projectWorld(lat: number, lng: number, zoom: number) {
  const scale = TILE_SIZE * 2 ** zoom;
  const x = ((lng + 180) / 360) * scale;
  const sinLat = Math.sin((lat * Math.PI) / 180);
  const clamped = Math.min(Math.max(sinLat, -0.9999), 0.9999);
  const y =
    (0.5 - Math.log((1 + clamped) / (1 - clamped)) / (4 * Math.PI)) * scale;
  return { x, y };
}

function pickZoom(
  points: Array<{ lat: number; lng: number }>,
  width: number,
  height: number,
) {
  if (points.length <= 1) return 15;
  const padX = Math.max(width - 110, 120);
  const padY = Math.max(height - 96, 80);
  for (let z = 16; z >= 9; z -= 1) {
    const projected = points.map((p) => projectWorld(p.lat, p.lng, z));
    const xs = projected.map((p) => p.x);
    const ys = projected.map((p) => p.y);
    const dx = Math.max(...xs) - Math.min(...xs);
    const dy = Math.max(...ys) - Math.min(...ys);
    if (dx <= padX && dy <= padY) return z;
  }
  return 9;
}

function updatedAgo(iso?: string | null): string {
  if (!iso) return "";
  const time = new Date(iso).getTime();
  if (!Number.isFinite(time)) return "";
  const secs = Math.max(0, Math.floor((Date.now() - time) / 1000));
  if (secs < 15) return "just now";
  if (secs < 60) return `${secs}s ago`;
  const mins = Math.floor(secs / 60);
  if (mins < 60) return `${mins}m ago`;
  return `${Math.floor(mins / 60)}h ago`;
}

export function formatDistanceEta(
  distanceKm: number | null | undefined,
  etaMinutes: number | null | undefined,
): string {
  const parts: string[] = [];
  if (typeof etaMinutes === "number" && Number.isFinite(etaMinutes)) {
    const rounded = Math.max(1, Math.round(etaMinutes));
    parts.push(`${rounded} min`);
  }
  if (typeof distanceKm === "number" && Number.isFinite(distanceKm)) {
    parts.push(
      distanceKm < 1
        ? `${Math.round(distanceKm * 1000)} m`
        : `${distanceKm.toFixed(1)} km`,
    );
  }
  return parts.join(" · ");
}

type OrderRiderLiveMapProps = {
  location: OrderRiderLocationData;
};

export function OrderRiderLiveMap({ location }: OrderRiderLiveMapProps) {
  const containerRef = React.useRef<HTMLDivElement | null>(null);
  const [width, setWidth] = React.useState(520);

  React.useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const update = () => {
      if (el.clientWidth > 0) setWidth(el.clientWidth);
    };
    update();
    if (typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(update);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const riderPoint =
    location.rider && isValidCoord(location.rider.lat, location.rider.lng)
      ? {
          lat: Number(location.rider.lat),
          lng: Number(location.rider.lng),
          name: location.rider.name || "Rider",
          updatedAt: location.rider.updated_at,
        }
      : null;

  const customerPoint =
    location.customer &&
    isValidCoord(location.customer.lat, location.customer.lng)
      ? {
          lat: Number(location.customer.lat),
          lng: Number(location.customer.lng),
          address: location.customer.address || "Customer",
        }
      : null;

  const points: Array<{ lat: number; lng: number }> = [];
  if (riderPoint) points.push({ lat: riderPoint.lat, lng: riderPoint.lng });
  if (customerPoint)
    points.push({ lat: customerPoint.lat, lng: customerPoint.lng });

  if (points.length === 0) return null;

  const zoom = pickZoom(points, width, MAP_HEIGHT);
  const projectedPoints = points.map((p) => projectWorld(p.lat, p.lng, zoom));
  const centerX =
    (Math.min(...projectedPoints.map((p) => p.x)) +
      Math.max(...projectedPoints.map((p) => p.x))) /
    2;
  const centerY =
    (Math.min(...projectedPoints.map((p) => p.y)) +
      Math.max(...projectedPoints.map((p) => p.y))) /
    2;

  const topLeftX = centerX - width / 2;
  const topLeftY = centerY - MAP_HEIGHT / 2;
  const maxTile = 2 ** zoom;
  const minTileX = Math.floor(topLeftX / TILE_SIZE);
  const maxTileX = Math.floor((topLeftX + width) / TILE_SIZE);
  const minTileY = Math.max(0, Math.floor(topLeftY / TILE_SIZE));
  const maxTileY = Math.min(
    maxTile - 1,
    Math.floor((topLeftY + MAP_HEIGHT) / TILE_SIZE),
  );

  const tiles: Array<{ key: string; url: string; left: number; top: number }> =
    [];
  for (let ty = minTileY; ty <= maxTileY; ty += 1) {
    for (let tx = minTileX; tx <= maxTileX; tx += 1) {
      const wrappedX = ((tx % maxTile) + maxTile) % maxTile;
      tiles.push({
        key: `${zoom}-${tx}-${ty}`,
        url: `https://tile.openstreetmap.org/${zoom}/${wrappedX}/${ty}.png`,
        left: tx * TILE_SIZE - topLeftX,
        top: ty * TILE_SIZE - topLeftY,
      });
    }
  }

  const toPixel = (lat: number, lng: number) => {
    const p = projectWorld(lat, lng, zoom);
    return { x: p.x - topLeftX, y: p.y - topLeftY };
  };

  const riderPx = riderPoint ? toPixel(riderPoint.lat, riderPoint.lng) : null;
  const customerPx = customerPoint
    ? toPixel(customerPoint.lat, customerPoint.lng)
    : null;

  const metricLabel = formatDistanceEta(
    location.distance_km,
    location.eta_minutes,
  );
  const riderUpdated = updatedAgo(riderPoint?.updatedAt);

  const mapsHref =
    riderPoint && customerPoint
      ? `https://www.google.com/maps/dir/?api=1&origin=${riderPoint.lat},${riderPoint.lng}&destination=${customerPoint.lat},${customerPoint.lng}`
      : customerPoint
        ? `https://www.google.com/maps/search/?api=1&query=${customerPoint.lat},${customerPoint.lng}`
        : `https://www.google.com/maps/search/?api=1&query=${riderPoint!.lat},${riderPoint!.lng}`;

  return (
    <div
      ref={containerRef}
      style={{ height: MAP_HEIGHT }}
      className="relative w-full overflow-hidden rounded-xl border border-[#E4E6EB] bg-[#E8F0E6] select-none"
    >
      <div className="pointer-events-none absolute inset-0">
        {tiles.map((tile) => (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            key={tile.key}
            src={tile.url}
            alt=""
            width={TILE_SIZE}
            height={TILE_SIZE}
            loading="lazy"
            className="absolute max-w-none"
            style={{ left: tile.left, top: tile.top }}
          />
        ))}
      </div>

      {riderPx && customerPx ? (
        <svg
          className="pointer-events-none absolute inset-0 size-full"
          viewBox={`0 0 ${width} ${MAP_HEIGHT}`}
        >
          <line
            x1={riderPx.x}
            y1={riderPx.y}
            x2={customerPx.x}
            y2={customerPx.y}
            stroke="#2E5CDB"
            strokeWidth="2.5"
            strokeDasharray="6 4"
            strokeLinecap="round"
          />
        </svg>
      ) : null}

      {customerPx ? (
        <div
          className="pointer-events-none absolute -translate-x-1/2 -translate-y-full"
          style={{ left: customerPx.x, top: customerPx.y }}
        >
          <div className="flex flex-col items-center">
            <span className="mb-0.5 rounded bg-white/95 px-1.5 py-0.5 text-[10px] font-medium text-[#101828] shadow-xs">
              Customer
            </span>
            <span className="flex size-7 items-center justify-center rounded-full bg-primary text-white shadow-md ring-2 ring-white">
              <MapPin className="size-3.5" />
            </span>
          </div>
        </div>
      ) : null}

      {riderPx && riderPoint ? (
        <div
          className="pointer-events-none absolute -translate-x-1/2 -translate-y-full"
          style={{ left: riderPx.x, top: riderPx.y }}
        >
          <div className="flex flex-col items-center">
            <span className="mb-0.5 rounded bg-[#101828]/90 px-1.5 py-0.5 text-[10px] font-medium text-white shadow-xs">
              {riderPoint.name}
            </span>
            <span className="relative flex size-7 items-center justify-center rounded-full bg-[#12B76A] text-white shadow-md ring-2 ring-white">
              <span className="absolute inset-0 animate-ping rounded-full bg-[#12B76A]/40" />
              <Bike className="relative size-3.5" />
            </span>
          </div>
        </div>
      ) : null}

      {riderPoint ? (
        <span className="absolute top-2 left-2.5 inline-flex items-center gap-1.5 rounded-full bg-white/95 px-2.5 py-1 text-[11px] font-medium text-[#027A48] shadow-xs">
          <span className="size-1.5 rounded-full bg-[#12B76A]" />
          Live{riderUpdated ? ` · ${riderUpdated}` : ""}
        </span>
      ) : null}

      <a
        href={mapsHref}
        target="_blank"
        rel="noreferrer"
        className="absolute top-2 right-2.5 inline-flex items-center gap-1 rounded-md bg-white/95 px-2 py-1 text-[11px] font-medium text-[#344054] shadow-xs hover:bg-white"
      >
        Open map
        <ExternalLink className="size-3" />
      </a>

      <div className="absolute right-2.5 bottom-2 left-2.5 flex items-center justify-between gap-2">
        {metricLabel ? (
          <span className="rounded-md bg-white/95 px-2.5 py-1 text-[11px] font-medium text-[#101828] shadow-xs">
            {metricLabel}
          </span>
        ) : customerPoint?.address ? (
          <span className="max-w-[75%] truncate rounded-md bg-white/95 px-2.5 py-1 text-[11px] text-[#344054] shadow-xs">
            {customerPoint.address}
          </span>
        ) : (
          <span />
        )}
        <span className="rounded bg-white/80 px-1.5 py-0.5 text-[9px] text-[#667085]">
          © OpenStreetMap
        </span>
      </div>
    </div>
  );
}
