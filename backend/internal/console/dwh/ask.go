/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

package dwh

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"log/slog"
	"os"
	"regexp"
	"strings"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgconn"

	"github.com/gerege-systems/nexus/backend/internal/console/operator"
	"github.com/gerege-systems/nexus/backend/internal/platform/credentials"
	"github.com/gerege-systems/nexus/backend/internal/platform/llm"
	"github.com/gerege-systems/nexus/backend/internal/platform/llm/gemini"
	"github.com/gerege-systems/nexus/backend/internal/platform/settings"
)

// schema is the warehouse as the model is told it: the marts in dwh.go, with
// what each column means. The model writes SQL against this and nothing else.
const schema = `PostgreSQL schema dwh (read only). Days are dates in the platform's timezone.

dim_organisation — one row per organisation on the platform.
  organisation_id uuid, slug varchar, name varchar, kind varchar ('organisation' or 'person'),
  sandbox boolean, suspended boolean, created_on date, members integer (active members now)

fact_usage_daily — one row per day, organisation and metric.
  day date, organisation_id uuid, metric varchar, value bigint
  metric is one of: active_users, actions, ai_calls, reports_sent, storage_mb.
  storage_mb and active_users are daily readings (take max over a period, never sum);
  the others are daily counts (sum over a period).

fact_activity_daily — audit events per day, organisation and action.
  day date, organisation_id uuid, action varchar (e.g. 'user.login', 'member.invite'), events bigint

fact_growth_daily — one row per day across the platform.
  day date, new_people integer, new_memberships integer, new_organisations integer

loads — when each table above was last loaded.
  mart varchar, loaded_at timestamptz, rows bigint, took_ms integer`

const instructions = `You answer questions about a multi-tenant platform by writing one PostgreSQL SELECT
over the schema below. Use only these tables. Join to dim_organisation for names.
Prefer readable column aliases. Never write anything but a single SELECT (WITH is allowed).

Reply with JSON only, no prose and no code fence:
{"sql": "<the query>", "explanation": "<one or two sentences, in the language of the question, saying what the query counts>"}

If the question cannot be answered from this schema, reply {"sql": "", "explanation": "<why, in the language of the question>"}.

`

// maxQuestion bounds what an operator can put in front of the model, and
// maxRows what comes back to the browser.
const (
	maxQuestion = 2000
	maxRows     = 200
)

// Answer is what a question gets: the SQL the model wrote, its own account of
// it, and the rows that SQL returned, as a JSON array of objects whose keys are
// in the query's column order.
type Answer struct {
	SQL         string          `json:"sql"`
	Explanation string          `json:"explanation"`
	Rows        json.RawMessage `json:"rows"`
}

// chat is the model the console's AI settings name, as they stand now. A var
// so a test can answer for it.
var chat = func() llm.Generator {
	return llm.Guard(llm.Chat(settings.Get(settings.AIProvider), os.Getenv("GEMINI_API_BASE"), credentials.AIKey(), settings.Get(settings.AIModel)))
}

// Ask has the model write the SQL and runs it.
func (s *Service) Ask(ctx context.Context, question string) (Answer, error) {
	question = strings.TrimSpace(question)
	if question == "" || len(question) > maxQuestion {
		return Answer{}, operator.Invalid("a question is between 1 and %d characters", maxQuestion)
	}

	response, err := chat().GenerateContent(ctx, gemini.Request{
		SystemInstruction: &gemini.Content{Parts: []gemini.Part{{Text: instructions + schema}}},
		Contents:          []gemini.Content{{Role: "user", Parts: []gemini.Part{{Text: question}}}},
	})
	if errors.Is(err, llm.ErrRefused) {
		return Answer{}, &operator.Refused{Status: 503, Msg: "the AI data policy is off: set it under Settings → ai.data_policy"}
	}
	if errors.Is(err, llm.ErrNotConfigured) || errors.Is(err, gemini.ErrNotConfigured) {
		return Answer{}, &operator.Refused{Status: 503, Msg: "no AI model is configured: set one under Settings → AI"}
	}
	if err != nil {
		return Answer{}, fmt.Errorf("dwh: ask the model: %w", err)
	}

	var answer Answer
	if err := json.Unmarshal([]byte(unfence(response.Text())), &answer); err != nil {
		return Answer{}, fmt.Errorf("dwh: the model did not answer in JSON: %w", err)
	}
	answer.Rows = json.RawMessage("[]")
	if strings.TrimSpace(answer.SQL) == "" {
		return answer, nil
	}
	query, err := selectOnly(answer.SQL)
	if err != nil {
		return answer, err
	}
	answer.SQL = query
	answer.Rows, err = s.run(ctx, query)
	return answer, err
}

// run executes a model's query where it can do nothing but read the
// warehouse, and turns its failure into an answer.
func (s *Service) run(ctx context.Context, query string) (json.RawMessage, error) {
	rows, err := s.query(ctx, query)
	if err != nil {
		// The model's SQL failing is an answer the operator should see — the
		// SQL is on the screen beside it — not a 500. Why it failed is the
		// database's own text, which describes the schema: logged, not sent.
		if askIsOff(err) {
			slog.ErrorContext(ctx, "dwh: the console may not call dwh.ask, so asking the warehouse is off; "+
				"migration 00210 ran without a superuser. A superuser must run: "+
				"ALTER FUNCTION dwh.ask(text, integer) OWNER TO gerege_nexus_dwh_reader; "+
				"GRANT EXECUTE ON FUNCTION dwh.ask(text, integer) TO gerege_nexus_operator; (docs/systems/DWH.md)",
				"error", err)
		} else {
			slog.WarnContext(ctx, "dwh: a model's query did not run", "error", err)
		}
		return json.RawMessage("[]"), operator.Invalid("the query did not run; the server log has the reason")
	}
	return rows, nil
}

// askIsOff tells the deployment's fault from the model's: a permission denied
// with no PL/pgSQL context was raised on the call to dwh.ask itself, not by the
// query inside it — the function was left without EXECUTE for the console
// because no superuser could give it to the reader (migration 00210).
func askIsOff(err error) bool {
	var pgErr *pgconn.PgError
	return errors.As(err, &pgErr) && pgErr.Code == "42501" && pgErr.Where == ""
}

// query hands the model's SQL to dwh.ask (migration 00210), which runs it as
// its owner, gerege_nexus_dwh_reader: USAGE on dwh and SELECT on its tables,
// nothing else, and inside a security-definer function, where PostgreSQL
// refuses any change of role — so the SQL cannot step back to the session's
// role the way it could step out of a SET LOCAL ROLE. The function also
// refuses to run outside a read-only transaction or without the timeout, and
// caps the rows; selectOnly in front of it is for a clear message.
//
// The transaction is rolled back, never committed: a read has nothing to
// commit, and a session setting the query made goes with it rather than staying
// on a pooled connection.
func (s *Service) query(ctx context.Context, query string) (json.RawMessage, error) {
	ctx = operator.Scoped(ctx)
	tx, err := s.db.BeginTx(ctx, pgx.TxOptions{AccessMode: pgx.ReadOnly})
	if err != nil {
		return nil, fmt.Errorf("dwh: begin the question's transaction: %w", err)
	}
	defer func() { _ = tx.Rollback(ctx) }()
	if _, err := tx.Exec(ctx, "SET LOCAL statement_timeout = '5s'"); err != nil {
		return nil, fmt.Errorf("dwh: bound the question: %w", err)
	}
	var rows json.RawMessage
	if err := tx.QueryRow(ctx, `SELECT dwh.ask($1::text, $2::integer)`, query, maxRows).Scan(&rows); err != nil {
		return nil, fmt.Errorf("dwh: run the model's query: %w", err)
	}
	return rows, nil
}

var leadingSelect = regexp.MustCompile(`(?is)^\s*(select|with)\b`)

// selectOnly returns the query without a trailing semicolon, or refuses it.
func selectOnly(query string) (string, error) {
	query = strings.TrimRight(strings.TrimSpace(query), "; \n\t")
	if !leadingSelect.MatchString(query) || strings.Contains(query, ";") {
		return "", operator.Invalid("the model wrote something other than one SELECT: %s", query)
	}
	return query, nil
}

// unfence takes the JSON out of a ```json fence, which models add whatever
// they are told.
func unfence(text string) string {
	text = strings.TrimSpace(text)
	if strings.HasPrefix(text, "```") {
		text = text[strings.Index(text, "\n")+1:]
		text = strings.TrimSuffix(strings.TrimSpace(text), "```")
	}
	return strings.TrimSpace(text)
}
