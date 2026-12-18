const UA = { 'User-Agent': 'AlertaClara-Demo/1.0 (+https://github.com/MaresDevOps/alerta-clara)', 'Accept-Language': 'es' };

export async function geocodificarDireccion(direccion: string): Promise<{ lat: number; lng: number } | null> {
  try {
    const url = `https://nominatim.openstreetmap.org/search?format=jsonv2&limit=1&countrycodes=mx&q=${encodeURIComponent(direccion)}`;
    const res = await fetch(url, { headers: UA, signal: AbortSignal.timeout(4000) });
    if (!res.ok) return null;
    const datos = (await res.json()) as Array<{ lat: string; lon: string }>;
    if (!datos.length) return null;
    return { lat: parseFloat(datos[0].lat), lng: parseFloat(datos[0].lon) };
  } catch {
    return null;
  }
}

export async function geocodificarInverso(lat: number, lng: number): Promise<string | null> {
  try {
    const url = `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${lat}&lon=${lng}`;
    const res = await fetch(url, { headers: UA, signal: AbortSignal.timeout(4000) });
    if (!res.ok) return null;
    const datos = (await res.json()) as { display_name?: string };
    return datos.display_name ?? null;
  } catch {
    return null;
  }
}
