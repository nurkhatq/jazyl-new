package handlers

import (
	"database/sql"
	"errors"
	"time"

	"github.com/golang-jwt/jwt/v5"
	"github.com/jazyl/platform/services/auth-service/models"
	"golang.org/x/crypto/bcrypt"
)

type AuthHandler struct {
	db *sql.DB
	// Add other dependencies like Redis for session management, etc.
}

func NewAuthHandler(db *sql.DB) *AuthHandler {
	return &AuthHandler{
		db: db,
	}
}

func (h *AuthHandler) ValidateToken(tokenString string) (*models.User, error) {
	// Parse and validate JWT token
	token, err := jwt.Parse(tokenString, func(token *jwt.Token) (interface{}, error) {
		// Validate signing method
		if _, ok := token.Method.(*jwt.SigningMethodHMAC); !ok {
			return nil, errors.New("unexpected signing method")
		}
		// Return secret key (in production, this should come from environment)
		return []byte("your-secret-key"), nil
	})

	if err != nil || !token.Valid {
		return nil, errors.New("invalid token")
	}

	// Extract claims
	claims, ok := token.Claims.(jwt.MapClaims)
	if !ok {
		return nil, errors.New("invalid token claims")
	}

	userID, ok := claims["user_id"].(string)
	if !ok {
		return nil, errors.New("invalid user_id in token")
	}

	// Get user from database
	return h.GetUser(userID)
}

func (h *AuthHandler) CheckPermission(userID, permission, resourceID string) (bool, string, error) {
	// In a real implementation, this would check user roles and permissions
	// For now, return a simple check based on user role
	
	user, err := h.GetUser(userID)
	if err != nil {
		return false, "user not found", err
	}

	// Simple permission logic based on role
	switch user.Role {
	case "super_admin":
		return true, "super admin has all permissions", nil
	case "owner":
		// Owners can manage their tenant
		return true, "owner permission granted", nil
	case "master":
		// Masters have limited permissions
		if permission == "manage_bookings" || permission == "view_client_data" {
			return true, "master permission granted", nil
		}
		return false, "permission denied for master role", nil
	case "client":
		// Clients have very limited permissions
		if permission == "view_own_bookings" {
			return true, "client permission granted", nil
		}
		return false, "permission denied for client role", nil
	default:
		return false, "unknown role", nil
	}
}

func (h *AuthHandler) RefreshToken(refreshToken string) (*models.AuthTokens, error) {
	// In a real implementation, this would validate the refresh token
	// and generate new access/refresh tokens
	
	// For now, return a mock response
	return &models.AuthTokens{
		AccessToken:  "new-access-token",
		RefreshToken: "new-refresh-token",
		ExpiresIn:    time.Hour * 24,
	}, nil
}

func (h *AuthHandler) GetUser(userID string) (*models.User, error) {
	// Mock user data - in real implementation, query database
	mockUsers := map[string]*models.User{
		"650e8400-e29b-41d4-a716-446655440001": {
			ID:        "650e8400-e29b-41d4-a716-446655440001",
			Email:     "admin@jazyl.com",
			Phone:     "+7 701 000 0001",
			Role:      "super_admin",
			FirstName: "System",
			LastName:  "Administrator",
			Language:  "en",
			IsActive:  true,
		},
		"650e8400-e29b-41d4-a716-446655440002": {
			ID:        "650e8400-e29b-41d4-a716-446655440002",
			Email:     "owner@salon-beauty.kz",
			Phone:     "+7 701 123 4567",
			Role:      "owner",
			FirstName: "Айгуль",
			LastName:  "Нурсултанова",
			Language:  "kk",
			TenantID:  "550e8400-e29b-41d4-a716-446655440001",
			IsActive:  true,
		},
		"650e8400-e29b-41d4-a716-446655440003": {
			ID:        "650e8400-e29b-41d4-a716-446655440003",
			Email:     "master1@salon-beauty.kz",
			Phone:     "+7 701 123 4568",
			Role:      "master",
			FirstName: "Айдана",
			LastName:  "Жумабаева",
			Language:  "kk",
			TenantID:  "550e8400-e29b-41d4-a716-446655440001",
			IsActive:  true,
		},
	}

	user, exists := mockUsers[userID]
	if !exists {
		return nil, errors.New("user not found")
	}

	return user, nil
}

func (h *AuthHandler) Login(req *models.LoginRequest) (*models.AuthResponse, error) {
	// Mock login - in real implementation, verify credentials
	if req.Email == "admin@jazyl.com" && req.Password == "password123" {
		user, _ := h.GetUser("650e8400-e29b-41d4-a716-446655440001")
		
		// Generate JWT token
		token := jwt.NewWithClaims(jwt.SigningMethodHS256, jwt.MapClaims{
			"user_id": user.ID,
			"email":   user.Email,
			"role":    user.Role,
			"exp":     time.Now().Add(time.Hour * 24).Unix(),
		})

		tokenString, err := token.SignedString([]byte("your-secret-key"))
		if err != nil {
			return nil, err
		}

		return &models.AuthResponse{
			User:         user,
			AccessToken:  tokenString,
			RefreshToken: "refresh-token",
			ExpiresIn:    86400, // 24 hours
		}, nil
	}

	return nil, errors.New("invalid credentials")
}

func (h *AuthHandler) Register(req *models.RegisterRequest) (*models.AuthResponse, error) {
	// Hash password
	hashedPassword, err := bcrypt.GenerateFromPassword([]byte(req.Password), bcrypt.DefaultCost)
	if err != nil {
		return nil, err
	}

	// Create user (in real implementation, save to database)
	user := &models.User{
		ID:           "new-user-id", // Generate UUID in real implementation
		Email:        req.Email,
		Phone:        req.Phone,
		PasswordHash: string(hashedPassword),
		Role:         req.Role,
		FirstName:    req.FirstName,
		LastName:     req.LastName,
		Language:     "kk",
		TenantID:     req.TenantID,
		IsActive:     true,
		CreatedAt:    time.Now(),
		UpdatedAt:    time.Now(),
	}

	// Generate JWT token
	token := jwt.NewWithClaims(jwt.SigningMethodHS256, jwt.MapClaims{
		"user_id": user.ID,
		"email":   user.Email,
		"role":    user.Role,
		"exp":     time.Now().Add(time.Hour * 24).Unix(),
	})

	tokenString, err := token.SignedString([]byte("your-secret-key"))
	if err != nil {
		return nil, err
	}

	return &models.AuthResponse{
		User:         user,
		AccessToken:  tokenString,
		RefreshToken: "refresh-token",
		ExpiresIn:    86400, // 24 hours
	}, nil
}
