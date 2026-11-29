# Ontik data

- `qa-process-flow.json` – the QA process steps loaded by `npm run ontik:seed`.
- `ontik-ingest-example.json` – a complete example body for `POST /api/ontik/ingest`.

## Ingest

```
POST /api/ontik/ingest
Authorization: Bearer <INGEST_TOKEN>
Content-Type: application/json
```

Every list is optional and every record is an upsert, so re-sending the same payload is safe.
People and projects are matched by `name`; tasks, conversations, documents and skills refer to people
and projects by name, and those people and projects must already exist (send them earlier in the same
payload or in a previous run).

### Project fields

`name` is required. Everything else is optional, and the old `summary` text still works as "legacy notes".

| Field | Shape |
| --- | --- |
| `tagline`, `purpose`, `client_name`, `stage` | text (`stage` e.g. Pre-sales, Discovery, Active, On hold, Done) |
| `priority` | `low`, `medium` or `high` |
| `users_json` | `[{ name, description?, platform? }]` |
| `scope_in_json` | `["feature", { module, items: ["feature"] }]` |
| `scope_out_json` | `["text"]` |
| `tech_stack_json` | `[{ area, tools }]` |
| `timeline_json` | `[{ label, detail? }]` |
| `risks_json` | `["text"]` |
| `open_questions_json` | `[{ question, owner?, status: "open" \| "answered" }]` |
| `key_facts_json` | `[{ label, value }]` |

A list you send replaces the stored list; leave a field out to keep what is stored.

### Tasks and questions

- Tasks accept `kind` (`current`, `next`, `suggested`, default `current`) and an optional `completed_at`.
  A task set to `done` without `completed_at` gets the current time the first time it is saved as done.
- `questions` are "things to ask someone": `{ person?, project?, question, status?, answer? }`.
  The same question text for the same person and project is one question; an answered question is never reopened by ingest.

### Credentials

Never put passwords or tokens in the payload. Links with embedded credentials are rejected, and text such as
`password: abc` in the new free-text fields is replaced with `password: [removed]` before it is stored.

## Reading state

`GET /api/ontik/state` (same bearer token) returns `latest_ingest`, `last_seen`, `open_tasks`, `conversations`,
`latest_digest`, plus `projects` (with all fields above) and `open_questions`.

## Deploying the schema

```
npm run prisma:migrate:deploy
```

Run it against the direct (non-pooled) Neon connection string.
