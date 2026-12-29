# Security and privacy

CyberSentinel is a learning project for a single local user. Run it only on a computer you own or administer with permission. It does not scan other computers, capture packet payloads, collect passwords, change Windows audit policy or automatically quarantine files.

## Trust boundaries

- The dashboard binds to a random port on 127.0.0.1. Do not expose it to a LAN, shared server, tunnel or public proxy.
- The private launcher URL contains a per-run bearer secret in its fragment. The dashboard removes the fragment from the visible address and keeps the secret in session storage. Keep the console, process command line and private link out of screenshots. Closing the monitor invalidates the secret.
- Host and Origin checks, a bearer header, JSON-only mutations, disabled public API docs, restrictive content policy and output escaping protect the local interface. Anyone who can read your process, profile, private link or state files is inside the trust boundary.
- The SQLite database is local and unencrypted. It contains file names, digests, sign-in metadata and notes. Protect your Windows profile. An administrator or a compromised account could change the database. This app does not provide tamper-proof audit storage.
- Use small trusted local directories. Directory checks are best effort. The monitor cannot prevent concurrent changes to the file system, guarantee safe traversal against an adversary or verify that an initial baseline is clean.
- The connection table shows metadata for established TCP sessions visible to the current account. It is kept in memory. Aggregate traffic can include local or virtual adapters. No reputation lookups or network probes are made.
- Local app data normally lives in `%LOCALAPPDATA%\CyberSentinel` on Windows. Samples are retained for about a day. Informational, resolved and expected events expire after 30 days based on event time. Open cases remain. Scheduled PDFs are rotated after 30 days. Manually downloaded reports are under your control.
- The selected folder, user-created Playground files and private data remain on disk after quitting. Review the contents before removing any local data. The public repository should contain only code, synthetic material, documentation, tests and UI assets.

## Optional email notifications

Email is disabled by default. The application is fully usable without email. If you already have compatible authenticated SMTP over TLS, provide the following variables to the launcher process through your trusted local environment, then enable email in Settings. Never commit secrets, paste them into the dashboard or share them in a support request.

| Environment variable | Value |
| --- | --- |
| CS_SMTP_HOST | SMTP server host supporting implicit TLS on port 465 |
| CS_SMTP_USER | Authenticated sender address |
| CS_SMTP_PASSWORD | Provider-issued application password |
| CS_SMTP_TO | One trusted recipient address |

After you opt in, the mail server receives the sender, recipient, priority and local incident ID for high or critical events. Evidence is excluded. Delivery is limited to one notification per five minutes and depends on the provider. No external mailbox is required for daily PDF reports.

## Reporting a concern

Use a private reporting channel with the project owner when available. Include the version, a minimal synthetic reproduction and the expected behavior. Never publish credentials, private dashboard links, real sign-in logs, device addresses or live database files.
