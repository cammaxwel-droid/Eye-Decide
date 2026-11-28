# NPM Optimizer for Windows

A small PowerShell 5.1+ terminal menu. No installation, third-party libraries, builds, or administrator access needed.

Keep the entire outputs folder together: the launcher, core PowerShell files, `Toolbox.ps1`, and the `tools` drawer folders. If an older menu is open, enter 0 and reopen to load the new options. Internal filenames and the settings location are retained so your existing launcher and saved project continue working.

## Run

Double-click **NPM Optimizer.cmd** in this folder or use the **NPM Optimizer** desktop shortcut. It restores your saved project folder. Choose **Q** or **0** to exit. Keep the launcher beside the PowerShell files.

Open PowerShell in your project folder and paste:

```powershell
powershell.exe -STA -NoProfile -ExecutionPolicy Bypass -File "C:\Users\cam2t\Documents\Codex\2026-11-11\build-npm-toolkit-for-windows-a\outputs\NpmToolkit.ps1"
```

The execution policy option applies only to this process; it does not change your saved policy. Organization-enforced policies still apply.

To select a different project, append `-ProjectPath "C:\path\to\project"`. To run one check without the menu, append `-Action Versions`, `-Action Project`, `-Action Scripts`, or `-Action Outdated`.

**My projects > Choose project folder** remembers the folder you choose in `%LOCALAPPDATA%\NpmToolkit\settings.json`, outside your project. Next launch restores that folder. **My projects > Recent projects** keeps up to ten unique folders, most recently selected first. Selecting one also saves it for next launch; unavailable folders are labelled and cannot replace your current selection. Older settings containing only a saved folder still work. An explicit `-ProjectPath` takes priority for that launch without replacing the saved choice or history. Cancel changes neither. If the saved folder is missing or settings are unreadable, the toolkit explains this and uses the terminal's current folder. If saving fails, your selection still works for the current session.

## Menu

1. **Start Here:** beginner guide, "What can I do with this folder?", and Node/npm versions.
2. **My projects:** Windows folder picker, recent projects, folder overview and detailed inspection.
3. **Run this project:** list scripts or select a script to preview and run with approval.
4. **Packages and updates:** check outdated packages, install a named package, update a selected package.
5. **Tools and NPX:** run a package tool with arguments, or read the cowsay practice guide.
6. **Diagnose a problem:** version checks, folder overview, dependency health and known vulnerabilities.
7. **Settings and help:** view saved preferences and read menu help or the beginner guide.
8. **Node.js management:** inspect Node/npm paths and versions; list, install or update an exact Node.js LTS version through Windows Package Manager.
9. **Project and npm configuration:** edit selected project fields or npm settings, and restore configuration backups.
10. **Toolbox:** nine physical drawers, 44 tools, search, learning activities, fun, guided repairs and Windows app setup.
11. **Python:** inspect/select installed interpreters, create a project environment, list/check/manage pip packages and run Python scripts with arguments.

## Shared Python, Node.js and NPX launcher

Your existing **NPM Optimizer** desktop shortcut and CMD launcher now open all three ecosystems. Nothing extra is required to launch the toolkit. It does not install a new language, package manager or Python helper automatically.

For Python, choose **11 > 1** to inspect the installed versions and active interpreter. **11 > 2** selects a base Python for this session; Windows PATH is unchanged. If the selected project already has a valid `.venv`, that interpreter takes precedence. Changing the base selection does not convert or rebuild that environment.

**11 > 3** previews creation of a new `.venv` with the selected Python and its bundled pip. It never overwrites an existing `.venv`, never downloads third-party packages as part of creation, and never automatically deletes a partial failed environment. This is a file-changing action and needs `YES`. [Python virtual environments](https://docs.python.org/3/library/venv.html).

Package listing and `pip check` can read the active base or project interpreter. Installs, updates and removals require a verified project `.venv`; no shared/system Python package mutations are offered. Each action previews the exact executable, arguments, folder and child-process environment before confirmation. Install/update uses public PyPI and wheels only, to avoid source builds. User pip config and inherited PIP variables are disabled inside that subprocess, and the target prefix is fixed to the environment. Private indexes, source-only packages, requirements-file installs and automatic manifest editing are not supported in this release. [pip install](https://pip.pypa.io/en/stable/cli/pip_install/).

**11 > 9** lists only top-level `.py` files in the selected folder. Choose one, enter arguments, then review and confirm execution. Scripts run with your account permissions and can modify files. `pip check` only checks installed dependency compatibility; it is not a vulnerability scanner. [pip check](https://pip.pypa.io/en/stable/cli/pip_check/).

Node.js management remains under **8**, and the generic NPX runner remains under **5**. All nine Python tools are also in **10 > python**. Python runtime upgrades/installers are not performed by these additions; select from the Python installations already on your machine.

## Toolbox drawers

Open **10**, choose a drawer, then a tool. **F** finds tools by name or purpose; **0** goes back. Every tool has its own JSON definition under `tools/<drawer>/`; new executable routines live in each relevant drawer's `tasks.ps1`. Existing routines are shared by the original menus and drawer entries so behavior stays consistent. [Drawer index](tools/README.md) explains the layout.

| Drawer | Examples |
|---|---|
| learning | Interactive npm quiz, beginner guide, separate practice project |
| fun | Local dice, cowsay with suggested arguments |
| repair | Diagnosis, registry ping, cache verification, dependency reconciliation, clean lockfile reinstall |
| windows-apps | Git installation, App Installer/winget setup, Windows Media Player Legacy |
| projects | Folder picker/history, overview, inspection, script listing/running |
| packages | Outdated check, install, update, pin, remove, generic NPX |
| node | Versions, setup inspection, LTS management |
| configuration | Project/npm editors, backups, preferences, help |
| python | Installed interpreters, .venv creation, pip listing/checks/package changes and scripts |

The task page shows its purpose, selected project, and a CHECK/LOCAL/CHANGE/RUN/ADMIN label. A task runs synchronously in that window, with elapsed time and a return-to-menu message afterward. Errors return control without automatically retrying. That return message does not claim an external command succeeded. Reentrant toolbox execution is blocked within the window; this is not a machine-wide lock across separately opened Optimizer windows.

Learning playgrounds are new folders under `%LOCALAPPDATA%\NpmToolkit\optimizer\playgrounds`; creating one requires approval and selects it as the current project. Its `hello` script runs a self-contained Node program that prints a message. No dependencies need downloading. The previous project stays in Recent projects. The quiz and dice run locally without file changes.

Repair kits are specific choices, not an automatic "fix everything" button. Diagnosis applies no fixes. Cache verify can change npm cache contents. Reconcile dependencies runs `npm install`; clean lockfile reinstall runs `npm ci` and **removes existing node_modules**, including any manual edits there. Both can execute lifecycle scripts and require explicit confirmation. [npm cache](https://docs.npmjs.com/cli/v11/commands/npm-cache/), [npm ci](https://docs.npmjs.com/cli/v11/commands/npm-ci/).

Git setup uses the official `Git.Git` winget package with `--no-upgrade` so it does not implicitly upgrade an existing installation. Existing winget is updated through `Microsoft.AppInstaller`; if winget is absent, the task opens the official App Installer Store page after approval and leaves installation to you. It does not claim the Store handoff installed anything. [Git for Windows](https://git-scm.com/install/windows), [App Installer](https://learn.microsoft.com/en-us/windows/msix/app-installer/install-update-app-installer).

Windows Media Player Legacy is a Windows optional feature, not the modern Store Media Player. Its task asks before opening an elevated manager, discovers the capability offered by your Windows edition, and asks again beside the exact installation command. Unsupported editions or servicing states cause no attempted installation. It verifies Windows' installed state and never automatically restarts. Keep the elevated result window open to read its result, then press Enter to return. [Microsoft guidance](https://support.microsoft.com/en-gb/windows/apps/windowsmediaplayer/troubleshoot-windows-media-player-errors).

**Packages and updates** also supports selecting an exact registry version or removing a declared dependency. Versions are verified in the registry before the confirmation prompt; installation can change related dependencies and execute lifecycle scripts.

Enter **0** to go back from a category; **0** on the main menu exits. Category actions show labels such as read only, network, changes files and runs code. Existing actions have moved into these categories; there is no separate graphical interface.

Each menu, review, input, command output, and result has its own labelled heading. Changes and code execution show a review followed by a **CONFIRM** prompt. **OUTPUT** marks the approved command output and **RESULT** shows the outcome. Text labels remain visible in redirected output or with `NO_COLOR=1`.

## Managing settings and Node.js

The project editor supports description, the `private` flag, `engines.node` and script definitions. It previews the selected field's old/new values before approval. JSON formatting is normalized; other properties are retained. Editing a script does not execute it. Supported Node requirements are exact `x.y.z` or a `>=`, `^`, or `~` prefix; changing this declaration does not switch your installed Node.

The npm editor explicitly asks for **Project** (`.npmrc` in the selected folder) or **User** (the active user config reported by npm). It supports `save-exact`, `fund`, `audit`, `ignore-scripts`, `loglevel`, HTTPS `registry`, and an absolute `cache` location. It explains each setting and previews the file/scope and change. `RESET` removes the selected file override so inherited/default behavior can apply. Other lines and comments are retained; the edited file is written as UTF-8. Authentication fields are neither edited nor displayed. Registry/cache previous values are hidden to avoid revealing embedded secrets. Environment variables and command-line flags may override the edited file. [npm configuration reference](https://docs.npmjs.com/cli/v11/commands/npm-config/).

Approved configuration edits keep original bytes and a change record under `%LOCALAPPDATA%\NpmToolkit\optimizer\backups`. Backups stay local and can contain private configuration data. The editor checks for intervening file changes, writes atomically and verifies the result. Restore previews the target and hashes, requires `YES`, and refuses to overwrite newer edits. A newly created config file is not automatically deleted on restore; use `RESET` for its setting. These backups restore configuration only, not package installations or arbitrary script effects.

Node management uses the `OpenJS.NodeJS.LTS` package in winget. First view available versions, then choose an exact listed version and review the installed/requested version and complete command. Only `YES` starts the installer. It can change the shared Node installation and bundled npm, and Windows may request elevation. If a Node version manager or running Node processes are detected, this installer route is blocked; nothing is stopped. This release does not install version managers or switch their active versions. Installer success is followed by a version check; a stale terminal PATH is reported as unverified. [winget installation](https://learn.microsoft.com/en-us/windows/package-manager/winget/install), [winget upgrades](https://learn.microsoft.com/en-us/windows/package-manager/winget/upgrade).

Optimizer means controlled configuration and maintenance, not a promise of better speed. No Node changes, installs, removals, updates or project-code execution happen simply by opening a category.

Start with **1 > 1** for the guide, then **1 > 2** to see what your selected folder supports. The overview reads local files only, explains available scripts and declared requirements, and highlights missing local node_modules or lockfiles without assuming the installation is broken. It does not install anything, execute scripts or contact a registry. Generic folders and malformed manifests receive guidance instead of guessed project actions.

Only uppercase `YES` approves installs, updates, scripts and NPX execution; any other response cancels. Each action displays the exact command and selected folder and needs its own confirmation. Read-only package lookups happen before approval. No command is automatically retried.

The NPX option uses [npm exec](https://docs.npmjs.com/cli/v11/commands/npm-exec/) and can download a tool to npm's cache and execute it in the selected folder. Enter an exact registry package name, not a keyword search, URL or local path. Choose its executable, then enter arguments such as `--help` or `--output "my folder"`. Spaces separate arguments; single or double quotes group text; backslashes are literal. Blank input means no arguments. Unclosed quotes are rejected. Shell operators are passed as tool arguments, not evaluated by the launcher.

Before running, the NPX runner shows the npm command, exact underlying Node/npm CLI process command, selected folder and download/code warning. Only `YES` proceeds. It invokes Node directly to preserve argument boundaries and avoid shell evaluation. It needs npm's CLI at `node_modules\npm\bin\npm-cli.js` beside `npm.cmd`; unsupported layouts produce an explanation without running. Tools inherit the terminal. Full-screen terminal interfaces have not been tested. Script names with shell metacharacters are rejected.

The exact selected folder is inspected; the tool does not search parent folders. Workspace children are not included in the outdated check. Select a child folder explicitly to check it.

## Read-only scope

The guides, overview, inspection, script listing, version checks, outdated check and project health checks do not install, update, execute project scripts, edit manifests or lockfiles, or change Git state. Inspection works without Node/npm; version checks and registry checks need the corresponding programs on PATH. Choosing a project writes only the toolkit's user settings.

Approved installs and updates can modify package.json, lockfiles and node_modules and run lifecycle scripts. Updates can affect related dependencies. Approved scripts and NPX tools execute code and can change files. A failed action can leave partial changes; the toolkit explains errors without attempting rollback or stopping other tasks.

The outdated check uses the project's existing npm registry/authentication configuration. npm may write registry cache data to `%TEMP%\NpmToolkit-cache`, outside the project; this cache is retained. It disables npm logs, update notifications, and fetch retries. Each network request has a 15-second timeout; a large dependency list can take longer overall. Raw npm error output is not displayed because it may contain private registry details. A failed network/authentication check is never described as up to date.

These checks do not establish runtime compatibility, security, or a complete working installation. No dependency code is run. See [npm outdated documentation](https://docs.npmjs.com/cli/v11/commands/npm-outdated/) for npm's version terminology.

Health uses `npm ls` for direct dependency problems and `npm audit --package-lock-only` for known advisories. Dependency listing uses npm's normal workspace context and may include workspace links (avoiding an npm 11.20 crash with missing dependencies and disabled workspaces). Audit requires an existing npm lockfile and sends dependency information to the configured audit registry. Missing lockfiles and failed checks are reported as unknown, never clean. See [npm audit](https://docs.npmjs.com/cli/v11/commands/npm-audit/) and [npm ls](https://docs.npmjs.com/cli/v11/commands/npm-ls/).

Common npm warnings/errors receive plain-English explanations: network/access failures, missing packages, dependency conflicts, unsupported runtimes, deprecation and file-access errors. Unknown warnings are acknowledged without inventing a cause. Approved actions also show raw command output.

## Testing

Dashboard validation (12 November): **222 checks passed** across ten suites, plus launcher/search verification. The bounded stress run covered 1,100 navigation/search/input cycles, 100 simulated tool failures, 100 cancelled repairs and 20 real small Node processes. Python read-only probes and argument tests used existing installations; Python environment creation and package mutations were mocked. No real app installers, dependency repairs, Store handoffs or elevation ran in tests. See [validation and stress results](VALIDATION.md) and [installed runtime inventory](RUNTIME-INVENTORY.md).

From this folder, run `powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\Test-ToolkitActions.ps1` for mocked approval/action tests. No real installs, updates, project scripts or NPX tools are executed. Fixtures remain under the sibling `work` folder.

`Test-NpmToolkit.ps1` tests the original checks, including a live read-only registry request. Real package-changing actions and third-party tool execution are not part of the tests.

Additional suites: `Test-ToolkitMenus.ps1` covers category navigation, the local overview and recent-project history; `Test-ToolkitSettings.ps1` covers persistence and failure handling; `Test-ToolkitNpx.ps1` checks arguments and approvals, including a local Node argument round trip. Tests use isolated fixture settings rather than changing your saved project.

`Test-Optimizer.ps1` edits disposable project/npm configuration fixtures and tests backups, restore, cancellation, stale-file protection and managed-command previews. Node installers and package mutations are mocked; they do not modify your installed tools.

NPM Optimizer validation (2026-11-11): 144 checks passed across the six suites (24 optimizer, 45 menu/history, 33 actions, 11 settings, 12 NPX and 19 original checks). The renamed launcher and desktop shortcut target were verified. A live read-only winget lookup successfully listed `OpenJS.NodeJS.LTS` versions. Historical catalogue versions are not necessarily still supported. No actual Node installer, package removal or package update was run during this validation. Colours use native console foreground settings; a visual review in your terminal remains useful.

Earlier live checks verified metadata, missing dependencies and known vulnerabilities without changing fixture files. A separately approved cowsay run succeeded without changing the selected project. Private registries, real installs/updates and full-screen terminal tools remain untested.

## Dashboard, saved tasks and results

The main menu now includes a compact local project dashboard. Existing numbered tools remain in place. Use **D** for the full dashboard, **T** for saved tasks, **L** for the last result, **H** for help, and **Q** to quit. Categories and toolbox drawers also accept **B** to go back. Open **L** directly from Saved tasks after replay. Press Enter to return from Last Result. The console requests a 110-column by 36-row window. Windows Terminal may control its own size.

In **T > 1**, save an npm project script, a top-level Python script, or a version-pinned NPX tool, with its arguments and project folder. Saving does not execute the task. **T > 2** previews the current command and asks for **YES** before every run. npm script contents and hooks are read again on replay; Python uses the currently resolved interpreter. NPX may download and run third-party code. The previous selected project is restored after replay. **T > 3** removes only a saved shortcut.

Tasks are stored in `%LOCALAPPDATA%\NpmToolkit\optimizer\saved-tasks.json`. Arguments are plain text: do not save passwords or tokens. Last Result shows the task name, the folder it used, its time and outcome, and its exit code when available. Cancellation, an unavailable project or script, and a process failure have distinct messages. The result retains up to 60 lines / 12,000 characters in memory, with common credential patterns redacted. Interactive output may only be available in terminal scrollback. Closing the toolkit clears the result. A status of `Returned` means the action returned to the menu, not that every check passed.
