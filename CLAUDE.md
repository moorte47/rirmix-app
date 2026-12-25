# RIRMix: reglas para agentes

- Stack: PWA en HTML, CSS y JavaScript sin framework ni paso de compilación (módulos ES servidos tal cual
  en GitHub Pages). Más adelante se empaqueta con Capacitor. No añadir React, bundlers ni npm en la app.
  Una librería externa se copia como archivo ESM dentro del repo (sin CDN en tiempo de ejecución) y se
  añade a `ARCHIVOS` en `sw.js`.
- Al cambiar archivos de la app, subir el número de `CACHE` en `sw.js`.
- Marca: rojo `#D62828` (`--coral`), negro `#121212`, blanco `#F1EFE8`. Se escribe «RIRMix».
- Animaciones de ejercicios: vídeos MP4 en `animaciones/`, nunca dentro del paquete de la tienda; se bajan
  al verlos o en segundo plano con la app abierta (`guardarAnimaciones` en `app.js`) y se guardan en caché (`sw.js`). Solo se reproducen los vídeos visibles (`app.js`).
- Movimiento: animar solo `transform` y `opacity` salvo motivo claro; respetar
  `prefers-reduced-motion` (versión más suave, no rota). Debe ir fluido en móviles de gama baja.
- Textos de la app en español de España, cercanos y sencillos.
