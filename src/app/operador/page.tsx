'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import dynamic from 'next/dynamic';
import {
  Radio, RefreshCw, Sparkles, Trash2, AlertTriangle, CheckCheck,
  Camera, Mic, ArrowLeft, Clock, MapPin, Bot,
} from 'lucide-react';
import type { Reporte, ReporteResumen } from '@/lib/tipos';

const Mapa = dynamic(() => import('./mapa'), { ssr: false });

const ETIQUETA_TIPO: Record<string, string> = {
  incendio: 'Incendio',
  'médica': 'Emergencia médica',
  choque: 'Choque',
  robo: 'Robo',
  violencia: 'Violencia',
  otro: 'Otro',
};

const COLOR_URGENCIA: Record<string, string> = {
  alta: 'bg-red-600 text-white',
  media: 'bg-yellow-400 text-zinc-900',
  baja: 'bg-green-600 text-white',
};

const COLOR_BORDE: Record<string, string> = {
  alta: 'border-red-600',
  media: 'border-yellow-400',
  baja: 'border-green-600',
};

function haceMinutos(iso: string): string {
  const min = Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 60000));
  if (min < 1) return 'hace un momento';
  if (min === 1) return 'hace 1 min';
  if (min < 60) return `hace ${min} min`;
  const h = Math.floor(min / 60);
  return `hace ${h} h`;
}

function horaCDMX(iso: string): string {
  return new Intl.DateTimeFormat('es-MX', {
    timeZone: 'America/Mexico_City',
    hour: '2-digit',
    minute: '2-digit',
  }).format(new Date(iso));
}

function valorDato(v: boolean | number | null): string {
  if (v === null) return 'Sin datos';
  if (typeof v === 'boolean') return v ? 'Sí' : 'No';
  return String(v);
}

export default function Operador() {
  const [reportes, setReportes] = useState<ReporteResumen[]>([]);
  const [seleccionado, setSeleccionado] = useState<string | null>(null);
  const [detalle, setDetalle] = useState<Reporte | null>(null);
  const [estadoIA, setEstadoIA] = useState<{ configurada: boolean; modelo: string | null } | null>(null);
  const [cargandoDemo, setCargandoDemo] = useState(false);
  const [segundos, setSegundos] = useState(0);
  const ocupadoRef = useRef(false);

  const cargar = useCallback(async () => {
    if (ocupadoRef.current) return;
    ocupadoRef.current = true;
    try {
      const res = await fetch('/api/reportes', { cache: 'no-store' });
      if (!res.ok) return;
      const datos = await res.json();
      setReportes(datos.reportes ?? []);
      setSegundos(0);
    } catch {
      /* el siguiente ciclo reintenta */
    } finally {
      ocupadoRef.current = false;
    }
  }, []);

  useEffect(() => {
    const primero = setTimeout(cargar, 0);
    fetch('/api/estado').then((r) => r.json()).then((d) => setEstadoIA(d.ia ?? null)).catch(() => {});
    const t = setInterval(cargar, 4000);
    const reloj = setInterval(() => setSegundos((s) => s + 1), 1000);
    return () => { clearTimeout(primero); clearInterval(t); clearInterval(reloj); };
  }, [cargar]);

  const verDetalle = useCallback(async (id: string) => {
    setSeleccionado(id);
    try {
      const res = await fetch(`/api/reportes/${id}`, { cache: 'no-store' });
      if (res.ok) {
        const datos = await res.json();
        setDetalle(datos.reporte);
      }
    } catch {
      /* reintenta al volver a elegir */
    }
  }, []);

  const cargarEjemplos = async () => {
    setCargandoDemo(true);
    try {
      await fetch('/api/demo', { method: 'POST' });
      await cargar();
    } finally {
      setCargandoDemo(false);
    }
  };

  const limpiar = async () => {
    if (!window.confirm('¿Borrar todos los reportes del panel?')) return;
    await fetch('/api/reportes', { method: 'DELETE' });
    setSeleccionado(null);
    setDetalle(null);
    await cargar();
  };

  const marcarAtendido = async (id: string) => {
    setDetalle((d) => d && d.id === id ? { ...d, estado: 'atendido', atendidoEn: new Date().toISOString() } : d);
    setReportes((rs) => rs.map((r) => r.id === id ? { ...r, estado: 'atendido' as const, atendidoEn: new Date().toISOString() } : r));
    await fetch(`/api/reportes/${id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ estado: 'atendido' }),
    }).catch(() => cargar());
  };

  const pendientes = reportes.filter((r) => r.estado === 'pendiente');
  const conteo = {
    alta: pendientes.filter((r) => r.analisis.urgencia === 'alta').length,
    media: pendientes.filter((r) => r.analisis.urgencia === 'media').length,
    baja: pendientes.filter((r) => r.analisis.urgencia === 'baja').length,
  };

  return (
    <main className="flex-1 flex flex-col min-h-0">
      <header className="bg-zinc-900 text-white px-4 py-3 flex flex-wrap items-center gap-x-4 gap-y-2">
        <h1 className="text-xl font-extrabold">Panel del operador</h1>
        <div className="flex items-center gap-2 text-sm font-bold">
          <span className="px-2 py-1 rounded bg-red-600">Alta: {conteo.alta}</span>
          <span className="px-2 py-1 rounded bg-yellow-400 text-zinc-900">Media: {conteo.media}</span>
          <span className="px-2 py-1 rounded bg-green-600">Baja: {conteo.baja}</span>
        </div>
        <div className="flex items-center gap-3 ml-auto text-sm">
          <span className="flex items-center gap-1" title="Estado de la IA">
            <Bot className="w-4 h-4" aria-hidden />
            {estadoIA === null ? 'IA: …' : estadoIA.configurada ? `IA: Gemini activa (${estadoIA.modelo})` : 'IA: modo respaldo'}
          </span>
          <span className="flex items-center gap-1 text-zinc-300" aria-live="polite">
            <Radio className="w-4 h-4 text-green-400" aria-hidden />
            En vivo · actualizado hace {segundos} s
          </span>
          <button
            onClick={cargarEjemplos}
            disabled={cargandoDemo}
            className="flex items-center gap-1 px-3 py-2 rounded-lg bg-zinc-700 hover:bg-zinc-600 font-semibold disabled:opacity-50"
          >
            {cargandoDemo ? <RefreshCw className="w-4 h-4 animate-spin" aria-hidden /> : <Sparkles className="w-4 h-4" aria-hidden />}
            Cargar ejemplos
          </button>
          <button
            onClick={limpiar}
            className="flex items-center gap-1 px-3 py-2 rounded-lg bg-red-800 hover:bg-red-700 font-semibold"
          >
            <Trash2 className="w-4 h-4" aria-hidden /> Limpiar
          </button>
          <Link href="/" className="flex items-center gap-1 px-3 py-2 rounded-lg bg-zinc-700 hover:bg-zinc-600 font-semibold">
            <ArrowLeft className="w-4 h-4" aria-hidden /> App ciudadana
          </Link>
        </div>
      </header>

      <div className="flex-1 flex flex-col lg:flex-row min-h-0">
        {/* Lista */}
        <section className="lg:w-2/5 overflow-y-auto p-3 space-y-3" aria-label="Lista de reportes">
          {reportes.length === 0 && (
            <p className="text-center text-zinc-500 py-10">Sin reportes. Pulsa «Cargar ejemplos» para ver la demo.</p>
          )}
          {reportes.map((r) => (
            <button
              key={r.id}
              onClick={() => verDetalle(r.id)}
              className={`w-full text-left rounded-2xl border-2 p-3 bg-white shadow-sm hover:shadow-md transition ${COLOR_BORDE[r.analisis.urgencia]} ${
                r.estado === 'atendido' ? 'opacity-55' : ''
              } ${seleccionado === r.id ? 'ring-4 ring-blue-300' : ''}`}
            >
              <div className="flex items-center gap-2 mb-1">
                <span className={`px-2 py-0.5 rounded text-xs font-extrabold uppercase ${COLOR_URGENCIA[r.analisis.urgencia]}`}>
                  {r.analisis.urgencia}
                </span>
                <span className="font-bold">{ETIQUETA_TIPO[r.analisis.tipo] ?? r.analisis.tipo}</span>
                <span className="ml-auto font-mono text-xs text-zinc-500">{r.folio}</span>
              </div>
              <p className="text-xs text-zinc-500 mb-1 flex items-center gap-1">
                <Clock className="w-3 h-3" aria-hidden />
                {horaCDMX(r.creadoEn)} · {haceMinutos(r.creadoEn)}
              </p>
              <p className="text-sm text-zinc-800 line-clamp-2">{r.analisis.resumen}</p>
              <div className="flex flex-wrap gap-1 mt-2 text-xs">
                {r.analisis.requiereRevisionHumana && (
                  <span className="px-2 py-0.5 rounded bg-amber-200 text-amber-900 font-semibold">Revisión humana</span>
                )}
                {r.analisis.origen === 'respaldo' && (
                  <span className="px-2 py-0.5 rounded bg-zinc-200 text-zinc-700 font-semibold">Sin IA (respaldo)</span>
                )}
                {r.esDemo && <span className="px-2 py-0.5 rounded bg-blue-100 text-blue-800 font-semibold">Ejemplo</span>}
                {r.estado === 'atendido' && (
                  <span className="px-2 py-0.5 rounded bg-zinc-700 text-white font-semibold">Atendido</span>
                )}
                {r.tieneFoto && <Camera className="w-4 h-4 text-zinc-500" aria-label="Tiene foto" />}
                {r.tieneAudio && <Mic className="w-4 h-4 text-zinc-500" aria-label="Tiene audio" />}
              </div>
            </button>
          ))}
        </section>

        {/* Mapa + detalle */}
        <section className="flex-1 flex flex-col min-h-0 border-t-2 lg:border-t-0 lg:border-l-2 border-zinc-200">
          <div className="h-64 lg:h-1/2 relative isolate">
            <Mapa reportes={reportes} seleccionado={seleccionado} alSeleccionar={verDetalle} />
          </div>
          <div className="flex-1 overflow-y-auto p-4 bg-zinc-50">
            {!detalle ? (
              <p className="text-center text-zinc-500 py-8">Selecciona un reporte para ver el detalle.</p>
            ) : (
              <article className="bg-white rounded-2xl border-2 border-zinc-200 p-4 max-w-3xl">
                <div className="flex flex-wrap items-center gap-2 mb-2">
                  <h2 className="text-xl font-extrabold">{ETIQUETA_TIPO[detalle.analisis.tipo] ?? detalle.analisis.tipo}</h2>
                  <span className={`px-2 py-0.5 rounded text-xs font-extrabold uppercase ${COLOR_URGENCIA[detalle.analisis.urgencia]}`}>
                    {detalle.analisis.urgencia}
                  </span>
                  <span className="font-mono text-sm text-zinc-500">{detalle.folio}</span>
                  <span className="text-xs text-zinc-500 ml-auto">{horaCDMX(detalle.creadoEn)} · {haceMinutos(detalle.creadoEn)}</span>
                </div>
                <p className="text-sm text-zinc-600 mb-3">Urgencia: {detalle.analisis.razonUrgencia}</p>

                {detalle.analisis.requiereRevisionHumana && (
                  <p className="flex items-center gap-2 bg-amber-100 border border-amber-300 text-amber-900 rounded-xl px-3 py-2 mb-3 font-semibold" role="alert">
                    <AlertTriangle className="w-5 h-5 flex-none" aria-hidden /> Este reporte requiere revisión humana.
                  </p>
                )}

                <p className="text-base mb-4">{detalle.analisis.resumen}</p>

                <h3 className="font-bold text-sm uppercase text-zinc-500 mb-1">Datos clave</h3>
                <ul className="grid grid-cols-2 gap-x-4 gap-y-1 text-sm mb-1">
                  <li>Personas heridas: <b>{valorDato(detalle.analisis.datosClave.personasHeridas)}</b></li>
                  <li>Armas: <b>{valorDato(detalle.analisis.datosClave.armas)}</b></li>
                  <li>Fuego: <b>{valorDato(detalle.analisis.datosClave.fuego)}</b></li>
                  <li>Involucrados: <b>{valorDato(detalle.analisis.datosClave.involucrados)}</b></li>
                </ul>
                {detalle.analisis.datosClave.otros.length > 0 && (
                  <ul className="list-disc pl-5 text-sm mb-4">
                    {detalle.analisis.datosClave.otros.map((o, i) => <li key={i}>{o}</li>)}
                  </ul>
                )}

                <h3 className="font-bold text-sm uppercase text-zinc-500 mb-1 flex items-center gap-1">
                  <MapPin className="w-4 h-4" aria-hidden /> Ubicación
                </h3>
                <p className="text-sm mb-1">{detalle.ubicacion.direccion ?? 'Sin dirección'}</p>
                {detalle.ubicacion.lat !== null && detalle.ubicacion.lng !== null && (
                  <a
                    className="text-sm text-blue-700 underline"
                    href={`https://www.openstreetmap.org/?mlat=${detalle.ubicacion.lat}&mlon=${detalle.ubicacion.lng}#map=17/${detalle.ubicacion.lat}/${detalle.ubicacion.lng}`}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    {detalle.ubicacion.lat.toFixed(5)}, {detalle.ubicacion.lng.toFixed(5)}
                    {detalle.ubicacion.precisionM !== null ? ` (±${detalle.ubicacion.precisionM} m)` : ''} — ver en OpenStreetMap
                  </a>
                )}

                <h3 className="font-bold text-sm uppercase text-zinc-500 mt-4 mb-1">Indicaciones dadas al ciudadano</h3>
                <ol className="list-decimal pl-5 text-sm space-y-1">
                  {detalle.analisis.instrucciones.map((ins, i) => <li key={i}>{ins}</li>)}
                </ol>

                <h3 className="font-bold text-sm uppercase text-zinc-500 mt-4 mb-1">Lo que envió el ciudadano</h3>
                {detalle.texto && <p className="text-sm bg-zinc-100 rounded-xl p-3 mb-2">{detalle.texto}</p>}
                {detalle.analisis.transcripcion && (
                  <p className="text-sm bg-zinc-100 rounded-xl p-3 mb-2">
                    <span className="font-semibold">Transcripción del audio:</span> {detalle.analisis.transcripcion}
                  </p>
                )}
                {detalle.audio && <audio controls src={detalle.audio} className="w-full mb-2" />}
                {detalle.foto && (
                  <>
                    {detalle.analisis.descripcionFoto && (
                      <p className="text-sm bg-zinc-100 rounded-xl p-3 mb-2">
                        <span className="font-semibold">En la foto se ve:</span> {detalle.analisis.descripcionFoto}
                      </p>
                    )}
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={detalle.foto} alt="Foto enviada por el ciudadano" className="rounded-xl max-h-64 object-cover mb-2" />
                  </>
                )}

                {detalle.estado === 'pendiente' ? (
                  <button
                    onClick={() => marcarAtendido(detalle.id)}
                    className="mt-4 flex items-center gap-2 px-5 py-3 rounded-xl bg-green-700 text-white font-bold hover:bg-green-800"
                  >
                    <CheckCheck className="w-5 h-5" aria-hidden /> Marcar como atendido
                  </button>
                ) : (
                  <p className="mt-4 text-green-800 font-bold flex items-center gap-2">
                    <CheckCheck className="w-5 h-5" aria-hidden /> Atendido
                    {detalle.atendidoEn ? ` · ${horaCDMX(detalle.atendidoEn)}` : ''}
                  </p>
                )}
              </article>
            )}
          </div>
        </section>
      </div>
    </main>
  );
}
