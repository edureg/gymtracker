# Gym Tracker v12.2 — Tonos de Largada (3-2-1-YA) para Auriculares en Android

Actualización a **Versión 12.2** que incorpora una secuencia sonora estilo largada de Fórmula 1 (**3 tonos cortos en 3, 2, 1 y 1 tono largo agudo al llegar a 0**) diseñada para escucharse nítida sobre Spotify o YouTube Music en auriculares Android sin pausar tu música ni tener que mirar la pantalla.

## Revisión del Usuario y Decisiones Confirmadas

> [!IMPORTANT]
> Todas las preferencias ya fueron confirmadas y guiarán la implementación de la Versión 12.2 manteniendo intacto el resto de la app.

- **Alcance de la señal sonora**: Activa en **ambas cuentas regresivas** — el **Temporizador de descanso** y la **preparación (`Prep`) del Cronómetro**.
- **Secuencia de tonos**: **3 tonos cortos (`3`, `2`, `1`) + 1 tono largo y agudo al llegar a `0`**, acompañado de vibración sincronizada en Android.
- **Plataforma objetivo**: Optimizado para **Android** con auriculares mientras suena Spotify o YouTube Music en segundo plano.
- **Controles adicionales**: Incluye un botón de **Probar sonido** (para validar el volumen sobre tu música al instante) y un botón de **Silenciar / Activar sonido** con preferencia guardada.
- **Versión**: Subida visible de la app y respaldos a **Version 12.2**.

---

## 1. Resumen y Concepto Principal

- **Qué resuelve**: Te permite apoyar el celular o seguir con la vista en el equipo mientras escuchás música con auriculares, sabiendo con precisión exacta cuándo faltan 3 segundos para arrancar la serie o el ejercicio cronometrado.
- **Contexto de uso**: Entrenamiento en gimnasio con celular Android, auriculares Bluetooth o cableados y Spotify / YouTube Music sonando continuamente.
- **Valor principal**: Cero interrupción de tu música, cero dependencia visual de la pantalla en los últimos segundos de descanso, y señal auditiva inequívoca para largar justo a tiempo.

---

## 2. Experiencia de Usuario y Diseño Visual

### Flujos Principales

1. **Cuenta regresiva en el Temporizador de descanso (`01:30 → 00:00`)**
   - Al tocar **Play**, el panel desbloquea el motor de audio de inmediato y activa el mantenimiento de pantalla despierta (**Wake Lock**) mientras corre el conteo.
   - Al entrar en los últimos 3 segundos (`00:03`, `00:02`, `00:01`), los números toman un acento visual cálido (`amber-400`) y suena un **tono corto y nítido** en cada segundo junto a una vibración breve.
   - Al llegar a `00:00`, suena el **tono largo y más agudo** de largada junto a una vibración más marcada, avisándote que terminó el descanso.

2. **Cuenta regresiva de preparación en el Cronómetro (`Prep: 15s → 0s`)**
   - Al iniciar el Cronómetro con tiempo de preparación, ocurre exactamente la misma secuencia de largada en los últimos `3`, `2`, `1` segundos y el tono largo agudo en `0`, momento en que el cronómetro comienza a contar hacia arriba automáticamente.
   - Si ajustás el `Prep` a `0s`, el cronómetro arranca directo sin tonos previos.

3. **Probar sonido y Silenciar**
   - Debajo del botón de reinicio del panel del temporizador se agrega una barra compacta y táctil con dos controles discretos:
     - **Botón Silencio / Sonido**: alterna entre sonido activo y silenciado (se recuerda entre sesiones).
     - **Botón Probar sonido**: dispara una secuencia rápida de prueba (`pip - pip - pip - PIII`) para que puedas regular el volumen con tus auriculares y Spotify sonando antes de empezar.

### Identidad Visual y Ergonomía Móvil

- **Estética coherente**: Se conserva el diseño oscuro full-screen de alto contraste del panel del temporizador (`slate-950/95`), manteniendo el protagonismo absoluto de los dígitos gigantes en `tabular-nums`.
- **Feedback visual en los últimos 3 segundos**: Transición limpia del color del dígito en `3`, `2`, `1` a `amber-400` para reforzar la cuenta regresiva incluso con visión periférica, sin animaciones exageradas ni distracciones.
- **Ergonomía táctil**: Los controles de audio (`Sonido` y `Probar sonido`) tienen altura mínima de `44px`, separación cómoda y etiquetas claras en castellano argentino.

---

## 3. Decisiones Clave de Producto y Criterios

- **Síntesis pura con Web Audio API (sin archivos MP3/WAV)**
  - *Enfoque elegido*: Generar los tonos mediante osciladores senoidales/triangulares controlados con envolvente suave (ataque/caída sin chasquidos) en un único `AudioContext` reutilizable.
  - *Por qué*: En Android Chrome, Web Audio API se mezcla directamente sobre Spotify y YouTube Music **sin robar el foco multimedia ni pausar la canción** (algo que sí suele pasar con etiquetas `<audio>` tradicionales), además de funcionar 100% offline y con latencia casi nula.
  - *Alternativa descartada*: Reproducir audios MP3 embebidos, que suelen pausar apps de música en Android y pueden fallar por políticas de autoplay.

- **Precisión temporal basada en reloj real + Screen Wake Lock**
  - *Enfoque elegido*: Calcular el tiempo restante contra un timestamp objetivo (`Date.now()`) y solicitar `navigator.wakeLock.request('screen')` mientras la cuenta regresiva esté activa.
  - *Por qué*: Evita que la pantalla se apague en medio de un descanso de 90 segundos (lo que suspendería el audio en el navegador) y garantiza que los tonos `3-2-1-0` suenen a ritmo exacto sin atrasos ni repeticiones.

- **Frecuencias calibradas para sobresalir sobre música**
  - *Enfoque elegido*: Tonos cortos en `~740 Hz` (`140 ms`) para `3`, `2`, `1` y tono largo en `~1320 Hz` (`600 ms`) para `0`, con leve refuerzo armónico y ganancia controlada para máxima claridad sin saturar ni lastimar el oído.
  - *Por qué*: El contraste de casi una octava entre los 3 avisos previos y la señal de largada es inconfundible incluso con música de gimnasio a volumen medio-alto.

---

## 4. Arquitectura Técnica y Estrategia de Datos *(Referencia Técnica)*

### Diagrama de Arquitectura y Flujo de Audio

```text
┌────────────────────────────────────────────────────────────────────────┐
│                        Panel del Temporizador                          │
│  ┌──────────────────────────┐    ┌──────────────────────────────────┐  │
│  │ Modo Temporizador (1:30) │    │ Modo Cronómetro (Prep -> Conteo) │  │
│  │ • Reloj por timestamp    │    │ • Prep regresivo por timestamp   │  │
│  │ • Dispara cues 3,2,1,0   │    │ • Dispara cues 3,2,1,0 -> Start  │  │
│  └────────────┬─────────────┘    └────────────────┬─────────────────┘  │
│               └─────────────────┬─────────────────┘                    │
│                                 ▼                                      │
│  ┌──────────────────────────────────────────────────────────────────┐  │
│  │               Controlador de Señales y Pantalla                  │  │
│  │  • Motor Web Audio (AudioContext único desbloqueado en Play)     │  │
│  │    ├─ playCountdownTick()  -> 740 Hz corto (140 ms) + vibración  │  │
│  │    ├─ playCountdownGo()    -> 1320 Hz largo (600 ms) + vibración │  │
│  │    └─ playCountdownPreview() -> secuencia rápida de prueba       │  │
│  │  • Screen Wake Lock (activo en cuenta regresiva, libre al parar) │  │
│  │  • Preferencia de silencio persistida en almacenamiento local    │  │
│  └──────────────────────────────────────────────────────────────────┘  │
└────────────────────────────────────────────────────────────────────────┘
```

### Modelo de Datos y Estado

- **Preferencia de sonido**: Clave simple en almacenamiento local (`gym_timer_muted`) que persiste si el usuario activó el modo silencio; por defecto el sonido viene activado.
- **Control anti-duplicado de tonos**: Referencia interna que registra el último segundo anunciado (`lastCueRef`) para garantizar que cada marca (`3`, `2`, `1`, `0`) suene exactamente una vez aunque se pause, reanude o ajuste el tiempo con `-30s` / `+30s` / `-5s` / `+5s`.

### Mapa de Interacciones y Mutaciones de Estado

- **Play / Reanudar (Temporizador o Cronómetro)**: Llama de inmediato a `unlockAudio()` dentro del evento táctil del usuario, calcula `targetEndTime = Date.now() + remainingSeconds * 1000`, solicita Wake Lock y arranca el tick de alta frecuencia (`100 ms`) que deriva el segundo restante exacto.
- **Ajustes rápidos (`-30s`, `+30s`, `-5s`, `+5s`)**: Si el conteo está corriendo, desplazan `targetEndTime` en caliente y resetean `lastCueRef` si el tiempo vuelve a superar los 3 segundos.
- **Silenciar / Activar**: Actualiza el estado visual del botón y guarda en `localStorage`; cuando está silenciado se omiten los tonos de audio pero se mantiene la vibración táctil del celular.
- **Probar sonido**: Desbloquea el `AudioContext` y reproduce una vista previa compacta (`3-2-1-YA` en ~1,3 s) cancelando cualquier prueba previa si se toca dos veces seguidas.
- **Limpieza al pausar / reiniciar / cerrar**: Libera el Screen Wake Lock y cancela temporizadores pendientes sin dejar recursos abiertos.
