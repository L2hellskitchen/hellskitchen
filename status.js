'use strict';
(() => {
  const url = 'https://l2hellskitchen.duckdns.org/api/status.php';
  const login = document.getElementById('login-status');
  const game = document.getElementById('game-status');
  const players = document.getElementById('players-online');
  const note = document.getElementById('status-note');
  if (!login || !game || !players || !note) return;
  let busy = false, timer = null;
  function state(el, value) {
    const name = value === true ? 'online' : value === false ? 'offline' : 'unknown';
    const text = name === 'unknown' ? 'SIN DATOS' : name.toUpperCase();
    if (el.dataset.state !== name) el.dataset.state = name;
    if (el.textContent !== text) el.textContent = text;
  }
  function count(value) {
    const valid = Number.isSafeInteger(value) && value >= 0;
    const text = valid ? new Intl.NumberFormat('es-AR').format(value) : '—';
    if (players.textContent !== text) players.textContent = text;
    players.setAttribute('aria-label', valid ? value + ' jugadores conectados' : 'Cantidad no disponible');
    return valid;
  }
  function unknown(message) {
    state(login, null);
    state(game, null);
    count(null);
    note.textContent = message;
  }
  async function refresh() {
    if (busy || document.hidden) return;
    busy = true;
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 8000);
    try {
      const res = await fetch(url, {
        method: 'GET', cache: 'no-store', credentials: 'omit',
        redirect: 'error', signal: controller.signal
      });
      if (!res.ok) throw new Error('API unavailable');
      const data = await res.json();
      // Formato de la API de Miguel: login/game = ONLINE u OFFLINE; players = entero.
      const parseState = value => {
        const normalized = typeof value === 'string' ? value.trim().toUpperCase() : '';
        return normalized === 'ONLINE' ? true : normalized === 'OFFLINE' ? false : null;
      };
      if (!data || data.ok !== true) throw new Error('Invalid response');
      const loginOnline = parseState(data.login);
      const gameOnline = parseState(data.game);
      if (loginOnline === null || gameOnline === null) throw new Error('Invalid server status');
      state(login, loginOnline);
      state(game, gameOnline);
      const reportedPlayers = data.players;
      const available = count(gameOnline || reportedPlayers === 0 ? reportedPlayers : null);
      note.textContent = 'Actualización automática cada 30 segundos.' +
        (available ? '' : ' Contador de jugadores no disponible.');
    } catch {
      unknown('No se pudo consultar el estado. Se volverá a intentar automáticamente.');
    } finally {
      clearTimeout(timeout);
      busy = false;
    }
  }
  function start() {
    if (timer !== null) clearInterval(timer);
    timer = null;
    if (document.hidden) return;
    refresh();
    timer = setInterval(refresh, 30000);
  }
  document.addEventListener('visibilitychange', start);
  start();
})();

// Lista de personajes conectados según la API pública de Miguel.
// Solo se consulta cuando la lista está abierta y la pestaña está visible.
(() => {
  const endpoint = 'https://l2hellskitchen.duckdns.org/api/online.php';
  const roster = document.getElementById('online-roster');
  const message = document.getElementById('online-message');
  const wrap = document.getElementById('online-table-wrap');
  const body = document.getElementById('lista-jugadores-online');
  if (!roster || !message || !wrap || !body) return;
  let timer = null, active = null, pending = false;
  const fmt = new Intl.NumberFormat('es-AR');
  const visible = () => roster.open && !document.hidden;
  const validInt = value => Number.isSafeInteger(value) && value >= 0;
  function say(text) {
    if (message.textContent !== text) message.textContent = text;
  }
  function clear(text) {
    body.replaceChildren();
    wrap.hidden = true;
    say(text);
  }
  function show(data) {
    if (!data || data.ok !== true || !validInt(data.count) || !Array.isArray(data.players)) {
      throw new Error('Invalid online list');
    }
    const rows = document.createDocumentFragment();
    let valid = 0;
    for (const player of data.players) {
      if (!player || typeof player.name !== 'string' || !player.name.trim() ||
          typeof player.class !== 'string' || !player.class.trim() ||
          !validInt(player.level) || !validInt(player.pvp) || !validInt(player.pk)) continue;
      const row = document.createElement('tr');
      // Nunca insertar texto de personajes o clases con innerHTML.
      for (const value of [player.name, player.level, player.class, fmt.format(player.pvp), fmt.format(player.pk)]) {
        const cell = document.createElement('td');
        cell.textContent = String(value);
        row.appendChild(cell);
      }
      rows.appendChild(row);
      valid++;
    }
    body.replaceChildren(rows);
    wrap.hidden = valid === 0;
    if (data.count === 0 && valid === 0) {
      say('No hay jugadores conectados.');
    } else if (valid === 0) {
      say('El listado no está disponible.');
    } else {
      say((valid === data.count ? fmt.format(data.count) + ' jugadores conectados' :
        'Mostrando ' + fmt.format(valid) + ' personajes · Total informado: ' + fmt.format(data.count)) +
        ' · Actualización cada 30 segundos.');
    }
  }
  async function refresh() {
    if (pending || !visible()) return;
    pending = true;
    const controller = new AbortController();
    active = controller;
    const timeout = setTimeout(() => controller.abort(), 8000);
    try {
      const res = await fetch(endpoint, {
        method: 'GET', cache: 'no-store', credentials: 'omit',
        redirect: 'error', signal: controller.signal
      });
      if (!res.ok) throw new Error('API unavailable');
      const data = await res.json();
      if (visible() && active === controller && !controller.signal.aborted) show(data);
    } catch {
      if (visible() && active === controller) clear('No se pudo consultar la lista. Se volverá a intentar automáticamente.');
    } finally {
      clearTimeout(timeout);
      if (active === controller) { active = null; pending = false; }
    }
  }
  function start() {
    if (timer !== null) clearInterval(timer);
    timer = null;
    if (!visible()) {
      if (active) { active.abort(); active = null; pending = false; }
      return;
    }
    if (!pending) {
      say('Consultando jugadores conectados…');
      refresh();
    }
    timer = setInterval(refresh, 30000);
  }
  roster.addEventListener('toggle', start);
  document.addEventListener('visibilitychange', start);
  start();
})();
