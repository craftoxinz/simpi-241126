export type BookingStatusValue =
    | 'pending'
    | 'accepted'
    | 'active'
    | 'returned'
    | 'cancelled'
    | 'cancel_requested'
    | 'rejected'
    | 'expired';

export type BookingPaymentStatusValue = 'unsettled' | 'settled';

export type DownPaymentStatusValue =
    | 'unpaid'
    | 'pending_verification'
    | 'confirmed'
    | 'refunded'
    | 'forfeited';

export type CancellationRequestStatusValue =
    | 'pending'
    | 'approved'
    | 'rejected';

export interface CheckoutPreviewItem {
    equipment_id: number;
    slug: string | null;
    name: string;
    category_name: string | null;
    primary_photo_url: string | null;
    price_per_day: number;
    requested_quantity: number;
    available_quantity: number;
    is_active: boolean;
    line_total: number;
    issue: string | null;
}

export interface CheckoutPreviewResponse {
    start_date: string;
    end_date: string;
    duration_days: number;
    items: CheckoutPreviewItem[];
    daily_rate_total: number;
    total_price: number;
    down_payment_amount: number;
    remaining_balance: number;
    expires_at_estimate: string;
    can_checkout: boolean;
}

export interface CustomerBookingSummary {
    id: number;
    invoice_no: string;
    start_date: string;
    end_date: string;
    duration_days: number;
    total_price: number;
    status: BookingStatusValue;
    status_label: string;
    payment_status: BookingPaymentStatusValue;
    payment_status_label: string;
    expires_at: string;
    created_at: string | null;
    items_count: number;
    total_units: number;
    first_item_name: string;
    first_item_photo_url: string | null;
    down_payment: {
        amount: number;
        status: DownPaymentStatusValue;
        status_label: string;
        has_proof: boolean;
    } | null;
    needs_down_payment_upload: boolean;
}

export interface CustomerBookingItemReview {
    id: number;
    rating: number;
    comment: string | null;
    created_at: string | null;
}

export interface CustomerBookingItemDetail {
    id: number;
    equipment_id: number;
    slug: string;
    name: string;
    category_name: string | null;
    primary_photo_url: string | null;
    quantity: number;
    unit_price: number;
    subtotal: number;
    can_review: boolean;
    review: CustomerBookingItemReview | null;
}

export interface CustomerDownPaymentDetail {
    id: number;
    amount: number;
    status: DownPaymentStatusValue;
    status_label: string;
    proof_url: string | null;
    is_pdf_proof: boolean;
    proof_uploaded_at: string | null;
    confirmed_at: string | null;
    refunded_at: string | null;
}

export interface CustomerCancellationRequestDetail {
    id: number;
    reason: string;
    previous_status: BookingStatusValue;
    previous_status_label: string;
    status: CancellationRequestStatusValue;
    status_label: string;
    decision_note: string | null;
    decided_at: string | null;
    created_at: string | null;
}

export interface CustomerBookingChargeDetail {
    id: number;
    type: string;
    type_label: string;
    amount: number;
    description: string | null;
    unit_code: string | null;
    is_paid: boolean;
    paid_at: string | null;
}

export interface CustomerBookingDetail {
    id: number;
    invoice_no: string;
    start_date: string;
    end_date: string;
    duration_days: number;
    total_price: number;
    remaining_balance: number;
    charges_total: number;
    charges: CustomerBookingChargeDetail[];
    status: BookingStatusValue;
    status_label: string;
    payment_status: BookingPaymentStatusValue;
    payment_status_label: string;
    expires_at: string;
    is_expired: boolean;
    created_at: string | null;
    decided_at: string | null;
    rejection_reason: string | null;
    handed_over_at: string | null;
    returned_at: string | null;
    settled_at: string | null;
    notes: string | null;
    self_cancel_deadline: string | null;
    customer: {
        name: string;
        email: string;
        phone_number: string | null;
    };
    items: CustomerBookingItemDetail[];
    down_payment: CustomerDownPaymentDetail | null;
    latest_cancellation_request: CustomerCancellationRequestDetail | null;
}

export interface BookingCapabilities {
    can_upload_down_payment_proof: boolean;
    can_self_cancel: boolean;
    can_request_cancellation: boolean;
}

export interface RentalConfigProps {
    store: {
        name: string;
        address: string;
        operating_hours: string;
        whatsapp: string;
    };
    payment: {
        bank_name: string;
        account_number: string;
        account_holder: string;
        instructions: string;
    };
}
