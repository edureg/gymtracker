# Gym Tracker v12.3 — Precalentamiento por Rutina y Superserie

Actualización a **Versión 12.3** que suma soporte completo para **Precalentamiento (series de aproximación)** configurado exclusivamente dentro de cada rutina o superserie —independiente del diccionario global de ejercicios, igual que los Drop Sets—, con series registrables (`P1`, `P2`…) separadas de las series efectivas y reflejadas en todos tus reportes y respaldos.

## Revisión del Usuario y Decisiones Confirmadas

> [!IMPORTANT]
> Todas las decisiones de diseño ya fueron confirmadas en la entrevista inicial y guiarán la implementación de la Versión 12.3 sin afectar ningún dato existente.

- **Interacción al entrenar**: **Series registrables (`P1`, `P2`…)** con campos de `Reps`, `Kg` (y `Seg` si aplica) más tilde de completado, acompañadas por la **nota guía** del precalentamiento e historial de la última sesión.
- **Configuración en plantilla**: **Cantidad de series de precalentamiento (`0`, `1`, `2`…)** + **nota guía libre** por ejercicio dentro de cada rutina (no se arrastra entre rutinas distintas).
- **Ubicación en Superseries**: **Bloque dedicado de "Precalentamiento previo" arriba de la Ronda 1**, manteniendo las rondas efectivas limpias.
- **Exportaciones y respaldos**: Incluido y separado claramente de las series efectivas en **PDF de plantillas**, **PDF diario de evolución**, **CSV** (exportación e importación retrocompatible) y **backup JSON (`v12.3`)**.
- **Versión**: Subida visible en la app y en los backups a **Version 12.3**.

---

## 1. Resumen y Concepto Principal

- **Qué resuelve**: Un mismo ejercicio puede requerir 1 o 2 series progresivas de aproximación (o tanteo de tendón/articulación) cuando abre una rutina, y no requerir ningún precalentamiento en otra rutina donde ya llegás caliente desde un ejercicio anterior.
- **Contexto de uso**: Planificación de plantillas con pautas claras de aproximación (% de carga, pausas cortas, avisos condicionales por molestias) y registro rápido durante la sesión sin mezclar el volumen de calentamiento con tus series efectivas.
- **Valor principal**: Separación limpia entre calentamiento y trabajo efectivo tanto en la pantalla de entrenamiento como en tu historial y reportes, con 100% de compatibilidad hacia atrás.

---

## 2. Experiencia de Usuario y Diseño Visual

### Flujos Principales

1. **Configuración en el Editor de Plantilla y al Añadir Ejercicio**
   - Cada ejercicio de una rutina —suelto o integrante de una Superserie— incorpora un control compacto de **Precalentamiento (solo esta rutina)** con un selector numérico (`0`, `1`, `2`…).
   - Al elegir `1` o más series, se despliega el campo de **Nota guía de precalentamiento** donde podés anotar pautas concretas (por ejemplo: *"Obligatorio — S1: 30 kg (50%) × 8 (45 s) | S2: 45–50 kg (80%) × 3–5 (1 min)"* o *"Tanteo de codo: 20–25 kg × 6–8"*).
   - Al elegir un ejercicio existente desde el repositorio para agregarlo a otra rutina, **no** se copia su precalentamiento de otras rutinas: siempre arranca en `0` para que decidas si en esa rutina puntual hace falta o no.

2. **Entrenamiento — Tarjeta de Ejercicio Suelto**
   - Si el ejercicio tiene precalentamiento configurado (o ya tiene series de precalentamiento cargadas ese día), aparece arriba de las series efectivas una sección diferenciada **"Precalentamiento"** con tono cian/celeste sobrio (`sky-400`):
     - Muestra la **nota guía** de precalentamiento.
     - Lista las filas registrables **`P1`**, **`P2`**… con `Reps`, `Kg` (y `Seg` si el ejercicio registra tiempo) y botón de tilde circular, más el historial de la última vez que hiciste esa serie de aproximación.
   - Debajo, un subtítulo discreto **"Series efectivas"** separa visualmente las series principales (`#1`, `#2`, `#3`…) con sus Drop Sets e historial propio, sin mezclarlas nunca.

3. **Entrenamiento — Tarjeta de Superserie**
   - Si uno o más ejercicios de la Superserie llevan precalentamiento, aparece un bloque dedicado **"Precalentamiento previo"** inmediatamente antes de **`Ronda 1 de N`**.
   - Dentro de ese bloque se muestran únicamente los ejercicios que requieren calentamiento, con su letra identificatoria (`A`, `B`…), su nota guía y sus filas registrables (`P1`, `P2`…) con referencia de última sesión.
   - A continuación continúan normalmente `Ronda 1`, `Ronda 2`, etc. con las series efectivas y sus Drop Sets.

4. **Reportes y Respaldo / Restauración**
   - **PDF de Plantillas**: Muestra cuántas series de precalentamiento tiene cada ejercicio en esa rutina junto con su nota guía (claramente diferenciada de las aclaraciones técnicas globales y del objetivo).
   - **PDF Diario de Evolución**: Lista las series de precalentamiento antes de las series efectivas etiquetadas como `Precal. 1`, `Precal. 2` con un sombreado suave distinto al de `Serie 1` / `Ronda 1`.
   - **Exportación / Importación CSV**: Exporta las filas de precalentamiento usando el identificador `P1`, `P2`… en la columna `Serie` (manteniendo intacta la estructura de columnas para máxima compatibilidad) y las restaura automáticamente en el bloque de precalentamiento al reimportar.
   - **Backup / Restauración JSON (`v12.3`)**: Guarda y restaura la configuración de precalentamiento por rutina y todos los registros diarios cargados, 100% compatible con respaldos de versiones anteriores.

### Identidad Visual y Ergonomía Móvil

- **Código cromático coherente y sin ruido**:
  - **Verde esmeralda (`emerald-400`)**: Series efectivas completadas, Superseries y acciones primarias.
  - **Ámbar (`amber-400`)**: Drop Sets y objetivos para la próxima sesión.
  - **Celeste / Cian suave (`sky-400`)**: Precalentamiento (`P1`, `P2`… y notas guía), logrando distinguir de un vistazo las 3 fases de carga sin sobrecargar la vista.
- **Ergonomía táctil**: Todos los inputs de precalentamiento mantienen altura mínima de `44px`, alineación numérica `tabular-nums` y tildes de `44×44px` cómodos para usar con una sola mano.

---

## 3. Decisiones Clave de Producto y Criterios

- **Precalentamiento guardado en la rutina, nunca en el ejercicio maestro**
  - *Enfoque elegido*: Almacenar `warmupSets` y `warmupNotes` únicamente en la instancia del ejercicio dentro de cada rutina.
  - *Por qué*: Respeta exactamente que un ejercicio pueda llevar 2 series de aproximación en una rutina y ninguna en otra (por ejemplo, cuando ya venís caliente del ejercicio anterior).

- **Almacenamiento diario separado de las series efectivas**
  - *Enfoque elegido*: Guardar las series de precalentamiento registradas en un sub-bloque propio (`warmups`) dentro del registro diario de cada ejercicio, separado de las claves numéricas `1, 2, 3…` de las series efectivas.
  - *Por qué*: Evita cualquier colisión con las series efectivas, mantiene intacto el historial de "Última vez" para las series de trabajo y garantiza compatibilidad total con todos los backups anteriores.

- **Identificador `P1`, `P2` en CSV sin romper columnas previas**
  - *Enfoque elegido*: Reutilizar la columna `Serie` del CSV con el prefijo `P` (`P1`, `P2`) para distinguir precalentamiento de las series efectivas (`1`, `2`, `3`).
  - *Por qué*: Mantiene las tablas legibles en Excel/Google Sheets sin ensanchar el archivo con columnas vacías y conserva retrocompatibilidad total al importar CSVs de v11/v12.

---

## 4. Arquitectura Técnica y Estrategia de Datos *(Referencia Técnica)*

### Diagrama de Arquitectura y Flujo de Datos

```text
┌─────────────────────────────────────────────────────────────────────────┐
│                       Almacenamiento Local (navegador)                  │
│  ┌──────────────────────┐  ┌───────────────────────┐  ┌──────────────┐  │
│  │ Diccionario Maestro  │  │ Configuración Rutinas │  │ Logs Diarios │  │
│  │ (sin precalentamiento│  │ (por ejercicio:       │  │ (por ejerc.: │  │
│  │  ni drop sets)       │  │  warmupSets,          │  │  warmups{},  │  │
│  │                      │  │  warmupNotes,         │  │  1..N +      │  │
│  │                      │  │  dropSets, objetivos) │  │  drops[])    │  │
│  └──────────┬───────────┘  └───────────┬───────────┘  └──────┬───────┘  │
└─────────────┼──────────────────────────┼─────────────────────┼──────────┘
              │                          │                     │
              ▼                          ▼                     ▼
┌─────────────────────────────────────────────────────────────────────────┐
│                    Estado Principal de la Aplicación                    │
│  • updateWarmupLog(exId, warmupIdx, field, val)                         │
│  • toggleWarmupDone(exId, warmupIdx)                                    │
│  • Detección de actividad del día e historial previo (incluye warmups)  │
└───────┬──────────────────────────┬───────────────────────────┬──────────┘
        │                          │                           │
        ▼                          ▼                           ▼
┌───────────────┐        ┌───────────────────┐       ┌────────────────────┐
│ Plantillas    │        │ Entrenamiento     │       │ Exportar / Backup  │
│ • Editor de   │        │ • Tarjeta Simple  │       │ • Plantillas PDF   │
│   Rutina      │        │   (Precal. ->     │       │ • Evolución PDF    │
│ • Modal Alta  │        │    Efectivas)     │       │   (Precal. 1..N)   │
│   (arranca 0) │        │ • Superserie      │       │ • CSV (P1, P2...)  │
│               │        │   (Bloque previo  │       │ • JSON v12.3       │
│               │        │    antes Ronda 1) │       │                    │
└───────────────┘        └───────────────────┘       └────────────────────┘
```

### Modelo de Datos y Compatibilidad

- **Ejercicio dentro de una rutina**: Dos campos opcionales — `warmupSets?: number` (entero `>= 1` cuando está activo; omitido si es `0`) y `warmupNotes?: string` (guía libre de aproximación).
- **Registro diario de un ejercicio**: Campo opcional `warmups?: Record<number, SetData>` indexado en base 1 (`1`, `2`, `3`…), totalmente independiente de las series efectivas.
- **Compatibilidad hacia atrás**: Todos los campos son opcionales; cualquier rutina, entrenamiento o backup de versiones anteriores (v11 / v12.0 / v12.1 / v12.2) continúa funcionando sin migración.

### Mapa de Interacciones y Mutaciones de Estado

- **Editor de Rutina y Modal de Alta**: Stepper `-` / `+` para `warmupSets` y campo de `warmupNotes`; si el usuario vuelve `warmupSets` a `0`, se limpia `warmupSets` (y opcionalmente oculta el campo manteniendo la interfaz limpia).
- **Tarjetas de Entrenamiento (Simple y Superserie)**:
  - Calculan la cantidad visible de filas de precalentamiento como el máximo entre `exercise.warmupSets || 0` y los índices ya registrados en `dayLog[ex.id]?.warmups` para ese día, asegurando que datos históricos cargados nunca queden ocultos aunque después edites la plantilla.
  - Al ingresar `reps`, `weight` o `time` en una serie de precalentamiento, se marca automáticamente como completada (`done: true`) y se guarda inmediatamente en el registro del día.
- **Historial de "Última vez"**: Busca también `lastSession.warmups?.[idx]` y muestra debajo de cada fila `P1`, `P2`… qué peso y repeticiones usaste en tu sesión anterior.
- **Exportación e Importación**: Actualización completa de PDF de plantillas, PDF diario, CSV con soporte `P1`/`P2` y backup JSON versión `v12.3`.
