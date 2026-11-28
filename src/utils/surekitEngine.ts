import type { ConfigBackupEntry, SavedTaskEntry } from '../types/optimizer';

/**
 * Port of ConvertFrom-ToolkitArguments:
 * Parses single-line command arguments preserving single/double quoted groups
 * and rejecting control characters or unclosed quotes.
 */
export function parseToolkitArguments(text: string): string[] {
  if (/[\x00-\x08\x0a-\x1f\x7f]/.test(text)) {
    throw new Error('Arguments must be a single line without control characters.');
  }

  const items: string[] = [];
  let token = '';
  let quote = '';
  let started = false;

  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (quote !== '') {
      if (ch === quote) {
        quote = '';
      } else {
        token += ch;
      }
    } else if (ch === '"' || ch === "'") {
      quote = ch;
      started = true;
    } else if (/\s/.test(ch)) {
      if (started) {
        items.push(token);
        token = '';
        started = false;
      }
    } else {
      token += ch;
      started = true;
    }
  }

  if (quote !== '') {
    throw new Error('A quote was left open. Close it before running the tool.');
  }
  if (started) {
    items.push(token);
  }
  return items;
}

/**
 * Port of Test-ToolkitPackageName:
 * Validates registry package names, rejecting flags, URLs, paths, or shell syntax.
 */
export function isValidRegistryPackageName(name: string): boolean {
  return /^(?:@[a-z0-9][a-z0-9._-]*\/)?[a-z0-9][a-z0-9._-]*$/.test(name.trim());
}

/**
 * Port of Get-OptimizerResultOutput:
 * Redacts embedded URL credentials and token/password/secret keys before bounding
 * output to 60 lines and 12,000 characters.
 */
export function redactAndBoundOutput(rawText: string): string {
  const lines = rawText.split(/\r?\n/);
  const tail = lines.slice(-60).join('\n');
  let redacted = tail.replace(/(https?:\/\/)[^\s/@]+:[^\s/@]+@/gi, '$1[redacted]@');
  redacted = redacted.replace(
    /((?:token|password|secret|api[_-]?key|authorization)\s*[:=]\s*)[^\s,;]+/gi,
    '$1[redacted]'
  );
  if (redacted.length > 12000) {
    redacted = redacted.slice(redacted.length - 12000);
  }
  return redacted;
}

/**
 * Validates and applies an .npmrc setting edit or RESET, mirroring Edit-OptimizerNpmSetting.
 */
export function updateNpmrcContent(
  existingContent: string,
  key: 'save-exact' | 'fund' | 'audit' | 'ignore-scripts' | 'loglevel' | 'registry' | 'cache',
  rawValue: string
): { nextContent: string; summary: string } {
  const value = rawValue.trim();
  const isReset = value === 'RESET';

  if (!isReset) {
    if (/[\x00-\x1f\x7f;#]/.test(value) || value.includes('${')) {
      throw new Error('Value contains disallowed control or comment characters.');
    }
    if (['save-exact', 'fund', 'audit', 'ignore-scripts'].includes(key)) {
      if (value !== 'true' && value !== 'false') {
        throw new Error(`${key} must be true or false.`);
      }
    } else if (key === 'loglevel') {
      const allowed = ['silent', 'error', 'warn', 'notice', 'http', 'info', 'verbose', 'silly'];
      if (!allowed.includes(value)) {
        throw new Error(`loglevel must be one of: ${allowed.join(', ')}`);
      }
    } else if (key === 'registry') {
      let parsed: URL;
      try {
        parsed = new URL(value);
      } catch {
        throw new Error('Registry must be a valid https:// URL.');
      }
      if (parsed.protocol !== 'https:' || parsed.username || parsed.password || parsed.search || parsed.hash) {
        throw new Error('Registry URL must use https:// without embedded credentials, queries, or fragments.');
      }
    } else if (key === 'cache') {
      if (!value || /["<>|?*]/.test(value)) {
        throw new Error('Cache path contains invalid characters.');
      }
    }
  }

  const lineRegex = new RegExp(`^\\s*${key.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\s*=.*$`, 'gim');
  let updated = existingContent
    .split(/\r?\n/)
    .filter((line) => !lineRegex.test(line))
    .join('\n')
    .trimEnd();

  if (!isReset) {
    updated = updated.length > 0 ? `${updated}\n${key}=${value}\n` : `${key}=${value}\n`;
  } else if (updated.length > 0) {
    updated += '\n';
  }

  return {
    nextContent: updated,
    summary: isReset ? `Reset npm ${key}` : `Set npm ${key}=${value}`,
  };
}

export function computeSimpleHash(content: string): string {
  let h1 = 0xdeadbeef;
  let h2 = 0x41c6ce57;
  for (let i = 0; i < content.length; i++) {
    const ch = content.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return (4294967296 * (2097151 & h2) + (h1 >>> 0)).toString(16).padStart(12, '0');
}

export function createConfigBackup(
  target: string,
  summary: string,
  beforeContent: string,
  afterContent: string
): ConfigBackupEntry {
  return {
    id: `${Date.now()}-${Math.random().toString(16).slice(2, 8)}`,
    target,
    summary,
    beforeContent,
    afterContent,
    beforeHash: computeSimpleHash(beforeContent),
    afterHash: computeSimpleHash(afterContent),
    timestamp: new Date().toISOString(),
  };
}

export function formatSavedTaskCommandPreview(task: SavedTaskEntry): string {
  const args = task.arguments.map((a) => (/\s/.test(a) || a === '' ? `"${a}"` : a)).join(' ');
  const suffix = args ? ` ${args}` : '';
  if (task.kind === 'npm') {
    return `npm.cmd run-script --global=false --workspaces=false ${task.target}${suffix ? ` --${suffix}` : ''}`;
  }
  if (task.kind === 'python') {
    return `python.exe -B ${task.target}${suffix}`;
  }
  return `npm.cmd exec --yes --global=false --workspaces=false --package=${task.packageName}@${task.version} -- ${task.target}${suffix}`;
}
