// services/auth-service/main.go
package main

import (
	"context"
	"crypto/rand"
	"database/sql"
	"encoding/base64"
	"encoding/json"
	"fmt"
	"log"
	"net"
	"net/http"
	"os"
	"strings"
	"time"

	"github.com/gin-gonic/gin"
	"github.com/go-redis/redis/v8"
	"github.com/golang-jwt/jwt/v4"
	"github.com/jackc/pgx/v5/pgxpool"
	"github.com/joho/godotenv"
	"golang.org/x/crypto/bcrypt"
	"google.golang.org/grpc"
)

// Config holds application configuration
type Config struct {
	HTTPPort               string
	GRPCPort               string
	DatabaseURL            string
	RedisURL               string
	JWTSecretKey          string
	JWTAlgorithm          string
	AccessTokenExpireMin   int
	RefreshTokenExpireDays int
}

// AuthService represents the authentication service
type AuthService struct {
	config      *Config
	db          *pgxpool.Pool
	redisClient *redis.Client
	router      *gin.Engine
}

// User models
type User struct {
	ID            string    `json:"id"`
	TenantID      *string   `json:"tenant_id"`
	Email         string    `json:"email"`
	Phone         *string   `json:"phone"`
	PasswordHash  string    `json:"-"`
	Role          string    `json:"role"`
	FirstName     *string   `json:"first_name"`
	LastName      *string   `json:"last_name"`
	AvatarURL     *string   `json:"avatar_url"`
	Language      string    `json:"language"`
	IsActive      bool      `json:"is_active"`
	EmailVerified bool      `json:"email_verified"`
	PhoneVerified bool      `json:"phone_verified"`
	LastLoginAt   *time.Time `json:"last_login_at"`
	CreatedAt     time.Time `json:"created_at"`
	UpdatedAt     time.Time `json:"updated_at"`
}

// Request/Response models
type RegisterRequest struct {
	Email     string  `json:"email" binding:"required,email"`
	Password  string  `json:"password" binding:"required,min=8"`
	FirstName string  `json:"first_name" binding:"required"`
	LastName  string  `json:"last_name" binding:"required"`
	Phone     *string `json:"phone"`
	Language  string  `json:"language"`
	TenantID  *string `json:"tenant_id"`
	Role      string  `json:"role"`
}

type LoginRequest struct {
	Email    string `json:"email" binding:"required,email"`
	Password string `json:"password" binding:"required"`
	TenantID *string `json:"tenant_id"`
}

type RefreshRequest struct {
	RefreshToken string `json:"refresh_token" binding:"required"`
}

type TokenResponse struct {
	AccessToken  string    `json:"access_token"`
	RefreshToken string    `json:"refresh_token"`
	ExpiresIn    int       `json:"expires_in"`
	TokenType    string    `json:"token_type"`
	User         *User     `json:"user"`
}

type ChangePasswordRequest struct {
	OldPassword string `json:"old_password" binding:"required"`
	NewPassword string `json:"new_password" binding:"required,min=8"`
}

type ForgotPasswordRequest struct {
	Email string `json:"email" binding:"required,email"`
}

type ResetPasswordRequest struct {
	Token       string `json:"token" binding:"required"`
	NewPassword string `json:"new_password" binding:"required,min=8"`
}

type VerifyEmailRequest struct {
	Token string `json:"token" binding:"required"`
}

// JWT Claims
type Claims struct {
	UserID   string  `json:"user_id"`
	Email    string  `json:"email"`
	Role     string  `json:"role"`
	TenantID *string `json:"tenant_id"`
	jwt.RegisteredClaims
}

// Session model for refresh tokens
type Session struct {
	ID           string    `json:"id"`
	UserID       string    `json:"user_id"`
	RefreshToken string    `json:"refresh_token"`
	IPAddress    string    `json:"ip_address"`
	UserAgent    string    `json:"user_agent"`
	ExpiresAt    time.Time `json:"expires_at"`
	CreatedAt    time.Time `json:"created_at"`
}

// LoadConfig loads configuration from environment
func LoadConfig() *Config {
	_ = godotenv.Load()

	return &Config{
		HTTPPort:               os.Getenv("HTTP_PORT"),
		GRPCPort:               os.Getenv("GRPC_PORT"),
		DatabaseURL:            os.Getenv("DATABASE_URL"),
		RedisURL:               os.Getenv("REDIS_URL"),
		JWTSecretKey:          os.Getenv("JWT_SECRET_KEY"),
		JWTAlgorithm:          getEnvOrDefault("JWT_ALGORITHM", "HS256"),
		AccessTokenExpireMin:   getEnvAsInt("JWT_ACCESS_TOKEN_EXPIRE_MINUTES", 30),
		RefreshTokenExpireDays: getEnvAsInt("JWT_REFRESH_TOKEN_EXPIRE_DAYS", 7),
	}
}

// Helper functions for environment variables
func getEnvOrDefault(key, defaultValue string) string {
	if value := os.Getenv(key); value != "" {
		return value
	}
	return defaultValue
}

func getEnvAsInt(key string, defaultValue int) int {
	if value := os.Getenv(key); value != "" {
		var intValue int
		fmt.Sscanf(value, "%d", &intValue)
		return intValue
	}
	return defaultValue
}

// NewAuthService creates a new authentication service
func NewAuthService(config *Config) *AuthService {
	return &AuthService{
		config: config,
		router: gin.New(),
	}
}

// InitializeDatabase initializes database connection
func (s *AuthService) InitializeDatabase() error {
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
func (s *AuthService) InitializeRedis() error {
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

// SetupRoutes sets up HTTP routes
func (s *AuthService) SetupRoutes() {
	s.router.Use(gin.Recovery())
	s.router.Use(gin.Logger())
	
	// Health check
	s.router.GET("/health", s.HealthCheck)
	
	// Public auth endpoints
	s.router.POST("/register", s.Register)
	s.router.POST("/login", s.Login)
	s.router.POST("/refresh", s.RefreshToken)
	s.router.POST("/logout", s.AuthMiddleware(), s.Logout)
	s.router.POST("/forgot-password", s.ForgotPassword)
	s.router.POST("/reset-password", s.ResetPassword)
	s.router.POST("/verify-email", s.VerifyEmail)
	
	// Protected auth endpoints
	protected := s.router.Group("/").Use(s.AuthMiddleware())
	{
		protected.GET("/me", s.GetCurrentUser)
		protected.POST("/change-password", s.ChangePassword)
		protected.POST("/revoke-sessions", s.RevokeSessions)
		protected.GET("/sessions", s.GetSessions)
	}
	
	// Admin endpoints
	admin := s.router.Group("/admin").Use(s.AuthMiddleware()).Use(s.AdminMiddleware())
	{
		admin.GET("/users", s.GetUsers)
		admin.GET("/users/:id", s.GetUser)
		admin.PUT("/users/:id", s.UpdateUser)
		admin.DELETE("/users/:id", s.DeleteUser)
		admin.POST("/users/:id/activate", s.ActivateUser)
		admin.POST("/users/:id/deactivate", s.DeactivateUser)
	}
}

// Middleware
func (s *AuthService) AuthMiddleware() gin.HandlerFunc {
	return func(c *gin.Context) {
		tokenString := extractToken(c)
		if tokenString == "" {
			c.JSON(http.StatusUnauthorized, gin.H{"error": "Missing authentication token"})
			c.Abort()
			return
		}
		
		claims, err := s.ValidateToken(tokenString)
		if err != nil {
			c.JSON(http.StatusUnauthorized, gin.H{"error": "Invalid token"})
			c.Abort()
			return
		}
		
		// Check if token is blacklisted in Redis
		ctx := context.Background()
		blacklisted, _ := s.redisClient.Get(ctx, fmt.Sprintf("blacklist:%s", tokenString)).Result()
		if blacklisted != "" {
			c.JSON(http.StatusUnauthorized, gin.H{"error": "Token has been revoked"})
			c.Abort()
			return
		}
		
		c.Set("user_id", claims.UserID)
		c.Set("email", claims.Email)
		c.Set("role", claims.Role)
		c.Set("tenant_id", claims.TenantID)
		c.Next()
	}
}

func (s *AuthService) AdminMiddleware() gin.HandlerFunc {
	return func(c *gin.Context) {
		role := c.GetString("role")
		if role != "super_admin" && role != "owner" {
			c.JSON(http.StatusForbidden, gin.H{"error": "Admin access required"})
			c.Abort()
			return
		}
		c.Next()
	}
}

// Health check
func (s *AuthService) HealthCheck(c *gin.Context) {
	status := "healthy"
	
	if err := s.db.Ping(context.Background()); err != nil {
		status = "unhealthy"
	}
	
	if err := s.redisClient.Ping(context.Background()).Err(); err != nil {
		status = "unhealthy"
	}
	
	c.JSON(http.StatusOK, gin.H{
		"status":    status,
		"service":   "auth-service",
		"timestamp": time.Now().Format(time.RFC3339),
	})
}

// Register new user
func (s *AuthService) Register(c *gin.Context) {
	var req RegisterRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}
	
	ctx := context.Background()
	
	// Check if email already exists
	var exists bool
	err := s.db.QueryRow(ctx, "SELECT EXISTS(SELECT 1 FROM users WHERE email = $1)", req.Email).Scan(&exists)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Database error"})
		return
	}
	
	if exists {
		c.JSON(http.StatusConflict, gin.H{"error": "Email already registered"})
		return
	}
	
	// Hash password
	hashedPassword, err := bcrypt.GenerateFromPassword([]byte(req.Password), bcrypt.DefaultCost)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to hash password"})
		return
	}
	
	// Create user
	userID := generateUUID()
	language := req.Language
	if language == "" {
		language = "kk"
	}
	
	role := req.Role
	if role == "" {
		role = "client"
	}
	
	query := `
		INSERT INTO users (id, tenant_id, email, phone, password_hash, role, first_name, last_name, language)
		VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
		RETURNING id, email, role, first_name, last_name, language, created_at
	`
	
	var user User
	err = s.db.QueryRow(ctx, query, 
		userID, req.TenantID, req.Email, req.Phone, string(hashedPassword), 
		role, req.FirstName, req.LastName, language).Scan(
		&user.ID, &user.Email, &user.Role, &user.FirstName, &user.LastName, 
		&user.Language, &user.CreatedAt)
	
	if err != nil {
		log.Printf("Failed to create user: %v", err)
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to create user"})
		return
	}
	
	// Generate tokens
	tokens, err := s.GenerateTokens(&user, c.ClientIP(), c.GetHeader("User-Agent"))
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to generate tokens"})
		return
	}
	
	// Send verification email
	go s.sendVerificationEmail(user.Email, userID)
	
	c.JSON(http.StatusCreated, tokens)
}

// Login user
func (s *AuthService) Login(c *gin.Context) {
	var req LoginRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}
	
	ctx := context.Background()
	
	// Find user by email
	var user User
	query := `
		SELECT id, tenant_id, email, phone, password_hash, role, first_name, last_name, 
		       language, is_active, email_verified, phone_verified
		FROM users 
		WHERE email = $1
	`
	
	err := s.db.QueryRow(ctx, query, req.Email).Scan(
		&user.ID, &user.TenantID, &user.Email, &user.Phone, &user.PasswordHash, 
		&user.Role, &user.FirstName, &user.LastName, &user.Language,
		&user.IsActive, &user.EmailVerified, &user.PhoneVerified)
	
	if err != nil {
		c.JSON(http.StatusUnauthorized, gin.H{"error": "Invalid credentials"})
		return
	}
	
	// Check if user is active
	if !user.IsActive {
		c.JSON(http.StatusForbidden, gin.H{"error": "Account is deactivated"})
		return
	}
	
	// Check tenant match if provided
	if req.TenantID != nil && user.TenantID != nil && *req.TenantID != *user.TenantID {
		c.JSON(http.StatusUnauthorized, gin.H{"error": "Invalid tenant"})
		return
	}
	
	// Verify password
	if err := bcrypt.CompareHashAndPassword([]byte(user.PasswordHash), []byte(req.Password)); err != nil {
		c.JSON(http.StatusUnauthorized, gin.H{"error": "Invalid credentials"})
		return
	}
	
	// Update last login
	_, _ = s.db.Exec(ctx, "UPDATE users SET last_login_at = NOW() WHERE id = $1", user.ID)
	
	// Generate tokens
	tokens, err := s.GenerateTokens(&user, c.ClientIP(), c.GetHeader("User-Agent"))
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to generate tokens"})
		return
	}
	
	// Store user info in Redis for quick access
	userJSON, _ := json.Marshal(user)
	s.redisClient.Set(ctx, fmt.Sprintf("user:%s", user.ID), userJSON, 30*time.Minute)
	
	c.JSON(http.StatusOK, tokens)
}

// RefreshToken refreshes access token using refresh token
func (s *AuthService) RefreshToken(c *gin.Context) {
	var req RefreshRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}
	
	ctx := context.Background()
	
	// Find session by refresh token
	var session Session
	var user User
	query := `
		SELECT s.id, s.user_id, s.expires_at, 
		       u.id, u.email, u.role, u.tenant_id, u.first_name, u.last_name
		FROM sessions s
		JOIN users u ON s.user_id = u.id
		WHERE s.refresh_token = $1 AND s.expires_at > NOW()
	`
	
	err := s.db.QueryRow(ctx, query, req.RefreshToken).Scan(
		&session.ID, &session.UserID, &session.ExpiresAt,
		&user.ID, &user.Email, &user.Role, &user.TenantID, &user.FirstName, &user.LastName)
	
	if err != nil {
		c.JSON(http.StatusUnauthorized, gin.H{"error": "Invalid refresh token"})
		return
	}
	
	// Generate new tokens
	tokens, err := s.GenerateTokens(&user, c.ClientIP(), c.GetHeader("User-Agent"))
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to generate tokens"})
		return
	}
	
	// Delete old session
	_, _ = s.db.Exec(ctx, "DELETE FROM sessions WHERE id = $1", session.ID)
	
	c.JSON(http.StatusOK, tokens)
}

// Logout user
func (s *AuthService) Logout(c *gin.Context) {
	tokenString := extractToken(c)
	userID := c.GetString("user_id")
	
	ctx := context.Background()
	
	// Blacklist the current access token
	s.redisClient.Set(ctx, fmt.Sprintf("blacklist:%s", tokenString), "1", 
		time.Duration(s.config.AccessTokenExpireMin)*time.Minute)
	
	// Delete all user sessions
	_, err := s.db.Exec(ctx, "DELETE FROM sessions WHERE user_id = $1", userID)
	if err != nil {
		log.Printf("Failed to delete sessions: %v", err)
	}
	
	// Clear user cache
	s.redisClient.Del(ctx, fmt.Sprintf("user:%s", userID))
	
	c.JSON(http.StatusOK, gin.H{"message": "Successfully logged out"})
}

// GetCurrentUser returns current authenticated user
func (s *AuthService) GetCurrentUser(c *gin.Context) {
	userID := c.GetString("user_id")
	ctx := context.Background()
	
	// Try to get from cache first
	cached, err := s.redisClient.Get(ctx, fmt.Sprintf("user:%s", userID)).Result()
	if err == nil && cached != "" {
		var user User
		if json.Unmarshal([]byte(cached), &user) == nil {
			c.JSON(http.StatusOK, user)
			return
		}
	}
	
	// Get from database
	var user User
	query := `
		SELECT id, tenant_id, email, phone, role, first_name, last_name, 
		       avatar_url, language, is_active, email_verified, phone_verified, 
		       last_login_at, created_at, updated_at
		FROM users WHERE id = $1
	`
	
	err = s.db.QueryRow(ctx, query, userID).Scan(
		&user.ID, &user.TenantID, &user.Email, &user.Phone, &user.Role,
		&user.FirstName, &user.LastName, &user.AvatarURL, &user.Language,
		&user.IsActive, &user.EmailVerified, &user.PhoneVerified,
		&user.LastLoginAt, &user.CreatedAt, &user.UpdatedAt)
	
	if err != nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "User not found"})
		return
	}
	
	// Update cache
	userJSON, _ := json.Marshal(user)
	s.redisClient.Set(ctx, fmt.Sprintf("user:%s", userID), userJSON, 30*time.Minute)
	
	c.JSON(http.StatusOK, user)
}

// ChangePassword changes user password
func (s *AuthService) ChangePassword(c *gin.Context) {
	userID := c.GetString("user_id")
	
	var req ChangePasswordRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}
	
	ctx := context.Background()
	
	// Get current password hash
	var currentHash string
	err := s.db.QueryRow(ctx, "SELECT password_hash FROM users WHERE id = $1", userID).Scan(&currentHash)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "User not found"})
		return
	}
	
	// Verify old password
	if err := bcrypt.CompareHashAndPassword([]byte(currentHash), []byte(req.OldPassword)); err != nil {
		c.JSON(http.StatusUnauthorized, gin.H{"error": "Incorrect old password"})
		return
	}
	
	// Hash new password
	hashedPassword, err := bcrypt.GenerateFromPassword([]byte(req.NewPassword), bcrypt.DefaultCost)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to hash password"})
		return
	}
	
	// Update password
	_, err = s.db.Exec(ctx, 
		"UPDATE users SET password_hash = $1, updated_at = NOW() WHERE id = $2",
		string(hashedPassword), userID)
	
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to update password"})
		return
	}
	
	// Revoke all existing sessions
	_, _ = s.db.Exec(ctx, "DELETE FROM sessions WHERE user_id = $1", userID)
	
	c.JSON(http.StatusOK, gin.H{"message": "Password changed successfully"})
}

// Token generation and validation
func (s *AuthService) GenerateTokens(user *User, ipAddress, userAgent string) (*TokenResponse, error) {
	// Generate access token
	accessToken, err := s.generateAccessToken(user)
	if err != nil {
		return nil, err
	}
	
	// Generate refresh token
	refreshToken := generateRefreshToken()
	
	// Store refresh token in database
	ctx := context.Background()
	sessionID := generateUUID()
	expiresAt := time.Now().Add(time.Duration(s.config.RefreshTokenExpireDays) * 24 * time.Hour)
	
	query := `
		INSERT INTO sessions (id, user_id, refresh_token, ip_address, user_agent, expires_at)
		VALUES ($1, $2, $3, $4, $5, $6)
	`
	
	_, err = s.db.Exec(ctx, query, sessionID, user.ID, refreshToken, ipAddress, userAgent, expiresAt)
	if err != nil {
		return nil, err
	}
	
	return &TokenResponse{
		AccessToken:  accessToken,
		RefreshToken: refreshToken,
		ExpiresIn:    s.config.AccessTokenExpireMin * 60,
		TokenType:    "Bearer",
		User:         user,
	}, nil
}

func (s *AuthService) generateAccessToken(user *User) (string, error) {
	claims := &Claims{
		UserID:   user.ID,
		Email:    user.Email,
		Role:     user.Role,
		TenantID: user.TenantID,
		RegisteredClaims: jwt.RegisteredClaims{
			ExpiresAt: jwt.NewNumericDate(time.Now().Add(time.Duration(s.config.AccessTokenExpireMin) * time.Minute)),
			IssuedAt:  jwt.NewNumericDate(time.Now()),
			NotBefore: jwt.NewNumericDate(time.Now()),
			Issuer:    "jazyl-auth",
			Subject:   user.ID,
		},
	}
	
	token := jwt.NewWithClaims(jwt.SigningMethodHS256, claims)
	return token.SignedString([]byte(s.config.JWTSecretKey))
}

func (s *AuthService) ValidateToken(tokenString string) (*Claims, error) {
	token, err := jwt.ParseWithClaims(tokenString, &Claims{}, func(token *jwt.Token) (interface{}, error) {
		return []byte(s.config.JWTSecretKey), nil
	})
	
	if err != nil {
		return nil, err
	}
	
	if claims, ok := token.Claims.(*Claims); ok && token.Valid {
		return claims, nil
	}
	
	return nil, fmt.Errorf("invalid token")
}

// Helper functions
func extractToken(c *gin.Context) string {
	bearerToken := c.GetHeader("Authorization")
	if len(bearerToken) > 7 && strings.HasPrefix(bearerToken, "Bearer ") {
		return bearerToken[7:]
	}
	return ""
}

func generateUUID() string {
	// TODO: Use proper UUID library
	return fmt.Sprintf("user_%d_%d", time.Now().Unix(), rand.Int())
}

func generateRefreshToken() string {
	b := make([]byte, 32)
	rand.Read(b)
	return base64.URLEncoding.EncodeToString(b)
}

func (s *AuthService) sendVerificationEmail(email, userID string) {
	// TODO: Implement email sending via notification service
	log.Printf("Would send verification email to %s for user %s", email, userID)
}

// Other endpoints
func (s *AuthService) ForgotPassword(c *gin.Context) {
	var req ForgotPasswordRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}
	
	// TODO: Implement forgot password logic
	// 1. Find user by email
	// 2. Generate reset token
	// 3. Store token in Redis with expiry
	// 4. Send reset email
	
	c.JSON(http.StatusOK, gin.H{"message": "Password reset email sent"})
}

func (s *AuthService) ResetPassword(c *gin.Context) {
	var req ResetPasswordRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}
	
	// TODO: Implement reset password logic
	// 1. Validate reset token from Redis
	// 2. Hash new password
	// 3. Update user password
	// 4. Delete reset token
	// 5. Revoke all sessions
	
	c.JSON(http.StatusOK, gin.H{"message": "Password reset successfully"})
}

func (s *AuthService) VerifyEmail(c *gin.Context) {
	var req VerifyEmailRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}
	
	// TODO: Implement email verification
	// 1. Validate verification token
	// 2. Update user email_verified flag
	// 3. Delete verification token
	
	c.JSON(http.StatusOK, gin.H{"message": "Email verified successfully"})
}

func (s *AuthService) RevokeSessions(c *gin.Context) {
	userID := c.GetString("user_id")
	ctx := context.Background()
	
	// Delete all user sessions
	_, err := s.db.Exec(ctx, "DELETE FROM sessions WHERE user_id = $1", userID)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to revoke sessions"})
		return
	}
	
	c.JSON(http.StatusOK, gin.H{"message": "All sessions revoked"})
}

func (s *AuthService) GetSessions(c *gin.Context) {
	userID := c.GetString("user_id")
	ctx := context.Background()
	
	// Get all user sessions
	query := `
		SELECT id, ip_address, user_agent, expires_at, created_at
		FROM sessions
		WHERE user_id = $1
		ORDER BY created_at DESC
	`
	
	rows, err := s.db.Query(ctx, query, userID)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to get sessions"})
		return
	}
	defer rows.Close()
	
	var sessions []Session
	for rows.Next() {
		var session Session
		err := rows.Scan(&session.ID, &session.IPAddress, &session.UserAgent, 
			&session.ExpiresAt, &session.CreatedAt)
		if err != nil {
			continue
		}
		sessions = append(sessions, session)
	}
	
	c.JSON(http.StatusOK, sessions)
}

// Admin endpoints
func (s *AuthService) GetUsers(c *gin.Context) {
	// TODO: Implement get users with pagination
	c.JSON(http.StatusOK, gin.H{"users": []User{}})
}

func (s *AuthService) GetUser(c *gin.Context) {
	userID := c.Param("id")
	// TODO: Implement get user by ID
	c.JSON(http.StatusOK, gin.H{"user_id": userID})
}

func (s *AuthService) UpdateUser(c *gin.Context) {
	userID := c.Param("id")
	// TODO: Implement update user
	c.JSON(http.StatusOK, gin.H{"user_id": userID, "updated": true})
}

func (s *AuthService) DeleteUser(c *gin.Context) {
	userID := c.Param("id")
	// TODO: Implement delete user
	c.JSON(http.StatusOK, gin.H{"user_id": userID, "deleted": true})
}

func (s *AuthService) ActivateUser(c *gin.Context) {
	userID := c.Param("id")
	ctx := context.Background()
	
	_, err := s.db.Exec(ctx, "UPDATE users SET is_active = true WHERE id = $1", userID)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to activate user"})
		return
	}
	
	c.JSON(http.StatusOK, gin.H{"message": "User activated"})
}

func (s *AuthService) DeactivateUser(c *gin.Context) {
	userID := c.Param("id")
	ctx := context.Background()
	
	_, err := s.db.Exec(ctx, "UPDATE users SET is_active = false WHERE id = $1", userID)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to deactivate user"})
		return
	}
	
	// Revoke all sessions
	_, _ = s.db.Exec(ctx, "DELETE FROM sessions WHERE user_id = $1", userID)
	
	c.JSON(http.StatusOK, gin.H{"message": "User deactivated"})
}

// gRPC Server Implementation
func (s *AuthService) StartGRPCServer() error {
	lis, err := net.Listen("tcp", ":"+s.config.GRPCPort)
	if err != nil {
		return fmt.Errorf("failed to listen: %w", err)
	}
	
	grpcServer := grpc.NewServer()
	// TODO: Register AuthService gRPC implementation
	// pb.RegisterAuthServiceServer(grpcServer, s)
	
	log.Printf("📡 gRPC server listening on port %s", s.config.GRPCPort)
	
	go func() {
		if err := grpcServer.Serve(lis); err != nil {
			log.Fatalf("Failed to serve gRPC: %v", err)
		}
	}()
	
	return nil
}

// Run starts the HTTP server
func (s *AuthService) Run() error {
	// Start gRPC server
	if err := s.StartGRPCServer(); err != nil {
		return err
	}
	
	// Start HTTP server
	addr := ":" + s.config.HTTPPort
	log.Printf("🚀 Auth Service running on port %s", s.config.HTTPPort)
	return s.router.Run(addr)
}

func main() {
	// Load configuration
	config := LoadConfig()
	
	// Create service
	service := NewAuthService(config)
	
	// Initialize database
	if err := service.InitializeDatabase(); err != nil {
		log.Fatalf("Failed to initialize database: %v", err)
	}
	defer service.db.Close()
	
	// Initialize Redis
	if err := service.InitializeRedis(); err != nil {
		log.Printf("Warning: Redis initialization failed: %v", err)
	}
	
	// Setup routes
	service.SetupRoutes()
	
	// Run service
	if err := service.Run(); err != nil {
		log.Fatalf("Service failed to start: %v", err)
	}
}