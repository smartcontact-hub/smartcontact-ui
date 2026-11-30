#!/usr/bin/env python3
"""
Recorta la fuente de iconos (Material Symbols Outlined, variable) a una lista de nombres (DD-264).

No se llama a mano: lo lanza `npm run icons:subset` (scripts/fuente-iconos.mjs), que decide QUÉ nombres
entran y escribe el manifiesto. Este script solo sabe recortar.

    python3 scripts/fuente-iconos.py <fuente.woff2> <nombres.txt> <salida.woff2>

Qué conserva, y por qué:
  · El glifo de cada nombre, hallado por SU LIGADURA en la propia fuente (no por la tabla de codepoints, que es
    de la variante Rounded y podría no casar con esta versión de Outlined).
  · Su codepoint, si lo tiene, para que el glifo también se pinte por carácter.
  · Las letras, cifras y «_» de las que salen las ligaduras (sin ellas, la ligadura no tiene con qué formarse) y el
    espacio que rodea al nombre en `sc-icon`.
  · La versión rellena de cada glifo: con FILL a 1 la fuente cambia de glifo (no interpola), y sin ella el icono
    relleno saldría hueco.
  · Los cuatro ejes (FILL, wght, GRAD, opsz) intactos: el recorte quita glifos, no variaciones.

Sale con error si algún nombre no tiene glifo en la fuente: mejor parar aquí que pintar una palabra.
Necesita fontTools y brotli:  pip install fonttools brotli
"""
import sys

try:
    from fontTools import subset
    from fontTools.ttLib import TTFont
except ImportError:
    sys.exit('Falta fontTools: pip install fonttools brotli')

# Las letras de las ligaduras y el espacio: el texto del icono lleva espacios alrededor del nombre
# (`{{ glyph() }}` en sc-icon). Si la fuente recortada no los tiene, el navegador los busca en la cara anterior de
# la misma familia, la entera del DS, y la descarga.
LETRAS = 'abcdefghijklmnopqrstuvwxyz0123456789_ '


def ligaduras(fuente):
    """Secuencia de glifos de entrada (tupla) → glifo de salida, de todas las sustituciones de ligadura."""
    mapa = {}
    for lookup in fuente['GSUB'].table.LookupList.Lookup:
        for sub in lookup.SubTable:
            sub = getattr(sub, 'ExtSubTable', sub)
            for primero, ligs in getattr(sub, 'ligatures', {}).items():
                for lig in ligs:
                    mapa[(primero, *lig.Component)] = lig.LigGlyph
    return mapa


def alternativas(fuente):
    """Glifo → su alternativa, de las sustituciones simples. Son las del eje FILL: con FILL ≥ 0,99 la fuente no
    interpola, CAMBIA el glifo por su versión rellena (`FeatureVariations` del GSUB). Sin ellas, un icono relleno se
    pintaría hueco."""
    mapa = {}
    for lookup in fuente['GSUB'].table.LookupList.Lookup:
        for sub in lookup.SubTable:
            sub = getattr(sub, 'ExtSubTable', sub)
            for entrada, salida in getattr(sub, 'mapping', {}).items():
                mapa.setdefault(entrada, set()).add(salida)
    return mapa


def main(origen, lista, destino):
    nombres = [n for n in open(lista, encoding='utf-8').read().split() if n]
    # Sin sellar la fecha al guardar: el mismo recorte da el mismo fichero (el manifiesto guarda su sha256).
    fuente = TTFont(origen, recalcTimestamp=False)
    cmap = fuente.getBestCmap()
    inverso = {}
    for cp, glifo in cmap.items():
        inverso.setdefault(glifo, cp)
    ligs = ligaduras(fuente)

    glifos, codepoints, sin_glifo = set(), set(), []
    for nombre in nombres:
        entrada = tuple(cmap.get(ord(c)) for c in nombre)
        glifo = ligs.get(entrada) if None not in entrada else None
        if not glifo:
            sin_glifo.append(nombre)
            continue
        glifos.add(glifo)
        if glifo in inverso:
            codepoints.add(inverso[glifo])
    if sin_glifo:
        sys.exit(f'Sin ligadura en la fuente: {", ".join(sin_glifo)}')
    alt = alternativas(fuente)
    pendientes = list(glifos)
    while pendientes:
        for otro in alt.get(pendientes.pop(), ()):
            if otro not in glifos:
                glifos.add(otro)
                pendientes.append(otro)

    opciones = subset.Options()
    opciones.flavor = 'woff2'
    opciones.layout_features = ['liga', 'rlig', 'rclt', 'calt']
    # Sin cierre de ligaduras: con él, las letras arrastran las 4.000 ligaduras de la fuente y no recorta nada.
    opciones.layout_closure = False
    opciones.notdef_outline = True
    opciones.name_IDs = ['*']
    opciones.name_languages = ['*']
    recorte = subset.Subsetter(opciones)
    recorte.populate(glyphs=sorted(glifos), text=LETRAS, unicodes=sorted(codepoints))
    recorte.subset(fuente)
    fuente.save(destino)

    quedan = ligaduras(fuente)
    faltan = [n for n in nombres if tuple(fuente.getBestCmap().get(ord(c)) for c in n) not in quedan]
    if faltan:
        sys.exit(f'El recorte perdió la ligadura de: {", ".join(faltan)}')
    rellenos = alternativas(fuente)
    huecos = [n for n in nombres if alt.get(ligs[tuple(cmap.get(ord(c)) for c in n)]) and not rellenos.get(quedan[tuple(fuente.getBestCmap().get(ord(c)) for c in n)])]
    if huecos:
        sys.exit(f'El recorte perdió la versión rellena de: {", ".join(huecos)}')
    print(f'{len(nombres)} iconos, {len(quedan)} ligaduras, {len(fuente.getGlyphOrder())} glifos')


if __name__ == '__main__':
    if len(sys.argv) != 4:
        sys.exit(__doc__)
    main(*sys.argv[1:])
