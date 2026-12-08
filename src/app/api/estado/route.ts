import { connection } from 'next/server';
import { NextResponse } from 'next/server';
import { tipoAlmacenamiento } from '@/lib/almacen';

export async function GET() {
  await connection();
  return NextResponse.json({
    ia: {
      configurada: Boolean(process.env.GEMINI_API_KEY),
      modelo: process.env.GEMINI_API_KEY ? (process.env.GEMINI_MODEL || 'gemini-4-hydrogen') : null,
    },
    almacenamiento: tipoAlmacenamiento(),
  });
}
