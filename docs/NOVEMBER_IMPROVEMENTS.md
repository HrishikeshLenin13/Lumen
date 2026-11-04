# November implementation improvements

`taskSummary(tasks, today)` produces checklist totals, pending overdue/today/undated counts and important-pending counts without mutating records. `today` is an explicit local calendar date; completed tasks do not inflate deadline counts. The current checklist UI is unchanged.

`upcomingEvents(events, from, days, limit)` projects up to 366 local calendar days and 1,000 display-only occurrences, including validated weekly/monthly/yearly recurrence. Results are date ordered, all-day first, then time and stable input order. It does not modify stored events or expose unrelated fields.
