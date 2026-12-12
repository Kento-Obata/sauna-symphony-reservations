// パブリックイベント予約(共有・定員制)の型。
// PublicEvent / PublicEventSlot は get-event edge function のレスポンス形。

export interface PublicEvent {
  id: string;
  slug: string;
  title: string;
  description: string | null;
  venue: string | null;
  price_per_person: number;
  price_note: string | null;
  max_guests_per_reservation: number;
  payment_type: "onsite" | "prepaid";
  /** 予約時に申し込める水着レンタルの単価(当日の現地払い)。null は申込を受け付けていない */
  swimsuit_rental_price?: number | null;
}

export interface PublicEventSlot {
  id: string;
  date: string;        // "YYYY-MM-DD"
  start_time: string;  // "HH:MM:SS"
  end_time: string;
  capacity: number;
  remaining: number;   // サーバ側で greatest(capacity - 予約済, 0) に丸め済み
}

// get-event-reservation edge function のレスポンス形（access_token・square_* は含まれない）
export interface EventReservationDetails {
  id: string;
  guest_name: string;
  guest_count: number;
  email: string;
  phone: string;
  status: "confirmed" | "cancelled" | "pending_payment" | "expired";
  reservation_code: string;
  total_price: number;
  payment_status: "unpaid" | "paid" | "refunded";
  payment_method: string | null;
  expires_at: string | null;
  created_at: string;
  cancelled_at: string | null;
  date: string;
  start_time: string;
  end_time: string;
  event_title: string;
  event_slug: string;
  event_venue: string | null;
  price_note: string | null;
  payment_type: "onsite" | "prepaid";
  // 男女の人数と水着レンタルの枚数(null = 未回答)。水着は当日の現地払いで、単価は予約時点のもの
  male_count?: number | null;
  female_count?: number | null;
  swimsuit_male_count?: number | null;
  swimsuit_female_count?: number | null;
  swimsuit_unit_price?: number | null;
}
