/*
 * CLON DEL DISEÑADOR VUI DE PRODUCCIÓN (DD-305). Pinta la lista de servicios y el diseñador de flujos como los pinta hoy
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
 * El resto del diseñador funciona como en producción: cada pestaña se edita y se guarda (locución, condiciones, AI,
 * intenciones, salto, transferencia, AED y variables), la acción del nodo cambia sus pestañas, y en el árbol se añaden y
 * se quitan nodos (clic derecho en un nodo) y se buscan por su nombre. Guardar guarda el nodo entero; Cancelar lo descarta
 * y cierra el panel, y abrir otro nodo descarta lo que no se guardó, como en producción.
 *
 * EL PUENTE. El Supervisor (vui-clon-page) manda `nvoice:datos` con los servicios, los horarios y los calendarios de
 * festivos, y `nvoice:ir` cuando cambia su dirección. El clon responde con `nvoice:listo`, `nvoice:ruta` (qué servicio y
 * qué nodo se ven), `nvoice:guardar` (el nombre, las pestañas y el horario de un nodo), `nvoice:anadir` y
 * `nvoice:eliminar` (un nodo del árbol) y `nvoice:abrir` (una ruta del Supervisor).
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
  const VOCES = [VOZ, 'Castellano - Sergio - H - POLLY*', 'Castellano - Lucía - M - NEURAL', 'Català - Arlet - M - AZURE', 'Mexicano - Mia - M - POLLY*', 'Inglés - Joanna - M - POLLY*'];
  const IDIOMAS = ['Español', 'Catalán', 'Inglés', 'Francés', 'Portugués'];
  const FAMILIAS = ['Número oculto', 'Prefijo', 'Fijo nacional', 'Móvil nacional', 'Internacional'];
  const VARIABLES = ['Nombre', 'Primer_Apellido', 'Segundo_Apellido', 'Teléfono', 'Email', 'Código_postal', 'Número_pedido', 'Motivo', 'Comensales', 'Fecha_reserva', 'Hora_reserva', 'Zona_reserva', 'Alergia alimentaria', 'Trona', 'Carrito', 'Producto', 'Cantidad', 'Hora_recogida'];
  const AED_FIJOS = ['Atención general (4520)', 'Facturación (4521)', 'Soporte técnico (4530)', 'Ventas (4560)', 'Reclamaciones (4610)', 'Reservas sala (4650)'];
  const MAX_TEXTO = 3000;

  /* Las acciones de producción: su nombre en el desplegable, su icono y sus pestañas. */
  const ACCIONES = [
    ['marcador', 'No hay acción'],
    ['locucion', 'Solo locución'],
    ['ai', 'AI'],
    ['salto', 'Salto'],
    ['transferencia', 'Transferencia'],
    ['aed', 'Aed'],
    ['variables', 'Variables'],
    ['colgar', 'Colgar'],
  ];
  const POR_ACCION = {
    marcador: { icono: 'marcador', pestanas: ['condiciones'], inicial: 'condiciones' },
    locucion: { icono: 'locucion', pestanas: ['locucion', 'condiciones'], inicial: 'locucion' },
    ai: { icono: 'ia', pestanas: ['locucion', 'condiciones', 'ai', 'intenciones'], inicial: 'intenciones' },
    salto: { icono: 'salto', pestanas: ['condiciones', 'salto'], inicial: 'salto' },
    transferencia: { icono: 'telefono', pestanas: ['locucion', 'condiciones', 'transfer'], inicial: 'transfer' },
    aed: { icono: 'agente', pestanas: ['locucion', 'condiciones', 'aed'], inicial: 'aed' },
    variables: { icono: 'variables', pestanas: ['locucion', 'condiciones', 'ai', 'variables'], inicial: 'variables' },
    colgar: { icono: 'colgar', pestanas: ['locucion', 'condiciones'], inicial: 'locucion' },
  };
  /* Los nodos sin acción guardada toman la de su tipo del prototipo. */
  const ACCION_POR_TIPO = { marcador: 'marcador', rama: 'salto', intencion: 'salto', reconocimiento: 'ai', locucion: 'locucion', transferencia: 'aed', colgar: 'colgar' };
  const PESTANAS = { locucion: 'Locución', condiciones: 'Condiciones', ai: 'AI', intenciones: 'Intenciones', salto: 'Salto', transfer: 'Transfer', aed: 'AED', variables: 'Variables' };

  const E = {
    datos: null,
    servicioId: null,
    nodoId: null,
    filtro: '',
    ficheroOrigenes: null,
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
    estadoMal: false,
    // Lo que se edita del nodo abierto (nombre y pestañas) y cómo estaba al abrirlo, para saber si hay cambios.
    edicion: null,
    original: '',
    formTransfer: null,
    formOrigen: null,
    busqueda: { abierta: false, texto: '', indice: 0 },
    menu: null,
    pendiente: null,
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
  const esRaiz = (n) => !!servicio() && servicio().flujo.id === n.id;
  /** La acción de producción de un nodo: la guardada, o la de su tipo. La raíz no tiene acción. */
  const accionDe = (n) => (esRaiz(n) ? 'marcador' : (n.detalle && POR_ACCION[n.detalle.accion] && n.detalle.accion) || ACCION_POR_TIPO[n.tipo] || 'marcador');
  /** La acción que se ve: la del panel mientras se edita el nodo abierto. */
  const accionVista = (n) => (E.edicion && n.id === E.nodoId ? E.edicion.detalle.accion : accionDe(n));
  const clonar = (v) => JSON.parse(JSON.stringify(v));

  const mismasCeldas = (a, b) => JSON.stringify(a) === JSON.stringify(b);

  /* ------------------------------------------------------------------ lo que se edita de un nodo */

  const nueve = (lista) => Array.from({ length: 9 }, (_, i) => (lista && lista[i]) || '');

  function textoPorDefecto(n, accion) {
    if (n.texto) return n.texto;
    if (accion === 'ai') return '¿En qué podemos ayudarle?';
    if (accion === 'colgar') return 'Gracias por su llamada.';
    return '';
  }

  /** Las intenciones de un nodo AI del prototipo que no las guardó: sus hijos de intención y adónde lleva cada uno. */
  const intencionesDeHijos = (n) =>
    n.hijos.filter((h) => h.tipo === 'intencion').map((h) => ({ texto: h.nombre, destino: h.hijos[0] ? h.hijos[0].id : h.id }));

  /**
   * Todo lo de las pestañas de un nodo, con lo que trae guardado y, lo que no, con los valores de producción. Es lo que
   * se edita en el panel y lo que se guarda en `detalle`.
   */
  function completar(n) {
    const d = n.detalle ? clonar(n.detalle) : {};
    const accion = accionDe(n);
    const condicionesDeSalto = d.salto && d.salto.condiciones;
    return {
      accion,
      locucion: { voz: VOZ, texto: textoPorDefecto(n, accion), audio: '', espera: accion === 'ai' || accion === 'variables' ? 'Un momento, por favor.' : '', audioEspera: '', ...(d.locucion || {}) },
      condiciones: { dtmf: n.tecla || '', cualquierPulsacion: false, idioma: '', idiomaPorTerminos: false, ...(d.condiciones || {}), terminos: nueve((d.condiciones && d.condiciones.terminos) || n.frases) },
      origenes: d.origenes || (n.origenes || []).map((o) => ({ familia: 'Prefijo', origen: o, descripcion: '' })),
      ia: { grabacion: '15', silencioInicial: '3', silencioFinal: '2', timeout: '10', idioma: 'Español', usarContexto: false, guardarContexto: false, ...(d.ia || {}) },
      intenciones: d.intenciones || intencionesDeHijos(n),
      variablesIa: d.variablesIa || [],
      salto: {
        voz: VOZ,
        ...(d.salto || {}),
        condiciones: condicionesDeSalto || [{ tipo: 'Salto a nodo', destino: n.hijos[0] ? n.hijos[0].id : '', locucion: false, modo: 'texto', texto: '' }],
      },
      transfer: { distribucion: 'secuencial', destinos: [], ocupado: '', noResponde: '', otro: '', ...(d.transfer || {}) },
      aed: { aed: n.destino || '', url: '', dinamica: 'posterior', notificaciones: '', eventos: { inicio: false, conversacion: false, fin: false }, noDisponible: '', ...(d.aed || {}) },
      variables: {
        lista: [],
        salidas: [
          { causa: 'Salto OK captura', destino: '' },
          { causa: 'Error de exceso de intentos', destino: '' },
        ],
        ...(d.variables || {}),
      },
    };
  }

  const partesDe = (ruta) => ruta.split('.').map((p) => (/^\d+$/.test(p) ? Number(p) : p));
  function leer(ruta) {
    return partesDe(ruta).reduce((o, p) => (o == null ? undefined : o[p]), E.edicion);
  }
  function fijar(ruta, valor) {
    const partes = partesDe(ruta);
    const ultima = partes.pop();
    const destino = partes.reduce((o, p) => o[p], E.edicion);
    destino[ultima] = valor;
  }

  function cargarEdicion() {
    const n = nodo();
    E.edicion = n ? { nombre: n.nombre, detalle: completar(n) } : null;
    E.original = JSON.stringify(E.edicion);
    E.formTransfer = { tipo: 'telefono', destino: '', espera: '60', orden: '' };
    E.formOrigen = { familia: 'Número oculto', origen: 'oculto', descripcion: 'Número oculto' };
  }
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
    return !!n && (JSON.stringify(horarioEscrito()) !== JSON.stringify(n.horario || null) || JSON.stringify(E.edicion) !== E.original);
  };

  /* ------------------------------------------------------------------ navegación */

  function abrirServicio(id, nodoId = null, aHorarios = false) {
    E.servicioId = id;
    E.cerrados = new Set();
    E.nodoId = null;
    E.borrador = null;
    E.edicion = null;
    E.menu = null;
    E.busqueda = { abierta: false, texto: '', indice: 0 };
    if (nodoId) abrirNodo(nodoId, aHorarios, false);
    enviar({ type: 'nvoice:ruta', servicio: id, nodo: nodoId });
    pintar();
  }

  function abrirNodo(id, aHorarios = false, avisar = true) {
    const s = servicio();
    if (!s || !buscarNodo(s.flujo, id)) return;
    E.nodoId = id;
    for (const antepasado of caminoA(s.flujo, id) || []) E.cerrados.delete(antepasado);
    E.pestana = aHorarios ? 'condiciones' : POR_ACCION[accionDe(nodo())].inicial;
    E.segmento = aHorarios ? 'horarios' : 'voz';
    E.estado = '';
    E.estadoMal = false;
    E.menu = null;
    cargarBorrador();
    cargarEdicion();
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
    E.edicion = null;
    E.estado = '';
    enviar({ type: 'nvoice:ruta', servicio: E.servicioId, nodo: null });
    pintar();
  }

  function volverALaLista() {
    E.servicioId = null;
    E.nodoId = null;
    E.borrador = null;
    E.edicion = null;
    E.menu = null;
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

  /** Las colas del ACD a las que pasa un nodo: la de su AED o las colas de su transferencia. */
  function colasDelNodo(n) {
    const d = n.detalle || {};
    const accion = accionDe(n);
    if (accion === 'aed') return [(d.aed && d.aed.aed) || n.destino].filter(Boolean);
    if (accion === 'transferencia') return ((d.transfer && d.transfer.destinos) || []).filter((x) => x.tipo === 'cola').map((x) => x.destino);
    return [];
  }

  function colasDelServicio(s) {
    return [...new Set(nodosDe(s.flujo).flatMap(colasDelNodo))];
  }

  const colasDeTodos = () => [...new Set(E.datos.servicios.flatMap((s) => nodosDe(s.flujo).flatMap(colasDelNodo)))];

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

  /** Los nodos que casan con la búsqueda del árbol, en el orden en que se leen. */
  function encontrados() {
    const t = E.busqueda.texto.trim().toLowerCase();
    const s = servicio();
    return t && s ? nodosDe(s.flujo).filter((n) => n.nombre.toLowerCase().includes(t)) : [];
  }

  function disenador() {
    const s = servicio();
    const n = nodo();
    const hallados = encontrados();
    // Lo que hay que desplegar para ver lo encontrado.
    const abiertos = new Set(hallados.flatMap((h) => caminoA(s.flujo, h.id) || []));
    const conHijos = nodosDe(s.flujo).filter((x) => x.hijos.length && x.id !== s.flujo.id);
    const todoAbierto = conHijos.every((x) => !E.cerrados.has(x.id));
    const busqueda = E.busqueda.abierta
      ? `<div class="nv-buscar-nodo">
          <input id="nv-buscar-nodo" type="search" placeholder="Buscar nodo..." aria-label="Buscar nodo" value="${esc(E.busqueda.texto)}" data-accion="buscar-nodo" autocomplete="off" />
          <span class="nv-buscar-nodo__cuenta" role="status">${E.busqueda.texto.trim() ? (hallados.length ? `${Math.min(E.busqueda.indice, hallados.length - 1) + 1} de ${hallados.length}` : 'Sin resultados') : ''}</span>
        </div>`
      : '';
    return `
      <div class="nv-titulo">
        <button type="button" class="nv-volver" data-accion="lista" aria-label="Volver a los servicios">${icono('volver')}</button>
        <h1 class="nv-titulo__texto">${esc(s.numero)} | ${esc(s.name)}</h1>
        <span class="nv-titulo__insignia" aria-hidden="true">C</span>
        <span class="nv-titulo__acciones">${icono('variables', 'nv-icono--cian')}${icono('ajustes', 'nv-icono--ajustes')}</span>
      </div>
      <section class="nv-tarjeta" aria-label="Flujo de ${esc(s.name)}">
        <div class="nv-arbol ${n ? 'nv-arbol--con-panel' : ''}">
          <span class="nv-arbol__herramientas">
            <button type="button" class="nv-herramienta" data-accion="todo" aria-label="${todoAbierto ? 'Plegar todo' : 'Desplegar todo'}">${icono('ampliar')}</button>
            <button type="button" class="nv-herramienta ${E.busqueda.abierta ? 'nv-herramienta--activa' : ''}" data-accion="abrir-busqueda" aria-label="Buscar nodo" aria-expanded="${E.busqueda.abierta}">${icono('buscar_nodo')}</button>
          </span>
          ${busqueda}
          <div class="nv-arbol__desplazable">
            <ul class="nv-ramas" role="tree" aria-label="Nodos del flujo">${rama(s.flujo, abiertos, new Set(hallados.map((h) => h.id)))}</ul>
          </div>
          ${menu()}
        </div>
        ${n ? panel(n) : ''}
      </section>`;
  }

  function rama(n, abiertos, hallados) {
    const icon = POR_ACCION[accionVista(n)].icono;
    const cerrado = E.cerrados.has(n.id) && !abiertos.has(n.id);
    const elegido = E.nodoId === n.id;
    const salida = !!nodo() && nodo().hijos.some((h) => h.id === n.id);
    const nombre = elegido && E.edicion ? E.edicion.nombre : n.nombre;
    const desplegar = n.hijos.length
      ? `<button type="button" class="nv-desplegar ${cerrado ? 'nv-desplegar--cerrado' : ''}" data-accion="desplegar" data-id="${esc(n.id)}" aria-label="${cerrado ? 'Desplegar' : 'Plegar'} ${esc(n.nombre)}"></button>`
      : '<span class="nv-desplegar nv-desplegar--hueco" aria-hidden="true"></span>';
    return `
      <li class="nv-rama" role="treeitem" aria-expanded="${n.hijos.length ? !cerrado : 'false'}" aria-selected="${elegido}">
        <div class="nv-rama__fila">
          ${desplegar}
          <button type="button" id="nv-nodo-${esc(n.id)}" class="nv-nodo ${elegido ? 'nv-nodo--elegido' : ''} ${salida ? 'nv-nodo--salida' : ''} ${hallados.has(n.id) ? 'nv-nodo--encontrado' : ''}" data-accion="nodo" data-id="${esc(n.id)}" aria-haspopup="menu">
            ${icono(icon, `nv-tipo--${icon}`)}<span>${esc(nombre)}</span>
          </button>
        </div>
        ${n.hijos.length && !cerrado ? `<ul class="nv-ramas" role="group">${n.hijos.map((h) => rama(h, abiertos, hallados)).join('')}</ul>` : ''}
      </li>`;
  }

  /** El menú del clic derecho en un nodo: añadir un hijo o eliminarlo, con su confirmación en el mismo menú. */
  function menu() {
    const m = E.menu;
    const s = servicio();
    const n = m && s ? buscarNodo(s.flujo, m.id) : null;
    if (!n) return '';
    const raizDelFlujo = n.id === s.flujo.id;
    const debajo = nodosDe(n).length - 1;
    const cuerpo = m.confirmar
      ? `<p class="nv-menu__pregunta">¿Eliminar «${esc(n.nombre)}»${debajo ? ` y ${debajo === 1 ? 'el nodo' : `los ${debajo} nodos`} que cuelgan de él` : ''}?</p>
         <div class="nv-menu__botones">
           <button type="button" class="nv-boton" role="menuitem" data-accion="menu-cancelar">Cancelar</button>
           <button type="button" class="nv-boton nv-boton--peligro" role="menuitem" data-accion="menu-eliminar-si">Eliminar</button>
         </div>`
      : `<button type="button" class="nv-menu__opcion" role="menuitem" data-accion="menu-anadir">Añadir nodo hijo</button>
         <button type="button" class="nv-menu__opcion" role="menuitem" data-accion="menu-eliminar" ${raizDelFlujo ? 'disabled' : ''}>Eliminar nodo</button>`;
    return `<div class="nv-menu" role="menu" aria-label="Acciones de ${esc(n.nombre)}" style="left: ${m.x}px; top: ${m.y}px">${cuerpo}</div>`;
  }

  function panel(n) {
    if (E.cargando || !E.edicion) {
      return `<div class="nv-panel"><div class="nv-carga" role="status" aria-label="Cargando el nodo"><span></span><span></span><span></span><span></span></div></div>`;
    }
    const d = E.edicion.detalle;
    const a = POR_ACCION[d.accion];
    const raizDelFlujo = esRaiz(n);
    const pestanas = a.pestanas
      .map(
        (p) =>
          `<button type="button" role="tab" class="nv-pestana ${E.pestana === p ? 'nv-pestana--activa' : ''}" aria-selected="${E.pestana === p}" data-accion="pestana" data-pestana="${p}">${PESTANAS[p]}</button>`,
      )
      .join('');
    return `
      <div class="nv-panel" aria-label="Nodo ${esc(E.edicion.nombre)}">
        <button type="button" class="nv-panel__cerrar" data-accion="cerrar" aria-label="Cerrar">${icono('cerrar')}</button>
        <div class="nv-panel__cabeza">
          <label class="nv-panel__nombre">${icono(a.icono, `nv-tipo--${a.icono}`)}<input id="nv-nombre-nodo" aria-label="Nombre del nodo" value="${esc(E.edicion.nombre)}" data-campo="nombre" data-eco="nodo" maxlength="100" autocomplete="off" /></label>
          <div class="nv-accion__fila ${d.accion === 'ai' ? '' : 'nv-accion__fila--sola'}">
            <div class="nv-accion">
              <label for="nv-accion">Acción:</label>
              <select id="nv-accion" class="nv-select-grande ${d.accion === 'ai' ? 'nv-select-grande--ia' : ''}" data-accion="accion" ${raizDelFlujo ? 'disabled' : ''}>${ACCIONES.map(([v, t]) => `<option value="${v}" ${v === d.accion ? 'selected' : ''}>${t}</option>`).join('')}</select>
            </div>
            ${d.accion === 'ai' ? '<select class="nv-select-grande nv-select-grande--corto" aria-label="Tipo de AI"><option>Intenciones</option></select>' : ''}
          </div>
        </div>
        <div class="nv-pestanas" role="tablist">${pestanas}</div>
        <div class="nv-panel__cuerpo" role="tabpanel" aria-label="${PESTANAS[E.pestana] || ''}">${cuerpo(n)}</div>
        <div class="nv-pie">
          <span class="nv-pie__estado ${E.estadoMal ? 'nv-pie__estado--mal' : ''}" role="status">${esc(E.estado)}</span>
          <button type="button" class="nv-boton" data-accion="cancelar">Cancelar</button>
          <button type="button" class="nv-boton nv-boton--primario" data-accion="guardar">Guardar</button>
        </div>
      </div>`;
  }

  function cuerpo(n) {
    const d = E.edicion.detalle;
    if (!POR_ACCION[d.accion].pestanas.includes(E.pestana)) E.pestana = POR_ACCION[d.accion].inicial;
    switch (E.pestana) {
      case 'locucion':
        return pLocucion(d);
      case 'ai':
        return pIa();
      case 'intenciones':
        return pIntenciones(d);
      case 'salto':
        return pSalto(d);
      case 'transfer':
        return pTransfer(d);
      case 'aed':
        return pAed(d);
      case 'variables':
        return pVariables(d);
      default:
        return condiciones(n);
    }
  }

  /* --- Piezas de las pestañas */

  const opciones = (lista, elegido) => lista.map((v) => `<option ${v === elegido ? 'selected' : ''}>${esc(v)}</option>`).join('');

  function vozTts(ruta) {
    const actual = leer(ruta);
    return `<div class="nv-fila"><span>TTS Voz:</span><select class="nv-select" aria-label="TTS Voz" data-campo="${ruta}">${opciones(VOCES.includes(actual) ? VOCES : [actual, ...VOCES], actual)}</select></div>`;
  }

  /** Un campo de texto de una fila con su rótulo a la izquierda. */
  function campo(rotulo, ruta, ancho = 130, { extra = '', clase = '', nombre = rotulo } = {}) {
    return `<div class="nv-fila"><span class="nv-rotulo ${clase}">${rotulo}</span><input class="nv-campo" style="width: ${ancho}px" aria-label="${esc(nombre)}" data-campo="${ruta}" value="${esc(leer(ruta))}" autocomplete="off" ${extra} /></div>`;
  }

  function casilla(texto, ruta, extra = '') {
    // «class-extra»: la casilla de producción con su rótulo debajo (Locución del salto, idioma por términos).
    if (extra === 'class-extra') return `<label class="nv-check nv-check--bajo"><input type="checkbox" data-campo="${ruta}" ${leer(ruta) ? 'checked' : ''} /><span>${texto}</span></label>`;
    return `<label class="nv-check" ${extra}><input type="checkbox" data-campo="${ruta}" ${leer(ruta) ? 'checked' : ''} /> ${texto}</label>`;
  }

  function radio(texto, ruta, valor) {
    return `<label class="nv-check"><input type="radio" name="${ruta}" value="${esc(valor)}" data-campo="${ruta}" ${leer(ruta) === valor ? 'checked' : ''} /> ${texto}</label>`;
  }

  /** Los nodos del flujo para elegir adónde salta algo: su nombre y, si se repite, el de su padre. */
  function nodosParaSaltar() {
    const s = servicio();
    const todos = nodosDe(s.flujo);
    const veces = new Map();
    todos.forEach((x) => veces.set(x.nombre, (veces.get(x.nombre) || 0) + 1));
    const padreDe = new Map();
    todos.forEach((x) => x.hijos.forEach((h) => padreDe.set(h.id, x)));
    return todos.map((x) => ({ id: x.id, nombre: veces.get(x.nombre) > 1 && padreDe.get(x.id) ? `${x.nombre} · ${padreDe.get(x.id).nombre}` : x.nombre }));
  }

  /** El nodo al que salta algo: la pastilla de producción (cian con nodo, gris sin él), que se despliega para elegirlo. */
  function destino(ruta, rotulo, vacio = 'gris', ancho = 0) {
    const actual = leer(ruta) || '';
    const lista = nodosParaSaltar();
    const existe = lista.some((x) => x.id === actual);
    return `<select class="nv-destino ${existe ? '' : `nv-destino--${vacio}`}" ${ancho ? `style="width: ${ancho}px"` : ''} aria-label="${esc(rotulo)}" data-campo="${ruta}" data-repintar>
        <option value="" ${existe ? '' : 'selected'}>${vacio === 'boton' ? 'Seleccionar nodo' : ''}</option>
        ${lista.map((x) => `<option value="${esc(x.id)}" ${x.id === actual ? 'selected' : ''}>${esc(x.nombre)}</option>`).join('')}
      </select>`;
  }

  /** «Audio · + Añadir»: el fichero se elige en el ordenador y se guarda su nombre (en el prototipo no se sube). */
  function audio(ruta, rotulo) {
    const nombre = leer(ruta);
    return nombre
      ? `<div class="nv-fila"><span class="nv-archivo">${esc(nombre)}</span><button type="button" class="nv-icono-boton" data-accion="lista-vaciar" data-ruta="${ruta}" aria-label="Quitar ${esc(rotulo)}">${icono('papelera')}</button></div>`
      : `<label class="nv-enlace nv-enlace--fichero">+ Añadir<input type="file" accept="audio/*" class="nv-oculto" data-accion="audio" data-ruta="${ruta}" aria-label="Añadir ${esc(rotulo)}" /></label>`;
  }

  const quitar = (ruta, i, rotulo) =>
    `<button type="button" class="nv-icono-boton" data-accion="lista-quitar" data-ruta="${ruta}" data-i="${i}" aria-label="Quitar ${esc(rotulo)}">${icono('papelera')}</button>`;

  /* --- Locución */

  function pLocucion(d) {
    const l = d.locucion;
    const espera = d.accion === 'ai' || d.accion === 'variables';
    return `
      <div class="nv-seccion nv-seccion--primera">Locución de entrada</div>
      <div class="nv-voz">${vozTts('detalle.locucion.voz')}</div>
      <div class="nv-fila nv-fila--texto"><span>Texto <span id="nv-cuenta-texto">${MAX_TEXTO - l.texto.length}</span> caracteres permitidos</span><span class="nv-visto" aria-hidden="true">✓</span></div>
      <textarea class="nv-texto nv-texto--locucion" aria-label="Texto de la locución" data-campo="detalle.locucion.texto" data-cuenta="nv-cuenta-texto" maxlength="${MAX_TEXTO}">${esc(l.texto)}</textarea>
      <div class="nv-fila nv-fila--audio">Audio</div>
      ${audio('detalle.locucion.audio', 'audio de la locución')}
      ${
        espera
          ? `<div class="nv-seccion nv-seccion--espera">Locución de espera</div>
             <div class="nv-fila"><span>Texto <span id="nv-cuenta-espera">${MAX_TEXTO - l.espera.length}</span> caracteres permitidos</span></div>
             <textarea class="nv-texto nv-texto--locucion" aria-label="Locución de espera" data-campo="detalle.locucion.espera" data-cuenta="nv-cuenta-espera" maxlength="${MAX_TEXTO}">${esc(l.espera)}</textarea>
             <div class="nv-fila nv-fila--audio">Audio</div>
             ${audio('detalle.locucion.audioEspera', 'audio de espera')}`
          : ''
      }`;
  }

  /* --- AI */

  function pIa() {
    const ruta = 'detalle.ia';
    return `
      <div class="nv-seccion nv-seccion--primera">Configuración AI</div>
      ${campo('Tiempo maximo grabación (segundos)', `${ruta}.grabacion`, 183, { extra: 'inputmode="numeric"', clase: 'nv-rotulo--ia' })}
      ${campo('Tiempo de silencio inicial (segundos)', `${ruta}.silencioInicial`, 183, { extra: 'inputmode="numeric"', clase: 'nv-rotulo--ia' })}
      ${campo('Tiempo de silencio final (segundos)', `${ruta}.silencioFinal`, 183, { extra: 'inputmode="numeric"', clase: 'nv-rotulo--ia' })}
      ${campo('Timeout AI (segundos)', `${ruta}.timeout`, 183, { extra: 'inputmode="numeric"', clase: 'nv-rotulo--ia' })}
      <div class="nv-fila nv-fila--aire"><span class="nv-rotulo nv-rotulo--ia">Idioma de reconocimiento</span><select class="nv-select" style="width: 183px" aria-label="Idioma de reconocimiento" data-campo="${ruta}.idioma">${opciones(IDIOMAS, leer(`${ruta}.idioma`))}</select></div>
      <div class="nv-fila nv-fila--contexto"><span class="nv-rotulo nv-rotulo--ia">Utilizar contexto</span><input type="checkbox" aria-label="Utilizar contexto" data-campo="${ruta}.usarContexto" ${leer(`${ruta}.usarContexto`) ? 'checked' : ''} /></div>
      <div class="nv-fila nv-fila--contexto"><span class="nv-rotulo nv-rotulo--ia">Almacenar contexto</span><input type="checkbox" aria-label="Almacenar contexto" data-campo="${ruta}.guardarContexto" ${leer(`${ruta}.guardarContexto`) ? 'checked' : ''} /></div>`;
  }

  /** «Selecciona Variable»: el desplegable que añade una variable a la lista. */
  function eligeVariable(ruta, ya) {
    const libres = VARIABLES.filter((v) => !ya.includes(v));
    return `<select class="nv-elige-variable" aria-label="Selecciona Variable" data-accion="variable-anadir" data-ruta="${ruta}"><option value="">Selecciona Variable</option>${libres.map((v) => `<option>${esc(v)}</option>`).join('')}</select>`;
  }

  function pIntenciones(d) {
    const filas = d.intenciones
      .map(
        (it, i) => `
        <input class="nv-campo" value="${esc(it.texto)}" aria-label="Intención ${i + 1}" data-campo="detalle.intenciones.${i}.texto" autocomplete="off" />
        ${destino(`detalle.intenciones.${i}.destino`, `Nodo salto de la intención ${i + 1}`, 'cian', 151)}
        <span class="nv-acciones">${quitar('detalle.intenciones', i, `la intención ${i + 1}`)}</span>`,
      )
      .join('');
    const variables = d.variablesIa
      .map((v, i) => `<span class="nv-variable">${esc(v)}</span><span class="nv-acciones">${quitarConGuion('detalle.variablesIa', i, v)}</span>${i === 0 ? eligeVariable('detalle.variablesIa', d.variablesIa) : ''}`)
      .join('');
    return `
      <div class="nv-seccion nv-seccion--primera">Intenciones</div>
      <div class="nv-mini">
        <span class="nv-mini__cabeza">Intención</span><span class="nv-mini__cabeza">Nodo salto</span><span class="nv-mini__cabeza">Acciones Nodo</span>
        ${filas}
      </div>
      <p><button type="button" class="nv-enlace" data-accion="lista-anadir" data-ruta="detalle.intenciones" data-molde="intencion">+ Añadir intención</button></p>
      <div class="nv-seccion">Variables</div>
      <div class="nv-variables">
        <span class="nv-mini__cabeza">Nombre</span><span class="nv-mini__cabeza">Acción</span><span class="nv-mini__cabeza"></span>
        ${variables || eligeVariable('detalle.variablesIa', d.variablesIa)}
      </div>`;
  }

  /** El «—» de producción que quita una fila. */
  const quitarConGuion = (ruta, i, rotulo) =>
    `<button type="button" class="nv-guion" data-accion="lista-quitar" data-ruta="${ruta}" data-i="${i}" aria-label="Quitar ${esc(rotulo)}"></button>`;

  /* --- Salto */

  function pSalto(d) {
    const condiciones = d.salto.condiciones
      .map((c, i) => {
        const base = `detalle.salto.condiciones.${i}`;
        return `
        <div class="nv-condicion">CONDICIÓN: ${i === 0 ? 'Por defecto' : `Intento ${i + 1}`}<span class="nv-condicion__visto" aria-hidden="true">✓</span></div>
        <div class="nv-fila nv-fila--salto">
          <select class="nv-select nv-select--salto" aria-label="Tipo de salto ${i + 1}" data-campo="${base}.tipo">${opciones(['Salto a nodo', 'Colgar'], c.tipo)}</select>
          <span class="nv-salto__nodo">${c.tipo === 'Colgar' ? '' : destino(`${base}.destino`, `Nodo del salto ${i + 1}`, 'gris', 164)}</span>
          ${i === 0 ? `<button type="button" class="nv-icono-boton" data-accion="lista-vaciar" data-ruta="${base}.destino" aria-label="Quitar el nodo del salto ${i + 1}">${icono('papelera')}</button>` : quitar('detalle.salto.condiciones', i, `la condición ${i + 1}`)}
          ${casilla('Locución', `${base}.locucion`, 'class-extra')}
        </div>
        ${
          c.locucion
            ? `<div class="nv-fila nv-fila--locucion-salto">
                <span class="nv-radios">${radio('Texto', `${base}.modo`, 'texto')}${radio('Archivo', `${base}.modo`, 'archivo')}</span>
                ${
                  c.modo === 'archivo'
                    ? `<span class="nv-salto-audio">${audio(`${base}.audio`, `audio del salto ${i + 1}`)}</span>`
                    : `<textarea class="nv-texto" aria-label="Locución del salto ${i + 1}" data-campo="${base}.texto" maxlength="${MAX_TEXTO}">${esc(c.texto)}</textarea>`
                }
              </div>`
            : ''
        }`;
      })
      .join('');
    return `
      <div class="nv-seccion nv-seccion--primera">Acción salto</div>
      <div class="nv-voz nv-voz--salto">${vozTts('detalle.salto.voz')}</div>
      ${condiciones}
      <p><button type="button" class="nv-enlace" data-accion="lista-anadir" data-ruta="detalle.salto.condiciones" data-molde="condicion">+ Añadir condición de intento</button></p>`;
  }

  /* --- Transferencia */

  function pTransfer(d) {
    const t = d.transfer;
    const f = E.formTransfer;
    const lista = t.destinos.length
      ? t.destinos
          .map(
            (x, i) =>
              `<li class="nv-destinos__fila"><span>${x.tipo === 'cola' ? 'Cola' : 'Teléfono'}</span><span>${esc(x.destino)}</span><span>${esc(x.espera)} s</span>${quitar('detalle.transfer.destinos', i, `el destino ${x.destino}`)}</li>`,
          )
          .join('')
      : '';
    const salto = (rotulo, campoDe) => `<div class="nv-fila nv-fila--transfer-salto"><span class="nv-gris nv-rotulo nv-rotulo--transfer">${rotulo}</span>${destino(`detalle.transfer.${campoDe}`, `${rotulo}: nodo`, 'boton', 150)}</div>`;
    return `
      <div class="nv-seccion nv-seccion--primera">Transferencia</div>
      <div class="nv-fila">Distribución de llamadas: ${radio('Secuencial', 'detalle.transfer.distribucion', 'secuencial')}${radio('Porcentual', 'detalle.transfer.distribucion', 'porcentual')}</div>
      <div class="nv-caja-doble nv-caja-doble--transfer">
        <ul class="nv-destinos" aria-label="Destinos de la transferencia">${lista}</ul>
        <div class="nv-caja-doble__form">
          <div class="nv-fila nv-fila--prieta">
            <label class="nv-check"><input type="radio" name="nv-ft-tipo" data-form="formTransfer.tipo" value="telefono" ${f.tipo === 'telefono' ? 'checked' : ''} /> Teléfono</label>
            <label class="nv-check nv-check--cola"><input type="radio" name="nv-ft-tipo" data-form="formTransfer.tipo" value="cola" ${f.tipo === 'cola' ? 'checked' : ''} /> Cola</label>
          </div>
          <div class="nv-fila nv-fila--prieta"><span class="nv-rotulo nv-rotulo--corto">Destino:</span><input class="nv-campo" style="width: 64px" aria-label="Destino" data-form="formTransfer.destino" value="${esc(f.destino)}" autocomplete="off" /></div>
          <div class="nv-fila nv-fila--prieta"><span class="nv-rotulo nv-rotulo--corto">Tiempo espera:</span><input class="nv-campo" style="width: 62px" aria-label="Tiempo espera" data-form="formTransfer.espera" value="${esc(f.espera)}" inputmode="numeric" /> segundos</div>
          <div class="nv-fila nv-fila--prieta"><span class="nv-rotulo nv-rotulo--corto">Orden:</span><select class="nv-select nv-select--orden" style="width: 122px" aria-label="Orden" data-form="formTransfer.orden"><option value="">--</option>${[1, 2, 3, 4, 5].map((o) => `<option ${String(o) === f.orden ? 'selected' : ''}>${o}</option>`).join('')}</select></div>
          <div class="nv-caja-doble__botones">
            <button type="button" class="nv-boton nv-boton--pequeno nv-boton--gris" data-accion="destino-anadir">Añadir destino</button>
            <button type="button" class="nv-boton nv-boton--pequeno nv-boton--gris" data-accion="lista-vaciar" data-ruta="detalle.transfer.destinos">Borrar todos</button>
          </div>
        </div>
      </div>
      <div class="nv-seccion">Saltar a otro nodo si la transferencia no se ha podido realizar</div>
      ${salto('Ocupado', 'ocupado')}
      ${salto('No responde', 'noResponde')}
      ${salto('Otro motivo', 'otro')}`;
  }

  /* --- AED */

  function pAed(d) {
    const colas = [...new Set([...AED_FIJOS, ...colasDeTodos(), d.aed.aed].filter(Boolean))].sort((x, y) => x.localeCompare(y, 'es'));
    return `
      <div class="nv-seccion nv-seccion--primera">AED</div>
      <div class="nv-aed">
        <div class="nv-fila"><span class="nv-rotulo nv-rotulo--aed">Seleccione el AED</span><select class="nv-select" style="width: 212px" aria-label="Seleccione el AED" data-campo="detalle.aed.aed"><option value=""></option>${opciones(colas, d.aed.aed)}</select></div>
        ${campo('ACD Agent - URL', 'detalle.aed.url', 357, { clase: 'nv-rotulo--aed' })}
        <div class="nv-fila"><span class="nv-rotulo nv-rotulo--aed">Dinámica de URL</span>${radio('previa al descuelgue', 'detalle.aed.dinamica', 'previa')}${radio('posterior al descuelgue', 'detalle.aed.dinamica', 'posterior')}</div>
      </div>
      <div class="nv-seccion">Notificaciones</div>
      <div class="nv-aed">
        ${campo('URL', 'detalle.aed.notificaciones', 369, { clase: 'nv-rotulo--url', nombre: 'URL de notificaciones' })}
        <div class="nv-fila"><span class="nv-rotulo nv-rotulo--eventos">Eventos</span>${casilla('Inicio llamada', 'detalle.aed.eventos.inicio')}${casilla('Inicio conversación', 'detalle.aed.eventos.conversacion')}${casilla('Fin de conversación', 'detalle.aed.eventos.fin')}</div>
      </div>
      <div class="nv-seccion">Saltar a otro nodo si la llamada no se ha podido atender</div>
      <div class="nv-fila"><span class="nv-gris nv-rotulo nv-rotulo--largo">El operador no está disponible</span>${destino('detalle.aed.noDisponible', 'El operador no está disponible: nodo', 'gris', 154)}</div>`;
  }

  /* --- Variables */

  function pVariables(d) {
    const v = d.variables;
    const filas = v.lista
      .map(
        (x, i) => `
        <input class="nv-campo" value="${esc(x.nombre)}" aria-label="Variable ${i + 1}" data-campo="detalle.variables.lista.${i}.nombre" autocomplete="off" />
        <input type="checkbox" class="nv-variables__obligatoria" aria-label="${esc(x.nombre)} obligatoria" data-campo="detalle.variables.lista.${i}.obligatoria" ${x.obligatoria ? 'checked' : ''} />
        <span class="nv-acciones">${quitarConGuion('detalle.variables.lista', i, x.nombre)}</span>
        ${i === 0 ? eligeVariable('detalle.variables.lista', v.lista.map((y) => y.nombre)) : ''}`,
      )
      .join('');
    const salidas = v.salidas
      .map(
        (x, i) => `
        <span>${esc(x.causa)}</span>
        ${destino(`detalle.variables.salidas.${i}.destino`, `${x.causa}: nodo salto`, 'cian', 178)}
        <span class="nv-acciones"><button type="button" class="nv-icono-boton" data-accion="salida-vaciar" data-i="${i}" aria-label="Quitar el nodo de ${esc(x.causa)}">${icono('papelera')}</button></span>`,
      )
      .join('');
    return `
      <div class="nv-seccion nv-seccion--primera">Variables</div>
      <div class="nv-variables nv-variables--tres">
        <span class="nv-mini__cabeza">Nombre</span><span class="nv-mini__cabeza">Obligatoria</span><span class="nv-mini__cabeza">Acción</span><span class="nv-mini__cabeza"></span>
        ${filas || eligeVariable('detalle.variables.lista', [])}
      </div>
      <div class="nv-seccion nv-seccion--salidas">Salidas</div>
      <div class="nv-mini nv-mini--salidas">
        <span class="nv-mini__cabeza">Causa</span><span class="nv-mini__cabeza">Nodo salto</span><span class="nv-mini__cabeza">Acciones Nodo</span>
        ${salidas}
      </div>`;
  }

  /* --- Condiciones: voz y teclas, horarios, origen */

  function condiciones(n) {
    const segmento = (clave, texto) =>
      `<button type="button" class="nv-segmento ${E.segmento === clave ? 'nv-segmento--activo' : ''}" aria-pressed="${E.segmento === clave}" data-accion="segmento" data-segmento="${clave}">${texto}</button>`;
    const contenido = E.segmento === 'horarios' ? horarios() : E.segmento === 'origen' ? pOrigen() : vozYTeclas(n);
    return `<div class="nv-segmentos">${segmento('voz', 'Voz+Dtmf')}${segmento('horarios', 'Horarios')}${segmento('origen', 'Origen')}</div>${contenido}`;
  }

  function vozYTeclas() {
    const c = 'detalle.condiciones';
    const terminos = Array.from(
      { length: 9 },
      (_, i) => `<div class="nv-fila nv-fila--termino"><span class="nv-rotulo nv-rotulo--termino">Término ${i + 1}</span><input class="nv-campo" style="width: 214px" aria-label="Término ${i + 1}" data-campo="${c}.terminos.${i}" value="${esc(leer(`${c}.terminos.${i}`))}" autocomplete="off" /></div>`,
    ).join('');
    const idioma = leer(`${c}.idioma`);
    return `
      <div class="nv-seccion nv-seccion--primera">Introducir DTMF</div>
      <div class="nv-dos-columnas">
        <div class="nv-fila nv-fila--junta"><span>DTMF</span><input class="nv-campo" style="width: 119px" aria-label="DTMF" data-campo="${c}.dtmf" value="${esc(leer(`${c}.dtmf`))}" inputmode="numeric" autocomplete="off" /></div>
        ${casilla('Acceder con cualquier otra pulsación', `${c}.cualquierPulsacion`)}
      </div>
      <div class="nv-seccion">Idioma</div>
      <div class="nv-dos-columnas nv-dos-columnas--idioma">
        <div class="nv-fila nv-fila--junta"><span>Nodo:</span><select class="nv-select" style="width: 119px" aria-label="Idioma del nodo" data-campo="${c}.idioma"><option value=""></option>${opciones(IDIOMAS, idioma)}</select><span class="nv-heredado">| Heredado: Español</span></div>
        ${casilla('Activar selección de idioma en términos reconocibles', `${c}.idiomaPorTerminos`, 'class-extra')}
      </div>
      <div class="nv-seccion">Términos reconocibles</div>
      ${terminos}`;
  }

  function pOrigen() {
    const lista = E.edicion.detalle.origenes;
    const f = E.formOrigen;
    const filas = lista
      .map((o, i) => `<li class="nv-origenes__fila"><span>${esc(o.familia)}</span><span>${esc(o.origen)}</span><span>${esc(o.descripcion)}</span>${quitar('detalle.origenes', i, `el origen ${o.origen}`)}</li>`)
      .join('');
    return `
      <div class="nv-seccion nv-seccion--primera">Configuración Orígenes<svg class="nv-nube" viewBox="0 0 24 22" aria-hidden="true" focusable="false"><path d="M8 14H6A4 4 0 0 1 5.6 6A5.5 5.5 0 0 1 16 4.5A4.5 4.5 0 0 1 18 14H16M12 8V20M9 17L12 20L15 17"/></svg></div>
      <div class="nv-caja-doble nv-caja-doble--origenes">
        <div class="nv-origenes">
          <div class="nv-origenes__fila nv-gris"><span>Familias</span><span>Prefijo</span><span>Origen</span></div>
          <ul aria-label="Orígenes">${filas}</ul>
        </div>
        <div class="nv-caja-doble__form">
          <div class="nv-fila nv-fila--prieta"><span class="nv-rotulo nv-rotulo--origen">Familia:</span><select class="nv-select" style="width: 110px" aria-label="Familia" data-form="formOrigen.familia">${opciones(FAMILIAS, f.familia)}</select></div>
          <div class="nv-fila nv-fila--prieta"><span class="nv-rotulo nv-rotulo--origen">Origen:</span><input class="nv-campo" style="width: 110px" aria-label="Origen" data-form="formOrigen.origen" value="${esc(f.origen)}" autocomplete="off" /></div>
          <div class="nv-fila nv-fila--prieta"><span class="nv-rotulo nv-rotulo--origen">Descripción:</span><input class="nv-campo" style="width: 110px" aria-label="Descripción" data-form="formOrigen.descripcion" value="${esc(f.descripcion)}" autocomplete="off" /></div>
          <div class="nv-caja-doble__botones">
            <button type="button" class="nv-boton nv-boton--pequeno nv-boton--gris" data-accion="origen-anadir">Añadir origen</button>
            <button type="button" class="nv-boton nv-boton--pequeno nv-boton--gris" data-accion="lista-vaciar" data-ruta="detalle.origenes">Borrar todos</button>
          </div>
        </div>
      </div>
      <div class="nv-fichero">Fichero</div>
      <div class="nv-fila nv-fila--fichero">
        <label class="nv-enlace nv-enlace--fichero">+ Añadir<input type="file" accept=".csv,.txt,text/csv,text/plain" class="nv-oculto" data-accion="origenes-fichero" aria-label="Añadir fichero de orígenes" /></label>
        <span class="nv-archivo">${esc(E.ficheroOrigenes ? E.ficheroOrigenes.nombre : '')}</span>
        <button type="button" class="nv-boton nv-boton--primario nv-boton--pequeno" data-accion="origenes-importar" ${E.ficheroOrigenes ? '' : 'disabled'}>Importar</button>
      </div>`;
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
        <select id="nv-horario" class="nv-select nv-select--horario" data-accion="horario"><option value="" ${b ? '' : 'selected'}>Ningun horario seleccionado</option>${opciones}${propio}</select>
        <button type="button" class="nv-enlace" style="margin-left: 26px" data-accion="anadir">Añadir horario</button>
      </div>
      <div class="nv-fila">
        <label class="nv-etiqueta" for="nv-caso">Caso</label>
        <select id="nv-caso" class="nv-select nv-select--horario" data-accion="caso">${casos}</select>
      </div>
      ${
        propioSinRepo
          ? `<div class="nv-fila"><label class="nv-etiqueta nv-etiqueta--gris" for="nv-nombre-horario">Nombre</label><input id="nv-nombre-horario" class="nv-campo nv-campo--nombre" data-accion="nombre" placeholder="Nuevo horario (escriba aqui el nuevo nombre)" value="${esc(b.propio.nombre || '')}" /></div>`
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
    if (!n || !E.edicion) return;
    if (E.celdas) {
      const { errores } = leerCeldas(E.celdas, true);
      E.errores = errores;
      if (errores.size) {
        E.estado = 'Revisa las horas del horario';
        E.estadoMal = true;
        E.pestana = 'condiciones';
        E.segmento = 'horarios';
        pintar();
        return;
      }
    }
    const nombre = E.edicion.nombre.trim();
    if (!nombre) {
      E.estado = 'El nodo necesita un nombre';
      E.estadoMal = true;
      pintar();
      document.getElementById('nv-nombre-nodo')?.focus();
      return;
    }
    E.edicion.nombre = nombre;
    const h = horarioEscrito();
    if (h && h.propio && !h.horarioId && !h.propio.nombre) h.propio = { ...h.propio, nombre: 'Nuevo horario' };
    if (!sucio()) {
      E.estado = 'Sin cambios';
      E.estadoMal = false;
      pintar();
      return;
    }
    enviar({ type: 'nvoice:guardar', servicio: E.servicioId, nodo: n.id, nombre, detalle: E.edicion.detalle, horario: h ? { ...h, caso: E.caso } : null });
    // Lo guardado es ahora lo de partida: lo que vuelva del Supervisor ya no cuenta como cambio.
    E.original = JSON.stringify(E.edicion);
    E.estado = 'Nodo guardado';
    E.estadoMal = false;
    pintar();
  }

  /* --- Listas de las pestañas: añadir, quitar y vaciar */

  const MOLDES = {
    intencion: () => ({ texto: '', destino: '' }),
    condicion: () => ({ tipo: 'Salto a nodo', destino: '', locucion: false, modo: 'texto', texto: '' }),
  };

  function anadirALista(ruta, molde) {
    leer(ruta).push(MOLDES[molde]());
    pintar();
    // El foco, al campo de la fila nueva.
    const campos = document.querySelectorAll(`[data-campo^="${ruta}."]`);
    const ultimo = [...campos].filter((c) => c.tagName === 'INPUT' || c.tagName === 'SELECT').pop();
    ultimo?.closest('.nv-mini, .nv-panel__cuerpo')?.querySelectorAll(`[data-campo^="${ruta}.${leer(ruta).length - 1}."]`)[0]?.focus();
  }

  function quitarDeLista(ruta, i) {
    leer(ruta).splice(i, 1);
    pintar();
  }

  function vaciar(ruta) {
    const actual = leer(ruta);
    fijar(ruta, Array.isArray(actual) ? [] : '');
    pintar();
  }

  function anadirDestino() {
    const f = E.formTransfer;
    const texto = f.destino.trim();
    if (!texto) {
      E.estado = 'Escribe el destino de la transferencia';
      E.estadoMal = true;
      pintar();
      document.querySelector('[data-form="formTransfer.destino"]')?.focus();
      return;
    }
    E.edicion.detalle.transfer.destinos.push({ tipo: f.tipo, destino: texto, espera: f.espera.trim() || '60', orden: f.orden });
    E.formTransfer = { tipo: f.tipo, destino: '', espera: '60', orden: '' };
    E.estado = '';
    E.estadoMal = false;
    pintar();
  }

  function anadirOrigen() {
    const f = E.formOrigen;
    if (!f.origen.trim()) {
      E.estado = 'Escribe el origen';
      E.estadoMal = true;
      pintar();
      return;
    }
    E.edicion.detalle.origenes.push({ familia: f.familia, origen: f.origen.trim(), descripcion: f.descripcion.trim() });
    E.formOrigen = { familia: 'Prefijo', origen: '', descripcion: '' };
    E.estado = '';
    E.estadoMal = false;
    pintar();
  }

  /** Un fichero de orígenes: una línea por origen, «familia;origen;descripción» (o solo el origen, que va como prefijo). */
  function importarOrigenes() {
    const f = E.ficheroOrigenes;
    if (!f) return;
    const nuevos = f.texto
      .split(/\r?\n/)
      .map((l) => l.split(/[;,\t]/).map((x) => x.trim()))
      .filter((p) => p.some(Boolean))
      .map((p) => (p.length >= 2 ? { familia: FAMILIAS.includes(p[0]) ? p[0] : 'Prefijo', origen: p[1], descripcion: p[2] || '' } : { familia: 'Prefijo', origen: p[0], descripcion: '' }));
    E.edicion.detalle.origenes.push(...nuevos);
    E.ficheroOrigenes = null;
    E.estado = nuevos.length === 1 ? '1 origen importado' : `${nuevos.length} orígenes importados`;
    E.estadoMal = false;
    pintar();
  }

  /* --- El árbol: buscar, desplegar todo y el menú del clic derecho */

  function desplegarTodo() {
    const s = servicio();
    const conHijos = nodosDe(s.flujo).filter((x) => x.hijos.length && x.id !== s.flujo.id);
    const todoAbierto = conHijos.every((x) => !E.cerrados.has(x.id));
    E.cerrados = todoAbierto ? new Set(conHijos.map((x) => x.id)) : new Set();
    pintar();
  }

  function irAlEncontrado(paso) {
    const lista = encontrados();
    if (!lista.length) return;
    E.busqueda.indice = (E.busqueda.indice + paso + lista.length) % lista.length;
    abrirNodo(lista[E.busqueda.indice].id);
    document.getElementById('nv-buscar-nodo')?.focus();
  }

  function abrirMenu(id, x, y) {
    const arbol = document.querySelector('.nv-arbol');
    if (!arbol) return;
    const caja = arbol.getBoundingClientRect();
    E.menu = { id, x: Math.max(8, Math.min(x - caja.left, caja.width - 190)), y: Math.max(8, y - caja.top), confirmar: false };
    pintar();
    document.querySelector('.nv-menu [role="menuitem"]:not([disabled])')?.focus();
  }

  function cerrarMenu(devolverFoco = true) {
    const id = E.menu && E.menu.id;
    E.menu = null;
    pintar();
    if (devolverFoco && id) document.getElementById(`nv-nodo-${id}`)?.focus();
  }

  function anadirNodo() {
    const padreId = E.menu.id;
    const todos = E.datos.servicios.flatMap((s) => nodosDe(s.flujo));
    const id = `n${Math.max(0, ...todos.map((x) => Number(String(x.id).slice(1)) || 0)) + 1}`;
    E.menu = null;
    E.cerrados.delete(padreId);
    E.pendiente = id;
    enviar({ type: 'nvoice:anadir', servicio: E.servicioId, padre: padreId, id, nombre: 'Nuevo nodo', accion: 'marcador' });
    pintar();
  }

  function eliminarNodo() {
    const s = servicio();
    const n = buscarNodo(s.flujo, E.menu.id);
    E.menu = null;
    if (!n || n.id === s.flujo.id) return pintar();
    // Si el panel abierto es de lo que se quita, se cierra.
    if (E.nodoId && nodosDe(n).some((x) => x.id === E.nodoId)) cerrarNodo();
    enviar({ type: 'nvoice:eliminar', servicio: E.servicioId, nodo: n.id });
    pintar();
  }

  document.addEventListener('click', (ev) => {
    if (E.menu && !ev.target.closest('.nv-menu')) {
      E.menu = null;
      if (!ev.target.closest('[data-accion]')) return pintar();
    }
    const el = ev.target.closest('[data-accion]');
    if (!el || el.tagName === 'SELECT' || el.type === 'file') return;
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
    else if (accion === 'lista-anadir') anadirALista(el.dataset.ruta, el.dataset.molde);
    else if (accion === 'lista-quitar') quitarDeLista(el.dataset.ruta, Number(el.dataset.i));
    else if (accion === 'lista-vaciar') vaciar(el.dataset.ruta);
    else if (accion === 'salida-vaciar') {
      E.edicion.detalle.variables.salidas[Number(el.dataset.i)].destino = '';
      pintar();
    } else if (accion === 'destino-anadir') anadirDestino();
    else if (accion === 'origen-anadir') anadirOrigen();
    else if (accion === 'origenes-importar') importarOrigenes();
    else if (accion === 'todo') desplegarTodo();
    else if (accion === 'abrir-busqueda') {
      E.busqueda = { abierta: !E.busqueda.abierta, texto: '', indice: 0 };
      pintar();
      if (E.busqueda.abierta) document.getElementById('nv-buscar-nodo')?.focus();
    } else if (accion === 'menu-anadir') anadirNodo();
    else if (accion === 'menu-eliminar') {
      E.menu = { ...E.menu, confirmar: true };
      pintar();
      document.querySelector('[data-accion="menu-cancelar"]')?.focus();
    } else if (accion === 'menu-cancelar') cerrarMenu();
    else if (accion === 'menu-eliminar-si') eliminarNodo();
  });

  document.addEventListener('contextmenu', (ev) => {
    const el = ev.target.closest('[data-accion="nodo"]');
    if (!el) return;
    ev.preventDefault();
    abrirMenu(el.dataset.id, ev.clientX, ev.clientY);
  });

  document.addEventListener('keydown', (ev) => {
    const fila = ev.target.closest && ev.target.closest('[data-accion="servicio"]');
    if (fila && (ev.key === 'Enter' || ev.key === ' ')) {
      ev.preventDefault();
      abrirServicio(Number(fila.dataset.id));
      return;
    }
    // El menú de un nodo, también con el teclado: la tecla de menú o Mayúsculas+F10.
    const enNodo = ev.target.closest && ev.target.closest('[data-accion="nodo"]');
    if (enNodo && (ev.key === 'ContextMenu' || (ev.shiftKey && ev.key === 'F10'))) {
      ev.preventDefault();
      const r = enNodo.getBoundingClientRect();
      abrirMenu(enNodo.dataset.id, r.left + 24, r.bottom);
      return;
    }
    if (E.menu && ev.key === 'Escape') {
      ev.preventDefault();
      cerrarMenu();
      return;
    }
    if (E.menu && (ev.key === 'ArrowDown' || ev.key === 'ArrowUp')) {
      const items = [...document.querySelectorAll('.nv-menu [role="menuitem"]:not([disabled])')];
      const i = items.indexOf(document.activeElement);
      items[(i + (ev.key === 'ArrowDown' ? 1 : -1) + items.length) % items.length]?.focus();
      ev.preventDefault();
      return;
    }
    if (ev.target.id === 'nv-buscar-nodo') {
      if (ev.key === 'Enter') {
        ev.preventDefault();
        irAlEncontrado(ev.shiftKey ? -1 : encontrados().length && E.nodoId === (encontrados()[E.busqueda.indice] || {}).id ? 1 : 0);
      } else if (ev.key === 'Escape') {
        E.busqueda = { abierta: false, texto: '', indice: 0 };
        pintar();
        document.querySelector('[data-accion="abrir-busqueda"]')?.focus();
      }
    }
  });

  document.addEventListener('change', (ev) => {
    const el = ev.target;
    const accion = el.dataset && el.dataset.accion;
    if (el.dataset && el.dataset.campo && E.edicion) {
      // Selects, casillas y opciones de las pestañas: se apuntan y, si cambian lo que se ve, se repinta.
      const valor = el.type === 'checkbox' ? el.checked : el.value;
      if (el.type === 'radio' && !el.checked) return;
      fijar(el.dataset.campo, valor);
      if (el.tagName === 'SELECT' || el.type === 'checkbox' || el.type === 'radio') pintar();
      return;
    }
    if (el.dataset && el.dataset.form) {
      const [form, clave] = el.dataset.form.split('.');
      E[form] = { ...E[form], [clave]: el.value };
      return;
    }
    if (accion === 'accion') {
      E.edicion.detalle.accion = el.value;
      E.pestana = POR_ACCION[el.value].inicial;
      pintar();
    } else if (accion === 'variable-anadir' && el.value) {
      const ruta = el.dataset.ruta;
      leer(ruta).push(ruta === 'detalle.variablesIa' ? el.value : { nombre: el.value, obligatoria: false });
      pintar();
      document.querySelector(`[data-accion="variable-anadir"][data-ruta="${ruta}"]`)?.focus();
    } else if (accion === 'audio' && el.files && el.files[0]) {
      fijar(el.dataset.ruta, el.files[0].name);
      pintar();
    } else if (accion === 'origenes-fichero' && el.files && el.files[0]) {
      const fichero = el.files[0];
      fichero.text().then((texto) => {
        E.ficheroOrigenes = { nombre: fichero.name, texto };
        pintar();
      });
    } else if (accion === 'hora') alCambiarHora(el);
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
    if (el.dataset && el.dataset.campo && E.edicion && el.type !== 'checkbox' && el.type !== 'radio' && el.tagName !== 'SELECT') {
      // Lo que se escribe se apunta sin repintar, para no perder el foco ni lo que se está escribiendo.
      fijar(el.dataset.campo, el.value);
      if (el.dataset.cuenta) document.getElementById(el.dataset.cuenta).textContent = String(MAX_TEXTO - el.value.length);
      if (el.dataset.eco === 'nodo') {
        const enArbol = document.querySelector(`#nv-nodo-${CSS.escape(E.nodoId)} span`);
        if (enArbol) enArbol.textContent = el.value;
      }
      return;
    }
    if (el.dataset && el.dataset.form) {
      const [form, clave] = el.dataset.form.split('.');
      E[form] = { ...E[form], [clave]: el.value };
      return;
    }
    if (accion === 'buscar') {
      E.filtro = el.value;
      pintar();
    } else if (accion === 'buscar-nodo') {
      E.busqueda = { ...E.busqueda, texto: el.value, indice: 0 };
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
      } else if (E.nodoId && !nodo()) {
        cerrarNodo();
      } else if (E.nodoId && !sucio()) {
        // Lo guardado vuelve del Supervisor: el panel enseña lo que quedó.
        cargarBorrador();
        cargarEdicion();
      }
      if (E.servicioId && !servicio()) E.servicioId = null;
      if (E.pendiente && servicio() && buscarNodo(servicio().flujo, E.pendiente)) {
        // El nodo recién añadido: se abre con su nombre listo para cambiarlo.
        const id = E.pendiente;
        E.pendiente = null;
        abrirNodo(id);
        setTimeout(() => {
          const nombre = document.getElementById('nv-nombre-nodo');
          nombre?.focus();
          nombre?.select();
        }, 320);
        return;
      }
      pintar();
    } else if (msg.type === 'nvoice:ir') {
      const mismo = msg.servicio === E.servicioId && (msg.nodo || null) === E.nodoId;
      if (mismo) return;
      if (!msg.servicio) {
        E.servicioId = null;
        E.nodoId = null;
        E.edicion = null;
        pintar();
      } else {
        E.servicioId = msg.servicio;
        E.nodoId = null;
        E.edicion = null;
        if (msg.nodo) abrirNodo(msg.nodo, true, false);
        else pintar();
      }
    }
  });

  pintar();
  enviar({ type: 'nvoice:listo' });
})();
