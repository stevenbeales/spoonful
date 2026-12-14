/** Shared between playwright.config.ts and the test helpers so seeded data uses the server's key. */
export const E2E_HEALTH_KEY = process.env.HEALTH_DATA_KEY ?? "MDEyMzQ1Njc4OWFiY2RlZjAxMjM0NTY3ODlhYmNkZWY=";
export const E2E_TZ = "America/New_York";
