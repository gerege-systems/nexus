/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

package messages

import (
	"encoding/base64"
	"encoding/hex"
	"errors"
	"mime"
	"strings"
	"unicode/utf8"

	"github.com/google/uuid"
)

// Attachment is what the server knows of a file: never its bytes, which stay on the sender's device
// and go to the other side over WebRTC (docs/MESSAGES_P2P.md, phase 2). Root is the hex sha256 of
// the concatenated sha256 of every 64 KiB chunk, so a receiver can check what it got as it ends.
type Attachment struct {
	ID   string `json:"id"`
	Name string `json:"name"`
	Size int64  `json:"size"`
	Type string `json:"type"`
	Root string `json:"root"`
	// Thumb is a small WebP preview made by the sender, a data: URL; images only.
	Thumb string `json:"thumb,omitempty"`
	// Key is the AES-256-GCM key (base64) the sender encrypts the file with for the relay (relay.go).
	// The relay holds only ciphertext; the server that has this row could read a relayed file, which
	// phase 6 ends by wrapping the key for each device.
	Key string `json:"key,omitempty"`
}

const (
	maxAttachments = 10
	maxFileBytes   = 4 << 30
	// Ten of these with their other fields stay under messages_attachments_bounded (00237: 256 KiB).
	maxThumbChars = 11_000 // an 8 KB WebP in base64
	thumbPrefix   = "data:image/webp;base64,"
)

var errBadAttachment = errors.New("bad attachment")

// cleanAttachments checks what a client sent and keeps only the fields above: the row is shown to
// every party, so nothing else rides along.
func cleanAttachments(in []Attachment) ([]Attachment, error) {
	if len(in) > maxAttachments {
		return nil, errBadAttachment
	}
	out := make([]Attachment, 0, len(in))
	seen := map[string]bool{}
	for _, a := range in {
		root, err := hex.DecodeString(a.Root)
		key, keyErr := base64.StdEncoding.DecodeString(a.Key)
		name := strings.TrimSpace(a.Name)
		_, _, typeErr := mime.ParseMediaType(a.Type)
		if uuid.Validate(a.ID) != nil || seen[strings.ToLower(a.ID)] || err != nil || len(root) != 32 ||
			name == "" || utf8.RuneCountInString(name) > 255 || strings.ContainsAny(name, "/\\\x00") ||
			a.Size <= 0 || a.Size > maxFileBytes || typeErr != nil || len(a.Type) > 127 ||
			len(a.Thumb) > maxThumbChars || (a.Thumb != "" && !strings.HasPrefix(a.Thumb, thumbPrefix)) ||
			(a.Key != "" && (keyErr != nil || len(key) != 32)) {
			return nil, errBadAttachment
		}
		seen[strings.ToLower(a.ID)] = true
		out = append(out, Attachment{ID: strings.ToLower(a.ID), Name: name, Size: a.Size, Type: strings.ToLower(a.Type),
			Root: strings.ToLower(a.Root), Thumb: a.Thumb, Key: a.Key})
	}
	return out, nil
}
