/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

// Package hsm is the client for the Gerege eSign HSM service: certificate
// checks and server-side PDF signing. It was identity/gerege until the
// workspace refactor; it is an outbound client and answers to no plane.
package hsm

import (
	"bytes"
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"log/slog"
	"net/http"
	"os"
	"regexp"
	"strconv"
	"strings"
	"time"

	"github.com/gerege-systems/nexus/backend/internal/platform/config"
	"github.com/gerege-systems/nexus/backend/internal/platform/telemetry"
)

// EsignCertRequest is the payload for validating a citizen's digital signature
// certificate (тоон гарын үсэг) against the Gerege eSign login service.
type EsignCertRequest struct {
	PhoneNo string `json:"phoneNo"`
	CivilID string `json:"civilId"`
	Data    string `json:"data"`
}

// EsignCertResponse mirrors the eSign service certificate validation response.
type EsignCertResponse struct {
	IsValid    bool   `json:"IsValid"`
	SignedData string `json:"SignedData"`
	Signature  string `json:"Signature"`
	SubjectDN  struct {
		GivenName  string `json:"givenname"`
		Surname    string `json:"surname"`
		UID        string `json:"uid"`
		CommonName string `json:"cn"`
	} `json:"SubjectDN"`
}

// EsignExtraImage places an additional copy of the signature stamp on another page.
type EsignExtraImage struct {
	ExtraX          uint `json:"extra_x"`
	ExtraY          uint `json:"extra_y"`
	ExtraHeight     uint `json:"extra_height"`
	ExtraWidth      uint `json:"extra_width"`
	ExtraPageNumber uint `json:"extra_page_number"`
}

// EsignDocSignRequest is the PDF signing payload sent to the eSign HSM service.
// The eSign service uses a TOP-LEFT coordinate origin; (X,Y) is the top-left
// corner of the signature box, Width extends right and Height extends down, and
// the signature image is anchored to the BOTTOM of the box.
type EsignDocSignRequest struct {
	ID               string            `json:"id"`
	Passphrase       string            `json:"passphrase"`
	MSISDN           string            `json:"MSISDN"`
	X                uint              `json:"x"`
	Y                uint              `json:"y"`
	Width            uint              `json:"width"`
	Height           uint              `json:"height"`
	PageNumber       uint              `json:"page_number"`
	SignatureText    string            `json:"signature_text"`
	Pdf64            string            `json:"pdf64"`
	SignatureImage64 string            `json:"signature_image64"`
	ExtraImages      []EsignExtraImage `json:"extra_images"`
}

type esignDocSignResponse struct {
	Base64pdf string `json:"base64pdf"`
	Message   string `json:"message"`
}

// SignTimeout bounds one synchronous round trip to the eSign HSM.
//
// It has to end before the server's write deadline (pkg/host writeTimeout,
// 40 s): a client that waits longer than the response can be written signs the
// document, stores it, and hands the browser a 502 — and the browser's retry
// then asks the HSM to sign a second time. Thirty seconds leaves the handler
// room to store the result and answer. pkg/host's timeouts test holds the two
// against each other.
//
// If the HSM ever offers an asynchronous start/poll API, that is the shape a
// large-PDF signature should take instead of a longer timeout here.
const SignTimeout = 30 * time.Second

// The eSign service's refusals, as sentinels. Handlers map them to fixed
// messages; the upstream text itself is logged and never reaches a client,
// because it is written for the service's operator, in whatever language and
// detail that service chose.
var (
	ErrCertificateInvalid  = errors.New("digital signature certificate is invalid or not registered")
	ErrCertificateMismatch = errors.New("certificate UID does not match the supplied civil ID")
	ErrMissingFields       = errors.New("phone number and civil ID are required")
	ErrEmptyPDF            = errors.New("empty PDF payload")
	// ErrServiceRejected is a non-2xx answer or an empty signed PDF: the
	// service was reached and refused.
	ErrServiceRejected = errors.New("the eSign service rejected the request")
)

// EsignService is the platform client for the Gerege eSign HSM: certificate
// validation and PKCS#7 PDF digital signing. The private signing key never
// leaves the eSign service's HSM — this client only exchanges base64 PDFs.
type EsignService struct {
	loginURL string
	signURL  string
	token    string
	mockMode bool
	client   *http.Client
}

func NewEsignService() *EsignService {
	loginURL := os.Getenv("ESIGN_LOGIN_URL")
	if loginURL == "" {
		loginURL = "https://hsm.gerege.mn/esign/login"
	}
	signURL := os.Getenv("ESIGN_SIGN_URL")
	if signURL == "" {
		signURL = "https://hsm.gerege.mn/signer/signpdf"
	}
	// Mock mode is never implicit in production — the same rule the e-ID
	// connector already follows.
	//
	// The previous rule was `os.Getenv("ESIGN_MOCK_MODE") != "false"`, i.e. mock
	// on unless explicitly disabled, and the production compose file sets no
	// ESIGN_* variables at all. Mock SignPDF returns the submitted PDF
	// unchanged, so every document signed on the deployed instance was stored
	// with status SIGNED and byte-identical, entirely unsigned content. A
	// signature that silently is not one is worse than a signing error: the
	// error is visible, the fake is not.
	mock := config.MockEnabled("ESIGN_MOCK_MODE")
	token := strings.TrimSpace(os.Getenv("ESIGN_TOKEN"))

	return &EsignService{
		loginURL: loginURL,
		signURL:  signURL,
		token:    token,
		mockMode: mock,
		// Signing large PDFs through the HSM can take tens of seconds, but not
		// longer than the response can wait: see SignTimeout.
		client: &http.Client{Timeout: SignTimeout},
	}
}

// EsignSettings is the connection as this client holds it, for the settings
// screen. The token itself is never exposed; only whether one is set.
type EsignSettings struct {
	LoginURL string
	SignURL  string
	MockMode bool
	HasToken bool
}

// Settings reports the endpoints, mode and token presence this client was
// built with, so a screen describing the connection reads the same values the
// signing calls use rather than a second reading of the environment.
func (s *EsignService) Settings() EsignSettings {
	return EsignSettings{
		LoginURL: s.loginURL,
		SignURL:  s.signURL,
		MockMode: s.mockMode,
		HasToken: s.token != "",
	}
}

// CheckCertificate validates a digital signature certificate via the eSign login
// service and verifies the certificate UID matches the supplied civil ID.
func (s *EsignService) CheckCertificate(ctx context.Context, req EsignCertRequest) (*EsignCertResponse, error) {
	return telemetry.ObserveExternalValue(ctx, telemetry.SystemESign, "check_certificate",
		func(ctx context.Context) (*EsignCertResponse, error) { return s.checkCertificate(ctx, req) })
}

func (s *EsignService) checkCertificate(ctx context.Context, req EsignCertRequest) (*EsignCertResponse, error) {
	if req.PhoneNo == "" || req.CivilID == "" {
		return nil, ErrMissingFields
	}

	if s.mockMode {
		res := &EsignCertResponse{IsValid: true, Signature: "MOCK_SIGNATURE"}
		res.SubjectDN.GivenName = "Болд"
		res.SubjectDN.Surname = "Бат"
		res.SubjectDN.UID = req.CivilID
		res.SubjectDN.CommonName = "Бат Болд"
		return res, nil
	}

	var res EsignCertResponse
	if err := s.post(ctx, s.loginURL, req, &res); err != nil {
		return nil, fmt.Errorf("eSign certificate validation failed: %w", err)
	}
	if !res.IsValid {
		return nil, ErrCertificateInvalid
	}
	if res.SubjectDN.UID != req.CivilID {
		return nil, ErrCertificateMismatch
	}
	return &res, nil
}

// SignPDF submits a base64 PDF to the eSign HSM for PKCS#7 digital signing and
// returns the signed PDF as base64.
func (s *EsignService) SignPDF(ctx context.Context, req EsignDocSignRequest) (string, error) {
	return telemetry.ObserveExternalValue(ctx, telemetry.SystemESign, "sign_pdf",
		func(ctx context.Context) (string, error) { return s.signPDF(ctx, req) })
}

func (s *EsignService) signPDF(ctx context.Context, req EsignDocSignRequest) (string, error) {
	if req.Pdf64 == "" {
		return "", ErrEmptyPDF
	}

	if s.mockMode {
		// No HSM available: return the document unchanged so the demo flow completes.
		return req.Pdf64, nil
	}

	var res esignDocSignResponse
	if err := s.post(ctx, s.signURL, req, &res); err != nil {
		return "", fmt.Errorf("eSign PDF signing failed: %w", err)
	}
	if res.Base64pdf == "" {
		// Length only: the upstream text can quote a civil ID.
		slog.Warn("eSign: the service returned no signed PDF", "upstream_message_len", len(res.Message))
		return "", fmt.Errorf("%w: empty signed PDF", ErrServiceRejected)
	}
	return res.Base64pdf, nil
}

// maxEsignResponse bounds one answer from the eSign HSM: a 25 MB PDF in base64
// is about 34 MB, and the JSON around it is small.
const maxEsignResponse = 48 << 20

func (s *EsignService) post(ctx context.Context, url string, payload any, out any) error {
	body, err := json.Marshal(payload)
	if err != nil {
		return err
	}

	httpReq, err := http.NewRequestWithContext(ctx, http.MethodPost, url, bytes.NewReader(body))
	if err != nil {
		return err
	}
	httpReq.Header.Set("Content-Type", "application/json")
	if s.token != "" {
		httpReq.Header.Set("Authorization", "Basic "+s.token)
	}

	resp, err := s.client.Do(httpReq)
	if err != nil {
		return err
	}
	defer func() { _ = resp.Body.Close() }()

	// Bounded: a signed PDF comes back base64 inside this body, so the cap is
	// the upload ceiling inflated by a third plus room, not a JSON-sized one.
	respBody, err := io.ReadAll(io.LimitReader(resp.Body, maxEsignResponse+1))
	if err != nil {
		return err
	}
	if len(respBody) > maxEsignResponse {
		return fmt.Errorf("eSign service returned more than %d bytes", maxEsignResponse)
	}
	if resp.StatusCode < 200 || resp.StatusCode >= 300 {
		var errRes struct {
			Message string `json:"message"`
		}
		_ = json.Unmarshal(respBody, &errRes)
		// Status and length only: the upstream text can quote a civil ID.
		slog.Warn("eSign: the service answered with an error",
			"status", resp.StatusCode, "upstream_message_len", len(errRes.Message))
		// A 4xx is the service refusing this request; a 5xx is the service
		// failing, which is an outage and must not read as "your certificate
		// is invalid".
		if resp.StatusCode >= 400 && resp.StatusCode < 500 {
			return fmt.Errorf("%w: status %d", ErrServiceRejected, resp.StatusCode)
		}
		return fmt.Errorf("eSign service returned status %d", resp.StatusCode)
	}
	return json.Unmarshal(respBody, out)
}

// PDFPageCount extracts the page count from raw PDF bytes so signatures can be
// placed on the last page regardless of how long the document is.
func PDFPageCount(pdfData []byte) uint {
	re := regexp.MustCompile(`/Type\s*/Page[^s]`)
	if matches := re.FindAll(pdfData, -1); len(matches) > 0 {
		return uint(len(matches))
	}
	reCount := regexp.MustCompile(`/Count\s+(\d+)`)
	if m := reCount.FindSubmatch(pdfData); len(m) > 1 {
		if n, err := strconv.Atoi(string(m[1])); err == nil && n > 0 {
			return uint(n)
		}
	}
	return 1
}
