-- The signing rail answers to no app: the documents app left the core
-- (docs/APPS.md §0), and the rail's permissions and reports are the platform's.
-- Renamed in place, so role_permissions (by permission id) keep every grant
-- and a report's schedules and grants keep pointing at it.

-- +goose Up
UPDATE registry.permissions SET code = 'signing.read', name = 'Read signatures',
       description = 'View PDFs on the signing rail, their signature status and the signature log'
 WHERE code = 'documents.read';
UPDATE registry.permissions SET code = 'signing.sign', name = 'Sign',
       description = 'Apply an eID or HSM digital signature, or reject a document'
 WHERE code = 'documents.sign';
UPDATE registry.permissions SET code = 'signing.manage', name = 'Manage signing',
       description = 'Upload PDFs, run signing batches, set the signing policy, stamp placement and the HSM'
 WHERE code = 'documents.manage';

UPDATE workspace.report_schedules SET report_key = 'signing.' || split_part(report_key, '.', 2)
 WHERE report_key IN ('documents.signatures_by_rail', 'documents.signer_activity');
UPDATE workspace.report_grants SET report_key = 'signing.' || split_part(report_key, '.', 2)
 WHERE report_key IN ('documents.signatures_by_rail', 'documents.signer_activity');

-- +goose Down
UPDATE registry.permissions SET code = 'documents.' || split_part(code, '.', 2)
 WHERE code IN ('signing.read', 'signing.sign', 'signing.manage');
UPDATE workspace.report_schedules SET report_key = 'documents.' || split_part(report_key, '.', 2)
 WHERE report_key IN ('signing.signatures_by_rail', 'signing.signer_activity');
UPDATE workspace.report_grants SET report_key = 'documents.' || split_part(report_key, '.', 2)
 WHERE report_key IN ('signing.signatures_by_rail', 'signing.signer_activity');
