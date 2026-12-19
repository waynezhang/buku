package route

import (
	"time"
	"waynezhang/buku/internal/infra/config"
	"waynezhang/buku/internal/infra/database"

	"github.com/gofiber/fiber/v2"
	"github.com/gofiber/fiber/v2/middleware/helmet"
	"github.com/gofiber/fiber/v2/middleware/limiter"
	"github.com/gofiber/fiber/v2/middleware/logger"
	"github.com/gofiber/fiber/v2/middleware/session"
	"gorm.io/gorm"
)

var store *session.Store

// Authentication middleware
func requireAuth(cfg *config.Config) fiber.Handler {
	return func(c *fiber.Ctx) error {
		// Skip authentication if disabled
		if cfg.AuthDisabled {
			return c.Next()
		}

		sess, err := store.Get(c)
		if err != nil {
			return c.Status(401).JSON(fiber.Map{"ok": false, "message": "Authentication required"})
		}

		authenticated := sess.Get("authenticated")
		if authenticated != true {
			return c.Status(401).JSON(fiber.Map{"ok": false, "message": "Authentication required"})
		}

		// Save resets the expiry, so the session slides while the app is in use.
		if err := sess.Save(); err != nil {
			return renderJSONError(c, "Session save error")
		}

		return c.Next()
	}
}

func Load(cfg *config.Config, db *gorm.DB) *fiber.App {
	f := fiber.New()
	f.Use(logger.New())
	f.Use(helmet.New(helmet.Config{
		// Vue's runtime template compiler and the Tailwind play script need
		// 'unsafe-eval'; Tailwind injects <style> tags and index.html has
		// inline scripts, hence 'unsafe-inline'. All assets are self-hosted.
		ContentSecurityPolicy: "default-src 'self'; " +
			"script-src 'self' 'unsafe-inline' 'unsafe-eval'; " +
			"style-src 'self' 'unsafe-inline'; " +
			"img-src 'self' data: https:; " +
			"connect-src 'self'; " +
			"object-src 'none'; base-uri 'self'; frame-ancestors 'none'; form-action 'self'",
	}))

	// Initialize session store
	store = session.New(session.Config{
		CookieHTTPOnly: true,
		CookieSecure:   cfg.CookieSecure,
		CookieSameSite: fiber.CookieSameSiteStrictMode,
		Expiration:     30 * 24 * time.Hour,
		Storage:        database.NewSessionStorage(db),
	})

	loginLimiter := limiter.New(limiter.Config{
		Max:        10,
		Expiration: time.Minute,
		LimitReached: func(c *fiber.Ctx) error {
			return c.Status(fiber.StatusTooManyRequests).
				JSON(fiber.Map{"ok": false, "message": "Too many login attempts, try again later"})
		},
	})

	f.Get("/", func(c *fiber.Ctx) error { return c.Redirect("/page/login") })

	// no-cache: browsers revalidate (cheap 304s) instead of guessing a cache
	// lifetime, so a new frontend shows up on the next load.
	noCache := func(c *fiber.Ctx) error {
		c.Set(fiber.HeaderCacheControl, "no-cache")
		return nil
	}
	f.Static("/", "./static", fiber.Static{ModifyResponse: noCache})
	f.Get("/health", func(c *fiber.Ctx) error { return c.SendString("OK") })

	// Authentication routes (unprotected)
	f.Post("/api/login", loginLimiter, func(c *fiber.Ctx) error {
		return apiLogin(c, cfg)
	})
	f.Post("/api/logout", func(c *fiber.Ctx) error {
		return apiLogout(c)
	})
	f.Get("/api/auth/check", func(c *fiber.Ctx) error {
		return apiCheckAuth(c, cfg)
	})

	// Protected API routes
	api := f.Group("/api", requireAuth(cfg))

	api.Get("/home.json", func(c *fiber.Ctx) error {
		return apiHome(c, db)
	})

	// books
	api.Get("/books.json", func(c *fiber.Ctx) error {
		return apiBooks(c, db)
	})
	api.Get("/books/:status.json", func(c *fiber.Ctx) error {
		return apiBooksByStatus(c, db)
	})
	api.Get("/books/year/:year<int>.json", func(c *fiber.Ctx) error {
		return apiBooksByYear(c, db)
	})
	api.Get("/books/author/:name.json", func(c *fiber.Ctx) error {
		return apiBooksByAuthor(c, db)
	})
	api.Get("/books/series/:name.json", func(c *fiber.Ctx) error {
		return apiBooksBySeries(c, db)
	})

	// book
	api.Get("/book/:id<int>.json", func(c *fiber.Ctx) error {
		return apiBookById(c, db)
	})
	api.Delete("/book/:id<int>.json", func(c *fiber.Ctx) error {
		return apiDeleteBookById(c, db)
	})
	api.Post("/book.json", func(c *fiber.Ctx) error {
		return apiCreateBook(c, db)
	})
	api.Post("/book/:id<int>.json", func(c *fiber.Ctx) error {
		return apiUpdateBook(c, db)
	})
	api.Post("/book/:id<int>/status.json", func(c *fiber.Ctx) error {
		return apiBookChangeStatus(c, db)
	})

	// google book
	api.Get("/google_book_search.json", func(c *fiber.Ctx) error {
		return apiGoogleBookSearch(c, cfg)
	})

	// authors
	api.Get("/authors.json", func(c *fiber.Ctx) error {
		return apiAuthors(c, db)
	})
	api.Post("/author/:name.json", func(c *fiber.Ctx) error {
		return apiRenameAuthor(c, db)
	})

	// series
	api.Get("/series.json", func(c *fiber.Ctx) error {
		return apiSeries(c, db)
	})
	api.Post("/series/:name.json", func(c *fiber.Ctx) error {
		return apiRenameSeries(c, db)
	})

	// admin
	api.Post("/delete_all.json", func(c *fiber.Ctx) error {
		return apiDeleteAll(c, db)
	})

	// import
	api.Post("/import/read_columns", func(c *fiber.Ctx) error {
		return apiImportReadColumns(c)
	})
	api.Post("/import", func(c *fiber.Ctx) error {
		return apiImport(c, db)
	})

	// export
	api.Get("/export", func(c *fiber.Ctx) error {
		return handleCSVExportRequest(c, db)
	})

	// SPA fallback - serve index.html for all /page routes
	f.Get("/page/*", func(c *fiber.Ctx) error {
		c.Set(fiber.HeaderCacheControl, "no-cache")
		return c.SendFile("./static/index.html")
	})

	return f
}
