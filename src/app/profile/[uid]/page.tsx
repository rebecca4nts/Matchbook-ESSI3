"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowLeft,
  ArrowLeftRight,
  BookOpen,
  Heart,
  MapPin,
  Star,
} from "lucide-react";
import { ProposeTradeDialog } from "@/components/trades/ProposeTradeDialog";
import { StarRatingDisplay } from "@/components/trades/StarRating";
import { useAuth } from "@/lib/auth-context";
import {
  Book,
  getPublicProfile,
  getUserBooks,
  getUserPublicBooks,
} from "@/lib/book-service";
import {
  BOOK_CONDITION_LABELS,
  calculateReputationSummary,
  getUserReviews,
} from "@/lib/trade-service";
import type { TradeReview, UserProfile } from "@/lib/types";

function formatReviewDate(value: string): string {
  const parsed = Date.parse(value);
  if (Number.isNaN(parsed)) return "";
  return new Intl.DateTimeFormat("pt-BR", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  }).format(new Date(parsed));
}

export default function PublicProfilePage() {
  const params = useParams<{ uid: string }>();
  const uid = params.uid;
  const router = useRouter();
  const { user, profile: currentUserProfile, loading } = useAuth();
  const proposeDialogRef = useRef<HTMLDialogElement>(null);

  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [books, setBooks] = useState<Book[]>([]);
  const [ownOfferedBooks, setOwnOfferedBooks] = useState<Book[]>([]);
  const [reviews, setReviews] = useState<TradeReview[]>([]);
  const [loadingProfile, setLoadingProfile] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!loading && !user) router.replace("/login");
  }, [loading, router, user]);

  useEffect(() => {
    if (!user || !uid) return;
    let cancelled = false;
    Promise.all([
      getPublicProfile(uid),
      getUserPublicBooks(uid),
      getUserReviews(uid).catch(() => [] as TradeReview[]),
      uid !== user.uid
        ? getUserBooks(user.uid).catch(() => [] as Book[])
        : Promise.resolve([] as Book[]),
    ])
      .then(([publicProfile, publicBooks, userReviews, myBooks]) => {
        if (cancelled) return;
        setProfile(publicProfile);
        setBooks(publicBooks);
        setReviews(userReviews);
        setOwnOfferedBooks(
          myBooks.filter(
            (book) => book.type === "OFFERED" && book.status === "available"
          )
        );
      })
      .catch(() => {
        if (!cancelled) setError("Não foi possível carregar este perfil.");
      })
      .finally(() => {
        if (!cancelled) setLoadingProfile(false);
      });
    return () => {
      cancelled = true;
    };
  }, [uid, user]);

  const offered = useMemo(
    () => books.filter((book) => book.type === "OFFERED"),
    [books]
  );
  const wished = useMemo(
    () => books.filter((book) => book.type === "WISHED"),
    [books]
  );
  const reputation = useMemo(
    () => calculateReputationSummary(reviews),
    [reviews]
  );
  const initials = profile?.displayName
    .split(/\s+/)
    .map((part) => part[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

  if (loading || !user || loadingProfile) {
    return (
      <main
        className="grid min-h-screen place-items-center text-[#EDE6D6]"
        style={{
          background:
            "radial-gradient(120% 90% at 50% 0%, #24303F 0%, #1B2530 55%, #161E27 100%)",
        }}
      >
        Carregando perfil...
      </main>
    );
  }

  const locationLabel = profile
    ? [profile.city, profile.state].filter(Boolean).join(", ")
    : "";
  const canProposeTrade = Boolean(
    profile && uid !== user.uid && offered.length > 0
  );

  return (
    <main
      className="min-h-screen px-4 py-5 sm:px-6 lg:px-8"
      style={{
        background:
          "radial-gradient(120% 90% at 50% 0%, #24303F 0%, #1B2530 55%, #161E27 100%)",
      }}
    >
      <div className="mx-auto max-w-3xl">
        <header className="mb-6 flex flex-wrap items-center justify-between gap-3 border-b border-[#EDE6D6]/10 pb-4">
          <Link
            href="/dashboard"
            className="text-2xl font-bold tracking-tight text-[#EDE6D6]"
          >
            Matchbook
          </Link>
          <div className="flex items-center gap-2">
            <Link
              href="/trades"
              className="inline-flex min-h-11 items-center gap-2 rounded-[2px] border border-[#EDE6D6]/20 px-4 py-2 text-sm text-[#EDE6D6] hover:bg-[#EDE6D6]/10"
            >
              <ArrowLeftRight size={16} aria-hidden="true" />
              Trocas
            </Link>
            <Link
              href="/discover"
              className="inline-flex min-h-11 items-center gap-2 rounded-[2px] border border-[#EDE6D6]/20 px-4 py-2 text-sm text-[#EDE6D6] hover:bg-[#EDE6D6]/10"
            >
              <ArrowLeft size={16} aria-hidden="true" />
              Descoberta
            </Link>
          </div>
        </header>

        {error ? (
          <p
            role="alert"
            className="rounded-[3px] bg-[#EDE6D6] p-6 text-center text-[#762F25]"
          >
            {error}
          </p>
        ) : !profile ? (
          <p className="rounded-[3px] bg-[#EDE6D6] p-6 text-center text-[#1B2530]/65">
            Este perfil não está disponível.
          </p>
        ) : (
          <>
            <section className="rounded-[3px] bg-[#EDE6D6] p-6 sm:p-8">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div className="flex items-center gap-4">
                  <div
                    className="grid size-16 shrink-0 place-items-center rounded-full bg-[#1B2530] text-lg font-semibold text-[#EDE6D6]"
                    aria-hidden="true"
                  >
                    {initials}
                  </div>
                  <div className="min-w-0">
                    <h1 className="text-2xl font-bold text-[#1B2530]">
                      {profile.displayName}
                    </h1>
                    <p className="mt-1 flex items-center gap-1.5 text-sm text-[#1B2530]/60">
                      <MapPin size={15} aria-hidden="true" />
                      {locationLabel || "Localização não informada"}
                    </p>
                    {reputation.count > 0 ? (
                      <div className="mt-2 flex items-center gap-2">
                        <StarRatingDisplay
                          rating={reputation.average}
                          size={15}
                          showValue
                        />
                        <span className="text-xs text-[#1B2530]/60">
                          ({reputation.count}{" "}
                          {reputation.count === 1 ? "avaliação" : "avaliações"})
                        </span>
                      </div>
                    ) : (
                      <p className="mt-2 text-xs text-[#1B2530]/50">
                        Ainda sem avaliações de trocas concluídas
                      </p>
                    )}
                  </div>
                </div>

                {canProposeTrade && (
                  <button
                    type="button"
                    onClick={() => proposeDialogRef.current?.showModal()}
                    className="inline-flex min-h-11 items-center gap-2 rounded-[2px] bg-[#8C3B2E] px-5 py-2.5 text-sm font-semibold text-[#EDE6D6] transition-colors hover:bg-[#762F25] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#8C3B2E]"
                  >
                    <ArrowLeftRight size={16} aria-hidden="true" />
                    Propor troca
                  </button>
                )}
              </div>

              <p className="mt-5 border-t border-[#1B2530]/10 pt-4 text-sm text-[#1B2530]/60">
                {offered.length}{" "}
                {offered.length === 1
                  ? "livro disponível"
                  : "livros disponíveis"}{" "}
                · {wished.length}{" "}
                {wished.length === 1 ? "livro procurado" : "livros procurados"}
              </p>
            </section>

            {books.length === 0 ? (
              <section className="mt-5 rounded-[3px] bg-[#EDE6D6] px-6 py-10 text-center">
                <BookOpen
                  size={30}
                  className="mx-auto text-[#5C6B4F]"
                  aria-hidden="true"
                />
                <h2 className="mt-3 font-semibold text-[#1B2530]">
                  Nenhum livro disponível
                </h2>
                <p className="mt-1 text-sm text-[#1B2530]/60">
                  Este perfil ainda não publicou livros.
                </p>
              </section>
            ) : (
              <div className="mt-5 grid gap-4 sm:grid-cols-2">
                {books.map((book) => (
                  <article
                    key={book.id}
                    className="overflow-hidden rounded-[3px] bg-[#EDE6D6]"
                  >
                    <div className="flex gap-4 p-4">
                      {book.coverUrl ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={book.coverUrl}
                          alt={`Capa de ${book.title}`}
                          className="h-36 w-24 shrink-0 rounded-[2px] object-cover shadow-sm"
                        />
                      ) : (
                        <div
                          className="grid h-36 w-24 shrink-0 place-items-center rounded-[2px] bg-[#1B2530]/5 text-[#1B2530]/35"
                          aria-hidden="true"
                        >
                          <BookOpen size={28} />
                        </div>
                      )}
                      <div className="min-w-0 py-1">
                        <p
                          className={`inline-flex items-center gap-1 text-xs font-semibold uppercase tracking-[0.1em] ${
                            book.type === "OFFERED"
                              ? "text-[#5C6B4F]"
                              : "text-[#8C3B2E]"
                          }`}
                        >
                          {book.type === "OFFERED" ? (
                            <BookOpen size={13} aria-hidden="true" />
                          ) : (
                            <Heart size={13} aria-hidden="true" />
                          )}
                          {book.type === "OFFERED" ? "Oferece" : "Procura"}
                        </p>
                        <h2 className="mt-2 text-lg font-bold leading-snug text-[#1B2530]">
                          {book.title}
                        </h2>
                        <p className="mt-1 text-sm text-[#1B2530]/65">
                          por {book.author}
                        </p>
                        <p className="mt-2 text-xs text-[#1B2530]/55">
                          {book.genre}
                        </p>
                      </div>
                    </div>
                  </article>
                ))}
              </div>
            )}

            {/* Avaliações recebidas */}
            <section
              aria-labelledby="reviews-heading"
              className="mt-6 rounded-[3px] bg-[#EDE6D6] p-6 sm:p-7"
            >
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#1B2530]/10 pb-4">
                <h2
                  id="reviews-heading"
                  className="flex items-center gap-2 text-lg font-bold text-[#1B2530]"
                >
                  <Star
                    size={18}
                    className="fill-[#B07428] text-[#B07428]"
                    aria-hidden="true"
                  />
                  Avaliações de trocas
                </h2>
                {reputation.count > 0 && (
                  <span className="text-sm font-semibold text-[#1B2530]/70">
                    Média {reputation.average.toFixed(1)} · {reputation.count}{" "}
                    {reputation.count === 1 ? "troca avaliada" : "trocas avaliadas"}
                  </span>
                )}
              </div>

              {reviews.length === 0 ? (
                <p className="mt-4 text-sm text-[#1B2530]/60">
                  Este leitor ainda não recebeu avaliações de trocas concluídas.
                </p>
              ) : (
                <div className="mt-4 divide-y divide-[#1B2530]/10">
                  {reviews.map((review) => (
                    <article key={review.id} className="py-4 first:pt-0 last:pb-0">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <p className="text-sm font-semibold text-[#1B2530]">
                            {review.reviewerName}
                          </p>
                          <p className="text-xs text-[#1B2530]/55">
                            {formatReviewDate(review.createdAt)} ·{" "}
                            {BOOK_CONDITION_LABELS[review.bookCondition]}
                          </p>
                        </div>
                        <StarRatingDisplay rating={review.rating} showValue />
                      </div>
                      {review.tags.length > 0 && (
                        <div className="mt-2.5 flex flex-wrap gap-1.5">
                          {review.tags.map((tag) => (
                            <span
                              key={tag}
                              className="rounded-full bg-[#5C6B4F]/12 px-2.5 py-0.5 text-[11px] font-semibold text-[#46523C]"
                            >
                              {tag}
                            </span>
                          ))}
                        </div>
                      )}
                      {review.comment && (
                        <p className="mt-2.5 text-sm leading-relaxed text-[#1B2530]/75">
                          “{review.comment}”
                        </p>
                      )}
                    </article>
                  ))}
                </div>
              )}
            </section>

            {canProposeTrade && (
              <ProposeTradeDialog
                dialogRef={proposeDialogRef}
                requesterId={user.uid}
                requesterName={
                  currentUserProfile?.displayName ||
                  user.displayName ||
                  "Leitor(a)"
                }
                partnerId={uid}
                partnerName={profile.displayName}
                partnerOfferedBooks={offered}
                ownOfferedBooks={ownOfferedBooks}
                defaultLocation={locationLabel}
                onCreated={(trade) =>
                  router.push(`/trades/${encodeURIComponent(trade.id)}/check-in`)
                }
              />
            )}
          </>
        )}
      </div>
    </main>
  );
}
