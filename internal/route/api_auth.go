package route

import (
	"crypto/sha256"
	"crypto/subtle"
	"waynezhang/buku/internal/infra/config"

	"github.com/gofiber/fiber/v2"
)

type LoginRequest struct {
	Username string `json:"username"`
	Password string `json:"password"`
}

func apiLogin(c *fiber.Ctx, cfg *config.Config) error {
	req := new(LoginRequest)
	if err := c.BodyParser(req); err != nil {
		return renderJSONError(c, "Invalid request")
	}

	if cfg.AuthDisabled || !credentialsMatch(req.Username, req.Password, cfg) {
		return renderJSONError(c, "Invalid credentials")
	}

	// Create session
	sess, err := store.Get(c)
	if err != nil {
		return renderJSONError(c, "Session error")
	}

	// Issue a new session ID on login to prevent session fixation
	if err := sess.Regenerate(); err != nil {
		return renderJSONError(c, "Session error")
	}

	sess.Set("authenticated", true)
	sess.Set("username", req.Username)

	if err := sess.Save(); err != nil {
		return renderJSONError(c, "Session save error")
	}

	return c.JSON(fiber.Map{
		"ok":       true,
		"message":  "Login successful",
		"username": req.Username,
	})
}

func apiLogout(c *fiber.Ctx) error {
	sess, err := store.Get(c)
	if err != nil {
		return renderJSONError(c, "Session error")
	}

	if err := sess.Destroy(); err != nil {
		return renderJSONError(c, "Logout error")
	}

	return renderJSONOKMessage(c)
}

func apiCheckAuth(c *fiber.Ctx, cfg *config.Config) error {
	// If auth is disabled, always return authenticated
	if cfg.AuthDisabled {
		return c.JSON(fiber.Map{
			"authenticated": true,
			"username":      "guest",
			"auth_disabled": true,
		})
	}

	sess, err := store.Get(c)
	if err != nil {
		return c.JSON(fiber.Map{"authenticated": false})
	}

	authenticated := sess.Get("authenticated")
	username := sess.Get("username")

	if authenticated == true {
		_ = sess.Save() // slide the expiry on app open; failure only means it isn't extended
		return c.JSON(fiber.Map{
			"authenticated": true,
			"username":      username,
		})
	}

	return c.JSON(fiber.Map{"authenticated": false})
}

// credentialsMatch compares in constant time. Hashing first makes the
// comparison independent of the input lengths.
func credentialsMatch(username, password string, cfg *config.Config) bool {
	eq := func(a, b string) int {
		ha := sha256.Sum256([]byte(a))
		hb := sha256.Sum256([]byte(b))
		return subtle.ConstantTimeCompare(ha[:], hb[:])
	}
	return eq(username, cfg.Username)&eq(password, cfg.Password) == 1
}
