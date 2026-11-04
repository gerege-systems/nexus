/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 *
 * Getting a finished report to the people who asked for it.
 */

package reporting

import (
	"context"
	"errors"

	"github.com/gerege-systems/nexus/backend/internal/platform/geregecore"
)

// ErrDeliveryNotConfigured is what a scheduled run reports when this deployment
// has no way to send mail. The run still happens and the outcome is still
// recorded — "produced, nowhere to send it" is a different and more useful
// state than "did not run".
var ErrDeliveryNotConfigured = errors.New("no mail transport is configured for scheduled reports")

// Deliverer sends a finished export. The scheduler, the notification sweep and
// the profile's e-mail change hold this and know nothing of how mail travels.
type Deliverer interface {
	Deliver(ctx context.Context, to []string, subject, body, filename string, attachment []byte) error
}

// GatewayDeliverer sends through the Gerege API Gateway's POST /email/send
// (gerege.api_key and gerege.email_sender_id). The platform has no SMTP of its
// own: mail is the gateway's job.
type GatewayDeliverer struct{ client *geregecore.Client }

// NewDeliverer returns the deliverer, or nil when the gateway key or sender is
// not set. A nil Deliverer is handled by its callers; it is not an error at
// startup.
//
// Asked again rather than remembered: both are console credentials, and a
// deployment that had none when it booted would otherwise go on producing
// undelivered reports until somebody restarted it.
func NewDeliverer() Deliverer {
	client := geregecore.FromEnv()
	if !client.CanSend() {
		return nil
	}
	return &GatewayDeliverer{client: client}
}

// Deliver sends one message, with the export attached when filename is set.
func (d *GatewayDeliverer) Deliver(ctx context.Context, to []string, subject, body, filename string, attachment []byte) error {
	msg := geregecore.Email{To: to, Subject: subject, Body: body}
	if filename != "" {
		msg.Attachments = []geregecore.Attachment{{Name: filename, Data: attachment}}
	}
	return d.client.SendEmail(ctx, msg)
}
