// services/booking-service/main.go
package main

import (
	"context"
	"database/sql"
	"encoding/json"
	"fmt"
	"log"
	"net"
	"net/http"
	"os"
	"time"

	"github.com/gin-gonic/gin"
	"github.com/go-redis/redis/v8"
	"github.com/jackc/pgx/v5/pgxpool"
	"github.com/joho/godotenv"
	"google.golang.org/grpc"
	"google.golang.org/grpc/credentials/insecure"
)

// Config holds application configuration
type Config struct {
	HTTPPort     string
	GRPCPort     string
	DatabaseURL  string
	RedisURL     string
	MasterGRPCHost string
}

// BookingService represents the booking service
type BookingService struct {
	config       *Config
	db           *pgxpool.Pool
	redisClient  *redis.Client
	router       *gin.Engine
	masterClient MasterServiceClient // gRPC client for Master service
}

// Booking models
type Booking struct {
	ID             string    `json:"id"`
	TenantID       string    `json:"tenant_id"`
	ClientID       string    `json:"client_id"`
	MasterID       string    `json:"master_id"`
	ServiceID      string    `json:"service_id"`
	BookingDate    time.Time `json:"booking_date"`
	StartTime      string    `json:"start_time"`
	EndTime        string    `json:"end_time"`
	Duration       int       `json:"duration"`
	Status         string    `json:"status"`
	Price          float64   `json:"price"`
	DiscountAmount float64   `json:"discount_amount"`
	FinalPrice     float64   `json:"final_price"`
	Notes          string    `json:"notes"`
	ClientNotes    string    `json:"client_notes"`
	MasterNotes    string    `json:"master_notes"`
	CreatedAt      time.Time `json:"created_at"`
	UpdatedAt      time.Time `json:"updated_at"`
}

type BookingFilters struct {
	Date          *time.Time   `json:"date"`
	DateRange     *DateRange   `json:"date_range"`
	MasterIDs     []string     `json:"master_ids"`
	ServiceIDs    []string     `json:"service_ids"`
	CategoryID    string       `json:"category_id"`
	TimeSlots     []string     `json:"time_slots"`
	Duration      *DurationRange `json:"duration"`
	PriceRange    *PriceRange  `json:"price_range"`
	AvailableOnly bool         `json:"available_only"`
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

type AvailabilitySlot struct {
	Date        time.Time `json:"date"`
	StartTime   string    `json:"start_time"`
	EndTime     string    `json:"end_time"`
	IsAvailable bool      `json:"is_available"`
	MasterID    string    `json:"master_id"`
	MasterName  string    `json:"master_name"`
	ServiceID   string    `json:"service_id"`
	ServiceName string    `json:"service_name"`
	Price       float64   `json:"price"`
}

type CreateBookingRequest struct {
	ClientID    string    `json:"client_id" binding:"required"`
	MasterID    string    `json:"master_id" binding:"required"`
	ServiceID   string    `json:"service_id" binding:"required"`
	BookingDate time.Time `json:"booking_date" binding:"required"`
	StartTime   string    `json:"start_time" binding:"required"`
	Duration    int       `json:"duration"`
	Notes       string    `json:"notes"`
	DiscountID  string    `json:"discount_id"`
}

type UpdateBookingRequest struct {
	BookingDate *time.Time `json:"booking_date"`
	StartTime   *string    `json:"start_time"`
	Notes       *string    `json:"notes"`
}

type RescheduleRequest struct {
	NewDate   time.Time `json:"new_date" binding:"required"`
	NewTime   string    `json:"new_time" binding:"required"`
	Reason    string    `json:"reason"`
}

type CancelRequest struct {
	Reason string `json:"reason"`
}

// Placeholder for gRPC client interface
type MasterServiceClient interface {
	GetMasterAvailability(ctx context.Context, masterID, serviceID string, startDate, endDate time.Time) ([]AvailabilitySlot, error)
	CheckMasterSchedule(ctx context.Context, masterID string, date time.Time, startTime string, duration int) (bool, error)
}

// LoadConfig loads configuration from environment
func LoadConfig() *Config {
	_ = godotenv.Load()

	return &Config{
		HTTPPort:       os.Getenv("HTTP_PORT"),
		GRPCPort:       os.Getenv("GRPC_PORT"),
		DatabaseURL:    os.Getenv("DATABASE_URL"),
		RedisURL:       os.Getenv("REDIS_URL"),
		MasterGRPCHost: os.Getenv("MASTER_GRPC_HOST"),
	}
}

// NewBookingService creates a new booking service instance
func NewBookingService(config *Config) *BookingService {
	return &BookingService{
		config: config,
		router: gin.New(),
	}
}

// InitializeDatabase initializes database connection pool
func (s *BookingService) InitializeDatabase() error {
	ctx := context.Background()
	
	pool, err := pgxpool.New(ctx, s.config.DatabaseURL)
	if err != nil {
		return fmt.Errorf("failed to create database pool: %w", err)
	}
	
	if err := pool.Ping(ctx); err != nil {
		return fmt.Errorf("failed to ping database: %w", err)
	}
	
	s.db = pool
	log.Println("✅ Connected to PostgreSQL")
	return nil
}

// InitializeRedis initializes Redis connection
func (s *BookingService) InitializeRedis() error {
	opt, err := redis.ParseURL(s.config.RedisURL)
	if err != nil {
		return fmt.Errorf("failed to parse Redis URL: %w", err)
	}
	
	s.redisClient = redis.NewClient(opt)
	ctx := context.Background()
	
	if err := s.redisClient.Ping(ctx).Err(); err != nil {
		return fmt.Errorf("failed to connect to Redis: %w", err)
	}
	
	log.Println("✅ Connected to Redis")
	return nil
}

// InitializeGRPCClient initializes gRPC client for Master service
func (s *BookingService) InitializeGRPCClient() error {
	// TODO: Implement actual gRPC client initialization
	log.Printf("Would connect to Master service at %s", s.config.MasterGRPCHost)
	return nil
}

// SetupRoutes sets up HTTP routes
func (s *BookingService) SetupRoutes() {
	s.router.Use(gin.Recovery())
	s.router.Use(gin.Logger())
	
	// Health check
	s.router.GET("/health", s.HealthCheck)
	
	// Booking endpoints
	s.router.GET("/bookings/availability", s.GetAvailability)
	s.router.GET("/bookings/search", s.SearchBookings)
	s.router.GET("/bookings/calendar", s.GetCalendarView)
	s.router.POST("/bookings", s.CreateBooking)
	s.router.GET("/bookings", s.GetBookings)
	s.router.GET("/bookings/:id", s.GetBooking)
	s.router.PUT("/bookings/:id", s.UpdateBooking)
	s.router.DELETE("/bookings/:id", s.CancelBooking)
	s.router.POST("/bookings/:id/confirm", s.ConfirmBooking)
	s.router.POST("/bookings/:id/reschedule", s.RescheduleBooking)
	s.router.POST("/bookings/:id/complete", s.CompleteBooking)
	s.router.POST("/bookings/:id/no-show", s.MarkNoShow)
	
	// Analytics endpoints
	s.router.GET("/bookings/stats", s.GetBookingStats)
	s.router.GET("/bookings/occupancy", s.GetOccupancyRate)
}

// HealthCheck returns service health status
func (s *BookingService) HealthCheck(c *gin.Context) {
	status := "healthy"
	
	// Check database
	if err := s.db.Ping(context.Background()); err != nil {
		status = "unhealthy"
	}
	
	// Check Redis
	if err := s.redisClient.Ping(context.Background()).Err(); err != nil {
		status = "unhealthy"
	}
	
	c.JSON(http.StatusOK, gin.H{
		"status":    status,
		"service":   "booking-service",
		"timestamp": time.Now().Format(time.RFC3339),
	})
}

// GetAvailability returns available booking slots based on filters
func (s *BookingService) GetAvailability(c *gin.Context) {
	var filters BookingFilters
	
	// Parse query parameters into filters
	// TODO: Implement query parameter parsing
	
	// Get availability from database and Master service
	availability, err := s.calculateAvailability(c.Request.Context(), filters)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to calculate availability"})
		return
	}
	
	c.JSON(http.StatusOK, availability)
}

// SearchBookings searches bookings with complex filters
func (s *BookingService) SearchBookings(c *gin.Context) {
	// TODO: Implement complex booking search
	// 1. Parse filters from query parameters
	// 2. Build dynamic SQL query
	// 3. Execute query with pagination
	// 4. Return results
	
	c.JSON(http.StatusOK, gin.H{"todo": "Implement booking search"})
}

// GetCalendarView returns calendar view of bookings
func (s *BookingService) GetCalendarView(c *gin.Context) {
	month := c.Query("month")
	view := c.Query("view") // "master" or "service"
	id := c.Query("id") // master_id or service_id
	
	// TODO: Implement calendar view generation
	// 1. Get all bookings for the month
	// 2. Group by date
	// 3. Calculate availability for each day
	
	c.JSON(http.StatusOK, gin.H{
		"month": month,
		"view":  view,
		"id":    id,
		"todo":  "Implement calendar view",
	})
}

// CreateBooking creates a new booking
func (s *BookingService) CreateBooking(c *gin.Context) {
	var req CreateBookingRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}
	
	// TODO: Implement booking creation logic
	// 1. Validate availability with Master service
	// 2. Check for conflicts
	// 3. Calculate pricing
	// 4. Apply discounts if any
	// 5. Create booking in database
	// 6. Send confirmation notification
	// 7. Update cache
	
	booking := &Booking{
		ID:          generateUUID(),
		ClientID:    req.ClientID,
		MasterID:    req.MasterID,
		ServiceID:   req.ServiceID,
		BookingDate: req.BookingDate,
		StartTime:   req.StartTime,
		Duration:    req.Duration,
		Status:      "pending",
		CreatedAt:   time.Now(),
		UpdatedAt:   time.Now(),
	}
	
	c.JSON(http.StatusCreated, booking)
}

// GetBookings returns list of bookings
func (s *BookingService) GetBookings(c *gin.Context) {
	// Parse filters
	tenantID := c.Query("tenant_id")
	clientID := c.Query("client_id")
	masterID := c.Query("master_id")
	status := c.Query("status")
	
	// TODO: Implement booking list query
	// 1. Build query based on filters
	// 2. Apply pagination
	// 3. Return results
	
	c.JSON(http.StatusOK, gin.H{
		"bookings": []Booking{},
		"total":    0,
		"page":     1,
		"size":     20,
	})
}

// GetBooking returns booking details
func (s *BookingService) GetBooking(c *gin.Context) {
	bookingID := c.Param("id")
	
	// TODO: Implement get booking by ID
	// 1. Query database
	// 2. Check permissions
	// 3. Return booking details
	
	c.JSON(http.StatusOK, gin.H{
		"id":   bookingID,
		"todo": "Implement get booking",
	})
}

// UpdateBooking updates booking details
func (s *BookingService) UpdateBooking(c *gin.Context) {
	bookingID := c.Param("id")
	
	var req UpdateBookingRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}
	
	// TODO: Implement booking update
	// 1. Validate changes
	// 2. Check permissions
	// 3. Update database
	// 4. Send notification if needed
	
	c.JSON(http.StatusOK, gin.H{
		"id":   bookingID,
		"todo": "Implement update booking",
	})
}

// CancelBooking cancels a booking
func (s *BookingService) CancelBooking(c *gin.Context) {
	bookingID := c.Param("id")
	
	var req CancelRequest
	_ = c.ShouldBindJSON(&req)
	
	// TODO: Implement booking cancellation
	// 1. Check cancellation policy
	// 2. Update booking status
	// 3. Process refund if applicable
	// 4. Send cancellation notifications
	// 5. Update availability
	
	c.JSON(http.StatusOK, gin.H{
		"id":      bookingID,
		"status":  "cancelled",
		"reason":  req.Reason,
	})
}

// ConfirmBooking confirms a pending booking
func (s *BookingService) ConfirmBooking(c *gin.Context) {
	bookingID := c.Param("id")
	
	// TODO: Implement booking confirmation
	// 1. Check booking status
	// 2. Update to confirmed
	// 3. Send confirmation notification
	
	c.JSON(http.StatusOK, gin.H{
		"id":     bookingID,
		"status": "confirmed",
	})
}

// RescheduleBooking reschedules a booking
func (s *BookingService) RescheduleBooking(c *gin.Context) {
	bookingID := c.Param("id")
	
	var req RescheduleRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}
	
	// TODO: Implement booking rescheduling
	// 1. Check new slot availability
	// 2. Update booking date/time
	// 3. Send reschedule notifications
	
	c.JSON(http.StatusOK, gin.H{
		"id":       bookingID,
		"new_date": req.NewDate,
		"new_time": req.NewTime,
	})
}

// CompleteBooking marks booking as completed
func (s *BookingService) CompleteBooking(c *gin.Context) {
	bookingID := c.Param("id")
	
	// TODO: Implement booking completion
	// 1. Update status to completed
	// 2. Process payment if needed
	// 3. Update analytics
	// 4. Request review from client
	
	c.JSON(http.StatusOK, gin.H{
		"id":     bookingID,
		"status": "completed",
	})
}

// MarkNoShow marks booking as no-show
func (s *BookingService) MarkNoShow(c *gin.Context) {
	bookingID := c.Param("id")
	
	// TODO: Implement no-show marking
	// 1. Update status to no_show
	// 2. Apply no-show policy
	// 3. Update client record
	
	c.JSON(http.StatusOK, gin.H{
		"id":     bookingID,
		"status": "no_show",
	})
}

// GetBookingStats returns booking statistics
func (s *BookingService) GetBookingStats(c *gin.Context) {
	tenantID := c.Query("tenant_id")
	startDate := c.Query("start_date")
	endDate := c.Query("end_date")
	
	// TODO: Implement booking statistics
	// 1. Total bookings
	// 2. Completed vs cancelled
	// 3. Revenue
	// 4. Popular services/masters
	
	c.JSON(http.StatusOK, gin.H{
		"tenant_id":        tenantID,
		"period":           fmt.Sprintf("%s to %s", startDate, endDate),
		"total_bookings":   0,
		"completed":        0,
		"cancelled":        0,
		"no_shows":         0,
		"total_revenue":    0.0,
		"average_booking":  0.0,
	})
}

// GetOccupancyRate returns occupancy rate
func (s *BookingService) GetOccupancyRate(c *gin.Context) {
	masterID := c.Query("master_id")
	period := c.Query("period") // "day", "week", "month"
	
	// TODO: Calculate occupancy rate
	// 1. Get total available hours
	// 2. Get booked hours
	// 3. Calculate percentage
	
	c.JSON(http.StatusOK, gin.H{
		"master_id":     masterID,
		"period":        period,
		"occupancy_rate": 0.0,
	})
}

// Helper functions

func (s *BookingService) calculateAvailability(ctx context.Context, filters BookingFilters) ([]AvailabilitySlot, error) {
	// TODO: Implement complex availability calculation
	// 1. Get master schedules
	// 2. Get existing bookings
	// 3. Get unavailability periods
	// 4. Calculate available slots
	// 5. Filter based on service duration
	// 6. Apply filters (price, time, etc.)
	
	return []AvailabilitySlot{}, nil
}

func (s *BookingService) checkConflicts(ctx context.Context, masterID string, date time.Time, startTime string, duration int) (bool, error) {
	// TODO: Check for booking conflicts
	query := `
		SELECT COUNT(*) 
		FROM bookings 
		WHERE master_id = $1 
			AND booking_date = $2 
			AND status NOT IN ('cancelled', 'no_show')
			AND (
				(start_time <= $3 AND end_time > $3) OR
				(start_time < $4 AND end_time >= $4) OR
				(start_time >= $3 AND end_time <= $4)
			)
	`
	
	var count int
	err := s.db.QueryRow(ctx, query, masterID, date, startTime, calculateEndTime(startTime, duration)).Scan(&count)
	if err != nil {
		return false, err
	}
	
	return count > 0, nil
}

func calculateEndTime(startTime string, duration int) string {
	// TODO: Calculate end time based on start time and duration
	return startTime
}

func generateUUID() string {
	// TODO: Implement proper UUID generation
	return fmt.Sprintf("booking_%d", time.Now().UnixNano())
}

// StartGRPCServer starts the gRPC server
func (s *BookingService) StartGRPCServer() error {
	lis, err := net.Listen("tcp", ":"+s.config.GRPCPort)
	if err != nil {
		return fmt.Errorf("failed to listen: %w", err)
	}
	
	grpcServer := grpc.NewServer()
	// TODO: Register BookingService gRPC implementation
	// pb.RegisterBookingServiceServer(grpcServer, s)
	
	log.Printf("📡 gRPC server listening on port %s", s.config.GRPCPort)
	
	go func() {
		if err := grpcServer.Serve(lis); err != nil {
			log.Fatalf("Failed to serve gRPC: %v", err)
		}
	}()
	
	return nil
}

// Run starts the HTTP server
func (s *BookingService) Run() error {
	// Start gRPC server
	if err := s.StartGRPCServer(); err != nil {
		return err
	}
	
	// Start HTTP server
	addr := ":" + s.config.HTTPPort
	log.Printf("🚀 Booking Service running on port %s", s.config.HTTPPort)
	return s.router.Run(addr)
}

func main() {
	// Load configuration
	config := LoadConfig()
	
	// Create service
	service := NewBookingService(config)
	
	// Initialize database
	if err := service.InitializeDatabase(); err != nil {
		log.Fatalf("Failed to initialize database: %v", err)
	}
	defer service.db.Close()
	
	// Initialize Redis
	if err := service.InitializeRedis(); err != nil {
		log.Printf("Warning: Redis initialization failed: %v", err)
	}
	
	// Initialize gRPC client
	if err := service.InitializeGRPCClient(); err != nil {
		log.Printf("Warning: gRPC client initialization failed: %v", err)
	}
	
	// Setup routes
	service.SetupRoutes()
	
	// Run service
	if err := service.Run(); err != nil {
		log.Fatalf("Service failed to start: %v", err)
	}
}