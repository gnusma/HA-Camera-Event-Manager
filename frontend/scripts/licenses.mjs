import { readFile, writeFile } from "node:fs/promises";

// Only the browser runtime is bundled; the server-only SSR shim is not included.
const packages = ["lit", "lit-element", "lit-html", "@lit/reactive-element", "@mdi/js"];
const notices = ["Third-party notices for the bundled HA-CEM frontend.",
  "These licenses apply to the named dependencies, not to the HA-CEM project.\n"];
for (const name of packages) {
  const root = new URL(`../node_modules/${name}/`, import.meta.url);
  const metadata = JSON.parse(await readFile(new URL("package.json", root), "utf8"));
  const license = await readFile(new URL("LICENSE", root), "utf8");
  notices.push(`${name} ${metadata.version}\n${license.trim()}\n`);
}
await writeFile(new URL("../../custom_components/ha_cem/THIRD_PARTY_NOTICES.txt", import.meta.url),
  notices.join("\n").replace(/\r\n/g, "\n"), "utf8");
