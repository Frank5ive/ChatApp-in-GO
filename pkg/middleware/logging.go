package middleware

import (
	"net/http"
	"time"

	"github.com/Frank5ive/ChatApp-in-GO/internal/utils"
)

// LoggingMiddleware logs the details of each incoming HTTP request.
func LoggingMiddleware(next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		start := time.Now()

		// Serve the request
		next.ServeHTTP(w, r)

		// Log the request details
		utils.InfoLogger.Printf(
			"%s %s %s",
			r.Method,
			r.RequestURI,
			time.Since(start),
		)
	})
}
