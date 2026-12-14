# RIRMix: esqueleto de la app (versión 0.1)

Web instalable (PWA) con las cuatro pestañas: Inicio, Rutina libre, Rutina guiada y Perfil.

Pruébala en el móvil: https://moorte47.github.io/rirmix-app/

## Qué tocar para cambiar cosas (sin saber programar)

| Quiero cambiar... | Archivo |
|---|---|
| Ejercicios (nombre, músculos, material, cómo se hace, anatomía) | Plantilla del Excel → `python herramientas/importar_catalogo.py` → `datos/catalogo.json` |
| Rutinas guiadas (pasos, enfoque, explicación, opciones) | `datos/rutinas.json` |
| Textos de la app (bienvenida, RIR, avisos) | `datos/textos.json` |
| Preguntas de bienvenida, límites Gratis/Pro, pestaña de mujer, códigos Pro de amigos, descanso | `datos/config.json` |
| Una animación | `animaciones/<id-del-ejercicio>.svg` (mismo nombre, se sustituye y listo) |
| Logo e iconos | `iconos/` |

El código está en `js/app.js` (lógica), `css/styles.css` (aspecto), `index.html` y `sw.js` (funcionar sin conexión).
Cuando cambies archivos, sube el número de `CACHE` en `sw.js` (`rirmix-v1` → `rirmix-v2`) para que los móviles cojan la versión nueva.

## Cómo verla en el ordenador

```
cd rirmix-app
python -m http.server 8000
```
Abre http://localhost:8000 (mejor con el modo móvil del navegador: F12 y el icono del móvil).

## Qué hace ya
- Bienvenida con explicación del RIR y las preguntas (género, edad, altura, objetivo).
- Rutina guiada: Hombre / Mujer («Trabajando en progreso»), 3 días gratis, 4 y 5 días con candado Pro. Rutina de prueba «Día 1: Torso». Solo se puede cambiar entre los ejercicios propuestos del paso.
- Catálogo de 101 ejercicios agrupados por músculo, con ficha (cómo se hace, qué trabaja, músculos) también desde el entreno.
- Rutina libre: hasta 3 rutinas en gratis, catálogo con buscador y filtros por músculo y material, menú ⋮ (subir, bajar, reemplazar, eliminar) y reordenar arrastrando el asa ≡.
- Entreno: se guarda en cada toque; si cierras la app vuelves justo donde lo dejaste (también el descanso). Se puede minimizar y seguir desde cualquier pestaña. Series con kg, reps y RIR, ✓ para marcar la serie y temporizador de descanso (+15 s, saltar). Recuerda el último peso.
- Progresión: curva «montaña» con la mejor serie de cada día y calendario del mes. Gratis: 30 días (se guarda todo).
- Perfil: datos, tabla de planes, código Pro de amigos (`AMIGO-RIRMIX`), interruptor para desactivar límites y borrar datos.

## Qué falta (siguientes versiones)
- Servidor y cuentas (FastAPI + SQLite): ahora los datos se guardan solo en el móvil.
- Las 6 animaciones SVG (sale «Animación pendiente» hasta que estén en `animaciones/`).
- Rutinas reales de 3, 4 y 5 días y los textos marcados como EJEMPLO.
- Cobro real, política de privacidad y borrado de cuenta en servidor.
