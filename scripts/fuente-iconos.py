#!/usr/bin/env python3
"""
El molde de los iconos (DD-287): saca de Material Symbols la fuente de iconos del DS, una sola para todas las apps,
con cada glifo ajustado a su caja desde el origen.

No se llama a mano: lo lanza `npm run icons:subset` (scripts/fuente-iconos.mjs), que decide QUÉ nombres entran y
escribe el manifiesto. Este script solo sabe recortar y ajustar.

    python3 scripts/fuente-iconos.py <outlined.woff2> <rounded.woff2> <nombres.txt> <salida.woff2> <informe.json>

Qué hace, por orden:
  1. RECORTE (DD-264). El glifo de cada nombre, hallado por SU LIGADURA en la propia fuente; su codepoint, si lo
     tiene; su versión rellena (con FILL a 1 la fuente CAMBIA de glifo, no interpola); y las letras, cifras, «_» y
     espacio de los que salen las ligaduras.
  2. EL TRAZO DEL TEXTO. Fija `opsz` 24 y `GRAD` 0 (el dibujo canónico de Material, el mismo en todas las tallas) y
     deja `wght` entre 400 y 600, los pesos del texto (regular, medium, semibold; sin 700, DD-188): el icono que
     acompaña a un texto lleva su peso (DD-189). FILL sigue variable (0 contorno, 1 relleno).
  3. EL «+» REDONDEADO (DD-240). Sale de Material Symbols Rounded y entra en la misma fuente, en lugar del de
     Outlined: una cara, no dos.
  4. LA CAJA. Material dibuja en un lienzo de 24 con una zona útil de 20 (2 de margen por lado), y cada forma sobre su
     silueta de referencia: el círculo llena los 20, el cuadrado 18, las flechas menos. El molde lleva esa zona útil a
     la caja entera (×24/20, alrededor del centro), así que la caja que maqueta la pantalla es la que pinta el icono y
     las proporciones de Material se quedan como son.
  5. LAS EXCEPCIONES. Lo que Material deja entrar en el margen (`groups`, `hub`, `key`, `warning`…), y con 600 hasta
     el círculo, se saldría de la caja. Se encoge lo justo para tocarla, alrededor del centro, y se dibuja con más peso
     para que su trazo, ya encogido, mida lo que el de los demás con ese peso. Cada peso de los extremos (400 y 600) se
     ajusta por su lado y la fuente interpola entre los dos: todo lo de en medio cae dentro, porque cae entre dos
     dibujos que caben.

El informe (JSON) dice de cada nombre su glifo, su ajuste (1 = sin excepción), el peso con que se dibujó y su tinta
en unidades del lienzo de 24, para la hoja de contactos y el manifiesto.

Sale con error si algún nombre no tiene glifo, si un glifo es compuesto (no se sabría ajustar) o si, ya ajustado,
algo de tinta queda fuera de la caja: mejor parar aquí que pintar mal.
Necesita fontTools y brotli:  pip install fonttools brotli
"""
import io
import json
import sys

try:
    from fontTools import subset
    from fontTools.pens.boundsPen import BoundsPen
    from fontTools.ttLib import TTFont
    from fontTools.varLib import instancer
except ImportError:
    sys.exit('Falta fontTools: pip install fonttools brotli')

# Las letras de las ligaduras y el espacio: el texto del icono lleva espacios alrededor del nombre
# (`{{ glyph() }}` en sc-icon). Si la fuente no los tiene, el navegador los busca en otra.
LETRAS = 'abcdefghijklmnopqrstuvwxyz0123456789_ '
FIJOS = {'GRAD': 0, 'opsz': 24}
PESOS_DEL_TEXTO = (400, 600)  # los extremos del eje que se queda; 500 cae entre los dos
LIENZO = 960  # unidades por eme de Material Symbols: el lienzo de 24 son 960 (40 por unidad)
CENTRO = LIENZO / 2
UNIDAD = LIENZO / 24
ZONA_UTIL = 20  # de las 24 del lienzo
S0 = 24 / ZONA_UTIL
# El trazo de Material con `wght` 400 y `opsz` 24 mide 2 unidades del lienzo: el alto de `remove`.
TRAZO = 2.0
PESOS = range(400, 701, 5)  # de donde sale el dibujo de una excepción (con más peso que el nominal)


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


def glifo_de(fuente, nombre):
    cmap = fuente.getBestCmap()
    entrada = tuple(cmap.get(ord(c)) for c in nombre)
    return None if None in entrada else ligaduras(fuente).get(entrada)


def recortar(fuente, nombres):
    """El recorte de DD-264: los glifos de los nombres, sus rellenos, sus codepoints y las letras."""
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
    opciones.layout_features = ['liga', 'rlig', 'rclt', 'calt']
    # Sin cierre de ligaduras: con él, las letras arrastran las 4.000 ligaduras de la fuente y no recorta nada.
    opciones.layout_closure = False
    opciones.notdef_outline = True
    opciones.name_IDs = ['*']
    opciones.name_languages = ['*']
    recorte = subset.Subsetter(opciones)
    recorte.populate(glyphs=sorted(glifos), text=LETRAS, unicodes=sorted(codepoints))
    recorte.subset(fuente)


def a_bytes(fuente):
    datos = io.BytesIO()
    fuente.save(datos)
    return datos.getvalue()


def instancia(datos, **ejes):
    """La fuente con unos ejes fijos, y una lista de variaciones por glifo (vacía si no varía: el instanciador quita
    las vacías y `getGlyphSet` las pide)."""
    fuente = instancer.instantiateVariableFont(TTFont(io.BytesIO(datos), recalcTimestamp=False), ejes)
    if 'gvar' in fuente:
        variaciones = fuente['gvar'].variations
        fuente['gvar'].variations = {g: list(variaciones.get(g, [])) for g in fuente.getGlyphOrder()}
    return fuente


def caja_tinta(conjuntos, glifos):
    """Unión de las cajas de tinta de unos glifos en varios juegos de glifos (FILL 0 y FILL 1)."""
    cajas = []
    for juego in conjuntos:
        for glifo in glifos:
            lapiz = BoundsPen(juego)
            juego[glifo].draw(lapiz)
            if lapiz.bounds:
                cajas.append(lapiz.bounds)
    if not cajas:
        return None
    return (min(c[0] for c in cajas), min(c[1] for c in cajas), max(c[2] for c in cajas), max(c[3] for c in cajas))


def ajuste_de(caja):
    """Lo que hay que encoger, además de S0, para que la tinta no salga del lienzo (1 = nada). Una excepción se queda a
    2 unidades del borde (0,03 px en una caja de 14): el redondeo de los puntos y de sus deltas a enteros no la saca."""
    lejos = max(CENTRO - caja[0], caja[2] - CENTRO, CENTRO - caja[1], caja[3] - CENTRO)
    return 1.0 if S0 * lejos <= CENTRO else (CENTRO - 2) / (S0 * lejos)


def copiar_glifo(destino, origen, glifo, glifo_origen=None):
    glifo_origen = glifo_origen or glifo
    destino['glyf'][glifo] = origen['glyf'][glifo_origen]
    destino['gvar'].variations[glifo] = origen['gvar'].variations.get(glifo_origen, []) if 'gvar' in origen else []
    destino['hmtx'][glifo] = origen['hmtx'][glifo_origen]


def escalar(fuente, glifo, s):
    """Escala un glifo alrededor del centro del lienzo, con sus variaciones (las de FILL): un cambio afín de los
    puntos es el mismo cambio en sus deltas, sin mover las del avance."""
    tabla = fuente['glyf']
    g = tabla[glifo]
    if g.isComposite():
        sys.exit(f'{glifo}: glifo compuesto, el molde no lo sabe ajustar')
    if g.numberOfContours == 0:
        return
    puntos = g.coordinates
    for i in range(len(puntos)):
        x, y = puntos[i]
        puntos[i] = (CENTRO + s * (x - CENTRO), CENTRO + s * (y - CENTRO))
    puntos.toInt()
    g.recalcBounds(tabla)
    n = len(puntos)
    for variacion in fuente['gvar'].variations.get(glifo, []):
        variacion.coordinates = [
            d if d is None or i >= n else (round(d[0] * s), round(d[1] * s)) for i, d in enumerate(variacion.coordinates)
        ]
    avance, _ = fuente['hmtx'][glifo]
    fuente['hmtx'][glifo] = (avance, g.xMin)


def trazo(peso, alto_remove):
    """El trazo, en unidades del lienzo, con un peso: el alto de `remove`, una raya."""
    return alto_remove[peso] / UNIDAD


def puntos(fuente, glifo):
    coords, _, _ = fuente['glyf'][glifo].getCoordinates(fuente['glyf'])
    return [tuple(p) for p in coords]


class Origen:
    """Una fuente variable recortada de la que salen dibujos: sus juegos de glifos para medir y sus instancias fijas
    (peso y FILL) para leer los puntos."""

    def __init__(self, datos):
        self.datos = datos
        self.variable = TTFont(io.BytesIO(datos), recalcTimestamp=False)
        self._juegos, self._fijas = {}, {}

    def juegos(self, peso):
        if peso not in self._juegos:
            self._juegos[peso] = [self.variable.getGlyphSet(location={**FIJOS, 'wght': peso, 'FILL': f}) for f in (0, 1)]
        return self._juegos[peso]

    def fija(self, peso, relleno):
        clave = (peso, relleno)
        if clave not in self._fijas:
            self._fijas[clave] = instancia(self.datos, **FIJOS, wght=peso, FILL=relleno)
        return self._fijas[clave]


def plan(origen, grupo, nominal, alto_remove):
    """Para un grupo de glifos (el icono y su relleno) y un peso nominal: de qué peso sale el dibujo, cuánto se encoge
    además de S0 y su tinta. Sin excepción, el peso nominal y 1."""
    caja = caja_tinta(origen.juegos(nominal), grupo)
    extra = ajuste_de(caja)
    if extra >= 1:
        return nominal, 1.0, caja
    objetivo = trazo(nominal, alto_remove)
    mejor = None
    for candidato in (p for p in PESOS if p >= nominal):
        caja_c = caja_tinta(origen.juegos(candidato), grupo)
        extra_c = ajuste_de(caja_c)
        error = abs(trazo(candidato, alto_remove) * extra_c - objetivo)
        if mejor is None or error < mejor[0]:
            mejor = (error, candidato, extra_c, caja_c)
    return mejor[1], mejor[2], mejor[3]


def en_la_caja(p, s):
    return (CENTRO + s * (p[0] - CENTRO), CENTRO + s * (p[1] - CENTRO))


def main(outlined, rounded, lista, destino, informe):
    from fontTools.ttLib.tables.TupleVariation import TupleVariation

    nombres = sorted({n for n in open(lista, encoding='utf-8').read().split() if n})

    # 1. Recorte, con los cuatro ejes.
    fuente = TTFont(outlined, recalcTimestamp=False)
    recortar(fuente, sorted(set(nombres) | {'remove'}))
    material = Origen(a_bytes(fuente))
    redonda = TTFont(rounded, recalcTimestamp=False)
    recortar(redonda, ['add'])
    redondo = Origen(a_bytes(redonda))

    # 2. La fuente que sale: opsz y GRAD fijos, wght de 400 a 600, FILL de 0 a 1.
    base = instancia(material.datos, **FIJOS, wght=(PESOS_DEL_TEXTO[0], PESOS_DEL_TEXTO[1]))

    alto_remove = {}
    remove = glifo_de(material.variable, 'remove')
    for peso in PESOS:
        caja = caja_tinta(material.juegos(peso)[:1], [remove])
        alto_remove[peso] = caja[3] - caja[1]

    # Qué glifos forman cada icono (él y su relleno) y de qué fuente sale su dibujo: el «+», de la redonda (3).
    alt = alternativas(base)
    ligs = ligaduras(base)
    cmap = base.getBestCmap()
    grupos = {}
    for nombre in nombres:
        glifo = ligs[tuple(cmap.get(ord(c)) for c in nombre)]
        grupos.setdefault(glifo, sorted({glifo} | alt.get(glifo, set())))
    fuente_de = {g: (material, {x: x for x in grupo}) for g, grupo in grupos.items()}
    mas = glifo_de(base, 'add')
    if 'add' in nombres:
        mas_r = glifo_de(redondo.variable, 'add')
        rellenos, rellenos_r = sorted(alternativas(base).get(mas, set())), sorted(alternativas(redondo.variable).get(mas_r, set()))
        equivale = {mas: mas_r}
        if len(rellenos) == 1 and len(rellenos_r) == 1:
            equivale[rellenos[0]] = rellenos_r[0]
        elif rellenos:
            sys.exit('El «+» de Outlined tiene relleno y el de Rounded no: no se sabe emparejar.')
        fuente_de[mas] = (redondo, equivale)

    # 4 y 5. Cada icono, en cada peso de los extremos, con su ajuste: se mide TODO antes de tocar nada (varios nombres
    # comparten glifo, como `smartphone` y `mobile`).
    planes = {}
    for glifo, grupo in grupos.items():
        origen, equivale = fuente_de[glifo]
        en_origen = [equivale[g] for g in grupo]
        if caja_tinta(origen.juegos(400), en_origen) is None:
            continue
        planes[glifo] = {n: plan(origen, en_origen, n, alto_remove) for n in PESOS_DEL_TEXTO}

    # Los dibujos: por cada glifo, sus cuatro esquinas (FILL 0/1 × peso 400/600), ya en la caja. La de FILL 0 y 400 es
    # el glifo; las otras tres, sus variaciones (una por eje y la de los dos a la vez).
    bajo, alto = PESOS_DEL_TEXTO
    for glifo, por_peso in planes.items():
        origen, equivale = fuente_de[glifo]
        for g in grupos[glifo]:
            g_origen = equivale[g]
            esquina = {}
            for nominal, (peso, extra, _) in por_peso.items():
                for relleno in (0, 1):
                    fija = origen.fija(peso, relleno)
                    esquina[(relleno, nominal)] = [en_la_caja(p, S0 * extra) for p in puntos(fija, g_origen)]
            if origen is not material:
                molde = origen.fija(bajo, 0)
                base['glyf'][g] = molde['glyf'][g_origen]
            glifo_tt = base['glyf'][g]
            if glifo_tt.isComposite():
                sys.exit(f'{g}: glifo compuesto, el molde no lo sabe ajustar')
            if glifo_tt.numberOfContours == 0:
                continue
            p00 = [(round(x), round(y)) for x, y in esquina[(0, bajo)]]
            n = len(p00)
            if any(len(v) != n for v in esquina.values()):
                sys.exit(f'{g}: sus dibujos no tienen los mismos puntos en todos los pesos')
            glifo_tt.coordinates = type(glifo_tt.coordinates)(p00)
            glifo_tt.recalcBounds(base['glyf'])

            def resta(a, b):
                return [(round(x1 - x2), round(y1 - y2)) for (x1, y1), (x2, y2) in zip(a, b)]

            q = {k: [(round(x), round(y)) for x, y in v] for k, v in esquina.items()}
            d_relleno = resta(q[(1, bajo)], q[(0, bajo)])
            d_peso = resta(q[(0, alto)], q[(0, bajo)])
            d_ambos = [
                (a[0] - b[0] - c[0] + d[0], a[1] - b[1] - c[1] + d[1])
                for a, b, c, d in zip(q[(1, alto)], q[(1, bajo)], q[(0, alto)], q[(0, bajo)])
            ]
            fantasma = [(0, 0)] * 4
            variaciones = []
            for ejes, deltas in (
                ({'FILL': (0, 1, 1)}, d_relleno),
                ({'wght': (0, 1, 1)}, d_peso),
                ({'FILL': (0, 1, 1), 'wght': (0, 1, 1)}, d_ambos),
            ):
                if any(d != (0, 0) for d in deltas):
                    variaciones.append(TupleVariation(ejes, list(deltas) + fantasma))
            base['gvar'].variations[g] = variaciones
            avance, _ = base['hmtx'][g]
            base['hmtx'][g] = (avance, glifo_tt.xMin)

    # La prueba, aquí mismo: ninguna tinta fuera del lienzo, en ninguna esquina (FILL 0/1 × 400/600). Lo de en medio
    # es una mezcla de las esquinas, así que tampoco sale.
    fuera = []
    for glifo, grupo in grupos.items():
        for peso in PESOS_DEL_TEXTO:
            juegos = [base.getGlyphSet(location={'wght': peso, 'FILL': f}) for f in (0, 1)]
            caja = caja_tinta(juegos, grupo)
            if caja and (caja[0] < 0 or caja[1] < 0 or caja[2] > LIENZO or caja[3] > LIENZO):
                quien = [n for n in nombres if ligs[tuple(cmap.get(ord(c)) for c in n)] == glifo]
                fuera.append(f'{"/".join(quien)} con {peso}: {[round(v / UNIDAD, 2) for v in caja]}')
    if fuera:
        sys.exit(f'Tinta fuera de la caja tras el molde: {"; ".join(fuera)}')

    filas = {}
    for nombre in nombres:
        glifo = ligs[tuple(cmap.get(ord(c)) for c in nombre)]
        if glifo in planes:
            p = planes[glifo]
            filas[nombre] = {
                'glifo': glifo,
                'ajuste': round(p[bajo][1], 3),
                'peso': p[bajo][0],
                'ajuste600': round(p[alto][1], 3),
                'peso600': p[alto][0],
                'tinta': [round(v / UNIDAD, 2) for v in p[bajo][2]],
            }
    base.flavor = 'woff2'
    base.save(destino)
    with open(informe, 'w', encoding='utf-8') as salida:
        json.dump(filas, salida, ensure_ascii=False, indent=1, sort_keys=True)
    excepciones = sum(1 for f in filas.values() if f['ajuste'] < 1)
    print(f'{len(nombres)} iconos, {len(filas)} con tinta, {excepciones} excepciones con 400')


if __name__ == '__main__':
    if len(sys.argv) != 6:
        sys.exit(__doc__)
    main(*sys.argv[1:])
