module github.com/jazyl/auth-service

go 1.21

require (
    github.com/gin-gonic/gin v1.9.1
    github.com/golang-jwt/jwt/v4 v4.5.0
    github.com/jackc/pgx/v5 v5.5.1
    github.com/go-redis/redis/v8 v8.11.5
    github.com/joho/godotenv v1.5.1
    github.com/jazyl-new/shared/proto v0.0.0
    golang.org/x/crypto v0.17.0
    google.golang.org/grpc v1.60.1
    google.golang.org/protobuf v1.32.0
)

replace github.com/jazyl-new/shared/proto => ../../shared/proto/github.com/jazyl-new/shared/proto
