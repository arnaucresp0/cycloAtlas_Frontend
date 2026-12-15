// Writes openapi/openapi.json straight from a local checkout of cycling-atlas-api, without
// running the server: it imports the FastAPI app with the backend's own virtualenv.
// Usage: npm run gen:api:backend   (BACKEND_DIR defaults to ../cycloAtlas_Backend)
import { execFileSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { writeFile } from 'node:fs/promises';
import path from 'node:path';

const backendDir = path.resolve(process.env.BACKEND_DIR ?? '../cycloAtlas_Backend');
const python = [
  path.join(backendDir, '.venv', 'Scripts', 'python.exe'),
  path.join(backendDir, '.venv', 'bin', 'python'),
].find(existsSync);

if (!python) {
  console.error(
    `No virtualenv found in ${backendDir}/.venv. Run \`uv sync\` there first, or set BACKEND_DIR.`,
  );
  process.exit(1);
}

const code =
  'import json; from app.main import create_app; print(json.dumps(create_app().openapi()))';
const out = execFileSync(python, ['-c', code], { cwd: backendDir, encoding: 'utf8' });
const schema = JSON.parse(out);
await writeFile('openapi/openapi.json', JSON.stringify(schema, null, 2) + '\n');
console.log(`Wrote openapi/openapi.json from ${backendDir} (API ${schema.info?.version ?? '?'})`);
