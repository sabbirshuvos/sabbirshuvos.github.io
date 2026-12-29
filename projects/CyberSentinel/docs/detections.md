# Detection reference

## How to investigate an alert

1. Record the time, data source and observed change.
2. Look for a corroborating event in **Event log**. Check scheduled software updates, backups and routine maintenance.
3. Confirm the activity with the account or file owner. Record uncertainty in the case notes.
4. Choose **Expected** for verified routine work, **Resolved** for a handled incident, or **Reviewing** when evidence is incomplete. Use **Open** to reopen a case.

## Rules

| Source | Trigger | Default severity | Review first |
| --- | --- | --- | --- |
| Files | New file or a changed digest | Low | Expected user edits |
| Files | Deleted file or a script or executable created | Medium | A planned removal or installation |
| Files | Monitored script or executable changed or deleted | High | Publisher, deployment history and a trusted copy |
| Files | At least 10 changed paths in a single scan | High | Bulk copy, update or sync |
| Sign-ins | 5 failures in 300 seconds | Medium | Stale password or routine user error |
| Sign-ins | 15 failures in 300 seconds | High | Repeated source and target account |
| Sign-ins | Success following at least 5 failures in the same window | Critical | Account owner, source, surrounding records |
| Network | Upload rate at least 10 MiB/s over a sample | Medium | Backups, sharing or cloud sync |
| Behavior | Isolation score at least 0.65 or three simultaneous extreme increases | Medium | Compare with a known maintenance window |

All thresholds are local design choices. They are uncalibrated for production use. One case is a lead, and its status records a human decision. A score is neither a confidence percentage nor a verdict.

## File integrity

The first successful scan creates a rolling baseline for a single small directory. SHA-256 digests are calculated from file contents. The app hashes changed metadata on quick scans. It rehashes eligible files at startup, at five-minute intervals and when **Verify now** is clicked. Watchdog coalesces bursts into a new scan. Without Watchdog a timed scan still runs about every five seconds.

- Maximum 3,000 entries, 32 MiB per file and 512 MiB in aggregate. Select a smaller directory if a limit is exceeded.
- Common build trees, Git metadata, links and junctions are skipped. Skipped files with a prior digest retain it until readable again. Inaccessible roots retain the prior baseline. Watch a trusted local directory, outside system and application state folders.
- Moving a file can appear as a deletion and creation. A change reverted between two scans can be missed. A bulk change records the count and up to 100 detailed events. The baseline advances after each completed scan. It is not an immutable forensic record or a file backup.

## Windows sign-ins

The read-only query samples the most recent 256 records for event IDs 4624 and 4625 in the previous five minutes every 15 seconds. It keeps selected interactive, network, unlock, remote interactive and cached interactive logons (types 2, 3, 7, 10 and 11). Machine accounts and common desktop service identities are filtered. Log availability depends on Windows permissions and audit configuration.

The collector deduplicates record IDs and groups failures by domain, account and source address. A missing source can group unrelated attempts. A successful logon clears that group's history. Counters are in memory, so restarting can break a sequence. Busy systems can exceed the sample cap. No passwords are processed.

## Behavior model

Every five seconds the monitor samples inbound and outbound bytes per second, established TCP count, detailed file event count, failed sign-in count and CPU use. The startup period needs 60 earlier samples. Training uses up to 360 preceding rows from the last hour and excludes the sample being scored.

The 64-tree Isolation Forest uses log-transformed inputs, a fixed seed and a single worker. It retrains every 30 observations. The displayed score is the negative of the model's raw sample score. The displayed deviations compare the current observations with training medians. They are context rather than causal feature attributions.

A separate multi-signal rule covers values beyond the training range. At least three measurements must each exceed the training median plus the greater of eight interquartile ranges and a per-feature minimum increase. The minimums in feature order are 256 KiB/s, 256 KiB/s, 15 sessions, 10 file changes, 5 failed sign-ins and 40 CPU percentage points. Trigger evidence distinguishes this rule from the model. Behavior alerts and network throughput alerts each have their own five-minute cooldown.

## Validation exercise

Use the synthetic repeated-login case. Compare event 4624 with the stored count of preceding failures. In a real case, confirm the source and sign-in time with the user. A benign explanation could be a mistyped password followed by a legitimate session. An unexpected remote login merits escalation. Write the investigation note before closing the case.
