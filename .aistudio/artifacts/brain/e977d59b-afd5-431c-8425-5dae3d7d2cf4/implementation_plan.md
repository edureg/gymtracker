# Gym Tracker — Versión 12.4: Archivado y Restauración de Rutinas

Este plan incorpora la posibilidad de **archivar rutinas** (de forma individual o seleccionando varias a la vez, como el set A1–A5 completo) para sacarlas de la pantalla principal sin eliminarlas ni perder su historial, con restauración en un toque, preservación intacta del Maestro de Ejercicios y opciones separadas para exportar plantillas y registros de rutinas archivadas.

---

## Revisión de Usuario y Decisiones Confirmadas

> [!IMPORTANT]
> Todas las decisiones clave fueron confirmadas en la entrevista previa. Los puntos de abajo resumen el alcance exacto que se va a implementar al aprobar este plan.

- **Cómo archivar rutinas (Confirmado)**: Doble vía — modo de **selección múltiple** directo desde la lista *Tus Rutinas* (ideal para archivar A1 a A5 juntas de una sola vez) y botón individual **Archivar** dentro de *Editar Rutina*.
- **Dónde consultar y recuperar archivadas (Confirmado)**: **Sección colapsable al final de la pantalla principal** (*"Rutinas archivadas (N)"*), plegada por defecto para mantener la vista diaria despejada.
- **Acciones sobre rutinas archivadas (Confirmado)**: **Restaurar a activas** en un toque y **consultar su historial completo** sin necesidad de desarchivarlas antes.
- **Exportaciones y reportes (Confirmado)**:
  - El **PDF general de Plantillas de Rutinas** mostrará **solo las rutinas activas**.
  - Se agregará una **sección separada "Rutinas Archivadas"** dentro del panel de *Configuración y Backups* para exportar aparte:
    1. **PDF de Plantillas Archivadas** (solo rutinas archivadas).
    2. **Registros de Rutinas Archivadas en PDF y CSV** (las sesiones históricas realizadas con rutinas archivadas, respetando el rango de fechas elegido).
  - Los **respaldos completos (JSON y CSV general)** seguirán guardando todas las rutinas (activas y archivadas con su estado) y todo el historial para garantizar restauración 100% fiel.
- **Maestro de Ejercicios y versión**: Los ejercicios siguen siempre disponibles en el Maestro de Ejercicios sin verse afectados por el archivado de una rutina. La app pasará a **Versión 12.4**.

---

## 1. Visión General y Concepto Central

- **Qué resuelve**: Al cambiar de mesociclo o de programa de entrenamiento (por ejemplo, pasar del bloque A1–A5 al bloque B1–B5), la pantalla principal se llena de rutinas viejas que ya no se usan hoy, pero que no conviene borrar porque guardan configuraciones útiles (superseries, drop sets, precalentamientos) y el contexto de sesiones pasadas.
- **Para quién**: Para tu uso diario en el gimnasio desde el celular, manteniendo a la vista solo las rutinas vigentes y guardando los bloques anteriores en un archivo ordenado y recuperable.
- **Valor principal**: Pantalla principal limpia con foco en tu rutina actual, cero pérdida de datos históricos, reutilización intacta del Maestro de Ejercicios y reportes separados para analizar o compartir bloques viejos cuando lo necesites.

---

## 2. Experiencia de Usuario y Diseño Visual

### Flujos Principales

1. **Archivar varias rutinas juntas (ej. A1 a A5)**:
   - En la cabecera de *Tus Rutinas* aparece un botón compacto de **Archivar** junto a los controles existentes de ordenar (`↕`) y crear (`+`).
   - Al tocarlo, la lista entra en **modo selección**: cada tarjeta activa muestra un selector circular y permite tocar cualquier parte de la tarjeta para marcarla o desmarcarla.
   - Una barra de acción muestra el contador (`Seleccionadas: N`), un acceso rápido *Todas / Ninguna*, *Cancelar* y el botón principal **Archivar (N)**.
   - Al confirmar, las rutinas elegidas desaparecen de *Tus Rutinas* y pasan a la sección colapsable inferior sin tocar ningún registro pasado.
2. **Archivar desde Editar Rutina**:
   - En la cabecera de la pantalla de edición de una plantilla, junto al botón de eliminar, se incorpora un botón **Archivar** (diferenciado visualmente con tono ámbar/neutro para evitar confusión con el borrado permanente). Al confirmarlo, se archiva la rutina y vuelve al inicio.
3. **Ver historial y restaurar rutinas archivadas**:
   - Debajo de *Tus Rutinas* (y encima de *Ver Calendario / Días pasados*) aparece el acordeón **"Rutinas archivadas (N)"** únicamente cuando existe al menos una rutina archivada.
   - Por defecto está cerrado. Al abrirlo, muestra tarjetas más compactas y atenuadas con el título, cantidad de ejercicios/superseries y dos acciones directas:
     - **Restaurar**: devuelve la rutina de inmediato a la lista activa.
     - **Historial**: abre el modal de historial de esa rutina para revisar cargas, fechas y notas pasadas sin reactivarla.
4. **Días pasados y selector diario**:
   - Al iniciar un entrenamiento en un día sin rutina asignada, el selector muestra **solo rutinas activas**.
   - Al abrir desde el Calendario un día pasado en el que entrenaste una rutina hoy archivada (como A1), la sesión sigue mostrándose completa con su título, superseries, drop sets y precalentamientos.
5. **Exportación dedicada de Rutinas Archivadas**:
   - Dentro del panel de *Configuración y Backups*, el bloque *Plantillas de Rutinas* pasa a indicar claramente que exporta tus rutinas activas.
   - En un bloque aparte titulado **Rutinas Archivadas** (con contador de cuántas hay archivadas), se ofrecen botones de *Compartir* y *Descargar* para:
     - **Plantillas Archivadas (PDF)**: listado limpio de los ejercicios y configuraciones de tus rutinas archivadas.
     - **Registros de Archivadas (PDF y CSV)**: historial de entrenamientos perteneciente exclusivamente a las rutinas archivadas dentro del rango seleccionado (últimos 30 días, todos los registros o rango personalizado).

### Identidad Visual y Tema

- **Dirección estética**: Continuidad total con la interfaz oscura utilitaria actual de Gym Tracker (alto contraste y controles táctiles cómodos para usar con una mano).
- **Paleta y acentos**:
  - Superficies principales en `slate-900` sobre fondo oscuro con bordes sutiles `white/10`.
  - Acento primario `emerald-400` reservado para rutinas activas y acciones de entrenamiento.
  - Acento secundario neutro/ámbar suave (`amber-400` / `slate-400`) para las acciones de archivado y selección en lote, diferenciando claramente *archivar* (reversible) de *eliminar* (destructivo en `red-400`).
- **Estados vacíos y retroalimentación**:
  - Si archivás todas tus rutinas activas, se muestra un mensaje claro indicando que no hay rutinas activas visibles y que podés crear una nueva o restaurar desde la sección de archivadas debajo.
  - Al archivar o restaurar, las listas se actualizan al instante y la cabecera refleja la nueva **Version 12.4**.

---

## 3. Decisiones Clave de Producto y Compromisos

- **Marca lógica (`archived`) sobre la rutina en lugar de moverla a otra clave de almacenamiento**
  - *Enfoque elegido*: Guardar una bandera booleana `archived?: boolean` dentro de cada objeto de rutina existente.
  - *Por qué*: Mantiene 100% intactas las referencias por `routineId` en todos los días pasados del calendario, en el historial por rutina, en la detección de rutinas y en el renombrado global de ejercicios; además viaja automáticamente dentro de cualquier backup JSON o CSV sin romper compatibilidad con archivos de versiones anteriores.
  - *Alternativa descartada*: Mover rutinas a un diccionario separado en `localStorage`, lo que obligaría a duplicar búsquedas en calendario, historial y backups.
- **Ordenamiento seguro de rutinas activas**
  - *Enfoque elegido*: El modo reordenar (`↕`) ordena únicamente las rutinas activas y conserva intactas las rutinas archivadas al guardar la configuración.
  - *Por qué*: Evita el error silencioso de perder rutinas archivadas cuando reordenás tus rutinas activas.
- **Maestro de Ejercicios desacoplado del archivado**
  - *Enfoque elegido*: Los ejercicios siguen disponibles sin restricciones en el Maestro y al armar nuevas rutinas. En la ficha del Maestro se distinguirá visualmente si un ejercicio figura en rutinas activas o archivadas, manteniendo la protección de no borrar accidentalmente un ejercicio que todavía forma parte de una plantilla archivada.
  - *Por qué*: Respeta tu regla de que el archivado aplica solo a las rutinas y nunca limita el catálogo de ejercicios.

---

## 4. Arquitectura Técnica y Estrategia de Datos

### Diagrama de Componentes y Flujo de Estado

```text
┌──────────────────────────────────────────────────────────────────────┐
│                   Estado Local y Almacenamiento                      │
│  gym_custom_routine  (RoutineConfig: Routine.archived?: boolean)     │
│  gym_log_YYYY-MM-DD  (DayLog: routineId + series + warmups + drops)  │
│  gym_master_exercises (Maestro de Ejercicios — siempre disponible)   │
└───────────────┬──────────────────────────────────────┬───────────────┘
                │                                      │
                ▼                                      ▼
┌────────────────────────────────────────┐  ┌──────────────────────────────────┐
│          Pantalla Principal            │  │      Edición de Plantilla        │
│  ┌──────────────────────────────────┐  │  │  • Editar ejercicios/superseries │
│  │ Cabecera "Tus Rutinas"           │  │  │  • Botón "Archivar" (reversible) │
│  │  [Archivar varias] [↕] [+]       │  │  │  • Botón "Eliminar" (definitivo) │
│  └──────────────────────────────────┘  │  └──────────────────────────────────┘
│  ┌──────────────────────────────────┐  │
│  │ Lista de Rutinas Activas         │  │  ┌──────────────────────────────────┐
│  │  • Normal: Entrenar / Hist / Ed  │  │  │   Modal Configuración y Backups  │
│  │  • Selección lote: Check + Barra │  │  │  • Generales (JSON/CSV completo, │
│  │  • Reordenar: Drag & Drop activo │  │  │    PDF diario, PDF Plantillas    │
│  └──────────────────────────────────┘  │  │    solo activas)                 │
│  ┌──────────────────────────────────┐  │  │  ──────────────────────────────  │
│  │ Acordeón "Rutinas archivadas (N)"│  │  │  • Sección "Rutinas Archivadas": │
│  │  (Plegado por defecto)           │  │  │    - Plantillas Archivadas (PDF) │
│  │  • Restaurar en 1 toque          │  │  │    - Registros Archivadas (PDF)  │
│  │  • Ver Historial (Modal actual)  │  │  │    - Registros Archivadas (CSV)  │
│  └──────────────────────────────────┘  │  └──────────────────────────────────┘
└────────────────────────────────────────┘
```

### Modelo de Datos y Compatibilidad

- **Entidad Rutina**: Se extiende con `archived?: boolean` (opcional; las rutinas existentes sin esta propiedad se interpretan como activas por defecto).
- **Entrenamiento del día**: Si hoy ya empezaste una rutina y la archivás desde edición, el registro del día actual sigue accesible sin pérdida de datos; para días nuevos sin rutina asignada, el selector propone únicamente rutinas activas.
- **Respaldo JSON**: Sube el identificador de versión a `v12.4` y mantiene compatibilidad retroactiva total con backups `v11`, `v12.x` y anteriores.

### Mapeo de Interacciones y Transiciones de Estado

- **Activar modo selección de archivado** → Desactiva modo reordenar si estaba activo, inicializa `selectedForArchive` vacío y muestra casillas de selección + barra de confirmación.
- **Confirmar archivado en lote (`archiveRoutines(ids)`)** → Marca `archived: true` en todos los IDs seleccionados, guarda la configuración en `localStorage`, limpia la selección y sale del modo selección.
- **Archivar desde Editar Rutina (`archiveSingleRoutine(id)`)** → Solicita confirmación breve aclarando que es reversible, marca `archived: true`, guarda y vuelve a la pantalla principal.
- **Restaurar rutina (`unarchiveRoutine(id)`)** → Elimina la marca `archived` de esa rutina, guarda y la reintegra de inmediato a la lista de *Tus Rutinas*.
- **Reordenar rutinas activas** → Reconstruye el mapa de rutinas manteniendo el nuevo orden de las activas seguido de las rutinas archivadas intactas.
- **Exportar Plantillas Activas (PDF)** → Filtra `Object.values(routineConfig).filter(r => !r.archived)`.
- **Exportar Plantillas Archivadas (PDF)** → Filtra `Object.values(routineConfig).filter(r => r.archived)` con título `"Rutinas Archivadas (Plantillas)"`.
- **Exportar Registros de Archivadas (PDF / CSV)** → Obtiene el conjunto de IDs de rutinas archivadas (`archivedRoutineIds`) y filtra los días `gym_log_*` dentro del rango seleccionado cuyo `data.routineId` pertenezca a ese conjunto, generando el PDF diario o CSV específico de archivadas (en CSV embebe solo la configuración de esas rutinas archivadas y las filas de sus entrenamientos, o alerta de forma clara si no hay registros en el rango elegido).
