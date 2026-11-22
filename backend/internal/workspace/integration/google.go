package integration

import (
	"bytes"
	"context"
	"encoding/json"
	"fmt"
	"io"
	"mime/multipart"
	"net/http"
	"net/textproto"
	"strings"
	"time"
)

// driveUpload stores a file in the connected Google Drive.
//
// Upload is multipart/related: one JSON part naming the file and one part
// carrying the bytes, which is the single-request form Drive documents for
// files small enough not to need a resumable session. A signed PDF is.
func (m *Manager) driveUpload(ctx context.Context, accessToken string, conn *Connector,
	filename string, content []byte) (*ExportResult, error) {

	// folder_id is optional: without it files go to My Drive/Gerege, made on first use.
	folder, err := m.driveFolder(ctx, accessToken, conn, true)
	if err != nil {
		return nil, err
	}
	metadata := map[string]any{"name": filename, "parents": []string{folder}}
	metaJSON, err := json.Marshal(metadata)
	if err != nil {
		return nil, err
	}

	var body bytes.Buffer
	writer := multipart.NewWriter(&body)

	metaHeader := textproto.MIMEHeader{}
	metaHeader.Set("Content-Type", "application/json; charset=UTF-8")
	metaPart, err := writer.CreatePart(metaHeader)
	if err != nil {
		return nil, err
	}
	if _, err := metaPart.Write(metaJSON); err != nil {
		return nil, err
	}

	fileHeader := textproto.MIMEHeader{}
	fileHeader.Set("Content-Type", contentTypeFor(filename))
	filePart, err := writer.CreatePart(fileHeader)
	if err != nil {
		return nil, err
	}
	if _, err := filePart.Write(content); err != nil {
		return nil, err
	}
	if err := writer.Close(); err != nil {
		return nil, err
	}

	reqCtx, cancel := context.WithTimeout(ctx, 2*time.Minute)
	defer cancel()

	req, err := http.NewRequestWithContext(reqCtx, http.MethodPost,
		"https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id,name,webViewLink",
		&body)
	if err != nil {
		return nil, err
	}
	req.Header.Set("Authorization", "Bearer "+accessToken)
	// Drive requires multipart/related here, not the multipart/form-data the
	// writer produces by default; only the boundary is reused.
	req.Header.Set("Content-Type", "multipart/related; boundary="+writer.Boundary())

	raw, err := m.doJSON(req, "Google Drive")
	if err != nil {
		return nil, err
	}

	var out struct {
		ID          string `json:"id"`
		WebViewLink string `json:"webViewLink"`
	}
	if err := json.Unmarshal(raw, &out); err != nil {
		return nil, fmt.Errorf("unreadable response from Google Drive: %w", err)
	}
	return &ExportResult{ExternalID: out.ID, URL: out.WebViewLink}, nil
}

// providerError is a refusal from the provider rather than a failure to reach
// it. The status is kept as a number and not only as prose so that a caller can
// tell "your token is no longer valid" from "that folder does not exist" — the
// first is worth refreshing and retrying, the second is not.
type providerError struct {
	Provider string
	Status   int
	Body     string
}

func (e *providerError) Error() string {
	return fmt.Sprintf("%s answered %d: %s", e.Provider, e.Status, e.Body)
}

// doJSON performs a request and returns the body, turning a non-2xx into an
// error that carries the provider's own explanation.
func (m *Manager) doJSON(req *http.Request, provider string) ([]byte, error) {
	body, _, err := m.doBody(req, provider, 4<<20)
	return body, err
}

// doBody is doJSON for any body up to limit bytes, with the content type it came as.
func (m *Manager) doBody(req *http.Request, provider string, limit int64) ([]byte, string, error) {
	resp, err := m.httpClient.Do(req)
	if err != nil {
		return nil, "", fmt.Errorf("%s unreachable: %w", provider, err)
	}
	defer func() { _ = resp.Body.Close() }()

	body, err := io.ReadAll(io.LimitReader(resp.Body, limit))
	if err != nil {
		return nil, "", err
	}
	if resp.StatusCode >= 300 {
		return nil, "", &providerError{
			Provider: provider,
			Status:   resp.StatusCode,
			Body:     strings.TrimSpace(truncate(string(body), 400)),
		}
	}
	return body, resp.Header.Get("Content-Type"), nil
}

func contentTypeFor(filename string) string {
	switch {
	case strings.HasSuffix(strings.ToLower(filename), ".pdf"):
		return "application/pdf"
	case strings.HasSuffix(strings.ToLower(filename), ".csv"):
		return "text/csv"
	case strings.HasSuffix(strings.ToLower(filename), ".json"):
		return "application/json"
	default:
		return "application/octet-stream"
	}
}

// urlPathEscape escapes a calendar id for use in a path segment. Calendar ids
// are email-like and contain @, which has to survive as %40.
func urlPathEscape(s string) string {
	var b strings.Builder
	for _, r := range []byte(s) {
		if (r >= 'a' && r <= 'z') || (r >= 'A' && r <= 'Z') || (r >= '0' && r <= '9') ||
			r == '-' || r == '_' || r == '.' || r == '~' {
			b.WriteByte(r)
			continue
		}
		fmt.Fprintf(&b, "%%%02X", r)
	}
	return b.String()
}
