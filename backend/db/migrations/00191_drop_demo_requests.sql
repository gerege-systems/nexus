-- «Демо хүсэлт» left the core: Nexus carries no business apps (docs/APPS.md).
-- Its table (00177) goes with it, and its rows were test requests only.

-- +goose Up
DROP TABLE IF EXISTS workspace.demo_requests;

-- +goose Down
-- Nothing to restore: the app that owned the table is gone.
SELECT 1;
