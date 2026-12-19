package database

import (
	"testing"
	"time"

	"github.com/stretchr/testify/assert"
)

func TestSessionStorage(t *testing.T) {
	db, err := Load(":memory:")
	assert.Nil(t, err)
	s := NewSessionStorage(db)

	v, err := s.Get("missing")
	assert.Nil(t, err)
	assert.Nil(t, v)

	assert.Nil(t, s.Set("a", []byte("1"), time.Hour))
	assert.Nil(t, s.Set("a", []byte("2"), time.Hour)) // overwrite
	v, _ = s.Get("a")
	assert.Equal(t, []byte("2"), v)

	assert.Nil(t, s.Set("old", []byte("x"), time.Hour))
	db.Model(&Session{}).Where("id = ?", "old").Update("expires_at", time.Now().Add(-time.Minute))
	v, _ = s.Get("old")
	assert.Nil(t, v, "expired session must not be returned")

	assert.Nil(t, s.Delete("a"))
	v, _ = s.Get("a")
	assert.Nil(t, v)
}
