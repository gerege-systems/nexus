package config

import "testing"

// An HTTPS deployment that never named its environment would otherwise run
// with every development allowance on.
func TestValidateProductionRefusesAnImplicitEnvironmentBehindHTTPS(t *testing.T) {
	for _, tc := range []struct {
		environment, origin string
		refused             bool
	}{
		{"", "https://nexus.example", true},
		{"  ", "HTTPS://nexus.example", true},
		{"", "http://nexus.localhost:3000", false},
		{"", "", false},
		{"development", "https://nexus.example", false},
		{"staging", "https://nexus.example", false},
	} {
		t.Setenv("ENVIRONMENT", tc.environment)
		t.Setenv("PUBLIC_ORIGIN", tc.origin)
		err := ValidateProduction()
		if (err != nil) != tc.refused {
			t.Errorf("ENVIRONMENT=%q PUBLIC_ORIGIN=%q: err = %v, want refused=%v", tc.environment, tc.origin, err, tc.refused)
		}
	}
}

// Mocks and the demo account are opt-in everywhere: unset means off, whatever
// ENVIRONMENT says — including when it says nothing.
func TestMocksAndSeedingAreOptIn(t *testing.T) {
	for _, environment := range []string{"", "development", "production"} {
		t.Setenv("ENVIRONMENT", environment)
		t.Setenv("EID_MOCK_MODE", "")
		t.Setenv("SEED_DEMO_DATA", "")
		if MockEnabled("EID_MOCK_MODE") {
			t.Errorf("ENVIRONMENT=%q: an unset mock flag enabled mock mode", environment)
		}
		if SeedingEnabled() {
			t.Errorf("ENVIRONMENT=%q: an unset SEED_DEMO_DATA seeded the demo account", environment)
		}
		for _, value := range []string{"true", "1", "YES"} {
			t.Setenv("EID_MOCK_MODE", value)
			t.Setenv("SEED_DEMO_DATA", value)
			// Production refuses every mock, asked for or not.
			if MockEnabled("EID_MOCK_MODE") != (environment != "production") {
				t.Errorf("ENVIRONMENT=%q: EID_MOCK_MODE=%q gave mock %v", environment, value, MockEnabled("EID_MOCK_MODE"))
			}
			if !SeedingEnabled() {
				t.Errorf("ENVIRONMENT=%q: %q did not enable seeding", environment, value)
			}
		}
		t.Setenv("EID_MOCK_MODE", "false")
		if MockEnabled("EID_MOCK_MODE") {
			t.Errorf("ENVIRONMENT=%q: false enabled mock mode", environment)
		}
	}
}
