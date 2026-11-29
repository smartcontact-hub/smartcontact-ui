/**
 * El almacenamiento del navegador, o `null` si el navegador lo niega (DD-259).
 *
 * Es la ÚNICA puerta a `localStorage` y `sessionStorage` en el Supervisor: lo vigila ESLint
 * (`no-restricted-globals` y `no-restricted-syntax` en `eslint.config.js`), que pone rojo cualquier otro acceso.
 *
 * Por qué una puerta. Con «Bloquear todas las cookies» en Chrome, en Firefox con las cookies apagadas o dentro de un
 * `iframe` con `sandbox` sin `allow-same-origin`, el navegador no devuelve un almacén vacío: LEER la propiedad lanza
 * `SecurityError` (medido el 2026-11-29 en Chromium: `window.localStorage`, `window.sessionStorage` y también
 * `typeof localStorage`). Las guardas de antes (`if (!window.localStorage)`, `typeof localStorage === 'undefined'`)
 * iban FUERA de su `try`, así que la excepción salía de `main.ts` antes de arrancar Angular y la app se quedaba en
 * blanco, con 22 `catch` más abajo que prometían degradar.
 *
 * `getItem` puede seguir devolviendo `null` y `setItem` puede seguir lanzando (cuota llena): quien escribe conserva su
 * `try`. Esto solo quita de en medio el acceso que rompía antes de llegar a él.
 */
export function almacenLocal(): Storage | null {
  return almacen('localStorage');
}

/** Como `almacenLocal`, para lo que dura lo que dura la pestaña. */
export function almacenDeSesion(): Storage | null {
  return almacen('sessionStorage');
}

function almacen(cual: 'localStorage' | 'sessionStorage'): Storage | null {
  try {
    return typeof window === 'undefined' ? null : (window[cual] ?? null);
  } catch {
    return null;
  }
}
