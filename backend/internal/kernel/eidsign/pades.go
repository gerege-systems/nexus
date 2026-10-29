/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

package eidsign

import (
	"context"
	"crypto/x509"
	"encoding/base64"
	"encoding/json"
	"errors"
	"fmt"
	"log/slog"
	"strings"

	eid "github.com/gerege-systems/eid-mongolia-sdk-go"
	"github.com/gerege-systems/eid-mongolia-sdk-go/pades"
)

// The PDF ceremony: client-side PAdES.
//
// eID no longer puts a signature into a document — its /signature/stamp
// answers 404 on every host — so the document is built here, with eID's own
// SDK (eid-mongolia-sdk-go/pades, its README §7), and eID signs only a
// 32-byte digest:
//
//  1. Init: the citizen's phone is asked which signing certificate to use
//     (certificate choice — a tap, no PIN);
//  2. Poll, once that is answered: the document is prepared around that
//     certificate, and the digest of its signed attributes (DTBS) is pushed
//     to the same device for PIN2;
//  3. Poll, once PIN2 is entered: the signature is verified exactly as a
//     digest ceremony's is (verifyResult), against the DTBS this server
//     computed, and must come from the certificate that was chosen;
//  4. Stamp: the signature goes into the document with a timestamp and
//     revocation data (PAdES-BASELINE-LT), and eID registers it so that the
//     QR on the document's verification page resolves.
//
// To the caller it is one session: Poll answers running through both of the
// phone's steps, and the session id never changes.

// startCertChoice opens a PDF ceremony: the certificate choice, and for a
// signature in an organisation's name the role eID will write into it.
func (u *usecase) startCertChoice(ctx context.Context, st *signState) (string, error) {
	if u.rpErr != nil {
		return "", fmt.Errorf("eidsign: the eID client is not configured: %w", u.rpErr)
	}
	etsi := toEtsi(st.RegNo)
	// The role is read before the phone is asked anything, so a citizen who
	// cannot represent the organisation is told so without a prompt.
	if st.OnBehalfOfOrg != "" {
		reps, err := u.rp.Organization.GetRepresentations(ctx, etsi)
		if err != nil {
			return "", fmt.Errorf("eidsign: read the representations: %w", err)
		}
		found := false
		for _, rep := range reps.Representations {
			if strings.EqualFold(strings.TrimSpace(rep.OrgEtsi), st.OnBehalfOfOrg) {
				st.ClaimedRole, found = rep.ClaimedRole, true
				break
			}
		}
		if !found {
			return "", ErrNotRepresentative
		}
	}
	cc, err := u.rp.Sign.CertificateChoiceByEtsi(ctx, etsi, &eid.CertChoiceOptions{CertificateLevel: signCertLevel})
	if err != nil {
		return "", fmt.Errorf("eidsign: start the certificate choice: %w", err)
	}
	st.Stage, st.V3SessionID, st.ExpiresAt = stageCert, cc.SessionID, cc.ExpiresAt
	return cc.VC, nil
}

// askForPIN2 takes the certificate the citizen chose, prepares the document
// around it and pushes the DTBS to that same device.
//
// An error that retrying can mend (eID unreachable, busy) is reported as
// such, and leaves st as it was: the choice stays answered at eID, so the
// next poll prepares again.
func (u *usecase) askForPIN2(ctx context.Context, st *signState, res v3PollResult) (retry bool, err error) {
	der, err := base64.StdEncoding.DecodeString(strings.TrimSpace(res.CertValue))
	if err != nil {
		return false, fmt.Errorf("eidsign: the chosen certificate is not base64: %w", err)
	}
	crt, err := x509.ParseCertificate(der)
	if err != nil {
		return false, fmt.Errorf("eidsign: the chosen certificate does not parse: %w", err)
	}
	if res.DocumentNumber == "" {
		return false, errors.New("eidsign: the certificate choice names no device")
	}
	pdfBytes, err := base64.StdEncoding.DecodeString(st.PDFBase64)
	if err != nil {
		return false, fmt.Errorf("eidsign: decode the stored document: %w", err)
	}
	fileName := clampFileName(st.Filename)
	if fileName == "" {
		fileName = "document.pdf"
	}
	// The certificate here is not trusted yet, and need not be: it is only
	// built into what is signed. The signature that comes back is verified
	// against it and the trust store before anything counts (verifyResult).
	// The parse runs bounded: the document is the citizen's upload.
	prepared, err := boundedPDFWork(ctx, pdfWorkTimeout, func() (*pades.Prepared, error) {
		return u.prepare(pdfBytes, pades.PrepareOptions{
			SignerCert: crt.Raw, VerifyPage: true, FileName: fileName, ClaimedRole: st.ClaimedRole,
		})
	})
	if err != nil {
		return false, fmt.Errorf("eidsign: prepare the document (%s): %w", pades.ErrorCode(err), err)
	}
	signer := &eid.Signer{
		DocumentNumber: res.DocumentNumber, Certificate: crt,
		CertificateDERB64: base64.StdEncoding.EncodeToString(crt.Raw), CertChoiceSessionID: st.V3SessionID,
	}
	dtbs := base64.StdEncoding.EncodeToString(prepared.DTBS)
	s, err := u.rp.Sign.DigestForSigner(ctx, signer, dtbs,
		[]eid.Interaction{{Type: "displayTextAndPIN", DisplayText60: clampDisplayText(pdfDisplayText)}},
		&eid.SignOptions{CertificateLevel: signCertLevel, OnBehalfOf: st.OnBehalfOfOrg, FileName: fileName})
	if err != nil {
		var forbidden *eid.ForbiddenError
		if st.OnBehalfOfOrg != "" && errors.As(err, &forbidden) {
			return false, fmt.Errorf("%w: %w", ErrNotRepresentative, err)
		}
		return transient(err), fmt.Errorf("eidsign: ask for PIN2: %w", err)
	}
	st.Stage, st.V3SessionID, st.ExpiresAt = stageSign, s.SessionID, s.ExpiresAt
	st.DTBSB64, st.SignerCert = dtbs, signer.CertificateDERB64
	st.Prepared, st.PDFBase64 = prepared.State, ""
	return false, nil
}

// pdfDisplayText is what the phone shows above PIN2 for a document.
const pdfDisplayText = "Gerege — баримтад гарын үсэг"

// transient is an eID error that asking again can mend.
func transient(err error) bool {
	var network *eid.NetworkError
	var api *eid.APIError
	return errors.As(err, &network) || (errors.As(err, &api) && api.Retryable())
}

// Stamp returns the signed document, building it on the first call.
//
// pades.Complete fetches a timestamp and the certificates' revocation data;
// either being unavailable is ErrStampUnavailable, and the prepared state is
// kept so that the next call completes the same signature without asking the
// citizen again. Once built the document is kept, so every later call hands
// back the same bytes.
func (u *usecase) Stamp(ctx context.Context, ownerRegNo, sessionID string) (DownloadResult, error) {
	st, err := u.loadState(ctx, sessionID)
	if err != nil || st.RegNo != ownerRegNo {
		return DownloadResult{}, ErrSessionNotFound
	}
	if st.State != "completed" {
		return DownloadResult{}, ErrNotCompleted
	}
	if st.Stage != stageSign {
		// A digest ceremony, or one completed before this flow (eID signed
		// the bare document hash, which no PAdES signature can carry).
		return DownloadResult{}, errors.New("eidsign: this ceremony signed no document that can be completed")
	}
	if st.SignedPDFBase64 == "" {
		if err := u.complete(ctx, sessionID, &st); err != nil {
			return DownloadResult{}, err
		}
	}
	// ponytail: a registration eID refused is retried only when the document
	// is asked for again; a retry queue if callers stop asking twice.
	if len(st.Registration) > 0 {
		u.register(ctx, sessionID, &st)
	}
	signed, err := base64.StdEncoding.DecodeString(st.SignedPDFBase64)
	if err != nil {
		return DownloadResult{}, fmt.Errorf("eidsign: decode the signed document: %w", err)
	}
	return DownloadResult{PDF: signed, Filename: signedName(st.Filename)}, nil
}

// complete builds the PAdES-BASELINE-LT document and keeps it in st.
func (u *usecase) complete(ctx context.Context, sessionID string, st *signState) error {
	var sig struct {
		Value string `json:"value"`
	}
	if err := json.Unmarshal(st.Signature, &sig); err != nil {
		return fmt.Errorf("eidsign: the stored signature does not parse: %w", err)
	}
	raw, err := base64.StdEncoding.DecodeString(strings.TrimSpace(sig.Value))
	if err != nil {
		return fmt.Errorf("eidsign: the stored signature is not base64: %w", err)
	}
	done, err := u.completePAdES(ctx, st.Prepared, raw, pades.CompleteOptions{})
	if err != nil {
		switch pades.ErrorCode(err) {
		case pades.CodeTSAUnavailable, pades.CodeLTVUnavailable:
			return fmt.Errorf("%w: %w", ErrStampUnavailable, err)
		}
		return fmt.Errorf("eidsign: complete the signed document (%s): %w", pades.ErrorCode(err), err)
	}
	reg, err := pades.Registration(done, pades.RegistrationOptions{
		Medium: eid.PDFMediumPhone, SessionID: st.V3SessionID, OnBehalfOf: st.OnBehalfOfOrg,
	})
	if err == nil {
		st.Registration, err = json.Marshal(reg)
	}
	if err != nil {
		// The document is a complete signature without it; only eID's
		// /verify page will not know it.
		slog.ErrorContext(ctx, "eidsign: the signed document cannot be registered with eID",
			"session_id", sessionID, "error", err)
	}
	st.SignedPDFBase64, st.Prepared = base64.StdEncoding.EncodeToString(done.PDF), nil
	// Kept before it is handed out: a second Complete would carry another
	// timestamp, and one ceremony has one document.
	if err := u.saveState(ctx, sessionID, *st); err != nil {
		return fmt.Errorf("eidsign: keep the signed document: %w", err)
	}
	return nil
}

// register records the signature with eID. A failure is logged and kept for
// the next call: the document is valid without it.
func (u *usecase) register(ctx context.Context, sessionID string, st *signState) {
	var reg eid.PDFSignatureRegistration
	if err := json.Unmarshal(st.Registration, &reg); err != nil {
		slog.ErrorContext(ctx, "eidsign: the stored eID registration does not parse", "session_id", sessionID, "error", err)
		return
	}
	if _, err := u.rp.PDF.RegisterSignature(ctx, reg); err != nil {
		slog.ErrorContext(ctx, "eidsign: eID did not register the signed document; asked again on the next download",
			"session_id", sessionID, "error", err)
		return
	}
	st.Registration = nil
	if err := u.saveState(ctx, sessionID, *st); err != nil {
		slog.WarnContext(ctx, "eidsign: could not record the eID registration", "session_id", sessionID, "error", err)
	}
}
