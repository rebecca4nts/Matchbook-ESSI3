"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  ArrowLeft,
  ArrowLeftRight,
  BookOpen,
  CalendarClock,
  CheckCircle2,
  Heart,
  MapPin,
  MapPinCheck,
  Star,
  XCircle,
} from "lucide-react";
import { TradeStatusBadge } from "@/components/trades/TradeStatusBadge";
import { useAuth } from "@/lib/auth-context";
import {
  cancelTrade,
  getReviewerReviews,
  getTradePartner,
  getUserTrades,
} from "@/lib/trade-service";
import type { Trade, TradeReview } from "@/lib/types";

type FilterTab = "ALL" | "ACTIVE" | "COMPLETED" | "CANCELLED";

function formatDateTime(value: string): string {
  const parsed = Date.parse(value);
  if (Number.isNaN(parsed)) return value || "Horário a combinar";
  return new Intl.DateTimeFormat("pt-BR", {
    day: "2-digit",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(parsed));
}

export default function TradesPage() {
  const { user, loading } = useAuth();
  const router = useRouter();

  const [trades, setTrades] = useState<Trade[]>([]);
  const [myReviews, setMyReviews] = useState<Map<string, TradeReview>>(new Map());
  const [loadingTrades, setLoadingTrades] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [tab, setTab] = useState<FilterTab>("ALL");
  const [cancellingId, setCancellingId] = useState<string | null>(null);

  useEffect(() => {
    if (!loading && !user) router.replace("/login");
  }, [loading, router, user]);

  useEffect(() => {
    if (!user) return;
    let cancelled = false;

    Promise.all([getUserTrades(user.uid), getReviewerReviews(user.uid)])
      .then(([userTrades, reviews]) => {
        if (cancelled) return;
        setTrades(userTrades);
        setMyReviews(new Map(reviews.map((review) => [review.tradeId, review])));
      })
      .catch(() => {
        if (!cancelled) {
          setError("Não foi possível carregar suas trocas. Tente novamente.");
        }
      })
      .finally(() => {
        if (!cancelled) setLoadingTrades(false);
      });

    return () => {
      cancelled = true;
    };
  }, [user]);

  const handleCancel = useCallback(
    async (tradeId: string) => {
      if (!user) return;
      setCancellingId(tradeId);
      setError("");
      setNotice("");
      try {
        const updated = await cancelTrade(tradeId, user.uid);
        setTrades((previous) =>
          previous.map((item) => (item.id === tradeId ? updated : item))
        );
        setNotice("Troca cancelada.");
      } catch (err) {
        setError(
          err instanceof Error ? err.message : "Não foi possível cancelar a troca."
        );
      } finally {
        setCancellingId(null);
      }
    },
    [user]
  );

  const counts = useMemo(() => {
    const active = trades.filter(
      (trade) => trade.status === "scheduled" || trade.status === "checked_in"
    ).length;
    const completed = trades.filter((trade) => trade.status === "completed").length;
    const cancelled = trades.filter((trade) => trade.status === "cancelled").length;
    return { all: trades.length, active, completed, cancelled };
  }, [trades]);

  const visibleTrades = useMemo(() => {
    if (tab === "ALL") return trades;
    if (tab === "ACTIVE") {
      return trades.filter(
        (trade) => trade.status === "scheduled" || trade.status === "checked_in"
      );
    }
    if (tab === "COMPLETED") {
      return trades.filter((trade) => trade.status === "completed");
    }
    return trades.filter((trade) => trade.status === "cancelled");
  }, [tab, trades]);

  if (loading || !user) {
    return (
      <main
        className="grid min-h-screen place-items-center text-[#EDE6D6]"
        style={{
          background:
            "radial-gradient(120% 90% at 50% 0%, #24303F 0%, #1B2530 55%, #161E27 100%)",
        }}
      >
        Carregando suas trocas...
      </main>
    );
  }

  return (
    <main
      className="min-h-screen w-full px-4 py-5 sm:px-6 lg:px-8"
      style={{
        background:
          "radial-gradient(120% 90% at 50% 0%, #24303F 0%, #1B2530 55%, #161E27 100%)",
      }}
    >
      <div className="mx-auto max-w-4xl">
        <header className="mb-6 flex flex-wrap items-center justify-between gap-4 border-b border-[#EDE6D6]/10 pb-4">
          <Link
            href="/dashboard"
            className="text-2xl font-bold tracking-tight text-[#EDE6D6]"
          >
            Matchbook
          </Link>
          <nav aria-label="Navegação de trocas" className="flex items-center gap-2">
            <Link
              href="/discover"
              className="inline-flex min-h-11 items-center gap-2 rounded-[2px] border border-[#EDE6D6]/20 px-4 py-2 text-sm font-medium text-[#EDE6D6] transition-colors hover:bg-[#EDE6D6]/10 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#EDE6D6]"
            >
              <Heart size={16} aria-hidden="true" />
              Descobrir
            </Link>
            <Link
              href="/dashboard"
              className="inline-flex min-h-11 items-center gap-2 rounded-[2px] border border-[#EDE6D6]/20 px-4 py-2 text-sm font-medium text-[#EDE6D6] transition-colors hover:bg-[#EDE6D6]/10 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#EDE6D6]"
            >
              <ArrowLeft size={16} aria-hidden="true" />
              Meu mural
            </Link>
          </nav>
        </header>

        <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[#EDE6D6]/55">
              Encontros e avaliações
            </p>
            <h1 className="mt-1 text-3xl font-bold text-[#EDE6D6]">
              Minhas trocas
            </h1>
          </div>
          <p className="text-sm text-[#EDE6D6]/65">
            {trades.length} {trades.length === 1 ? "troca" : "trocas"}
          </p>
        </div>

        {notice && (
          <p
            role="status"
            className="mb-4 rounded-[3px] border border-[#EDE6D6]/15 bg-[#5C6B4F]/20 px-4 py-3 text-sm text-[#EDE6D6]"
          >
            {notice}
          </p>
        )}

        {error && (
          <p
            role="alert"
            className="mb-4 rounded-[3px] bg-[#EDE6D6] px-4 py-3 text-sm text-[#762F25]"
          >
            {error}
          </p>
        )}

        <div
          className="mb-5 flex gap-2 overflow-x-auto pb-1"
          aria-label="Filtrar trocas"
        >
          {(
            [
              { key: "ALL", label: "Todas", count: counts.all },
              { key: "ACTIVE", label: "Em andamento", count: counts.active },
              { key: "COMPLETED", label: "Concluídas", count: counts.completed },
              { key: "CANCELLED", label: "Canceladas", count: counts.cancelled },
            ] as const
          ).map((filter) => (
            <button
              key={filter.key}
              type="button"
              aria-pressed={tab === filter.key}
              onClick={() => setTab(filter.key)}
              className={`min-h-11 shrink-0 rounded-full border px-5 py-2 text-sm font-medium transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#EDE6D6] ${
                tab === filter.key
                  ? "border-[#EDE6D6] bg-[#EDE6D6] text-[#1B2530]"
                  : "border-[#EDE6D6]/20 text-[#EDE6D6]/75 hover:border-[#EDE6D6]/50 hover:bg-[#EDE6D6]/5"
              }`}
            >
              {filter.label}{" "}
              <span className="ml-1 opacity-65">{filter.count}</span>
            </button>
          ))}
        </div>

        {loadingTrades ? (
          <div
            role="status"
            className="rounded-[3px] bg-[#EDE6D6] p-8 text-center text-sm text-[#1B2530]/65"
          >
            Carregando suas trocas...
          </div>
        ) : visibleTrades.length === 0 ? (
          <section className="rounded-[3px] bg-[#EDE6D6] px-6 py-12 text-center">
            <div className="mx-auto grid size-14 place-items-center rounded-full bg-[#1B2530]/5 text-[#1B2530]/60">
              <ArrowLeftRight size={24} aria-hidden="true" />
            </div>
            <h2 className="mt-4 text-lg font-semibold text-[#1B2530]">
              {tab === "ALL"
                ? "Nenhuma troca combinada ainda"
                : "Nenhuma troca nesta categoria"}
            </h2>
            <p className="mx-auto mt-2 max-w-md text-sm leading-relaxed text-[#1B2530]/65">
              {tab === "ALL"
                ? "Explore leitores próximos em Descobrir, visite o perfil de quem oferece um livro desejado e combine seu primeiro encontro."
                : "Quando houver trocas com esse status, elas aparecerão aqui para check-in e avaliação."}
            </p>
            <Link
              href="/discover"
              className="mt-5 inline-flex min-h-11 items-center gap-2 rounded-[2px] bg-[#8C3B2E] px-5 py-2.5 text-sm font-semibold text-[#EDE6D6] transition-colors hover:bg-[#762F25] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#8C3B2E]"
            >
              <Heart size={16} aria-hidden="true" />
              Descobrir leitores
            </Link>
          </section>
        ) : (
          <div className="space-y-5">
            {visibleTrades.map((trade) => {
              const partner = getTradePartner(trade, user.uid);
              const partnerInitials = partner.name
                .split(/\s+/)
                .map((part) => part[0])
                .join("")
                .slice(0, 2)
                .toUpperCase();
              const myCheckIn = Boolean(trade.checkIns[user.uid]);
              const partnerCheckIn = Boolean(trade.checkIns[partner.id]);
              const checkInCount = Number(myCheckIn) + Number(partnerCheckIn);
              const myReview = myReviews.get(trade.id);
              const isActive =
                trade.status === "scheduled" || trade.status === "checked_in";

              return (
                <article
                  key={trade.id}
                  className="overflow-hidden rounded-[3px] bg-[#EDE6D6] shadow-sm"
                >
                  <header className="flex flex-wrap items-center gap-3 px-5 pt-5 sm:px-6">
                    <div
                      className="grid size-11 shrink-0 place-items-center rounded-full bg-[#1B2530] text-sm font-semibold text-[#EDE6D6]"
                      aria-hidden="true"
                    >
                      {partnerInitials}
                    </div>
                    <div className="min-w-0 flex-1">
                      <Link
                        href={`/profile/${encodeURIComponent(partner.id)}`}
                        className="truncate text-sm font-semibold text-[#1B2530] underline-offset-2 hover:underline"
                      >
                        Troca com {partner.name}
                      </Link>
                      <p className="mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#1B2530]/60">
                        <span className="inline-flex items-center gap-1">
                          <MapPin size={12} aria-hidden="true" />
                          {trade.meetingPoint}
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <CalendarClock size={12} aria-hidden="true" />
                          {formatDateTime(trade.scheduledAt)}
                        </span>
                      </p>
                    </div>
                    <TradeStatusBadge status={trade.status} />
                  </header>

                  <div className="grid gap-3 px-5 py-5 sm:grid-cols-2 sm:px-6">
                    <div className="flex gap-3 rounded-[3px] border border-[#1B2530]/10 bg-white/55 p-3">
                      {trade.requestedBook.coverUrl ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={trade.requestedBook.coverUrl}
                          alt={`Capa de ${trade.requestedBook.title}`}
                          className="h-20 w-14 shrink-0 rounded-[2px] object-cover shadow-sm"
                        />
                      ) : (
                        <div
                          className="grid h-20 w-14 shrink-0 place-items-center rounded-[2px] bg-[#1B2530]/5 text-[#1B2530]/35"
                          aria-hidden="true"
                        >
                          <BookOpen size={20} />
                        </div>
                      )}
                      <div className="min-w-0">
                        <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#5C6B4F]">
                          Livro solicitado
                        </p>
                        <h2 className="mt-0.5 truncate text-base font-bold text-[#1B2530]">
                          {trade.requestedBook.title}
                        </h2>
                        <p className="truncate text-xs text-[#1B2530]/65">
                          por {trade.requestedBook.author}
                        </p>
                      </div>
                    </div>

                    <div className="flex gap-3 rounded-[3px] border border-[#1B2530]/10 bg-white/55 p-3">
                      {trade.offeredBook?.coverUrl ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={trade.offeredBook.coverUrl}
                          alt={`Capa de ${trade.offeredBook.title}`}
                          className="h-20 w-14 shrink-0 rounded-[2px] object-cover shadow-sm"
                        />
                      ) : (
                        <div
                          className="grid h-20 w-14 shrink-0 place-items-center rounded-[2px] bg-[#1B2530]/5 text-[#1B2530]/35"
                          aria-hidden="true"
                        >
                          <ArrowLeftRight size={18} />
                        </div>
                      )}
                      <div className="min-w-0">
                        <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#8C3B2E]">
                          Contrapartida
                        </p>
                        <h3 className="mt-0.5 truncate text-base font-bold text-[#1B2530]">
                          {trade.offeredBook?.title || "A combinar no encontro"}
                        </h3>
                        <p className="truncate text-xs text-[#1B2530]/65">
                          {trade.offeredBook?.author
                            ? `por ${trade.offeredBook.author}`
                            : `Código do encontro: ${trade.checkInCode}`}
                        </p>
                      </div>
                    </div>
                  </div>

                  <footer className="flex flex-wrap items-center justify-between gap-3 border-t border-[#1B2530]/10 px-5 py-3.5 sm:px-6">
                    <div className="text-xs text-[#1B2530]/60">
                      {trade.status === "completed" ? (
                        <span className="inline-flex items-center gap-1.5 font-medium text-[#46523C]">
                          <CheckCircle2 size={14} aria-hidden="true" />
                          {myReview
                            ? `Você avaliou esta troca com ${myReview.rating}/5`
                            : "Troca concluída · avaliação pendente"}
                        </span>
                      ) : trade.status === "cancelled" ? (
                        <span>Troca cancelada</span>
                      ) : (
                        <span>
                          Check-in presencial: {checkInCount}/2 confirmados · Código{" "}
                          <strong className="font-mono text-[#1B2530]">
                            {trade.checkInCode}
                          </strong>
                        </span>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      {isActive && (
                        <>
                          <button
                            type="button"
                            onClick={() => handleCancel(trade.id)}
                            disabled={cancellingId === trade.id}
                            className="inline-flex min-h-10 items-center gap-1.5 rounded-[2px] px-3 py-2 text-xs font-medium text-[#1B2530]/60 transition-colors hover:bg-[#8C3B2E]/10 hover:text-[#8C3B2E] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#8C3B2E] disabled:opacity-50"
                          >
                            <XCircle size={14} aria-hidden="true" />
                            Cancelar
                          </button>
                          <Link
                            href={`/trades/${encodeURIComponent(trade.id)}/check-in`}
                            className="inline-flex min-h-10 items-center gap-2 rounded-[2px] bg-[#5C6B4F] px-4 py-2 text-sm font-semibold text-[#EDE6D6] transition-colors hover:bg-[#46523C] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1B2530]"
                          >
                            <MapPinCheck size={15} aria-hidden="true" />
                            {myCheckIn ? "Ver check-in" : "Fazer check-in"}
                          </Link>
                        </>
                      )}

                      {trade.status === "completed" && (
                        <>
                          <Link
                            href={`/trades/${encodeURIComponent(trade.id)}/check-in`}
                            className="inline-flex min-h-10 items-center gap-1.5 rounded-[2px] border border-[#1B2530]/20 px-3 py-2 text-xs font-medium text-[#1B2530] transition-colors hover:bg-white/60 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#8C3B2E]"
                          >
                            Detalhes do check-in
                          </Link>
                          <Link
                            href={`/trades/${encodeURIComponent(trade.id)}/review`}
                            className={`inline-flex min-h-10 items-center gap-2 rounded-[2px] px-4 py-2 text-sm font-semibold transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 ${
                              myReview
                                ? "border border-[#5C6B4F]/40 bg-[#5C6B4F]/12 text-[#46523C] hover:bg-[#5C6B4F]/20 focus-visible:outline-[#1B2530]"
                                : "bg-[#8C3B2E] text-[#EDE6D6] hover:bg-[#762F25] focus-visible:outline-[#8C3B2E]"
                            }`}
                          >
                            <Star size={15} aria-hidden="true" />
                            {myReview ? "Ver avaliação" : "Avaliar troca"}
                          </Link>
                        </>
                      )}
                    </div>
                  </footer>
                </article>
              );
            })}
          </div>
        )}
      </div>
    </main>
  );
}
