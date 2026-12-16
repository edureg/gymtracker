# Gym Tracker — Versión 13.1: Compartir Nativo y Exportación Drive / NotebookLM (.txt)

Corregimos el envío directo mediante el menú **Compartir** del celular para archivos CSV (que hoy caía en descarga) y sumamos un nuevo formato de **Texto estructurado (.txt)** pensado específicamente para subir a Google Drive y analizar en NotebookLM sin errores de lectura, manteniendo intactas todas las exportaciones en PDF y el respaldo JSON actual.

---

## Revisión del Usuario y Decisiones Confirmadas

> [!IMPORTANT]
> Todas las decisiones clave ya fueron confirmadas en tus respuestas anteriores. Si querés ajustar algún detalle antes de avanzar, avisame; si está todo ok, aprobá el plan y lo implementamos directo.

- **Formato nuevo para Drive / NotebookLM**: **Texto estructurado (`.txt`)** con encabezados y bloques claros (estilo Markdown), 100% compatible con el menú nativo **Compartir** de Android directo a Google Drive y lectura limpia en NotebookLM.
- **Conservación total de PDF**: **No se elimina ni oculta ninguna opción PDF**. Todos los reportes, plantillas y maestro en PDF siguen funcionando exactamente igual.
- **Alcance del nuevo formato `.txt`**: Disponible en **cada sección** (Rendimiento diario, Plantillas activas, Rutinas archivadas —plantillas y registros— y Maestro de ejercicios) **y además** un archivo unificado **"Todo en Uno"** optimizado para cargar como fuente única en NotebookLM.
- **Respaldo JSON**: Se mantiene **sin cambios**, exactamente como funciona hoy.
- **Versión**: Se incrementa a **Versión 13.1**.

---

## 1. Visión General y Concepto

- **Qué resuelve**:
  1. Al tocar **Compartir** en exportaciones CSV (activas o archivadas), Android Chrome rechazaba el archivo por el parámetro `;charset=utf-8;` en su tipo MIME y terminaba descargándolo en vez de abrir la hoja nativa de compartir. Con esta corrección, **Compartir** abre el menú nativo del teléfono igual que en PDF.
  2. Los archivos PDF con tablas extensas suelen partir filas entre páginas y generar problemas al ser procesados por NotebookLM. El nuevo formato **Texto estructurado (`.txt`)** entrega toda la información en texto limpio, jerárquico y sin cortes de página: se comparte directo a Google Drive, puede abrirse como Documento de Google y NotebookLM lo analiza con máxima precisión.
- **Público y contexto de uso**: Uso móvil diario desde el celular (GitHub Pages / PWA), enviando archivos en un toque a Google Drive, WhatsApp o NotebookLM.
- **Valor principal**: Flujo de 1 toque desde el modal de exportación hasta Google Drive y NotebookLM, con opción tanto de archivos individuales por sección como de un único pack integral (**Todo en Uno**).

---

## 2. Experiencia de Usuario y Diseño Visual

### Flujos Principales

1. **Compartir CSV sin descargar**:
   - El usuario abre **Exportar / Restaurar**, elige rango de fechas y (opcionalmente) uno o varios Sets, y toca **Compartir** en CSV (activos o archivados).
   - Se abre directamente el menú nativo del celular (Google Drive, WhatsApp, Gmail, etc.) exactamente igual que al compartir un PDF.
   - El botón **Descargar** sigue guardando el `.csv` localmente en el dispositivo.

2. **Exportar en Texto estructurado (`.txt`) por sección**:
   - Cada bloque de exportación mantiene su fila **PDF** (`Compartir` | `Descargar`) y suma su fila **Texto Drive / NotebookLM (`.txt`)** (`Compartir` | `Descargar`), respetando siempre el rango de fechas y los Sets seleccionados:
     - **Rendimiento Diario**: PDF · Texto (`.txt`) · CSV.
     - **Plantillas de Rutinas (Activas)**: PDF · Texto (`.txt`).
     - **Maestro de Ejercicios**: PDF · Texto (`.txt`).
     - **Rutinas Archivadas** (sección ámbar separada): Plantillas Archivadas (PDF · Texto `.txt`) y Registros Archivados (PDF · Texto `.txt` · CSV).

3. **Exportar "Todo en Uno" para NotebookLM (`.txt`)**:
   - Dentro del modal de exportación, una tarjeta destacada (**Pack NotebookLM / Drive — Todo en Uno `.txt`**) permite generar con un toque un único archivo estructurado que reúne:
     1. Encabezado con fecha, rango aplicado y Sets incluidos.
     2. **Plantillas de Rutinas** (con Sets, superseries/biseries, series/rondas, precalentamiento, drop sets, objetivos y notas).
     3. **Historial de Rendimiento Diario** (fecha, rutina, duración, calorías, FC promedio/máxima, comentario del día, precalentamiento `P1/P2`, series efectivas y drop sets).
     4. **Maestro de Ejercicios** (catálogo alfabético con aclaraciones técnicas y en qué rutinas se utiliza cada ejercicio).
   - Incluye botones **Compartir** (envío directo a Google Drive) y **Descargar**.

### Identidad Visual y Consistencia

- **Estética y paleta**: Se conserva íntegramente el tema oscuro existente (`slate-900`, bordes `white/10`, acentos `emerald-400` para compartir, `blue-400` para descargar y `amber-300` para archivadas).
- **Acento distintivo para el Pack NotebookLM**: Tarjeta con borde y etiqueta sutil en tono cian/índigo (`cyan-400` / `emerald-400`) para ubicarla rápido sin romper la armonía oscura del modal.
- **Densidad móvil**: Cada sección agrupa sus formatos en filas compactas (nombre del formato a la izquierda, botones `Compartir` y `Descargar` a la derecha) para evitar scroll excesivo en pantallas chicas.

---

## 3. Decisiones Clave de Producto y Trade-Offs

- **Tipo MIME limpio + respaldo inteligente para `Compartir` en CSV**:
  - *Enfoque elegido*: Enviar el CSV con tipo MIME limpio `text/csv` (sin `;charset=utf-8;`) al menú nativo de compartir. Si un navegador móvil particular igual rechazara `.csv`, reintentar automáticamente el envío nativo como `text/plain` antes de caer en descarga.
  - *Por qué*: Respeta la lista blanca estricta de Web Share API en Chrome Android sin alterar el contenido del CSV ni romper la reimportación.
  - *Alternativa descartada*: Forzar descarga siempre o cambiar la extensión al descargar (innecesario porque `text/csv` limpio funciona directo en Chrome Android).

- **Texto estructurado (`.txt`) con sintaxis estilo Markdown en lugar de `.md` o `.docx`**:
  - *Enfoque elegido*: Extensión `.txt` (`text/plain`) con encabezados `# / ## / ###`, viñetas y campos etiquetados en lenguaje natural.
  - *Por qué*: Chrome Android bloquea compartir `.md` y `.docx` mediante el menú nativo, mientras que `.txt` se comparte siempre directo a Google Drive, puede abrirse como Google Docs y NotebookLM lo ingiere sin errores de maquetación.
  - *Alternativa descartada*: Integración OAuth con Google Drive API (requeriría credenciales y flujos de redirección innecesarios para una app estática alojada en GitHub Pages).

- **Respaldo JSON intacto**:
  - *Enfoque elegido*: No modificar la exportación ni el flujo de compartir/descargar de JSON.
  - *Por qué*: Confirmado explícitamente por el usuario para mantener la compatibilidad actual de backups.

---

## 4. Arquitectura Técnica y Estrategia de Datos *(Referencia Técnica)*

### Diagrama de Flujo de Exportación

```text
┌─────────────────────────────────────────────────────────────────────────┐
│                       Modal "Exportar / Restaurar"                      │
│  [Rango de Fechas]   [Filtro Sets Activos]   [Filtro Sets Archivados]   │
└───────────────────────────────┬─────────────────────────────────────────┘
                                │
        ┌───────────────────────┼───────────────────────┐
        ▼                       ▼                       ▼
┌───────────────┐     ┌───────────────────┐     ┌───────────────────┐
│  PDF (jsPDF)  │     │   Texto (.txt)    │     │   CSV / JSON      │
│  • Plantillas │     │  • Todo en Uno    │     │  • CSV (MIME      │
│  • Rendimiento│     │  • Plantillas     │     │    text/csv puro) │
│  • Archivadas │     │  • Rendimiento    │     │  • Archivadas CSV │
│  • Maestro    │     │  • Archivadas     │     │  • JSON (sin      │
└───────┬───────┘     │  • Maestro        │     │    cambios)       │
        │             └─────────┬─────────┘     └─────────┬─────────┘
        │                       │                         │
        └───────────────────────┼─────────────────────────┘
                                ▼
             ┌─────────────────────────────────────┐
             │     Despachador Unificado de Envío  │
             │  action === 'share':                │
             │   1) MIME limpio (sin ;charset=)    │
             │   2) navigator.canShare + share()   │
             │   3) Fallback seguro a descarga     │
             │  action === 'download':             │
             │   • Descarga directa con nombre     │
             │     descriptivo (Set + Fecha)       │
             └─────────────────────────────────────┘
```

### Estructura de Datos y Compatibilidad

- **Cero cambios en el esquema almacenado**: Todos los datos de `localStorage` (rutinas, grupos/Sets, archivadas, historial diario y maestro de ejercicios) se leen en modo solo lectura; no requiere migración.
- **Nombres de archivo claros**:
  - Todo en uno: `gym_notebooklm_completo_YYYY-MM-DD.txt` (o con slug de Sets: `gym_notebooklm_set_b_YYYY-MM-DD.txt`).
  - Plantillas: `plantillas_rutinas_YYYY-MM-DD.txt` / `plantillas_<sets>_YYYY-MM-DD.txt` (y variante `plantillas_archivadas_...txt`).
  - Rendimiento: `gym_export_YYYY-MM-DD.txt` / `gym_export_<sets>_YYYY-MM-DD.txt` (y variante `gym_archivadas_...txt`).
  - Maestro: `maestro_ejercicios_YYYY-MM-DD.txt`.
- **Mapeo de interacciones**:
  - Todos los botones de exportación en el modal (Rendimiento, Plantillas, Maestro, Archivadas y Pack Todo en Uno) invocan sus respectivos generadores respetando el filtro de Sets y rango de fechas vigentes, y muestran alerta clara si el filtro seleccionado no tiene datos.
  - Versión visible en encabezado actualizada a **`Version 13.1`** y versión del respaldo JSON actualizada a **`v13.1`**.
