import { spawn } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, '..');

const npmCmd = process.platform === 'win32' ? 'npm.cmd' : 'npm';

function startProcess(name, prefixDir, scriptName, colorCode) {
  const child = spawn(npmCmd, ['--prefix', prefixDir, 'run', scriptName], {
    cwd: rootDir,
    stdio: ['inherit', 'pipe', 'pipe'],
    shell: process.platform === 'win32',
  });

  const prefix = `\x1b[${colorCode}m[${name}]\x1b[0m`;

  child.stdout.on('data', (chunk) => {
    const lines = chunk.toString().split(/\r?\n/);
    for (const line of lines) {
      if (line.length > 0) console.log(`${prefix} ${line}`);
    }
  });

  child.stderr.on('data', (chunk) => {
    const lines = chunk.toString().split(/\r?\n/);
    for (const line of lines) {
      if (line.length > 0) console.error(`${prefix} ${line}`);
    }
  });

  return child;
}

// Single-server architecture: Express serves both /api/* and frontend/dist on port 4000
const frontendWatch = startProcess('FE-BUILD', 'frontend', 'build:watch', '35');
const server = startProcess('SERVER', 'backend', 'dev', '36');

function shutdown() {
  frontendWatch.kill();
  server.kill();
  process.exit(0);
}

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
