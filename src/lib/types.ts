export interface Coordinates {
  latitude: number;
  longitude: number;
}

export interface UserProfile {
  displayName: string;
  city: string;
  state: string;
  latitude?: number | null;
  longitude?: number | null;
  createdAt?: string;
}

export interface ProfileBook {
  id: string;
  title: string;
  author: string;
  type: "OFFERED" | "WISHED";
  coverUrl?: string;
}

export interface TradeBookSummary {
  id: string;
  title: string;
  author: string;
  coverUrl?: string;
}

export type TradeStatus = "scheduled" | "checked_in" | "completed" | "cancelled";

export interface TradeCheckIn {
  userId: string;
  checkedInAt: string;
  note?: string;
  latitude?: number | null;
  longitude?: number | null;
}

export interface Trade {
  id: string;
  participantIds: string[];
  requesterId: string;
  requesterName: string;
  partnerId: string;
  partnerName: string;
  requestedBook: TradeBookSummary;
  offeredBook?: TradeBookSummary | null;
  meetingPoint: string;
  scheduledAt: string;
  checkInCode: string;
  status: TradeStatus;
  checkIns: Record<string, TradeCheckIn>;
  completedAt?: string;
  createdAt: string;
  updatedAt: string;
}

export type BookConditionRating =
  | "as_described"
  | "better_than_expected"
  | "below_expected";

export interface TradeReview {
  id: string;
  tradeId: string;
  reviewerId: string;
  reviewerName: string;
  revieweeId: string;
  rating: number;
  tags: string[];
  bookCondition: BookConditionRating;
  comment: string;
  createdAt: string;
}

export interface ReputationSummary {
  average: number;
  count: number;
}
