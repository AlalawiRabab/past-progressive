# Testing Checklist

Use 1 teacher, ≥4 students (2 in same team), multiple observers, and a separate presentation window.

## Must pass

- [ ] Session create + join code
- [ ] Teacher / student / observer login paths
- [ ] Stage sync after reload
- [ ] Mission open/close
- [ ] Answer submit
- [ ] Whiteboard concurrent writing + team section isolation
- [ ] Live Mission Mirror updates
- [ ] Freeze display without stopping students
- [ ] Signals + teacher responses
- [ ] Mission bell idempotent
- [ ] Team sounds after Enable Audio
- [ ] Teacher evaluation draft/approve
- [ ] Observer QR + no duplicate team eval
- [ ] Evaluation close blocks new submits
- [ ] Clue unlock after approval only
- [ ] Light theme on all routes
- [ ] `npm run build` clean
- [ ] Mobile / iPad / desktop layout smoke test

Playwright suites will expand under `e2e/` as flows stabilize.
