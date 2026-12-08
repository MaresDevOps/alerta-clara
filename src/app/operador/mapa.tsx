'use client';

import { useEffect } from 'react';
import { MapContainer, TileLayer, CircleMarker, Tooltip, useMap } from 'react-leaflet';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import type { ReporteResumen } from '@/lib/tipos';

const COLORES: Record<string, string> = {
  alta: '#dc2626',
  media: '#eab308',
  baja: '#16a34a',
};

const ETIQUETA_TIPO: Record<string, string> = {
  incendio: 'Incendio',
  'médica': 'Emergencia médica',
  choque: 'Choque',
  robo: 'Robo',
  violencia: 'Violencia',
  otro: 'Otro',
};

const CENTRO_CDMX: [number, number] = [19.4326, -99.1332];

function AjustarVista({ reportes }: { reportes: ReporteResumen[] }) {
  const map = useMap();
  useEffect(() => {
    const puntos = reportes
      .filter((r) => r.ubicacion.lat !== null && r.ubicacion.lng !== null)
      .map((r) => [r.ubicacion.lat as number, r.ubicacion.lng as number] as [number, number]);
    if (puntos.length) {
      map.fitBounds(L.latLngBounds(puntos).pad(0.15));
    }
  }, [map, reportes.length]); // eslint-disable-line react-hooks/exhaustive-deps
  return null;
}

export default function Mapa({
  reportes,
  seleccionado,
  alSeleccionar,
}: {
  reportes: ReporteResumen[];
  seleccionado: string | null;
  alSeleccionar: (id: string) => void;
}) {
  return (
    <MapContainer center={CENTRO_CDMX} zoom={11} className="h-full w-full z-0" style={{ minHeight: '100%' }}>
      <TileLayer
        url="https://tile.openstreetmap.org/{z}/{x}/{y}.png"
        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
      />
      <AjustarVista reportes={reportes} />
      {reportes
        .filter((r) => r.ubicacion.lat !== null && r.ubicacion.lng !== null)
        .map((r) => {
          const esSel = r.id === seleccionado;
          const color = r.estado === 'atendido' ? '#71717a' : COLORES[r.analisis.urgencia];
          return (
            <CircleMarker
              key={r.id}
              center={[r.ubicacion.lat as number, r.ubicacion.lng as number]}
              radius={esSel ? 14 : 9}
              pathOptions={{ color: '#18181b', weight: esSel ? 3 : 1, fillColor: color, fillOpacity: 0.85 }}
              eventHandlers={{ click: () => alSeleccionar(r.id) }}
            >
              <Tooltip>{`${ETIQUETA_TIPO[r.analisis.tipo] ?? r.analisis.tipo} · ${r.analisis.urgencia.toUpperCase()} · ${r.folio}`}</Tooltip>
            </CircleMarker>
          );
        })}
    </MapContainer>
  );
}
