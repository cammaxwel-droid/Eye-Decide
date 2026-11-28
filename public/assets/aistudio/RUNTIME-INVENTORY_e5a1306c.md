# Installed runtime check - 12 November 2026

No new software is needed for the shared NPM Optimizer launcher. This check did not install or upgrade anything.

| Component | Verified installed version |
|---|---|
| Default Python on PATH | 3.10.11 |
| Additional Python, registered with py | 3.14.7 |
| Additional Python, registered with py | 3.15.2 |
| pip for default Python 3.10 | 26.3 |
| Node.js | 26.13.0 |
| npm | 11.20.0 |
| NPX | 11.20.0 |

Python 3.10 has the built-in venv module. pip availability for the other interpreters was not independently checked. Their interpreter executables passed version checks. Windows Store aliases/shims were excluded from interpreter selection; actual installed Python paths were discovered through PATH and the existing py launcher.

Use **11 > 1** to refresh the inspection. **11 > 2** chooses a base interpreter for the current Optimizer session. Existing project `.venv` interpreters take priority. No Windows PATH changes, interpreter upgrades or global Python package changes were made.

Your existing desktop shortcut/CMD launcher now opens Python, Node.js and NPX management together. Python package changes require an explicit project environment and confirmation; none were executed during development or testing.
