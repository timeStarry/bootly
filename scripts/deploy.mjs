import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, unlinkSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

function loadEnvFile(filePath) {
  if (!existsSync(filePath)) return;
  const content = readFileSync(filePath, 'utf8');
  for (const rawLine of content.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith('#')) continue;
    const eqIdx = line.indexOf('=');
    if (eqIdx === -1) continue;
    const key = line.slice(0, eqIdx).trim();
    const val = line.slice(eqIdx + 1).trim().replace(/^['"]|['"]$/g, '');
    if (!(key in process.env)) {
      process.env[key] = val;
    }
  }
}

function parseArgs(argv) {
  const flags = {
    help: false,
    dryRun: false,
    withCli: null,
    skipHealthcheck: false,
  };
  for (const arg of argv) {
    if (arg === '--help' || arg === '-h') flags.help = true;
    else if (arg === '--dry-run') flags.dryRun = true;
    else if (arg === '--with-cli') flags.withCli = true;
    else if (arg === '--no-cli') flags.withCli = false;
    else if (arg === '--skip-healthcheck') flags.skipHealthcheck = true;
    else {
      console.error(`[deploy] Unknown argument: ${arg}`);
      process.exit(2);
    }
  }
  return flags;
}

const flags = parseArgs(process.argv.slice(2));
if (flags.help) {
  console.log(`Usage: node scripts/deploy.mjs [options]

Options:
  --dry-run           Validate build output and print deployment plan without SSH/SCP
  --with-cli          Force-sync cli/bootly.py to \${DEPLOY_DIR}/bin/bootly.py and /usr/local/bin/bootly
  --no-cli            Skip syncing cli/bootly.py even when DEPLOY_INSTALL_CLI=true
  --skip-healthcheck  Skip post-deploy live HTTP healthchecks
  -h, --help          Show this help message
`);
  process.exit(0);
}

const rootDir = resolve(process.cwd());
loadEnvFile(join(rootDir, '.env.deploy.local'));

const host = process.env.DEPLOY_SSH_HOST;
const port = process.env.DEPLOY_SSH_PORT || '22';
const user = process.env.DEPLOY_SSH_USER;
const deployDir = process.env.DEPLOY_DIR;
const healthUrl = process.env.DEPLOY_HEALTHCHECK_URL || '';
const envInstallCli = /^(1|true|yes)$/i.test(process.env.DEPLOY_INSTALL_CLI || '');
const installCli = flags.withCli !== null ? flags.withCli : envInstallCli;

if (!host || !user || !deployDir) {
  console.error(
    'Missing deployment config. Copy .env.deploy.example to .env.deploy.local and set DEPLOY_SSH_HOST, DEPLOY_SSH_USER, DEPLOY_DIR.'
  );
  process.exit(1);
}

const distDir = join(rootDir, 'dist');
const indexHtmlPath = join(distDir, 'index.html');
const assetsDir = join(distDir, 'assets');
const cliScriptPath = join(rootDir, 'cli', 'bootly.py');

if (!existsSync(indexHtmlPath)) {
  console.error('dist/index.html not found. Run `pnpm build` first.');
  process.exit(1);
}
if (!existsSync(assetsDir)) {
  console.error('dist/assets/ not found. Run `pnpm build` first.');
  process.exit(1);
}

const indexHtml = readFileSync(indexHtmlPath, 'utf8');
if (!indexHtml.includes('bootly-root')) {
  console.error('dist/index.html is missing expected app marker (#bootly-root). Aborting deploy.');
  process.exit(1);
}

// Strict code/data separation guardrail: never deploy mutable data/uploads inside code bundle
if (existsSync(join(distDir, 'data')) || existsSync(join(distDir, 'uploads'))) {
  console.error(
    'Refusing to deploy: dist/data or dist/uploads exists! Frontend releases must stay code-only so live shared/ data is never shadowed or overwritten.'
  );
  process.exit(1);
}

if (installCli && !existsSync(cliScriptPath)) {
  console.error(`CLI sync enabled, but ${cliScriptPath} was not found.`);
  process.exit(1);
}

let shortSha = 'local';
try {
  shortSha = execFileSync('git', ['rev-parse', '--short', 'HEAD'], { encoding: 'utf8' }).trim();
} catch {
  // Ignore when outside git repo
}

const stamp = new Date().toISOString().replace(/[-:T]/g, '').slice(0, 14);
const releaseId = `${stamp}-${shortSha}`;
const localArchive = join(tmpdir(), `bootly-${releaseId}.tar.gz`);
const remoteArchive = `/tmp/bootly-${releaseId}.tar.gz`;
const remoteCliTmp = installCli ? `/tmp/bootly-cli-${releaseId}.py` : '';

if (flags.dryRun) {
  console.log('[deploy] Dry run validated successfully (no remote changes made):');
  console.log(`  Release ID : ${releaseId}`);
  console.log(`  Target     : ${user}@${host}:${port}`);
  console.log(`  Deploy Dir : ${deployDir} (releases/ + index/ only; shared/ untouched)`);
  console.log(`  Sync CLI   : ${installCli ? `${cliScriptPath} -> ${deployDir}/bin/bootly.py + /usr/local/bin/bootly` : 'no'}`);
  console.log(`  Healthcheck: ${!flags.skipHealthcheck && healthUrl ? `${healthUrl} + data/bootly.json` : 'skipped'}`);
  process.exit(0);
}

console.log(`[deploy] Packaging dist/ -> ${releaseId}`);
execFileSync('tar', ['-czf', localArchive, '-C', distDir, '.'], { stdio: 'inherit' });

try {
  console.log(`[deploy] Uploading release archive to ${user}@${host}:${port}...`);
  execFileSync(
    'scp',
    ['-P', port, '-o', 'BatchMode=yes', '-o', 'ConnectTimeout=15', localArchive, `${user}@${host}:${remoteArchive}`],
    { stdio: 'inherit' }
  );

  if (installCli) {
    console.log(`[deploy] Uploading cli/bootly.py to ${user}@${host}:${port}...`);
    execFileSync(
      'scp',
      ['-P', port, '-o', 'BatchMode=yes', '-o', 'ConnectTimeout=15', cliScriptPath, `${user}@${host}:${remoteCliTmp}`],
      { stdio: 'inherit' }
    );
  }

  const remoteScript = [
    'set -euo pipefail',
    'DEPLOY_DIR="$1"',
    'RELEASE_ID="$2"',
    'REMOTE_ARCHIVE="$3"',
    'REMOTE_CLI="$4"',
    '',
    'SUDO=""',
    'if [ ! -w "$DEPLOY_DIR" ]; then SUDO="sudo"; fi',
    '',
    'RELEASE_PATH="${DEPLOY_DIR}/releases/${RELEASE_ID}"',
    '$SUDO mkdir -p "$RELEASE_PATH"',
    '$SUDO tar -xzf "$REMOTE_ARCHIVE" -C "$RELEASE_PATH"',
    'rm -f "$REMOTE_ARCHIVE"',
    '',
    '$SUDO test -f "${RELEASE_PATH}/index.html"',
    'if $SUDO test -e "${RELEASE_PATH}/data" || $SUDO test -e "${RELEASE_PATH}/uploads"; then',
    '  echo "[deploy] ERROR: Release archive contains data/ or uploads/! Aborting." >&2',
    '  $SUDO rm -rf "$RELEASE_PATH"',
    '  exit 1',
    'fi',
    '$SUDO chmod -R a+rX "$RELEASE_PATH"',
    '',
    '# Atomic swap of frontend release only (shared/data and shared/uploads are NEVER touched)',
    '$SUDO rm -rf "${DEPLOY_DIR}/index.next" "${DEPLOY_DIR}/index.prev"',
    '$SUDO cp -a "$RELEASE_PATH" "${DEPLOY_DIR}/index.next"',
    'if $SUDO test -d "${DEPLOY_DIR}/index"; then $SUDO mv "${DEPLOY_DIR}/index" "${DEPLOY_DIR}/index.prev"; fi',
    '$SUDO mv "${DEPLOY_DIR}/index.next" "${DEPLOY_DIR}/index"',
    '$SUDO rm -rf "${DEPLOY_DIR}/index.prev"',
    '',
    '# Retain the latest 5 immutable releases',
    '$SUDO bash -c \'cd "$1/releases" && ls -1dt */ 2>/dev/null | tail -n +6 | xargs -r rm -rf\' _ "$DEPLOY_DIR"',
    'echo "[deploy] Atomic swap complete: ${RELEASE_ID} -> ${DEPLOY_DIR}/index"',
    '',
    'if [ -n "$REMOTE_CLI" ]; then',
    '  $SUDO mkdir -p "${DEPLOY_DIR}/bin"',
    '  CLI_TARGET="${DEPLOY_DIR}/bin/bootly.py"',
    '  CLI_TMP="${DEPLOY_DIR}/bin/.bootly.py.next"',
    '  # Strip CRLF so Windows checkouts always have a clean POSIX shebang',
    '  tr -d \'\\r\' < "$REMOTE_CLI" | $SUDO tee "$CLI_TMP" >/dev/null',
    '  rm -f "$REMOTE_CLI"',
    '  $SUDO chmod 755 "$CLI_TMP"',
    '  $SUDO mv -f "$CLI_TMP" "$CLI_TARGET"',
    '  BIN_SUDO=""',
    '  if [ ! -w "/usr/local/bin" ]; then BIN_SUDO="sudo"; fi',
    '  $BIN_SUDO ln -sfn "$CLI_TARGET" /usr/local/bin/bootly',
    '  echo "[deploy] Updated CLI: ${CLI_TARGET} (symlinked at /usr/local/bin/bootly)"',
    'fi',
  ].join('\n');

  console.log('[deploy] Executing atomic release swap...');
  execFileSync(
    'ssh',
    [
      '-p',
      port,
      '-o',
      'BatchMode=yes',
      '-o',
      'ConnectTimeout=15',
      `${user}@${host}`,
      'bash',
      '-s',
      '--',
      deployDir,
      releaseId,
      remoteArchive,
      remoteCliTmp,
    ],
    {
      input: `${remoteScript}\n`,
      stdio: ['pipe', 'inherit', 'inherit'],
    }
  );

  if (healthUrl && !flags.skipHealthcheck) {
    const normalizedBase = healthUrl.endsWith('/') ? healthUrl : `${healthUrl}/`;
    console.log(`[deploy] Checking ${normalizedBase}...`);
    const htmlRes = await fetch(normalizedBase, { cache: 'no-store' });
    if (!htmlRes.ok) {
      throw new Error(`HTML healthcheck failed: HTTP ${htmlRes.status} (${normalizedBase})`);
    }
    const html = await htmlRes.text();
    if (!html.includes('bootly-root')) {
      throw new Error('HTML healthcheck response missing expected app marker (#bootly-root)');
    }
    console.log(`[deploy] Verified live HTML HTTP ${htmlRes.status} (${normalizedBase})`);

    const dataUrl = new URL('data/bootly.json', normalizedBase).toString();
    console.log(`[deploy] Checking ${dataUrl}...`);
    const dataRes = await fetch(dataUrl, { cache: 'no-store' });
    if (!dataRes.ok) {
      throw new Error(`Data healthcheck failed: HTTP ${dataRes.status} (${dataUrl})`);
    }
    const payload = await dataRes.json();
    if (
      !payload ||
      payload.version !== 1 ||
      !Array.isArray(payload.groups) ||
      !Array.isArray(payload.items)
    ) {
      throw new Error(`Data healthcheck returned invalid Bootly v1 JSON (${dataUrl})`);
    }
    console.log(
      `[deploy] Verified live JSON HTTP ${dataRes.status} (${payload.groups.length} groups, ${payload.items.length} sites)`
    );
  }
} finally {
  if (existsSync(localArchive)) {
    unlinkSync(localArchive);
  }
}
