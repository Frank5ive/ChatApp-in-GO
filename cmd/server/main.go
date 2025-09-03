package main

import (
	"log"

	"github.com/Frank5ive/ChatApp-in-GO/internal/db"
	"github.com/Frank5ive/ChatApp-in-GO/internal/server"
	"github.com/Frank5ive/ChatApp-in-GO/internal/websocket"
)

func main() {
	database, err := db.NewDB("db.json")
	if err != nil {
		log.Fatalf("failed to initialize database: %v", err)
	}

	connManager := websocket.NewConnectionManager()

	srv := server.NewServer(8080, database, connManager)
	err = srv.Start()
	if err != nil {
		log.Fatalf("failed to start server: %v", err)
	}
}
