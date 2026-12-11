package config

import (
	"errors"
	"net"
	"os"

	"github.com/gofiber/fiber/v2/log"
	"github.com/joho/godotenv"
)

type Config struct {
	DatabasePath      string
	Debug             bool
	ListenPort        string
	Username          string
	Password          string
	AuthDisabled      bool
	CookieSecure      bool
	GoogleBooksAPIKey string
}

func Load() (*Config, error) {
	_ = godotenv.Load(".env")

	debug := getEnv("DEBUG", "false") == "true"
	cookieSecureDefault := "true"
	if debug {
		cookieSecureDefault = "false"
	}

	config := Config{
		DatabasePath:      getEnv("DB_PATH", "./db.sqlite"),
		Debug:             debug,
		ListenPort:        getEnv("LISTEN_PORT", ":9000"),
		Username:          os.Getenv("BUKU_USERNAME"),
		Password:          os.Getenv("BUKU_PASSWORD"),
		CookieSecure:      getEnv("COOKIE_SECURE", cookieSecureDefault) == "true",
		GoogleBooksAPIKey: getEnv("GOOGLE_BOOKS_API_KEY", ""),
	}

	if err := config.resolveAuth(getEnv("BUKU_AUTH_DISABLED", "false") == "true"); err != nil {
		return nil, err
	}

	log.Debugf("Config: DatabasePath=%s, Debug=%t, ListenPort=%s, Username=%s, AuthDisabled=%t, CookieSecure=%t",
		config.DatabasePath, config.Debug, config.ListenPort, config.Username, config.AuthDisabled, config.CookieSecure)

	return &config, nil
}

// resolveAuth decides whether authentication is enabled.
//   - Both BUKU_USERNAME and BUKU_PASSWORD set: auth enabled.
//   - Only one of them set: error (no silent default credentials).
//   - Neither set: auth disabled, but only when listening on a loopback
//     address or when BUKU_AUTH_DISABLED=true is set explicitly.
func (c *Config) resolveAuth(explicitlyDisabled bool) error {
	hasUser := c.Username != ""
	hasPass := c.Password != ""

	switch {
	case hasUser && hasPass:
		c.AuthDisabled = false
		return nil
	case hasUser != hasPass:
		return errors.New("both BUKU_USERNAME and BUKU_PASSWORD must be set to enable authentication")
	}

	c.AuthDisabled = true
	if isLoopback(c.ListenPort) {
		return nil
	}
	if explicitlyDisabled {
		log.Warnf("Authentication is disabled and the server listens on %s: anyone who can reach it has full access", c.ListenPort)
		return nil
	}
	return errors.New("authentication is not configured: set BUKU_USERNAME and BUKU_PASSWORD, " +
		"listen on a loopback address (e.g. LISTEN_PORT=127.0.0.1:9000), " +
		"or set BUKU_AUTH_DISABLED=true to run without authentication")
}

func isLoopback(addr string) bool {
	host, _, err := net.SplitHostPort(addr)
	if err != nil {
		return false
	}
	if host == "localhost" {
		return true
	}
	ip := net.ParseIP(host)
	return ip != nil && ip.IsLoopback()
}

func getEnv(key string, fallback string) string {
	value, exists := os.LookupEnv(key)
	if !exists {
		value = fallback
	}
	return value
}
