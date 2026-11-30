"use client";

import { CheckCircle2, Clock3, MapPinCheck, XCircle } from "lucide-react";
import type { TradeStatus } from "@/lib/types";

const STATUS_CONFIG: Record<
  TradeStatus,
  {
    label: string;
    className: string;
    icon: typeof Clock3;
  }
> = {
  scheduled: {
    label: "Agendada",
    className: "bg-[#1B2530]/10 text-[#1B2530]",
    icon: Clock3,
  },
  checked_in: {
    label: "Check-in em andamento",
    className: "bg-[#B07428]/15 text-[#7A4E16]",
    icon: MapPinCheck,
  },
  completed: {
    label: "Concluída",
    className: "bg-[#5C6B4F]/15 text-[#46523C]",
    icon: CheckCircle2,
  },
  cancelled: {
    label: "Cancelada",
    className: "bg-[#8C3B2E]/12 text-[#762F25]",
    icon: XCircle,
  },
};

export function TradeStatusBadge({ status }: { status: TradeStatus }) {
  const config = STATUS_CONFIG[status];
  const Icon = config.icon;
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold ${config.className}`}
    >
      <Icon size={13} aria-hidden="true" />
      {config.label}
    </span>
  );
}
