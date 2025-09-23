package grpc

import (
	"context"
	"time"

	"github.com/jazyl/platform/proto/auth"
	"github.com/jazyl/platform/proto/common"
	"github.com/jazyl/platform/services/auth-service/handlers"
	"github.com/jazyl/platform/services/auth-service/models"
	"google.golang.org/grpc/codes"
	"google.golang.org/grpc/status"
)

type AuthServer struct {
	auth.UnimplementedAuthServiceServer
	authHandler *handlers.AuthHandler
}

func NewAuthServer(authHandler *handlers.AuthHandler) *AuthServer {
	return &AuthServer{
		authHandler: authHandler,
	}
}

func (s *AuthServer) ValidateToken(ctx context.Context, req *auth.TokenRequest) (*auth.UserResponse, error) {
	if req.Token == "" {
		return nil, status.Error(codes.InvalidArgument, "token is required")
	}

	user, err := s.authHandler.ValidateToken(req.Token)
	if err != nil {
		return nil, status.Error(codes.Unauthenticated, "invalid token")
	}

	return &auth.UserResponse{
		Id:        &common.UUID{Value: user.ID},
		Email:     user.Email,
		Phone:     user.Phone,
		Role:      auth.UserRole(user.Role),
		TenantId:  &common.UUID{Value: user.TenantID},
		FirstName: user.FirstName,
		LastName:  user.LastName,
		IsActive:  user.IsActive,
	}, nil
}

func (s *AuthServer) CheckPermission(ctx context.Context, req *auth.PermissionRequest) (*auth.PermissionResponse, error) {
	if req.UserId == nil || req.Permission == "" {
		return nil, status.Error(codes.InvalidArgument, "user_id and permission are required")
	}

	allowed, reason, err := s.authHandler.CheckPermission(req.UserId.Value, req.Permission, req.ResourceId.Value)
	if err != nil {
		return nil, status.Error(codes.Internal, "failed to check permission")
	}

	return &auth.PermissionResponse{
		Allowed: allowed,
		Reason:  reason,
	}, nil
}

func (s *AuthServer) RefreshToken(ctx context.Context, req *auth.RefreshTokenRequest) (*auth.TokenResponse, error) {
	if req.RefreshToken == "" {
		return nil, status.Error(codes.InvalidArgument, "refresh_token is required")
	}

	tokens, err := s.authHandler.RefreshToken(req.RefreshToken)
	if err != nil {
		return nil, status.Error(codes.Unauthenticated, "invalid refresh token")
	}

	return &auth.TokenResponse{
		AccessToken:  tokens.AccessToken,
		RefreshToken: tokens.RefreshToken,
		ExpiresIn:    int64(tokens.ExpiresIn.Seconds()),
	}, nil
}

func (s *AuthServer) GetUser(ctx context.Context, req *auth.GetUserRequest) (*auth.UserResponse, error) {
	if req.UserId == nil {
		return nil, status.Error(codes.InvalidArgument, "user_id is required")
	}

	user, err := s.authHandler.GetUser(req.UserId.Value)
	if err != nil {
		return nil, status.Error(codes.NotFound, "user not found")
	}

	return &auth.UserResponse{
		Id:        &common.UUID{Value: user.ID},
		Email:     user.Email,
		Phone:     user.Phone,
		Role:      auth.UserRole(user.Role),
		TenantId:  &common.UUID{Value: user.TenantID},
		FirstName: user.FirstName,
		LastName:  user.LastName,
		IsActive:  user.IsActive,
	}, nil
}
