# Alerta Clara: reportes de emergencia claros con Gemini

**Problema.** En una emergencia la gente está nerviosa: habla rápido, olvida datos clave y no sabe explicar qué pasa. Cada segundo que el operador del 911 dedica a reconstruir la historia es tiempo que no se usa para enviar ayuda.

**Solución.** Alerta Clara es una app web pensada para celular que recibe la emergencia como la persona pueda contarla: un audio, una foto o un texto, junto con su ubicación por GPS o una dirección escrita. Gemini (`gemini-4-hydrogen`, API de Interacciones) analiza todo junto y devuelve un JSON estructurado con tipo de emergencia, urgencia y su razón, un resumen de 1-2 líneas para el operador, datos clave (heridos, armas, fuego, involucrados), la transcripción del audio y hasta tres instrucciones de seguridad en lenguaje sencillo.

**Cómo funciona.** El ciudadano recibe al instante un folio y las instrucciones. El operador ve un panel en vivo con los reportes ordenados por urgencia (rojo, amarillo y verde), un mapa de OpenStreetMap con un marcador por reporte y el detalle con la foto, el audio y la transcripción originales, además de un botón para marcarlo como atendido.

**IA responsable.** La IA nunca da diagnósticos médicos: lo prohíbe el prompt y lo refuerza un filtro posterior. Si no está segura, eleva la urgencia a "alta" y pide revisión humana. Si Gemini falla, una heurística local guarda el reporte y lo marca para revisión, así que ningún reporte se pierde. Como usa la capa gratuita de Gemini, la demo solo debe recibir datos ficticios.

**Tecnologías.** Next.js 16, TypeScript, Tailwind CSS, Gemini, Gemini TTS, Leaflet + OpenStreetMap, Neon Postgres y Vercel.

**Enlaces.** Demo: https://alerta-clara.vercel.app · Código: https://github.com/MaresDevOps/alerta-clara

*Todos los datos son ficticios. Es una demo para el DevFest CDMX 2026 y no sustituye al 911.*
