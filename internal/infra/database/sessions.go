package database

import (
	"errors"
	"time"

	"gorm.io/gorm"
	"gorm.io/gorm/clause"
)

// Session rows back the HTTP session store so logins survive restarts.
type Session struct {
	ID        string `gorm:"primaryKey"`
	Data      []byte
	ExpiresAt time.Time `gorm:"index"`
}

// SessionStorage implements fiber.Storage on top of the app database.
type SessionStorage struct{ db *gorm.DB }

func NewSessionStorage(db *gorm.DB) *SessionStorage { return &SessionStorage{db: db} }

func (s *SessionStorage) Get(key string) ([]byte, error) {
	var row Session
	err := s.db.Where("id = ? AND expires_at > ?", key, time.Now()).Take(&row).Error
	if errors.Is(err, gorm.ErrRecordNotFound) {
		return nil, nil
	}
	return row.Data, err
}

func (s *SessionStorage) Set(key string, val []byte, exp time.Duration) error {
	if key == "" || len(val) == 0 {
		return nil
	}
	if exp <= 0 {
		exp = 100 * 365 * 24 * time.Hour // fiber.Storage: 0 means no expiry
	}
	now := time.Now()
	s.db.Where("expires_at <= ?", now).Delete(&Session{}) // prune; a failure here is harmless
	return s.db.Clauses(clause.OnConflict{UpdateAll: true}).
		Create(&Session{ID: key, Data: val, ExpiresAt: now.Add(exp)}).Error
}

func (s *SessionStorage) Delete(key string) error {
	return s.db.Delete(&Session{ID: key}).Error
}

func (s *SessionStorage) Reset() error {
	return s.db.Where("true").Delete(&Session{}).Error
}

func (s *SessionStorage) Close() error { return nil }
