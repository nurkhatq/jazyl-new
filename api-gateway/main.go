// api-gateway/main.go
package main

import (
	"context"
	"fmt"
	"log"
	"net/http"
	"os"
	"os/signal"
	"syscall"
	"time"

	"github.com/gin-contrib/cors"
	"github.com/gin-gonic/gin"
	"github.com/go-redis/redis/v8"
	"github.com/golang-jwt/jwt/v4"
	"github.com/joho/godotenv"
	"google.golang.org/grpc"
	"google.golang.org/grpc/credentials/insecure"
)

// Config holds application configuration
type Config struct {
	Port                 string
	JWTSecretKey        string
	RedisURL            string
	RateLimitPerMinute  int
	AuthGRPCHost        string
	MasterGRPCHost      string
	BookingGRPCHost     string
	ServiceGRPCHost     string
	TenantServiceURL    string
	UserServiceURL      string
	DiscountServiceURL  string
	CustomizationURL    string
	NotificationURL     string
	AnalyticsURL        string
}

// Gateway represents the API Gateway
type Gateway struct {
	config      *Config
	router      *gin.Engine
	redisClient *redis.Client
	grpcConns   map[string]*grpc.ClientConn
}

// JWTClaims represents JWT token claims
type JWTClaims struct {
	UserID   string `json:"user_id"`
	TenantID string `json:"tenant_id"`
	Email    string `json:"email"`
	Role     string `json:"role"`
	jwt.RegisteredClaims
}

// ErrorResponse represents API error response
type ErrorResponse struct {
	Error   string `json:"error"`
	Message string `json:"message"`
	Code    int    `json:"code"`
}

// HealthCheckResponse represents health check response
type HealthCheckResponse struct {
	Status    string            `json:"status"`
	Timestamp string            `json:"timestamp"`
	Services  map[string]string `json:"services"`
}

// LoadConfig loads configuration from environment variables
func LoadConfig() *Config {
	_ = godotenv.Load()

	return &Config{
		Port:                os.Getenv("PORT"),
		JWTSecretKey:       os.Getenv("JWT_SECRET_KEY"),
		RedisURL:           os.Getenv("REDIS_URL"),
		RateLimitPerMinute: 100, // Default, override with env
		AuthGRPCHost:       os.Getenv("AUTH_GRPC_HOST"),
		MasterGRPCHost:     os.Getenv("MASTER_GRPC_HOST"),
		BookingGRPCHost:    os.Getenv("BOOKING_GRPC_HOST"),
		ServiceGRPCHost:    os.Getenv("SERVICE_GRPC_HOST"),
		TenantServiceURL:   fmt.Sprintf("http://tenant-service:%s", os.Getenv("TENANT_SERVICE_PORT")),
		UserServiceURL:     fmt.Sprintf("http://user-service:%s", os.Getenv("USER_SERVICE_PORT")),
		DiscountServiceURL: fmt.Sprintf("http://discount-service:%s", os.Getenv("DISCOUNT_SERVICE_PORT")),
		CustomizationURL:   fmt.Sprintf("http://customization-service:%s", os.Getenv("CUSTOMIZATION_SERVICE_PORT")),
		NotificationURL:    fmt.Sprintf("http://notification-service:%s", os.Getenv("NOTIFICATION_SERVICE_PORT")),
		AnalyticsURL:      fmt.Sprintf("http://analytics-service:%s", os.Getenv("ANALYTICS_SERVICE_PORT")),
	}
}

// NewGateway creates a new API Gateway instance
func NewGateway(config *Config) *Gateway {
	return &Gateway{
		config:    config,
		router:    gin.New(),
		grpcConns: make(map[string]*grpc.ClientConn),
	}
}

// InitializeRedis initializes Redis connection
func (g *Gateway) InitializeRedis() error {
	opt, err := redis.ParseURL(g.config.RedisURL)
	if err != nil {
		return fmt.Errorf("failed to parse Redis URL: %w", err)
	}

	g.redisClient = redis.NewClient(opt)
	ctx, cancel := context.WithTimeout(context.Background(), 5*time.Second)
	defer cancel()

	if err := g.redisClient.Ping(ctx).Err(); err != nil {
		return fmt.Errorf("failed to connect to Redis: %w", err)
	}

	log.Println("✅ Connected to Redis")
	return nil
}

// InitializeGRPCConnections initializes gRPC connections to internal services
func (g *Gateway) InitializeGRPCConnections() error {
	services := map[string]string{
		"auth":    g.config.AuthGRPCHost,
		"master":  g.config.MasterGRPCHost,
		"booking": g.config.BookingGRPCHost,
		"service": g.config.ServiceGRPCHost,
	}

	for name, host := range services {
		conn, err := grpc.Dial(host, grpc.WithTransportCredentials(insecure.NewCredentials()))
		if err != nil {
			log.Printf("⚠️  Warning: Failed to connect to %s service: %v", name, err)
			continue
		}
		g.grpcConns[name] = conn
		log.Printf("✅ Connected to %s service via gRPC", name)
	}

	return nil
}

// SetupMiddleware sets up global middleware
func (g *Gateway) SetupMiddleware() {
	g.router.Use(gin.Recovery())
	g.router.Use(gin.Logger())

	// CORS configuration
	corsConfig := cors.Config{
		AllowOrigins:     []string{"http://localhost:3000", "https://*.jazyl.tech"},
		AllowMethods:     []string{"GET", "POST", "PUT", "DELETE", "OPTIONS", "PATCH"},
		AllowHeaders:     []string{"Origin", "Content-Type", "Accept", "Authorization", "X-Tenant-ID", "Accept-Language"},
		ExposeHeaders:    []string{"Content-Length", "X-Request-Id"},
		AllowCredentials: true,
		MaxAge:           12 * time.Hour,
	}
	g.router.Use(cors.New(corsConfig))

	// Rate limiting middleware
	g.router.Use(g.RateLimitMiddleware())

	// Request ID middleware
	g.router.Use(g.RequestIDMiddleware())

	// Tenant detection middleware
	g.router.Use(g.TenantMiddleware())
}

// RateLimitMiddleware implements rate limiting using Redis
func (g *Gateway) RateLimitMiddleware() gin.HandlerFunc {
	return func(c *gin.Context) {
		// TODO: Implement rate limiting logic using Redis
		// Check IP-based rate limit
		// Check authenticated user rate limit
		c.Next()
	}
}

// RequestIDMiddleware adds request ID to context
func (g *Gateway) RequestIDMiddleware() gin.HandlerFunc {
	return func(c *gin.Context) {
		requestID := c.GetHeader("X-Request-Id")
		if requestID == "" {
			requestID = generateRequestID()
		}
		c.Set("request_id", requestID)
		c.Header("X-Request-Id", requestID)
		c.Next()
	}
}

// TenantMiddleware extracts tenant information from subdomain or header
func (g *Gateway) TenantMiddleware() gin.HandlerFunc {
	return func(c *gin.Context) {
		// TODO: Extract tenant from subdomain or X-Tenant-ID header
		// Validate tenant exists
		// Add tenant_id to context
		c.Next()
	}
}

// AuthMiddleware validates JWT tokens
func (g *Gateway) AuthMiddleware() gin.HandlerFunc {
	return func(c *gin.Context) {
		tokenString := extractToken(c)
		if tokenString == "" {
			c.JSON(http.StatusUnauthorized, ErrorResponse{
				Error:   "unauthorized",
				Message: "Missing authentication token",
				Code:    401,
			})
			c.Abort()
			return
		}

		// TODO: Validate token with Auth service via gRPC
		// Parse and validate JWT
		// Add user claims to context
		c.Next()
	}
}

// SetupRoutes sets up all API routes
func (g *Gateway) SetupRoutes() {
	// Health check endpoint
	g.router.GET("/health", g.HealthCheck)
	g.router.GET("/api/health", g.HealthCheck)

	// API v1 routes
	v1 := g.router.Group("/api/v1")
	{
		// Public routes (no auth required)
		public := v1.Group("")
		{
			// Authentication
			public.POST("/auth/register", g.ProxyToService("auth", "/register"))
			public.POST("/auth/login", g.ProxyToService("auth", "/login"))
			public.POST("/auth/refresh", g.ProxyToService("auth", "/refresh"))
			public.POST("/auth/forgot-password", g.ProxyToService("auth", "/forgot-password"))
			public.POST("/auth/reset-password", g.ProxyToService("auth", "/reset-password"))

			// Public booking interface
			public.GET("/bookings/availability", g.HandleBookingAvailability)
			public.GET("/bookings/search", g.HandleBookingSearch)
			public.GET("/bookings/calendar", g.HandleBookingCalendar)

			// Public tenant info
			public.GET("/tenants/:subdomain", g.ProxyToService("tenant", "/tenants/:subdomain"))
			public.GET("/tenants/:subdomain/theme", g.ProxyToService("customization", "/themes/:subdomain"))

			// Public services and masters
			public.GET("/services", g.HandleGetServices)
			public.GET("/services/:id", g.HandleGetService)
			public.GET("/services/:id/masters", g.HandleGetServiceMasters)
			public.GET("/masters", g.HandleGetMasters)
			public.GET("/masters/:id", g.HandleGetMaster)
			public.GET("/masters/:id/services", g.HandleGetMasterServices)
			public.GET("/masters/:id/availability", g.HandleGetMasterAvailability)
		}

		// Protected routes (auth required)
		protected := v1.Group("")
		protected.Use(g.AuthMiddleware())
		{
			// User management
			protected.GET("/users/me", g.ProxyToService("user", "/users/me"))
			protected.PUT("/users/me", g.ProxyToService("user", "/users/me"))
			protected.POST("/users/change-password", g.ProxyToService("user", "/users/change-password"))

			// Booking management
			protected.GET("/bookings", g.HandleGetBookings)
			protected.POST("/bookings", g.HandleCreateBooking)
			protected.GET("/bookings/:id", g.HandleGetBooking)
			protected.PUT("/bookings/:id", g.HandleUpdateBooking)
			protected.DELETE("/bookings/:id", g.HandleCancelBooking)
			protected.POST("/bookings/:id/confirm", g.HandleConfirmBooking)
			protected.POST("/bookings/:id/reschedule", g.HandleRescheduleBooking)

			// Master management (owner/admin only)
			protected.POST("/masters", g.HandleCreateMaster)
			protected.PUT("/masters/:id", g.HandleUpdateMaster)
			protected.DELETE("/masters/:id", g.HandleDeleteMaster)
			protected.POST("/masters/:id/services", g.HandleAssignServices)
			protected.DELETE("/masters/:id/services/:serviceId", g.HandleRemoveService)
			protected.PUT("/masters/:id/permissions", g.HandleUpdatePermissions)
			protected.GET("/masters/:id/permissions", g.HandleGetPermissions)

			// Permission requests (master only)
			protected.POST("/masters/:id/permission-requests", g.HandleRequestPermission)
			protected.GET("/permission-requests", g.HandleGetPermissionRequests)
			protected.PUT("/permission-requests/:id", g.HandleReviewPermissionRequest)

			// Service management (owner/admin only)
			protected.POST("/services", g.HandleCreateService)
			protected.PUT("/services/:id", g.HandleUpdateService)
			protected.DELETE("/services/:id", g.HandleDeleteService)

			// Discount management
			protected.GET("/discounts", g.ProxyToService("discount", "/discounts"))
			protected.POST("/discounts", g.ProxyToService("discount", "/discounts"))
			protected.PUT("/discounts/:id", g.ProxyToService("discount", "/discounts/:id"))
			protected.DELETE("/discounts/:id", g.ProxyToService("discount", "/discounts/:id"))
			protected.POST("/discounts/validate", g.ProxyToService("discount", "/discounts/validate"))

			// Theme customization (owner only)
			protected.GET("/themes", g.ProxyToService("customization", "/themes"))
			protected.PUT("/themes", g.ProxyToService("customization", "/themes"))
			protected.POST("/themes/preview", g.ProxyToService("customization", "/themes/preview"))

			// Analytics (owner/master with permission)
			protected.GET("/analytics/overview", g.ProxyToService("analytics", "/analytics/overview"))
			protected.GET("/analytics/bookings", g.ProxyToService("analytics", "/analytics/bookings"))
			protected.GET("/analytics/revenue", g.ProxyToService("analytics", "/analytics/revenue"))
			protected.GET("/analytics/masters", g.ProxyToService("analytics", "/analytics/masters"))
			protected.GET("/analytics/clients", g.ProxyToService("analytics", "/analytics/clients"))

			// Notifications
			protected.GET("/notifications", g.ProxyToService("notification", "/notifications"))
			protected.PUT("/notifications/:id/read", g.ProxyToService("notification", "/notifications/:id/read"))
			protected.POST("/notifications/send", g.ProxyToService("notification", "/notifications/send"))
			protected.GET("/notifications/templates", g.ProxyToService("notification", "/notifications/templates"))
		}
	}
}

// HealthCheck returns service health status
func (g *Gateway) HealthCheck(c *gin.Context) {
	services := make(map[string]string)
	
	// Check Redis
	if err := g.redisClient.Ping(context.Background()).Err(); err != nil {
		services["redis"] = "unhealthy"
	} else {
		services["redis"] = "healthy"
	}

	// Check gRPC connections
	for name, conn := range g.grpcConns {
		if conn != nil {
			services[name] = "connected"
		} else {
			services[name] = "disconnected"
		}
	}

	c.JSON(http.StatusOK, HealthCheckResponse{
		Status:    "healthy",
		Timestamp: time.Now().Format(time.RFC3339),
		Services:  services,
	})
}

// ProxyToService creates a proxy handler for service routing
func (g *Gateway) ProxyToService(service string, path string) gin.HandlerFunc {
	return func(c *gin.Context) {
		// TODO: Implement HTTP proxy to service
		// Forward request to appropriate service
		// Handle response
		c.JSON(http.StatusOK, gin.H{
			"message": fmt.Sprintf("Proxying to %s service: %s", service, path),
			"todo":    "Implement proxy logic",
		})
	}
}

// Booking handlers
func (g *Gateway) HandleBookingAvailability(c *gin.Context) {
	// TODO: Call Booking service via gRPC to get availability
	c.JSON(http.StatusOK, gin.H{"todo": "Implement booking availability"})
}

func (g *Gateway) HandleBookingSearch(c *gin.Context) {
	// TODO: Implement complex booking search with filters
	c.JSON(http.StatusOK, gin.H{"todo": "Implement booking search"})
}

func (g *Gateway) HandleBookingCalendar(c *gin.Context) {
	// TODO: Implement calendar view
	c.JSON(http.StatusOK, gin.H{"todo": "Implement booking calendar"})
}

func (g *Gateway) HandleGetBookings(c *gin.Context) {
	// TODO: Get user's bookings
	c.JSON(http.StatusOK, gin.H{"todo": "Implement get bookings"})
}

func (g *Gateway) HandleCreateBooking(c *gin.Context) {
	// TODO: Create new booking via gRPC
	c.JSON(http.StatusOK, gin.H{"todo": "Implement create booking"})
}

func (g *Gateway) HandleGetBooking(c *gin.Context) {
	// TODO: Get booking details
	c.JSON(http.StatusOK, gin.H{"todo": "Implement get booking"})
}

func (g *Gateway) HandleUpdateBooking(c *gin.Context) {
	// TODO: Update booking
	c.JSON(http.StatusOK, gin.H{"todo": "Implement update booking"})
}

func (g *Gateway) HandleCancelBooking(c *gin.Context) {
	// TODO: Cancel booking
	c.JSON(http.StatusOK, gin.H{"todo": "Implement cancel booking"})
}

func (g *Gateway) HandleConfirmBooking(c *gin.Context) {
	// TODO: Confirm booking
	c.JSON(http.StatusOK, gin.H{"todo": "Implement confirm booking"})
}

func (g *Gateway) HandleRescheduleBooking(c *gin.Context) {
	// TODO: Reschedule booking
	c.JSON(http.StatusOK, gin.H{"todo": "Implement reschedule booking"})
}

// Master handlers
func (g *Gateway) HandleGetMasters(c *gin.Context) {
	// TODO: Get list of masters with filters
	c.JSON(http.StatusOK, gin.H{"todo": "Implement get masters"})
}

func (g *Gateway) HandleGetMaster(c *gin.Context) {
	// TODO: Get master details
	c.JSON(http.StatusOK, gin.H{"todo": "Implement get master"})
}

func (g *Gateway) HandleGetMasterServices(c *gin.Context) {
	// TODO: Get services provided by master
	c.JSON(http.StatusOK, gin.H{"todo": "Implement get master services"})
}

func (g *Gateway) HandleGetMasterAvailability(c *gin.Context) {
	// TODO: Get master availability via gRPC
	c.JSON(http.StatusOK, gin.H{"todo": "Implement get master availability"})
}

func (g *Gateway) HandleCreateMaster(c *gin.Context) {
	// TODO: Create new master (owner only)
	c.JSON(http.StatusOK, gin.H{"todo": "Implement create master"})
}

func (g *Gateway) HandleUpdateMaster(c *gin.Context) {
	// TODO: Update master profile
	c.JSON(http.StatusOK, gin.H{"todo": "Implement update master"})
}

func (g *Gateway) HandleDeleteMaster(c *gin.Context) {
	// TODO: Delete/deactivate master
	c.JSON(http.StatusOK, gin.H{"todo": "Implement delete master"})
}

func (g *Gateway) HandleAssignServices(c *gin.Context) {
	// TODO: Assign services to master via gRPC
	c.JSON(http.StatusOK, gin.H{"todo": "Implement assign services"})
}

func (g *Gateway) HandleRemoveService(c *gin.Context) {
	// TODO: Remove service from master
	c.JSON(http.StatusOK, gin.H{"todo": "Implement remove service"})
}

func (g *Gateway) HandleUpdatePermissions(c *gin.Context) {
	// TODO: Update master permissions (owner only)
	c.JSON(http.StatusOK, gin.H{"todo": "Implement update permissions"})
}

func (g *Gateway) HandleGetPermissions(c *gin.Context) {
	// TODO: Get master permissions
	c.JSON(http.StatusOK, gin.H{"todo": "Implement get permissions"})
}

func (g *Gateway) HandleRequestPermission(c *gin.Context) {
	// TODO: Request permission (master only)
	c.JSON(http.StatusOK, gin.H{"todo": "Implement request permission"})
}

func (g *Gateway) HandleGetPermissionRequests(c *gin.Context) {
	// TODO: Get permission requests
	c.JSON(http.StatusOK, gin.H{"todo": "Implement get permission requests"})
}

func (g *Gateway) HandleReviewPermissionRequest(c *gin.Context) {
	// TODO: Review permission request (owner only)
	c.JSON(http.StatusOK, gin.H{"todo": "Implement review permission request"})
}

// Service handlers
func (g *Gateway) HandleGetServices(c *gin.Context) {
	// TODO: Get list of services
	c.JSON(http.StatusOK, gin.H{"todo": "Implement get services"})
}

func (g *Gateway) HandleGetService(c *gin.Context) {
	// TODO: Get service details
	c.JSON(http.StatusOK, gin.H{"todo": "Implement get service"})
}

func (g *Gateway) HandleGetServiceMasters(c *gin.Context) {
	// TODO: Get masters providing this service
	c.JSON(http.StatusOK, gin.H{"todo": "Implement get service masters"})
}

func (g *Gateway) HandleCreateService(c *gin.Context) {
	// TODO: Create new service (owner only)
	c.JSON(http.StatusOK, gin.H{"todo": "Implement create service"})
}

func (g *Gateway) HandleUpdateService(c *gin.Context) {
	// TODO: Update service
	c.JSON(http.StatusOK, gin.H{"todo": "Implement update service"})
}

func (g *Gateway) HandleDeleteService(c *gin.Context) {
	// TODO: Delete/deactivate service
	c.JSON(http.StatusOK, gin.H{"todo": "Implement delete service"})
}

// Helper functions
func extractToken(c *gin.Context) string {
	bearerToken := c.GetHeader("Authorization")
	if len(bearerToken) > 7 && bearerToken[:7] == "Bearer " {
		return bearerToken[7:]
	}
	return ""
}

func generateRequestID() string {
	// TODO: Implement proper request ID generation
	return fmt.Sprintf("req_%d", time.Now().UnixNano())
}

// Run starts the API Gateway server
func (g *Gateway) Run() error {
	srv := &http.Server{
		Addr:         ":" + g.config.Port,
		Handler:      g.router,
		ReadTimeout:  15 * time.Second,
		WriteTimeout: 15 * time.Second,
		IdleTimeout:  60 * time.Second,
	}

	// Graceful shutdown
	go func() {
		if err := srv.ListenAndServe(); err != nil && err != http.ErrServerClosed {
			log.Fatalf("Failed to start server: %v", err)
		}
	}()

	log.Printf("🚀 API Gateway running on port %s", g.config.Port)

	// Wait for interrupt signal
	quit := make(chan os.Signal, 1)
	signal.Notify(quit, syscall.SIGINT, syscall.SIGTERM)
	<-quit

	log.Println("Shutting down server...")

	// Graceful shutdown with timeout
	ctx, cancel := context.WithTimeout(context.Background(), 5*time.Second)
	defer cancel()

	// Close gRPC connections
	for name, conn := range g.grpcConns {
		if conn != nil {
			conn.Close()
			log.Printf("Closed gRPC connection to %s", name)
		}
	}

	// Close Redis connection
	if g.redisClient != nil {
		g.redisClient.Close()
	}

	return srv.Shutdown(ctx)
}

func main() {
	// Load configuration
	config := LoadConfig()

	// Create gateway
	gateway := NewGateway(config)

	// Initialize Redis
	if err := gateway.InitializeRedis(); err != nil {
		log.Printf("Warning: Redis initialization failed: %v", err)
	}

	// Initialize gRPC connections
	if err := gateway.InitializeGRPCConnections(); err != nil {
		log.Printf("Warning: Some gRPC connections failed: %v", err)
	}

	// Setup middleware
	gateway.SetupMiddleware()

	// Setup routes
	gateway.SetupRoutes()

	// Run server
	if err := gateway.Run(); err != nil {
		log.Fatalf("Server failed to start: %v", err)
	}
}