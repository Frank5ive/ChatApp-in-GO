package server

import (
	"fmt"
	"net"
	"net/http"
	"time"

	"github.com/Frank5ive/ChatApp-in-GO/internal/db"
	"github.com/Frank5ive/ChatApp-in-GO/internal/websocket"
)

// Server holds the dependencies for the HTTP server.
type Server struct {
	port        int
	db          *db.DB
	connManager *websocket.ConnectionManager
}

// NewServer creates a new instance of the server.
func NewServer(port int, db *db.DB, connManager *websocket.ConnectionManager) *Server {
	return &Server{
		port:        port,
		db:          db,
		connManager: connManager,
	}
}

// Start initializes and runs the HTTP server.
func (s *Server) Start() error {
	httpServer := &http.Server{
		Addr:         fmt.Sprintf(":%d", s.port),
		Handler:      s.RegisterRoutes(),
		IdleTimeout:  time.Minute,
		ReadTimeout:  10 * time.Second,
		WriteTimeout: 30 * time.Second,
	}

	fmt.Println("Server starting...")
	fmt.Println("Access URLs:")

	// Print localhost
	fmt.Printf("- http://localhost:%d\n", s.port)

	// Print local network IPs
	ifaces, err := net.Interfaces()
	if err == nil {
		for _, i := range ifaces {
			addrs, err := i.Addrs()
			if err == nil {
				for _, addr := range addrs {
					var ip net.IP
					switch v := addr.(type) {
					case *net.IPNet:
						ip = v.IP
					case *net.IPAddr:
						ip = v.IP
					}

					if ip != nil && ip.To4() != nil && !ip.IsLoopback() {
						fmt.Printf("- http://%s:%d\n", ip.String(), s.port)
					}
				}
			}
		}
	}

	fmt.Printf("\nListening on port %d\n", s.port)
	return httpServer.ListenAndServe()
}
