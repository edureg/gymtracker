# Gym Tracker — Versión 13.0: Sets / Grupos de Rutinas y Exportación Selectiva

Este plan introduce **Sets / Grupos de rutinas** en toda la aplicación —manteniendo el 100 % de tus rutinas, historial y ejercicios existentes intactos— para agrupar automáticamente tus bloques actuales (`Set A`, `Set B`, `Set C`, `Set D`, `Set X`), filtrar y archivar por Set desde el inicio, y exportar tanto el listado completo como uno o varios Sets combinados en PDF y CSV.

---

## Revisión de Usuario y Decisiones Confirmadas

> [!IMPORTANT]
> Todas tus decisiones fueron confirmadas en la entrevista previa. Este cambio representa un salto estructural de organización y eleva la aplicación a **Versión 13.0** sin modificar ni perder ningún dato existente.

- **Definición de Set sin migración manual (Confirmado)**: Cada rutina incorpora un campo opcional **Set / Grupo** editable desde *Editar Rutina*, acompañado de **detección automática retrocompatible** a partir del prefijo del título (`B1)`–`B4)` → `Set B`, `C1)`–`C3)` → `Set C`, `D1)`–`D2)` → `Set D`, `X)` → `Set X`, `A1)`–`A5)` → `Set A`). Apenas actualices a la v13.0, todas tus rutinas ya aparecen organizadas sin que tengas que editar una por una.
- **Organización en la pantalla principal (Confirmado)**: Barra de filtro rápido por Set (`Todos`, `Set B`, `Set C`, `Set D`, `Set X`) en *Tus Rutinas* y agrupación visual con cabeceras claras por Set cuando se ven todas.
- **Alcance completo de Sets (Confirmado)**:
  1. **Plantillas de Rutinas (PDF)** — activas y archivadas.
  2. **Reportes diarios (PDF y CSV)** — sesiones históricas filtradas por los Sets elegidos.
  3. **Archivar y restaurar por Set** — selección instantánea de un Set completo en modo archivo y restauración en un toque de un Set archivado completo.
- **Selección múltiple flexible al exportar (Confirmado)**: Podrás elegir **Todos**, **un solo Set** (ej. solo `Set B`) o **varios Sets combinados** (ej. `Set B` + `Set X`) con botones de selección múltiple.

---

## 1. Visión General y Concepto Central

- **Qué resuelve**: Hoy tenés varios programas coexistiendo en la misma lista (`Set B` de 4 días, `Set C` de 3 días, `Set D` de 2 días, `Set X` de contingencia y `Set A` archivado). Al exportar plantillas o reportes, siempre salían todos mezclados en un PDF largo de 9 páginas. Con Sets nativos podés compartir o imprimir solo tu bloque vigente (por ejemplo, únicamente `Set B` o `Set B + Set X`) y navegar tu inicio mucho más rápido.
- **Para quién**: Para tu uso diario en el gimnasio y para compartir o revisar planes específicos con tu entrenador o guardar un bloque terminado.
- **Valor principal**: Organización inmediata de todo lo que ya tenés cargado, cero trabajo repetitivo y exportaciones quirúrgicas por bloque sin sacrificar el respaldo completo.

---

## 2. Experiencia de Usuario y Diseño Visual

### Flujos Principales

1. **Pantalla Principal (*Tus Rutinas*) organizada por Sets**:
   - Debajo del título *Tus Rutinas* aparece una fila horizontal desplazable de filtros: **Todos**, **Set B (4)**, **Set C (3)**, **Set D (2)**, **Set X (1)** (y *Sin Set* si hubiera rutinas sin prefijo ni grupo asignado).
   - Con **Todos** activo, las rutinas se muestran agrupadas bajo encabezados sobrios por Set (`SET B · 4 rutinas`, `SET C · 3 rutinas`, etc.) manteniendo tus tarjetas actuales.
   - Al tocar un Set puntual (ej. **Set B**), la pantalla muestra únicamente las rutinas de ese Set para entrenar sin distracciones.
   - El modo **Reordenar (`↕`)** sigue funcionando de forma segura preservando siempre el resto de las rutinas activas y archivadas.
2. **Archivar y Restaurar por Set**:
   - Al activar el modo **Archivar** (ícono de archivo en *Tus Rutinas*), la barra superior incorpora accesos rápidos por Set (`Set B`, `Set C`, `Set D`, `Set X`): con un solo toque marcás o desmarcás todas las rutinas de ese Set juntas, pudiendo combinar Sets o ajustar tarjetas individuales antes de confirmar.
   - En la sección colapsable **Rutinas archivadas (N)** al final del inicio, las rutinas archivadas también se agrupan por Set (ej. `Set A · 5 rutinas`) con un botón **Restaurar Set** en la cabecera del grupo además de los botones individuales *Restaurar* e *Historial*.
3. **Asignar o cambiar el Set desde *Editar Rutina***:
   - Justo debajo del título de la rutina se muestra un bloque compacto **Set / Grupo**: indica el Set actual (aclarando si fue detectado automáticamente por el título), ofrece botones rápidos con los Sets existentes para elegir en un toque, y permite escribir un nombre personalizado (ej. `Set E`, `Vacaciones`) o dejarlo explícitamente *Sin Set*.
4. **Exportación selectiva por Set en *Configuración y Backups***:
   - **Bloque General (Activas + Reportes diarios)**:
     - Debajo del rango de fechas aparece el selector múltiple **Filtrar por Set**: `[Todos]` + los Sets activos (`Set B`, `Set C`, `Set D`, `Set X`).
     - Podés dejar **Todos** o tildar uno o varios Sets combinados (por ejemplo `Set B` y `Set X`).
     - Este filtro se aplica de inmediato a:
       - **Plantillas de Rutinas (PDF)**: genera el PDF solo con los Sets elegidos, título acorde (ej. `Plantillas de Rutinas — Set B`) y nombre de archivo descriptivo (`plantillas_set_b_YYYY-MM-DD.pdf`). Cuando se exportan varios Sets juntos, se incluye un separador visual por Set en el PDF.
       - **Reporte PDF diario** y **Solo CSV**: filtran únicamente los entrenamientos realizados con rutinas pertenecientes a los Sets elegidos dentro del rango de fechas.
     - **Solo JSON (Respaldo completo)** permanece siempre completo (todas las rutinas activas y archivadas + maestro + historial) y sube su identificador a `v13.0` para que nunca pierdas datos al restaurar.
   - **Bloque Independiente de *Rutinas Archivadas***:
     - Incorpora su propio selector de Sets archivados (`Todos`, `Set A`, etc.) para exportar **Plantillas Archivadas (PDF)** y **Registros de Archivadas (PDF / CSV)** tanto completos como filtrados a un Set archivado puntual.

### Identidad Visual y Tema

- **Continuidad estética**: Mantiene el tema oscuro `slate-900` con acento principal `emerald-400` para filtros activos y entrenamiento, `amber-400` para archivado y `sky-400` para precalentamiento.
- **Legibilidad en celular**: Filtros táctiles cómodos con contador numérico tabular (`tabular-nums`) y sin saturar la pantalla con botones innecesarios cuando no existen múltiples Sets.
- **Identidad de versión**: La cabecera principal mostrará **Version 13.0**.

---

## 3. Decisiones Clave de Producto y Compromisos

- **Autodetección no destructiva con prioridad para asignación manual**
  - *Enfoque elegido*: Agregar `group?: string` opcional a cada rutina y resolver el Set en tiempo de lectura: si el usuario asignó un grupo explícito (o eligió `Sin Set`), se respeta ese valor; si está indefinido, se deduce automáticamente del prefijo inicial del título (`B1)` → `Set B`, `X)` → `Set X`).
  - *Por qué*: Tus 15+ rutinas actuales quedan organizadas al instante sin modificar títulos, sin migraciones riesgosas y sin perder compatibilidad con backups viejos.
  - *Alternativa descartada*: Crear una entidad separada "Conjunto" con IDs propios que obligara a migrar y re-vincular rutinas existentes.
- **Seguridad al exportar CSV filtrado por Set**
  - *Enfoque elegido*: Cuando el CSV se exporta con **Todos**, incluye el bloque de configuración completo como siempre; cuando se exporta filtrado a uno o varios Sets específicos, se genera un CSV puro de registros (sin bloque de configuración parcial).
  - *Por qué*: Evita que una eventual reimportación de un CSV parcial de un solo Set sobrescriba el resto de tus rutinas activas.
- **Respaldo JSON siempre completo**
  - *Enfoque elegido*: El botón **Solo JSON** ignora el filtro de Set y exporta siempre todas las rutinas (con su campo `group` y `archived`), el Maestro y los logs del rango elegido.
  - *Por qué*: Mantiene al JSON como red de seguridad confiable para restauración integral.

---

## 4. Arquitectura Técnica y Estrategia de Datos *(Referencia Técnica)*

### Diagrama de Componentes y Flujo de Estado

```text
┌──────────────────────────────────────────────────────────────────────┐
│                   Estado Local y Resolución de Sets                  │
│  Routine.group?: string  ──▶  resolveRoutineGroup(routine)           │
│     • Valor manual explícito ("Set B", "Fuerza", "" = Sin Set)       │
│     • Si es undefined: detecta prefijo B1)/C2)/D1)/X) -> "Set B"...  │
└───────────────┬──────────────────────────┬───────────────────────────┘
                │                          │
                ▼                          ▼
┌─────────────────────────────────┐  ┌─────────────────────────────────┐
│        Pantalla Principal       │  │       Editor de Plantilla       │
│  • Filtros: [Todos][B][C][D][X] │  │  • Selector rápido de Set       │
│  • Grupos visuales por Set      │  │  • Texto libre / Sin Set        │
│  • Modo Archivar: chips por Set │  │  • Muestra si es autodetectado  │
│  • Acordeón Archivadas por Set  │  └─────────────────────────────────┘
│    con botón "Restaurar Set"    │
└─────────────────────────────────┘  ┌─────────────────────────────────┐
                                     │   Modal Configuración/Backups   │
                                     │  • Filtro multi-Set (Activas):  │
                                     │    - Plantillas PDF (por Set)   │
                                     │    - Reporte PDF diario         │
                                     │    - Reporte CSV                │
                                     │  • JSON v13.0 (siempre completo)│
                                     │  • Filtro multi-Set (Archivadas)│
                                     │    - Plantillas Archivadas PDF  │
                                     │    - Registros Archivadas PDF/CSV│
                                     └─────────────────────────────────┘
```

### Modelo de Datos y Compatibilidad

- **Rutina**: Se añade la propiedad opcional `group?: string`.
  - `undefined`: usa detección automática por prefijo de título.
  - `""` (cadena vacía): explícitamente *Sin Set* (anula la autodetección si alguna vez querés sacar una rutina de un Set).
  - `"Set B"` u otro nombre: grupo explícito elegido por el usuario.
- **Selector de rutina en días sin rutina asignada**: También ordena y etiqueta claramente por Set para encontrar rápido el día correspondiente.
- **Compatibilidad de backups**: Backups JSON `v11`, `v12.x` y `v13.0` se restauran sin problemas; cualquier rutina vieja sin `group` se organiza sola por autodetección.

### Mapeo de Interacciones y Transiciones de Estado

- **Cambiar filtro de Set en inicio (`activeGroupFilter`)** → Filtra la vista de *Tus Rutinas* a `ALL` o al grupo seleccionado, mostrando secciones agrupadas cuando es `ALL`.
- **Tocar un chip de Set en modo Archivar (`toggleArchiveGroup(groupKey)`)** → Si todas las rutinas activas de ese Set ya están marcadas, las desmarca; de lo contrario, suma todas las rutinas activas de ese Set a `selectedForArchive`.
- **Restaurar un Set archivado completo (`unarchiveRoutines(ids)`)** → Elimina `archived` en lote para todas las rutinas del Set archivado y las devuelve al instante a *Tus Rutinas*.
- **Tocar chips de Set en el modal de exportación (`selectedExportGroups` / `selectedArchivedExportGroups`)** → Permite alternar `Todos` o combinar múltiples Sets, pasando la lista de `routineIds` filtrados a las funciones de generación de PDF de plantillas, PDF diario y CSV, con títulos y nombres de archivo descriptivos.
