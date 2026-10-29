/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

package eidsign

import (
	"bytes"
	"context"
	"errors"
	"testing"
	"time"
)

func TestBoundedPDFWorkGivesUpOnASlowDocument(t *testing.T) {
	release := make(chan struct{})
	defer close(release)
	start := time.Now()
	_, err := boundedPDFWork(context.Background(), 50*time.Millisecond, func() ([]byte, error) {
		<-release
		return nil, nil
	})
	if !errors.Is(err, ErrPDFTooSlow) {
		t.Fatalf("got %v, want ErrPDFTooSlow", err)
	}
	if elapsed := time.Since(start); elapsed > 2*time.Second {
		t.Fatalf("the caller waited %v for work that should have been abandoned", elapsed)
	}
}

func TestBoundedPDFWorkSurvivesAPanickingParser(t *testing.T) {
	_, err := boundedPDFWork(context.Background(), time.Second, func() ([]byte, error) {
		panic("malformed xref")
	})
	if err == nil {
		t.Fatal("a panic in the parser was reported as success")
	}
}

func TestBoundedPDFWorkReturnsTheResult(t *testing.T) {
	out, err := boundedPDFWork(context.Background(), time.Second, func() ([]byte, error) {
		return []byte("%PDF-signed"), nil
	})
	if err != nil || !bytes.Equal(out, []byte("%PDF-signed")) {
		t.Fatalf("got (%q, %v)", out, err)
	}
}
