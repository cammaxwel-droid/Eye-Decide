import type { DocArticle, TutorialStep } from '../types/optimizer';
import type { ImportEvidenceMap } from '../utils/analyzer';

export interface ProjectPreset {
  id: string;
  name: string;
  subtitle: string;
  scannedFilesCount: number;
  rawPackageJson: string;
  importEvidence: ImportEvidenceMap;
}

export const PROJECT_PRESETS: ProjectPreset[] = [
  {
    id: 'commerce-web',
    name: 'Storefront Web Monorepo',
    subtitle: 'Next.js storefront with legacy date/utility bloat',
    scannedFilesCount: 84,
    rawPackageJson: JSON.stringify(
      {
        name: 'storefront-web',
        version: '2.14.0',
        scripts: {
          dev: 'next dev',
          build: 'next build',
          lint: 'tsc --noEmit',
        },
        dependencies: {
          next: '^15.1.0',
          react: '^19.0.1',
          'react-dom': '^19.0.1',
          'lucide-react': '^0.546.0',
          motion: '^12.23.24',
          'framer-motion': '^11.15.0',
          moment: '^2.30.1',
          'date-fns': '^4.1.0',
          lodash: '^4.17.21',
          underscore: '^1.13.7',
          axios: '^1.7.9',
          uuid: '^11.0.3',
          'left-pad': '^1.3.0',
          'prop-types': '^15.8.1',
          jquery: '^3.7.1',
        },
        devDependencies: {
          typescript: '^5.7.2',
          tailwindcss: '^4.0.0',
          '@types/react': '^19.0.0',
          '@types/react-dom': '^19.0.0',
          '@types/node': '^22.10.0',
          enzyme: '^3.11.0',
          tslint: '^6.1.3',
          rimraf: '^6.0.1',
        },
      },
      null,
      2
    ),
    importEvidence: {
      next: ['src/app/layout.tsx', 'src/app/page.tsx', 'next.config.ts'],
      react: ['src/app/page.tsx', 'src/components/CartDrawer.tsx', 'src/components/ProductGrid.tsx'],
      'react-dom': ['src/app/layout.tsx'],
      'lucide-react': ['src/components/Navbar.tsx', 'src/components/CartDrawer.tsx'],
      motion: ['src/components/ProductGrid.tsx'],
      'date-fns': ['src/utils/formatting.ts', 'src/components/OrderHistory.tsx'],
      moment: ['src/legacy/promoCountdown.ts'],
      lodash: ['src/utils/cartMath.ts'],
      axios: ['src/services/checkoutApi.ts'],
    },
  },
  {
    id: 'api-gateway',
    name: 'Payments API Gateway',
    subtitle: 'Express microservice with overlapping HTTP & promise libraries',
    scannedFilesCount: 38,
    rawPackageJson: JSON.stringify(
      {
        name: 'payments-gateway-api',
        version: '1.8.3',
        scripts: {
          dev: 'tsx watch src/server.ts',
          build: 'tsc',
          start: 'node dist/server.js',
        },
        dependencies: {
          express: '^4.21.2',
          dotenv: '^16.4.7',
          axios: '^1.7.9',
          'node-fetch': '^3.3.2',
          bluebird: '^3.7.2',
          request: '^2.88.2',
          chalk: '^5.3.0',
          picocolors: '^1.1.1',
          uuid: '^11.0.3',
          nanoid: '^5.0.9',
        },
        devDependencies: {
          typescript: '^5.7.2',
          tsx: '^4.19.2',
          '@types/express': '^4.17.21',
          '@types/node': '^22.10.0',
          'cross-env': '^7.0.3',
        },
      },
      null,
      2
    ),
    importEvidence: {
      express: ['src/server.ts', 'src/routes/webhooks.ts', 'src/routes/charges.ts'],
      dotenv: ['src/server.ts'],
      axios: ['src/clients/stripeProxy.ts'],
      'node-fetch': ['src/clients/ledgerSync.ts'],
      picocolors: ['src/utils/logger.ts'],
      nanoid: ['src/utils/requestId.ts'],
      tsx: ['package.json (scripts)'],
    },
  },
];

export const TUTORIAL_STEPS: TutorialStep[] = [
  {
    id: 'step-launcher',
    number: 1,
    title: 'Extract Full Toolkit Folder',
    summary: 'Keep NPM Optimizer.cmd beside the .ps1 and tools/python files.',
    command: 'powershell.exe -STA -NoProfile -ExecutionPolicy Bypass -File ".\\NpmToolkit.ps1"',
    expectedOutput: 'DASHBOARD | Node: v22 | Python .venv: ready',
    explanation: 'Extract NPM-Optimizer-Toolkit.zip into one folder so all PowerShell modules and Python tools stay together.',
    verificationHint: 'Optional: append -ProjectPath "C:\\path\\to\\project"',
  },
  {
    id: 'step-shortcuts',
    number: 2,
    title: 'Use Quick Keys & YES Gate',
    summary: 'Press B (Console), D (Performance), T (Tasks), H (Tutorial).',
    command: 'npm-optimizer --action Project --project "C:\\Projects\\app"',
    expectedOutput: 'Folder: C:\\Projects\\app | 19 deps',
    explanation: 'CHECK/LOCAL run directly. CHANGE/RUN/ADMIN require exact uppercase YES.',
    verificationHint: 'Press ESC inside search to clear.',
  },
  {
    id: 'step-python-venv',
    number: 3,
    title: 'Isolate Python .venv',
    summary: 'Create .venv and manage wheel-only pip packages per project.',
    command: 'python.exe -m venv .venv && .\\.venv\\Scripts\\python.exe -I -B -m pip check',
    expectedOutput: 'No broken requirements found.',
    explanation: 'Menu 11 requires a local .venv and never modifies system Python.',
    verificationHint: 'Run command 038 to initialize .venv.',
  },
  {
    id: 'step-bulk-clean',
    number: 4,
    title: 'Remove Unused Dependencies',
    summary: 'Filter dependencies and bulk-remove dead packages.',
    command: 'npm uninstall moment left-pad enzyme && npm dedupe && npm prune',
    expectedOutput: 'Removed 3 packages · Reclaimed 48.6 MB',
    explanation: 'Removals persist per project and update package.json with instant Undo.',
    verificationHint: 'Filter by name, status, or version in Dependencies.',
  },
  {
    id: 'step-backups',
    number: 5,
    title: 'Edit Config with SHA-256 Backups',
    summary: 'Modify package.json or .npmrc with atomic byte restore.',
    command: 'npm-optimizer config set fund=false --verify-hash',
    expectedOutput: 'SHA-256 verified · Backup saved',
    explanation: 'Every config change saves original bytes and checks hashes before restore.',
    verificationHint: 'Open Config & Backups to test.',
  },
];

export const DOC_ARTICLES: DocArticle[] = [
  {
    id: 'npm-optimizer-architecture',
    category: 'Setup & CLI',
    title: 'Toolkit Bundle & Shortcuts',
    readTime: '1 min',
    summary: 'Launcher files, risk labels, and hotkeys.',
    sections: [
      {
        heading: 'Required Files',
        body: 'Keep NPM Optimizer.cmd, the 5 .ps1 modules, hello.py, and tools/ in one directory.',
        code: 'powershell.exe -STA -NoProfile -ExecutionPolicy Bypass -File ".\\NpmToolkit.ps1"',
        codeLang: 'powershell',
      },
      {
        heading: 'Risk Levels & Keys',
        body: 'CHECK / LOCAL = read-only · CHANGE / RUN / ADMIN = requires exact YES · Keys: B, D, T, H, ESC.',
      },
    ],
  },
  {
    id: 'ast-detection-engine',
    category: 'Detection Engine',
    title: 'Dependency Scan & Removal',
    readTime: '1 min',
    summary: 'AST import scanning and safe cleanup.',
    sections: [
      {
        heading: 'Import Tracing',
        body: 'Scans ES imports, dynamic import(), require(), and package.json scripts.',
        code: 'import { motion } from "motion/react" // -> motion',
        codeLang: 'ts',
      },
      {
        heading: 'Build Tool Safeguards',
        body: 'Bundlers and @types/* packages are marked Caution before removal.',
      },
    ],
  },
  {
    id: 'python-and-npx',
    category: 'Terminal Workflows',
    title: 'Python .venv & NPX Quoting',
    readTime: '1 min',
    summary: 'Isolated pip and safe argument parsing.',
    sections: [
      {
        heading: 'Python .venv Rules',
        body: 'pip install/update/remove target .venv only with --only-binary=:all: and --no-user.',
      },
      {
        heading: 'NPX Quoting',
        body: 'Double quotes group spaces; unclosed quotes are blocked.',
        code: '--output "my folder" --label=\'ok\'',
        codeLang: 'text',
      },
    ],
  },
  {
    id: 'config-backups',
    category: 'CI & Automation',
    title: 'Atomic Config & Saved Tasks',
    readTime: '1 min',
    summary: 'SHA-256 backups and task replay.',
    sections: [
      {
        heading: 'SHA-256 Restore',
        body: 'Edits save original bytes and block restore if manual changes occurred.',
      },
      {
        heading: 'Task Replay',
        body: 'Tasks preview the exact command and require YES before running.',
      },
    ],
  },
];
