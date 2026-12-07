# SKL-Frontend-Parent — Claude instructions

**Role:** `parent` · **Accent:** #E8663D (coral) · **App id:** `lb.edu.alarz.skl.parent` · **Display name:** Al-Arz Parent
**Demo user (mock):** Fadi Haddad, parent of Omar (EB9 B, `ARZ-S-1041`) and Maya (EB6 A, `ARZ-S-3188`).
**Prototype:** `../al-arz-school/parent-app.html`. Built in Phase 4 (cards C23–C28), after Student.

## Rules
- **Shared code:** edit in `../SKL-Frontend-Shared`, **never** in `./shared` (pinned submodule; link mode resolves the sibling).
- Parent-only features live here: parent services (permission slips, meetings, document requests), child profile
  and authorized pickups, checkout and saved cards. Everything used by 2+ apps goes to shared.
- Most screens are shared screens. The parent variant always passes `studentId = activeChild` (`useActiveChild()`, stored in MMKV).
  Switching child resets detail screens. A notification about another child switches child first.
- Login accepts only users with the `parent` role (ADR-001).
- Planning docs: `../SKL-Frontend-Shared/docs/`.

## Commands
_Filled in C23 by following the scaffold recipe in `../SKL-Frontend-Student/CLAUDE.md`._
