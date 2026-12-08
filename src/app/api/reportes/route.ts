import { NextRequest, NextResponse } from 'next/server';
import { getAlmacen } from '@/lib/almacen';
import { analizarConIA, normalizarMimeAudio, normalizarMimeImagen } from '@/lib/ia/gemini';
import { geocodificarDireccion, geocodificarInverso } from '@/lib/geocodificar';
import type { Reporte, Ubicacion } from '@/lib/tipos';

export const maxDuration = 60;

const MAX_AUDIO = 3 * 1024 * 1024;
const MAX_FOTO = 3.5 * 1024 * 1024;

function folio(): string {
  const c = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
  let f = '';
  for (let i = 0; i < 4; i++) f += c[Math.floor(Math.random() * c.length)];
  return `AC-${f}`;
}

function numero(v: FormDataEntryValue | null): number | null {
  if (typeof v !== 'string' || v.trim() === '') return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
}

export async function GET() {
  const almacen = getAlmacen();
  const reportes = await almacen.listar();
  return NextResponse.json({ reportes, actualizadoEn: new Date().toISOString() });
}

export async function DELETE() {
  const almacen = getAlmacen();
  await almacen.limpiar();
  return NextResponse.json({ ok: true });
}

export async function POST(req: NextRequest) {
  let form: FormData;
  try {
    form = await req.formData();
  } catch {
    return NextResponse.json({ error: 'No pudimos leer tu reporte. Intenta de nuevo.' }, { status: 400 });
  }

  const textoRaw = form.get('texto');
  const texto = typeof textoRaw === 'string' && textoRaw.trim() ? textoRaw.trim().slice(0, 2000) : null;

  const audioFile = form.get('audio');
  const fotoFile = form.get('foto');

  let audio: { base64: string; mime: string } | null = null;
  let foto: { base64: string; mime: string } | null = null;

  if (audioFile instanceof File && audioFile.size > 0) {
    if (audioFile.size > MAX_AUDIO) {
      return NextResponse.json({ error: 'El audio es muy pesado. Graba uno más corto (máximo 3 MB).' }, { status: 413 });
    }
    const mime = normalizarMimeAudio(audioFile.type);
    if (!mime) {
      return NextResponse.json({ error: 'El formato de audio no es compatible.' }, { status: 400 });
    }
    const buf = Buffer.from(await audioFile.arrayBuffer());
    audio = { base64: buf.toString('base64'), mime };
  }

  if (fotoFile instanceof File && fotoFile.size > 0) {
    if (fotoFile.size > MAX_FOTO) {
      return NextResponse.json({ error: 'La foto es muy pesada (máximo 3.5 MB).' }, { status: 413 });
    }
    const mime = normalizarMimeImagen(fotoFile.type);
    if (!mime) {
      return NextResponse.json({ error: 'La foto debe ser una imagen (JPG, PNG, WebP o HEIC).' }, { status: 400 });
    }
    const buf = Buffer.from(await fotoFile.arrayBuffer());
    foto = { base64: buf.toString('base64'), mime };
  }

  if (!texto && !audio && !foto) {
    return NextResponse.json({ error: 'Envía al menos un audio, una foto o una descripción de lo que pasa.' }, { status: 400 });
  }

  let lat = numero(form.get('lat'));
  let lng = numero(form.get('lng'));
  const precisionM = numero(form.get('precision'));
  let direccion = (() => {
    const d = form.get('direccion');
    return typeof d === 'string' && d.trim() ? d.trim().slice(0, 300) : null;
  })();

  const tareaIA = analizarConIA({
    texto,
    audio,
    foto,
    direccion,
    lat,
    lng,
    precisionM,
  });

  const tareaGeo = (async () => {
    if (lat === null || lng === null) {
      if (direccion) {
        const g = await geocodificarDireccion(direccion);
        if (g) {
          lat = g.lat;
          lng = g.lng;
          return 'geocodificada' as const;
        }
      }
      return direccion ? ('manual' as const) : ('ninguna' as const);
    }
    if (!direccion) {
      const d = await geocodificarInverso(lat, lng);
      if (d) direccion = d;
    }
    return 'gps' as const;
  })();

  const [analisis, fuenteUbicacion] = await Promise.all([tareaIA, tareaGeo]);

  const ubicacion: Ubicacion = { lat, lng, precisionM, direccion, fuente: fuenteUbicacion };

  const reporte: Reporte = {
    id: crypto.randomUUID(),
    folio: folio(),
    creadoEn: new Date().toISOString(),
    estado: 'pendiente',
    atendidoEn: null,
    ubicacion,
    texto,
    foto: foto ? `data:${foto.mime};base64,${foto.base64}` : null,
    audio: audio ? `data:${audio.mime};base64,${audio.base64}` : null,
    analisis,
    esDemo: false,
  };

  const almacen = getAlmacen();
  await almacen.crear(reporte);

  return NextResponse.json(
    {
      id: reporte.id,
      folio: reporte.folio,
      creadoEn: reporte.creadoEn,
      tipo: analisis.tipo,
      instrucciones: analisis.instrucciones,
      requiereRevisionHumana: analisis.requiereRevisionHumana,
      origen: analisis.origen,
    },
    { status: 201 },
  );
}
