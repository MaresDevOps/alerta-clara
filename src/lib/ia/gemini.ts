import { GoogleGenAI } from '@google/genai';
import type { AnalisisIA } from '../tipos';
import { SYSTEM_PROMPT, SCHEMA, textoUsuario } from './prompt';
import { normalizarAnalisis } from './normalizar';
import { analizarRespaldo } from './respaldo';

const MODELO_PRINCIPAL = () => process.env.GEMINI_MODEL || 'gemini-4-hydrogen';
const MODELO_RESPALDO = () => process.env.GEMINI_MODEL_RESPALDO || 'gemini-3.5-flash-lite';

export const MIME_AUDIO: Record<string, string> = {
  'audio/webm': 'audio/webm',
  'audio/ogg': 'audio/ogg',
  'audio/m4a': 'audio/m4a',
  'audio/mp4': 'audio/m4a',
  'audio/x-m4a': 'audio/m4a',
  'audio/aac': 'audio/aac',
  'audio/mp3': 'audio/mp3',
  'audio/mpeg': 'audio/mpeg',
  'audio/wav': 'audio/wav',
  'audio/x-wav': 'audio/wav',
  'audio/flac': 'audio/flac',
  'audio/opus': 'audio/opus',
  'video/webm': 'audio/webm',
};

export const MIME_IMAGEN = new Set(['image/jpeg', 'image/png', 'image/webp', 'image/heic', 'image/heif']);

export function normalizarMimeAudio(mime: string | null | undefined): string | null {
  if (!mime) return null;
  const base = mime.split(';')[0].trim().toLowerCase();
  return MIME_AUDIO[base] ?? null;
}

export function normalizarMimeImagen(mime: string | null | undefined): string | null {
  if (!mime) return null;
  const base = mime.split(';')[0].trim().toLowerCase();
  return MIME_IMAGEN.has(base) ? base : null;
}

export interface EntradaAnalisis {
  texto: string | null;
  audio: { base64: string; mime: string } | null;
  foto: { base64: string; mime: string } | null;
  direccion: string | null;
  lat: number | null;
  lng: number | null;
  precisionM: number | null;
}

function construirEntrada(e: EntradaAnalisis) {
  const input: Array<Record<string, unknown>> = [
    {
      type: 'text',
      text: textoUsuario({
        texto: e.texto,
        hayAudio: e.audio !== null,
        hayFoto: e.foto !== null,
        direccion: e.direccion,
        lat: e.lat,
        lng: e.lng,
        precisionM: e.precisionM,
      }),
    },
  ];
  if (e.audio) input.push({ type: 'audio', data: e.audio.base64, mime_type: e.audio.mime });
  if (e.foto) input.push({ type: 'image', data: e.foto.base64, mime_type: e.foto.mime });
  return input;
}

async function llamar(modelo: string, entrada: EntradaAnalisis, timeoutMs: number): Promise<Record<string, unknown>> {
  const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY as string });
  const interaction = await ai.interactions.create(
    {
      model: modelo,
      system_instruction: SYSTEM_PROMPT,
      input: construirEntrada(entrada) as never,
      response_format: { type: 'text', mime_type: 'application/json', schema: SCHEMA },
      generation_config: { thinking_level: 'low' },
      store: false,
    },
    { timeout_ms: timeoutMs, maxRetries: 0 },
  );
  const texto = interaction.output_text;
  if (!texto) throw new Error('Gemini devolvió una respuesta vacía');
  return JSON.parse(texto) as Record<string, unknown>;
}

export async function analizarConIA(entrada: EntradaAnalisis): Promise<AnalisisIA> {
  const ctx = { hayAudio: entrada.audio !== null, hayFoto: entrada.foto !== null };
  if (!process.env.GEMINI_API_KEY) {
    return analizarRespaldo(entrada.texto, ctx);
  }
  const principal = MODELO_PRINCIPAL();
  try {
    const raw = await llamar(principal, entrada, 25000);
    return normalizarAnalisis(raw, { ...ctx, origen: 'gemini', modelo: principal });
  } catch (e1) {
    console.error('Alerta Clara: falló el modelo principal:', e1 instanceof Error ? e1.message : e1);
    const respaldo = MODELO_RESPALDO();
    try {
      const raw = await llamar(respaldo, entrada, 15000);
      return normalizarAnalisis(raw, { ...ctx, origen: 'gemini', modelo: respaldo });
    } catch (e2) {
      console.error('Alerta Clara: falló el modelo de respaldo:', e2 instanceof Error ? e2.message : e2);
      return analizarRespaldo(entrada.texto, ctx);
    }
  }
}
