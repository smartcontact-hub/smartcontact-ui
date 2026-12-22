/*
 * CLON DEL DISEÑADOR VUI DE PRODUCCIÓN (DD-304). Pinta la lista de servicios y el diseñador de flujos como los pinta hoy
 * nvoice dentro del Supervisor, con la pestaña Condiciones › Horarios de la fase 1 acordada con desarrollo el 2026-12-17:
 *
 * - Todos los nodos tienen Condiciones › Horarios, como en producción.
 * - «Horario» lista los horarios de Repositorios. Al elegir uno, el nodo se trae sus horas (tres franjas por día, hora
 *   peninsular) y sigue al repositorio: lo que cambie allí le llega.
 * - Si se cambian aquí sus horas o sus festivos, el horario pasa a ser PROPIO del nodo, como una tipificación cambiada en
 *   Voice: ya no le llegan los cambios del repositorio. «Volver al de Repositorios» lo deshace.
 * - «Añadir horario» crea un horario propio del nodo, como hoy, sin la casilla «Compartir con otros servicios»: compartir
 *   un horario es justo lo que hace Repositorios.
 *
 * El resto del panel es la réplica de lo que se ve en producción, para mirar: solo se guarda el horario del nodo.
 *
 * EL PUENTE. El Supervisor (vui-clon-page) manda `nvoice:datos` con los servicios, los horarios y los calendarios de
 * festivos, y `nvoice:ir` cuando cambia su dirección. El clon responde con `nvoice:listo`, `nvoice:ruta` (qué servicio y
 * qué nodo se ven), `nvoice:guardar` (el horario de un nodo) y `nvoice:abrir` (una ruta del Supervisor).
 */
(function () {
  'use strict';

  const ICONOS = window.NV_ICONOS || {};
  const raiz = document.getElementById('nv-app');
  const padre = window.parent !== window ? window.parent : null;

  const DIAS = ['Lunes', 'Martes', 'Miercoles', 'Jueves', 'Viernes', 'Sabado', 'Domingo'];
  const FRANJAS = 3;
  const CASOS = [
    ['dentro', 'Si la llamada se produce dentro del horario'],
    ['fuera', 'Si la llamada se produce fuera del horario'],
    ['finde', 'Si la llamada se produce en fin de semana'],
  ];
  const VOZ = 'Castellano - Lucía - M - POLLY* (por defecto)';

  /* Lo que pinta cada tipo de nodo del prototipo con las acciones de producción. */
  const TIPOS = {
    marcador: { accion: 'No hay acción', icono: 'marcador', pestanas: ['condiciones'], inicial: 'condiciones' },
    rama: { accion: 'Salto', icono: 'salto', pestanas: ['condiciones', 'salto'], inicial: 'salto' },
    intencion: { accion: 'Salto', icono: 'salto', pestanas: ['condiciones', 'salto'], inicial: 'salto' },
    reconocimiento: { accion: 'AI', icono: 'ia', pestanas: ['locucion', 'condiciones', 'ai', 'intenciones'], inicial: 'intenciones' },
    locucion: { accion: 'Solo locución', icono: 'locucion', pestanas: ['locucion', 'condiciones'], inicial: 'locucion' },
    transferencia: { accion: 'Aed', icono: 'agente', pestanas: ['locucion', 'condiciones', 'aed'], inicial: 'aed' },
    colgar: { accion: 'Colgar', icono: 'colgar', pestanas: ['locucion', 'condiciones'], inicial: 'locucion' },
  };
  const ACCIONES = ['No hay acción', 'Solo locución', 'AI', 'Salto', 'Transferencia', 'Aed', 'Variables', 'Colgar'];
  const PESTANAS = { locucion: 'Locución', condiciones: 'Condiciones', ai: 'AI', intenciones: 'Intenciones', salto: 'Salto', aed: 'AED' };

  const E = {
    datos: null,
    servicioId: null,
    nodoId: null,
    filtro: '',
    orden: { col: 'numero', dir: 1 },
    cerrados: new Set(),
    pestana: null,
    segmento: 'voz',
    borrador: null,
    caso: 'dentro',
    celdas: null,
    errores: new Set(),
    festivosAbierto: false,
    cargando: false,
    estado: '',
  };

  /* ------------------------------------------------------------------ utilidades */

  const esc = (v) =>
    String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

  const icono = (nombre, clase = '') =>
    ICONOS[nombre]
      ? `<svg class="nv-icono ${clase}" viewBox="120 120 720 720" aria-hidden="true" focusable="false"><path d="${ICONOS[nombre]}"/></svg>`
      : '';

  const aTexto = (m) => (m == null ? '' : `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`);

  /** «9», «900», «0900», «9:00» y «09:00» valen; «24:00» es el final del día. NaN si no es una hora. */
  function aMinutos(texto) {
    const t = String(texto).trim();
    if (!t) return null;
    const m = /^(\d{1,2}):?(\d{2})?$/.exec(t);
    if (!m) return NaN;
    const h = Number(m[1]);
    const mi = m[2] ? Number(m[2]) : 0;
    if (h > 24 || mi > 59 || (h === 24 && mi > 0)) return NaN;
    return h * 60 + mi;
  }

  const enviar = (msg) => padre && padre.postMessage(msg, window.location.origin);

  const servicio = () => (E.datos ? E.datos.servicios.find((s) => s.id === E.servicioId) || null : null);
  const horarioDelRepo = (id) => (E.datos && id != null ? E.datos.horarios.find((h) => h.id === id) || null : null);

  function nodosDe(n) {
    return [n, ...n.hijos.flatMap(nodosDe)];
  }
  function buscarNodo(raizDelFlujo, id) {
    return nodosDe(raizDelFlujo).find((n) => n.id === id) || null;
  }
  function caminoA(n, id) {
    if (n.id === id) return [];
    for (const h of n.hijos) {
      const resto = caminoA(h, id);
      if (resto) return [n.id, ...resto];
    }
    return null;
  }
  const nodo = () => {
    const s = servicio();
    return s && E.nodoId ? buscarNodo(s.flujo, E.nodoId) : null;
  };
  const tipoDe = (n, esRaiz) => (esRaiz ? TIPOS.marcador : TIPOS[n.tipo] || TIPOS.marcador);
  const esRaiz = (n) => !!servicio() && servicio().flujo.id === n.id;

  const mismasCeldas = (a, b) => JSON.stringify(a) === JSON.stringify(b);
  const ordenar = (ids) => [...ids].sort((x, y) => x - y);

  /* ------------------------------------------------------------------ horario del nodo */

  /** La semana partida en la medianoche (como la manda el Supervisor) a celdas de texto: 7 días × 3 pares. */
  function celdasDe(semana) {
    return Array.from({ length: 7 }, (_, d) => {
      const franjas = (semana && semana[d]) || [];
      return Array.from({ length: FRANJAS }, (_, k) => ({ ini: aTexto(franjas[k] ? franjas[k][0] : null), fin: aTexto(franjas[k] ? franjas[k][1] : null) }));
    });
  }

  /**
   * Las celdas a semana, y los errores: el fin después del inicio y sin pisarse. Un par a medias (inicio sin fin) solo es
   * error al guardar (`estricto`): mientras se escribe, se espera a que llegue su otra mitad.
   */
  function leerCeldas(celdas, estricto = false) {
    const errores = new Set();
    const semana = celdas.map((pares, d) => {
      const franjas = [];
      pares.forEach((p, k) => {
        const ini = aMinutos(p.ini);
        const fin = aMinutos(p.fin);
        if (ini === null && fin === null) return;
        if (!estricto && (ini === null || fin === null)) {
          if (Number.isNaN(ini) || ini >= 1440) errores.add(`${d}-${k}-ini`);
          if (Number.isNaN(fin) || fin === 0) errores.add(`${d}-${k}-fin`);
          return;
        }
        const malIni = ini === null || Number.isNaN(ini) || ini >= 1440;
        const malFin = fin === null || Number.isNaN(fin) || fin === 0;
        if (malIni) errores.add(`${d}-${k}-ini`);
        if (malFin) errores.add(`${d}-${k}-fin`);
        if (!malIni && !malFin && fin <= ini) errores.add(`${d}-${k}-fin`);
        if (!malIni && !malFin && fin > ini) franjas.push({ ini, fin, k });
      });
      franjas.sort((a, b) => a.ini - b.ini);
      for (let i = 1; i < franjas.length; i++) {
        if (franjas[i].ini < franjas[i - 1].fin) {
          errores.add(`${d}-${franjas[i].k}-ini`);
          errores.add(`${d}-${franjas[i - 1].k}-fin`);
        }
      }
      return franjas.map((f) => [f.ini, f.fin]);
    });
    return { semana, errores };
  }

  /** El horario del nodo tal como está escrito en el panel, sin guardar. */
  function horarioEscrito() {
    const b = E.borrador;
    if (!b) return null;
    if (!E.celdas) return b;
    const { semana } = leerCeldas(E.celdas);
    return b.propio ? { ...b, propio: { ...b.propio, semana } } : b;
  }

  /** Lo que se cambió en el nodo vuelve a ser como el del repositorio: deja de ser propio solo. */
  function recalcularPropio(semana, festivos) {
    const b = E.borrador;
    const repo = horarioDelRepo(b.horarioId);
    if (repo) {
      const igual = mismasCeldas(celdasDe(repo.week), celdasDe(semana)) && mismasCeldas(ordenar(repo.holidayCalendarIds), ordenar(festivos));
      E.borrador = igual ? { ...b, propio: null } : { ...b, propio: { ...(b.propio || {}), semana, festivos } };
    } else {
      E.borrador = { ...b, propio: { ...(b.propio || {}), semana, festivos } };
    }
  }

  function semanaDelBorrador() {
    const b = E.borrador;
    if (!b) return null;
    if (b.propio) return b.propio.semana;
    const repo = horarioDelRepo(b.horarioId);
    return repo ? repo.week : null;
  }
  function festivosDelBorrador() {
    const b = E.borrador;
    if (!b) return [];
    if (b.propio) return b.propio.festivos || [];
    const repo = horarioDelRepo(b.horarioId);
    return repo ? repo.holidayCalendarIds : [];
  }

  function cargarBorrador() {
    const n = nodo();
    E.borrador = n && n.horario ? JSON.parse(JSON.stringify(n.horario)) : null;
    E.caso = E.borrador ? E.borrador.caso : 'dentro';
    E.celdas = E.borrador ? celdasDe(semanaDelBorrador()) : null;
    E.errores = new Set();
    E.festivosAbierto = false;
  }

  const sucio = () => {
    const n = nodo();
    return !!n && JSON.stringify(horarioEscrito()) !== JSON.stringify(n.horario || null);
  };

  /* ------------------------------------------------------------------ navegación */

  function abrirServicio(id, nodoId = null, aHorarios = false) {
    E.servicioId = id;
    E.cerrados = new Set();
    E.nodoId = null;
    E.borrador = null;
    if (nodoId) abrirNodo(nodoId, aHorarios, false);
    enviar({ type: 'nvoice:ruta', servicio: id, nodo: nodoId });
    pintar();
  }

  function abrirNodo(id, aHorarios = false, avisar = true) {
    const s = servicio();
    if (!s || !buscarNodo(s.flujo, id)) return;
    E.nodoId = id;
    for (const antepasado of caminoA(s.flujo, id) || []) E.cerrados.delete(antepasado);
    const t = tipoDe(nodo(), esRaiz(nodo()));
    E.pestana = aHorarios ? 'condiciones' : t.inicial;
    E.segmento = aHorarios ? 'horarios' : 'voz';
    E.estado = '';
    cargarBorrador();
    if (avisar) enviar({ type: 'nvoice:ruta', servicio: s.id, nodo: id });
    // La espera de producción, corta: un nodo tarda un momento en abrirse.
    E.cargando = true;
    pintar();
    setTimeout(() => {
      E.cargando = false;
      pintar();
    }, 300);
  }

  function cerrarNodo() {
    E.nodoId = null;
    E.borrador = null;
    E.estado = '';
    enviar({ type: 'nvoice:ruta', servicio: E.servicioId, nodo: null });
    pintar();
  }

  function volverALaLista() {
    E.servicioId = null;
    E.nodoId = null;
    E.borrador = null;
    enviar({ type: 'nvoice:ruta', servicio: null, nodo: null });
    pintar();
  }

  /* ------------------------------------------------------------------ pintar */

  function pintar() {
    const foco = document.activeElement && document.activeElement.id;
    if (!E.datos) {
      raiz.innerHTML = '<div class="nv-carga" role="status" aria-label="Cargando"><span></span><span></span><span></span><span></span></div>';
      return;
    }
    raiz.innerHTML = servicio() ? disenador() : lista();
    if (foco) document.getElementById(foco)?.focus();
  }

  /* --- Lista de servicios */

  function horariosDelServicio(s) {
    const nombres = [];
    for (const n of nodosDe(s.flujo)) {
      const h = n.horario;
      if (!h) continue;
      const repo = horarioDelRepo(h.horarioId);
      const nombre = h.propio && !repo ? h.propio.nombre || h.propio.origen || 'Horario propio' : repo ? repo.name : null;
      if (nombre && !nombres.includes(nombre)) nombres.push(nombre);
    }
    return nombres;
  }

  function colasDelServicio(s) {
    return [...new Set(nodosDe(s.flujo).flatMap((n) => (n.tipo === 'transferencia' && n.destino ? [n.destino] : [])))];
  }

  const conMas = (lista) =>
    lista.length ? `${esc(lista[0])}${lista.length > 1 ? ` <span class="nv-tabla__mas">${lista.length - 1} más</span>` : ''}` : '';

  function lista() {
    const filtro = E.filtro.trim().toLowerCase();
    const col = E.orden.col;
    const filas = E.datos.servicios
      .filter((s) => !filtro || s.numero.includes(filtro) || s.name.toLowerCase().includes(filtro))
      .map((s) => ({ s, numero: s.numero, nombre: s.name, acd: colasDelServicio(s), horario: horariosDelServicio(s) }))
      .sort((a, b) => {
        const va = Array.isArray(a[col]) ? a[col][0] || '' : a[col];
        const vb = Array.isArray(b[col]) ? b[col][0] || '' : b[col];
        return String(va).localeCompare(String(vb), 'es') * E.orden.dir;
      });
    const titulo = (clave, texto) => {
      const activo = E.orden.col === clave;
      const flecha = activo ? (E.orden.dir === 1 ? 'nv-orden--asc' : 'nv-orden--desc') : '';
      return `<button type="button" class="nv-tabla__celda nv-tabla__titulo ${activo ? 'nv-tabla__titulo--activo' : ''}" data-accion="ordenar" data-col="${clave}" aria-sort="${activo ? (E.orden.dir === 1 ? 'ascending' : 'descending') : 'none'}">${texto}<span class="nv-orden ${flecha}" aria-hidden="true"></span></button>`;
    };
    return `
      <div class="nv-cabecera">
        <span class="nv-cabecera__texto">Servicios</span>
        <span class="nv-cabecera__texto">Total: ${filas.length}</span>
      </div>
      <section class="nv-tarjeta nv-servicios" aria-label="Servicios">
        <div class="nv-buscador">
          <button type="button" class="nv-buscador__recargar" data-accion="recargar" aria-label="Recargar">${icono('recargar')}</button>
          <label class="nv-buscador__caja">${icono('buscar')}<input id="nv-buscar" type="search" placeholder="Buscar..." aria-label="Buscar" value="${esc(E.filtro)}" data-accion="buscar" autocomplete="off" /></label>
        </div>
        <div class="nv-tabla" role="table" aria-label="Servicios">
          <div class="nv-tabla__fila nv-tabla__cabeza" role="row">
            ${titulo('numero', 'Número')}${titulo('nombre', 'Nombre')}${titulo('acd', 'ACD')}${titulo('horario', 'Horario')}
          </div>
          <div class="nv-tabla__cuerpo" role="rowgroup">
            ${
              filas.length
                ? filas
                    .map(
                      (f) => `
              <div class="nv-tabla__fila" role="row" tabindex="0" data-accion="servicio" data-id="${f.s.id}">
                <span class="nv-tabla__celda" role="cell">${esc(f.numero)}</span>
                <span class="nv-tabla__celda" role="cell">${esc(f.nombre)}</span>
                <span class="nv-tabla__celda nv-tabla__celda--grande" role="cell">${conMas(f.acd)}</span>
                <span class="nv-tabla__celda nv-tabla__celda--grande" role="cell">${conMas(f.horario)}</span>
              </div>`,
                    )
                    .join('')
                : '<div class="nv-tabla__vacia">No se encontraron resultados</div>'
            }
          </div>
        </div>
      </section>`;
  }

  /* --- Diseñador */

  function disenador() {
    const s = servicio();
    const n = nodo();
    return `
      <div class="nv-titulo">
        <button type="button" class="nv-volver" data-accion="lista" aria-label="Volver a los servicios">${icono('volver')}</button>
        <h1 class="nv-titulo__texto">${esc(s.numero)} | ${esc(s.name)}</h1>
        <span class="nv-titulo__insignia" aria-hidden="true">C</span>
        <span class="nv-titulo__acciones">${icono('variables', 'nv-icono--cian')}${icono('ajustes', 'nv-icono--ajustes')}</span>
      </div>
      <section class="nv-tarjeta" aria-label="Flujo de ${esc(s.name)}">
        <div class="nv-arbol ${n ? 'nv-arbol--con-panel' : ''}">
          <span class="nv-arbol__herramientas" aria-hidden="true">${icono('ampliar')}${icono('buscar_nodo')}</span>
          <div class="nv-arbol__desplazable">
            <ul class="nv-ramas" role="tree" aria-label="Nodos del flujo">${rama(s.flujo, true)}</ul>
          </div>
        </div>
        ${n ? panel(n) : ''}
      </section>`;
  }

  function rama(n, esLaRaiz = false) {
    const t = tipoDe(n, esLaRaiz);
    const cerrado = E.cerrados.has(n.id);
    const elegido = E.nodoId === n.id;
    const salida = !!nodo() && nodo().hijos.some((h) => h.id === n.id);
    const desplegar = n.hijos.length
      ? `<button type="button" class="nv-desplegar ${cerrado ? 'nv-desplegar--cerrado' : ''}" data-accion="desplegar" data-id="${esc(n.id)}" aria-label="${cerrado ? 'Desplegar' : 'Plegar'} ${esc(n.nombre)}"></button>`
      : '<span class="nv-desplegar nv-desplegar--hueco" aria-hidden="true"></span>';
    return `
      <li class="nv-rama" role="treeitem" aria-expanded="${n.hijos.length ? !cerrado : 'false'}" aria-selected="${elegido}">
        <div class="nv-rama__fila">
          ${desplegar}
          <button type="button" class="nv-nodo ${elegido ? 'nv-nodo--elegido' : ''} ${salida ? 'nv-nodo--salida' : ''}" data-accion="nodo" data-id="${esc(n.id)}">
            ${icono(t.icono, `nv-tipo--${t.icono === 'agente' ? 'agente' : t.icono}`)}<span>${esc(n.nombre)}</span>
          </button>
        </div>
        ${n.hijos.length && !cerrado ? `<ul class="nv-ramas" role="group">${n.hijos.map((h) => rama(h)).join('')}</ul>` : ''}
      </li>`;
  }

  function panel(n) {
    const t = tipoDe(n, esRaiz(n));
    if (E.cargando) {
      return `<div class="nv-panel"><div class="nv-carga" role="status" aria-label="Cargando el nodo"><span></span><span></span><span></span><span></span></div></div>`;
    }
    const pestanas = t.pestanas
      .map(
        (p) =>
          `<button type="button" role="tab" class="nv-pestana ${E.pestana === p ? 'nv-pestana--activa' : ''}" aria-selected="${E.pestana === p}" data-accion="pestana" data-pestana="${p}">${PESTANAS[p]}</button>`,
      )
      .join('');
    return `
      <div class="nv-panel" aria-label="Nodo ${esc(n.nombre)}">
        <button type="button" class="nv-panel__cerrar" data-accion="cerrar" aria-label="Cerrar">${icono('cerrar')}</button>
        <div class="nv-panel__cabeza">
          <label class="nv-panel__nombre">${icono(t.icono, `nv-tipo--${t.icono}`)}<input id="nv-nombre-nodo" aria-label="Nombre del nodo" value="${esc(n.nombre)}" readonly /></label>
          <div class="nv-accion__fila">
            <div class="nv-accion">
              <label for="nv-accion">Acción:</label>
              <select id="nv-accion" class="nv-select-grande" disabled>${ACCIONES.map((a) => `<option ${a === t.accion ? 'selected' : ''}>${a}</option>`).join('')}</select>
            </div>
            ${t.accion === 'AI' ? '<select class="nv-select-grande nv-select-grande--corto" aria-label="Tipo de AI" disabled><option>Intenciones</option></select>' : ''}
          </div>
        </div>
        <div class="nv-pestanas" role="tablist">${pestanas}</div>
        <div class="nv-panel__cuerpo" role="tabpanel">${cuerpo(n)}</div>
        <div class="nv-pie">
          <span class="nv-pie__estado" role="status">${esc(E.estado)}</span>
          <button type="button" class="nv-boton" data-accion="cancelar">Cancelar</button>
          <button type="button" class="nv-boton nv-boton--primario" data-accion="guardar">Guardar</button>
        </div>
      </div>`;
  }

  function cuerpo(n) {
    switch (E.pestana) {
      case 'locucion':
        return locucion(n);
      case 'ai':
        return ia();
      case 'intenciones':
        return intenciones(n);
      case 'salto':
        return salto(n);
      case 'aed':
        return aed(n);
      default:
        return condiciones(n);
    }
  }

  /* --- Pestañas de mirar (réplica de producción) */

  function vozTts() {
    return `<div class="nv-fila"><span>TTS Voz:</span><select class="nv-select" aria-label="TTS Voz" disabled><option>${VOZ}</option></select></div>`;
  }

  function locucion(n) {
    const texto = n.texto || (n.tipo === 'reconocimiento' ? '¿En qué podemos ayudarle?' : n.tipo === 'colgar' ? 'Gracias por su llamada.' : '');
    return `
      <div class="nv-seccion nv-seccion--primera">Locución de entrada</div>
      ${vozTts()}
      <div class="nv-fila" style="margin-top: 22px">Texto ${3000 - texto.length} caracteres permitidos <span class="nv-gris" aria-hidden="true">✓</span></div>
      <textarea class="nv-texto" aria-label="Texto de la locución" readonly>${esc(texto)}</textarea>
      <div class="nv-fila">Audio</div>
      <button type="button" class="nv-enlace" disabled>+ Añadir</button>
      ${
        n.tipo === 'reconocimiento'
          ? `<div class="nv-seccion">Locución de espera</div><div class="nv-fila">Texto caracteres permitidos</div><textarea class="nv-texto" aria-label="Locución de espera" readonly>Un momento, por favor.</textarea>`
          : ''
      }`;
  }

  function ia() {
    const campo = (rotulo, valor) =>
      `<div class="nv-fila"><span style="width: 128px">${rotulo}</span><input class="nv-campo" style="width: 130px" value="${valor}" aria-label="${rotulo}" readonly /></div>`;
    return `
      <div class="nv-seccion nv-seccion--primera">Configuración AI</div>
      ${campo('Tiempo maximo grabación (segundos)', 15)}
      ${campo('Tiempo de silencio inicial (segundos)', 3)}
      ${campo('Tiempo de silencio final (segundos)', 2)}
      ${campo('Timeout AI (segundos)', 10)}
      <div class="nv-fila"><span style="width: 128px">Idioma de reconocimiento</span><select class="nv-select" style="width: 130px" aria-label="Idioma de reconocimiento" disabled><option>Español</option></select></div>
      <div class="nv-fila" style="margin-top: 18px"><span style="width: 128px">Utilizar contexto</span><input type="checkbox" aria-label="Utilizar contexto" disabled /></div>
      <div class="nv-fila"><span style="width: 128px">Almacenar contexto</span><input type="checkbox" aria-label="Almacenar contexto" disabled /></div>`;
  }

  function intenciones(n) {
    const filas = n.hijos
      .filter((h) => h.tipo === 'intencion')
      .map(
        (h) => `
        <input class="nv-campo" value="${esc(h.nombre)}" aria-label="Intención" readonly />
        <span class="nv-pastilla">${esc(h.hijos[0] ? h.hijos[0].nombre : h.nombre)}</span>
        <span class="nv-gris">${icono('papelera')}</span>`,
      )
      .join('');
    return `
      <div class="nv-seccion nv-seccion--primera">Intenciones</div>
      <div class="nv-mini">
        <span class="nv-mini__cabeza">Intención</span><span class="nv-mini__cabeza">Nodo salto</span><span class="nv-mini__cabeza">Acciones Nodo</span>
        ${filas}
      </div>
      <p><button type="button" class="nv-enlace" disabled>+ Añadir intención</button></p>`;
  }

  function salto(n) {
    const destino = n.hijos[0] ? n.hijos[0].nombre : '';
    return `
      <div class="nv-seccion nv-seccion--primera">Acción salto</div>
      ${vozTts()}
      <div class="nv-seccion">CONDICIÓN: Por defecto <span class="nv-gris" aria-hidden="true">✓</span></div>
      <div class="nv-fila">
        <select class="nv-select" style="width: 80px" aria-label="Salto" disabled><option>Salto a nodo</option></select>
        <span class="nv-pastilla" style="width: 115px; border-color: #777; background: #777; color: #fff">${esc(destino)}</span>
        <span class="nv-gris">${icono('papelera')}</span>
        <label class="nv-check" style="margin-left: auto"><input type="checkbox" checked disabled /> Locución</label>
      </div>
      <div class="nv-fila">
        <label class="nv-check"><input type="radio" checked disabled /> Texto</label>
        <label class="nv-check"><input type="radio" disabled /> Archivo</label>
        <textarea class="nv-texto" aria-label="Locución del salto" readonly>${esc(n.nombre)}</textarea>
      </div>
      <p><button type="button" class="nv-enlace" disabled>+ Añadir condición de intento</button></p>`;
  }

  function aed(n) {
    return `
      <div class="nv-seccion nv-seccion--primera">AED</div>
      <div class="nv-fila"><span style="width: 110px">Seleccione el AED</span><select class="nv-select" style="width: 200px" aria-label="Seleccione el AED" disabled><option>${esc(n.destino || '')}</option></select></div>
      <div class="nv-fila"><span style="width: 110px">ACD Agent - URL</span><input class="nv-campo" style="width: 340px" aria-label="ACD Agent - URL" readonly /></div>
      <div class="nv-fila"><span style="width: 110px">Dinámica de URL</span>
        <label class="nv-check"><input type="radio" disabled /> previa al descuelgue</label>
        <label class="nv-check"><input type="radio" checked disabled /> posterior al descuelgue</label></div>
      <div class="nv-seccion">Notificaciones</div>
      <div class="nv-fila"><span style="width: 110px">URL</span><input class="nv-campo" style="width: 340px" aria-label="URL de notificaciones" readonly /></div>
      <div class="nv-fila"><span style="width: 110px">Eventos</span>
        <label class="nv-check"><input type="checkbox" disabled /> Inicio llamada</label>
        <label class="nv-check"><input type="checkbox" disabled /> Inicio conversación</label>
        <label class="nv-check"><input type="checkbox" disabled /> Fin de conversación</label></div>
      <div class="nv-seccion">Saltar a otro nodo si la llamada no se ha podido atender</div>
      <div class="nv-fila"><span class="nv-gris" style="width: 170px">El operador no está disponible</span><span class="nv-barra-gris"></span></div>`;
  }

  /* --- Condiciones: voz y teclas, horarios, origen */

  function condiciones(n) {
    const segmento = (clave, texto) =>
      `<button type="button" class="nv-segmento ${E.segmento === clave ? 'nv-segmento--activo' : ''}" aria-pressed="${E.segmento === clave}" data-accion="segmento" data-segmento="${clave}">${texto}</button>`;
    const contenido = E.segmento === 'horarios' ? horarios() : E.segmento === 'origen' ? origen(n) : vozYTeclas(n);
    return `<div class="nv-segmentos">${segmento('voz', 'Voz+Dtmf')}${segmento('horarios', 'Horarios')}${segmento('origen', 'Origen')}</div>${contenido}`;
  }

  function vozYTeclas(n) {
    const frases = n.frases || [];
    const terminos = Array.from(
      { length: 9 },
      (_, i) => `<div class="nv-fila"><span style="width: 55px">Término ${i + 1}</span><input class="nv-campo" style="width: 150px" aria-label="Término ${i + 1}" value="${esc(frases[i] || '')}" readonly /></div>`,
    ).join('');
    return `
      <div class="nv-seccion nv-seccion--primera">Introducir DTMF</div>
      <div class="nv-fila"><span>DTMF</span><input class="nv-campo" style="width: 130px" aria-label="DTMF" value="${esc(n.tecla || '')}" readonly />
        <label class="nv-check" style="margin-left: auto; margin-right: 90px"><input type="checkbox" disabled /> Acceder con cualquier otra pulsación</label></div>
      <div class="nv-seccion">Idioma</div>
      <div class="nv-fila"><span>Nodo:</span><select class="nv-select" style="width: 130px" aria-label="Idioma del nodo" disabled><option></option></select><span>| Heredado: Español</span>
        <label class="nv-check" style="margin-left: auto"><input type="checkbox" disabled /> Activar selección de idioma en términos reconocibles</label></div>
      <div class="nv-seccion">Términos reconocibles</div>
      ${terminos}`;
  }

  function origen(n) {
    const filas = (n.origenes || []).map((o) => `<div class="nv-fila"><span style="width: 110px">Prefijo</span><span style="width: 90px">${esc(o)}</span><span>Origen</span></div>`).join('');
    return `
      <div class="nv-seccion nv-seccion--primera">Configuración Orígenes</div>
      <div style="display: flex; border: 1px solid #d2d6e0; min-height: 112px">
        <div style="flex: 1; border-right: 1px solid #d2d6e0; padding: 6px 8px">
          <div class="nv-fila nv-gris"><span style="width: 110px">Familias</span><span style="width: 90px">Prefijo</span><span>Origen</span></div>
          ${filas}
        </div>
        <div style="width: 200px; padding: 6px 8px">
          <div class="nv-fila"><span style="width: 80px">Familia:</span><select class="nv-select" style="width: 100px" aria-label="Familia" disabled><option>Número oculto</option></select></div>
          <div class="nv-fila"><span style="width: 80px">Origen:</span><input class="nv-campo" style="width: 100px" value="oculto" aria-label="Origen" readonly /></div>
          <div class="nv-fila"><span style="width: 80px">Descripción:</span><input class="nv-campo" style="width: 100px" value="Número oculto" aria-label="Descripción" readonly /></div>
        </div>
      </div>
      <div class="nv-fila" style="margin-top: 14px">Fichero</div>
      <div class="nv-fila"><button type="button" class="nv-enlace" disabled>+ Añadir</button><button type="button" class="nv-boton nv-boton--primario nv-boton--pequeno" disabled>Importar</button></div>`;
  }

  /* --- Horarios (fase 1) */

  function horarios() {
    return `<div id="nv-horario-cabeza">${cabezaDelHorario()}</div>${E.borrador ? semana() : ''}`;
  }

  function cabezaDelHorario() {
    const b = E.borrador;
    const repo = b ? horarioDelRepo(b.horarioId) : null;
    const propioSinRepo = !!b && !!b.propio && !repo;
    const opciones = E.datos.horarios
      .map((h) => {
        const elegido = !!b && b.horarioId === h.id && !propioSinRepo;
        return `<option value="${h.id}" ${elegido ? 'selected' : ''}>${esc(h.name)}${elegido && b.propio ? ' (propio de este nodo)' : ''}</option>`;
      })
      .join('');
    const propio = propioSinRepo
      ? `<option value="propio" selected>${esc(b.propio.nombre || b.propio.origen || 'Nuevo horario')} (propio de este nodo)</option>`
      : '';
    const casos = CASOS.map(([v, t]) => `<option value="${v}" ${E.caso === v ? 'selected' : ''}>${t}</option>`).join('');

    let nota = '';
    if (b && repo && !b.propio) {
      nota = `<p class="nv-nota">Viene de Repositorios › Horarios y le llegan sus cambios. Si cambias aquí sus horas o sus festivos, pasa a ser propio de este nodo. <button type="button" class="nv-enlace nv-enlace--azul" data-accion="ver-repo">Ver en Repositorios</button></p>`;
    } else if (b && repo && b.propio) {
      nota = `<p class="nv-nota nv-nota--aviso">Propio de este nodo: partió de «${esc(repo.name)}» y ya no le llegan los cambios de Repositorios. <button type="button" class="nv-enlace nv-enlace--azul" data-accion="volver-repo">Volver al de Repositorios</button></p>`;
    } else if (propioSinRepo && b.propio.origen) {
      nota = `<p class="nv-nota nv-nota--aviso">Propio de este nodo: partió de «${esc(b.propio.origen)}», que se eliminó de Repositorios, y se quedó con sus horas.</p>`;
    } else if (propioSinRepo) {
      nota = `<p class="nv-nota">Propio de este nodo: no está en Repositorios y solo lo usa este nodo.</p>`;
    }

    return `
      <div class="nv-seccion nv-seccion--primera">Horario</div>
      <div class="nv-fila">
        <label class="nv-etiqueta" for="nv-horario">Horario</label>
        <select id="nv-horario" class="nv-select" data-accion="horario"><option value="" ${b ? '' : 'selected'}>Ningun horario seleccionado</option>${opciones}${propio}</select>
        <button type="button" class="nv-enlace" style="margin-left: 32px" data-accion="anadir">Añadir horario</button>
      </div>
      <div class="nv-fila">
        <label class="nv-etiqueta" for="nv-caso">Caso</label>
        <select id="nv-caso" class="nv-select" data-accion="caso">${casos}</select>
      </div>
      ${
        propioSinRepo
          ? `<div class="nv-fila"><label class="nv-etiqueta nv-etiqueta--gris" for="nv-nombre-horario">Nombre</label><input id="nv-nombre-horario" class="nv-campo nv-campo--nombre" style="margin-left: 0" data-accion="nombre" placeholder="Nuevo horario (escriba aqui el nuevo nombre)" value="${esc(b.propio.nombre || '')}" /></div>`
          : ''
      }
      ${nota}`;
  }

  function semana() {
    const cabeza = `<span></span>${DIAS.map((d) => `<span class="nv-semana__dia">${d}</span>`).join('')}`;
    const filas = [];
    for (let k = 0; k < FRANJAS; k++) {
      for (const lado of ['ini', 'fin']) {
        const rotulo = lado === 'ini' ? 'Inicio' : 'Fin';
        filas.push(`<span>${rotulo}</span>`);
        for (let d = 0; d < 7; d++) {
          const clave = `${d}-${k}-${lado}`;
          const mal = E.errores.has(clave);
          filas.push(
            `<input id="nv-hora-${clave}" class="nv-hora ${mal ? 'nv-hora--mal' : ''}" data-accion="hora" data-dia="${d}" data-franja="${k}" data-lado="${lado}" value="${esc(E.celdas[d][k][lado])}" aria-label="${DIAS[d]}, ${rotulo.toLowerCase()} ${k + 1}" ${mal ? 'aria-invalid="true"' : ''} inputmode="numeric" autocomplete="off" />`,
          );
        }
      }
    }
    const festivos = festivosDelBorrador();
    const nombres = E.datos.festivos.filter((f) => festivos.includes(f.id)).map((f) => esc(f.name));
    const lista = E.festivosAbierto
      ? `<div class="nv-festivos__lista" role="group" aria-label="Calendarios de festivos">${E.datos.festivos
          .map((f) => `<label><input type="checkbox" data-accion="festivo" data-id="${f.id}" ${festivos.includes(f.id) ? 'checked' : ''} /> ${esc(f.name)}</label>`)
          .join('')}</div>`
      : '';
    return `
      <div class="nv-semana">
        <div class="nv-semana__rejilla">${cabeza}${filas.join('')}</div>
        <div id="nv-semana-error">${errorDeLaSemana()}</div>
        <div class="nv-festivos">Calendario de festivos <button type="button" class="nv-festivos__boton" data-accion="festivos" aria-expanded="${E.festivosAbierto}" aria-label="Elegir calendarios de festivos">${icono('calendario')}</button></div>
        ${lista}
        <div class="nv-festivos__caja" aria-label="Calendarios de festivos del horario">${nombres.join('<br />')}</div>
      </div>`;
  }

  /* ------------------------------------------------------------------ acciones */

  function alCambiarHora(el) {
    const d = Number(el.dataset.dia);
    const k = Number(el.dataset.franja);
    // Se escribe como se lee: «900» se queda en «09:00».
    const m = aMinutos(el.value);
    E.celdas[d][k][el.dataset.lado] = m !== null && !Number.isNaN(m) ? aTexto(m) : el.value.trim();
    const { semana, errores } = leerCeldas(E.celdas);
    E.errores = errores;
    if (!errores.size) recalcularPropio(semana, festivosDelBorrador());
    refrescarHorario();
  }

  /**
   * Tras escribir una hora no se vuelve a pintar el panel: se pierde lo que se está escribiendo en la casilla de al lado.
   * Se ponen al día las casillas, el aviso de error y la cabecera del horario (el desplegable y su nota).
   */
  function refrescarHorario() {
    const cabeza = document.getElementById('nv-horario-cabeza');
    if (!cabeza || !E.celdas) return pintar();
    cabeza.innerHTML = cabezaDelHorario();
    document.querySelectorAll('.nv-hora').forEach((el) => {
      const clave = `${el.dataset.dia}-${el.dataset.franja}-${el.dataset.lado}`;
      const valor = E.celdas[Number(el.dataset.dia)][Number(el.dataset.franja)][el.dataset.lado];
      if (el.value !== valor) el.value = valor;
      const mal = E.errores.has(clave);
      el.classList.toggle('nv-hora--mal', mal);
      if (mal) el.setAttribute('aria-invalid', 'true');
      else el.removeAttribute('aria-invalid');
    });
    document.getElementById('nv-semana-error').innerHTML = errorDeLaSemana();
  }

  const errorDeLaSemana = () =>
    E.errores.size ? '<p class="nv-error" role="alert">Revisa las horas en rojo: cada inicio con su fin, el fin después del inicio y sin pisarse.</p>' : '';

  function elegirHorario(valor) {
    if (valor === 'propio') return;
    if (!valor) {
      E.borrador = null;
      E.celdas = null;
      E.errores = new Set();
    } else {
      const repo = horarioDelRepo(Number(valor));
      E.borrador = { caso: E.caso, horarioId: repo.id, propio: null };
      E.celdas = celdasDe(repo.week);
      E.errores = new Set();
    }
    pintar();
  }

  function anadirHorario() {
    E.borrador = { caso: E.caso, horarioId: null, propio: { nombre: '', semana: [[], [], [], [], [], [], []], festivos: [] } };
    E.celdas = celdasDe(null);
    E.errores = new Set();
    pintar();
    document.getElementById('nv-nombre-horario')?.focus();
  }

  function guardar() {
    const n = nodo();
    if (!n) return;
    if (E.celdas) {
      const { errores } = leerCeldas(E.celdas, true);
      E.errores = errores;
      if (errores.size) {
        E.estado = '';
        pintar();
        return;
      }
    }
    const h = horarioEscrito();
    if (h && h.propio && !h.horarioId && !h.propio.nombre) h.propio = { ...h.propio, nombre: 'Nuevo horario' };
    if (!sucio()) {
      E.estado = 'Sin cambios';
      pintar();
      return;
    }
    enviar({ type: 'nvoice:guardar', servicio: E.servicioId, nodo: n.id, horario: h ? { ...h, caso: E.caso } : null });
    E.estado = 'Nodo guardado';
    pintar();
  }

  document.addEventListener('click', (ev) => {
    const el = ev.target.closest('[data-accion]');
    if (!el) return;
    const accion = el.dataset.accion;
    if (accion === 'servicio') abrirServicio(Number(el.dataset.id));
    else if (accion === 'ordenar') {
      E.orden = { col: el.dataset.col, dir: E.orden.col === el.dataset.col ? -E.orden.dir : 1 };
      pintar();
    } else if (accion === 'recargar') {
      E.filtro = '';
      pintar();
    } else if (accion === 'lista') volverALaLista();
    else if (accion === 'desplegar') {
      const id = el.dataset.id;
      E.cerrados.has(id) ? E.cerrados.delete(id) : E.cerrados.add(id);
      pintar();
    } else if (accion === 'nodo') abrirNodo(el.dataset.id);
    else if (accion === 'pestana') {
      E.pestana = el.dataset.pestana;
      pintar();
    } else if (accion === 'segmento') {
      E.segmento = el.dataset.segmento;
      pintar();
    } else if (accion === 'cerrar' || accion === 'cancelar') cerrarNodo();
    else if (accion === 'guardar') guardar();
    else if (accion === 'anadir') anadirHorario();
    else if (accion === 'festivos') {
      E.festivosAbierto = !E.festivosAbierto;
      pintar();
    } else if (accion === 'volver-repo') {
      const repo = horarioDelRepo(E.borrador.horarioId);
      E.borrador = { ...E.borrador, propio: null };
      E.celdas = celdasDe(repo.week);
      E.errores = new Set();
      pintar();
    } else if (accion === 'ver-repo') enviar({ type: 'nvoice:abrir', ruta: ['/admin/horarios/editar', E.borrador.horarioId] });
  });

  document.addEventListener('keydown', (ev) => {
    const fila = ev.target.closest && ev.target.closest('[data-accion="servicio"]');
    if (fila && (ev.key === 'Enter' || ev.key === ' ')) {
      ev.preventDefault();
      abrirServicio(Number(fila.dataset.id));
    }
  });

  document.addEventListener('change', (ev) => {
    const el = ev.target;
    const accion = el.dataset && el.dataset.accion;
    if (accion === 'hora') alCambiarHora(el);
    else if (accion === 'horario') elegirHorario(el.value);
    else if (accion === 'caso') {
      E.caso = el.value;
      if (E.borrador) E.borrador = { ...E.borrador, caso: el.value };
      pintar();
    } else if (accion === 'festivo') {
      const id = Number(el.dataset.id);
      const actuales = festivosDelBorrador();
      const nuevos = el.checked ? ordenar([...actuales, id]) : actuales.filter((f) => f !== id);
      const { semana: escrita, errores } = leerCeldas(E.celdas);
      recalcularPropio(errores.size ? semanaDelBorrador() : escrita, nuevos);
      pintar();
    }
  });

  document.addEventListener('input', (ev) => {
    const el = ev.target;
    const accion = el.dataset && el.dataset.accion;
    if (accion === 'buscar') {
      E.filtro = el.value;
      pintar();
    } else if (accion === 'nombre' && E.borrador && E.borrador.propio) {
      E.borrador = { ...E.borrador, propio: { ...E.borrador.propio, nombre: el.value } };
    }
  });

  /* ------------------------------------------------------------------ el puente con el Supervisor */

  window.addEventListener('message', (ev) => {
    if (ev.origin !== window.location.origin || ev.source !== padre) return;
    const msg = ev.data || {};
    if (msg.type === 'nvoice:datos') {
      const primera = !E.datos;
      E.datos = { servicios: msg.servicios || [], horarios: msg.horarios || [], festivos: msg.festivos || [] };
      if (primera && msg.servicio) {
        E.servicioId = msg.servicio;
        if (msg.nodo) abrirNodo(msg.nodo, true, false);
      } else if (E.nodoId && !sucio()) {
        // Lo guardado vuelve del Supervisor: el panel enseña lo que quedó.
        cargarBorrador();
      }
      if (E.servicioId && !servicio()) E.servicioId = null;
      pintar();
    } else if (msg.type === 'nvoice:ir') {
      const mismo = msg.servicio === E.servicioId && (msg.nodo || null) === E.nodoId;
      if (mismo) return;
      if (!msg.servicio) {
        E.servicioId = null;
        E.nodoId = null;
        pintar();
      } else {
        E.servicioId = msg.servicio;
        E.nodoId = null;
        if (msg.nodo) abrirNodo(msg.nodo, true, false);
        else pintar();
      }
    }
  });

  pintar();
  enviar({ type: 'nvoice:listo' });
})();
