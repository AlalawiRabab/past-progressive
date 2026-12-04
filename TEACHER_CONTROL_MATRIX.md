# TEACHER_CONTROL_MATRIX

| Control | DB effect | Student effect | Presentation |
|---------|-----------|----------------|--------------|
| Lock section | `whiteboard_sections.is_locked=true` | INSERT/UPDATE blocked (RLS 007) | Board still viewable if shown |
| Open section | `is_locked=false` | Writing allowed | — |
| Lock all / Open all | All four sections | Same | — |
| Freeze display (Mirror) | Local teacher UI only | Students continue | Optional later DB flag |
| Acknowledge help | `team_signals.teacher_response` | Shows response | Hidden |
| Mission approve / return | evaluations / mission status | Feedback + points/clue rules | Clue modes |
| Stage Next/Prev | `lesson_sessions.current_stage` | Mission stage updates | Lesson mode follows |
| Pause/Resume lesson | `lesson_sessions.status` | Pace | — |
| Presentation mode | `presentation_states.mode` (+ focus) | N/A | Auto update |
| Enable classroom sounds | Local + audio unlock | N/A | Optional |
| Start/Pause/Reset/Extend timer | Timer rows + timestamps | Synced remaining | Timer view |
| Clear whiteboard | Soft-delete items (confirm) | Cards removed | Live clear |

Server enforcement required for: locks, team isolation, evaluation privacy, draft content (Phase 2).
