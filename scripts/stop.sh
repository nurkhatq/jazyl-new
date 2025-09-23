#!/bin/bash

# Stop script for Jazyl Platform
# This script stops all running services

echo "🛑 Stopping Jazyl Platform services..."

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m' # No Color

# Function to print colored output
print_status() {
    echo -e "${GREEN}[INFO]${NC} $1"
}

print_warning() {
    echo -e "${YELLOW}[WARNING]${NC} $1"
}

print_error() {
    echo -e "${RED}[ERROR]${NC} $1"
}

# Function to stop a service
stop_service() {
    local service_name=$1
    
    if [ -f "logs/${service_name}.pid" ]; then
        local pid=$(cat "logs/${service_name}.pid")
        
        if kill -0 $pid 2>/dev/null; then
            print_status "Stopping $service_name (PID: $pid)..."
            kill $pid
            
            # Wait for graceful shutdown
            sleep 2
            
            # Force kill if still running
            if kill -0 $pid 2>/dev/null; then
                print_warning "Force killing $service_name..."
                kill -9 $pid
            fi
            
            print_status "$service_name stopped"
        else
            print_warning "$service_name is not running"
        fi
        
        rm -f "logs/${service_name}.pid"
    else
        print_warning "No PID file found for $service_name"
    fi
}

# Stop all services
services=(
    "frontend"
    "auth-service"
    "booking-service"
    "master-service"
    "customization-service"
    "discount-service"
    "service-catalog"
    "user-service"
    "tenant-service"
    "analytics-service"
    "notification-service"
)

print_status "Stopping application services..."
for service in "${services[@]}"; do
    stop_service "$service"
done

# Stop infrastructure services
print_status "Stopping infrastructure services..."
docker-compose down

print_status "All services stopped! ✅"
