package gbook

import (
	"encoding/json"
	"errors"
	"fmt"
	"net/url"
	"strconv"

	"github.com/gofiber/fiber/v2"
)

type Book struct {
	Id       int    `json:"id"`
	Title    string `json:"title"`
	Author   string `json:"author"`
	ISBN     string `json:"isbn"`
	InfoLink string `json:"info_link"`
}

type volume struct {
	Title      string   `json:"title"`
	Authors    []string `json:"authors"`
	ImageLinks struct {
		Thumbnail string `json:"thumbnail"`
	}
	IndustryIdentifiers []struct {
		Type       string `json:"type"`
		Identifier string `json:"identifier"`
	}
	InfoLink string `json:"infoLink"`
}

type item struct {
	Volume volume `json:"volumeInfo"`
}

type response struct {
	Items []item `json:"items"`
	Error *struct {
		Code    int    `json:"code"`
		Message string `json:"message"`
	} `json:"error"`
}

// ErrQuota means Google refused the request for quota or rate reasons,
// typically because no API key is configured and the shared anonymous
// quota is used up.
var ErrQuota = errors.New("google books quota exceeded")

func (v *volume) FirstAuthor() string {
	if len(v.Authors) > 0 {
		return v.Authors[0]
	}
	return ""
}

func (v *volume) ISBN() string {
	for _, ii := range v.IndustryIdentifiers {
		if ii.Type == "ISBN_13" {
			return ii.Identifier
		}
		if ii.Type == "ISBN_10" {
			return ii.Identifier
		}
	}
	return ""
}

func Search(query string, maxResults string, apiKey string) ([]Book, error) {
	size, _ := strconv.Atoi(maxResults)
	if size == 0 {
		size = 10
	}
	qs := fmt.Sprintf("maxResults=%d&q=%s", size, url.QueryEscape(query))
	if apiKey != "" {
		qs += "&key=" + url.QueryEscape(apiKey)
	}
	agent := fiber.AcquireClient().Get("https://www.googleapis.com/books/v1/volumes")
	agent.QueryString(qs)
	status, body, errs := agent.Bytes()
	if len(errs) > 0 {
		return nil, fmt.Errorf("google books request failed: %w", errs[0])
	}

	results := response{}
	if err := json.Unmarshal(body, &results); err != nil {
		return nil, fmt.Errorf("google books: unexpected response (HTTP %d)", status)
	}
	if results.Error != nil || status >= 400 {
		code := status
		if results.Error != nil && results.Error.Code != 0 {
			code = results.Error.Code
		}
		if code == 429 || code == 403 {
			return nil, ErrQuota
		}
		return nil, fmt.Errorf("google books: HTTP %d", code)
	}

	books := []Book{}
	for i, item := range results.Items {
		books = append(books, Book{
			Id:       i,
			Title:    item.Volume.Title,
			Author:   item.Volume.FirstAuthor(),
			ISBN:     item.Volume.ISBN(),
			InfoLink: item.Volume.InfoLink,
		})
	}

	return books, nil
}
