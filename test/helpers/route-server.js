import { after } from "node:test";
import { spawn } from "node:child_process";
import { copyFile, mkdir, mkdtemp, readdir, rm, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

// Route tests start the real server, but must never read or overwrite the
// developer's selected custody host. Keep the fixture under the package so
// Node resolves the same dependencies as the sample.
const root = fileURLToPath(new URL("../../", import.meta.url));
const directory = await mkdtemp(join(root, ".route-test-"));
after(() => rm(directory, { recursive: true, force: true }));
await mkdir(join(directory, "public"));
for (const file of await readdir(root)) {
  if (/^server(?:-.*)?\.js$/.test(file)) await copyFile(join(root, file), join(directory, file));
}
for (const file of await readdir(join(root, "public"))) {
  if (/\.(?:js|html|css)$/.test(file) || file === "dapp-config.json") {
    await copyFile(join(root, "public", file), join(directory, "public", file));
  }
}
await writeFile(join(directory, "public", "custody-profiles.json"), JSON.stringify({
  cosmos: { transport: "cosmos", rpc: "http://127.0.0.1:26657", rest: "http://127.0.0.1:1317" },
  evm: { transport: "evm", rpc: "http://127.0.0.1:27657", rest: "http://127.0.0.1:1417" }
}));

export function spawnRouteServer(options) {
  return spawn(process.execPath, ["server.js"], { ...options, cwd: directory });
}
