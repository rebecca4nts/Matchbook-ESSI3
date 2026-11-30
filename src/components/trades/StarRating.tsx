"use client";

import { useState } from "react";
import { Star } from "lucide-react";
import { RATING_LABELS } from "@/lib/trade-service";

interface StarRatingInputProps {
  value: number;
  onChange: (rating: number) => void;
  id?: string;
}

export function StarRatingInput({ value, onChange, id }: StarRatingInputProps) {
  const [hovered, setHovered] = useState(0);
  const activeRating = hovered || value;

  return (
    <div>
      <div
        id={id}
        role="radiogroup"
        aria-label="Nota geral da troca"
        className="flex flex-wrap items-center gap-1.5"
        onMouseLeave={() => setHovered(0)}
      >
        {[1, 2, 3, 4, 5].map((star) => {
          const filled = star <= activeRating;
          return (
            <button
              key={star}
              type="button"
              role="radio"
              aria-checked={value === star}
              aria-label={`${star} ${star === 1 ? "estrela" : "estrelas"} — ${RATING_LABELS[star]}`}
              onMouseEnter={() => setHovered(star)}
              onFocus={() => setHovered(star)}
              onBlur={() => setHovered(0)}
              onClick={() => onChange(star)}
              className="grid size-11 place-items-center rounded-[2px] transition-transform hover:scale-105 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#8C3B2E]"
            >
              <Star
                size={28}
                aria-hidden="true"
                className={
                  filled
                    ? "fill-[#B07428] text-[#B07428]"
                    : "fill-transparent text-[#1B2530]/25"
                }
              />
            </button>
          );
        })}
        <span className="ml-2 text-sm font-medium text-[#1B2530]/75">
          {activeRating > 0
            ? `${activeRating} de 5 — ${RATING_LABELS[activeRating]}`
            : "Escolha de 1 a 5 estrelas"}
        </span>
      </div>
    </div>
  );
}

interface StarRatingDisplayProps {
  rating: number;
  size?: number;
  showValue?: boolean;
}

export function StarRatingDisplay({
  rating,
  size = 15,
  showValue = false,
}: StarRatingDisplayProps) {
  const rounded = Math.round(rating);
  return (
    <span
      className="inline-flex items-center gap-1"
      aria-label={`Nota ${rating.toFixed(1)} de 5`}
    >
      <span className="inline-flex items-center gap-0.5" aria-hidden="true">
        {[1, 2, 3, 4, 5].map((star) => (
          <Star
            key={star}
            size={size}
            className={
              star <= rounded
                ? "fill-[#B07428] text-[#B07428]"
                : "fill-transparent text-[#1B2530]/20"
            }
          />
        ))}
      </span>
      {showValue && (
        <span className="text-xs font-semibold text-[#1B2530]">
          {rating.toFixed(1)}
        </span>
      )}
    </span>
  );
}
