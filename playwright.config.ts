import { defineConfig } from "@playwright/test";

const PORT = 3137;

export default defineConfig({
  testDir: "e2e",
  fullyParallel: true,
  use: { baseURL: `http://localhost:${PORT}`, actionTimeout: 10_000, trace: "retain-on-failure" },
  webServer: {
    command: `npm run start -- --port ${PORT}`,
    url: `http://localhost:${PORT}`,
    env: { DEMO_START_LIMIT: "100000", ENQUIRY_LIMIT: "3", WEBSITE_KEY: "test-website-key-00000000000000", RECEPTIONIST_KEY: "test-receptionist-key-0000000000", WEBSITE_URL: "https://roof.example.com" },
  },
});
