# Shared-runtime toolbox validation - 12 November 2026

199 checks passed on the current Windows environment using Windows PowerShell 5.1.

| Suite | Checks | Scope |
|---|---:|---|
| Test-Toolbox.ps1 | 27 | Drawer catalogue, learning/fun tasks, repair and installer approvals, runner resilience and bounded stress |
| Test-Python.ps1 | 22 | Real existing Python/pip probes, literal arguments, environment isolation, mocked .venv/package actions and script approvals |
| Test-MediaManager.ps1 | 6 | Actual media-player manager script with mocked Windows servicing: installed, approve, cancel, unavailable, failure and pending |
| Test-ToolkitMenus.ps1 | 45 | Existing menu routes, history, folder overview |
| Test-ToolkitActions.ps1 | 33 | Existing action previews, approvals and error handling |
| Test-ToolkitSettings.ps1 | 11 | Saved folders and safe persistence |
| Test-ToolkitNpx.ps1 | 12 | Argument parsing, native argument round trip and approval |
| Test-Optimizer.ps1 | 24 | Disposable configuration edits, backups, restore and mocked management |
| Test-NpmToolkit.ps1 | 19 | Original inspections, errors, menu navigation and live read-only registry check |

## Final stress pass

- 900 drawer visits, 100 unmatched searches and 100 invalid menu inputs: no tool commands dispatched.
- 100 simulated handler failures and 100 cancelled cache repairs: busy state released each time, no repair commands dispatched.
- Reentrant task execution was blocked.
- These navigation/failure exercises took **71.59 seconds** in this run. Managed memory after collection increased by **0.86 MB**. This measures .NET managed memory, not total machine RAM or all native allocations. Timing depends on other laptop activity and is not a fixed performance guarantee.
- 20 real, sequential Node processes with deliberately mixed success/failure exit codes took **3.57 seconds**; all exit codes were preserved.
- A separate self-authored learning sample printed its expected message using installed Node.

The stress run was serial and bounded for an 8 GB laptop. It was not a CPU/RAM saturation test, a long-duration soak, or a concurrency guarantee between separate Optimizer windows.

## Additional verification

- The existing launcher opened Toolbox, searched Git, backed out and exited successfully.
- Saved project settings had identical hashes before and after launcher/search verification.
- All new drawer and elevated-manager scripts parsed successfully.
- Live read-only winget queries found `Git.Git` and `Microsoft.AppInstaller`.
- All 44 tool definitions mapped to supported handlers across nine folders; an unknown handler was rejected rather than executed.
- The same CMD launcher opened Python management, searched Python tools and returned without changing the saved-project settings hash.
- Existing Python 3.10.11, 3.14.7 and 3.15.2 executables were verified; no new runtime was needed. Python tests checked that subprocess pip settings do not alter parent environment variables and package changes refuse a shared/base interpreter.

## Limits

Git/App Installer installations, missing-winget Store opening, real cache/dependency repairs, and UAC/Windows Media Player installation were mocked. Windows servicing logic was exercised against mock capability states, not the laptop's real optional features. Actual installer behavior, user-specific policies, unavailable Store services and edition-specific Media Feature Pack requirements remain unverified. No apps were installed and no real project repairs were applied during these tests.

Python environment creation, pip install/update/remove and script approval dispatch used mocks; no real .venv was bootstrapped and no Python packages were installed. Python startup/pip version and argument handling used the already installed interpreter. Actual third-party Python package installation and private-index support were not tested; private indexes and source builds are outside the current supported package workflow.

Tests and logs use isolated fixtures under `work`. The playground created by the test was also isolated there; your real selected project and settings were not replaced by test fixtures.

## Dashboard and saved-task validation — 12 November 2026

222 checks passed across ten suites: the previous 199 checks plus 23 workspace UI checks. All suites exited successfully. New coverage includes mixed/empty folder dashboards, save/replay cancellation, argument persistence, current npm script and hook previews, pinned NPX warning and command dispatch, Python routing through its approved runner, stale-write and malformed/duplicate-file rejection, result bounds/redaction, menu shortcuts, and restoring a different selected folder after success or a simulated launch failure.

The bounded toolbox stress run again passed 1,100 navigation/search/invalid-input cycles, 100 simulated failures, 100 cancellations and 20 real tiny Node processes. Navigation stress took 17.74 seconds with 1.06 MB managed-memory growth; the real Node loop took 2.50 seconds. These are bounded application checks, not a full laptop load benchmark.

The CMD launcher smoke test navigated D > T > B > L > Q and exited with code 0. The user's saved-project settings hash remained unchanged. Saved-task process execution was mocked: no downloaded NPX tools or real project scripts were executed. Interactive window sizing and colours have not been visually checked in the user's terminal; Windows Terminal can ignore host sizing requests. No new dependencies were installed.

Evidence: sibling work/Test-*-dashboard.log, work/dashboard-launcher.log and work/dashboard-test-results.json. The workspace UI suite was expanded from 20 to 23 after the aggregate run; its updated log records all 23 passing checks.

## Terminal layout and single-launcher validation — 13 November 2026

Windows PowerShell 5.1 parsed 21 scripts. Nine suites passed 217 checks, including 37 workspace UI checks. The menu replay fixture verified that approval runs the task once in its saved project, Last Result keeps the saved task name and project folder, and Dashboard returns to the selected project. Decline, missing project or script, nonzero exit, and launch failure each had their own outcome. Adding captured output preserved result metadata and the output limits and credential redaction.

The standalone CMD launcher opened Saved tasks and Last Result with the duplicate launcher absent. A fixture run through Toolbox > repair > Verify and tidy npm cache verified the review, confirmation, cancellation, result and dashboard flow. The project's saved settings and task file passed the preservation check. These checks used mocked repairs and saved-task commands, with existing local Node.js and Python probes. Live registry checks and colour rendering in the user's terminal theme remain unverified.
