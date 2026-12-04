import { spawnSync } from "node:child_process";

// Reuse the invoking npm CLI, including portable Windows installations.
for (const script of ["lint", "typecheck", "test", "build"]) {
  const result = spawnSync(process.execPath, [process.env.npm_execpath, "run", script], {
    stdio: "inherit",
  });
  if (result.status !== 0) process.exit(result.status ?? 1);
}
