# November implementation improvements

`taskSummary(tasks, today)` produces checklist totals, pending overdue/today/undated counts and important-pending counts without mutating records. `today` is an explicit local calendar date; completed tasks do not inflate deadline counts. The current checklist UI is unchanged.
