// Refreshes openapi/openapi.json from a running API, then `npm run gen:api` regenerates types.
// Usage: OPENAPI_URL=http://localhost:8000/api/v1/openapi.json npm run gen:api:live
import { writeFile } from 'node:fs/promises';

const url = process.env.OPENAPI_URL ?? 'http://localhost:8000/api/v1/openapi.json';
const res = await fetch(url);
if (!res.ok) {
  console.error(`Failed to fetch ${url}: ${res.status} ${res.statusText}`);
  process.exit(1);
}
const schema = await res.json();
await writeFile('openapi/openapi.json', JSON.stringify(schema, null, 2) + '\n');
console.log(`Wrote openapi/openapi.json from ${url}`);
