/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 *
 * Signing in an organisation's name, as modules are handed it.
 */

package signing

import (
	"context"
	"crypto/sha256"
	"encoding/hex"
	"errors"
	"fmt"
	"strings"
	"time"

	kerneleid "github.com/gerege-systems/nexus-gerege-private/backend/internal/kernel/eid"
	"github.com/gerege-systems/nexus-gerege-private/backend/internal/kernel/eidsign"
	"github.com/gerege-systems/nexus-gerege-private/backend/internal/workspace/identity/eidmongolia"
	"github.com/gerege-systems/nexus-gerege-private/backend/pkg/nexus"
)

// orgEID is the part of the eID service this rail calls. An interface so the
// tests can stand in for eID; *eidmongolia.Service is the only real one.
type orgEID interface {
	Enabled() bool
	Representations(ctx context.Context, personEtsi string) ([]eidmongolia.Representation, error)
	SignPDF(ctx context.Context, in eidmongolia.SignRequest) (eidmongolia.InitResult, error)
	SignDigest(ctx context.Context, regNo, fullName, digestHex, displayText, docName, onBehalfOfOrg string) (eidmongolia.InitResult, error)
	Completed(ctx context.Context, ownerRegNo, sessionID string) (eidmongolia.Completed, error)
}

// orgRail is nexus.OrganisationSigner. It holds the checks the /esign/sign/init
// handler makes for a person, rebuilt for a caller that is a module: the
// workspace and the permission come from the request and are checked against
// the session, and the representation is checked against eID before anything
// is asked of the citizen's phone.
type orgRail struct {
	store *store
	perms nexus.PermissionStore
	eid   orgEID
}

// OrganisationRail publishes signing in an organisation's name. Like Rail, it
// exists with no eID registration and answers ErrSigningUnavailable.
func OrganisationRail(p nexus.Platform, eid *eidmongolia.Service) nexus.OrganisationSigner {
	rail := orgRail{store: &store{db: p.DB()}, perms: p.Permissions()}
	if eid != nil {
		rail.eid = eid
	}
	return rail
}

func (r orgRail) SignForOrganisation(ctx context.Context, request nexus.OrgSignatureRequest) (nexus.OrgSignatureSession, error) {
	if r.eid == nil || !r.eid.Enabled() {
		return nexus.OrgSignatureSession{}, nexus.ErrSigningUnavailable
	}
	if (len(request.PDF) == 0) == (request.DigestHex == "") {
		return nexus.OrgSignatureSession{}, errors.New("nexus: an organisation signature needs exactly one of PDF and DigestHex")
	}
	if strings.TrimSpace(request.Permission) == "" {
		// An empty code would read as "no permission needed", which is the
		// one answer this check must never give by accident.
		return nexus.OrgSignatureSession{}, errors.New("nexus: an organisation signature needs the permission the caller must hold")
	}

	// Who is asking, and for which organisation. The workspace in the request
	// must be the one the session is acting in: a module passing another id
	// is a module trying to sign in somebody else's name.
	claims, err := nexus.UserFromContext(ctx)
	if err != nil {
		return nexus.OrgSignatureSession{}, err
	}
	acting, err := nexus.WorkspaceID(ctx)
	if err != nil {
		return nexus.OrgSignatureSession{}, err
	}
	if request.WorkspaceID == "" || request.WorkspaceID != acting || claims.WorkspaceID != acting {
		return nexus.OrgSignatureSession{}, fmt.Errorf("%w: not acting in that organisation", nexus.ErrForbidden)
	}
	// The push lands on a phone in a person's name; an operator wearing their
	// account is not them (the /esign routes refuse the same).
	if claims.Impersonated {
		return nexus.OrgSignatureSession{}, fmt.Errorf("%w: an impersonated session cannot sign", nexus.ErrForbidden)
	}
	if !claims.IsAdmin {
		// GetUserPermissions reads active memberships only, so a non-member
		// holds nothing and is refused here too.
		perms, err := r.perms.GetUserPermissions(ctx, acting, claims.UserID)
		if err != nil {
			return nexus.OrgSignatureSession{}, err
		}
		if !perms[request.Permission] {
			return nexus.OrgSignatureSession{}, fmt.Errorf("%w: permission %s required", nexus.ErrForbidden, request.Permission)
		}
	}

	identity, err := r.store.eidIdentityFor(ctx, claims.UserID)
	if err != nil {
		return nexus.OrgSignatureSession{}, err
	}
	if identity == nil || identity.PersonEtsi == "" {
		return nexus.OrgSignatureSession{}, nexus.ErrNoSignerIdentity
	}

	register, err := r.store.registrationNumber(ctx, acting)
	if err != nil {
		return nexus.OrgSignatureSession{}, err
	}
	if register == "" {
		return nexus.OrgSignatureSession{}, nexus.ErrNoOrganisationRegister
	}
	orgEtsi := kerneleid.OrgEtsi(register)

	// eID would refuse the ceremony with a 403 anyway. Asking first keeps the
	// refusal from costing the citizen a prompt, and keeps the audit row below
	// for ceremonies that can happen.
	reps, err := r.eid.Representations(ctx, identity.PersonEtsi)
	if err != nil {
		return nexus.OrgSignatureSession{}, err
	}
	rep, ok := representationOf(reps, orgEtsi, time.Now())
	if !ok {
		return nexus.OrgSignatureSession{}, nexus.ErrNotRepresentative
	}

	digestHex := strings.ToLower(strings.TrimSpace(request.DigestHex))
	if len(request.PDF) > 0 {
		sum := sha256.Sum256(request.PDF)
		digestHex = hex.EncodeToString(sum[:])
	}
	signerName := strings.TrimSpace(identity.Surname + " " + identity.GivenName)
	regNo := civilIDFromEtsi(identity.PersonEtsi)

	// Before the side effect: the record says who asked to sign what in whose
	// name even if the call below fails half-way.
	nexus.Audit(ctx, acting, claims.UserID, "esign.org_sign_requested", "esign", map[string]any{
		"on_behalf_of": orgEtsi, "permission": request.Permission,
		"document_name": request.DocumentName, "document_hash": digestHex,
	})

	var started eidmongolia.InitResult
	if len(request.PDF) > 0 {
		started, err = r.eid.SignPDF(ctx, eidmongolia.SignRequest{
			RegNo: regNo, FullName: signerName, FileName: request.DocumentName,
			PDF: request.PDF, OnBehalfOfOrg: orgEtsi,
		})
	} else {
		started, err = r.eid.SignDigest(ctx, regNo, signerName, digestHex,
			request.DisplayText, request.DocumentName, orgEtsi)
	}
	if errors.Is(err, eidsign.ErrNotRepresentative) {
		return nexus.OrgSignatureSession{}, nexus.ErrNotRepresentative
	}
	if err != nil {
		return nexus.OrgSignatureSession{}, err
	}
	return nexus.OrgSignatureSession{
		SignatureSession: nexus.SignatureSession{
			SessionID: started.SessionID, VerificationCode: started.VerificationCode,
		},
		SignerRegNumber: regNo,
		OrgRegister:     register,
		OrgName:         rep.OrgName,
	}, nil
}

func (r orgRail) OrganisationSignature(ctx context.Context, ownerRegNumber, sessionID string) (nexus.OrgSignature, error) {
	if r.eid == nil || !r.eid.Enabled() {
		return nexus.OrgSignature{}, nexus.ErrSigningUnavailable
	}
	done, err := r.eid.Completed(ctx, ownerRegNumber, sessionID)
	if err != nil {
		return nexus.OrgSignature{}, err
	}
	// A personal ceremony answers as an unknown one: handing it back with an
	// empty organisation would let a caller file it as the company's.
	if done.OnBehalfOfOrg == "" {
		return nexus.OrgSignature{}, eidsign.ErrSessionNotFound
	}
	return nexus.OrgSignature{
		OrgRegister:     civilIDFromEtsi(done.OnBehalfOfOrg),
		OrgName:         done.OnBehalfOfOrgName,
		SignerRegNumber: ownerRegNumber,
		SignerName:      done.SignerName,
		SignerSerial:    done.SignerSerial,
		SignedAt:        done.SignedAt,
		Certificate:     done.SignerCert,
	}, nil
}

// representationOf finds the right to act for orgEtsi that holds at now.
func representationOf(reps []eidmongolia.Representation, orgEtsi string, now time.Time) (eidmongolia.Representation, bool) {
	for _, rep := range reps {
		if kerneleid.OrgEtsi(rep.OrgEtsi) != orgEtsi && kerneleid.OrgEtsi(rep.OrgRegister) != orgEtsi {
			continue
		}
		if (rep.ValidFrom != nil && now.Before(*rep.ValidFrom)) || (rep.ValidTo != nil && now.After(*rep.ValidTo)) {
			continue
		}
		return rep, true
	}
	return eidmongolia.Representation{}, false
}
