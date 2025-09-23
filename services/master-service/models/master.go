package models

import "time"

type Master struct {
	ID              string    `json:"id" db:"id"`
	UserID          string    `json:"user_id" db:"user_id"`
	TenantID        string    `json:"tenant_id" db:"tenant_id"`
	DisplayName     string    `json:"display_name" db:"display_name"`
	Bio             string    `json:"bio" db:"bio"`
	Specialization  string    `json:"specialization" db:"specialization"`
	YearsExperience int       `json:"years_experience" db:"years_experience"`
	Rating          float64   `json:"rating" db:"rating"`
	TotalReviews    int       `json:"total_reviews" db:"total_reviews"`
	InstagramURL    string    `json:"instagram_url" db:"instagram_url"`
	PortfolioURLs   []string  `json:"portfolio_urls" db:"portfolio_urls"`
	IsActive        bool      `json:"is_active" db:"is_active"`
	IsVisible       bool      `json:"is_visible" db:"is_visible"`
	CommissionRate  float64   `json:"commission_rate" db:"commission_rate"`
	CreatedAt       time.Time `json:"created_at" db:"created_at"`
	UpdatedAt       time.Time `json:"updated_at" db:"updated_at"`
}

type MasterService struct {
	ID               string          `json:"id" db:"id"`
	MasterID         string          `json:"master_id" db:"master_id"`
	ServiceID        string          `json:"service_id" db:"service_id"`
	ServiceName      LocalizedString `json:"service_name"`
	IsActive         bool            `json:"is_active" db:"is_active"`
	CustomPrice      float64         `json:"custom_price" db:"custom_price"`
	CustomDuration   int             `json:"custom_duration" db:"custom_duration"`
	ExperienceLevel  string          `json:"experience_level" db:"experience_level"`
	PortfolioImages  []string        `json:"portfolio_images" db:"portfolio_images"`
	CreatedAt        time.Time       `json:"created_at" db:"created_at"`
	UpdatedAt        time.Time       `json:"updated_at" db:"updated_at"`
}

type LocalizedString struct {
	KK string `json:"kk"`
	RU string `json:"ru"`
	EN string `json:"en"`
}

type MasterAvailabilityParams struct {
	MasterID   string    `json:"master_id" validate:"required"`
	ServiceID  string    `json:"service_id" validate:"required"`
	StartDate  time.Time `json:"start_date" validate:"required"`
	EndDate    time.Time `json:"end_date" validate:"required"`
	Duration   int       `json:"duration" validate:"required,min=15"`
}

type MasterAvailabilityResponse struct {
	MasterID       string        `json:"master_id"`
	MasterName     string        `json:"master_name"`
	ServiceID      string        `json:"service_id"`
	ServiceName    string        `json:"service_name"`
	AvailableSlots []TimeSlot    `json:"available_slots"`
}

type TimeSlot struct {
	Date        time.Time `json:"date"`
	StartTime   string    `json:"start_time"`
	EndTime     string    `json:"end_time"`
	IsAvailable bool      `json:"is_available"`
}

type ServiceAssignment struct {
	ServiceID       string   `json:"service_id" validate:"required"`
	CustomPrice     float64  `json:"custom_price,omitempty"`
	CustomDuration  int      `json:"custom_duration,omitempty"`
	ExperienceLevel string   `json:"experience_level,omitempty"`
	PortfolioImages []string `json:"portfolio_images,omitempty"`
}

type PermissionRequest struct {
	ID            string    `json:"id" db:"id"`
	MasterID      string    `json:"master_id" db:"master_id"`
	Permission    string    `json:"permission" db:"permission"`
	RequestReason string    `json:"request_reason" db:"request_reason"`
	Status        string    `json:"status" db:"status"`
	RequestedAt   time.Time `json:"requested_at" db:"requested_at"`
	ReviewedAt    *time.Time `json:"reviewed_at" db:"reviewed_at"`
	ReviewedBy    *string   `json:"reviewed_by" db:"reviewed_by"`
	ReviewNotes   *string   `json:"review_notes" db:"review_notes"`
}

type PermissionCheck struct {
	MasterID   string     `json:"master_id" validate:"required"`
	Permission string     `json:"permission" validate:"required"`
	HasPermission bool    `json:"has_permission"`
	GrantedBy  string     `json:"granted_by,omitempty"`
	GrantedAt  *time.Time `json:"granted_at,omitempty"`
	ExpiresAt  *time.Time `json:"expires_at,omitempty"`
}

type DaySchedule struct {
	DayOfWeek  int    `json:"day_of_week"`
	StartTime  string `json:"start_time"`
	EndTime    string `json:"end_time"`
	IsWorking  bool   `json:"is_working"`
	BreakStart string `json:"break_start,omitempty"`
	BreakEnd   string `json:"break_end,omitempty"`
}
