import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const projectRoot = fileURLToPath(new URL('../', import.meta.url));
const [task, ...args] = process.argv.slice(2);
if (!['web', 'ios', 'android', 'build'].includes(task)) {
  throw new Error('Choose a Lab target: web, ios, android or build.');
}

// Start a separate demo without carrying a staging account, URL or public folder into Lab.
const env = Object.fromEntries(Object.entries(process.env).filter(([key]) => !key.startsWith('EXPO_PUBLIC_')));
env.EXPO_NO_DOTENV = '1';
env.EXPO_PUBLIC_VANTA_MODE = 'demo';
// Keep local browser storage separate from the normal Expo server on port 8081.
if (task === 'web' && !args.some((value) => value === '--port' || value.startsWith('--port=') || value === '-p')) {
  args.push('--port', '5190');
}
if (task === 'ios') {
  env.XCODE_XCCONFIG_FILE = fileURLToPath(new URL('../packages/renderer-lab/Lab.xcconfig', import.meta.url));
}

/** Use the invoking npm version and propagate a failed or interrupted step to CI. */
function run(...commands) {
  const result = spawnSync(process.execPath, [process.env.npm_execpath, ...commands], {
    cwd: projectRoot, env, stdio: 'inherit',
  });
  if (result.error) throw result.error;
  if (result.status !== 0) process.exit(result.status ?? 1);
}

run('run', 'build:renderer-lab');
run('run', task, '--workspace', '@vantahome/renderer-lab', '--', ...args);
