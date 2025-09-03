package websocket

import "sync"

// ConnectionManager manages active WebSocket clients.
type ConnectionManager struct {
	// Maps userID to the active client connection.
	clients map[string]*Client
	mu      sync.RWMutex
}

// NewConnectionManager creates a new ConnectionManager.
func NewConnectionManager() *ConnectionManager {
	return &ConnectionManager{
		clients: make(map[string]*Client),
	}
}

// Register adds a client to the manager.
func (cm *ConnectionManager) Register(userID string, client *Client) {
	cm.mu.Lock()
	defer cm.mu.Unlock()
	cm.clients[userID] = client
}

// Unregister removes a client from the manager.
func (cm *ConnectionManager) Unregister(userID string) {
	cm.mu.Lock()
	defer cm.mu.Unlock()
	delete(cm.clients, userID)
}

// GetClient retrieves a client by their user ID.
func (cm *ConnectionManager) GetClient(userID string) (*Client, bool) {
	cm.mu.RLock()
	defer cm.mu.RUnlock()
	client, ok := cm.clients[userID]
	return client, ok
}

// ListUsers returns the list of connected user IDs.
func (cm *ConnectionManager) ListUsers() []string {
	cm.mu.RLock()
	defer cm.mu.RUnlock()
	users := make([]string, 0, len(cm.clients))
	for uid := range cm.clients {
		users = append(users, uid)
	}
	return users
}

// Broadcast sends a JSON payload to all connected clients.
func (cm *ConnectionManager) Broadcast(payload []byte) {
	cm.mu.RLock()
	defer cm.mu.RUnlock()
	for _, c := range cm.clients {
		select {
		case c.Send <- payload:
		default:
			// drop if buffer full
		}
	}
}
