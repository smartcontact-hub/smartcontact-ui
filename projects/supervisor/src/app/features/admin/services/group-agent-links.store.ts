import { computed, Injectable, signal, Signal } from '@angular/core';

import { GROUP_AGENT_LINKS_SEED } from './group-agent-links.seed';
import { GroupAgentLink } from './group-agent-links.types';
import { linkWithFamilies, linkWithLevels } from './group-channels.core.mjs';
import { createVersionedStorage } from '@core/services/local-store.factory';

const STORAGE_KEY = 'sc-group-agent-links';
const VERSION_KEY = 'sc-group-agent-links-v';
/** Bump on shape change. v1 = initial DD#54 model. Las familias de DD-147 no la suben: se ponen al día al leer. */
const CURRENT_VERSION = 1;

/**
 * Single source of truth for `(agentId, groupId)` permissions.
 *
 * Why a dedicated store instead of embedding on Agent or Group:
 *   - putting the array on either side forces one feature store to import
 *     the other (write-fan-out, circular risk);
 *   - the link is a join row by definition — keeping it standalone lets
 *     both feature stores derive read-only signals (`linksForAgent`,
 *     `linksForGroup`) without coupling.
 *
 * Cascade entry points live here too (`removeAgent`, `removeGroup`) so that
 * when an entity is deleted, link cleanup is a single call from the caller —
 * analogous to `LabelCascadeService`. Recortar los canales de un enlace a los
 * que ofrece su grupo es de `clampLinksToChannels` (`group-channels.core.mjs`).
 */
@Injectable({ providedIn: 'root' })
export class GroupAgentLinksStore {
  /** Persistencia versionada compartida con `createLocalStore`. Este store no puede
   *  usar la factoría entera porque su clave es compuesta (`groupId` + `agentId`),
   *  no un `id: number` — pero SÍ puede compartir la mitad de guardar. */
  private readonly storage = createVersionedStorage<GroupAgentLink>({
    storageKey: STORAGE_KEY,
    versionKey: VERSION_KEY,
    currentVersion: CURRENT_VERSION,
    defaults: GROUP_AGENT_LINKS_SEED,
    /* Lo guardado antes de DD-147 con WhatsApp como canal del agente se lee con Chat; lo siguiente que se escriba ya
     * va así. E1b migra también el nivel antiguo a Teléfono. Subir la versión tiraría lo guardado. */
    normalize: (link) => linkWithLevels(linkWithFamilies(link)),
  });

  private readonly state = signal<readonly GroupAgentLink[]>(this.storage.read());

  /** Read-only signal of every link in the system. */
  readonly links: Signal<readonly GroupAgentLink[]> = this.state.asReadonly();

  /** Indexed view: links grouped by agentId for O(1) lookups. */
  private readonly linksByAgentId = computed(() => {
    const map = new Map<number, GroupAgentLink[]>();
    for (const link of this.state()) {
      const bucket = map.get(link.agentId);
      if (bucket) bucket.push(link);
      else map.set(link.agentId, [link]);
    }
    return map;
  });

  /** Indexed view: links grouped by groupId for O(1) lookups. */
  private readonly linksByGroupId = computed(() => {
    const map = new Map<number, GroupAgentLink[]>();
    for (const link of this.state()) {
      const bucket = map.get(link.groupId);
      if (bucket) bucket.push(link);
      else map.set(link.groupId, [link]);
    }
    return map;
  });

  /** All links for a given agent. */
  linksForAgent(agentId: number): readonly GroupAgentLink[] {
    return this.linksByAgentId().get(agentId) ?? [];
  }

  /** All links for a given group. */
  linksForGroup(groupId: number): readonly GroupAgentLink[] {
    return this.linksByGroupId().get(groupId) ?? [];
  }

  /** Replace all links for one agent in one go (used by agent-form save). */
  replaceLinksForAgent(agentId: number, links: readonly GroupAgentLink[]): void {
    const filtered = this.state().filter((l) => l.agentId !== agentId);
    this.commit([...filtered, ...links.filter((l) => l.agentId === agentId)]);
  }

  /** Replace all links for one group in one go (used by group-form save). */
  replaceLinksForGroup(groupId: number, links: readonly GroupAgentLink[]): void {
    const filtered = this.state().filter((l) => l.groupId !== groupId);
    this.commit([...filtered, ...links.filter((l) => l.groupId === groupId)]);
  }

  /** Drop every link that points at a deleted agent. */
  removeAgent(agentId: number): void {
    this.commit(this.state().filter((l) => l.agentId !== agentId));
  }

  /** Drop every link that points at a deleted group. */
  removeGroup(groupId: number): void {
    this.commit(this.state().filter((l) => l.groupId !== groupId));
  }

  private commit(next: readonly GroupAgentLink[]): void {
    this.state.set(next);
    this.storage.write(next);
  }
}
