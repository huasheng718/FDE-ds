# Member metrics optimization evidence

- Baseline revision: 5f3e0f4e4bc92bde80520a28b0dff9379b2ed3b1.
- After report was captured with uncommitted changes to fdeMetrics.ts and new memberMetrics.ts. Its HEAD remains the baseline revision; the implementation is identified by this delivery commit, not that report's commit field alone.
- Same machine and Node v24.22.2; synthetic workload: 500 members, 20,000 tasks, 10 warmups, 30 measured iterations.
- Before median 41.447 ms, p95 121.671 ms; after median 0.845 ms, p95 1.155 ms; checksum identical.
- This is a CPU calculation microbenchmark. It does NOT establish a 2x improvement for page loading, workspace saving, network calls, or the default seven-member dataset.
- Equivalence tests compare values, task ordering, task object references, duplicate member IDs, orphan tasks, empty assignments and status thresholds.
- Metrics module: 503 -> 468 physical lines; new memberMetrics.ts: 33 lines. This is responsibility extraction, not a claim of 50% code reduction.
