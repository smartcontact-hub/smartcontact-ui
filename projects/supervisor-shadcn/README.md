# Supervisor desde cero, con shadcn

Experimento de la rama `claude/shadcn-literal`. Responde a una pregunta: cómo haría la plataforma alguien que no ha visto
la nuestra, con la misma lógica por detrás. No se funde en `main` y no usa el sistema de diseño.

- **Componentes**: [spartan/ui](https://spartan.ng), shadcn para Angular. El comportamiento viene de `@spartan-ng/brain`;
  el aspecto, copiado en `src/ui/` como hace shadcn. Solo están los que se usan.
- **Datos**: los de ejemplo del Supervisor y su centralita simulada (`projects/supervisor/src/app/features`), leídos en su
  sitio. Lo que se cambia se guarda en el navegador; «Volver a los datos de partida» está en Ajustes.
- **Verlo en local**: `npx ng serve supervisor-shadcn`.
- **Publicado**: en esta rama, y solo en esta, `npm run build:supervisor` construye esta app. Por eso la vista previa de la
  rama la sirve en lugar del Supervisor.
- **A otra hora**: `?hora=2026-12-21T10:00&velocidad=10` abre la centralita en ese momento.

El repaso final sigue el método de [unslop](https://github.com/heydamir/unslop), de Damir Sokolovsky (CC BY 4.0).
