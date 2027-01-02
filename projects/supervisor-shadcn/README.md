# Revamp UI: el Supervisor desde cero

Experimento de la rama `claude/revamp-ui`. Responde a una pregunta: cómo haría la plataforma alguien que no ha visto
la nuestra, con la misma lógica por detrás. No se funde en `main` y no usa el sistema de diseño.

- **Componentes**: [spartan/ui](https://spartan.ng), shadcn para Angular. El comportamiento viene de `@spartan-ng/brain`;
  el aspecto, copiado en `src/ui/` como hace shadcn. Solo están los que se usan.
- **De otros, además**: [Tiptap](https://tiptap.dev) (MIT) para escribir plantillas,
  [rough-notation](https://roughnotation.com) (MIT) para los trazos de Ajustes → Design system,
  [makeaero](https://github.com/visnalize/makeaero) (MIT) para el tema Frutiger Aero, con su licencia en `public/aero/`, y
  Selawik (OFL) como letra de ese tema. Las notas a mano de Design system van en Caveat (OFL).
- **Datos**: los de ejemplo del Supervisor y su centralita simulada (`projects/supervisor/src/app/features`), leídos en su
  sitio. Lo que se cambia se guarda en el navegador; «Volver a los datos de partida» está en Ajustes.
- **Verlo en local**: `npx ng serve supervisor-shadcn`.
- **Publicado**: en esta rama, y solo en esta, `npm run build:supervisor` construye esta app. Por eso la vista previa de la
  rama la sirve en lugar del Supervisor.
- **A otra hora**: `?hora=2026-12-21T10:00&velocidad=10` abre la centralita en ese momento.

El repaso final sigue el método de [unslop](https://github.com/heydamir/unslop), de Damir Sokolovsky (CC BY 4.0).
