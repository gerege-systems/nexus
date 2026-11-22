-- +goose Up
-- «Баримт бичиг» left the core on 2026-11-07 and its document store on 2026-11-20 (docs/APPS.md §0): documents are a
-- distribution's. What still named it goes too (the owner, 2026-11-22): the catalogue row the baseline seeded
-- (io.gerege.nexus.documents) and the local app older installs registered (mn.document.app). Deleting the app row
-- takes its versions, local registration and organisations' installations with it (ON DELETE CASCADE); a person's
-- installations have no key to it, so they are deleted by name. The signing rail stays (docs/SIGNING.md).
DELETE FROM workspace.person_app_installations WHERE app_id IN ('io.gerege.nexus.documents', 'mn.document.app');
DELETE FROM registry.apps WHERE id IN ('io.gerege.nexus.documents', 'mn.document.app');

-- +goose Down
-- The catalogue row as the baseline wrote it; a local app's registration and installations are not made up again.
INSERT INTO registry.apps (id, slug, name, description, icon_url, category, visibility, created_at)
VALUES ('io.gerege.nexus.documents', 'documents', 'Digital Documents & Signatures',
        'Enterprise document routing, digital signatures, and approval workflows.', '/icons/documents.png', 'Productivity',
        'public', '2026-10-30 03:49:26.715353+00')
ON CONFLICT (id) DO NOTHING;
