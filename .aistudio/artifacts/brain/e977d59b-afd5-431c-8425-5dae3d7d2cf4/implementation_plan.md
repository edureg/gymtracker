# Gym Tracker v12.1 — Drop Sets por Rutina, Temporizador 1:30 y Renombrado Seguro

Actualización a **Versión 12.1** que incorpora soporte completo para **Drop Sets configurados por serie dentro de cada rutina o superserie**, ajusta el **temporizador de descanso predeterminado a 1:30**, y permite **renombrar ejercicios sin perder el historial guardado**, manteniendo 100% de compatibilidad con tus rutinas, superseries, respaldos y exportaciones actuales.

## Revisión del Usuario y Decisiones Confirmadas

> [!IMPORTANT]
> Todas las decisiones clave ya fueron confirmadas en la entrevista inicial y guiarán la implementación completa de la Versión 12.1 sin pérdida de datos existentes.

- **Selección de series con Drop Set**: Se define **qué número de serie (o ronda) lleva Drop Set desde la plantilla** de cada rutina o superserie (por ejemplo, marcar Serie 3 o Series 2 y 3).
- **Cantidad de bajadas por serie**: Soporte para **una o más bajadas encadenadas** mediante un botón `+ Bajada` dentro de cada serie marcada como Drop Set.
- **Renombrado de ejercicios**: Disponible tanto desde **Gestionar Ejercicios** (diccionario maestro) como directamente al **editar una rutina**, actualizando el nombre en todas las rutinas donde aparezca sin alterar el historial.
- **Temporizador de descanso**: Tiempo inicial y botón de reinicio en **1:30 (90 segundos)**, manteniendo los botones rápidos en **`-30s` y `+30s`**.
- **Alcance de la versión**: Actualización visible en la aplicación y en los respaldos a **Version 12.1**, con soporte completo en exportación/importación JSON, CSV y reportes PDF.

---

## 1. Resumen y Concepto Principal

- **Qué resuelve**:
  1. **Descanso ágil (1:30)**: Arrancar el cronómetro directamente en `01:30` evita tener que restar 30 segundos en cada pausa entre series o rondas de superseries.
  2. **Drop Sets a nivel rutina/superserie**: Un mismo ejercicio (por ejemplo, *Curl Bíceps con Polea*) puede llevar Drop Set en la Serie 3 dentro de una rutina o superserie específica, y ejecutarse en formato normal en otra rutina distinta, sin mezclarse ni pisarse.
  3. **Corrección y renombrado seguro**: Permite corregir errores de ortografía o renombrar cualquier ejercicio sin romper el vínculo con los entrenamientos pasados ni duplicar registros.
- **Contexto de uso**: Registro rápido con una mano durante el entrenamiento en el gimnasio y ajuste previo de plantillas de rutinas desde el celular o navegador.
- **Valor principal**: Mayor fidelidad al registrar técnicas avanzadas de intensidad (Drop Sets encadenados) y mayor limpieza en tu biblioteca de ejercicios, con cero riesgo de pérdida de datos históricos.

---

## 2. Experiencia de Usuario y Diseño Visual

### Flujos Principales

1. **Temporizador de descanso (1:30)**
   - Al abrir el panel del temporizador, muestra `01:30` por defecto.
   - Los botones `-30s` y `+30s` permiten pasar rápido a `01:00`, `02:00`, etc.
   - El botón de reinicio vuelve a `01:30` (`Reiniciar (1:30)`) y, al llegar a `00:00`, el reinicio automático también queda listo en `01:30`.

2. **Configuración de Drop Sets en la plantilla (Editar Rutina / Agregar Ejercicio)**
   - En cada ejercicio de una rutina —ya sea suelto o miembro de una Superserie— se muestra una fila compacta de **Drop Set por serie** con botones numerados correspondientes a la cantidad de series configuradas (`S1`, `S2`, `S3`…).
   - Al tocar uno o más números (por ejemplo, `S3`), esas series quedan marcadas con Drop Set **exclusivamente en esa rutina**.
   - Si más adelante bajás la cantidad total de series del ejercicio (por ejemplo, de 4 a 3), cualquier marca de Drop Set superior a la nueva cantidad se limpia automáticamente para evitar inconsistencias.
   - También podés elegir las series con Drop Set al momento de agregar un ejercicio nuevo o existente a una rutina o superserie.

3. **Carga de Drop Sets durante el entrenamiento**
   - En las tarjetas de ejercicios sueltos y dentro de las rondas de una **Superserie**, cada serie cuyo número esté marcado con Drop Set en la plantilla muestra una etiqueta sobria `DROP SET` y una subsección integrada para registrar las bajadas de peso:
     - **Bajada 1** lista para completar (`kg` y `reps`), junto a la carga principal de esa serie.
     - Botón **`+ Bajada`** para encadenar `Bajada 2`, `Bajada 3`, etc. dentro de la misma serie, y un control discreto para quitar una bajada sobrante.
   - **Referencia de la última vez**: Si en la sesión anterior registraste bajadas de peso en esa serie, la línea de historial previo las muestra encadenadas junto a la serie principal (por ejemplo: `12×20kg → 10×15kg → 8×10kg`) para que sepas exactamente qué pesos usaste.
   - Si en un entrenamiento anterior ya había bajadas guardadas en una serie, siempre se muestran aunque después desmarques ese número en la plantilla, garantizando que ningún dato cargado quede oculto.

4. **Renombrado seguro de ejercicios**
   - **Desde Gestionar Ejercicios**: Al editar un ejercicio en el diccionario maestro y guardar el nuevo nombre, el cambio se propaga automáticamente al diccionario y a **todas las rutinas** (activas o inactivas) que usen ese ejercicio.
   - **Desde Editar Rutina**: Cada ejercicio (suelto o dentro de una Superserie) suma un botón de edición de nombre en línea (`lápiz`), con confirmación directa (`Guardar` / `Cancelar`) y un aviso claro indicando que el cambio actualiza el nombre en todas las rutinas conservando todo el historial.
   - Validación incorporada: impide guardar nombres vacíos y evita colisiones accidentales con otro ejercicio ya existente.

5. **Exportación, Reportes y Backup/Restauración**
   - **Plantillas de Rutinas (PDF)**: Indica claramente qué series de cada ejercicio (suelto o en Superserie) tienen Drop Set configurado (por ejemplo: `Drop Set: S3`).
   - **Reporte Diario / Evolución (PDF)**: Muestra las bajadas encadenadas al lado de la serie correspondiente (`12×20kg → 10×15kg`).
   - **Exportación / Importación CSV**: Incluye una columna dedicada para bajadas de Drop Set manteniendo retrocompatibilidad total al importar archivos CSV de versiones anteriores.
   - **Backup y Restauración JSON**: Preserva tanto la configuración de `dropSets` por ejercicio en cada rutina como los registros diarios de bajadas encadenadas, etiquetado como `v12.1` y 100% compatible con respaldos de v11 y v12.0.

### Identidad Visual y Ergonomía Móvil

- **Estética coherente**: Se mantiene el tema oscuro de alto contraste existente (`slate-950` / `slate-900`, acento principal `emerald-400` para acciones primarias y progreso, y acento `amber-400` / `orange-400` sobrio para distinguir las filas y marcas de Drop Set sin recargar la tarjeta ni competir con el violeta de las Superseries).
- **Legibilidad numérica**: Todos los campos de peso, repeticiones y tiempos utilizan alineación tabular (`tabular-nums`) para facilitar la lectura rápida entre series.
- **Ergonomía táctil**: Botones de selección de series (`S1`, `S2`…), controles `+ Bajada` y acciones de renombrado diseñados con áreas táctiles cómodas (mínimo 40–44px de alto) y separación limpia para evitar toques accidentales durante el entrenamiento.

---

## 3. Decisiones Clave de Producto y Criterios

- **Drop Sets almacenados en la rutina, no en el ejercicio maestro**
  - *Enfoque elegido*: Guardar un listado de números de serie con Drop Set dentro de la definición de cada ejercicio perteneciente a una rutina específica.
  - *Por qué*: Cumple exactamente con el requisito de que un mismo ejercicio pueda tener Drop Set en una rutina o superserie y no tenerlo en otra, sin duplicar ejercicios ni fragmentar el historial.
  - *Alternativa descartada*: Guardarlo en el diccionario maestro, lo cual aplicaría el Drop Set de forma global a todas las rutinas.

- **Renombrado por ID estable con propagación global**
  - *Enfoque elegido*: Mantener intacto el identificador interno del ejercicio y propagar el nuevo nombre simultáneamente al diccionario maestro y a todas las rutinas configuradas.
  - *Por qué*: Los registros históricos diarios se asocian mediante ese ID interno; al no cambiarlo, todo el historial previo, las comparaciones de "Última vez" y los reportes siguen funcionando sin migraciones destructivas ni pérdida de datos.
  - *Alternativa descartada*: Crear un ejercicio nuevo con el nombre corregido, lo que rompería la continuidad histórica.

- **Bajadas encadenadas opcionales dentro de cada serie registrada**
  - *Enfoque elegido*: Extender el registro de cada serie con una lista opcional de bajadas (`peso` y `reps`), presente solo cuando se cargan datos.
  - *Por qué*: Es 100% retrocompatible con todos los entrenamientos y respaldos JSON anteriores: las series sin Drop Set mantienen exactamente su estructura original.

---

## 4. Arquitectura Técnica y Estrategia de Datos *(Referencia Técnica)*

### Diagrama de Arquitectura y Flujo de Datos

```text
┌─────────────────────────────────────────────────────────────────────────┐
│                       Almacenamiento Local (navegador)                  │
│  ┌──────────────────────┐  ┌───────────────────────┐  ┌──────────────┐  │
│  │ Diccionario Maestro  │  │ Configuración Rutinas │  │ Logs Diarios │  │
│  │ (id -> name, notes)  │  │ (rutinas, superseries,│  │ (fecha ->    │  │
│  │                      │  │  ejercicios, dropSets,│  │  series +    │  │
│  │                      │  │  objetivos)           │  │  drops[])    │  │
│  └──────────┬───────────┘  └───────────┬───────────┘  └──────┬───────┘  │
└─────────────┼──────────────────────────┼─────────────────────┼──────────┘
              │                          │                     │
              ▼                          ▼                     ▼
┌─────────────────────────────────────────────────────────────────────────┐
│                    Estado Principal de la Aplicación                    │
│  • renameExerciseGlobally(id, newName) -> sincroniza Maestro + Rutinas  │
│  • updateExerciseDropSets(routineId, exId, dropSets[])                  │
│  • updateExerciseDropLog(exId, setIdx, dropIdx, field, value)           │
│  • addExerciseDrop / removeExerciseDrop                                 │
└───────┬────────────────────┬────────────────────┬───────────────────────┘
        │                    │                    │
        ▼                    ▼                    ▼
┌───────────────┐  ┌──────────────────┐  ┌────────────────────┐  ┌────────┐
│ Gestión y     │  │ Entrenamiento    │  │ Exportar / Backup  │  │ Timer  │
│ Edición       │  │ Activo           │  │                    │  │        │
│ • Diccionario │  │ • Tarjeta Simple │  │ • Plantillas PDF   │  │ • 1:30 │
│   Maestro     │  │ • Tarjeta        │  │ • Evolución PDF    │  │ • ±30s │
│ • Editor de   │  │   Superserie     │  │ • CSV (retrocomp.) │  │        │
│   Rutinas     │  │   (rondas +      │  │ • JSON v12.1       │  │        │
│ • Alta de     │  │    Drop Sets)    │  │                    │  │        │
│   Ejercicio   │  │                  │  │                    │  │        │
└───────────────┘  └──────────────────┘  └────────────────────┘  └────────┘
```

### Modelo de Datos y Compatibilidad

- **Configuración de ejercicio dentro de una rutina**: Se agrega un campo opcional `dropSets?: number[]` (números de serie en base 1, ordenados y sin duplicados, acotados a la cantidad de series del ejercicio).
- **Registro de una serie en un día entrenado**: Se agrega un campo opcional `drops?: Array<{ weight?: number | string; reps?: number | string }>` dentro de cada serie registrada. Si la serie no tiene bajadas, el campo queda omitido.
- **Compatibilidad hacia atrás**: Cualquier rutina, entrenamiento diario, CSV o respaldo JSON de versiones previas (v11 / v12.0) carga sin necesidad de migración manual.

### Mapa de Interacciones y Mutaciones de Estado

- **Temporizador**: Estado inicial en `90` segundos (`01:30`), reinicio a `90` segundos y botones `-30s` / `+30s` operando con tope mínimo en `0`.
- **Editor de Rutinas y Modal de Alta**:
  - Toggle de series `S1..SN` por ejercicio que actualiza `dropSets` en la rutina activa y persiste inmediatamente.
  - Al modificar la cantidad de series de un ejercicio (o las rondas sincronizadas de una Superserie), se filtran automáticamente los índices de `dropSets` que excedan el nuevo máximo.
  - Edición en línea del nombre del ejercicio con validación (no vacío, sin duplicar otro ejercicio diferente) conectada a `renameExerciseGlobally`.
- **Diccionario Maestro**:
  - La edición de nombre y notas llama a `renameExerciseGlobally` para el nombre (propagando a todas las rutinas) y mantiene la sincronización actual de notas globales.
- **Vista de Entrenamiento (Tarjeta Simple y Tarjeta Superserie)**:
  - Renderiza el bloque de Drop Set en cada serie marcada en `dropSets` (o que ya posea bajadas registradas).
  - Permite editar `kg` y `reps` de cada bajada, agregar nuevas bajadas encadenadas (`+ Bajada`) y eliminar bajadas adicionales, persistiendo cada cambio en el registro diario.
  - Renderiza el historial de la última sesión incluyendo las bajadas encadenadas cuando existan.
- **Exportación e Importación**:
  - Actualización de generadores de PDF (plantillas y reporte diario), exportador/importador CSV y serialización JSON con versión `v12.1`.
