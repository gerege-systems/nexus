-- +goose Up
-- The other business apps the baseline seeded into the catalogue go as «Баримт бичиг» did (00230; the owner,
-- 2026-11-22): «Public Billing & e-Barimt» and «State Services» left the core long ago (billing for the commerce
-- distribution, gov-services for gerege-gov) and only their rows were left. Their versions, local registrations and
-- organisations' installations go with them (ON DELETE CASCADE); a person's installations have no key, so by name.
DELETE FROM workspace.person_app_installations WHERE app_id IN ('io.gerege.nexus.billing', 'io.gerege.nexus.gov_services');
DELETE FROM registry.apps WHERE id IN ('io.gerege.nexus.billing', 'io.gerege.nexus.gov_services');

-- +goose Down
-- The catalogue rows as the baseline wrote them.
INSERT INTO registry.apps (id, slug, name, description, icon_url, category, visibility, created_at) VALUES
    ('io.gerege.nexus.billing', 'billing', 'Public Billing & e-Barimt',
     'State fee invoicing, public service payments, and e-Barimt tax receipts.', '/icons/billing.png', 'Finance', 'public',
     '2026-10-30 03:49:26.715353+00'),
    ('io.gerege.nexus.gov_services', 'gov-services', 'State Services',
     'Service passport registry, citizen applications, appointments and the officer queue.', '/icons/gov_services.png',
     'Public Service', 'public', '2026-10-30 03:49:26.737115+00')
ON CONFLICT (id) DO NOTHING;
