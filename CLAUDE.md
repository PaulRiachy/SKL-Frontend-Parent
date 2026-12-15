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
PowerShell: use `npm.cmd`. Always start Metro yourself first (the run scripts pass `--no-packager`, see the Student Scaffold recipe).
| What | Command |
|---|---|
| Metro (terminal 1) | `npm.cmd start` · after a metro/babel/alias change: `npm.cmd run start:reset` |
| Build + run, mock env (terminal 2) | `npm.cmd run android:mock -- --device emulator-5554` (or `--device RRCWA00ENVP` for the phone) |
| Build + run, hybrid env | `npm.cmd run android:hybrid -- --device <serial>` (phone: `adb reverse tcp:5000 tcp:5000`) |
| Phone needs Metro | `adb -s <serial> reverse tcp:8081 tcp:8081` |
| Type-check (app + shared) | `npm.cmd run typecheck` |
| Lint (app + shared src) | `npm.cmd run lint` · fix: `npm.cmd run lint -- --fix` |
| Unit tests (app + shared) | `npm.cmd test` |
| Shared peers installed? | `npm.cmd run check:peers` |
| Postman collection + environments (→ shared `postman/`) | `npm.cmd run postman:export` |
| Bump the shared submodule | `npm.cmd run shared:sync` (shared must be committed and pushed) |
| Detox: build (emulator, mock env) | `npm.cmd run e2e:build` (x86_64 only; after a native change or a new native lib) |
| Detox: run the flows (emulator) | `npm.cmd start` first (debug loads JS from Metro), then `npm.cmd run e2e:android`. Detox boots `SKL_Pixel7_API36` if it isn't running. One file: `npm.cmd run e2e:android -- e2e/auth.e2e.ts` |
| Detox: one running emulator, never boots another (C28) | `npm.cmd run e2e:build`, `node scripts/detox-stage-apks.js`, then `$env:DETOX_EMU='emulator-5554'; npx.cmd detox test -c android.emu.running <files>`. Run file by file |
| Detox: phone | `npm.cmd run e2e:build:phone` (also copies the APKs to `%TEMP%\skl-detox\`, Detox can't install from a path with spaces) then `npm.cmd run e2e:phone` (`$env:DETOX_ADB_NAME='<serial>'` for another phone). Keep the phone unlocked |
| Demo APK (release, mock data, no Metro) | `npm.cmd run apk:mock` → `android/app/build/outputs/apk/release/app-release.apk`, then `adb -s <serial> install -r <apk>` (replaces the debug build) |
| Storybook mode (terminal 1) | `npm.cmd run storybook` (Metro with `STORYBOOK_ENABLED=true`; stop your normal Metro first, or add `-- --port 8082` and on the emulator set dev menu → Change Bundle Location → `10.0.2.2:8082`) |
| Storybook on the device (terminal 2) | `npm.cmd run android:mock -- --device <serial>` or just reload the installed app. Back to the app: stop it and run `npm.cmd start` (no cache reset needed) |
| Regenerate the stories list | `npm.cmd run storybook:generate` (Metro does it in Storybook mode; `pretypecheck` too) |

`prestart`, `prestorybook`, `pretypecheck`, `prelint`, `pretest` and `postinstall` run `scripts/link-shared.js` (see the Student recipe, step 6).
Test harness details (C09, ADR-014): render tests use `renderWithProviders` from `@skl/shared/test-utils/renderWithProviders`
(RNTL v14: always `await`); Detox flows import `{ by, device, element, expect }` from `detox` and use `e2e/helpers.ts`;
launch args `mockScenario`, `resetDb`, `language` are applied in `index.js` before `initI18n`.

## Scaffold facts (C23)
- Made with the recipe in `../SKL-Frontend-Student/CLAUDE.md`. Registered component `SklParent`, deep links `skl-parent://`.
- Faster than the recipe's step 6: copy the Student `package.json` **and `package-lock.json`** with the names changed, then `npm.cmd install` (43 s, same versions). C29 can do the same.
- First emulator build: 16m 55s.
- The `../SKL-Frontend-Shared/node_modules` junction points at the app that ran a script last. Don't run Student and Parent checks at the same time.
- `src/navigation/ParentDrawer.tsx` maps the drawer keys. Every key is a real screen (C28). `children` opens the switcher sheet (ADR-031); shared screens read the active child through `useStudentScope()` (ADR-032).
