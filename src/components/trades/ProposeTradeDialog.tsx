"use client";

import { useState } from "react";
import { ArrowLeftRight, CalendarClock, MapPin, X } from "lucide-react";
import type { Book } from "@/lib/book-service";
import { createTrade } from "@/lib/trade-service";
import type { Trade } from "@/lib/types";

interface ProposeTradeDialogProps {
  dialogRef: React.RefObject<HTMLDialogElement | null>;
  requesterId: string;
  requesterName: string;
  partnerId: string;
  partnerName: string;
  partnerOfferedBooks: Book[];
  ownOfferedBooks: Book[];
  defaultLocation?: string;
  onCreated: (trade: Trade) => void;
}

function defaultScheduledDateTime(): string {
  const tomorrow = new Date(Date.now() + 24 * 60 * 60 * 1000);
  tomorrow.setMinutes(0, 0, 0);
  const pad = (value: number) => String(value).padStart(2, "0");
  return `${tomorrow.getFullYear()}-${pad(tomorrow.getMonth() + 1)}-${pad(tomorrow.getDate())}T${pad(tomorrow.getHours())}:00`;
}

export function ProposeTradeDialog({
  dialogRef,
  requesterId,
  requesterName,
  partnerId,
  partnerName,
  partnerOfferedBooks,
  ownOfferedBooks,
  defaultLocation = "",
  onCreated,
}: ProposeTradeDialogProps) {
  const [requestedBookId, setRequestedBookId] = useState(
    partnerOfferedBooks[0]?.id ?? ""
  );
  const [offeredBookId, setOfferedBookId] = useState(
    ownOfferedBooks[0]?.id ?? ""
  );
  const [meetingPoint, setMeetingPoint] = useState(defaultLocation);
  const [scheduledAt, setScheduledAt] = useState(defaultScheduledDateTime);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError("");

    const selectedRequested =
      partnerOfferedBooks.find((book) => book.id === requestedBookId) ??
      partnerOfferedBooks[0];
    if (!selectedRequested) {
      setError("Este leitor ainda não possui livros ofertados para troca.");
      return;
    }

    const selectedOffered =
      ownOfferedBooks.find((book) => book.id === offeredBookId) ?? null;

    setSubmitting(true);
    try {
      const trade = await createTrade({
        requesterId,
        requesterName,
        partnerId,
        partnerName,
        requestedBook: {
          id: selectedRequested.id,
          title: selectedRequested.title,
          author: selectedRequested.author,
          coverUrl: selectedRequested.coverUrl,
        },
        offeredBook: selectedOffered
          ? {
              id: selectedOffered.id,
              title: selectedOffered.title,
              author: selectedOffered.author,
              coverUrl: selectedOffered.coverUrl,
            }
          : null,
        meetingPoint,
        scheduledAt,
      });
      dialogRef.current?.close();
      onCreated(trade);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Não foi possível agendar a troca. Tente novamente."
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="propose-trade-title"
      className="m-auto max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] max-w-xl overflow-y-auto rounded-[3px] bg-[#EDE6D6] p-0 text-[#1B2530] shadow-2xl backdrop:bg-[#101820]/75"
      onClick={(event) => {
        if (event.target === event.currentTarget) event.currentTarget.close();
      }}
    >
      <div className="p-5 sm:p-7">
        <header className="mb-5 flex items-start justify-between gap-4 border-b border-[#1B2530]/10 pb-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[#5C6B4F]">
              Combinar encontro
            </p>
            <h2
              id="propose-trade-title"
              className="mt-1 text-xl font-bold text-[#1B2530]"
            >
              Propor troca com {partnerName}
            </h2>
            <p className="mt-1 text-sm text-[#1B2530]/60">
              Defina os livros e o local para habilitar o check-in presencial.
            </p>
          </div>
          <button
            type="button"
            onClick={() => dialogRef.current?.close()}
            aria-label="Fechar proposta de troca"
            className="grid size-11 shrink-0 place-items-center rounded-[2px] text-[#1B2530]/60 transition-colors hover:bg-[#1B2530]/5 hover:text-[#1B2530] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#8C3B2E]"
          >
            <X size={20} aria-hidden="true" />
          </button>
        </header>

        <form noValidate onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label
              htmlFor="requested-book"
              className="block text-sm font-medium text-[#1B2530]"
            >
              Livro de {partnerName} que você deseja
            </label>
            <select
              id="requested-book"
              value={requestedBookId || partnerOfferedBooks[0]?.id || ""}
              onChange={(event) => setRequestedBookId(event.target.value)}
              className="mt-1 min-h-11 w-full rounded-[2px] border border-[#1B2530]/20 bg-white/75 px-3 py-2 text-sm text-[#1B2530] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#8C3B2E]"
            >
              {partnerOfferedBooks.map((book) => (
                <option key={book.id} value={book.id}>
                  {book.title} — {book.author}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="offered-book"
              className="block text-sm font-medium text-[#1B2530]"
            >
              Livro do seu acervo para oferecer (opcional)
            </label>
            <select
              id="offered-book"
              value={offeredBookId}
              onChange={(event) => setOfferedBookId(event.target.value)}
              className="mt-1 min-h-11 w-full rounded-[2px] border border-[#1B2530]/20 bg-white/75 px-3 py-2 text-sm text-[#1B2530] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#8C3B2E]"
            >
              <option value="">Combinar presencialmente</option>
              {ownOfferedBooks.map((book) => (
                <option key={book.id} value={book.id}>
                  {book.title} — {book.author}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="meeting-point"
              className="flex items-center gap-1.5 text-sm font-medium text-[#1B2530]"
            >
              <MapPin size={14} aria-hidden="true" />
              Ponto de encontro
            </label>
            <input
              id="meeting-point"
              type="text"
              value={meetingPoint}
              onChange={(event) => setMeetingPoint(event.target.value)}
              placeholder="Ex.: Biblioteca Pública, Livraria Cultura..."
              className="mt-1 min-h-11 w-full rounded-[2px] border border-[#1B2530]/20 bg-white/75 px-3 py-2 text-sm text-[#1B2530] placeholder:text-[#1B2530]/40 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#8C3B2E]"
            />
          </div>

          <div>
            <label
              htmlFor="scheduled-at"
              className="flex items-center gap-1.5 text-sm font-medium text-[#1B2530]"
            >
              <CalendarClock size={14} aria-hidden="true" />
              Data e horário combinados
            </label>
            <input
              id="scheduled-at"
              type="datetime-local"
              value={scheduledAt}
              onChange={(event) => setScheduledAt(event.target.value)}
              className="mt-1 min-h-11 w-full rounded-[2px] border border-[#1B2530]/20 bg-white/75 px-3 py-2 text-sm text-[#1B2530] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#8C3B2E]"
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

          <div className="flex flex-col-reverse gap-2 pt-2 sm:flex-row sm:justify-end">
            <button
              type="button"
              onClick={() => dialogRef.current?.close()}
              className="min-h-11 rounded-[2px] border border-[#1B2530]/20 px-4 py-2 text-sm font-medium text-[#1B2530] hover:bg-white/60 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#8C3B2E]"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex min-h-11 items-center justify-center gap-2 rounded-[2px] bg-[#8C3B2E] px-5 py-2 text-sm font-semibold text-[#EDE6D6] transition-colors hover:bg-[#762F25] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#8C3B2E] disabled:cursor-wait disabled:opacity-60"
            >
              <ArrowLeftRight size={16} aria-hidden="true" />
              {submitting ? "Agendando..." : "Confirmar troca"}
            </button>
          </div>
        </form>
      </div>
    </dialog>
  );
}
