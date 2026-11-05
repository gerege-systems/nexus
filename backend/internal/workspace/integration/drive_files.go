package integration

import (
	"bytes"
	"context"
	"encoding/json"
	"fmt"
	"net/http"
	"net/url"
	"strings"
	"sync"
	"time"
)

// DriveFile is one file in a connected Google Drive, as the files dialog lists it.
//
// The grant is drive.file, so Drive shows only the files this platform put
// there (or the person opened with it) — the signed documents, not the whole Drive.
type DriveFile struct {
	ID         string `json:"id"`
	Name       string `json:"name"`
	MimeType   string `json:"mime_type"`
	Size       string `json:"size,omitempty"`
	ModifiedAt string `json:"modified_at"`
	URL        string `json:"url,omitempty"`
}

// withDrive runs call with the access token of the active Google Drive connector
// {integrationID}, refreshing the token once if Drive turns it away.
func (m *Manager) withDrive(ctx context.Context, tenantID, integrationID string,
	call func(token string) error) error {

	conn, err := m.store.get(ctx, tenantID, integrationID)
	if err != nil {
		return err
	}
	if conn.Provider != ProviderGoogleDrive {
		return invalid("only a Google Drive connector has files to browse")
	}
	if conn.Status != StatusActive || !conn.Connected {
		return invalid("connector %q is not connected", conn.Name)
	}
	spec, err := SpecFor(conn.Provider)
	if err != nil {
		return err
	}
	token, err := m.accessToken(ctx, tenantID, conn, spec)
	if err != nil {
		return err
	}
	err = call(token)
	if fresh, retry := m.tokenAfterRejection(ctx, tenantID, conn, spec, token, err); retry {
		err = call(fresh)
	}
	return err
}

// DriveListing is the files dialog: where new files go, and what is there.
type DriveListing struct {
	// Folder names the destination folder: My Drive/Gerege unless one is configured.
	Folder string      `json:"folder"`
	Files  []DriveFile `json:"files"`
}

// DriveFiles lists the newest files in the connected Drive and names the folder files are saved to.
func (m *Manager) DriveFiles(ctx context.Context, tenantID, integrationID string) (*DriveListing, error) {
	conn, err := m.store.get(ctx, tenantID, integrationID)
	if err != nil {
		return nil, err
	}
	out := &DriveListing{Folder: DefaultDriveFolderPath}
	q := url.Values{
		"q":        {"trashed = false"},
		"orderBy":  {"modifiedTime desc"},
		"pageSize": {"100"},
		"fields":   {"files(id,name,mimeType,size,modifiedTime,webViewLink)"},
	}
	files := []DriveFile{}
	err = m.withDrive(ctx, tenantID, integrationID, func(token string) error {
		// Looking never makes the folder: two dialogs opening at once made two.
		folderID, err := m.driveFolder(ctx, token, conn, false)
		if err != nil || folderID == "" {
			return err
		}
		if configured := strings.TrimSpace(conn.Config["folder_id"]); configured != "" {
			// Best-effort: a folder the grant cannot read keeps its ID as the name.
			out.Folder = configured
			if name := m.driveName(ctx, token, configured); name != "" {
				out.Folder = name
			}
		}
		q.Set("q", fmt.Sprintf("'%s' in parents and trashed = false", strings.ReplaceAll(folderID, "'", `\'`)))
		reqCtx, cancel := context.WithTimeout(ctx, 30*time.Second)
		defer cancel()
		req, err := http.NewRequestWithContext(reqCtx, http.MethodGet,
			"https://www.googleapis.com/drive/v3/files?"+q.Encode(), nil)
		if err != nil {
			return err
		}
		req.Header.Set("Authorization", "Bearer "+token)
		raw, err := m.doJSON(req, "Google Drive")
		if err != nil {
			return err
		}
		var out struct {
			Files []struct {
				ID, Name, MimeType, Size, ModifiedTime, WebViewLink string
			} `json:"files"`
		}
		if err := json.Unmarshal(raw, &out); err != nil {
			return fmt.Errorf("unreadable response from Google Drive: %w", err)
		}
		files = make([]DriveFile, 0, len(out.Files))
		for _, f := range out.Files {
			files = append(files, DriveFile{ID: f.ID, Name: f.Name, MimeType: f.MimeType,
				Size: f.Size, ModifiedAt: f.ModifiedTime, URL: f.WebViewLink})
		}
		return nil
	})
	out.Files = files
	return out, err
}

// driveName asks Drive for one file's or folder's name; "" when it will not say.
func (m *Manager) driveName(ctx context.Context, token, id string) string {
	reqCtx, cancel := context.WithTimeout(ctx, 15*time.Second)
	defer cancel()
	req, err := http.NewRequestWithContext(reqCtx, http.MethodGet,
		"https://www.googleapis.com/drive/v3/files/"+url.PathEscape(id)+"?fields=name", nil)
	if err != nil {
		return ""
	}
	req.Header.Set("Authorization", "Bearer "+token)
	raw, err := m.doJSON(req, "Google Drive")
	if err != nil {
		return ""
	}
	var f struct{ Name string }
	_ = json.Unmarshal(raw, &f)
	return f.Name
}

// DriveFileContent fetches one file's bytes (up to MaxExportBody) and its content type.
func (m *Manager) DriveFileContent(ctx context.Context, tenantID, integrationID, fileID string) ([]byte, string, error) {
	var body []byte
	var kind string
	err := m.withDrive(ctx, tenantID, integrationID, func(token string) error {
		reqCtx, cancel := context.WithTimeout(ctx, 2*time.Minute)
		defer cancel()
		req, err := http.NewRequestWithContext(reqCtx, http.MethodGet,
			"https://www.googleapis.com/drive/v3/files/"+url.PathEscape(fileID)+"?alt=media", nil)
		if err != nil {
			return err
		}
		req.Header.Set("Authorization", "Bearer "+token)
		body, kind, err = m.doBody(req, "Google Drive", MaxExportBody)
		return err
	})
	return body, kind, err
}

// DefaultDriveFolder is where files go when the connector names no folder: My Drive/Gerege.
var driveFolderMu sync.Mutex

const (
	DefaultDriveFolder     = "Gerege"
	DefaultDriveFolderPath = "My Drive/" + DefaultDriveFolder
)

// driveFolder answers the folder files go to: the configured folder_id, else
// My Drive/Gerege, created when it is not there. The grant is drive.file, so
// the search sees only a Gerege folder this platform made — one the person
// made by hand is not ours to see, and a second one is made beside it.
//
// With create false a missing folder answers "". Creating is serialised so two
// saves at once find one folder instead of making two.
func (m *Manager) driveFolder(ctx context.Context, token string, conn *Connector, create bool) (string, error) {
	if configured := strings.TrimSpace(conn.Config["folder_id"]); configured != "" {
		return configured, nil
	}
	if create {
		// ponytail: one process-wide lock; a per-connector lock if saves ever queue behind it.
		driveFolderMu.Lock()
		defer driveFolderMu.Unlock()
	}
	reqCtx, cancel := context.WithTimeout(ctx, 30*time.Second)
	defer cancel()

	q := url.Values{
		"q": {fmt.Sprintf("name = '%s' and mimeType = 'application/vnd.google-apps.folder' and 'root' in parents and trashed = false",
			DefaultDriveFolder)},
		"fields": {"files(id)"},
	}
	req, err := http.NewRequestWithContext(reqCtx, http.MethodGet, "https://www.googleapis.com/drive/v3/files?"+q.Encode(), nil)
	if err != nil {
		return "", err
	}
	req.Header.Set("Authorization", "Bearer "+token)
	raw, err := m.doJSON(req, "Google Drive")
	if err != nil {
		return "", err
	}
	var found struct {
		Files []struct{ ID string } `json:"files"`
	}
	if err := json.Unmarshal(raw, &found); err != nil {
		return "", fmt.Errorf("unreadable response from Google Drive: %w", err)
	}
	if len(found.Files) > 0 {
		return found.Files[0].ID, nil
	}
	if !create {
		return "", nil
	}

	body, _ := json.Marshal(map[string]any{
		"name": DefaultDriveFolder, "mimeType": "application/vnd.google-apps.folder", "parents": []string{"root"},
	})
	req, err = http.NewRequestWithContext(reqCtx, http.MethodPost, "https://www.googleapis.com/drive/v3/files?fields=id", bytes.NewReader(body))
	if err != nil {
		return "", err
	}
	req.Header.Set("Authorization", "Bearer "+token)
	req.Header.Set("Content-Type", "application/json")
	raw, err = m.doJSON(req, "Google Drive")
	if err != nil {
		return "", err
	}
	var made struct{ ID string }
	if err := json.Unmarshal(raw, &made); err != nil || made.ID == "" {
		return "", fmt.Errorf("drive did not make the %s folder", DefaultDriveFolder)
	}
	return made.ID, nil
}
