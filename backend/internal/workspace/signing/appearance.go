package signing

import (
	"encoding/json"
	"io"
	"math"
	"mime/multipart"
	"net/http"
	"strings"

	"github.com/gerege-systems/eid-mongolia-sdk-go/pades"
	eidsign "github.com/gerege-systems/nexus/backend/internal/platform/eid/sign"
)

// parseAppearance reads where the signer placed the visible signature (the
// multipart field "appearance": {"page","x","y","width","height"}, PDF points
// from the page's lower-left corner, pades.Appearance). Empty is an invisible
// signature. The stamp goes exactly there (Exact), as the signer chose it.
func parseAppearance(raw string) (*pades.Appearance, error) {
	if strings.TrimSpace(raw) == "" {
		return nil, nil
	}
	var a pades.Appearance
	if err := json.Unmarshal([]byte(raw), &a); err != nil {
		return nil, badRequest("INVALID_APPEARANCE", "appearance must be {page, x, y, width, height}")
	}
	ok := func(v, lo, hi float64) bool { return !math.IsNaN(v) && v >= lo && v <= hi }
	// A page is at most 14400 pt (200 in) a side in PDF; the stamp is at least legible.
	// Page 0 is pades' default: the last page, the stamp moved off any content.
	if a.Page < 0 || a.Page > 10000 || !ok(a.X, 0, 14400) || !ok(a.Y, 0, 14400) ||
		!ok(a.Width, 40, 14400) || !ok(a.Height, 15, 14400) {
		return nil, badRequest("INVALID_APPEARANCE", "the signature's place is off the page")
	}
	a.Exact, a.Lang = a.Page > 0, ""
	return &a, nil
}

// The marks a signer may put on a document, and how large each image may be.
const (
	maxMarks     = 10
	maxMarkBytes = 1 << 20
)

// readMarks reads the images the signer placed (DocuSign-like fields): the
// multipart field "marks", [{"page","x","y","width"}] in points, and one file
// "mark" per entry, in the same order. None is none.
func readMarks(r *http.Request) ([]eidsign.Mark, error) {
	raw := strings.TrimSpace(r.FormValue("marks"))
	if raw == "" {
		return nil, nil
	}
	var at []struct {
		Page  int     `json:"page"`
		X     float64 `json:"x"`
		Y     float64 `json:"y"`
		Width float64 `json:"width"`
		All   bool    `json:"all"`
	}
	if err := json.Unmarshal([]byte(raw), &at); err != nil || len(at) > maxMarks {
		return nil, badRequest("INVALID_MARK", "marks must be at most 10 of {page, x, y, width}")
	}
	var files []*multipart.FileHeader
	if r.MultipartForm != nil {
		files = r.MultipartForm.File["mark"]
	}
	if len(files) != len(at) {
		return nil, badRequest("INVALID_MARK", "each mark needs its image")
	}
	ok := func(v, lo, hi float64) bool { return !math.IsNaN(v) && v >= lo && v <= hi }
	marks := make([]eidsign.Mark, 0, len(at))
	for i, a := range at {
		if a.Page < 1 || !ok(a.X, 0, 14400) || !ok(a.Y, 0, 14400) || !ok(a.Width, 8, 14400) || files[i].Size > maxMarkBytes {
			return nil, badRequest("INVALID_MARK", "a mark is off the page or its image too large")
		}
		f, err := files[i].Open()
		if err != nil {
			return nil, badRequest("INVALID_MARK", "a mark's image could not be read")
		}
		img, err := io.ReadAll(io.LimitReader(f, maxMarkBytes+1))
		_ = f.Close()
		if err != nil || len(img) > maxMarkBytes {
			return nil, badRequest("INVALID_MARK", "a mark's image could not be read")
		}
		marks = append(marks, eidsign.Mark{AllPages: a.All, Page: a.Page, X: a.X, Y: a.Y, Width: a.Width, Image: img})
	}
	return marks, nil
}
