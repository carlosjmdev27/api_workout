import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { z } from 'zod';
import { parseEnv, type Env } from './env.schema.js';
import { SERVER_ROOT } from './paths.js';

export { appUrlOf, webUrlOf, type Env } from './env.schema.js';

const ENV_FILE_PATH = resolve(SERVER_ROOT, '.env');

// Native Node loader (>= 20.12): avoids an extra dependency such as dotenv.
if (existsSync(ENV_FILE_PATH)) {
  process.loadEnvFile(ENV_FILE_PATH);
}

function loadEnv(): Env {
  const parsed = parseEnv(process.env);

  if (!parsed.success) {
    console.error('Invalid environment variables:\n', z.prettifyError(parsed.error));
    process.exit(1);
  }

  return parsed.data;
}

export const env: Env = loadEnv();
