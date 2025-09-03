package websocket

import (
	"encoding/json"
	"fmt"
	"net/http"
	"time"

	"github.com/gorilla/websocket"
)

// Event represents a WS event payload.
type Event struct {
	Type      string      `json:"type"`
	Author    string      `json:"author,omitempty"`
	To        string      `json:"to,omitempty"`
	Content   string      `json:"content,omitempty"`
	Users     []string    `json:"users,omitempty"`
	CreatedAt time.Time   `json:"created_at,omitempty"`
	Data      interface{} `json:"data,omitempty"`
}

var defaultUpgrader = websocket.Upgrader{
	CheckOrigin: func(r *http.Request) bool { return true },
}

// NewUpgrader returns a websocket upgrader.
func NewUpgrader() *websocket.Upgrader {
	up := defaultUpgrader
	return &up
}

// HandleConnection upgrades and manages a client connection lifecycle.
func HandleConnection(cm *ConnectionManager, username string, conn *websocket.Conn) {
	fmt.Printf("[ws] connect: %s\n", username)
	client := NewClient(username, conn)
	cmsend := func(ev Event) {
		b, _ := json.Marshal(ev)
		select {
		case client.Send <- b:
		default:
		}
	}

	// Register client
	cm.Register(username, client)

	// Send initial user list to the new client
	cmsend(Event{Type: "users", Users: cm.ListUsers()})

	// Broadcast presence to everyone
	cm.Broadcast(mustJSON(Event{Type: "presence", Author: username, Content: "joined"}))

	// Start writer goroutine
	go writer(client)

	// Reader loop
	reader(cm, client)
}

func writer(c *Client) {
	defer func() {
		_ = c.Conn.Close()
	}()
	for msg := range c.Send {
		c.Conn.SetWriteDeadline(time.Now().Add(writeWait))
		if err := c.Conn.WriteMessage(websocket.TextMessage, msg); err != nil {
			return
		}
	}
}

func reader(cm *ConnectionManager, c *Client) {
	defer func() {
		cm.Unregister(c.UserID)
		fmt.Printf("[ws] disconnect: %s\n", c.UserID)
		cm.Broadcast(mustJSON(Event{Type: "presence", Author: c.UserID, Content: "left"}))
		_ = c.Conn.Close()
	}()

	c.Conn.SetReadLimit(maxMessageSize)
	c.Conn.SetReadDeadline(time.Now().Add(pongWait))
	c.Conn.SetPongHandler(func(string) error {
		c.Conn.SetReadDeadline(time.Now().Add(pongWait))
		return nil
	})

	for {
		_, data, err := c.Conn.ReadMessage()
		if err != nil {
			break
		}

		var ev Event
		if err := json.Unmarshal(data, &ev); err != nil {
			continue
		}

		switch ev.Type {
		case "ping":
			// ignore
		case "message":
			// private message to ev.To
			if ev.Content == "" || ev.To == "" {
				continue
			}
			ev.Author = c.UserID
			ev.CreatedAt = time.Now()
			// deliver to recipient if online
			if rcpt, ok := cm.GetClient(ev.To); ok {
				b, _ := json.Marshal(ev)
				select {
				case rcpt.Send <- b:
				default:
				}
				fmt.Printf("[ws] %s -> %s: %q\n", ev.Author, ev.To, ev.Content)
			}
			// do not echo back to sender; sender already renders locally
		case "list":
			// send current users list
			b, _ := json.Marshal(Event{Type: "users", Users: cm.ListUsers()})
			select {
			case c.Send <- b:
			default:
			}
		default:
			// Assume raw content-only message (compat)
			if ev.Content != "" {
				b, _ := json.Marshal(Event{Type: "message", Author: c.UserID, Content: ev.Content, CreatedAt: time.Now()})
				select {
				case c.Send <- b:
				default:
				}
			}
		}
	}
}

func mustJSON(v interface{}) []byte {
	b, _ := json.Marshal(v)
	return b
}
