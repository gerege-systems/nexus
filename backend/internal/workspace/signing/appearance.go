package signing

import (
	"encoding/json"
	"math"
	"strings"

	"github.com/gerege-systems/eid-mongolia-sdk-go/pades"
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
