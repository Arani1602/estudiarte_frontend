import { defineConfig, devices } from '@playwright/test';

/*
 * Pruebas de punta a punta (e2e) de EstudiArte.
 * Requisitos: WAMP encendido (API + MySQL) y la app en http://localhost:8100.
 *
 *   npm run test:e2e                      -> ejecuta las pruebas
 *   npx playwright test --headed          -> abre Chrome para ver la prueba en vivo
 *   npx playwright show-report e2e-reporte -> reporte con capturas y pasos
 */
const baseURL = process.env.E2E_URL ?? 'http://localhost:8100';

export default defineConfig({
  testDir: './e2e',
  fullyParallel: false,
  workers: 1,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 0,
  timeout: 120_000,
  expect: { timeout: 10_000 },
  reporter: [['list'], ['html', { open: 'never', outputFolder: 'e2e-reporte' }]],
  use: {
    baseURL,
    locale: 'es-MX',
    timezoneId: 'America/Mexico_City',
    trace: 'on',
    // Video opcional: requiere ffmpeg (npx playwright install ffmpeg) y E2E_VIDEO=1
    video: process.env.E2E_VIDEO ? 'on' : 'off',
    screenshot: 'on',
    launchOptions: { slowMo: Number(process.env.E2E_SLOWMO ?? 0) },
  },
  projects: [
    {
      name: 'Celular (Chrome)',
      // Usa el Chrome instalado en la computadora (no descarga navegadores)
      use: { ...devices['Pixel 7'], channel: 'chrome' },
    },
  ],
  webServer: {
    command: 'npm start -- --port 8100',
    url: baseURL,
    reuseExistingServer: true,
    timeout: 120_000,
  },
});
