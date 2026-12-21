import { createApp } from '../server/index.js';

const { server, db } = createApp({ dbPath: ':memory:' });
await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
const { port } = server.address();
const baseUrl = `http://127.0.0.1:${port}`;

try {
  const checks = [
    ['/', 200],
    ['/styles.css', 200],
    ['/manifest.json', 200],
    ['/sw.js', 200],
    ['/js/app.js', 200],
    ['/api/health', 200],
    ['/api/alerts?view=citizen', 200],
    ['/api/helplines', 200],
    ['/api/audit', 200],
    ['/api/bridge', 200],
  ];

  for (const [path, expected] of checks) {
    const res = await fetch(`${baseUrl}${path}`);
    if (res.status !== expected) {
      throw new Error(`Expected ${expected} for ${path}, got ${res.status}`);
    }
  }
  console.log(`All ${checks.length} smoke checks passed.`);
} finally {
  await new Promise((resolve) => server.close(resolve));
  db.close();
}
