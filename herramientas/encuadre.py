"""Mira cada animación y apunta en datos/encuadre.json a qué altura empieza el cuerpo (en % del alto del vídeo).
Con eso, las portadas de los entrenos recortan el vídeo sin cortar la cabeza. Pasarlo al añadir o cambiar animaciones.
Uso: python3 herramientas/encuadre.py [id ...]   (sin id, todas). Necesita ffmpeg, numpy."""
import json, subprocess, sys
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
import numpy as np

RAIZ = Path(__file__).resolve().parent.parent
SALIDA = RAIZ / 'datos/encuadre.json'
W, H = 144, 180
# En estas el armazón de la máquina brilla más que el cuerpo: van puestas a mano, mirando el vídeo.
A_MANO = {'press-banca-multipower': 40, 'press-cerrado-multipower': 45, 'press-declinado-multipower': 36, 'press-inclinado-multipower': 36,
          'press-militar-multipower': 20, 'remo-multipower': 30, 'sentadilla-multipower': 18, 'remo-al-menton-polea': 22}

def arriba(ruta):
    crudo = subprocess.run(['ffmpeg', '-v', 'error', '-i', str(ruta), '-vf', f'fps=3,scale={W}:{H}', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-'], capture_output=True, check=True).stdout
    f = np.frombuffer(crudo, np.uint8).reshape(-1, H, W, 3).astype(int)
    # El maniquí es gris claro, o rosado si la luz roja le da por detrás. El suelo y las máquinas tienen menos luz
    # y las barras cromadas son más finas que 5 puntos.
    r, g, b = f[..., 0], f[..., 1], f[..., 2]
    piel = (f.mean(3) > 78) & (abs(g - b) < 26) & (r - g < 95)
    runs = np.stack([piel[:, :, i:W - 4 + i] for i in range(5)]).all(0).any(2)      # fila con 5 puntos seguidos de piel
    filas = np.stack([runs[:, i:H - 4 + i] for i in range(5)]).all(0)                 # y 5 filas seguidas
    return min(int(np.argmax(x)) if x.any() else H for x in filas) * 100 // H

datos = json.loads(SALIDA.read_text()) if SALIDA.exists() else {}
ids = sys.argv[1:] or [p.stem for p in sorted((RAIZ / 'animaciones').glob('*.mp4'))]
with ThreadPoolExecutor(8) as ex:
    for i, y in zip(ids, ex.map(lambda i: arriba(RAIZ / 'animaciones' / f'{i}.mp4'), ids)):
        datos[i] = A_MANO.get(i, min(y, 60))
SALIDA.write_text(json.dumps(dict(sorted(datos.items())), separators=(',', ':')) + '\n')
print(len(ids), 'animaciones')
