import {
  addDoc,
  collection,
  doc,
  getDoc,
  getDocs,
  query,
  setDoc,
  updateDoc,
  where,
} from "firebase/firestore";
import { db } from "./firebase";
import type {
  BookConditionRating,
  ReputationSummary,
  Trade,
  TradeBookSummary,
  TradeCheckIn,
  TradeReview,
  TradeStatus,
} from "./types";

const TRADES_COLLECTION = "trades";
const REVIEWS_COLLECTION = "reviews";

export const REVIEW_TAGS = [
  "Pontualidade",
  "Livro bem conservado",
  "Boa comunicação",
  "Local seguro e combinado",
  "Recomendo a troca",
] as const;

export const RATING_LABELS: Record<number, string> = {
  1: "Muito ruim",
  2: "Regular",
  3: "Boa",
  4: "Muito boa",
  5: "Excelente",
};

export const BOOK_CONDITION_LABELS: Record<BookConditionRating, string> = {
  better_than_expected: "Melhor que o esperado",
  as_described: "Conforme descrito",
  below_expected: "Abaixo do esperado",
};

export const MAX_REVIEW_COMMENT_LENGTH = 500;

export interface CreateTradeInput {
  requesterId: string;
  requesterName: string;
  partnerId: string;
  partnerName: string;
  requestedBook: TradeBookSummary;
  offeredBook?: TradeBookSummary | null;
  meetingPoint: string;
  scheduledAt: string;
}

export interface TradeCheckInInput {
  tradeId: string;
  userId: string;
  note?: string;
  latitude?: number | null;
  longitude?: number | null;
  confirmCompletion?: boolean;
}

export interface SubmitTradeReviewInput {
  tradeId: string;
  reviewerId: string;
  reviewerName: string;
  rating: number;
  tags: string[];
  bookCondition: BookConditionRating;
  comment: string;
}

export class TradeValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "TradeValidationError";
  }
}

export class ReviewValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ReviewValidationError";
  }
}

const CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

export function generateCheckInCode(): string {
  let code = "";
  for (let i = 0; i < 4; i += 1) {
    const index = Math.floor(Math.random() * CODE_ALPHABET.length);
    code += CODE_ALPHABET[index];
  }
  return `MB-${code}`;
}

function normalizeStatus(value: unknown): TradeStatus {
  if (
    value === "scheduled" ||
    value === "checked_in" ||
    value === "completed" ||
    value === "cancelled"
  ) {
    return value;
  }
  return "scheduled";
}

function toBookSummary(data: unknown): TradeBookSummary | null {
  if (!data || typeof data !== "object") return null;
  const record = data as Record<string, unknown>;
  const id = typeof record.id === "string" ? record.id : "";
  const title = typeof record.title === "string" ? record.title : "";
  const author = typeof record.author === "string" ? record.author : "";
  if (!title) return null;
  return {
    id,
    title,
    author,
    ...(typeof record.coverUrl === "string" && record.coverUrl
      ? { coverUrl: record.coverUrl }
      : {}),
  };
}

function toCheckIns(data: unknown): Record<string, TradeCheckIn> {
  if (!data || typeof data !== "object") return {};
  const result: Record<string, TradeCheckIn> = {};
  for (const [key, raw] of Object.entries(data as Record<string, unknown>)) {
    if (!raw || typeof raw !== "object") continue;
    const item = raw as Record<string, unknown>;
    if (typeof item.checkedInAt !== "string") continue;
    result[key] = {
      userId: typeof item.userId === "string" ? item.userId : key,
      checkedInAt: item.checkedInAt,
      ...(typeof item.note === "string" && item.note ? { note: item.note } : {}),
      ...(typeof item.latitude === "number" ? { latitude: item.latitude } : {}),
      ...(typeof item.longitude === "number" ? { longitude: item.longitude } : {}),
    };
  }
  return result;
}

function toTrade(id: string, data: Record<string, unknown>): Trade {
  const requesterId = typeof data.requesterId === "string" ? data.requesterId : "";
  const partnerId = typeof data.partnerId === "string" ? data.partnerId : "";
  const participantIds = Array.isArray(data.participantIds)
    ? data.participantIds.filter((item): item is string => typeof item === "string")
    : [requesterId, partnerId].filter(Boolean);

  const requestedBook = toBookSummary(data.requestedBook) ?? {
    id: "",
    title: "Livro não informado",
    author: "",
  };

  return {
    id,
    participantIds,
    requesterId,
    requesterName:
      typeof data.requesterName === "string" ? data.requesterName : "Leitor(a)",
    partnerId,
    partnerName:
      typeof data.partnerName === "string" ? data.partnerName : "Leitor(a)",
    requestedBook,
    offeredBook: toBookSummary(data.offeredBook),
    meetingPoint:
      typeof data.meetingPoint === "string" ? data.meetingPoint : "",
    scheduledAt: typeof data.scheduledAt === "string" ? data.scheduledAt : "",
    checkInCode:
      typeof data.checkInCode === "string" ? data.checkInCode : "MB-0000",
    status: normalizeStatus(data.status),
    checkIns: toCheckIns(data.checkIns),
    ...(typeof data.completedAt === "string"
      ? { completedAt: data.completedAt }
      : {}),
    createdAt: typeof data.createdAt === "string" ? data.createdAt : "",
    updatedAt: typeof data.updatedAt === "string" ? data.updatedAt : "",
  };
}

function normalizeBookCondition(value: unknown): BookConditionRating {
  if (
    value === "as_described" ||
    value === "better_than_expected" ||
    value === "below_expected"
  ) {
    return value;
  }
  return "as_described";
}

function toTradeReview(id: string, data: Record<string, unknown>): TradeReview {
  return {
    id,
    tradeId: typeof data.tradeId === "string" ? data.tradeId : "",
    reviewerId: typeof data.reviewerId === "string" ? data.reviewerId : "",
    reviewerName:
      typeof data.reviewerName === "string" ? data.reviewerName : "Leitor(a)",
    revieweeId: typeof data.revieweeId === "string" ? data.revieweeId : "",
    rating: typeof data.rating === "number" ? data.rating : 0,
    tags: Array.isArray(data.tags)
      ? data.tags.filter((item): item is string => typeof item === "string")
      : [],
    bookCondition: normalizeBookCondition(data.bookCondition),
    comment: typeof data.comment === "string" ? data.comment : "",
    createdAt: typeof data.createdAt === "string" ? data.createdAt : "",
  };
}

export function getTradePartner(
  trade: Trade,
  currentUserId: string
): { id: string; name: string } {
  if (trade.requesterId === currentUserId) {
    return { id: trade.partnerId, name: trade.partnerName };
  }
  return { id: trade.requesterId, name: trade.requesterName };
}

export async function createTrade(input: CreateTradeInput): Promise<Trade> {
  if (!input.requesterId || !input.partnerId) {
    throw new TradeValidationError("Participantes da troca são obrigatórios.");
  }
  if (input.requesterId === input.partnerId) {
    throw new TradeValidationError("Não é possível criar uma troca consigo mesmo.");
  }
  if (!input.requestedBook?.title?.trim()) {
    throw new TradeValidationError("Selecione o livro desejado para a troca.");
  }
  if (!input.meetingPoint.trim()) {
    throw new TradeValidationError("Informe o ponto de encontro combinado.");
  }
  if (!input.scheduledAt.trim()) {
    throw new TradeValidationError("Informe a data e o horário do encontro.");
  }

  const now = new Date().toISOString();
  const payload = {
    participantIds: [input.requesterId, input.partnerId],
    requesterId: input.requesterId,
    requesterName: input.requesterName.trim() || "Leitor(a)",
    partnerId: input.partnerId,
    partnerName: input.partnerName.trim() || "Leitor(a)",
    requestedBook: {
      id: input.requestedBook.id,
      title: input.requestedBook.title.trim(),
      author: input.requestedBook.author.trim(),
      ...(input.requestedBook.coverUrl
        ? { coverUrl: input.requestedBook.coverUrl }
        : {}),
    },
    offeredBook: input.offeredBook
      ? {
          id: input.offeredBook.id,
          title: input.offeredBook.title.trim(),
          author: input.offeredBook.author.trim(),
          ...(input.offeredBook.coverUrl
            ? { coverUrl: input.offeredBook.coverUrl }
            : {}),
        }
      : null,
    meetingPoint: input.meetingPoint.trim(),
    scheduledAt: input.scheduledAt.trim(),
    checkInCode: generateCheckInCode(),
    status: "scheduled" as TradeStatus,
    checkIns: {} as Record<string, TradeCheckIn>,
    createdAt: now,
    updatedAt: now,
  };

  const ref = await addDoc(collection(db, TRADES_COLLECTION), payload);
  return { id: ref.id, ...payload };
}

export async function getUserTrades(uid: string): Promise<Trade[]> {
  const q = query(
    collection(db, TRADES_COLLECTION),
    where("participantIds", "array-contains", uid)
  );
  const snapshot = await getDocs(q);
  const trades = snapshot.docs.map((d) =>
    toTrade(d.id, d.data() as Record<string, unknown>)
  );
  trades.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  return trades;
}

export async function getTradeById(tradeId: string): Promise<Trade | null> {
  const snapshot = await getDoc(doc(db, TRADES_COLLECTION, tradeId));
  if (!snapshot.exists()) return null;
  return toTrade(snapshot.id, snapshot.data() as Record<string, unknown>);
}

export async function performTradeCheckIn(
  input: TradeCheckInInput
): Promise<Trade> {
  if (!input.tradeId || !input.userId) {
    throw new TradeValidationError("Dados de check-in inválidos.");
  }

  const trade = await getTradeById(input.tradeId);
  if (!trade) {
    throw new TradeValidationError("Troca não encontrada.");
  }
  if (!trade.participantIds.includes(input.userId)) {
    throw new TradeValidationError("Você não participa desta troca.");
  }
  if (trade.status === "cancelled") {
    throw new TradeValidationError(
      "Não é possível fazer check-in em uma troca cancelada."
    );
  }
  if (trade.status === "completed") {
    return trade;
  }

  const now = new Date().toISOString();
  const nextCheckIn: TradeCheckIn = {
    userId: input.userId,
    checkedInAt: now,
    ...(input.note?.trim() ? { note: input.note.trim() } : {}),
    ...(typeof input.latitude === "number" ? { latitude: input.latitude } : {}),
    ...(typeof input.longitude === "number"
      ? { longitude: input.longitude }
      : {}),
  };

  const updatedCheckIns: Record<string, TradeCheckIn> = {
    ...trade.checkIns,
    [input.userId]: nextCheckIn,
  };

  const allCheckedIn = trade.participantIds.every((id) =>
    Boolean(updatedCheckIns[id])
  );
  const isCompleted = allCheckedIn || Boolean(input.confirmCompletion);
  const nextStatus: TradeStatus = isCompleted ? "completed" : "checked_in";
  const completedAt = isCompleted ? now : undefined;

  const updates: Record<string, unknown> = {
    checkIns: updatedCheckIns,
    status: nextStatus,
    updatedAt: now,
    ...(completedAt ? { completedAt } : {}),
  };

  await updateDoc(doc(db, TRADES_COLLECTION, trade.id), updates);

  return {
    ...trade,
    checkIns: updatedCheckIns,
    status: nextStatus,
    updatedAt: now,
    ...(completedAt ? { completedAt } : {}),
  };
}

export async function cancelTrade(
  tradeId: string,
  userId: string
): Promise<Trade> {
  const trade = await getTradeById(tradeId);
  if (!trade) {
    throw new TradeValidationError("Troca não encontrada.");
  }
  if (!trade.participantIds.includes(userId)) {
    throw new TradeValidationError("Você não participa desta troca.");
  }
  if (trade.status === "completed") {
    throw new TradeValidationError(
      "Não é possível cancelar uma troca já concluída."
    );
  }

  const now = new Date().toISOString();
  await updateDoc(doc(db, TRADES_COLLECTION, trade.id), {
    status: "cancelled",
    updatedAt: now,
  });

  return {
    ...trade,
    status: "cancelled",
    updatedAt: now,
  };
}

export function validateReviewInput(
  input: Pick<SubmitTradeReviewInput, "rating" | "comment" | "bookCondition">
): void {
  if (
    !Number.isInteger(input.rating) ||
    input.rating < 1 ||
    input.rating > 5
  ) {
    throw new ReviewValidationError("Selecione uma nota de 1 a 5 estrelas.");
  }
  if (input.comment.trim().length > MAX_REVIEW_COMMENT_LENGTH) {
    throw new ReviewValidationError(
      `O comentário deve ter no máximo ${MAX_REVIEW_COMMENT_LENGTH} caracteres.`
    );
  }
  if (
    input.bookCondition !== "as_described" &&
    input.bookCondition !== "better_than_expected" &&
    input.bookCondition !== "below_expected"
  ) {
    throw new ReviewValidationError("Selecione o estado do livro recebido.");
  }
}

export async function submitTradeReview(
  input: SubmitTradeReviewInput
): Promise<TradeReview> {
  validateReviewInput(input);
  if (!input.tradeId || !input.reviewerId) {
    throw new ReviewValidationError("Dados da avaliação incompletos.");
  }

  const trade = await getTradeById(input.tradeId);
  if (!trade) {
    throw new ReviewValidationError("Troca não encontrada.");
  }
  if (!trade.participantIds.includes(input.reviewerId)) {
    throw new ReviewValidationError("Você não participa desta troca.");
  }
  if (trade.status !== "completed") {
    throw new ReviewValidationError(
      "A avaliação só fica disponível após a conclusão da troca."
    );
  }

  const reviewId = `${trade.id}_${input.reviewerId}`;
  const reviewRef = doc(db, REVIEWS_COLLECTION, reviewId);
  const existing = await getDoc(reviewRef);
  if (existing.exists()) {
    throw new ReviewValidationError("Você já avaliou esta troca.");
  }

  const partner = getTradePartner(trade, input.reviewerId);
  const payload = {
    tradeId: trade.id,
    reviewerId: input.reviewerId,
    reviewerName: input.reviewerName.trim() || "Leitor(a)",
    revieweeId: partner.id,
    rating: input.rating,
    tags: Array.from(new Set(input.tags.filter((tag) => tag.trim().length > 0))),
    bookCondition: input.bookCondition,
    comment: input.comment.trim(),
    createdAt: new Date().toISOString(),
  };

  await setDoc(reviewRef, payload);
  return { id: reviewId, ...payload };
}

export async function getTradeReviews(tradeId: string): Promise<TradeReview[]> {
  const q = query(
    collection(db, REVIEWS_COLLECTION),
    where("tradeId", "==", tradeId)
  );
  const snapshot = await getDocs(q);
  const reviews = snapshot.docs.map((d) =>
    toTradeReview(d.id, d.data() as Record<string, unknown>)
  );
  reviews.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  return reviews;
}

export async function getUserReviews(uid: string): Promise<TradeReview[]> {
  const q = query(
    collection(db, REVIEWS_COLLECTION),
    where("revieweeId", "==", uid)
  );
  const snapshot = await getDocs(q);
  const reviews = snapshot.docs.map((d) =>
    toTradeReview(d.id, d.data() as Record<string, unknown>)
  );
  reviews.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  return reviews;
}

export async function getReviewerReviews(uid: string): Promise<TradeReview[]> {
  const q = query(
    collection(db, REVIEWS_COLLECTION),
    where("reviewerId", "==", uid)
  );
  const snapshot = await getDocs(q);
  return snapshot.docs.map((d) =>
    toTradeReview(d.id, d.data() as Record<string, unknown>)
  );
}

export function calculateReputationSummary(
  reviews: Pick<TradeReview, "rating">[]
): ReputationSummary {
  const valid = reviews.filter(
    (review) =>
      typeof review.rating === "number" &&
      review.rating >= 1 &&
      review.rating <= 5
  );
  if (valid.length === 0) {
    return { average: 0, count: 0 };
  }
  const sum = valid.reduce((total, review) => total + review.rating, 0);
  return {
    average: Math.round((sum / valid.length) * 10) / 10,
    count: valid.length,
  };
}
