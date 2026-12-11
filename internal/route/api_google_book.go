package route

import (
	"errors"
	"log"

	"waynezhang/buku/internal/infra/config"
	"waynezhang/buku/internal/infra/gbook"

	"github.com/gofiber/fiber/v2"
)

func apiGoogleBookSearch(c *fiber.Ctx, cfg *config.Config) error {
	books, err := gbook.Search(c.Query("query"), c.Query("max_results"), cfg.GoogleBooksAPIKey)
	if err != nil {
		log.Printf("google book search: %v", err)
		msg := "Google Books lookup failed"
		if errors.Is(err, gbook.ErrQuota) {
			msg = "Google Books quota exceeded"
			if cfg.GoogleBooksAPIKey == "" {
				msg += " — set GOOGLE_BOOKS_API_KEY"
			}
		}
		return renderJSONError(c, msg)
	}
	return c.JSON(books)
}
