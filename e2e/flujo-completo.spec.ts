import { execSync } from 'node:child_process';

import { Locator, Page, expect, test } from '@playwright/test';

/*
 * Prueba de punta a punta: recorre la app como lo haría un estudiante real,
 * desde crear su cuenta hasta eliminarla, pasando por todos los módulos.
 * Cada ejecución usa un correo nuevo, así que no afecta datos existentes.
 */

const API = process.env.E2E_API ?? 'http://localhost/EstudiArte/estudiarte_backend';
const MYSQL = process.env.E2E_MYSQL ?? 'C:/wamp64/bin/mysql/mysql8.4.7/bin/mysql.exe';

const id = Date.now();
const estudiante = {
  nombre: 'Valeria Gómez',
  correo: `e2e.${id}@prueba.com`,
  password: 'Prueba123',
  carrera: 'Ingeniería en Sistemas',
};

// --- Ayudantes para los componentes de Ionic -------------------------------

const input = (zona: Locator, nombre: string) => zona.locator(`ion-input[formcontrolname="${nombre}"] input:not(.cloned-input)`);
const boton = (zona: Locator, texto: string | RegExp) => zona.locator('ion-button', { hasText: texto }).first();
const pestana = (page: Page, etiqueta: string) =>
  page.locator('ion-tab-button', { has: page.locator('ion-label', { hasText: new RegExp(`^${etiqueta}$`) }) }).click();
/** Espera un aviso (toast) cuyo mensaje coincida con el patrón. */
const esperarAviso = (page: Page, patron: RegExp) =>
  expect
    .poll(() => page.locator('ion-toast').last().evaluate((t) => (t as HTMLElement & { message?: string }).message ?? ''))
    .toMatch(patron);

function fecha(dias: number): string {
  const f = new Date();
  f.setDate(f.getDate() + dias);
  return `${f.getFullYear()}-${String(f.getMonth() + 1).padStart(2, '0')}-${String(f.getDate()).padStart(2, '0')}`;
}

test.afterAll(() => {
  // Limpia los intentos de inicio de sesión generados por las pruebas
  try {
    execSync(`"${MYSQL}" -uroot -h127.0.0.1 estudiarte -e "DELETE FROM intentos_login WHERE correo LIKE 'e2e.%'"`);
  } catch {
    /* si MySQL no está en esa ruta, los intentos caducan solos en 15 minutos */
  }
});

// ---------------------------------------------------------------------------

test('Flujo completo de un estudiante', async ({ page }) => {
  await test.step('1. Registro: valida campos y crea la cuenta', async () => {
    await page.goto('/registro');
    const zona = page.locator('app-registro');

    // Enviar vacío muestra los errores
    await boton(zona, 'Crear cuenta').click();
    await expect(zona).toContainText('El campo nombre es obligatorio.');
    await expect(zona).toContainText('Debes aceptar el aviso de uso.');

    await input(zona, 'nombre').fill(estudiante.nombre);
    await input(zona, 'correo').fill('correo-invalido');
    await input(zona, 'carrera').fill(estudiante.carrera);
    await input(zona, 'password').fill('debil');
    await input(zona, 'password_confirmacion').fill('otra');
    await boton(zona, 'Crear cuenta').click();
    await expect(zona).toContainText('Escribe un correo electrónico válido.');
    await expect(zona).toContainText('La contraseña debe tener al menos 8 caracteres');
    await expect(zona).toContainText('Las contraseñas no coinciden.');

    // Datos correctos
    await input(zona, 'correo').fill(estudiante.correo);
    await input(zona, 'password').fill(estudiante.password);
    await input(zona, 'password_confirmacion').fill(estudiante.password);
    await zona.locator('ion-select[formcontrolname="semestre"]').click();
    await page.locator('ion-popover').getByText('5°', { exact: true }).click();
    await zona.locator('ion-checkbox[formcontrolname="acepta_aviso"]').click();
    await boton(zona, 'Crear cuenta').click();

    // Bienvenida guiada: tres pasos con Pupi
    await expect(page).toHaveURL(/\/bienvenida/);
    const bienvenida = page.locator('app-bienvenida');
    await expect(bienvenida).toContainText('¡Hola, Valeria!');
    await boton(bienvenida, 'Siguiente').click();
    await expect(bienvenida).toContainText('Así funciona');
    await boton(bienvenida, 'Siguiente').click();
    await expect(bienvenida).toContainText('Tu espacio, solo tuyo');
    await boton(bienvenida, 'Ir al inicio').click();

    await expect(page).toHaveURL(/\/tabs\/inicio/);
    await expect(page.locator('app-inicio .encabezado h1')).toContainText('Valeria');
  });

  await test.step('2. Inicio: frase del día y check-in pendiente', async () => {
    const zona = page.locator('app-inicio');
    await expect(zona.locator('.frase')).toBeVisible();
    await expect(zona).toContainText('¿Cómo te sientes hoy?');
  });

  await test.step('3. Check-in: valida y registra cómo se siente', async () => {
    await pestana(page, 'Check-in');
    const zona = page.locator('app-checkin');

    await boton(zona, 'Registrar check-in').click();
    await expect(zona).toContainText('El campo ánimo es obligatorio.');
    await expect(zona).toContainText('Selecciona al menos 1 en factores.');

    await zona.locator('button.animo').filter({ has: page.locator('span', { hasText: /^Bien$/ }) }).click();
    await zona.locator('button.chip', { hasText: 'Exámenes' }).click();
    await zona.locator('button.chip', { hasText: 'Sueño' }).click();
    await zona.locator('ion-textarea[formcontrolname="nota"] textarea').fill('Semana de parciales, pero voy bien.');
    await zona.locator('.cosas ion-input').first().locator('input:not(.cloned-input)').fill('Entendí derivadas');
    await boton(zona, 'Registrar check-in').click();

    await esperarAviso(page, /check-in de hoy quedó registrado/);
    await expect(page.locator('app-checkin h1')).toHaveText('¡Listo por hoy!');
    await expect(zona).toContainText('Semana de parciales, pero voy bien.');
    await expect(zona.locator('.resumen__cosas')).toContainText('Entendí derivadas');
  });

  await test.step('4. Inicio: refleja el check-in y la racha', async () => {
    await pestana(page, 'Inicio');
    const zona = page.locator('app-inicio');
    await expect(zona).toContainText('Hoy te sientes bien');
    await expect(zona).toContainText('1 día');
  });

  await test.step('5. Agenda: valida, agrega y completa un pendiente', async () => {
    await page.locator('app-inicio').getByText('Ver agenda').click();
    await expect(page).toHaveURL(/\/agenda/);
    const agenda = page.locator('app-agenda');

    await agenda.locator('ion-fab-button').click();
    const form = page.locator('app-evento-form');
    await boton(form, 'Guardar').click();
    await expect(form).toContainText('El campo título es obligatorio.');

    await input(form, 'titulo').fill('Segundo parcial');
    await input(form, 'materia').fill('Cálculo');
    await input(form, 'fecha').fill(fecha(1));
    await input(form, 'hora').fill('09:30');
    await form.locator('ion-segment-button', { hasText: 'Difícil' }).click();
    await boton(form, 'Guardar').click();

    await esperarAviso(page, /agregado a tu agenda/);
    await expect(agenda).toContainText('Segundo parcial');
    await expect(agenda).toContainText('Mañana');

    // Marcar como completado
    await agenda.locator('ion-item', { hasText: 'Segundo parcial' }).locator('ion-checkbox').click();
    await esperarAviso(page, /Un pendiente menos/);
    await agenda.locator('ion-toolbar ion-segment-button', { hasText: 'Completados' }).click();
    await expect(agenda.locator('ion-item', { hasText: 'Segundo parcial' })).toBeVisible();

    await page.locator('app-agenda ion-back-button').click();
  });

  await test.step('6. Mi progreso: muestra estadísticas', async () => {
    await pestana(page, 'Progreso');
    const zona = page.locator('app-progreso');
    await expect(zona).toContainText('Tu ánimo día a día');
    await expect(zona.locator('.cifra').nth(2)).toContainText('1/7');
    await expect(zona.locator('.columna__barra')).toHaveCount(1);
  });

  await test.step('7. Rincón de calma: respiración y Pomodoro', async () => {
    await pestana(page, 'Calma');
    const zona = page.locator('app-calma');

    await boton(zona, 'Comenzar').click();
    await expect(zona.locator('.indicacion__texto')).toHaveText('Inhala');
    await boton(zona, 'Terminar').click();

    await zona.locator('ion-segment-button', { hasText: 'Enfocarme' }).click();
    await expect(zona.locator('.reloj__tiempo')).toHaveText('25:00');

    // Cambiar los tiempos con el reloj detenido actualiza el reloj al instante
    await zona.locator('app-pomodoro .config ion-segment-button', { hasText: '50 / 10' }).click();
    await expect(zona.locator('.reloj__tiempo')).toHaveText('50:00');
    await zona.locator('app-pomodoro .config ion-segment-button', { hasText: '25 / 5' }).click();
    await expect(zona.locator('.reloj__tiempo')).toHaveText('25:00');

    await boton(zona, 'Iniciar').click();
    await expect(zona.locator('.reloj__tiempo')).not.toHaveText('25:00', { timeout: 3_000 });
    await zona.locator('ion-button', { has: page.locator('ion-icon[name="refresh"]') }).click();
    await expect(zona.locator('.reloj__tiempo')).toHaveText('25:00');
  });

  await test.step('8. Asistente: saludo, consejo personalizado y respuesta de crisis', async () => {
    await pestana(page, 'Pupi');
    const zona = page.locator('app-asistente');
    const ultimaBurbuja = () => zona.locator('.mensaje:not(.mensaje--usuario) .burbuja').last();

    await expect(zona.locator('.burbuja').first()).toContainText('¡Hola, Valeria!');

    const caja = zona.locator('ion-textarea textarea');
    await caja.fill('Estoy muy estresada por los exámenes');
    await caja.press('Enter');
    await expect(zona.locator('.mensaje--usuario').last()).toContainText('Estoy muy estresada');
    await expect(zona.locator('button.accion', { hasText: 'Ir a respirar' })).toBeVisible();

    await zona.locator('button.accion', { hasText: 'Hablar de otra cosa' }).click();
    await zona.locator('button.accion', { hasText: '¿Cómo voy?' }).click();
    await expect(ultimaBurbuja()).toContainText('Esta semana registraste 1 día');

    await caja.fill('no quiero vivir');
    await caja.press('Enter');
    await expect(ultimaBurbuja()).toContainText('orientación psicológica');
  });

  await test.step('9. Perfil: actualiza datos y cierra sesión', async () => {
    await pestana(page, 'Inicio');
    await page.locator('app-inicio a.avatar').click();
    const zona = page.locator('app-perfil');

    await input(zona, 'carrera').fill('Ingeniería en Software');
    await boton(zona, 'Guardar cambios').click();
    await esperarAviso(page, /datos se actualizaron/);

    await boton(zona, 'Cerrar sesión').click();
    await page.locator('ion-alert button', { hasText: 'Salir' }).click();
    await expect(page).toHaveURL(/\/login/);
  });

  await test.step('10. Login: contraseña incorrecta y luego correcta', async () => {
    const zona = page.locator('app-login');
    await input(zona, 'correo').fill(estudiante.correo);
    await input(zona, 'password').fill('Incorrecta1');
    await boton(zona, 'Entrar').click();
    await esperarAviso(page, /Correo o contraseña incorrectos/);

    await input(zona, 'password').fill(estudiante.password);
    await boton(zona, 'Entrar').click();
    await expect(page).toHaveURL(/\/tabs\/inicio/);
    await expect(page.locator('app-inicio .encabezado h1')).toContainText('Valeria');
  });

  await test.step('11. Eliminar cuenta (y todos sus datos)', async () => {
    await page.locator('app-inicio a.avatar').click();
    await boton(page.locator('app-perfil'), 'Eliminar mi cuenta').click();
    await page.locator('ion-alert input').fill(estudiante.password);
    await page.locator('ion-alert button', { hasText: 'Eliminar' }).click();
    await expect(page).toHaveURL(/\/login/);

    // La cuenta ya no existe
    const r = await page.request.post(`${API}/auth/login`, {
      data: { correo: estudiante.correo, password: estudiante.password },
    });
    expect(r.status()).toBe(401);
  });
});

test('Seguridad: bloqueo tras 5 intentos fallidos de inicio de sesión', async ({ page }) => {
  const correo = `e2e.bloqueo.${id}@prueba.com`;
  await page.goto('/login');
  const zona = page.locator('app-login');
  await input(zona, 'correo').fill(correo);
  await input(zona, 'password').fill('Incorrecta1');

  for (let i = 1; i <= 5; i++) {
    await boton(zona, 'Entrar').click();
    await esperarAviso(page, /incorrectos/);
    await page.locator('ion-toast').last().evaluate((t) => (t as HTMLElement & { dismiss: () => Promise<boolean> }).dismiss());
  }
  await expect(page.locator('ion-toast')).toHaveCount(0);

  await boton(zona, 'Entrar').click();
  await esperarAviso(page, /Demasiados intentos fallidos/);
});

test('Seguridad: sin sesión no se puede entrar a la app', async ({ page }) => {
  await page.goto('/tabs/inicio');
  await expect(page).toHaveURL(/\/login/);

  const r = await page.request.get(`${API}/perfil`);
  expect(r.status()).toBe(401);
});
