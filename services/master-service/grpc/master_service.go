package grpc

import (
	"context"
	"time"

	"github.com/jazyl-new/shared/proto/master"
	"github.com/jazyl-new/shared/proto/common"
	"github.com/jazyl/master-service/handlers"
	"github.com/jazyl/master-service/models"
	"google.golang.org/grpc/codes"
	"google.golang.org/grpc/status"
)

type MasterServer struct {
	master.UnimplementedMasterServiceServer
	masterHandler *handlers.MasterHandler
}

func NewMasterServer(masterHandler *handlers.MasterHandler) *MasterServer {
	return &MasterServer{
		masterHandler: masterHandler,
	}
}

func (s *MasterServer) GetMasterAvailability(ctx context.Context, req *master.AvailabilityRequest) (*master.AvailabilityResponse, error) {
	if req.MasterId == nil || req.ServiceId == nil {
		return nil, status.Error(codes.InvalidArgument, "master_id and service_id are required")
	}

	if req.StartDate == nil || req.EndDate == nil {
		return nil, status.Error(codes.InvalidArgument, "start_date and end_date are required")
	}

	params := models.MasterAvailabilityParams{
		MasterID:   req.MasterId.Value,
		ServiceID:  req.ServiceId.Value,
		StartDate:  time.Unix(req.StartDate.Seconds, int64(req.StartDate.Nanos)),
		EndDate:    time.Unix(req.EndDate.Seconds, int64(req.EndDate.Nanos)),
		Duration:   int(req.Duration),
	}

	availability, err := s.masterHandler.GetMasterAvailability(params)
	if err != nil {
		return nil, status.Error(codes.Internal, "failed to get master availability")
	}

	timeSlots := make([]*master.TimeSlot, len(availability.AvailableSlots))
	for i, slot := range availability.AvailableSlots {
		timeSlots[i] = &master.TimeSlot{
			Date:        &common.Timestamp{Seconds: slot.Date.Unix()},
			StartTime:   slot.StartTime,
			EndTime:     slot.EndTime,
			IsAvailable: slot.IsAvailable,
		}
	}

	return &master.AvailabilityResponse{
		MasterId:       &common.UUID{Value: availability.MasterID},
		MasterName:     availability.MasterName,
		ServiceId:      &common.UUID{Value: availability.ServiceID},
		ServiceName:    availability.ServiceName,
		AvailableSlots: timeSlots,
	}, nil
}

func (s *MasterServer) AssignServices(ctx context.Context, req *master.AssignServicesRequest) (*master.AssignServicesResponse, error) {
	if req.MasterId == nil {
		return nil, status.Error(codes.InvalidArgument, "master_id is required")
	}

	if len(req.Assignments) == 0 {
		return nil, status.Error(codes.InvalidArgument, "assignments are required")
	}

	assignments := make([]models.ServiceAssignment, len(req.Assignments))
	for i, assignment := range req.Assignments {
		assignments[i] = models.ServiceAssignment{
			ServiceID:       assignment.ServiceId.Value,
			CustomPrice:     assignment.CustomPrice,
			CustomDuration:  int(assignment.CustomDuration),
			ExperienceLevel: assignment.ExperienceLevel,
			PortfolioImages: assignment.PortfolioImages,
		}
	}

	masterServices, err := s.masterHandler.AssignServices(req.MasterId.Value, assignments)
	if err != nil {
		return nil, status.Error(codes.Internal, "failed to assign services")
	}

	assignedServices := make([]*master.MasterServiceAssignment, len(masterServices))
	for i, ms := range masterServices {
		assignedServices[i] = &master.MasterServiceAssignment{
			Id:              &common.UUID{Value: ms.ID},
			MasterId:        &common.UUID{Value: ms.MasterID},
			ServiceId:       &common.UUID{Value: ms.ServiceID},
			ServiceName:     convertLocalizedString(ms.ServiceName),
			IsActive:        ms.IsActive,
			CustomPrice:     ms.CustomPrice,
			CustomDuration:  int32(ms.CustomDuration),
			ExperienceLevel: ms.ExperienceLevel,
			PortfolioImages: ms.PortfolioImages,
		}
	}

	return &master.AssignServicesResponse{
		Success:         true,
		AssignedServices: assignedServices,
		Message:         "Services assigned successfully",
	}, nil
}

func (s *MasterServer) RequestPermission(ctx context.Context, req *master.PermissionRequest) (*master.PermissionRequestResponse, error) {
	if req.MasterId == nil || req.Permission == "" {
		return nil, status.Error(codes.InvalidArgument, "master_id and permission are required")
	}

	request := models.PermissionRequest{
		MasterID:      req.MasterId.Value,
		Permission:    req.Permission,
		RequestReason: req.RequestReason,
	}

	permissionRequest, err := s.masterHandler.RequestPermission(request)
	if err != nil {
		return nil, status.Error(codes.Internal, "failed to request permission")
	}

	return &master.PermissionRequestResponse{
		Id:            &common.UUID{Value: permissionRequest.ID},
		MasterId:      &common.UUID{Value: permissionRequest.MasterID},
		Permission:    permissionRequest.Permission,
		RequestReason: permissionRequest.RequestReason,
		Status:        master.PermissionRequestStatus(permissionRequest.Status),
		RequestedAt:   &common.Timestamp{Seconds: permissionRequest.RequestedAt.Unix()},
	}, nil
}

func (s *MasterServer) GetMasterServices(ctx context.Context, req *master.GetMasterServicesRequest) (*master.MasterServicesResponse, error) {
	if req.MasterId == nil {
		return nil, status.Error(codes.InvalidArgument, "master_id is required")
	}

	masterServices, err := s.masterHandler.GetMasterServices(req.MasterId.Value, req.ActiveOnly)
	if err != nil {
		return nil, status.Error(codes.Internal, "failed to get master services")
	}

	services := make([]*master.MasterServiceAssignment, len(masterServices))
	for i, ms := range masterServices {
		services[i] = &master.MasterServiceAssignment{
			Id:              &common.UUID{Value: ms.ID},
			MasterId:        &common.UUID{Value: ms.MasterID},
			ServiceId:       &common.UUID{Value: ms.ServiceID},
			ServiceName:     convertLocalizedString(ms.ServiceName),
			IsActive:        ms.IsActive,
			CustomPrice:     ms.CustomPrice,
			CustomDuration:  int32(ms.CustomDuration),
			ExperienceLevel: ms.ExperienceLevel,
			PortfolioImages: ms.PortfolioImages,
		}
	}

	return &master.MasterServicesResponse{
		Services: services,
	}, nil
}

func (s *MasterServer) CheckMasterPermission(ctx context.Context, req *master.CheckPermissionRequest) (*master.CheckPermissionResponse, error) {
	if req.MasterId == nil || req.Permission == "" {
		return nil, status.Error(codes.InvalidArgument, "master_id and permission are required")
	}

	permission, err := s.masterHandler.CheckMasterPermission(req.MasterId.Value, req.Permission)
	if err != nil {
		return nil, status.Error(codes.Internal, "failed to check permission")
	}

	var grantedAt, expiresAt *common.Timestamp
	if permission.GrantedAt != nil {
		grantedAt = &common.Timestamp{Seconds: permission.GrantedAt.Unix()}
	}
	if permission.ExpiresAt != nil {
		expiresAt = &common.Timestamp{Seconds: permission.ExpiresAt.Unix()}
	}

	return &master.CheckPermissionResponse{
		HasPermission: permission.HasPermission,
		GrantedBy:     permission.GrantedBy,
		GrantedAt:     grantedAt,
		ExpiresAt:     expiresAt,
	}, nil
}

func (s *MasterServer) GetMasterSchedule(ctx context.Context, req *master.GetScheduleRequest) (*master.ScheduleResponse, error) {
	if req.MasterId == nil {
		return nil, status.Error(codes.InvalidArgument, "master_id is required")
	}

	schedule, err := s.masterHandler.GetMasterSchedule(req.MasterId.Value)
	if err != nil {
		return nil, status.Error(codes.Internal, "failed to get master schedule")
	}

	daySchedules := make([]*master.DaySchedule, len(schedule))
	for i, day := range schedule {
		daySchedules[i] = &master.DaySchedule{
			DayOfWeek:  int32(day.DayOfWeek),
			StartTime:  day.StartTime,
			EndTime:    day.EndTime,
			IsWorking:  day.IsWorking,
			BreakStart: day.BreakStart,
			BreakEnd:   day.BreakEnd,
		}
	}

	return &master.ScheduleResponse{
		Schedules: daySchedules,
	}, nil
}

// Helper functions
func convertLocalizedString(ls models.LocalizedString) *common.LocalizedString {
	return &common.LocalizedString{
		Kk: ls.KK,
		Ru: ls.RU,
		En: ls.EN,
	}
}
