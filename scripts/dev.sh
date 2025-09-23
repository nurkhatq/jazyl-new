#!/bin/bash

# Development startup script for Jazyl Platform
# This script starts all services in development mode

set -e

echo "🚀 Starting Jazyl Platform in development mode..."

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

# Function to print colored output
print_status() {
    echo -e "${GREEN}[INFO]${NC} $1"
}

print_service() {
    echo -e "${BLUE}[SERVICE]${NC} $1"
}

print_warning() {
    echo -e "${YELLOW}[WARNING]${NC} $1"
}

print_error() {
    echo -e "${RED}[ERROR]${NC} $1"
}

# Function to start a service
start_service() {
    local service_name=$1
    local service_path=$2
    local start_command=$3
    local port=$4
    
    print_service "Starting $service_name on port $port..."
    
    cd "$service_path"
    
    # Run in background
    $start_command > "../../logs/${service_name}.log" 2>&1 &
    local pid=$!
    
    # Save PID for cleanup
    echo $pid > "../../logs/${service_name}.pid"
    
    cd - > /dev/null
    
    print_status "$service_name started with PID $pid"
}

# Create logs directory
mkdir -p logs

# Start infrastructure services
print_status "Starting infrastructure services..."
docker-compose up -d postgres redis nginx

# Wait for infrastructure to be ready
print_status "Waiting for infrastructure services to be ready..."
sleep 5

# Start backend services
print_status "Starting backend services..."

# Go services
start_service "auth-service" "services/auth-service" "go run main.go" "8001"
start_service "booking-service" "services/booking-service" "go run main.go" "8002"
start_service "master-service" "services/master-service" "python3 main.py" "8003"

# Python services
start_service "customization-service" "services/customization-service" "python3 main.py" "8004"
start_service "discount-service" "services/discount-service" "python3 main.py" "8005"
start_service "service-catalog" "services/service-catalog" "python3 main.py" "8006"
start_service "user-service" "services/user-service" "python3 main.py" "8007"
start_service "tenant-service" "services/tenant-service" "python3 main.py" "8008"

# Node.js services
start_service "analytics-service" "services/analytics-service" "node src/index.js" "8009"
start_service "notification-service" "services/notification-service" "node src/index.js" "8010"

# Start frontend
print_status "Starting frontend..."
cd frontend
npm run dev > "../logs/frontend.log" 2>&1 &
frontend_pid=$!
echo $frontend_pid > "../logs/frontend.pid"
cd ..

print_status "All services started! 🎉"
print_status ""
print_status "Services are running on:"
print_status "- Frontend: http://localhost:3000"
print_status "- API Gateway: http://localhost:8080"
print_status "- Auth Service: http://localhost:8001"
print_status "- Booking Service: http://localhost:8002"
print_status "- Master Service: http://localhost:8003"
print_status "- Customization Service: http://localhost:8004"
print_status "- Discount Service: http://localhost:8005"
print_status "- Service Catalog: http://localhost:8006"
print_status "- User Service: http://localhost:8007"
print_status "- Tenant Service: http://localhost:8008"
print_status "- Analytics Service: http://localhost:8009"
print_status "- Notification Service: http://localhost:8010"
print_status ""
print_status "Logs are available in the logs/ directory"
print_status "To stop all services, run: ./scripts/stop.sh"
