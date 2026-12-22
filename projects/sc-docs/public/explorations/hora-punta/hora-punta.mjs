// HORA PUNTA · la pantalla. Las reglas están en `turno.core.mjs`, el día lo simula la centralita del Supervisor
// (`centralita.core.mjs`, copia idéntica que vigila `hora-punta.test.mjs`) y la ola la pinta `ola/ola.mjs`.
import * as motor from './centralita.core.mjs';
import { AGENTES, COLAS_POSIBLES, crearTurno, estadoDelTurno, FINAL, GRUPOS, INICIO, LUNES, SUCESOS } from './turno.core.mjs';
import { crearOla } from './ola/ola.mjs';

const $ = (id) => document.getElementById(id);
/** Dos horas en tres minutos. */
const RITMO = (FINAL - INICIO) / 180;
/** Llamadas perdidas en cuatro minutos que tiran al surfista. */
const REVOLCON = 8;
const nombreDe = (lista, id) => lista.find((x) => x.id === id).nombre;
const horaDe = (t) => `${Math.floor(t / 3600)}:${String(Math.floor((t % 3600) / 60)).padStart(2, '0')}`;
const quieto = matchMedia('(prefers-reduced-motion: reduce)').matches;

let ola = null;
let turno = crearTurno(motor);
let decisiones = [];
let t = INICIO;
let jugando = false;
let pausado = false;
let ultimoRevolcon = 0;
let avisados = new Set();
let finDelAviso = 0;

// ─── La sala: se monta una vez y luego solo se ponen al día sus textos ───
const sala = new Map();
for (const g of GRUPOS) {
  const caja = document.createElement('section');
  caja.className = 'grupo';
  caja.innerHTML = `<div class="linea"><h2>${g.nombre}</h2><span class="cifra"><b></b> esperando</span></div><div class="puestos" aria-hidden="true"></div><div class="gente"></div><div class="cabe"><span>Caben en la cola</span><div><button aria-label="Menos sitio en la cola de ${g.nombre}">−</button><b aria-live="polite"></b><button aria-label="Más sitio en la cola de ${g.nombre}">+</button></div></div>`;
  const [menos, mas] = caja.querySelectorAll('.cabe button');
  menos.onclick = () => cambiarCola(g.id, -1);
  mas.onclick = () => cambiarCola(g.id, 1);
  $('sala').append(caja);
  sala.set(g.id, { caja, menos, mas, esperan: caja.querySelector('.cifra b'), puestos: caja.querySelector('.puestos'), gente: caja.querySelector('.gente'), cabe: caja.querySelector('.cabe b') });
}
const fichas = new Map();
for (const a of AGENTES) {
  const b = document.createElement('button');
  b.className = 'agente';
  b.innerHTML = `${a.nombre}<small></small>`;
  b.onclick = () => mover(a);
  fichas.set(a.id, b);
}

// ─── Decisiones ───
const ahora = () => Math.floor(t) + 1;
function mover(a) {
  if (!jugando || pausado) return;
  const desde = estadoDelTurno(decisiones, ahora()).donde.get(a.id);
  decisiones.push({ t: ahora(), tipo: 'mover', agente: a.id, grupo: a.sabe.find((g) => g !== desde) });
  const b = fichas.get(a.id);
  colocar();
  b.classList.remove('llega');
  void b.offsetWidth;
  b.classList.add('llega');
  b.focus({ preventScroll: true });
  mirar();
}
function cambiarCola(grupo, paso) {
  if (!jugando || pausado) return;
  const i = COLAS_POSIBLES.indexOf(estadoDelTurno(decisiones, ahora()).colas.get(grupo)) + paso;
  if (i < 0 || i >= COLAS_POSIBLES.length) return;
  decisiones.push({ t: ahora(), tipo: 'cola', grupo, tamano: COLAS_POSIBLES[i] });
  mirar();
}
/** Cada agente, en la caja de su grupo. Solo se mueve el que cambia: así no se pierde el foco de los demás. */
function colocar() {
  const { donde } = estadoDelTurno(decisiones, ahora());
  for (const a of AGENTES) {
    const { gente } = sala.get(donde.get(a.id));
    const b = fichas.get(a.id);
    if (b.parentNode !== gente) gente.append(b);
  }
}

// ─── Leer el turno y pintarlo ───
const texto = (el, v) => el.textContent !== v && (el.textContent = v);
function mirar() {
  const foto = turno.simular(decisiones, Math.floor(t));
  const { donde, colas, enCurso, descansan } = estadoDelTurno(decisiones, ahora());
  for (const g of GRUPOS) {
    const s = sala.get(g.id);
    const n = turno.cifras(foto, g.id).enEspera;
    const cabe = colas.get(g.id);
    texto(s.esperan, String(n));
    texto(s.cabe, String(cabe));
    s.menos.disabled = cabe === COLAS_POSIBLES[0];
    s.mas.disabled = cabe === COLAS_POSIBLES.at(-1);
    s.puestos.toggleAttribute('data-llena', n >= cabe);
    while (s.puestos.children.length < cabe) s.puestos.append(document.createElement('i'));
    while (s.puestos.children.length > cabe) s.puestos.lastChild.remove();
    [...s.puestos.children].forEach((p, i) => p.classList.toggle('si', i < n));
    s.caja.toggleAttribute('data-pico', enCurso.some((x) => x.grupo === g.id));
  }
  for (const a of AGENTES) {
    const b = fichas.get(a.id);
    const estado = descansan.has(a.id) ? 'descansa' : foto.agentes.get(a.id)?.activos.length ? 'habla' : 'libre';
    const aqui = donde.get(a.id);
    const otro = nombreDe(GRUPOS, a.sabe.find((g) => g !== aqui));
    if (b.dataset.estado !== estado) b.dataset.estado = estado;
    texto(b.lastChild, { descansa: 'Descansando', habla: 'Hablando', libre: 'Libre' }[estado]);
    b.title = `Pasar a ${otro}`;
    b.setAttribute('aria-label', `${a.nombre}, ${b.lastChild.textContent.toLowerCase()}. Pasar de ${nombreDe(GRUPOS, aqui)} a ${otro}`);
  }
  const { esperando, idas } = turno.marea(foto);
  const total = turno.cifras(foto);
  texto($('esperando'), String(esperando));
  texto($('esperando-txt'), esperando === 1 ? 'llamada esperando' : 'llamadas esperando');
  texto($('nota'), total.nivelDeServicio === null ? '–' : `${total.nivelDeServicio} %`);
  texto($('hora'), horaDe(t));
  $('dia').style.transform = `scaleX(${(t - INICIO) / (FINAL - INICIO)})`;
  ola?.fijar(0.5 + 0.62 * Math.min(1, esperando / 6), Math.min(1, idas / REVOLCON));
  if (idas >= REVOLCON && t - ultimoRevolcon > 420) {
    ultimoRevolcon = t;
    ola?.caer();
    avisar('Te ha alcanzado la espuma', `${idas} llamadas perdidas en cuatro minutos.`, 'mal');
  }
  contar(foto);
}
function avisar(titulo, cuerpo, tono = '') {
  const a = $('aviso');
  a.dataset.tono = tono;
  a.firstChild.textContent = titulo;
  a.lastChild.textContent = cuerpo;
  a.hidden = false;
  finDelAviso = t + 6 * RITMO;
}
/** Lo que viene y, al acabar cada pico, cómo ha ido. */
function contar(foto) {
  for (const s of SUCESOS) {
    if (t >= s.aviso && !avisados.has(s.id)) {
      avisados.add(s.id);
      avisar(s.titulo, s.texto);
    } else if (s.tipo === 'pico' && t >= s.hasta && !avisados.has(`${s.id}-fin`)) {
      avisados.add(`${s.id}-fin`);
      const n = turno.delPico(foto, s) ?? 0;
      avisar(n >= 50 ? 'Pico superado' : 'Ha pasado el pico', `${nombreDe(GRUPOS, s.grupo)} atendió a tiempo el ${n} %.`);
    }
  }
  if (t > finDelAviso) $('aviso').hidden = true;
}

// ─── El reloj ───
let antes = 0;
let sinMirar = 0;
function latido(ms) {
  if (!jugando) return;
  requestAnimationFrame(latido);
  const dt = Math.min(0.25, (ms - antes) / 1000);
  antes = ms;
  if (pausado) return;
  t = Math.min(FINAL, t + dt * RITMO);
  sinMirar += dt;
  if (t >= FINAL) return acabar();
  if (sinMirar < 0.2) return;
  sinMirar = 0;
  mirar();
}
function empezar(semilla) {
  if (semilla !== undefined) turno = crearTurno(motor, semilla);
  decisiones = [];
  t = INICIO;
  ultimoRevolcon = 0;
  avisados = new Set();
  $('aviso').hidden = true;
  $('inicio').hidden = $('final').hidden = true;
  document.body.dataset.fase = 'turno';
  pausar(false);
  colocar();
  jugando = true;
  antes = performance.now();
  mirar();
  requestAnimationFrame(latido);
}
function pausar(si) {
  pausado = si;
  ola?.pausar(si);
  $('pausa').textContent = si ? 'Seguir' : 'Pausa';
  $('pausa').setAttribute('aria-pressed', String(si));
}

// ─── El final ───
const contada = ({ tipo, t: cuando, agente, grupo, tamano }) =>
  `${tipo === 'mover' ? `pasar a ${nombreDe(AGENTES, agente)} a ${nombreDe(GRUPOS, grupo)}` : `dejar en ${tamano} la cola de ${nombreDe(GRUPOS, grupo)}`} a las ${horaDe(cuando)}`;
const puntos = (n) => `${n} ${n === 1 ? 'punto' : 'puntos'}`;
function acabar() {
  jugando = false;
  mirar();
  document.body.dataset.fase = 'final';
  const b = turno.balance(decisiones);
  const mas = b.nota - b.sinTocar;
  $('t-final').textContent = mas >= 16 ? 'Has domado el lunes' : mas >= 7 ? 'Buen turno' : mas > 0 ? 'Te has mantenido a flote' : 'Se te ha llevado la ola';
  $('marcas').innerHTML = [['Tu turno', b.nota, 'var(--marca)'], ['Sin tocar nada', b.sinTocar, '#7b8aa3']].map(([n, v, c]) => `<div class="marca"><span>${n}</span><b>${v} %</b><i style="--v:${v}%;--c:${c}"></i></div>`).join('');
  $('cuentas').textContent = `Atendidas ${b.atendidas} llamadas y perdidas ${b.perdidas}. De media esperaron ${b.espera} segundos.`;
  const claves = [];
  if (b.mejor) claves.push(`Lo que más ayudó: ${contada(b.mejor.decision)}. Sin eso, ${puntos(b.mejor.puntos)} menos.`);
  if (b.peor) claves.push(`Lo que más costó: ${contada(b.peor.decision)}. Sin eso, ${puntos(-b.peor.puntos)} más.`);
  if (!decisiones.length) claves.push('No has movido a nadie. Prueba a llevar gente a Soporte antes de las 10:49.');
  $('claves').replaceChildren(...claves.map((c) => Object.assign(document.createElement('li'), { textContent: c })));
  $('final').hidden = false;
  $('final').focus();
}

$('empezar').onclick = () => empezar(LUNES);
$('repetir').onclick = () => empezar();
$('otro').onclick = () => empezar(1 + Math.floor(Math.random() * 9999));
$('pausa').onclick = () => pausar(!pausado);
document.addEventListener('visibilitychange', () => document.hidden && jugando && pausar(true));

// Sin WebGL2 se juega igual, con el fondo de la hoja de estilos.
const tapa = () => (document.body.dataset.fase === 'turno' ? Math.min(0.62, $('sala').offsetHeight / innerHeight) : 0);
try {
  ola = await crearOla($('mar'), { avance: (k) => ($('empezar').textContent = `Preparando el mar, ${Math.round(k * 100)} %`), subir: tapa, quieto });
  $('mar').classList.add('listo');
} catch (e) {
  console.warn('Hora punta, sin la ola:', e.message);
}
document.body.dataset.fase = 'inicio';
$('empezar').disabled = false;
$('empezar').textContent = 'Empezar el turno';
