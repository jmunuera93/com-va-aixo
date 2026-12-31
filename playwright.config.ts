import { defineConfig, devices } from '@playwright/test';

const { defaultBrowserType: _, ...iphone } = devices['iPhone 15'];
export default defineConfig({
  testDir: 'proves/navegador',
  timeout: 60_000,
  workers: 1, // cada grup de proves compila l'app, i Vite no deixa fer-ho a dos alhora
  use: { ...iphone, locale: 'ca-ES', timezoneId: 'Europe/Madrid' },
  projects: [
    { name: 'chromium', use: { browserName: 'chromium', launchOptions: { executablePath: process.env.CHROMIUM } } },
    // En GitHub Actions també es prova amb WebKit. No substituïx un iPhone.
    ...(process.env.CI ? [{ name: 'webkit', use: { browserName: 'webkit' as const } }] : []),
  ],
});
