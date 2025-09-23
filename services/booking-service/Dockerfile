FROM golang:1.23-alpine AS builder

WORKDIR /app
COPY go.mod ./
COPY go.sum* ./
COPY ../../shared/proto ./shared/proto
RUN go mod download

COPY . .
RUN CGO_ENABLED=0 GOOS=linux go build -a -installsuffix cgo -o main .

FROM alpine:latest
RUN apk --no-cache add ca-certificates
WORKDIR /root/

COPY --from=builder /app/main .
EXPOSE 8002 50003

CMD ["./main"]
