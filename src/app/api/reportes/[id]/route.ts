import { NextRequest, NextResponse } from 'next/server';
import { getAlmacen } from '@/lib/almacen';


export async function GET(_req: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  const almacen = getAlmacen();
  const reporte = await almacen.obtener(id);
  if (!reporte) return NextResponse.json({ error: 'Reporte no encontrado.' }, { status: 404 });
  return NextResponse.json({ reporte });
}

export async function PATCH(req: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  let cuerpo: { estado?: string };
  try {
    cuerpo = await req.json();
  } catch {
    return NextResponse.json({ error: 'Cuerpo inválido.' }, { status: 400 });
  }
  if (cuerpo.estado !== 'atendido') {
    return NextResponse.json({ error: 'Solo se puede marcar como atendido.' }, { status: 400 });
  }
  const almacen = getAlmacen();
  const reporte = await almacen.marcarAtendido(id);
  if (!reporte) return NextResponse.json({ error: 'Reporte no encontrado.' }, { status: 404 });
  return NextResponse.json({ reporte });
}
