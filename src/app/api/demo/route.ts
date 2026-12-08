import { NextResponse } from 'next/server';
import { getAlmacen } from '@/lib/almacen';
import { reportesDemo } from '@/lib/demo';


export async function POST() {
  const almacen = getAlmacen();
  const cargados = await almacen.cargarDemo(reportesDemo());
  return NextResponse.json({ cargados });
}
