/**
 * Las preguntas sugeridas de «Pregunta a la IA» fuera de una ficha de componente (la portada, Fundamentos, Instalar),
 * cada una con la ficha que la contesta. El panel manda esa ficha al Worker con la pregunta.
 *
 * Por qué la ficha va pegada a la pregunta: fuera de una ficha, el Worker solo lee el índice (`llms.txt`) y las fichas
 * que la pregunta NOMBRA por su título entero. «¿Qué token de color…?» no casa con «Tokens semánticos» ni «¿Cómo importo
 * un componente…?» con nada, y el asistente contestaba «no hay información» (medido el 2026-12-02 contra el asistente
 * publicado). Vive aquí, en JavaScript, para que `scripts/__tests__/docs-ia.test.mjs` compruebe que cada ficha existe y
 * trae la respuesta.
 *
 * `respuesta`: lo que la ficha tiene que decir para que la pregunta tenga respuesta (la prueba lo busca en ella).
 */
export const SUGERENCIAS_GENERALES = [
  { clave: 'chrome.ask.sug.aviso', ficha: 'message', respuesta: ['severity', 'sc-toast'] },
  { clave: 'chrome.ask.sug.color', ficha: 'tokens', respuesta: ['--sc-text-secondary'] },
  {
    clave: 'chrome.ask.sug.importar',
    ficha: 'instalar',
    respuesta: ["from '@smartcontact-hub/components'", 'imports: [', 'provideSmartContactUi', 'npm i'],
  },
];
