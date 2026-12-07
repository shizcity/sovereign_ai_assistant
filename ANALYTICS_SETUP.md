# Glow analytics setup

Glow’s instrumentation is opt-in and privacy-respecting. PostHog’s slim entry point is dynamically loaded during browser idle time after interactivity, only when `VITE_POSTHOG_KEY` is present; events emitted earlier are queued in memory. The backend uses that same key, or the server-only `POSTHOG_PROJECT_KEY` override, for money/auth/trial events. Sentry is also dynamically loaded after interactivity when `VITE_SENTRY_DSN` is present and is initialized on the trial endpoint when `SENTRY_DSN` is present. Failed or blocked telemetry is discarded and never interrupts the app.

## Configuration

Set these deployment environment variables without committing them to the repository:

```bash
VITE_POSTHOG_KEY=phc_...
VITE_POSTHOG_HOST=https://us.i.posthog.com
# Optional server-only override; otherwise VITE_POSTHOG_KEY is reused.
POSTHOG_PROJECT_KEY=phc_...
POSTHOG_HOST=https://us.i.posthog.com
VITE_SENTRY_DSN=https://...@...ingest.us.sentry.io/...
SENTRY_DSN=https://...@...ingest.us.sentry.io/...
```

`VITE_POSTHOG_HOST` and `POSTHOG_HOST` default to the PostHog US capture host. Use the host supplied by your PostHog project if the project is in another region. If a key is absent, that integration is dormant and the app continues to work normally.

## Events

The server accepts only this allowlist:

- `landing_viewed`: `referrer`, `utm_source`, `utm_medium`, `utm_campaign`, `utm_term`, `utm_content`
- `cta_clicked`: `button` (`header`, `hero`, `pricing`, or `feature_card`)
- `signup_started`: `source`
- `signup_completed`: returning-user boolean
- `first_message_sent`: model name only, server-claimed once per account after the first successful assistant response
- `trial_round_table_started`
- `trial_round_table_completed`
- `trial_limit_hit`
- `upgrade_clicked`: client-side `plan` (`pro` or `creator`) on each upgrade control
- `checkout_completed`: server-confirmed `plan` (`pro` or `creator`) and `amount` in Stripe cents
- `session_started`: returning-user boolean

The ingestion endpoint rejects unknown event names, strips arbitrary properties, limits property sizes, and drops keys that could contain email addresses, prompts, questions, message contents, answers, tokens, or passwords. No user email is used as an analytics distinct ID. Anonymous browser activity uses a random local-storage identifier; authenticated server events use the internal user ID. The first-message account claim is stored in `users.firstMessageSentAt`, so it is not reset by changing browser storage or switching devices.

Sentry has default PII collection disabled by configuration and removes user/request data before sending. Frontend query failures, unhandled promise rejections, uncaught browser errors, and React render errors are reported without request bodies or message content.

## Dashboards

- PostHog: [PostHog](https://app.posthog.com/) → select the Glow project → **Product analytics** → **Events**. Create funnels such as `landing_viewed` → `trial_round_table_completed` → `signup_completed` → `first_message_sent`.
- Sentry: [Sentry](https://sentry.io/) → select the Glow project → **Issues**. Filter by the `source` tag (`window.onerror`, `unhandledrejection`, `query`, `mutation`, or `react-error-boundary`).
