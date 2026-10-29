/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

package eidsign

import (
	"context"
	"fmt"
	"net"
	"net/http"
	"time"
)

// newAssetFetchClient fetches a URL the user typed, without letting it reach
// this deployment's own network.
//
// Two guards, and the second is the one people forget: the address is checked
// after it is resolved, at dial time, which closes DNS rebinding; and redirects
// are not followed, because a redirect is how an allowed host sends a fetch to
// a forbidden one.
func newAssetFetchClient(timeout time.Duration) *http.Client {
	dialer := &net.Dialer{Timeout: 10 * time.Second}
	safeDial := func(ctx context.Context, network, address string) (net.Conn, error) {
		host, _, err := net.SplitHostPort(address)
		if err != nil {
			return nil, err
		}
		if ip := net.ParseIP(host); ip != nil && isDisallowedFetchIP(ip) {
			return nil, fmt.Errorf("eidsign: refusing to fetch from %s", address)
		}
		conn, err := dialer.DialContext(ctx, network, address)
		if err != nil {
			return nil, err
		}
		// The address actually connected to, which is the one that matters.
		if tcp, ok := conn.RemoteAddr().(*net.TCPAddr); ok && isDisallowedFetchIP(tcp.IP) {
			_ = conn.Close()
			return nil, fmt.Errorf("eidsign: refusing to fetch from %s", tcp.IP)
		}
		return conn, nil
	}
	return &http.Client{
		Timeout:   timeout,
		Transport: &http.Transport{DialContext: safeDial},
		CheckRedirect: func(*http.Request, []*http.Request) error {
			return http.ErrUseLastResponse
		},
	}
}

// sharedAddressSpace is RFC 6598's carrier-grade NAT range, which IsPrivate
// does not cover and cloud VPCs and tailnets live in.
var sharedAddressSpace = &net.IPNet{IP: net.IPv4(100, 64, 0, 0), Mask: net.CIDRMask(10, 32)}

func isDisallowedFetchIP(ip net.IP) bool {
	return ip.IsLoopback() || ip.IsPrivate() || ip.IsLinkLocalUnicast() ||
		ip.IsLinkLocalMulticast() || ip.IsInterfaceLocalMulticast() ||
		ip.IsMulticast() || ip.IsUnspecified() || sharedAddressSpace.Contains(ip)
}
