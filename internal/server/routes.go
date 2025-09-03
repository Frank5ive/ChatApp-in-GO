package server

import (
	"encoding/json"
	"net/http"

	"github.com/Frank5ive/ChatApp-in-GO/internal/handlers"
	ws "github.com/Frank5ive/ChatApp-in-GO/internal/websocket"
	"github.com/Frank5ive/ChatApp-in-GO/pkg/middleware"
)

func (s *Server) RegisterRoutes() http.Handler {
	router := http.NewServeMux()

	// Health check endpoint
	router.HandleFunc("/ping", handlers.HealthCheckHandler)

	// Users (debug) endpoint - returns connected users
	router.HandleFunc("/users", func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Content-Type", "application/json")
		_ = json.NewEncoder(w).Encode(map[string]interface{}{
			"users": s.connManager.ListUsers(),
		})
	})

	// WebSocket endpoint
	router.HandleFunc("/ws", func(w http.ResponseWriter, r *http.Request) {
		username := r.URL.Query().Get("username")
		if username == "" {
			http.Error(w, "username is required", http.StatusBadRequest)
			return
		}
		upgrader := ws.NewUpgrader()
		conn, err := upgrader.Upgrade(w, r, nil)
		if err != nil {
			return
		}
		ws.HandleConnection(s.connManager, username, conn)
	})

	// Serve static files for the UI
	fs := http.FileServer(http.Dir("./ui"))
	router.Handle("/", fs)

	// Wrap the router with the logging middleware
	return middleware.LoggingMiddleware(router)
}
