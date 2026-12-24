# NOVARA HTTP access API integration test

This is a real HTTP + PostgreSQL integration test for the access request lifecycle. It starts the real HTTP API and database module, while stubbing only the WhatsApp session manager. No WhatsApp socket, QR pairing, production Railway service, or auth/session files are used.

## Required GitHub Actions secret

Create repository Actions secret NOVARA_TEST_DATABASE_URL using the pooled connection string for database novara on Neon branch novara-admin-code-integration-test (br-calm-cell-blpuj1bz). The test hard-fails unless the hostname exactly matches this dedicated Neon endpoint:

    ep-weathered-hat-bl1k7mqo-pooler.c-17.us-east-1.aws.neon.tech

Never use the production/default branch connection string. Keep credentials out of source code, workflow YAML, issues, and chat.

## Run

Open Actions, choose NOVARA Neon HTTP API integration, then Run workflow. Set confirm_test_branch to exactly TEST_BRANCH_ONLY.

The workflow runs npm run test:access-api-http. It tests public request creation, invalid input, admin authentication, code issue, blocked early approval, malformed and five incorrect codes, expiry, reissue, correct verification, admin approval, token hashing, missing/invalid token rejection, successful private-token authentication, and duplicate-approval rejection.

Synthetic access-request rows are deleted in a finally cleanup from the test branch. The test does not touch whatsapp_auth_files, whatsapp_auth_migration_state, or whatsapp_session_registry. It never prints the one-time code, private token, or database credentials.
