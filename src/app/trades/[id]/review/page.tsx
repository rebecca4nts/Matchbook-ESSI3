"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import {
  ArrowLeft,
  BookOpen,
  CheckCircle2,
  MapPinCheck,
  MessageSquareQuote,
  Sparkles,
  Star,
  User,
} from "lucide-react";
import {
  StarRatingDisplay,
  StarRatingInput,
} from "@/components/trades/StarRating";
import { TradeStatusBadge } from "@/components/trades/TradeStatusBadge";
import { useAuth } from "@/lib/auth-context";
import {
  BOOK_CONDITION_LABELS,
  getTradeById,
  getTradePartner,
  getTradeReviews,
  MAX_REVIEW_COMMENT_LENGTH,
  RATING_LABELS,
  REVIEW_TAGS,
  submitTradeReview,
} from "@/lib/trade-service";
import type { BookConditionRating, Trade, TradeReview } from "@/lib/types";

function formatDate(value: string): string {
  const parsed = Date.parse(value);
  if (Number.isNaN(parsed)) return "";
  return new Intl.DateTimeFormat("pt-BR", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  }).format(new Date(parsed));
}

const CONDITION_OPTIONS: {
  value: BookConditionRating;
  label: string;
  hint: string;
}[] = [
  {
    value: "better_than_expected",
    label: BOOK_CONDITION_LABELS.better_than_expected,
    hint: "Livro ainda mais bem cuidado do que imaginava",
  },
  {
    value: "as_described",
    label: BOOK_CONDITION_LABELS.as_described,
    hint: "Conservação exatamente como combinada",
  },
  {
    value: "below_expected",
    label: BOOK_CONDITION_LABELS.below_expected,
    hint: "Apresentou marcas ou desgaste não informados",
  },
];

export default function TradeReviewPage() {
  const params = useParams<{ id: string }>();
  const tradeId = params.id;
  const router = useRouter();
  const { user, profile, loading } = useAuth();

  const [trade, setTrade] = useState<Trade | null>(null);
  const [reviews, setReviews] = useState<TradeReview[]>([]);
  const [loadingData, setLoadingData] = useState(true);
  const [error, setError] = useState("");
  const [submittedNotice, setSubmittedNotice] = useState("");

  const [rating, setRating] = useState(0);
  const [bookCondition, setBookCondition] =
    useState<BookConditionRating>("as_described");
  const [selectedTags, setSelectedTags] = useState<string[]>([]);
  const [comment, setComment] = useState("");
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!loading && !user) router.replace("/login");
  }, [loading, router, user]);

  useEffect(() => {
    if (!user || !tradeId) return;
    let cancelled = false;

    Promise.all([getTradeById(tradeId), getTradeReviews(tradeId)])
      .then(([loadedTrade, loadedReviews]) => {
        if (cancelled) return;
        if (!loadedTrade) {
          setError("Troca não encontrada.");
          return;
        }
        if (!loadedTrade.participantIds.includes(user.uid)) {
          setError("Você não tem permissão para avaliar esta troca.");
          return;
        }
        setTrade(loadedTrade);
        setReviews(loadedReviews);
      })
      .catch(() => {
        if (!cancelled) {
          setError("Não foi possível carregar os dados desta troca.");
        }
      })
      .finally(() => {
        if (!cancelled) setLoadingData(false);
      });

    return () => {
      cancelled = true;
    };
  }, [tradeId, user]);

  const toggleTag = (tag: string) => {
    setSelectedTags((previous) =>
      previous.includes(tag)
        ? previous.filter((item) => item !== tag)
        : [...previous, tag]
    );
  };

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!user || !trade) return;
    setError("");

    if (rating < 1 || rating > 5) {
      setError("Selecione uma nota de 1 a 5 estrelas para enviar sua avaliação.");
      return;
    }

    setSubmitting(true);
    try {
      const reviewerName =
        profile?.displayName || user.displayName || "Leitor(a)";
      const created = await submitTradeReview({
        tradeId: trade.id,
        reviewerId: user.uid,
        reviewerName,
        rating,
        tags: selectedTags,
        bookCondition,
        comment,
      });
      setReviews((previous) => [created, ...previous]);
      setSubmittedNotice(
        "Avaliação publicada! Obrigado por contribuir para a confiança da comunidade."
      );
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Não foi possível salvar sua avaliação. Tente novamente."
      );
    } finally {
      setSubmitting(false);
    }
  };

  if (loading || !user || loadingData) {
    return (
      <main
        className="grid min-h-screen place-items-center text-[#EDE6D6]"
        style={{
          background:
            "radial-gradient(120% 90% at 50% 0%, #24303F 0%, #1B2530 55%, #161E27 100%)",
        }}
      >
        Carregando avaliação...
      </main>
    );
  }

  const partner = trade ? getTradePartner(trade, user.uid) : null;
  const myReview = reviews.find((review) => review.reviewerId === user.uid);
  const partnerReview = partner
    ? reviews.find((review) => review.reviewerId === partner.id)
    : undefined;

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
            Troca concluída
          </p>
          <h1 className="mt-1 text-3xl font-bold text-[#EDE6D6]">
            {myReview ? "Sua avaliação" : "Avaliar experiência"}
          </h1>
          <p className="mt-2 text-sm text-[#EDE6D6]/65">
            {myReview
              ? "Veja o resumo da avaliação registrada para esta troca."
              : "Conte como foi o encontro e o estado do livro recebido."}
          </p>
        </div>

        {submittedNotice && (
          <p
            role="status"
            className="mb-4 rounded-[3px] border border-[#EDE6D6]/15 bg-[#5C6B4F]/25 px-4 py-3 text-sm text-[#EDE6D6]"
          >
            {submittedNotice}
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
            {/* Resumo compacto da troca */}
            <section className="rounded-[3px] bg-[#EDE6D6] px-5 py-4 shadow-sm sm:px-7">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div
                    className="grid size-11 shrink-0 place-items-center rounded-full bg-[#1B2530] text-sm font-semibold text-[#EDE6D6]"
                    aria-hidden="true"
                  >
                    {partner.name
                      .split(/\s+/)
                      .map((part) => part[0])
                      .join("")
                      .slice(0, 2)
                      .toUpperCase()}
                  </div>
                  <div>
                    <p className="text-sm font-bold text-[#1B2530]">
                      Troca com {partner.name}
                    </p>
                    <p className="mt-0.5 flex items-center gap-1.5 text-xs text-[#1B2530]/60">
                      <BookOpen size={12} aria-hidden="true" />
                      {trade.requestedBook.title}
                      {trade.completedAt
                        ? ` · Concluída em ${formatDate(trade.completedAt)}`
                        : ""}
                    </p>
                  </div>
                </div>
                <TradeStatusBadge status={trade.status} />
              </div>
            </section>

            {/* Caso a troca ainda não esteja concluída */}
            {trade.status !== "completed" ? (
              <section className="rounded-[3px] bg-[#EDE6D6] px-6 py-10 text-center shadow-xl">
                <MapPinCheck
                  size={30}
                  className="mx-auto text-[#5C6B4F]"
                  aria-hidden="true"
                />
                <h2 className="mt-3 text-lg font-bold text-[#1B2530]">
                  Conclua o check-in primeiro
                </h2>
                <p className="mx-auto mt-2 max-w-md text-sm leading-relaxed text-[#1B2530]/65">
                  A avaliação só fica disponível após o check-in presencial e a
                  conclusão da troca.
                </p>
                <Link
                  href={`/trades/${encodeURIComponent(trade.id)}/check-in`}
                  className="mt-5 inline-flex min-h-11 items-center gap-2 rounded-[2px] bg-[#5C6B4F] px-5 py-2 text-sm font-semibold text-[#EDE6D6] hover:bg-[#46523C]"
                >
                  <MapPinCheck size={16} aria-hidden="true" />
                  Ir para o check-in
                </Link>
              </section>
            ) : myReview ? (
              <>
                {/* Visualização da avaliação enviada */}
                <section className="rounded-[3px] bg-[#EDE6D6] p-6 shadow-xl sm:p-7">
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#1B2530]/10 pb-4">
                    <div className="flex items-center gap-2">
                      <CheckCircle2
                        size={18}
                        className="text-[#5C6B4F]"
                        aria-hidden="true"
                      />
                      <h2 className="text-lg font-bold text-[#1B2530]">
                        Avaliação registrada
                      </h2>
                    </div>
                    <span className="text-xs text-[#1B2530]/55">
                      {formatDate(myReview.createdAt)}
                    </span>
                  </div>

                  <div className="mt-4 space-y-4">
                    <div className="flex flex-wrap items-center gap-3">
                      <StarRatingDisplay rating={myReview.rating} size={20} />
                      <span className="text-sm font-semibold text-[#1B2530]">
                        {myReview.rating} de 5 — {RATING_LABELS[myReview.rating]}
                      </span>
                    </div>

                    <p className="text-sm text-[#1B2530]/75">
                      <span className="font-semibold text-[#1B2530]">
                        Estado do livro:
                      </span>{" "}
                      {BOOK_CONDITION_LABELS[myReview.bookCondition]}
                    </p>

                    {myReview.tags.length > 0 && (
                      <div className="flex flex-wrap gap-2">
                        {myReview.tags.map((tag) => (
                          <span
                            key={tag}
                            className="rounded-full bg-[#5C6B4F]/12 px-3 py-1 text-xs font-semibold text-[#46523C]"
                          >
                            {tag}
                          </span>
                        ))}
                      </div>
                    )}

                    {myReview.comment && (
                      <blockquote className="rounded-[3px] border border-[#1B2530]/10 bg-white/60 p-4 text-sm leading-relaxed text-[#1B2530]/80">
                        “{myReview.comment}”
                      </blockquote>
                    )}
                  </div>

                  <div className="mt-6 flex flex-col gap-3 border-t border-[#1B2530]/10 pt-5 sm:flex-row">
                    <Link
                      href="/trades"
                      className="inline-flex min-h-11 flex-1 items-center justify-center rounded-[2px] bg-[#8C3B2E] px-4 py-2 text-sm font-semibold text-[#EDE6D6] transition-colors hover:bg-[#762F25]"
                    >
                      Voltar para minhas trocas
                    </Link>
                    <Link
                      href={`/profile/${encodeURIComponent(partner.id)}`}
                      className="inline-flex min-h-11 flex-1 items-center justify-center gap-2 rounded-[2px] border border-[#1B2530]/20 px-4 py-2 text-sm font-medium text-[#1B2530] hover:bg-white/60"
                    >
                      <User size={15} aria-hidden="true" />
                      Ver perfil de {partner.name}
                    </Link>
                  </div>
                </section>

                {/* Avaliação recebida do parceiro, se existir */}
                {partnerReview && (
                  <section className="rounded-[3px] bg-[#EDE6D6] p-6 shadow-sm sm:p-7">
                    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#1B2530]/10 pb-3">
                      <h2 className="flex items-center gap-2 text-base font-bold text-[#1B2530]">
                        <MessageSquareQuote
                          size={17}
                          className="text-[#5C6B4F]"
                          aria-hidden="true"
                        />
                        Avaliação recebida de {partner.name}
                      </h2>
                      <StarRatingDisplay
                        rating={partnerReview.rating}
                        showValue
                      />
                    </div>
                    {partnerReview.tags.length > 0 && (
                      <div className="mt-3 flex flex-wrap gap-1.5">
                        {partnerReview.tags.map((tag) => (
                          <span
                            key={tag}
                            className="rounded-full bg-[#1B2530]/8 px-2.5 py-1 text-xs font-medium text-[#1B2530]/75"
                          >
                            {tag}
                          </span>
                        ))}
                      </div>
                    )}
                    {partnerReview.comment && (
                      <p className="mt-3 text-sm leading-relaxed text-[#1B2530]/75">
                        “{partnerReview.comment}”
                      </p>
                    )}
                  </section>
                )}
              </>
            ) : (
              /* Formulário de avaliação */
              <form
                noValidate
                onSubmit={handleSubmit}
                className="space-y-6 rounded-[3px] bg-[#EDE6D6] p-6 shadow-xl sm:p-7"
              >
                <div>
                  <label
                    htmlFor="rating-stars"
                    className="block text-sm font-semibold text-[#1B2530]"
                  >
                    Como foi sua troca com {partner.name}?
                  </label>
                  <p className="mt-0.5 text-xs text-[#1B2530]/60">
                    Toque nas estrelas para atribuir uma nota geral.
                  </p>
                  <div className="mt-2">
                    <StarRatingInput
                      id="rating-stars"
                      value={rating}
                      onChange={setRating}
                    />
                  </div>
                </div>

                <fieldset className="border-t border-[#1B2530]/10 pt-5">
                  <legend className="text-sm font-semibold text-[#1B2530]">
                    Estado do livro recebido
                  </legend>
                  <div className="mt-3 grid gap-2.5 sm:grid-cols-3">
                    {CONDITION_OPTIONS.map((option) => {
                      const active = bookCondition === option.value;
                      return (
                        <button
                          key={option.value}
                          type="button"
                          aria-pressed={active}
                          onClick={() => setBookCondition(option.value)}
                          className={`rounded-[3px] border p-3 text-left transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#8C3B2E] ${
                            active
                              ? "border-[#5C6B4F] bg-[#5C6B4F]/12 text-[#1B2530]"
                              : "border-[#1B2530]/15 bg-white/55 text-[#1B2530]/75 hover:border-[#1B2530]/35"
                          }`}
                        >
                          <p className="text-sm font-semibold">{option.label}</p>
                          <p className="mt-1 text-xs leading-snug text-[#1B2530]/60">
                            {option.hint}
                          </p>
                        </button>
                      );
                    })}
                  </div>
                </fieldset>

                <div className="border-t border-[#1B2530]/10 pt-5">
                  <p className="flex items-center gap-1.5 text-sm font-semibold text-[#1B2530]">
                    <Sparkles
                      size={15}
                      className="text-[#5C6B4F]"
                      aria-hidden="true"
                    />
                    O que se destacou na troca? (opcional)
                  </p>
                  <div className="mt-3 flex flex-wrap gap-2">
                    {REVIEW_TAGS.map((tag) => {
                      const selected = selectedTags.includes(tag);
                      return (
                        <button
                          key={tag}
                          type="button"
                          aria-pressed={selected}
                          onClick={() => toggleTag(tag)}
                          className={`min-h-10 rounded-full border px-4 py-1.5 text-xs font-semibold transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#8C3B2E] ${
                            selected
                              ? "border-[#5C6B4F] bg-[#5C6B4F] text-[#EDE6D6]"
                              : "border-[#1B2530]/20 bg-white/60 text-[#1B2530]/75 hover:border-[#1B2530]/45"
                          }`}
                        >
                          {tag}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="border-t border-[#1B2530]/10 pt-5">
                  <div className="flex items-center justify-between gap-2">
                    <label
                      htmlFor="review-comment"
                      className="text-sm font-semibold text-[#1B2530]"
                    >
                      Comentário (opcional)
                    </label>
                    <span className="text-xs text-[#1B2530]/55">
                      {comment.length}/{MAX_REVIEW_COMMENT_LENGTH}
                    </span>
                  </div>
                  <textarea
                    id="review-comment"
                    rows={4}
                    maxLength={MAX_REVIEW_COMMENT_LENGTH}
                    value={comment}
                    onChange={(event) => setComment(event.target.value)}
                    placeholder="Compartilhe como foi a comunicação, pontualidade e cuidado com o livro..."
                    className="mt-2 w-full rounded-[2px] border border-[#1B2530]/20 bg-white/75 px-3 py-2.5 text-sm text-[#1B2530] placeholder:text-[#1B2530]/40 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#8C3B2E]"
                  />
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
                  className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-[2px] bg-[#8C3B2E] px-5 py-2.5 text-sm font-semibold text-[#EDE6D6] transition-colors hover:bg-[#762F25] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#8C3B2E] disabled:cursor-wait disabled:opacity-60"
                >
                  <Star size={16} aria-hidden="true" />
                  {submitting ? "Enviando avaliação..." : "Enviar avaliação"}
                </button>
              </form>
            )}
          </div>
        ) : null}
      </div>
    </main>
  );
}
