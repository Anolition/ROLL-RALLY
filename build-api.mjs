// Builds the room API as its own Sites Worker project: api-site/dist/server/index.js (+ hosting metadata).
import { build } from "esbuild";
import { mkdir, cp } from "node:fs/promises";
await mkdir("api-site/dist/server", { recursive: true });
await mkdir("api-site/dist/.openai", { recursive: true });
await build({ entryPoints: ["worker/index.js"], bundle: true, format: "esm", platform: "neutral", target: "es2022", outfile: "api-site/dist/server/index.js", logLevel: "warning" });
await cp("api-site/.openai/hosting.json", "api-site/dist/.openai/hosting.json");
console.log("Built the room API Worker: api-site/dist/server/index.js");
