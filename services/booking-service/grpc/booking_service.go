package grpc

import (
	"context"
	"time"

	"github.com/jazyl/platform/proto/booking"
	"github.com/jazyl/platform/proto/common"
	"github.com/jazyl/platform/services/booking-service/handlers"
	"github.com/jazyl/platform/services/booking-service/models"
	"google.golang.org/grpc/codes"
	"google.golang.org/grpc/status"
)

type BookingServer struct {
	booking.UnimplementedBookingServiceServer
	bookingHandler *handlers.BookingHandler
}

func NewBookingServer(bookingHandler *handlers.BookingHandler) *BookingServer {
	return &BookingServer{
		bookingHandler: bookingHandler,
	}
}

func (s *BookingServer) CheckAvailability(ctx context.Context, req *booking.AvailabilityRequest) (*booking.AvailabilityResponse, error) {
	if req.Date == nil {
		return nil, status.Error(codes.InvalidArgument, "date is required")
	}

	params := models.AvailabilityParams{
		Date:         time.Unix(req.Date.Seconds, int64(req.Date.Nanos)),
		MasterIDs:    convertUUIDsToStrings(req.MasterIds),
		ServiceIDs:   convertUUIDsToStrings(req.ServiceIds),
		CategoryID:   req.CategoryId.Value,
		TimeSlots:    req.TimeSlots,
		AvailableOnly: req.AvailableOnly,
	}

	if req.DateRange != nil {
		params.DateRange = &models.DateRange{
			Start: time.Unix(req.DateRange.Start.Seconds, int64(req.DateRange.Start.Nanos)),
			End:   time.Unix(req.DateRange.End.Seconds, int64(req.DateRange.End.Nanos)),
		}
	}

	if req.Duration != nil {
		params.Duration = &models.DurationRange{
			Min: int(req.Duration.Min),
			Max: int(req.Duration.Max),
		}
	}

	if req.PriceRange != nil {
		params.PriceRange = &models.PriceRange{
			Min: req.PriceRange.Min,
			Max: req.PriceRange.Max,
		}
	}

	slots, err := s.bookingHandler.CheckAvailability(params)
	if err != nil {
		return nil, status.Error(codes.Internal, "failed to check availability")
	}

	availabilitySlots := make([]*booking.AvailabilitySlot, len(slots))
	for i, slot := range slots {
		availabilitySlots[i] = &booking.AvailabilitySlot{
			MasterId:    &common.UUID{Value: slot.MasterID},
			MasterName:  slot.MasterName,
			ServiceId:   &common.UUID{Value: slot.ServiceID},
			ServiceName: slot.ServiceName,
			Date:        &common.Timestamp{Seconds: slot.Date.Unix()},
			StartTime:   slot.StartTime,
			EndTime:     slot.EndTime,
			IsAvailable: slot.IsAvailable,
			Price:       slot.Price,
		}
	}

	return &booking.AvailabilityResponse{
		Slots: availabilitySlots,
	}, nil
}

func (s *BookingServer) CreateBooking(ctx context.Context, req *booking.BookingRequest) (*booking.BookingResponse, error) {
	if req.ClientId == nil || req.MasterId == nil || req.ServiceId == nil {
		return nil, status.Error(codes.InvalidArgument, "client_id, master_id, and service_id are required")
	}

	if req.BookingDate == nil {
		return nil, status.Error(codes.InvalidArgument, "booking_date is required")
	}

	data := models.CreateBookingData{
		ClientID:    req.ClientId.Value,
		MasterID:    req.MasterId.Value,
		ServiceID:   req.ServiceId.Value,
		BookingDate: time.Unix(req.BookingDate.Seconds, int64(req.BookingDate.Nanos)),
		StartTime:   req.StartTime,
		Duration:    int(req.Duration),
		Notes:       req.Notes,
		DiscountID:  req.DiscountId.Value,
	}

	booking, err := s.bookingHandler.CreateBooking(data)
	if err != nil {
		return nil, status.Error(codes.Internal, "failed to create booking")
	}

	return &booking.BookingResponse{
		Booking: convertBookingToProto(booking),
		Success: true,
		Message: "Booking created successfully",
	}, nil
}

func (s *BookingServer) UpdateBooking(ctx context.Context, req *booking.UpdateBookingRequest) (*booking.BookingResponse, error) {
	if req.BookingId == nil {
		return nil, status.Error(codes.InvalidArgument, "booking_id is required")
	}

	data := models.UpdateBookingData{
		NewDate: time.Unix(req.NewDate.Seconds, int64(req.NewDate.Nanos)),
		NewTime: req.NewTime,
		Notes:   req.Notes,
	}

	booking, err := s.bookingHandler.UpdateBooking(req.BookingId.Value, data)
	if err != nil {
		return nil, status.Error(codes.Internal, "failed to update booking")
	}

	return &booking.BookingResponse{
		Booking: convertBookingToProto(booking),
		Success: true,
		Message: "Booking updated successfully",
	}, nil
}

func (s *BookingServer) CancelBooking(ctx context.Context, req *booking.CancelBookingRequest) (*booking.CancelBookingResponse, error) {
	if req.BookingId == nil {
		return nil, status.Error(codes.InvalidArgument, "booking_id is required")
	}

	err := s.bookingHandler.CancelBooking(req.BookingId.Value, req.Reason, req.CancelledBy.Value)
	if err != nil {
		return nil, status.Error(codes.Internal, "failed to cancel booking")
	}

	return &booking.CancelBookingResponse{
		Success: true,
		Message: "Booking cancelled successfully",
	}, nil
}

func (s *BookingServer) GetBooking(ctx context.Context, req *booking.GetBookingRequest) (*booking.BookingResponse, error) {
	if req.BookingId == nil {
		return nil, status.Error(codes.InvalidArgument, "booking_id is required")
	}

	booking, err := s.bookingHandler.GetBooking(req.BookingId.Value)
	if err != nil {
		return nil, status.Error(codes.NotFound, "booking not found")
	}

	return &booking.BookingResponse{
		Booking: convertBookingToProto(booking),
		Success: true,
		Message: "Booking retrieved successfully",
	}, nil
}

func (s *BookingServer) SearchBookings(ctx context.Context, req *booking.SearchBookingsRequest) (*booking.SearchBookingsResponse, error) {
	if req.TenantId == nil {
		return nil, status.Error(codes.InvalidArgument, "tenant_id is required")
	}

	params := models.BookingSearchParams{
		TenantID: req.TenantId.Value,
		ClientID: req.ClientId.Value,
		MasterID: req.MasterId.Value,
		ServiceID: req.ServiceId.Value,
		Status:   models.BookingStatus(req.Status),
	}

	if req.DateRange != nil {
		params.DateRange = &models.DateRange{
			Start: time.Unix(req.DateRange.Start.Seconds, int64(req.DateRange.Start.Nanos)),
			End:   time.Unix(req.DateRange.End.Seconds, int64(req.DateRange.End.Nanos)),
		}
	}

	bookings, pagination, err := s.bookingHandler.SearchBookings(params)
	if err != nil {
		return nil, status.Error(codes.Internal, "failed to search bookings")
	}

	bookingProtos := make([]*booking.Booking, len(bookings))
	for i, b := range bookings {
		bookingProtos[i] = convertBookingToProto(b)
	}

	return &booking.SearchBookingsResponse{
		Bookings: bookingProtos,
		PageInfo: &common.PageResponse{
			Total:       pagination.Total,
			Page:        pagination.Page,
			PageSize:    pagination.PageSize,
			TotalPages:  pagination.TotalPages,
			HasNext:     pagination.HasNext,
			HasPrevious: pagination.HasPrevious,
		},
	}, nil
}

// Helper functions
func convertBookingToProto(b *models.Booking) *booking.Booking {
	return &booking.Booking{
		Id:            &common.UUID{Value: b.ID},
		TenantId:      &common.UUID{Value: b.TenantID},
		ClientId:      &common.UUID{Value: b.ClientID},
		MasterId:      &common.UUID{Value: b.MasterID},
		ServiceId:     &common.UUID{Value: b.ServiceID},
		BookingDate:   &common.Timestamp{Seconds: b.BookingDate.Unix()},
		StartTime:     b.StartTime,
		EndTime:       b.EndTime,
		Duration:      int32(b.Duration),
		Status:        booking.BookingStatus(b.Status),
		Price:         b.Price,
		DiscountAmount: b.DiscountAmount,
		FinalPrice:    b.FinalPrice,
		Notes:         b.Notes,
		ClientNotes:   b.ClientNotes,
		MasterNotes:   b.MasterNotes,
	}
}

func convertUUIDsToStrings(uuids []*common.UUID) []string {
	strings := make([]string, len(uuids))
	for i, uuid := range uuids {
		strings[i] = uuid.Value
	}
	return strings
}
