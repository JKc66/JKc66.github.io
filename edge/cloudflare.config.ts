import { bindings, defineConfig, triggers } from "cf/config";

export default defineConfig({
  worker: {
    name: "jawadk-edge",
    entrypoint: "./src/index.js",
    compatibilityDate: "2026-12-01",
    workersDev: false,
    env: {
      // 60 requests per minute per IP on /api/*.
      RATE_LIMIT: bindings.rateLimit({ namespace: "1001", simple: { limit: 60, period: 60 } }),
    },
    triggers: [triggers.fetch({ pattern: "jawadk.me/*", zone: "jawadk.me" })],
  },
});
