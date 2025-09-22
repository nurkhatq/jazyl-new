#!/bin/bash
# Service health check script

echo "🏥 Checking service health..."

# Check PostgreSQL
if pg_isready -h postgres -p 5432 -U $DB_USER > /dev/null 2>&1; then
  echo "✅ PostgreSQL: Healthy"
else
  echo "❌ PostgreSQL: Unhealthy"
fi

# Check Redis
if redis-cli -h redis -a $REDIS_PASSWORD ping > /dev/null 2>&1; then
  echo "✅ Redis: Healthy"
else
  echo "❌ Redis: Unhealthy"
fi

# Check API Gateway
if curl -f http://api-gateway:8080/health > /dev/null 2>&1; then
  echo "✅ API Gateway: Healthy"
else
  echo "❌ API Gateway: Unhealthy"
fi

# Check Frontend
if curl -f http://frontend:3000 > /dev/null 2>&1; then
  echo "✅ Frontend: Healthy"
else
  echo "❌ Frontend: Unhealthy"
fi

echo "Health check complete!"