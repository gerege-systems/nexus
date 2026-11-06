-- Token Hub (tokenhub.mn) холболт: device code-оор батлахад үүссэн API түлхүүрийг
-- холболт хадгална (internal/workspace/integration/tokenhub.go).

-- +goose Up
ALTER TABLE workspace.integrations DROP CONSTRAINT integrations_provider_known;
ALTER TABLE workspace.integrations ADD CONSTRAINT integrations_provider_known CHECK (provider IN
    ('webhook', 'government', 'payment', 'custom_rest', 'google_drive', 'dropbox', 'google_meet', 'tokenhub'));

-- +goose Down
DELETE FROM workspace.integrations WHERE provider = 'tokenhub';
ALTER TABLE workspace.integrations DROP CONSTRAINT integrations_provider_known;
ALTER TABLE workspace.integrations ADD CONSTRAINT integrations_provider_known CHECK (provider IN
    ('webhook', 'government', 'payment', 'custom_rest', 'google_drive', 'dropbox', 'google_meet'));
