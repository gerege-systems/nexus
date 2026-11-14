-- One open request at a time (the user's rule 2026-11-14): while a request for details to a partner waits on an
-- answer, the next is not sent — the same request is never sent twice. Join requests and partner requests have
-- held this already (join_requests_one_open_per_pair, uq_partnerships_live_pair). A share given back in return
-- (reciprocal_of) is no request of its own and is left out.

-- +goose Up
-- Older waiting duplicates are withdrawn, the newest one stays.
UPDATE registry.profile_shares s SET status = 'revoked', decided_at = now()
 WHERE s.status = 'pending' AND s.reciprocal_of IS NULL
   AND EXISTS (SELECT 1 FROM registry.profile_shares n
                WHERE n.requester_id = s.requester_id AND n.owner_id = s.owner_id
                  AND n.status = 'pending' AND n.reciprocal_of IS NULL
                  AND (n.created_at, n.id) > (s.created_at, s.id));
CREATE UNIQUE INDEX uq_profile_shares_one_open ON registry.profile_shares (requester_id, owner_id)
 WHERE status = 'pending' AND reciprocal_of IS NULL;

-- +goose Down
DROP INDEX registry.uq_profile_shares_one_open;
