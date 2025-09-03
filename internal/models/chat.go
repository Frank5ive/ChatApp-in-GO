package models

// Chat represents a conversation between two or more users.
type Chat struct {
	ID             string   `json:"id"`
	ParticipantIDs []string `json:"participant_ids"`
	MessageIDs     []string `json:"message_ids"`
}
