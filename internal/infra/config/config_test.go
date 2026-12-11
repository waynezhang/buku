package config

import (
	"testing"

	"github.com/stretchr/testify/assert"
)

func TestLoad(t *testing.T) {
	t.Setenv("DB_PATH", "/db-path")
	t.Setenv("DEBUG", "true")
	t.Setenv("LISTEN_PORT", ":9999")
	t.Setenv("BUKU_USERNAME", "u")
	t.Setenv("BUKU_PASSWORD", "p")

	c, err := Load()
	assert.NoError(t, err)
	assert.Equal(t, c.DatabasePath, "/db-path")
	assert.Equal(t, c.Debug, true)
	assert.Equal(t, c.ListenPort, ":9999")
	assert.False(t, c.AuthDisabled)
	assert.False(t, c.CookieSecure)
}

func TestCookieSecureDefault(t *testing.T) {
	t.Setenv("DEBUG", "false")
	t.Setenv("LISTEN_PORT", "127.0.0.1:9000")
	t.Setenv("BUKU_USERNAME", "")
	t.Setenv("BUKU_PASSWORD", "")

	c, err := Load()
	assert.NoError(t, err)
	assert.True(t, c.CookieSecure)

	t.Setenv("COOKIE_SECURE", "false")
	c, err = Load()
	assert.NoError(t, err)
	assert.False(t, c.CookieSecure)
}

func TestResolveAuth(t *testing.T) {
	cases := []struct {
		name       string
		user, pass string
		listen     string
		explicit   bool
		wantErr    bool
		wantDisabl bool
	}{
		{"both set", "u", "p", ":9000", false, false, false},
		{"only user", "u", "", "127.0.0.1:9000", false, true, false},
		{"only pass", "", "p", "127.0.0.1:9000", false, true, false},
		{"none, loopback v4", "", "", "127.0.0.1:9000", false, false, true},
		{"none, loopback v6", "", "", "[::1]:9000", false, false, true},
		{"none, localhost", "", "", "localhost:9000", false, false, true},
		{"none, all interfaces", "", "", ":9000", false, true, false},
		{"none, lan ip", "", "", "192.168.1.2:9000", false, true, false},
		{"none, explicit opt-in", "", "", ":9000", true, false, true},
	}
	for _, tc := range cases {
		t.Run(tc.name, func(t *testing.T) {
			c := Config{Username: tc.user, Password: tc.pass, ListenPort: tc.listen}
			err := c.resolveAuth(tc.explicit)
			if tc.wantErr {
				assert.Error(t, err)
				return
			}
			assert.NoError(t, err)
			assert.Equal(t, tc.wantDisabl, c.AuthDisabled)
		})
	}
}
