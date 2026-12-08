'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import {
  Mic, Square, Trash2, RotateCcw, Camera, ImagePlus, MapPin, RefreshCw,
  Send, CheckCircle2, AlertTriangle, Loader2, LayoutDashboard, X, Volume2,
} from 'lucide-react';
import { textoParaVoz } from '@/lib/ia/voz';

type EstadoUbicacion = 'buscando' | 'detectada' | 'no-disponible';

interface Confirmacion {
  id: string;
  folio: string;
  instrucciones: string[];
  requiereRevisionHumana: boolean;
}

type EstadoVoz = 'inactiva' | 'cargando' | 'sonando';

const MIMES_AUDIO = ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4', 'audio/ogg;codecs=opus'];

function elegirMimeAudio(): string | undefined {
  if (typeof MediaRecorder === 'undefined') return undefined;
  return MIMES_AUDIO.find((m) => MediaRecorder.isTypeSupported(m));
}

async function comprimirFoto(archivo: File): Promise<File> {
  try {
    const bitmap = await createImageBitmap(archivo, { imageOrientation: 'from-image' });
    const escala = Math.min(1, 1280 / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(bitmap.width * escala);
    canvas.height = Math.round(bitmap.height * escala);
    const ctx = canvas.getContext('2d');
    if (!ctx) return archivo;
    ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    bitmap.close();
    const blob = await new Promise<Blob | null>((res) => canvas.toBlob(res, 'image/jpeg', 0.75));
    if (!blob) return archivo;
    return new File([blob], 'foto.jpg', { type: 'image/jpeg' });
  } catch {
    return archivo;
  }
}

export default function Ciudadano() {
  const [grabando, setGrabando] = useState(false);
  const [segundos, setSegundos] = useState(0);
  const [audioBlob, setAudioBlob] = useState<Blob | null>(null);
  const [audioUrl, setAudioUrl] = useState<string | null>(null);
  const [errorMic, setErrorMic] = useState<string | null>(null);
  const [foto, setFoto] = useState<File | null>(null);
  const [fotoUrl, setFotoUrl] = useState<string | null>(null);
  const [texto, setTexto] = useState('');
  const [direccion, setDireccion] = useState('');
  const [estadoUbicacion, setEstadoUbicacion] = useState<EstadoUbicacion>('buscando');
  const [coords, setCoords] = useState<{ lat: number; lng: number; precision: number } | null>(null);
  const [enviando, setEnviando] = useState(false);
  const [errorEnvio, setErrorEnvio] = useState<string | null>(null);
  const [confirmacion, setConfirmacion] = useState<Confirmacion | null>(null);
  const [estadoVoz, setEstadoVoz] = useState<EstadoVoz>('inactiva');
  const vozUrlRef = useRef<string | null>(null);
  const vozAudioRef = useRef<HTMLAudioElement | null>(null);

  const recorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const inicioGrabacionRef = useRef(0);
  const inputCamaraRef = useRef<HTMLInputElement>(null);
  const inputSubirRef = useRef<HTMLInputElement>(null);

  const pedirUbicacion = useCallback(() => {
    if (!('geolocation' in navigator)) {
      setEstadoUbicacion('no-disponible');
      return;
    }
    setEstadoUbicacion('buscando');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setCoords({ lat: pos.coords.latitude, lng: pos.coords.longitude, precision: Math.round(pos.coords.accuracy) });
        setEstadoUbicacion('detectada');
      },
      () => setEstadoUbicacion('no-disponible'),
      { enableHighAccuracy: true, timeout: 10000 },
    );
  }, []);

  useEffect(() => {
    const t = setTimeout(pedirUbicacion, 0);
    return () => clearTimeout(t);
  }, [pedirUbicacion]);

  useEffect(() => {
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
      recorderRef.current?.stop();
      streamRef.current?.getTracks().forEach((t) => t.stop());
    };
  }, []);

  const detenerGrabacion = useCallback(() => {
    if (timerRef.current) clearInterval(timerRef.current);
    timerRef.current = null;
    recorderRef.current?.stop();
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    recorderRef.current = null;
    setGrabando(false);
  }, []);

  const iniciarGrabacion = async () => {
    if (recorderRef.current) return;
    setErrorMic(null);
    // Limpia el audio anterior para que se vea el estado de grabación.
    setAudioUrl((old) => { if (old) URL.revokeObjectURL(old); return null; });
    setAudioBlob(null);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mime = elegirMimeAudio();
      const recorder = new MediaRecorder(stream, mime ? { mimeType: mime } : undefined);
      const partes: Blob[] = [];
      recorder.ondataavailable = (e) => { if (e.data.size > 0) partes.push(e.data); };
      recorder.onstop = () => {
        const blob = new Blob(partes, { type: recorder.mimeType || 'audio/webm' });
        setAudioBlob(blob);
        setAudioUrl((old) => { if (old) URL.revokeObjectURL(old); return URL.createObjectURL(blob); });
      };
      streamRef.current = stream;
      recorderRef.current = recorder;
      recorder.start();
      inicioGrabacionRef.current = Date.now();
      setSegundos(0);
      setGrabando(true);
      timerRef.current = setInterval(() => {
        const transcurridos = Math.floor((Date.now() - inicioGrabacionRef.current) / 1000);
        setSegundos(Math.min(transcurridos, 60));
        if (transcurridos >= 60) detenerGrabacion();
      }, 500);
    } catch {
      setErrorMic('No pudimos acceder al micrófono. Revisa los permisos o escribe tu reporte.');
    }
  };

  const eliminarAudio = () => {
    if (audioUrl) URL.revokeObjectURL(audioUrl);
    setAudioBlob(null);
    setAudioUrl(null);
  };

  const seleccionarFoto = async (archivo: File | null) => {
    if (!archivo) return;
    const comprimida = await comprimirFoto(archivo);
    setFoto(comprimida);
    setFotoUrl((old) => { if (old) URL.revokeObjectURL(old); return URL.createObjectURL(comprimida); });
  };

  const quitarFoto = () => {
    if (fotoUrl) URL.revokeObjectURL(fotoUrl);
    setFoto(null);
    setFotoUrl(null);
  };

  const puedeEnviar = Boolean(audioBlob || foto || texto.trim()) && !enviando;

  const enviar = async () => {
    if (!puedeEnviar) return;
    setEnviando(true);
    setErrorEnvio(null);
    try {
      const form = new FormData();
      if (texto.trim()) form.set('texto', texto.trim());
      if (audioBlob) form.set('audio', new File([audioBlob], 'audio.webm', { type: audioBlob.type }));
      if (foto) form.set('foto', foto);
      if (coords) {
        form.set('lat', String(coords.lat));
        form.set('lng', String(coords.lng));
        form.set('precision', String(coords.precision));
      }
      if (direccion.trim()) form.set('direccion', direccion.trim());
      const res = await fetch('/api/reportes', { method: 'POST', body: form });
      const datos = await res.json().catch(() => ({}));
      if (!res.ok) {
        setErrorEnvio(datos.error || 'No pudimos enviar tu reporte. Intenta de nuevo.');
        return;
      }
      setConfirmacion({
        id: datos.id,
        folio: datos.folio,
        instrucciones: datos.instrucciones ?? [],
        requiereRevisionHumana: Boolean(datos.requiereRevisionHumana),
      });
    } catch {
      setErrorEnvio('Sin conexión. Tu reporte sigue aquí, intenta enviarlo de nuevo.');
    } finally {
      setEnviando(false);
    }
  };

  const detenerVoz = useCallback(() => {
    vozAudioRef.current?.pause();
    vozAudioRef.current = null;
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    setEstadoVoz('inactiva');
  }, []);

  const liberarVoz = useCallback(() => {
    detenerVoz();
    if (vozUrlRef.current) {
      URL.revokeObjectURL(vozUrlRef.current);
      vozUrlRef.current = null;
    }
  }, [detenerVoz]);

  const escuchar = useCallback(async () => {
    if (!confirmacion) return;
    if (estadoVoz === 'sonando') {
      detenerVoz();
      return;
    }
    if (estadoVoz === 'cargando') return;

    const reproducir = (url: string) => {
      const el = new Audio(url);
      vozAudioRef.current = el;
      el.onended = () => { vozAudioRef.current = null; setEstadoVoz('inactiva'); };
      el.onerror = () => { vozAudioRef.current = null; setEstadoVoz('inactiva'); };
      setEstadoVoz('sonando');
      void el.play().catch(() => setEstadoVoz('inactiva'));
    };

    const hablarLocal = () => {
      if (!('speechSynthesis' in window)) { setEstadoVoz('inactiva'); return; }
      const u = new SpeechSynthesisUtterance(textoParaVoz(confirmacion.instrucciones));
      u.lang = 'es-MX';
      u.rate = 0.95;
      u.onend = () => setEstadoVoz('inactiva');
      u.onerror = () => setEstadoVoz('inactiva');
      setEstadoVoz('sonando');
      window.speechSynthesis.speak(u);
    };

    if (vozUrlRef.current) {
      reproducir(vozUrlRef.current);
      return;
    }
    setEstadoVoz('cargando');
    try {
      const res = await fetch('/api/voz', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: confirmacion.id }),
      });
      if (!res.ok) {
        hablarLocal();
        return;
      }
      const blob = await res.blob();
      vozUrlRef.current = URL.createObjectURL(blob);
      reproducir(vozUrlRef.current);
    } catch {
      hablarLocal();
    }
  }, [confirmacion, estadoVoz, detenerVoz]);

  useEffect(() => {
    return () => {
      vozAudioRef.current?.pause();
      if (vozUrlRef.current) URL.revokeObjectURL(vozUrlRef.current);
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, []);

  const reiniciar = () => {
    liberarVoz();
    eliminarAudio();
    quitarFoto();
    setTexto('');
    setDireccion('');
    setConfirmacion(null);
    setErrorEnvio(null);
    pedirUbicacion();
  };

  const mmss = `${String(Math.floor(segundos / 60)).padStart(2, '0')}:${String(segundos % 60).padStart(2, '0')}`;

  if (confirmacion) {
    return (
      <main className="flex-1 flex flex-col items-center px-4 py-8 max-w-lg mx-auto w-full">
        <CheckCircle2 className="w-20 h-20 text-green-600 mb-4" aria-hidden />
        <h1 className="text-3xl font-bold text-center mb-2">Tu reporte fue enviado</h1>
        <p className="text-lg text-zinc-700 mb-6">Folio: <span className="font-mono font-bold">{confirmacion.folio}</span></p>
        <div className="w-full bg-white border-2 border-zinc-200 rounded-2xl p-5 mb-4">
          <h2 className="text-xl font-bold mb-3">Mientras llega la ayuda:</h2>
          <ol className="space-y-3">
            {confirmacion.instrucciones.map((ins, i) => (
              <li key={i} className="flex gap-3 text-lg leading-snug">
                <span className="flex-none w-8 h-8 rounded-full bg-red-700 text-white flex items-center justify-center font-bold">{i + 1}</span>
                <span>{ins}</span>
              </li>
            ))}
          </ol>
        </div>
        <p className="text-lg font-medium mb-2">Mantén tu teléfono a la mano.</p>
        {confirmacion.requiereRevisionHumana && (
          <p className="flex items-center gap-2 text-amber-800 bg-amber-100 border border-amber-300 rounded-xl px-4 py-3 mb-4 text-base" role="status">
            <AlertTriangle className="w-5 h-5 flex-none" aria-hidden />
            Un operador revisará tu reporte de inmediato.
          </p>
        )}
        <button
          onClick={escuchar}
          disabled={estadoVoz === 'cargando'}
          className="w-full min-h-14 rounded-xl border-2 border-red-700 text-red-700 text-lg font-bold flex items-center justify-center gap-2 hover:bg-red-50 focus:outline-none focus:ring-4 focus:ring-red-300 disabled:opacity-60"
        >
          {estadoVoz === 'cargando' ? (
            <Loader2 className="w-6 h-6 animate-spin" aria-hidden />
          ) : estadoVoz === 'sonando' ? (
            <Square className="w-6 h-6" aria-hidden />
          ) : (
            <Volume2 className="w-6 h-6" aria-hidden />
          )}
          {estadoVoz === 'cargando' ? 'Preparando audio…' : estadoVoz === 'sonando' ? 'Detener' : 'Escuchar instrucciones'}
        </button>
        <p className="mt-1 mb-4 text-xs text-zinc-500">Solo suena si lo pides.</p>
        <button
          onClick={reiniciar}
          className="mt-2 w-full min-h-14 rounded-xl bg-red-700 text-white text-lg font-bold hover:bg-red-800 focus:outline-none focus:ring-4 focus:ring-red-300"
        >
          Enviar otro reporte
        </button>
        <Link href="/operador" className="mt-6 text-sm text-zinc-500 underline">Panel del operador</Link>
      </main>
    );
  }

  return (
    <main className="flex-1 flex flex-col items-center px-4 py-6 max-w-lg mx-auto w-full">
      <header className="text-center mb-6">
        <h1 className="text-3xl font-extrabold text-red-700">Alerta Clara</h1>
        <p className="text-lg text-zinc-700">Cuéntanos qué pasa</p>
      </header>

      <div className="w-full flex flex-col items-center">
        {/* Audio */}
        <section className="w-full flex flex-col items-center mb-6" aria-label="Grabar audio">
          {!audioUrl ? (
            <>
              <button
                onClick={grabando ? detenerGrabacion : iniciarGrabacion}
                aria-label={grabando ? 'Toca para detener' : 'Toca para grabar'}
                className={`w-40 h-40 rounded-full flex flex-col items-center justify-center text-white font-bold text-base focus:outline-none focus:ring-4 focus:ring-red-300 shadow-lg ${
                  grabando ? 'bg-red-800 animate-pulse' : 'bg-red-600 hover:bg-red-700'
                }`}
              >
                {grabando ? <Square className="w-12 h-12 mb-1" aria-hidden /> : <Mic className="w-12 h-12 mb-1" aria-hidden />}
                {grabando ? `Detener ${mmss}` : 'Toca para grabar'}
              </button>
              <p aria-live="polite" className="mt-2 text-sm text-zinc-600">{grabando ? 'Grabando… toca para detener' : 'Graba un mensaje de voz (máx. 60 s)'}</p>
            </>
          ) : (
            <div className="w-full bg-white border-2 border-zinc-200 rounded-2xl p-4">
              <audio controls src={audioUrl} className="w-full mb-3" />
              <div className="flex gap-2">
                <button
                  onClick={iniciarGrabacion}
                  className="flex-1 min-h-12 rounded-xl border-2 border-zinc-300 font-semibold flex items-center justify-center gap-2 hover:bg-zinc-100"
                >
                  <RotateCcw className="w-5 h-5" aria-hidden /> Grabar de nuevo
                </button>
                <button
                  onClick={eliminarAudio}
                  aria-label="Eliminar audio"
                  className="flex-1 min-h-12 rounded-xl border-2 border-red-300 text-red-700 font-semibold flex items-center justify-center gap-2 hover:bg-red-50"
                >
                  <Trash2 className="w-5 h-5" aria-hidden /> Eliminar
                </button>
              </div>
            </div>
          )}
          {errorMic && <p className="mt-2 text-sm text-red-700" role="alert">{errorMic}</p>}
        </section>

        {/* Foto */}
        <section className="w-full mb-6" aria-label="Agregar foto">
          <input
            ref={inputCamaraRef}
            type="file"
            accept="image/*"
            capture="environment"
            className="hidden"
            onChange={(e) => { seleccionarFoto(e.target.files?.[0] ?? null); e.target.value = ''; }}
          />
          <input
            ref={inputSubirRef}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={(e) => { seleccionarFoto(e.target.files?.[0] ?? null); e.target.value = ''; }}
          />
          {fotoUrl ? (
            <div className="relative">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={fotoUrl} alt="Foto del reporte" className="w-full rounded-2xl border-2 border-zinc-200 max-h-64 object-cover" />
              <button
                onClick={quitarFoto}
                aria-label="Quitar foto"
                className="absolute top-2 right-2 w-11 h-11 rounded-full bg-black/60 text-white flex items-center justify-center"
              >
                <X className="w-6 h-6" aria-hidden />
              </button>
            </div>
          ) : (
            <div className="flex gap-2">
              <button
                onClick={() => inputCamaraRef.current?.click()}
                className="flex-1 min-h-14 rounded-xl border-2 border-zinc-300 bg-white font-semibold flex items-center justify-center gap-2 hover:bg-zinc-100"
              >
                <Camera className="w-6 h-6" aria-hidden /> Tomar foto
              </button>
              <button
                onClick={() => inputSubirRef.current?.click()}
                className="flex-1 min-h-14 rounded-xl border-2 border-zinc-300 bg-white font-semibold flex items-center justify-center gap-2 hover:bg-zinc-100"
              >
                <ImagePlus className="w-6 h-6" aria-hidden /> Subir foto
              </button>
            </div>
          )}
        </section>

        {/* Texto */}
        <section className="w-full mb-6">
          <label htmlFor="texto" className="block text-base font-semibold mb-2">Describe lo que pasa (opcional)</label>
          <textarea
            id="texto"
            value={texto}
            onChange={(e) => setTexto(e.target.value.slice(0, 2000))}
            rows={4}
            placeholder="Ej.: hay un incendio en la casa de enfrente…"
            className="w-full rounded-xl border-2 border-zinc-300 p-3 text-lg focus:outline-none focus:ring-4 focus:ring-red-200 focus:border-red-500"
          />
        </section>

        {/* Ubicación */}
        <section className="w-full mb-6 bg-white border-2 border-zinc-200 rounded-2xl p-4">
          <div aria-live="polite" className="flex items-center gap-2 mb-3 text-base font-semibold">
            <MapPin className="w-5 h-5 text-red-700" aria-hidden />
            {estadoUbicacion === 'buscando' && 'Buscando tu ubicación…'}
            {estadoUbicacion === 'detectada' && `Ubicación detectada (±${coords?.precision ?? '?'} m)`}
            {estadoUbicacion === 'no-disponible' && 'Ubicación no disponible'}
            {estadoUbicacion === 'no-disponible' && (
              <button onClick={pedirUbicacion} className="ml-auto flex items-center gap-1 text-sm font-bold text-red-700 underline">
                <RefreshCw className="w-4 h-4" aria-hidden /> Reintentar
              </button>
            )}
          </div>
          <label htmlFor="direccion" className="block text-sm font-medium text-zinc-600 mb-1">Dirección o referencia</label>
          <input
            id="direccion"
            type="text"
            value={direccion}
            onChange={(e) => setDireccion(e.target.value.slice(0, 300))}
            placeholder="Ej.: Insurgentes Sur y Félix Cuevas, frente al banco"
            className="w-full rounded-xl border-2 border-zinc-300 p-3 text-lg focus:outline-none focus:ring-4 focus:ring-red-200 focus:border-red-500"
          />
        </section>

        {errorEnvio && <p className="w-full mb-3 text-red-700 font-medium" role="alert">{errorEnvio}</p>}

        <button
          onClick={enviar}
          disabled={!puedeEnviar}
          className="w-full min-h-16 rounded-2xl bg-red-700 text-white text-xl font-extrabold flex items-center justify-center gap-2 disabled:opacity-40 hover:bg-red-800 focus:outline-none focus:ring-4 focus:ring-red-300"
        >
          {enviando ? <Loader2 className="w-6 h-6 animate-spin" aria-hidden /> : <Send className="w-6 h-6" aria-hidden />}
          {enviando ? 'Enviando y analizando tu reporte…' : 'Enviar reporte'}
        </button>
        <p className="mt-2 text-xs text-zinc-500 text-center">Envía al menos un audio, una foto o una descripción.</p>
      </div>

      <Link href="/operador" className="mt-8 flex items-center gap-1 text-sm text-zinc-500 underline">
        <LayoutDashboard className="w-4 h-4" aria-hidden /> Panel del operador
      </Link>
    </main>
  );
}
