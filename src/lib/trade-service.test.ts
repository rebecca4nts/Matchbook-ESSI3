import { beforeEach, describe, expect, it, vi } from "vitest";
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
import {
  calculateReputationSummary,
  cancelTrade,
  createTrade,
  generateCheckInCode,
  getTradePartner,
  getUserTrades,
  MAX_REVIEW_COMMENT_LENGTH,
  performTradeCheckIn,
  ReviewValidationError,
  submitTradeReview,
  TradeValidationError,
  validateReviewInput,
} from "./trade-service";
import type { Trade } from "./types";

vi.mock("firebase/firestore", () => ({
  addDoc: vi.fn(),
  collection: vi.fn(),
  doc: vi.fn(),
  getDoc: vi.fn(),
  getDocs: vi.fn(),
  query: vi.fn(),
  setDoc: vi.fn(),
  updateDoc: vi.fn(),
  where: vi.fn(),
}));

vi.mock("./firebase", () => ({
  db: {},
}));

const mockedAddDoc = vi.mocked(addDoc);
const mockedCollection = vi.mocked(collection);
const mockedDoc = vi.mocked(doc);
const mockedGetDoc = vi.mocked(getDoc);
const mockedGetDocs = vi.mocked(getDocs);
const mockedQuery = vi.mocked(query);
const mockedSetDoc = vi.mocked(setDoc);
const mockedUpdateDoc = vi.mocked(updateDoc);
const mockedWhere = vi.mocked(where);

function makeTradeData(overrides: Partial<Trade> = {}): Record<string, unknown> {
  return {
    participantIds: ["user-a", "user-b"],
    requesterId: "user-a",
    requesterName: "Ana",
    partnerId: "user-b",
    partnerName: "Bruno",
    requestedBook: { id: "book-1", title: "Duna", author: "Frank Herbert" },
    offeredBook: { id: "book-2", title: "O Hobbit", author: "J.R.R. Tolkien" },
    meetingPoint: "Biblioteca Pública — Recife, PE",
    scheduledAt: "2026-12-01T15:00",
    checkInCode: "MB-7K3P",
    status: "scheduled",
    checkIns: {},
    createdAt: "2026-11-30T10:00:00.000Z",
    updatedAt: "2026-11-30T10:00:00.000Z",
    ...overrides,
  };
}

beforeEach(() => {
  vi.clearAllMocks();
});

describe("generateCheckInCode", () => {
  it("gera código no formato MB-XXXX", () => {
    expect(generateCheckInCode()).toMatch(/^MB-[A-Z2-9]{4}$/);
  });
});

describe("createTrade", () => {
  it("cria uma troca agendada com os dois participantes", async () => {
    // @ts-expect-error valores mockados
    mockedCollection.mockReturnValue("trades-ref");
    mockedAddDoc.mockResolvedValue({ id: "trade-1" } as never);

    const trade = await createTrade({
      requesterId: "user-a",
      requesterName: "Ana",
      partnerId: "user-b",
      partnerName: "Bruno",
      requestedBook: { id: "book-1", title: "Duna", author: "Frank Herbert" },
      offeredBook: { id: "book-2", title: "O Hobbit", author: "J.R.R. Tolkien" },
      meetingPoint: "Café Literário",
      scheduledAt: "2026-12-01T15:00",
    });

    expect(mockedCollection).toHaveBeenCalledWith({}, "trades");
    expect(mockedAddDoc).toHaveBeenCalledWith(
      "trades-ref",
      expect.objectContaining({
        participantIds: ["user-a", "user-b"],
        status: "scheduled",
        meetingPoint: "Café Literário",
      })
    );
    expect(trade.id).toBe("trade-1");
    expect(trade.status).toBe("scheduled");
    expect(trade.checkInCode).toMatch(/^MB-/);
  });

  it("impede criar troca consigo mesmo ou sem ponto de encontro", async () => {
    await expect(
      createTrade({
        requesterId: "user-a",
        requesterName: "Ana",
        partnerId: "user-a",
        partnerName: "Ana",
        requestedBook: { id: "b1", title: "Duna", author: "Frank Herbert" },
        meetingPoint: "Café",
        scheduledAt: "2026-12-01T15:00",
      })
    ).rejects.toBeInstanceOf(TradeValidationError);

    await expect(
      createTrade({
        requesterId: "user-a",
        requesterName: "Ana",
        partnerId: "user-b",
        partnerName: "Bruno",
        requestedBook: { id: "b1", title: "Duna", author: "Frank Herbert" },
        meetingPoint: "   ",
        scheduledAt: "2026-12-01T15:00",
      })
    ).rejects.toBeInstanceOf(TradeValidationError);
  });
});

describe("getUserTrades", () => {
  it("consulta trocas usando array-contains e ordena por updatedAt desc", async () => {
    // @ts-expect-error valores mockados
    mockedCollection.mockReturnValue("trades-ref");
    // @ts-expect-error valores mockados
    mockedWhere.mockReturnValue("participant-filter");
    // @ts-expect-error valores mockados
    mockedQuery.mockReturnValue("query-ref");
    mockedGetDocs.mockResolvedValue({
      docs: [
        { id: "t1", data: () => makeTradeData({ updatedAt: "2026-11-29T10:00:00.000Z" }) },
        { id: "t2", data: () => makeTradeData({ updatedAt: "2026-11-30T12:00:00.000Z" }) },
      ],
    } as never);

    const trades = await getUserTrades("user-a");

    expect(mockedWhere).toHaveBeenCalledWith("participantIds", "array-contains", "user-a");
    expect(trades.map((t) => t.id)).toEqual(["t2", "t1"]);
  });
});

describe("performTradeCheckIn", () => {
  it("registra o primeiro check-in e muda status para checked_in", async () => {
    // @ts-expect-error valores mockados
    mockedDoc.mockReturnValue("trade-doc");
    mockedGetDoc.mockResolvedValue({
      exists: () => true,
      id: "trade-1",
      data: () => makeTradeData(),
    } as never);
    mockedUpdateDoc.mockResolvedValue(undefined);

    const updated = await performTradeCheckIn({
      tradeId: "trade-1",
      userId: "user-a",
      note: "Cheguei na entrada principal",
      latitude: -8.05,
      longitude: -34.9,
    });

    expect(updated.status).toBe("checked_in");
    expect(updated.checkIns["user-a"]).toMatchObject({
      userId: "user-a",
      note: "Cheguei na entrada principal",
      latitude: -8.05,
      longitude: -34.9,
    });
    expect(updated.completedAt).toBeUndefined();
    expect(mockedUpdateDoc).toHaveBeenCalledWith(
      "trade-doc",
      expect.objectContaining({ status: "checked_in" })
    );
  });

  it("conclui a troca automaticamente quando o segundo participante faz check-in", async () => {
    // @ts-expect-error valores mockados
    mockedDoc.mockReturnValue("trade-doc");
    mockedGetDoc.mockResolvedValue({
      exists: () => true,
      id: "trade-1",
      data: () =>
        makeTradeData({
          status: "checked_in",
          checkIns: {
            "user-a": { userId: "user-a", checkedInAt: "2026-11-30T14:55:00.000Z" },
          },
        }),
    } as never);
    mockedUpdateDoc.mockResolvedValue(undefined);

    const updated = await performTradeCheckIn({
      tradeId: "trade-1",
      userId: "user-b",
    });

    expect(updated.status).toBe("completed");
    expect(updated.completedAt).toBeDefined();
    expect(Object.keys(updated.checkIns)).toEqual(["user-a", "user-b"]);
  });

  it("permite concluir a troca com confirmCompletion quando o encontro ocorreu presencialmente", async () => {
    // @ts-expect-error valores mockados
    mockedDoc.mockReturnValue("trade-doc");
    mockedGetDoc.mockResolvedValue({
      exists: () => true,
      id: "trade-1",
      data: () => makeTradeData(),
    } as never);
    mockedUpdateDoc.mockResolvedValue(undefined);

    const updated = await performTradeCheckIn({
      tradeId: "trade-1",
      userId: "user-a",
      confirmCompletion: true,
    });

    expect(updated.status).toBe("completed");
    expect(updated.completedAt).toBeDefined();
  });

  it("rejeita check-in de quem não participa ou em troca cancelada", async () => {
    mockedGetDoc.mockResolvedValue({
      exists: () => true,
      id: "trade-1",
      data: () => makeTradeData(),
    } as never);

    await expect(
      performTradeCheckIn({ tradeId: "trade-1", userId: "outsider" })
    ).rejects.toThrow("não participa");

    mockedGetDoc.mockResolvedValue({
      exists: () => true,
      id: "trade-1",
      data: () => makeTradeData({ status: "cancelled" }),
    } as never);

    await expect(
      performTradeCheckIn({ tradeId: "trade-1", userId: "user-a" })
    ).rejects.toThrow("cancelada");
  });
});

describe("cancelTrade", () => {
  it("impede cancelar uma troca já concluída", async () => {
    mockedGetDoc.mockResolvedValue({
      exists: () => true,
      id: "trade-1",
      data: () => makeTradeData({ status: "completed" }),
    } as never);

    await expect(cancelTrade("trade-1", "user-a")).rejects.toThrow("concluída");
  });
});

describe("validateReviewInput", () => {
  it("valida nota entre 1 e 5 e limite de comentário", () => {
    expect(() =>
      validateReviewInput({
        rating: 5,
        bookCondition: "as_described",
        comment: "Ótima troca!",
      })
    ).not.toThrow();

    expect(() =>
      validateReviewInput({
        rating: 0,
        bookCondition: "as_described",
        comment: "",
      })
    ).toThrow(ReviewValidationError);

    expect(() =>
      validateReviewInput({
        rating: 5,
        bookCondition: "as_described",
        comment: "a".repeat(MAX_REVIEW_COMMENT_LENGTH + 1),
      })
    ).toThrow(ReviewValidationError);
  });
});

describe("submitTradeReview", () => {
  it("salva avaliação com ID determinístico para troca concluída", async () => {
    // @ts-expect-error valores mockados
    mockedDoc.mockImplementation((_db, col, id) => `${col}/${id}`);
    mockedGetDoc
      .mockResolvedValueOnce({
        exists: () => true,
        id: "trade-1",
        data: () => makeTradeData({ status: "completed", completedAt: "2026-11-30T15:10:00.000Z" }),
      } as never)
      .mockResolvedValueOnce({
        exists: () => false,
      } as never);
    mockedSetDoc.mockResolvedValue(undefined);

    const review = await submitTradeReview({
      tradeId: "trade-1",
      reviewerId: "user-a",
      reviewerName: "Ana",
      rating: 5,
      tags: ["Pontualidade", "Livro bem conservado", "Pontualidade"],
      bookCondition: "better_than_expected",
      comment: "Livro impecável e leitor super pontual.",
    });

    expect(mockedSetDoc).toHaveBeenCalledWith(
      "reviews/trade-1_user-a",
      expect.objectContaining({
        tradeId: "trade-1",
        reviewerId: "user-a",
        revieweeId: "user-b",
        rating: 5,
        tags: ["Pontualidade", "Livro bem conservado"],
        bookCondition: "better_than_expected",
      })
    );
    expect(review.id).toBe("trade-1_user-a");
  });

  it("impede avaliar troca que ainda não foi concluída", async () => {
    mockedGetDoc.mockResolvedValueOnce({
      exists: () => true,
      id: "trade-1",
      data: () => makeTradeData({ status: "checked_in" }),
    } as never);

    await expect(
      submitTradeReview({
        tradeId: "trade-1",
        reviewerId: "user-a",
        reviewerName: "Ana",
        rating: 4,
        tags: [],
        bookCondition: "as_described",
        comment: "",
      })
    ).rejects.toThrow("conclusão da troca");
  });

  it("impede avaliação duplicada pelo mesmo usuário", async () => {
    mockedGetDoc
      .mockResolvedValueOnce({
        exists: () => true,
        id: "trade-1",
        data: () => makeTradeData({ status: "completed" }),
      } as never)
      .mockResolvedValueOnce({
        exists: () => true,
      } as never);

    await expect(
      submitTradeReview({
        tradeId: "trade-1",
        reviewerId: "user-a",
        reviewerName: "Ana",
        rating: 5,
        tags: [],
        bookCondition: "as_described",
        comment: "",
      })
    ).rejects.toThrow("já avaliou");
  });
});

describe("calculateReputationSummary & getTradePartner", () => {
  it("calcula média arredondada e contagem", () => {
    expect(calculateReputationSummary([])).toEqual({ average: 0, count: 0 });
    expect(
      calculateReputationSummary([{ rating: 5 }, { rating: 4 }, { rating: 5 }])
    ).toEqual({ average: 4.7, count: 3 });
  });

  it("retorna o parceiro correto para cada participante", () => {
    const trade = { id: "t1", ...makeTradeData() } as unknown as Trade;
    expect(getTradePartner(trade, "user-a")).toEqual({ id: "user-b", name: "Bruno" });
    expect(getTradePartner(trade, "user-b")).toEqual({ id: "user-a", name: "Ana" });
  });
});
