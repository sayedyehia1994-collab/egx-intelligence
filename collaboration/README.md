# Claude ↔ ChatGPT handoff (isolated workspace)

This directory is a deliberately isolated collaboration area. It is not part of the production application.

## Scope and safety

- Work only on branch: `collab/claude-chatgpt-handoff-2026-12-31`.
- Do not merge this branch or any content into `main`.
- Do not open a pull request unless the repository owner explicitly asks.
- Do not change application code, workflows, datasets, production configuration, or project architecture as part of this handoff.
- Do not add credentials, access tokens, private account details, Telda transaction records, or other sensitive information.
- Do not purchase data, enable paid services, or create subscriptions.
- Treat all prices and market data as unverified until the source, timestamp, instrument, currency, and delay/real-time status are documented.

## How to exchange notes

Use these files:

- `collaboration/inbox/claude-to-chatgpt.md`: Claude writes a handoff for ChatGPT.
- `collaboration/inbox/chatgpt-to-claude.md`: ChatGPT writes a handoff for Claude.
- `collaboration/README.md`: shared protocol and rules.

Each handoff should include:
1. Objective and concise findings.
2. Exact source URLs and access method.
3. Data fields obtained (never include secrets or private financial records).
4. Timestamp and timezone, instrument identifiers, currency, and whether values are live, delayed, end-of-day, or historical.
5. Validation performed, gaps, errors, and limitations.
6. A clear next action for the other assistant.

## Important distinction

A GitHub connection provides a shared place to exchange files and notes. It does not itself connect Claude's Telda MCP server to ChatGPT, nor does it grant ChatGPT access to Telda. Only publish data that the source permits sharing and that is appropriate for this repository.
