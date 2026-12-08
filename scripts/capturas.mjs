// Genera capturas de Alerta Clara y una verificación E2E ligera.
// Requiere el servidor corriendo en http://localhost:3000 y Chrome instalado.
import { chromium } from 'playwright-core';
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';

const BASE = process.env.BASE_URL || 'http://localhost:3000';
const DIR = join(process.cwd(), 'docs', 'capturas');
mkdirSync(DIR, { recursive: true });

const args = ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream'];

const browser = await chromium.launch({ channel: 'chrome', headless: true, args });

// Cargar ejemplos para que el operador tenga datos
await fetch(`${BASE}/api/demo`, { method: 'POST' });

// --- Flujo ciudadano (móvil) ---
const movil = await browser.newContext({
  viewport: { width: 390, height: 844 },
  geolocation: { latitude: 19.4326, longitude: -99.1332 },
  permissions: ['geolocation', 'microphone'],
  locale: 'es-MX',
});
const pagMovil = await movil.newPage();
await pagMovil.goto(BASE, { waitUntil: 'networkidle' });
await pagMovil.waitForTimeout(1200);
await pagMovil.screenshot({ path: join(DIR, '01-ciudadano.png'), fullPage: true });
console.log('captura 01-ciudadano.png');

// grabar ~3 s
await pagMovil.getByRole('button', { name: 'Toca para grabar' }).click();
await pagMovil.waitForTimeout(3000);
await pagMovil.getByRole('button', { name: /Toca para detener|Detener/ }).click();
await pagMovil.waitForSelector('audio', { timeout: 5000 });
console.log('audio grabado y visible');

// texto + foto
await pagMovil.fill('#texto', 'Hay humo saliendo de una casa en mi calle, parece un incendio');
await pagMovil.locator('input[type="file"]').last().setInputFiles('test-fixtures/foto.jpg');
await pagMovil.waitForSelector('img[alt="Foto del reporte"]', { timeout: 5000 });

await pagMovil.getByRole('button', { name: 'Enviar reporte' }).click();
await pagMovil.waitForSelector('text=Tu reporte fue enviado', { timeout: 60000 });
// "Escuchar instrucciones": existe, responde al clic y vuelve a reposo
const btnVoz = pagMovil.getByRole('button', { name: 'Escuchar instrucciones' });
await btnVoz.waitFor({ timeout: 5000 });
await btnVoz.click();
await pagMovil.waitForTimeout(4000);
const etiqueta = await btnVoz.textContent();
console.log('botón de voz tras el clic:', etiqueta.trim());
await pagMovil.screenshot({ path: join(DIR, '02-confirmacion.png'), fullPage: true });
console.log('captura 02-confirmacion.png');
await movil.close();

// --- Panel del operador (escritorio) ---
const escritorio = await browser.newContext({ viewport: { width: 1440, height: 900 }, locale: 'es-MX' });
const pagOp = await escritorio.newPage();
await pagOp.goto(`${BASE}/operador`, { waitUntil: 'networkidle' });
await pagOp.getByRole('button', { name: 'Cargar ejemplos' }).click();
await pagOp.waitForSelector('text=Revisión humana', { timeout: 10000 });
await pagOp.waitForTimeout(1500); // mapa y orden
await pagOp.screenshot({ path: join(DIR, '03-operador.png') });
console.log('captura 03-operador.png');

// detalle del primer reporte
await pagOp.locator('section[aria-label="Lista de reportes"] button').first().click();
await pagOp.waitForSelector('text=Datos clave', { timeout: 8000 });
await pagOp.waitForTimeout(500);
await pagOp.screenshot({ path: join(DIR, '04-detalle.png') });
console.log('captura 04-detalle.png');

// marcar atendido
await pagOp.getByRole('button', { name: 'Marcar como atendido' }).click();
await pagOp.waitForSelector('text=Atendido', { timeout: 5000 });
console.log('marcar atendido: ok');

// un reporte nuevo por API debe aparecer solo (sondeo cada 4 s)
const form = new FormData();
form.set('texto', 'Pelea en la calle, hay una persona con cuchillo');
await fetch(`${BASE}/api/reportes`, { method: 'POST', body: form });
await pagOp.waitForSelector('text=Pelea en la calle', { timeout: 8000 });
console.log('sondeo: el reporte nuevo apareció sin recargar');

await escritorio.close();
await browser.close();
console.log('E2E completo');
