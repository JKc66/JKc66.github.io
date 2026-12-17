import { defineConfig, triggers } from "cf/config";

export default defineConfig({
  worker: {
    name: "jawadk-edge",
    entrypoint: "./src/index.js",
    compatibilityDate: "2026-12-01",
    workersDev: false,
    triggers: [triggers.fetch({ pattern: "jawadk.me/*", zone: "jawadk.me" })],
  },
});
