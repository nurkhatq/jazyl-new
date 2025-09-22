#!/bin/bash
# Database initialization script

set -e

echo "🚀 Initializing Jazyl Platform Database..."

# Wait for PostgreSQL to be ready
until pg_isready -h postgres -p 5432 -U $DB_USER
do
  echo "Waiting for PostgreSQL to be ready..."
  sleep 2
done

echo "✅ PostgreSQL is ready!"

# Create database if it doesn't exist
psql -h postgres -U $DB_USER -tc "SELECT 1 FROM pg_database WHERE datname = '$DB_NAME'" | grep -q 1 || psql -h postgres -U $DB_USER -c "CREATE DATABASE $DB_NAME"

echo "✅ Database $DB_NAME exists!"

# Run migrations
psql -h postgres -U $DB_USER -d $DB_NAME -f /docker-entrypoint-initdb.d/01-schema.sql

echo "✅ Database schema created!"

# Run seeds if in development
if [ "$NODE_ENV" = "development" ]; then
  echo "Running development seeds..."
  psql -h postgres -U $DB_USER -d $DB_NAME -f /docker-entrypoint-initdb.d/seeds/01-tenants.sql
  psql -h postgres -U $DB_USER -d $DB_NAME -f /docker-entrypoint-initdb.d/seeds/02-users.sql
  psql -h postgres -U $DB_USER -d $DB_NAME -f /docker-entrypoint-initdb.d/seeds/03-services.sql
  echo "✅ Development data seeded!"
fi

echo "🎉 Database initialization complete!"
