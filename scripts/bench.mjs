// Times import + createWordfreq for each list (N6: large under 500 ms).
import { performance } from "node:perf_hooks";
import { createWordfreq } from "../dist/index.js";

for (const name of ["small", "large"]) {
  const t0 = performance.now();
  const { default: data } = await import(`../dist/data/${name}.js`);
  const t1 = performance.now();
  const wf = createWordfreq(data);
  const t2 = performance.now();
  for (let i = 0; i < 10_000; i++) wf.zipfFrequency("frequency");
  const t3 = performance.now();
  console.log(
    `${name}: import ${(t1 - t0).toFixed(0)} ms, createWordfreq ${(t2 - t1).toFixed(0)} ms, ` +
      `lookup ${(((t3 - t2) / 10_000) * 1000).toFixed(1)} µs`,
  );
}
