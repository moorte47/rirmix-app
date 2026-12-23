"""Pasa el catálogo de ejercicios del proyecto al formato de la app.

Lee catalogo_ejercicios.json (el que sale de la plantilla del Excel) y escribe datos/catalogo.json.
Uso:  python herramientas/importar_catalogo.py [ruta/a/catalogo_ejercicios.json]

Los IDs no se cambian nunca: el historial de cada usuario se guarda por ID.
"""
import json
import sys
from pathlib import Path

RAIZ = Path(__file__).resolve().parent.parent
ORIGEN = Path(sys.argv[1]) if len(sys.argv) > 1 else Path('/mnt/project-files/rutinas/catalogo_ejercicios.json')
DESTINO = RAIZ / 'datos' / 'catalogo.json'
VERSIONES = RAIZ / 'animaciones' / 'versiones.json'

# Orden en que salen los grupos en el catálogo de la app.
ORDEN_GRUPOS = ['Pecho', 'Espalda', 'Hombro', 'Bíceps', 'Tríceps', 'Antebrazo',
                'Pierna', 'Glúteo', 'Gemelo', 'Abdomen']

# Ejercicios que Marcos ha quitado. Ya no salen en ninguna lista, pero se guardan aparte («retirados»)
# para que los entrenos y rutinas que los usaban sigan enseñando su nombre y sus músculos.
RETIRADOS = {'press-arnold-mancuernas'}


def mayuscula(t):
    t = t.strip()
    return t[:1].upper() + t[1:]


def convertir(e):
    d = {
        'id': e['id'],
        'nombre': e['nombre'],
        'material': e['material'],
        'musculo': e['grupo'],
        'principal': e['enfoque'],
        'musculoPrincipal': e['musculo_principal'],
        'secundarios': [mayuscula(s) for s in e['musculos_secundarios'].split(',') if s.strip()],
        'tipo': e['tipo'],
        'nivel': e['nivel'],
        'unilateral': bool(e['unilateral']),
        'variantes': e['variantes'],
        'comoSeHace': e['como_se_hace'],
        'anatomia': e['anatomia'],
        'genero': ['hombre', 'mujer'],
        'revisado': e['estado'] != 'propuesta',
    }
    # Solo se guarda «animacion» si el archivo no se llama como el ID: por defecto la app busca
    # config.animaciones.carpeta + ID + '.' + formato, y así se puede cambiar de pack en un solo sitio.
    archivo = (e.get('animacion') or '').strip()
    if archivo and archivo.rsplit('.', 1)[0] != e['id']:
        d['animacion'] = archivo
    return d


def main():
    origen = json.loads(ORIGEN.read_text(encoding='utf-8'))
    ids = [e['id'] for e in origen]
    repetidos = {i for i in ids if ids.count(i) > 1}
    if repetidos:
        sys.exit(f'IDs repetidos: {sorted(repetidos)}')
    faltan = [(e['id'], v) for e in origen for v in e['variantes'] if v not in ids]
    if faltan:
        sys.exit(f'Variantes que no existen en el catálogo: {faltan}')

    # Los ejercicios que ya usa alguna rutina o historial no pueden desaparecer.
    retirados, antes = [], {}
    if DESTINO.exists():
        previo = json.loads(DESTINO.read_text(encoding='utf-8'))
        antes = {e['id']: e for e in previo['ejercicios'] + previo.get('retirados', [])}
        retirados = [e for i, e in antes.items() if i in RETIRADOS and i not in ids]
        perdidos = set(antes) - set(ids) - RETIRADOS
        if perdidos:
            sys.exit(f'Estos IDs estaban en la app y ya no están en el catálogo: {sorted(perdidos)}')

    orden = {g: i for i, g in enumerate(ORDEN_GRUPOS)}
    ejercicios = sorted((convertir(e) for e in origen), key=lambda e: orden.get(e['musculo'], 99))
    # Un ejercicio nuevo sin vídeo lleva «esperaVideo»: la app no lo enseña hasta que su vídeo
    # está en animaciones/versiones.json. Los que ya se veían en la app no se esconden nunca.
    con_video = json.loads(VERSIONES.read_text(encoding='utf-8'))
    for e in ejercicios:
        if e['id'] not in con_video and antes.get(e['id'], {'esperaVideo': True}).get('esperaVideo'):
            e['esperaVideo'] = True
    salida = {
        '_comentario': ('Catálogo de ejercicios. NO lo edites a mano: sale de la plantilla del Excel con '
                        'herramientas/importar_catalogo.py. «animacion» solo aparece si el archivo de la animación no se llama '
                        'como el ID; la carpeta y el formato están en config.json (animaciones). '
                        '«revisado» pasa a true cuando Marcos revisa el texto. '
                        '«retirados»: ya no se pueden elegir, pero los entrenos guardados los siguen usando. '
                        '«esperaVideo»: no sale en la app hasta que su vídeo está en animaciones/versiones.json.'),
        'grupos': [g for g in ORDEN_GRUPOS if any(e['musculo'] == g for e in ejercicios)],
        'ejercicios': ejercicios,
        'retirados': retirados,
    }
    DESTINO.write_text(json.dumps(salida, ensure_ascii=False, indent=2) + '\n', encoding='utf-8')
    print(f'{len(ejercicios)} ejercicios escritos en {DESTINO.relative_to(RAIZ)}')


if __name__ == '__main__':
    main()
