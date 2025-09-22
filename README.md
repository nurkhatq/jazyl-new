# Jazyl - Multi-Tenant Booking Platform

## ÌøóÔ∏è Architecture Overview

A production-ready microservices platform for multi-tenant booking systems (barbershops, salons, clinics) with advanced master management, permission systems, and booking filters.

## Ì∫Ä Quick Start

### Prerequisites
- Docker & Docker Compose
- Domain configured (jazyl.tech)
- SSL certificates (optional for local development)

### Installation

1. Clone the repository:
```bash
git clone https://github.com/yourusername/jazyl-platform.git
cd jazyl-platform
```

2. Copy environment variables:
```bash
cp .env.example .env
# Edit .env with your configuration
```

3. Build and start services:
```bash
make build
make up
```

4. Access the platform:
- Platform: https://platform.jazyl.tech
- Owner Dashboard: https://owner.{tenant}.jazyl.tech
- Master Dashboard: https://master.{tenant}.jazyl.tech
- Public Booking: https://{tenant}.jazyl.tech
- API Gateway: https://api.jazyl.tech

## ÌøõÔ∏è Services Architecture

### Core Services (Go)
- **API Gateway** - Entry point, routing, rate limiting
- **Auth Service** - Authentication, JWT management
- **Booking Service** - High-load booking operations

### Business Services (FastAPI)
- **Tenant Service** - Multi-tenancy management
- **Master Service** - Master profiles, permissions
- **Service Catalog** - Services and pricing
- **User Service** - User management
- **Discount Service** - Promotions and discounts
- **Customization Service** - Theme customization

### Support Services (Node.js)
- **Notification Service** - Email notifications
- **Analytics Service** - Real-time metrics

### Frontend (Next.js 14)
- SSR with TypeScript
- Tailwind CSS
- i18n (Kazakh, Russian, English)

## Ì±• User Roles & Permissions

### Roles
- **Super Admin** - Platform management
- **Owner** - Business owner with full control
- **Master** - Service provider with configurable permissions
- **Client** - End user

### Master Permissions System
Masters can request permissions from owners for:
- Profile management
- Schedule management
- Service management
- Booking operations
- Client interactions
- Analytics access

### Master-Service Relationships
- Many-to-many relationship
- Custom pricing per master
- Custom duration per service
- Service assignment by owner

## Ì≥Ö Advanced Booking Features

### Filtering Options
- By date/date range
- By master(s)
- By service(s)
- By category
- By time slots
- By price range
- Available slots only

## Ìºç Internationalization

### Supported Languages
- Kazakh (kk)
- Russian (ru)
- English (en)

### Currency Display
- KZT, RUB, USD (display only)

## Ì¥ß Development

### Running Individual Services
```bash
# Start only database and Redis
docker-compose up postgres redis

# Run specific service
docker-compose up auth-service
```

### Database Migrations
```bash
make migrate
```

### View Logs
```bash
make logs
# Or specific service
docker-compose logs -f auth-service
```

### Testing
```bash
make test
```

## Ì≥ä API Documentation

### Authentication
All API requests require JWT token in header:
```
Authorization: Bearer <token>
```

### Key Endpoints

#### Master Management
- `POST /api/masters` - Create master
- `PUT /api/masters/{id}` - Update master
- `POST /api/masters/{id}/services` - Assign services
- `PUT /api/masters/{id}/permissions` - Update permissions
- `POST /api/masters/{id}/permission-requests` - Request permission

#### Booking
- `GET /api/bookings/availability` - Check availability
- `GET /api/bookings/search` - Search with filters
- `POST /api/bookings` - Create booking

#### Service-Master Relationships
- `GET /api/services/{id}/masters` - Masters providing service
- `GET /api/masters/{id}/services` - Services by master

## Ì¥í Security

- JWT-based authentication
- Rate limiting (100 req/min per IP)
- gRPC for internal communication
- SSL/TLS encryption
- Environment-based configuration

## Ì≥à Performance

- Handle 10,000+ req/min
- gRPC response < 50ms
- REST response < 200ms (95%)
- Database connection pooling
- Redis caching

## Ìª†Ô∏è Troubleshooting

### Services not starting
Check logs: `docker-compose logs <service-name>`

### Database connection issues
Ensure PostgreSQL is running: `docker-compose ps postgres`

### Permission denied
Check file permissions: `chmod +x scripts/*.sh`

## Ì≥ù License

MIT License - see LICENSE file for details

## Ì±• Contributing

Please read CONTRIBUTING.md for details on our code of conduct and the process for submitting pull requests.

## Ì≥ß Support

For support, email support@jazyl.tech
