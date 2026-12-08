const NUMEROS = ['Uno', 'Dos', 'Tres'];

export function textoParaVoz(instrucciones: string[]): string {
  const partes = instrucciones
    .slice(0, 3)
    .map((ins, i) => `${NUMEROS[i]}: ${ins.trim().replace(/\.+$/, '')}.`);
  const cuerpo = partes.length ? ` Mientras llega la ayuda: ${partes.join(' ')}` : '';
  return `Tu reporte fue enviado.${cuerpo} Mantén tu teléfono a la mano.`;
}

// Envuelve PCM crudo (24 kHz, mono, 16 bits) en una cabecera WAV de 44 bytes.
function pcmAWav(pcm: Buffer): Buffer {
  const cabecera = Buffer.alloc(44);
  const tasa = 24000;
  const bytesPorSegundo = tasa * 2;
  cabecera.write('RIFF', 0);
  cabecera.writeUInt32LE(36 + pcm.length, 4);
  cabecera.write('WAVE', 8);
  cabecera.write('fmt ', 12);
  cabecera.writeUInt32LE(16, 16);
  cabecera.writeUInt16LE(1, 20); // PCM
  cabecera.writeUInt16LE(1, 22); // mono
  cabecera.writeUInt32LE(tasa, 24);
  cabecera.writeUInt32LE(bytesPorSegundo, 28);
  cabecera.writeUInt16LE(2, 32); // block align
  cabecera.writeUInt16LE(16, 34); // bits por muestra
  cabecera.write('data', 36);
  cabecera.writeUInt32LE(pcm.length, 40);
  return Buffer.concat([cabecera, pcm]);
}

export async function sintetizarVoz(texto: string): Promise<Buffer | null> {
  if (!process.env.GEMINI_API_KEY) return null;
  try {
    const { GoogleGenAI } = await import('@google/genai');
    const ai = new GoogleGenAI({
      apiKey: process.env.GEMINI_API_KEY,
      httpOptions: { apiVersion: 'v1beta' },
    });
    const interaction = await ai.interactions.create(
      {
        model: process.env.GEMINI_TTS_MODEL || 'gemini-3.8-flash-lite-tts',
        input: [
          {
            type: 'user_input',
            content: [
              {
                type: 'text',
                text: texto,
                annotations: [
                  { type: 'speech_metadata', style: 'calmado, claro y tranquilizador, a un ritmo pausado' },
                ],
              },
            ],
          },
        ],
        response_format: { type: 'audio' },
        generation_config: { speech_config: [{ voice: 'Kore' }] },
        store: false,
      } as never,
      { timeout_ms: 20000, maxRetries: 0 },
    );
    const audio = interaction.output_audio;
    if (!audio?.data) return null;
    const buf = Buffer.from(audio.data, 'base64');
    if (audio.mime_type === 'audio/l16' || !buf.subarray(0, 4).equals(Buffer.from('RIFF'))) {
      return pcmAWav(buf);
    }
    return buf;
  } catch (e) {
    console.error('Alerta Clara: falló la síntesis de voz:', e instanceof Error ? e.message : e);
    return null;
  }
}
