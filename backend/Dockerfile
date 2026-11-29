FROM golang:1.25-alpine AS build
WORKDIR /src
COPY backend/go.mod backend/go.sum ./
RUN go mod download
COPY backend/ ./
RUN CGO_ENABLED=0 GOOS=linux go build -trimpath -ldflags="-s -w" -o /out/server ./cmd/server

FROM alpine:3.19
RUN adduser -D -H -u 10001 app
WORKDIR /app
COPY --from=build /out/server /app/server
COPY frontend/ /app/web/
USER app
ENV WEB_DIR=/app/web
EXPOSE 8080
ENTRYPOINT ["/app/server"]