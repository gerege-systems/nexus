/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

package tenants

import (
	"encoding/json"
	"fmt"
	"net/http"
	"net/http/httptest"
	"strings"
	"sync/atomic"
	"testing"
	"time"
)

// fakeRegister stands in for the Gerege API Gateway's register: any number is
// an organisation named after it, except one starting with 0, which is not on
// the register. Call it before New, which reads the gateway's address.
func fakeRegister(t *testing.T) {
	t.Helper()
	server := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		reg := r.URL.Query().Get("search_text")
		if strings.HasPrefix(reg, "0") {
			w.WriteHeader(http.StatusInternalServerError)
			_, _ = w.Write([]byte(`{"message":"Мэдээлэл олдсонгүй"}`))
			return
		}
		_ = json.NewEncoder(w).Encode(map[string]any{
			"reg_no": reg, "name": "Test " + reg + " ХХК", "short_name": "Test " + reg,
		})
	}))
	t.Cleanup(server.Close)
	t.Setenv("GEREGE_API_URL", server.URL)
	t.Setenv("GEREGE_API_KEY", "test-key")
}

var registerSeq atomic.Int64

// newRegister is a registration number no other test has used.
func newRegister() string {
	return fmt.Sprintf("9%d%03d", time.Now().UnixNano()%1_000_000_000, registerSeq.Add(1)%1000)
}
