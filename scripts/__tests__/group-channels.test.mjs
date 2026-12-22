/**
 * Tests de las reglas de canales de grupo
 * (`projects/supervisor/src/app/features/admin/services/group-channels.core.mjs`). Puro, node:test,
 * dentro del gate (`test:unit`).
 *
 * Contratos clave: Chat es la madre de Web Chat (`chat`) y WhatsApp; un enlace con `minOne` no se
 * queda sin canales; y lo que no cambia devuelve el MISMO objeto (sin cambios falsos).
 */
import assert from 'node:assert/strict';
import test from 'node:test';

import {
  canonicalizeChannels,
  channelRemovalImpact,
  clampLinksToChannels,
  diffLinks,
  familyOf,
  fillEmptyLinks,
  hasChatFamily,
  isLastChannel,
  newLinkFor,
  toggleChatFamily,
  toggleGroupChannel,
  toggleLinkChannel,
} from '../../projects/supervisor/src/app/features/admin/services/group-channels.core.mjs';

test('canonicalizeChannels: sin repetidos y en el orden teléfono → chat → whatsapp → email', () => {
  assert.deepEqual(canonicalizeChannels(['email', 'whatsapp', 'phone', 'email', 'chat']), ['phone', 'chat', 'whatsapp', 'email']);
  assert.deepEqual(canonicalizeChannels([]), []);
});

test('familyOf: Web Chat y WhatsApp son Chat', () => {
  assert.equal(familyOf('chat'), 'chat');
  assert.equal(familyOf('whatsapp'), 'chat');
  assert.equal(familyOf('phone'), 'phone');
  assert.equal(familyOf('email'), 'email');
  assert.equal(hasChatFamily(['phone', 'whatsapp']), true);
  assert.equal(hasChatFamily(['phone', 'email']), false);
});

test('toggleGroupChannel: pone y quita un canal sin tocar el resto', () => {
  assert.deepEqual([...toggleGroupChannel(['phone'], 'email')].sort(), ['email', 'phone']);
  assert.deepEqual([...toggleGroupChannel(['phone', 'email'], 'phone')], ['email']);
});

test('toggleChatFamily: encender Chat enciende sus dos subcanales; apagarlo, los apaga', () => {
  assert.deepEqual(canonicalizeChannels([...toggleChatFamily(['phone'])]), ['phone', 'chat', 'whatsapp']);
  assert.deepEqual([...toggleChatFamily(['phone', 'chat', 'whatsapp'])], ['phone']);
  // Con solo uno de los dos, Chat está encendido: el gesto lo apaga entero.
  assert.deepEqual([...toggleChatFamily(['whatsapp', 'email'])], ['email']);
});

test('clampLinksToChannels: recorta a lo que ofrece el grupo y no clona lo que no cambia', () => {
  const intact = { agentId: 1, channels: ['phone'] };
  const trimmed = { agentId: 2, channels: ['phone', 'email'] };
  const out = clampLinksToChannels([intact, trimmed], ['phone', 'chat']);
  assert.equal(out[0], intact);
  assert.deepEqual(out[1].channels, ['phone']);
  assert.equal(out[1].agentId, 2);
});

test('fillEmptyLinks: al activar un canal, el agente sin ninguno lo gana si lo tiene permitido (DD-223)', () => {
  const vacio = { agentId: 1, channels: [] };
  const soloChat = { agentId: 2, channels: [] };
  const conEmail = { agentId: 3, channels: ['email'] };
  const permitidos = { 1: undefined, 2: ['chat'], 3: undefined };
  const out = fillEmptyLinks([vacio, soloChat, conEmail], ['phone', 'email'], ['phone'], (l) => permitidos[l.agentId]);
  assert.deepEqual(out[0].channels, ['phone']);
  // Sin Teléfono permitido sigue sin canales: sale al guardar, con su aviso.
  assert.equal(out[1], soloChat);
  // Quien ya atiende alguno no gana el nuevo.
  assert.equal(out[2], conEmail);
  // Quitar un canal no activa ninguno: nadie gana nada.
  assert.equal(fillEmptyLinks([vacio], ['email'], [])[0], vacio);
  // Con WhatsApp, el agente gana la familia Chat.
  assert.deepEqual(fillEmptyLinks([vacio], ['whatsapp'], ['chat'])[0].channels, ['chat']);
});

test('toggleLinkChannel: añade en orden canónico y quita', () => {
  const link = { agentId: 1, channels: ['email'] };
  assert.deepEqual(toggleLinkChannel(link, 'phone').channels, ['phone', 'email']);
  assert.deepEqual(toggleLinkChannel({ ...link, channels: ['phone', 'email'] }, 'phone').channels, ['email']);
});

test('toggleLinkChannel con minOne: el último canal no se quita (y devuelve el mismo enlace)', () => {
  const last = { agentId: 1, channels: ['whatsapp'] };
  assert.equal(isLastChannel(last, 'whatsapp'), true);
  assert.equal(toggleLinkChannel(last, 'whatsapp', { minOne: true }), last);
  // Sin minOne, como en la ficha del agente (DD-306), sí se queda vacío.
  assert.deepEqual(toggleLinkChannel(last, 'whatsapp').channels, []);
  // Con dos, minOne deja quitar uno.
  assert.deepEqual(toggleLinkChannel({ agentId: 1, channels: ['phone', 'whatsapp'] }, 'phone', { minOne: true }).channels, ['whatsapp']);
});

test('newLinkFor: todos los canales del grupo, habilitado, y nivel solo si se pide', () => {
  assert.deepEqual(newLinkFor({ agentId: 7, groupId: 3, groupChannels: ['email', 'phone'] }), {
    agentId: 7,
    groupId: 3,
    channels: ['phone', 'email'],
    active: true,
  });
  assert.equal(newLinkFor({ agentId: 7, groupId: 3, groupChannels: ['phone'], levels: { phone: 1 } }).levels.phone, 1);
  assert.equal('level' in newLinkFor({ agentId: 7, groupId: 3, groupChannels: ['phone'] }), false);
});

test('channelRemovalImpact: cuenta quién pierde un canal y quién se quedaría sin ninguno', () => {
  const links = [
    { channels: ['phone'] },
    { channels: ['phone', 'chat'] },
    { channels: ['chat'] },
    { channels: ['email'] },
  ];
  assert.deepEqual(channelRemovalImpact(links, ['phone']), { affected: 2, orphaned: 1 });
  assert.deepEqual(channelRemovalImpact(links, ['phone', 'chat']), { affected: 3, orphaned: 3 });
  assert.deepEqual(channelRemovalImpact(links, []), { affected: 0, orphaned: 0 });
});

test('diffLinks cuenta agentes, no casillas: entran, salen o cambian de canales o de nivel', () => {
  const antes = [
    { agentId: 1, channels: ['phone'], active: true },
    { agentId: 2, channels: ['phone', 'chat'], active: true, levels: { phone: 2 } },
    { agentId: 3, channels: ['chat'], active: false },
  ];
  // Nada cambia, aunque el orden de los canales sea otro y el nivel 11 («—», DD-276) venga sin escribir.
  assert.deepEqual(
    diffLinks(antes, [
      { agentId: 1, channels: ['phone'], active: true, levels: { phone: 11 } },
      { agentId: 2, channels: ['chat', 'phone'], active: true, levels: { phone: 2 } },
      { agentId: 3, channels: ['chat'], active: false },
    ]),
    { added: 0, removed: 0, changed: 0, total: 0 },
  );
  // Uno entra, uno sale, uno cambia de canal y otro de nivel: 4 agentes.
  assert.deepEqual(
    diffLinks(antes, [
      { agentId: 1, channels: ['phone', 'whatsapp'], active: true },
      { agentId: 2, channels: ['phone', 'chat'], active: true, levels: { phone: 3 } },
      { agentId: 4, channels: ['phone'], active: true },
    ]),
    { added: 1, removed: 1, changed: 2, total: 4 },
  );
});

test('E3: un enlace nuevo respeta los permisos de la persona, también en un grupo solo de WhatsApp', () => {
  assert.deepEqual(newLinkFor({ agentId: 1, groupId: 11, groupChannels: ['phone', 'whatsapp', 'email'], allowedChannels: ['chat'] }).channels, ['chat']);
  assert.deepEqual(newLinkFor({ agentId: 1, groupId: 11, groupChannels: ['whatsapp'], allowedChannels: ['chat'] }).channels, ['chat']);
  assert.deepEqual(newLinkFor({ agentId: 1, groupId: 11, groupChannels: ['phone'], allowedChannels: [] }).channels, []);
});

test('E3: la intersección de enlace, grupo y permisos conserva niveles, habilitación e identidad si no cambia', () => {
  const intact = { agentId: 1, channels: ['chat'], active: false, levels: { phone: 10, chat: 1 } };
  const trimmed = { agentId: 2, channels: ['phone', 'chat', 'email'], active: true, levels: { phone: 1, chat: 10 } };
  const out = clampLinksToChannels([intact, trimmed], ['phone', 'whatsapp'], () => ['chat']);
  assert.equal(out[0], intact);
  assert.deepEqual(out[1], { ...trimmed, channels: ['chat'] });
  assert.deepEqual(clampLinksToChannels([trimmed], ['phone', 'chat', 'email'], () => [])[0].channels, []);
});

test('E3: sin permisos guardados se conservan las tres familias y no se inventan cambios', () => {
  const link = { agentId: 1, channels: ['phone', 'chat', 'email'], active: true };
  assert.equal(clampLinksToChannels([link], ['phone', 'whatsapp', 'email'], () => undefined)[0], link);
  assert.deepEqual(newLinkFor({ agentId: 1, groupId: 11, groupChannels: ['phone', 'whatsapp', 'email'] }).channels, link.channels);
});
