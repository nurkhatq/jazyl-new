#!/bin/bash

# Jazyl Platform Setup Script
# This script sets up the development environment for the Jazyl platform

set -e

echo "🚀 Setting up Jazyl Platform..."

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

# Check if Docker is installed
check_docker() {
    if ! command -v docker &> /dev/null; then
        print_error "Docker is not installed. Please install Docker first."
        exit 1
    fi
    
    if ! command -v docker-compose &> /dev/null; then
        print_error "Docker Compose is not installed. Please install Docker Compose first."
        exit 1
    fi
    
    print_status "Docker and Docker Compose are installed"
}

# Check if required tools are installed
check_tools() {
    local tools=("node" "npm" "python3" "pip3" "go")
    
    for tool in "${tools[@]}"; do
        if ! command -v $tool &> /dev/null; then
            print_warning "$tool is not installed. Some services may not work properly."
        else
            print_status "$tool is installed"
        fi
    done
}

# Create environment files
create_env_files() {
    print_status "Creating environment files..."
    
    # Frontend .env.local
    if [ ! -f "frontend/.env.local" ]; then
        cat > frontend/.env.local << EOF
NEXT_PUBLIC_API_URL=http://localhost:8080
NEXT_PUBLIC_WS_URL=ws://localhost:8080
EOF
        print_status "Created frontend/.env.local"
    fi
    
    # Services .env files
    for service in auth-service booking-service master-service customization-service discount-service service-catalog user-service tenant-service; do
        if [ ! -f "services/$service/.env" ]; then
            cat > services/$service/.env << EOF
# Database
DATABASE_URL=postgres://jazyl:jazyl123@localhost:5432/jazyl_db

# Redis
REDIS_URL=redis://localhost:6379

# JWT
JWT_SECRET=your-jwt-secret-key-here
JWT_EXPIRES_IN=24h

# Service specific
PORT=8000
ENV=development
EOF
            print_status "Created services/$service/.env"
        fi
    done
}

# Install frontend dependencies
install_frontend_deps() {
    print_status "Installing frontend dependencies..."
    cd frontend
    npm install
    cd ..
}

# Install service dependencies
install_service_deps() {
    print_status "Installing service dependencies..."
    
    # Python services
    for service in customization-service discount-service service-catalog user-service tenant-service; do
        if [ -f "services/$service/requirements.txt" ]; then
            print_status "Installing Python dependencies for $service..."
            cd "services/$service"
            pip3 install -r requirements.txt
            cd ../..
        fi
    done
    
    # Node.js services
    for service in analytics-service notification-service; do
        if [ -f "services/$service/package.json" ]; then
            print_status "Installing Node.js dependencies for $service..."
            cd "services/$service"
            npm install
            cd ../..
        fi
    done
    
    # Go services (download dependencies)
    for service in auth-service booking-service master-service; do
        if [ -f "services/$service/go.mod" ]; then
            print_status "Downloading Go dependencies for $service..."
            cd "services/$service"
            go mod tidy
            cd ../..
        fi
    done
}

# Setup database
setup_database() {
    print_status "Setting up database..."
    
    # Start PostgreSQL and Redis
    docker-compose up -d postgres redis
    
    # Wait for services to be ready
    print_status "Waiting for database to be ready..."
    sleep 10
    
    # Run migrations and seeds
    if [ -f "database/seed_all.sql" ]; then
        print_status "Running database seeds..."
        docker-compose exec -T postgres psql -U jazyl -d jazyl_db < database/seed_all.sql
    fi
}

# Generate certificates for HTTPS (optional)
generate_certificates() {
    print_status "Generating SSL certificates for local development..."
    
    if [ ! -d "nginx/certs" ]; then
        mkdir -p nginx/certs
    fi
    
    # Generate self-signed certificate
    openssl req -x509 -nodes -days 365 -newkey rsa:2048 \
        -keyout nginx/certs/jazyl.key \
        -out nginx/certs/jazyl.crt \
        -subj "/C=KZ/ST=Almaty/L=Almaty/O=Jazyl/CN=localhost" \
        2>/dev/null || print_warning "Could not generate SSL certificates. You may need to install OpenSSL."
}

# Main setup function
main() {
    print_status "Starting Jazyl Platform setup..."
    
    check_docker
    check_tools
    create_env_files
    install_frontend_deps
    install_service_deps
    setup_database
    generate_certificates
    
    print_status "Setup completed successfully! 🎉"
    print_status ""
    print_status "Next steps:"
    print_status "1. Update the .env files with your specific configuration"
    print_status "2. Run 'make dev' to start all services"
    print_status "3. Open http://localhost:3000 to access the frontend"
    print_status ""
    print_status "Available services:"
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
}

# Run main function
main "$@"
