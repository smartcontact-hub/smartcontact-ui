/** Las mismas seis estrategias de reparto, dichas por lo que hacen. El valor guardado no cambia. */
export const ESTRATEGIAS: readonly { valor: string; nombre: string; ayuda: string }[] = [
  { valor: 'Más tiempo inactivo', nombre: 'Quien más tiempo lleva libre', ayuda: 'La más justa cuando todos saben de todo.' },
  { valor: 'Balanceada', nombre: 'Por turnos', ayuda: 'Reparte por igual a lo largo del día.' },
  { valor: 'Menos conversaciones atendidas', nombre: 'Quien menos ha atendido', ayuda: 'Iguala el trabajo entre quien llegó antes y quien llegó después.' },
  { valor: 'Niveles', nombre: 'Primero los expertos', ayuda: 'Empieza por el nivel 1 y baja solo si están ocupados.' },
  { valor: 'Ring All', nombre: 'Suena a todos', ayuda: 'La coge el primero. Solo para equipos pequeños.' },
  { valor: 'Agente exclusivo', nombre: 'La persona que pida el cliente', ayuda: 'Se elige en el recorrido, con su extensión.' },
];
export const estrategia = (valor: string) => ESTRATEGIAS.find((e) => e.valor === valor) ?? ESTRATEGIAS[0];
