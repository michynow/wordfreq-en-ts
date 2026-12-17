// Fails if a compiled word list exceeds its gzip budget (N4, N5).
import { readFileSync } from "node:fs";
import { gzipSync } from "node:zlib";

const budgets = { small: 125 * 1024, large: 1.5 * 1024 * 1024 };
let failed = false;
for (const [name, limit] of Object.entries(budgets)) {
  const size = gzipSync(readFileSync(`dist/data/${name}.js`), { level: 9 }).length;
  const ok = size <= limit;
  failed ||= !ok;
  console.log(`${ok ? "ok  " : "FAIL"} ${name}: ${(size / 1024).toFixed(1)} KB gzipped (limit ${(limit / 1024).toFixed(0)} KB)`);
}
process.exit(failed ? 1 : 0);
