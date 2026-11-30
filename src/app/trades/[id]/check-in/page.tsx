"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import {
  ArrowLeft,
  ArrowLeftRight,
  BookOpen,
  CalendarClock,
  Check,
  CheckCircle2,
  Clock3,
  Copy,
  MapPin,
  MapPinCheck,
  Navigation,
  RefreshCw,
  ShieldCheck,
  Star,
} from "lucide-react";
import { TradeStatusBadge } from "@/components/trades/TradeStatusBadge";
import { useAuth } from "@/lib/auth-context";
import { getApproximateCoordinates } from "@/lib/geolocation";
import {
  getTradeById,
  getTradePartner,
  getTradeReviews,
  performTradeCheckIn,
} from "@/lib/trade-service";
import type { Coordinates, Trade } from "@/lib/types";

function formatDateTime(value: string): string {
  const parsed = Date.parse(value);
  if (Number.isNaN(parsed)) return value || "Horário não informado";
  return new Intl.DateTimeFormat("pt-BR", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(parsed));
}

function formatHour(value: string): string {
  const parsed = Date.parse(value);
  if (Number.isNaN(parsed)) return "";
  return new Intl.DateTimeFormat("pt-BR", {
    day: "2-digit",
    month: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(parsed));
}

export default function TradeCheckInPage() {
  const params = useParams<{ id: string }>();
  const tradeId = params.id;
  const router = useRouter();
  const { user, loading } = useAuth();

  const [trade, setTrade] = useState<Trade | null>(null);
  const [alreadyReviewed, setAlreadyReviewed] = useState(false);
  const [loadingTrade, setLoadingTrade] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const [note, setNote] = useState("");
  const [confirmedPresence, setConfirmedPresence] = useState(false);
  const [confirmCompletion, setConfirmCompletion] = useState(false);
  const [coordinates, setCoordinates] = useState<Coordinates | null>(null);
  const [requestingLocation, setRequestingLocation] = useState(false);
  const [locationNotice, setLocationNotice] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [copiedCode, setCopiedCode] = useState(false);

  useEffect(() => {
    if (!loading && !user) router.replace("/login");
  }, [loading, router, user]);

  const fetchTradeData = useCallback(
    async (uid: string, id: string) => {
      const [loadedTrade, reviews] = await Promise.all([
        getTradeById(id),
        getTradeReviews(id),
      ]);
      if (!loadedTrade) {
        return { trade: null, reviewed: false, error: "Troca não encontrada." };
      }
      if (!loadedTrade.participantIds.includes(uid)) {
        return {
          trade: null,
          reviewed: false,
          error: "Você não tem permissão para acessar o check-in desta troca.",
        };
      }
      return {
        trade: loadedTrade,
        reviewed: reviews.some((review) => review.reviewerId === uid),
        error: "",
      };
    },
    []
  );

  useEffect(() => {
    if (!user || !tradeId) return;
    let cancelled = false;
    fetchTradeData(user.uid, tradeId)
      .then((result) => {
        if (cancelled) return;
        setTrade(result.trade);
        setAlreadyReviewed(result.reviewed);
        setError(result.error);
      })
      .catch(() => {
        if (!cancelled) setError("Não foi possível carregar os dados da troca.");
      })
      .finally(() => {
        if (!cancelled) setLoadingTrade(false);
      });
    return () => {
      cancelled = true;
    };
  }, [fetchTradeData, tradeId, user]);

  const handleRefresh = async () => {
    if (!user || !tradeId) return;
    setRefreshing(true);
    try {
      const result = await fetchTradeData(user.uid, tradeId);
      setTrade(result.trade);
      setAlreadyReviewed(result.reviewed);
      setError(result.error);
    } catch {
      setError("Não foi possível carregar os dados da troca.");
    } finally {
      setRefreshing(false);
    }
  };

  const handleCopyCode = async () => {
    if (!trade?.checkInCode) return;
    try {
      await navigator.clipboard.writeText(trade.checkInCode);
      setCopiedCode(true);
      setTimeout(() => setCopiedCode(false), 2000);
    } catch {
      setCopiedCode(false);
    }
  };

  const handleRequestLocation = async () => {
    setRequestingLocation(true);
    setLocationNotice("");
    try {
      const coords = await getApproximateCoordinates();
      setCoordinates(coords);
      setLocationNotice("Localização aproximada registrada para este check-in.");
    } catch (err) {
      setCoordinates(null);
      setLocationNotice(
        err instanceof Error
          ? `${err.message} Você pode continuar o check-in sem localização.`
          : "Você pode continuar o check-in sem localização."
      );
    } finally {
      setRequestingLocation(false);
    }
  };

  const handleCheckInSubmit = async (
    event: React.FormEvent<HTMLFormElement>
  ) => {
    event.preventDefault();
    if (!user || !trade) return;
    setError("");
    setNotice("");

    if (!confirmedPresence) {
      setError(
        "Confirme que você está no ponto de encontro e conferiu o livro antes de registrar o check-in."
      );
      return;
    }

    setSubmitting(true);
    try {
      const updated = await performTradeCheckIn({
        tradeId: trade.id,
        userId: user.uid,
        note,
        latitude: coordinates?.latitude ?? null,
        longitude: coordinates?.longitude ?? null,
        confirmCompletion,
      });
      setTrade(updated);
      setNotice(
        updated.status === "completed"
          ? "Check-in confirmado! A troca foi concluída e já pode ser avaliada."
          : "Seu check-in foi registrado! Aguardando a confirmação do outro leitor."
      );
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Não foi possível registrar o check-in."
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleCompleteNow = async () => {
    if (!user || !trade) return;
    setSubmitting(true);
    setError("");
    setNotice("");
    try {
      const updated = await performTradeCheckIn({
        tradeId: trade.id,
        userId: user.uid,
        note: trade.checkIns[user.uid]?.note,
        latitude: trade.checkIns[user.uid]?.latitude ?? null,
        longitude: trade.checkIns[user.uid]?.longitude ?? null,
        confirmCompletion: true,
      });
      setTrade(updated);
      setNotice("Troca concluída com sucesso! Agora você pode avaliar a experiência.");
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Não foi possível concluir a troca."
      );
    } finally {
      setSubmitting(false);
    }
  };

  if (loading || !user || loadingTrade) {
    return (
      <main
        className="grid min-h-screen place-items-center text-[#EDE6D6]"
        style={{
          background:
            "radial-gradient(120% 90% at 50% 0%, #24303F 0%, #1B2530 55%, #161E27 100%)",
        }}
      >
        Carregando check-in da troca...
      </main>
    );
  }

  const partner = trade ? getTradePartner(trade, user.uid) : null;
  const myCheckIn = trade ? trade.checkIns[user.uid] : undefined;
  const partnerCheckIn =
    trade && partner ? trade.checkIns[partner.id] : undefined;

  return (
    <main
      className="min-h-screen w-full px-4 py-5 sm:px-6 lg:px-8"
      style={{
        background:
          "radial-gradient(120% 90% at 50% 0%, #24303F 0%, #1B2530 55%, #161E27 100%)",
      }}
    >
      <div className="mx-auto max-w-2xl">
        <header className="mb-6 flex items-center justify-between border-b border-[#EDE6D6]/10 pb-4">
          <Link
            href="/dashboard"
            className="text-2xl font-bold tracking-tight text-[#EDE6D6]"
          >
            Matchbook
          </Link>
          <Link
            href="/trades"
            className="inline-flex min-h-11 items-center gap-2 rounded-[2px] border border-[#EDE6D6]/20 px-4 py-2 text-sm text-[#EDE6D6] transition-colors hover:bg-[#EDE6D6]/10 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#EDE6D6]"
          >
            <ArrowLeft size={16} aria-hidden="true" />
            Minhas trocas
          </Link>
        </header>

        <div className="mb-5 text-center">
          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[#EDE6D6]/55">
            Encontro presencial
          </p>
          <h1 className="mt-1 text-3xl font-bold text-[#EDE6D6]">
            Check-in da troca
          </h1>
          <p className="mt-2 text-sm text-[#EDE6D6]/65">
            Confirme sua presença no ponto de encontro para registrar a entrega
            com segurança.
          </p>
        </div>

        {notice && (
          <p
            role="status"
            className="mb-4 rounded-[3px] border border-[#EDE6D6]/15 bg-[#5C6B4F]/25 px-4 py-3 text-sm text-[#EDE6D6]"
          >
            {notice}
          </p>
        )}

        {error && !trade ? (
          <section
            role="alert"
            className="rounded-[3px] bg-[#EDE6D6] px-6 py-10 text-center"
          >
            <p className="text-sm font-medium text-[#762F25]">{error}</p>
            <Link
              href="/trades"
              className="mt-4 inline-flex min-h-11 items-center justify-center rounded-[2px] bg-[#8C3B2E] px-5 py-2 text-sm font-semibold text-[#EDE6D6] hover:bg-[#762F25]"
            >
              Voltar para minhas trocas
            </Link>
          </section>
        ) : trade && partner ? (
          <div className="space-y-5">
            {/* Resumo da troca e código do encontro */}
            <section className="overflow-hidden rounded-[3px] bg-[#EDE6D6] shadow-xl">
              <header className="flex flex-wrap items-center justify-between gap-3 border-b border-[#1B2530]/10 px-5 py-4 sm:px-7">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-[0.12em] text-[#5C6B4F]">
                    Troca com {partner.name}
                  </p>
                  <p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#1B2530]/65">
                    <span className="inline-flex items-center gap-1">
                      <MapPin size={13} aria-hidden="true" />
                      {trade.meetingPoint}
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <CalendarClock size={13} aria-hidden="true" />
                      {formatDateTime(trade.scheduledAt)}
                    </span>
                  </p>
                </div>
                <TradeStatusBadge status={trade.status} />
              </header>

              <div className="space-y-4 px-5 py-5 sm:px-7">
                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="flex gap-3 rounded-[3px] border border-[#1B2530]/10 bg-white/55 p-3">
                    {trade.requestedBook.coverUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={trade.requestedBook.coverUrl}
                        alt={`Capa de ${trade.requestedBook.title}`}
                        className="h-18 w-12 shrink-0 rounded-[2px] object-cover shadow-sm"
                      />
                    ) : (
                      <div
                        className="grid h-18 w-12 shrink-0 place-items-center rounded-[2px] bg-[#1B2530]/5 text-[#1B2530]/35"
                        aria-hidden="true"
                      >
                        <BookOpen size={18} />
                      </div>
                    )}
                    <div className="min-w-0">
                      <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#5C6B4F]">
                        Livro principal
                      </p>
                      <h2 className="mt-0.5 truncate text-sm font-bold text-[#1B2530]">
                        {trade.requestedBook.title}
                      </h2>
                      <p className="truncate text-xs text-[#1B2530]/65">
                        por {trade.requestedBook.author}
                      </p>
                    </div>
                  </div>

                  <div className="flex gap-3 rounded-[3px] border border-[#1B2530]/10 bg-white/55 p-3">
                    <div
                      className="grid h-18 w-12 shrink-0 place-items-center rounded-[2px] bg-[#1B2530]/5 text-[#1B2530]/45"
                      aria-hidden="true"
                    >
                      <ArrowLeftRight size={18} />
                    </div>
                    <div className="min-w-0">
                      <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#8C3B2E]">
                        Contrapartida
                      </p>
                      <h3 className="mt-0.5 truncate text-sm font-bold text-[#1B2530]">
                        {trade.offeredBook?.title || "Combinado no encontro"}
                      </h3>
                      <p className="truncate text-xs text-[#1B2530]/65">
                        {trade.offeredBook?.author
                          ? `por ${trade.offeredBook.author}`
                          : "Entrega presencial"}
                      </p>
                    </div>
                  </div>
                </div>

                {/* Código de verificação presencial */}
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-[3px] border border-[#1B2530]/15 bg-[#1B2530]/5 px-4 py-3">
                  <div className="flex items-center gap-3">
                    <ShieldCheck
                      size={20}
                      className="shrink-0 text-[#5C6B4F]"
                      aria-hidden="true"
                    />
                    <div>
                      <p className="text-xs font-medium text-[#1B2530]/65">
                        Código de confirmação do encontro
                      </p>
                      <p className="font-mono text-lg font-bold tracking-wider text-[#1B2530]">
                        {trade.checkInCode}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={handleCopyCode}
                    className="inline-flex min-h-10 items-center gap-1.5 rounded-[2px] border border-[#1B2530]/20 bg-white/70 px-3 py-1.5 text-xs font-semibold text-[#1B2530] transition-colors hover:bg-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#8C3B2E]"
                  >
                    {copiedCode ? (
                      <>
                        <Check size={14} aria-hidden="true" />
                        Copiado
                      </>
                    ) : (
                      <>
                        <Copy size={14} aria-hidden="true" />
                        Copiar código
                      </>
                    )}
                  </button>
                </div>

                {/* Progresso da dupla confirmação */}
                <div className="border-t border-[#1B2530]/10 pt-4">
                  <h2 className="text-xs font-semibold uppercase tracking-[0.14em] text-[#1B2530]/60">
                    Confirmação dos participantes
                  </h2>
                  <ul className="mt-3 space-y-2.5">
                    <li className="flex items-start justify-between gap-3 rounded-[3px] border border-[#1B2530]/10 bg-white/55 px-4 py-3">
                      <div className="flex items-start gap-2.5">
                        {myCheckIn ? (
                          <CheckCircle2
                            size={18}
                            className="mt-0.5 shrink-0 text-[#5C6B4F]"
                            aria-hidden="true"
                          />
                        ) : (
                          <Clock3
                            size={18}
                            className="mt-0.5 shrink-0 text-[#1B2530]/40"
                            aria-hidden="true"
                          />
                        )}
                        <div>
                          <p className="text-sm font-semibold text-[#1B2530]">
                            Você
                          </p>
                          <p className="text-xs text-[#1B2530]/65">
                            {myCheckIn
                              ? `Check-in confirmado em ${formatHour(myCheckIn.checkedInAt)}`
                              : "Check-in ainda não realizado"}
                          </p>
                          {myCheckIn?.note && (
                            <p className="mt-1 text-xs italic text-[#1B2530]/70">
                              “{myCheckIn.note}”
                            </p>
                          )}
                        </div>
                      </div>
                      <span
                        className={`rounded-full px-2.5 py-1 text-[11px] font-semibold ${
                          myCheckIn
                            ? "bg-[#5C6B4F]/15 text-[#46523C]"
                            : "bg-[#1B2530]/8 text-[#1B2530]/60"
                        }`}
                      >
                        {myCheckIn ? "Confirmado" : "Pendente"}
                      </span>
                    </li>

                    <li className="flex items-start justify-between gap-3 rounded-[3px] border border-[#1B2530]/10 bg-white/55 px-4 py-3">
                      <div className="flex items-start gap-2.5">
                        {partnerCheckIn ? (
                          <CheckCircle2
                            size={18}
                            className="mt-0.5 shrink-0 text-[#5C6B4F]"
                            aria-hidden="true"
                          />
                        ) : (
                          <Clock3
                            size={18}
                            className="mt-0.5 shrink-0 text-[#1B2530]/40"
                            aria-hidden="true"
                          />
                        )}
                        <div>
                          <p className="text-sm font-semibold text-[#1B2530]">
                            {partner.name}
                          </p>
                          <p className="text-xs text-[#1B2530]/65">
                            {partnerCheckIn
                              ? `Check-in confirmado em ${formatHour(partnerCheckIn.checkedInAt)}`
                              : trade.status === "completed"
                                ? "Troca confirmada presencialmente"
                                : "Aguardando check-in no local"}
                          </p>
                          {partnerCheckIn?.note && (
                            <p className="mt-1 text-xs italic text-[#1B2530]/70">
                              “{partnerCheckIn.note}”
                            </p>
                          )}
                        </div>
                      </div>
                      <span
                        className={`rounded-full px-2.5 py-1 text-[11px] font-semibold ${
                          partnerCheckIn || trade.status === "completed"
                            ? "bg-[#5C6B4F]/15 text-[#46523C]"
                            : "bg-[#1B2530]/8 text-[#1B2530]/60"
                        }`}
                      >
                        {partnerCheckIn || trade.status === "completed"
                          ? "Confirmado"
                          : "Aguardando"}
                      </span>
                    </li>
                  </ul>
                </div>
              </div>
            </section>

            {/* Ação principal conforme o status */}
            {trade.status === "cancelled" ? (
              <section className="rounded-[3px] bg-[#EDE6D6] p-6 text-center">
                <h2 className="text-lg font-bold text-[#1B2530]">
                  Esta troca foi cancelada
                </h2>
                <p className="mt-1 text-sm text-[#1B2530]/65">
                  O check-in não está mais disponível para esta troca.
                </p>
                <Link
                  href="/trades"
                  className="mt-4 inline-flex min-h-11 items-center justify-center rounded-[2px] bg-[#8C3B2E] px-5 py-2 text-sm font-semibold text-[#EDE6D6] hover:bg-[#762F25]"
                >
                  Voltar para minhas trocas
                </Link>
              </section>
            ) : trade.status === "completed" ? (
              <section className="rounded-[3px] bg-[#EDE6D6] p-6 text-center shadow-xl sm:p-7">
                <div className="mx-auto grid size-14 place-items-center rounded-full bg-[#5C6B4F]/15 text-[#46523C]">
                  <CheckCircle2 size={28} aria-hidden="true" />
                </div>
                <h2 className="mt-4 text-xl font-bold text-[#1B2530]">
                  Troca concluída com sucesso!
                </h2>
                <p className="mx-auto mt-2 max-w-md text-sm leading-relaxed text-[#1B2530]/65">
                  {trade.completedAt
                    ? `Concluída em ${formatDateTime(trade.completedAt)}. `
                    : ""}
                  Compartilhe como foi a experiência com {partner.name} para
                  fortalecer a comunidade do Matchbook.
                </p>
                <div className="mt-5 flex flex-col justify-center gap-3 sm:flex-row">
                  <Link
                    href={`/trades/${encodeURIComponent(trade.id)}/review`}
                    className="inline-flex min-h-12 items-center justify-center gap-2 rounded-[2px] bg-[#8C3B2E] px-6 py-2.5 text-sm font-semibold text-[#EDE6D6] transition-colors hover:bg-[#762F25] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#8C3B2E]"
                  >
                    <Star size={16} aria-hidden="true" />
                    {alreadyReviewed
                      ? "Ver sua avaliação"
                      : "Avaliar troca concluída"}
                  </Link>
                  <Link
                    href="/trades"
                    className="inline-flex min-h-12 items-center justify-center rounded-[2px] border border-[#1B2530]/20 px-5 py-2.5 text-sm font-medium text-[#1B2530] hover:bg-white/60"
                  >
                    Ir para minhas trocas
                  </Link>
                </div>
              </section>
            ) : myCheckIn ? (
              <section className="rounded-[3px] bg-[#EDE6D6] p-6 shadow-xl sm:p-7">
                <div className="flex items-start gap-3">
                  <MapPinCheck
                    size={22}
                    className="mt-0.5 shrink-0 text-[#5C6B4F]"
                    aria-hidden="true"
                  />
                  <div>
                    <h2 className="text-lg font-bold text-[#1B2530]">
                      Seu check-in foi registrado!
                    </h2>
                    <p className="mt-1 text-sm leading-relaxed text-[#1B2530]/65">
                      Assim que {partner.name} também confirmar o check-in, a
                      troca será marcada como concluída automaticamente. Caso
                      vocês já tenham concluído a entrega presencialmente, você
                      pode finalizar agora.
                    </p>
                  </div>
                </div>

                {error && (
                  <p
                    role="alert"
                    className="mt-4 rounded-[2px] border border-[#8C3B2E]/30 bg-[#8C3B2E]/10 px-3 py-2 text-sm text-[#762F25]"
                  >
                    {error}
                  </p>
                )}

                <div className="mt-5 flex flex-col gap-3 sm:flex-row">
                  <button
                    type="button"
                    onClick={handleRefresh}
                    disabled={refreshing}
                    className="inline-flex min-h-11 flex-1 items-center justify-center gap-2 rounded-[2px] border border-[#1B2530]/20 px-4 py-2 text-sm font-medium text-[#1B2530] transition-colors hover:bg-white/60 disabled:opacity-60"
                  >
                    <RefreshCw
                      size={15}
                      className={refreshing ? "animate-spin" : ""}
                      aria-hidden="true"
                    />
                    {refreshing ? "Atualizando..." : "Atualizar status"}
                  </button>
                  <button
                    type="button"
                    onClick={handleCompleteNow}
                    disabled={submitting}
                    className="inline-flex min-h-11 flex-1 items-center justify-center gap-2 rounded-[2px] bg-[#5C6B4F] px-5 py-2 text-sm font-semibold text-[#EDE6D6] transition-colors hover:bg-[#46523C] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1B2530] disabled:cursor-wait disabled:opacity-60"
                  >
                    <CheckCircle2 size={16} aria-hidden="true" />
                    {submitting ? "Concluindo..." : "Concluir troca agora"}
                  </button>
                </div>
              </section>
            ) : (
              <section className="rounded-[3px] bg-[#EDE6D6] p-6 shadow-xl sm:p-7">
                <h2 className="text-lg font-bold text-[#1B2530]">
                  Registrar meu check-in
                </h2>
                <p className="mt-1 text-sm text-[#1B2530]/65">
                  Faça o check-in quando chegar ao ponto de encontro combinado
                  com {partner.name}.
                </p>

                <form
                  noValidate
                  onSubmit={handleCheckInSubmit}
                  className="mt-5 space-y-4"
                >
                  <div>
                    <label
                      htmlFor="checkin-note"
                      className="block text-sm font-medium text-[#1B2530]"
                    >
                      Observação do encontro (opcional)
                    </label>
                    <input
                      id="checkin-note"
                      type="text"
                      maxLength={140}
                      value={note}
                      onChange={(event) => setNote(event.target.value)}
                      placeholder="Ex.: Cheguei perto da entrada principal"
                      className="mt-1 min-h-11 w-full rounded-[2px] border border-[#1B2530]/20 bg-white/75 px-3 py-2 text-sm text-[#1B2530] placeholder:text-[#1B2530]/40 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#8C3B2E]"
                    />
                  </div>

                  <div>
                    <button
                      type="button"
                      disabled={requestingLocation}
                      onClick={handleRequestLocation}
                      className="inline-flex min-h-10 items-center gap-2 text-sm font-medium text-[#762F25] underline-offset-2 hover:underline disabled:opacity-60"
                    >
                      <Navigation size={15} aria-hidden="true" />
                      {requestingLocation
                        ? "Obtendo localização aproximada..."
                        : coordinates
                          ? "Localização aproximada confirmada"
                          : "Confirmar localização aproximada (opcional)"}
                    </button>
                    {locationNotice && (
                      <p role="status" className="mt-1 text-xs text-[#1B2530]/65">
                        {locationNotice}
                      </p>
                    )}
                  </div>

                  <div className="space-y-2.5 border-t border-[#1B2530]/10 pt-4">
                    <label className="flex cursor-pointer items-start gap-3 text-sm text-[#1B2530]">
                      <input
                        type="checkbox"
                        checked={confirmedPresence}
                        onChange={(event) =>
                          setConfirmedPresence(event.target.checked)
                        }
                        className="mt-0.5 size-4 shrink-0 accent-[#5C6B4F]"
                      />
                      <span>
                        Confirmo que estou no ponto de encontro com{" "}
                        <strong>{partner.name}</strong> e conferi o estado do
                        livro.
                      </span>
                    </label>

                    <label className="flex cursor-pointer items-start gap-3 text-sm text-[#1B2530]/75">
                      <input
                        type="checkbox"
                        checked={confirmCompletion}
                        onChange={(event) =>
                          setConfirmCompletion(event.target.checked)
                        }
                        className="mt-0.5 size-4 shrink-0 accent-[#8C3B2E]"
                      />
                      <span>
                        A troca já foi concluída em mãos agora (liberar avaliação
                        imediatamente).
                      </span>
                    </label>
                  </div>

                  {error && (
                    <p
                      role="alert"
                      className="rounded-[2px] border border-[#8C3B2E]/30 bg-[#8C3B2E]/10 px-3 py-2 text-sm text-[#762F25]"
                    >
                      {error}
                    </p>
                  )}

                  <button
                    type="submit"
                    disabled={submitting}
                    className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-[2px] bg-[#5C6B4F] px-5 py-2.5 text-sm font-semibold text-[#EDE6D6] transition-colors hover:bg-[#46523C] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1B2530] disabled:cursor-wait disabled:opacity-60"
                  >
                    <MapPinCheck size={17} aria-hidden="true" />
                    {submitting ? "Registrando check-in..." : "Confirmar check-in"}
                  </button>
                </form>
              </section>
            )}
          </div>
        ) : null}
      </div>
    </main>
  );
}
