import { NextRequest, NextResponse } from 'next/server';
import { getAlmacen } from '@/lib/almacen';
import { sintetizarVoz, textoParaVoz } from '@/lib/ia/voz';

export const maxDuration = 30;

export async function POST(req: NextRequest) {
  let cuerpo: { id?: string };
  try {
    cuerpo = await req.json();
  } catch {
    return NextResponse.json({ error: 'Cuerpo inválido.' }, { status: 400 });
  }
  if (typeof cuerpo.id !== 'string' || !cuerpo.id) {
    return NextResponse.json({ error: 'Falta el id del reporte.' }, { status: 400 });
  }
  const almacen = getAlmacen();
  const reporte = await almacen.obtener(cuerpo.id);
  if (!reporte) return NextResponse.json({ error: 'Reporte no encontrado.' }, { status: 404 });

  const audio = await sintetizarVoz(textoParaVoz(reporte.analisis.instrucciones));
  if (!audio) return NextResponse.json({ error: 'Voz no disponible' }, { status: 503 });

  return new Response(new Uint8Array(audio), {
    headers: { 'Content-Type': 'audio/wav', 'Cache-Control': 'no-store' },
  });
}
