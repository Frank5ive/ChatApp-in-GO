package db

import (
	"encoding/json"
	"os"
	"sync"

	"github.com/Frank5ive/ChatApp-in-GO/internal/models"
)

// Database represents the structure of our JSON database.
type Database struct {
	Users    []models.User    `json:"users"`
	Chats    []models.Chat    `json:"chats"`
	Messages []models.Message `json:"messages"`
}

// DB holds the database instance and a mutex for thread-safe access.
type DB struct {
	Path string
	mu   sync.RWMutex
	data Database
}

// NewDB initializes a new database connection.
func NewDB(path string) (*DB, error) {
	db := &DB{
		Path: path,
	}
	if err := db.load(); err != nil {
		return nil, err
	}
	return db, nil
}

// load reads the database file from disk.
func (db *DB) load() error {
	db.mu.Lock()
	defer db.mu.Unlock()

	file, err := os.ReadFile(db.Path)
	if err != nil {
		if os.IsNotExist(err) {
			// If file doesn't exist, initialize with empty data
			db.data = Database{}
			return nil
		}
		return err
	}

	return json.Unmarshal(file, &db.data)
}

// save writes the current database state to disk.
func (db *DB) save() error {
	db.mu.RLock()
	defer db.mu.RUnlock()

	data, err := json.MarshalIndent(db.data, "", "  ")
	if err != nil {
		return err
	}

	return os.WriteFile(db.Path, data, 0644)
}

// For now, we will just expose the save method. 
// We will add specific data manipulation methods later.
func (db *DB) Save() error {
    return db.save()
}
