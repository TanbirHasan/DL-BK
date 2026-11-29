# DL-BK

## Ontik section

Sign in with your existing Daily Life account and open `/ontik`. The Vercel frontend uses the existing `NEXT_PUBLIC_API_URL`, set to the Express origin without an `/api` suffix. Set these variables on the Express host:

- `ONTIK_OWNER_USER_ID` is the UUID of your existing account. Get it from the `id` field in the authenticated `GET /api/auth/me` response.
- `INGEST_TOKEN` is the automation token. Generate it with `openssl rand -hex 32` and save the same value in your job's secret store.

Keep the existing `DATABASE_URL`, `CORS_ORIGIN`, and authentication settings. If the Express backend is hosted separately, its variables go on that host. From `backend/` run:

```sh
npm run prisma:migrate:deploy
npm run ontik:seed
```

The seed adds the initial people and projects and loads the checklist, milestones, template catalog and Drive tree from `data/qa-process-flow.json`. Re-running the seed refreshes the source data and preserves existing people, projects, earlier steps, manual framework edits and project progress.

### QA Process Flow

After deploying the updated backend, run `npm run ontik:seed` once against the same database as the backend. The seed installs the framework without adding sample project progress. Open `/ontik/qa-process-flow`, then select a project to track its steps. N/A steps are excluded from the completion percentage.

Automation can include optional `process_progress` entries in a normal ingest. Each entry upserts by project name and checklist ID. Supply `owner_person` as an existing name. Omitted note, owner, and delivery link fields retain their previous values. Send `null` to clear a field. Statuses are `not_started`, `in_progress`, `done`, `blocked`, and `n_a`.

```json
{
  "kind": "morning",
  "run_at": "2026-11-29T09:00:00+06:00",
  "process_progress": [
    {
      "project": "XYPO",
      "step_id": "QA-14",
      "status": "done",
      "owner_person": "Nourin",
      "note": "Build smoke completed in staging.",
      "delivery_link": "https://example.com/qa/smoke-run"
    }
  ]
}
```

To import a full framework through automation, send the contents of `data/qa-process-flow.json` as the optional `process_framework` object. The state endpoint returns the seeded catalog, milestones, steps, folders, and project progress under `process`. See `data/ontik-ingest-example.json` for a payload that also includes the redesigned project and task fields.

### Ingest and state

Send uncompressed JSON up to 1 MB to `POST /api/ontik/ingest`. Use exact names in `person`, `shared_by`, and `project` references and include new people and projects in the same request or an earlier one. Dates use `YYYY-MM-DD`. Timestamps include an offset. Conversation and document dates accept either. Send summaries and permanent links only. Leave out raw chat, passwords, tokens, credentials, and signed URLs.

Save this as `ontik-payload.json` and adjust the dates for your run. Only `kind` and `run_at` are required.

```json
{
  "kind": "night",
  "run_at": "2026-11-29T20:00:00+06:00",
  "last_seen": { "discord": "message-123", "jira": "2026-11-29T13:45:00Z" },
  "people": [
    { "name": "Nourin", "role": "QA trainee", "channel": "discord", "notes": "Practising regression testing." }
  ],
  "projects": [
    { "name": "XYPO", "pm_name": "Tashin Parvez", "status": "In QA", "jira_key": "XYPO", "qa_hours": 8, "summary": "Checkout regression is underway.", "updated_at": "2026-11-29T13:45:00Z" }
  ],
  "conversations": [
    { "date": "2026-11-29T13:00:00Z", "person": "Nourin", "project": "XYPO", "channel": "discord", "summary": "Reviewed checkout coverage.", "instruction": "Try the failed payment case.", "next_step": "Review the screenshots together.", "open_question": "Which sandbox should QA use?", "source_ref": "discord:message-123" }
  ],
  "documents": [
    { "title": "Checkout checklist", "url": "https://example.com/qa/checkout", "project": "XYPO", "shared_by": "Nourin", "date": "2026-11-29T13:05:00Z", "note": "Includes the failed payment case." }
  ],
  "tasks": [
    { "title": "Test failed payments", "person": "Nourin", "project": "XYPO", "status": "open", "assigned_date": "2026-11-29", "due_date": "2026-11-30", "note": "Attach screenshots to the Jira ticket." }
  ],
  "skills": [
    { "person": "Nourin", "skill": "Regression testing", "status": "learning", "date": "2026-11-29", "note": "Practise with the checkout checklist." }
  ],
  "jira_tickets": [
    { "key": "XYPO-24", "title": "Cover failed payments", "status": "In QA", "project": "XYPO", "assignee": "Nourin", "updated_at": "2026-11-29T13:45:00Z", "url": "https://example.com/jira/browse/XYPO-24" }
  ],
  "digest": { "date": "2026-11-29", "body_markdown": "## Checkout QA\n\n- Reviewed the checklist.\n- Next: test failed payments." }
}
```

Counts report entries processed, including updates. A night brief takes precedence when both runs send a brief for the same date. Each authenticated ingest attempt has a log entry. `GET /api/ontik/state` returns `latest_ingest`, the last successful `last_seen` cursor for each source, `open_tasks` (open and doing), the preceding seven days of `conversations`, and `latest_digest`. Today checks for a stale night run on Monday through Friday in Asia/Dhaka.

### Test with curl

Point `ONTIK_URL` at the frontend or Express origin. Load `INGEST_TOKEN` from your secret store before running authenticated calls.

```sh
ONTIK_URL=http://localhost:3000
curl -i "$ONTIK_URL/api/ontik/ingest" -H 'Content-Type: application/json' \
  --data-binary @ontik-payload.json
curl -i "$ONTIK_URL/api/ontik/ingest" -H 'Content-Type: application/json' \
  -H 'Authorization: Bearer wrong' --data-binary @ontik-payload.json
for attempt in 1 2; do
  curl -i "$ONTIK_URL/api/ontik/ingest" -H 'Content-Type: application/json' \
    -H "Authorization: Bearer $INGEST_TOKEN" --data-binary @ontik-payload.json
done
curl -i "$ONTIK_URL/api/ontik/state" -H "Authorization: Bearer $INGEST_TOKEN"
```

Expect `401` for the first two posts and `200` for both authenticated posts. The repeat updates the same entries.
