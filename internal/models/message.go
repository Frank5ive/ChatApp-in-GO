package models

import "time"

// Message defines the structure for a stored chat message.
type Message struct {
	ID          string    `json:"id"`
	ChatID      string    `json:"chat_id"`
	SenderID    string    `json:"sender_id"`
	Content     string    `json:"content"` // This will be the encrypted content
	Timestamp   time.Time `json:"timestamp"`
}
