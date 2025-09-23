package models

import "time"

type Booking struct {
	ID             string        `json:"id" db:"id"`
	TenantID       string        `json:"tenant_id" db:"tenant_id"`
	ClientID       string        `json:"client_id" db:"client_id"`
	MasterID       string        `json:"master_id" db:"master_id"`
	ServiceID      string        `json:"service_id" db:"service_id"`
	BookingDate    time.Time     `json:"booking_date" db:"booking_date"`
	StartTime      string        `json:"start_time" db:"start_time"`
	EndTime        string        `json:"end_time" db:"end_time"`
	Duration       int           `json:"duration" db:"duration"`
	Status         BookingStatus `json:"status" db:"status"`
	Price          float64       `json:"price" db:"price"`
	DiscountAmount float64       `json:"discount_amount" db:"discount_amount"`
	FinalPrice     float64       `json:"final_price" db:"final_price"`
	Notes          string        `json:"notes" db:"notes"`
	ClientNotes    string        `json:"client_notes" db:"client_notes"`
	MasterNotes    string        `json:"master_notes" db:"master_notes"`
	CreatedAt      time.Time     `json:"created_at" db:"created_at"`
	UpdatedAt      time.Time     `json:"updated_at" db:"updated_at"`
}

type BookingStatus string

const (
	BookingStatusPending   BookingStatus = "pending"
	BookingStatusConfirmed BookingStatus = "confirmed"
	BookingStatusCompleted BookingStatus = "completed"
	BookingStatusCancelled BookingStatus = "cancelled"
	BookingStatusNoShow    BookingStatus = "no_show"
)

type AvailabilitySlot struct {
	MasterID    string    `json:"master_id"`
	MasterName  string    `json:"master_name"`
	ServiceID   string    `json:"service_id"`
	ServiceName string    `json:"service_name"`
	Date        time.Time `json:"date"`
	StartTime   string    `json:"start_time"`
	EndTime     string    `json:"end_time"`
	IsAvailable bool      `json:"is_available"`
	Price       float64   `json:"price"`
}

type AvailabilityParams struct {
	Date          time.Time     `json:"date"`
	DateRange     *DateRange    `json:"date_range,omitempty"`
	MasterIDs     []string      `json:"master_ids,omitempty"`
	ServiceIDs    []string      `json:"service_ids,omitempty"`
	CategoryID    string        `json:"category_id,omitempty"`
	TimeSlots     []string      `json:"time_slots,omitempty"`
	Duration      *DurationRange `json:"duration,omitempty"`
	PriceRange    *PriceRange   `json:"price_range,omitempty"`
	AvailableOnly bool          `json:"available_only"`
}

type DateRange struct {
	Start time.Time `json:"start"`
	End   time.Time `json:"end"`
}

type DurationRange struct {
	Min int `json:"min"`
	Max int `json:"max"`
}

type PriceRange struct {
	Min float64 `json:"min"`
	Max float64 `json:"max"`
}

type CreateBookingData struct {
	ClientID    string    `json:"client_id" validate:"required"`
	MasterID    string    `json:"master_id" validate:"required"`
	ServiceID   string    `json:"service_id" validate:"required"`
	BookingDate time.Time `json:"booking_date" validate:"required"`
	StartTime   string    `json:"start_time" validate:"required"`
	Duration    int       `json:"duration" validate:"required,min=15"`
	Notes       string    `json:"notes,omitempty"`
	DiscountID  string    `json:"discount_id,omitempty"`
}

type UpdateBookingData struct {
	NewDate time.Time `json:"new_date,omitempty"`
	NewTime string    `json:"new_time,omitempty"`
	Notes   string    `json:"notes,omitempty"`
}

type BookingSearchParams struct {
	TenantID  string        `json:"tenant_id" validate:"required"`
	ClientID  string        `json:"client_id,omitempty"`
	MasterID  string        `json:"master_id,omitempty"`
	ServiceID string        `json:"service_id,omitempty"`
	DateRange *DateRange    `json:"date_range,omitempty"`
	Status    BookingStatus `json:"status,omitempty"`
	Page      int           `json:"page,omitempty"`
	PageSize  int           `json:"page_size,omitempty"`
}

type BookingSearchResult struct {
	Bookings []Booking `json:"bookings"`
	Pagination
}

type Pagination struct {
	Total       int64 `json:"total"`
	Page        int   `json:"page"`
	PageSize    int   `json:"page_size"`
	TotalPages  int   `json:"total_pages"`
	HasNext     bool  `json:"has_next"`
	HasPrevious bool  `json:"has_previous"`
}
