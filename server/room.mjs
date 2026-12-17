import { createActivities } from './activities.mjs';
import { filterChat } from './chat-filter.mjs';
import { createChatModeration } from './chat-moderation.mjs';
import { createSessionFeatures } from './session-features.mjs';
import { randomInt, randomUUID, randomBytes, timingSafeEqual, createHmac, scrypt as scryptCallback } from 'node:crypto';
import { promisify } from 'node:util';
import { mkdirSync, readFileSync, writeFileSync, renameSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import phrases from '../shared/phrases.json' with { type: 'json' };
import { carSpaceFree, moveCar, coastParkedCars, releaseCar } from './car-physics.mjs';
import hats from '../shared/hats.json' with { type: 'json' };
import activityCatalog from '../shared/activities.json' with { type: 'json' };

import colors from '../shared/colors.json' with { type: 'json' };
const codeFormat = /^[0-9]{8}$/;
const ADMIN_WINDOW = 60_000;
const scrypt = promisify(scryptCallback);

export function createRoom({ adminCode = process.env.ADMIN_CODE, ownerAccountId = process.env.OWNER_ACCOUNT_ID || 'OW-B8A8EF54B3F7', accountStore = process.env.ACCOUNT_STORE_PATH || 'server/data/accounts.json' } = {}) {
  const players = new Map();
  const joinTickets = new Map();
  const chatModeration = createChatModeration();
  const slots = new Set();
  const cars = new Map();
  const secret = typeof adminCode === 'string' && codeFormat.test(adminCode) ? Buffer.from(adminCode) : null;
  const failedAttempts = [];
  let dirty = false;
  let carsDirty = false;
  let lastAnnouncement = -Infinity;
  let lastPing = Date.now();
  const startTime = lastPing;
  const accountFile = resolve(accountStore);
  const accounts = new Map();
  const supabaseUrl = process.env.SUPABASE_URL?.replace(/\/+$/, '');
  const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (Boolean(supabaseUrl) !== Boolean(supabaseKey)) throw new Error('SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY must both be configured.');
  const useSupabase = Boolean(supabaseUrl && supabaseKey);

  async function supabaseRequest(path, options = {}) {
    const result = await fetch(supabaseUrl + path, {
      ...options,
      headers: {
        apikey: supabaseKey,
        Authorization: `Bearer ${supabaseKey}`,
        'Content-Type': 'application/json',
        ...options.headers
      }
    });
    if (!result.ok) throw Object.assign(new Error('Supabase account request failed.'), { status: result.status });
    return result;
  }

  async function loadAccounts() {
    if (useSupabase) {
      const response = await supabaseRequest('/rest/v1/openworld_accounts?select=id,username,username_key,salt,hash&limit=10000');
      const rows = await response.json();
      for (const row of rows) accounts.set(row.username_key, { id: row.id, username: row.username, salt: row.salt, hash: row.hash });
      console.log(`Loaded ${accounts.size} accounts from persistent storage.`);
      return;
    }
    try {
      const saved = JSON.parse(readFileSync(accountFile, 'utf8'));
      for (const account of saved) if (account && typeof account.username === 'string' && typeof account.id === 'string') accounts.set(account.username.toLowerCase(), account);
    } catch (error) { if (error.code !== 'ENOENT') throw error; }
  }
  const accountsReady = loadAccounts();
  void accountsReady.catch(error => console.error('Account storage initialization failed:', error.message));

  async function persistAccount(account) {
    if (useSupabase) {
      await supabaseRequest('/rest/v1/openworld_accounts?on_conflict=id', {
        method: 'POST',
        headers: { Prefer: 'resolution=merge-duplicates,return=minimal' },
        body: JSON.stringify({ id: account.id, username: account.username, username_key: account.username.toLowerCase(), salt: account.salt, hash: account.hash })
      });
      return;
    }
    mkdirSync(dirname(accountFile), { recursive: true });
    const temporary = accountFile + '.tmp';
    writeFileSync(temporary, JSON.stringify([...accounts.values()]), { mode: 0o600 });
    renameSync(temporary, accountFile);
  }

  function makeAccountSession(account, remember) {
    const expiresAt = Date.now() + (remember ? 30 : 1) * 24 * 60 * 60 * 1000;
    const payload = Buffer.from(JSON.stringify({ id: account.id, expiresAt })).toString('base64url');
    const signature = createHmac('sha256', account.hash).update(payload).digest('base64url');
    return { sessionToken: `${payload}.${signature}`, expiresAt };
  }
  function accountFromSession(sessionToken) {
    if (typeof sessionToken !== 'string' || sessionToken.length > 1024) return null;
    const [payload, signature, extra] = sessionToken.split('.');
    if (!payload || !signature || extra !== undefined) return null;
    try {
      const { id, expiresAt } = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'));
      if (typeof id !== 'string' || !Number.isFinite(expiresAt) || expiresAt <= Date.now()) return null;
      const account = [...accounts.values()].find(item => item.id === id);
      if (!account) return null;
      const expected = createHmac('sha256', account.hash).update(payload).digest();
      const actual = Buffer.from(signature, 'base64url');
      return actual.length === expected.length && timingSafeEqual(actual, expected) ? account : null;
    } catch { return null; }
  }
  async function readAccountBody(request, response) {
    if (request.method !== 'POST') { response.writeHead(405).end(); return null; }
    if (!request.headers['content-type']?.startsWith('application/json')) { response.writeHead(415).end(); return null; }
    let raw = '';
    for await (const part of request) { raw += part; if (raw.length > 2048) { response.writeHead(413).end(); return null; } }
    try { return JSON.parse(raw); } catch { response.writeHead(400).end(); return null; }
  }
  function accountResponse(response, account, remember) {
    const { sessionToken, expiresAt } = makeAccountSession(account, remember);
    response.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' })
      .end(JSON.stringify({ id: account.id, username: account.username, sessionToken, expiresAt }));
  }
  async function register(request, response) {
    try {
      const data = await readAccountBody(request, response); if (!data) return;
      await accountsReady;
      const username = typeof data.username === 'string' ? data.username.trim() : '';
      const password = typeof data.password === 'string' ? data.password : '';
      if (!/^[a-zA-Z0-9_]{3,20}$/.test(username) || filterChat(username) !== username || password.length < 8 || password.length > 128) {
        response.writeHead(400).end(JSON.stringify({ error: 'Usa un usuario de 3 a 20 letras, números o guiones bajos y una contraseña de 8 a 128 caracteres.' })); return;
      }
      const key = username.toLowerCase();
      if (accounts.has(key)) { response.writeHead(409).end(JSON.stringify({ error: 'Ese nombre de usuario ya está registrado.' })); return; }
      const salt = randomBytes(16).toString('hex');
      const hash = (await scrypt(password, salt, 64)).toString('hex');
      let id;
      do { id = 'OW-' + randomBytes(6).toString('hex').toUpperCase(); }
      while ([...accounts.values()].some(existing => existing.id === id));
      const account = { id, username, salt, hash };
      accounts.set(key, account);
      try { await persistAccount(account); } catch (error) {
        accounts.delete(key);
        if (error.status === 409) { response.writeHead(409).end(JSON.stringify({ error: 'Ese nombre de usuario ya está registrado.' })); return; }
        console.error('Could not save account:', error.message);
        response.writeHead(503).end(JSON.stringify({ error: 'No se pudo guardar la cuenta. Revisa la base de datos del servidor.' })); return;
      }
      accountResponse(response, account, data.remember === true);
    } catch (error) {
      console.error('Account registration failed:', error.message);
      if (!response.headersSent) response.writeHead(503, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' }).end(JSON.stringify({ error: 'El almacenamiento de cuentas no está disponible.' }));
    }
  }
  async function login(request, response) {
    try {
      const data = await readAccountBody(request, response); if (!data) return;
      await accountsReady;
      const username = typeof data.username === 'string' ? data.username.trim() : '';
      const password = typeof data.password === 'string' ? data.password : '';
      const account = accounts.get(username.toLowerCase());
      if (!account || password.length > 128) { response.writeHead(401).end(JSON.stringify({ error: 'Usuario o contraseña incorrectos.' })); return; }
      const hash = await scrypt(password, account.salt, 64);
      if (!timingSafeEqual(hash, Buffer.from(account.hash, 'hex'))) { response.writeHead(401).end(JSON.stringify({ error: 'Usuario o contraseña incorrectos.' })); return; }
      accountResponse(response, account, data.remember === true);
    } catch (error) {
      console.error('Account login failed:', error.message);
      if (!response.headersSent) response.writeHead(503, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' }).end(JSON.stringify({ error: 'El almacenamiento de cuentas no está disponible.' }));
    }
  }
  async function joinTicket(request, response) {
    try {
      const data = await readAccountBody(request, response); if (!data) return;
      await accountsReady;
      const account = accountFromSession(data.sessionToken);
      if (!account) { response.writeHead(401, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' }).end(JSON.stringify({ error: 'La sesión venció. Inicia sesión de nuevo.' })); return; }
      const now = Date.now();
      for (const [ticket, value] of joinTickets) if (value.expiresAt <= now) joinTickets.delete(ticket);
      const ticket = randomBytes(32).toString('hex');
      joinTickets.set(ticket, { accountId: account.id, expiresAt: now + 60_000 });
      response.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' }).end(JSON.stringify({ joinTicket: ticket }));
    } catch (error) {
      console.error('Could not issue a game session ticket:', error.message);
      if (!response.headersSent) response.writeHead(503, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' }).end(JSON.stringify({ error: 'No se pudo validar la cuenta en el servidor.' }));
    }
  }

  function send(response, event, data) {
    if (response.writableLength > 64 * 1024) {
      response.destroy();
      return;
    }
    response.write('event: ' + event + '\ndata: ' + JSON.stringify(data) + '\n\n');
  }

  const features = createSessionFeatures(players, send);
  const activities = createActivities(players,cars,send,leaveCar,()=>{dirty=true;carsDirty=true;},()=>features.broadcast());
  const timer = setInterval(() => {
    features.tick();
    activities.tick();
    chatModeration.prune();
    const ping = Date.now() - lastPing >= 10_000;
    if (dirty) {
      const snapshot = [...players.values()].filter(player => player.state).map(
        ({ id, name, color, state, car, hat, outfit, admin, freeChat }) => ({ id, name, color, ...state, car, hat, outfit, freeChat: Boolean(admin || freeChat) })
      );
      for (const player of players.values()) {
        send(player.response, 'players', snapshot.filter(other => other.id !== player.id));
      }
      dirty = false;
    } else if (ping) {
      for (const { response } of players.values()) {
        if (response.writableLength > 64 * 1024) response.destroy();
        else response.write(': ping\n\n');
      }
    }
    const parkedMoved = coastParkedCars(cars, 0.08);
    if (carsDirty || parkedMoved) {
      const snapshot = [...cars.values()];
      for (const player of players.values()) send(player.response, 'cars', snapshot);
      carsDirty = false;
    }
    if (ping) lastPing = Date.now();
  }, 80);
  timer.unref();

  function disconnect(token, slot) {
    const player = players.get(token);
    if (!player) return;
    leaveCar(player);
    if (player.ownedCar) {
      const owned = cars.get(player.ownedCar);
      if (owned) for (const rider of players.values()) if (rider.car === owned.id) leaveCar(rider);
      cars.delete(player.ownedCar);
      carsDirty = true;
    }
    activities.remove(player);
    features.remove(player);
    players.delete(token);
    features.broadcast();
    slots.delete(slot);
    dirty = true;
  }

  function leaveCar(player) {
    if (!player.car) return;
    const car = cars.get(player.car);
    if (car) {
      if (car.driver === player.id) {
        releaseCar(car);
        if(['boat','boat4'].includes(car.kind))car.vx=car.vz=0;
        delete car.y; delete car.pitch; delete car.roll;
      } else if (car.passengers) {
        car.passengers = car.passengers.map(id => id === player.id ? null : id);
      }
      player.state = {x:car.x,y:car.y ?? player.state?.y ?? 0,z:car.z,yaw:car.yaw};
    }
    player.car = null;
    carsDirty = true;
    dirty = true;
  }

  function spawnCar(player, response, selectedColor = player.color, vehicleType = 'car', boatSpawn) {
    if (!player.state || player.car || Date.now() < (player.nextSpawn ?? 0)) {
      return response.writeHead(409).end();
    }
    if(['boat','boat4'].includes(vehicleType) && (!boatSpawn || !Number.isFinite(boatSpawn.x) || !Number.isFinite(boatSpawn.z) || Math.hypot(boatSpawn.x-player.state.x,boatSpawn.z-player.state.z)>10.5))return response.writeHead(400).end();
    const previous = cars.get(player.ownedCar);
    if (previous && (previous.driver || previous.passengers?.some(Boolean))) return response.writeHead(409).end();
    const { x, z, yaw } = player.state;
    for (const offset of [0, Math.PI / 2, -Math.PI / 2, Math.PI]) {
      const angle = yaw + offset;
      const carX = ['boat','boat4'].includes(vehicleType) ? boatSpawn.x : x - Math.sin(angle) * 5.75;
      const carZ = ['boat','boat4'].includes(vehicleType) ? boatSpawn.z : z - Math.cos(angle) * 5.75;
      if (!carSpaceFree(cars, carX, carZ, yaw, previous)) continue;
      player.color = selectedColor;
      dirty = true;
      if (previous) cars.delete(previous.id);
      const id = randomUUID();
      cars.set(id, {
        id, owner: player.id, name: player.name, color: vehicleType === 'taxi' ? 0xffcb32 : player.color, driver: null,
        kind: vehicleType, spoiler:player.spoiler??false,sticker:player.sticker??'none', passengers: ['taxi','boat4'].includes(vehicleType) ? [null,null,null] : [],
        x: carX, z: carZ, yaw, vx: 0, vz: 0, impact: 0
      });
      player.ownedCar = id;
      player.nextSpawn = Date.now() + 1500;
      carsDirty = true;
      return response.writeHead(204).end();
    }
    response.writeHead(409).end();
  }

  async function join(request, response) {
    if (request.method !== 'GET') {
      response.writeHead(405).end();
      return;
    }
    if (request.headers['last-event-id'] === 'kicked') {
      response.writeHead(204).end();
      return;
    }
    const url = new URL(request.url ?? '/', 'http://localhost');
    try { await accountsReady; }
    catch (error) { console.error('Account storage is unavailable:', error.message); response.writeHead(503).end(); return; }
    const ticket = url.searchParams.get('joinTicket') ?? '';
    const ticketData = joinTickets.get(ticket);
    joinTickets.delete(ticket);
    const account = ticketData && ticketData.expiresAt > Date.now()
      ? [...accounts.values()].find(item => item.id === ticketData.accountId)
      : null;
    if (!account) { response.writeHead(401).end(); return; }
    const rawClientId = url.searchParams.get('clientId') ?? '';
    const clientId = /^[a-zA-Z0-9-]{16,64}$/.test(rawClientId) ? rawClientId : 'ip:' + request.socket.remoteAddress;
    const until = chatModeration.bannedUntil(clientId);
    if (until) { response.writeHead(200, {'Content-Type':'text/event-stream','Cache-Control':'no-store'}); send(response,'kicked',{until});response.end();return; }
    const name = account.username;
    if (!name || /[\p{Cc}\p{Cf}]/u.test(name)) {
      response.writeHead(400).end();
      return;
    }
    if(filterChat(name)!==name){response.writeHead(200,{'Content-Type':'text/event-stream','Cache-Control':'no-store'});send(response,'kicked',{reason:'Ese apodo no está permitido. Elige otro.'});response.end();return;}
    if (players.size >= colors.length) {
      response.writeHead(503).end();
      return;
    }

    let slot = 0;
    while (slots.has(slot)) slot++;
    slots.add(slot);
    const id = randomUUID();
    const token = randomUUID();
    const usedColors = new Set([...players.values()].map(player => player.color));
    const freeColors = colors.filter(color => !usedColors.has(color));
    const color = freeColors[randomInt(freeColors.length)];
    const owner = account.id === ownerAccountId;
    players.set(token, { id, accountId: account.id, clientId, name, color, admin: owner, response, slot, state: null, car: null, hat: null });
    features.start(players.get(token));
    activities.start(players.get(token));
    response.on('close', () => disconnect(token, slot));

    response.writeHead(200, {
      'Content-Type': 'text/event-stream; charset=utf-8',
      'Cache-Control': 'no-cache, no-transform',
      'X-Accel-Buffering': 'no'
    });
    send(response, 'ready', { id, accountId: account.id, owner, token, color, sessionFeatures: true, freeChat: owner, moderation: true, spawnCars: true, worldTime: Date.now() - startTime,
      x: [0, 3, -3, 6][slot % 4], z: -35 - Math.floor(slot / 4) * 3 });
    send(response, 'cars', [...cars.values()]);
    activities.sync(players.get(token));activities.football.broadcast();
    features.broadcast();
    dirty = true;
  }

  function moderatedText(player,text) {
    const result=chatModeration.check(player.clientId,text.trim());
    if(result.strikes && !result.until)send(player.response,'announcement',{name:'Moderación',text:`Mensaje filtrado (${result.strikes}/3). Respeta las reglas; otra infracción puede provocar un veto de 10 minutos.`});
    if(result.until) {
      for(const [token,other] of players) if(other.clientId===player.clientId) {
        send(other.response,'kicked',{until:result.until});other.response.end();disconnect(token,other.slot);
      }
    }
    return result;
  }

  function withPlayer(handler) {
    return async (request, response) => {
      if (request.method !== 'POST') {
        response.writeHead(405).end();
        return;
      }
      if (request.headers['content-type'] !== 'application/json') {
        response.writeHead(415).end();
        return;
      }

      try {
        let body = '';
        for await (const piece of request) {
          body += piece;
          if (body.length > 512) {
            response.writeHead(413).end();
            return;
          }
        }
        const { token, ...data } = JSON.parse(body);
        const player = players.get(token);
        if (!player) {
          response.writeHead(404).end();
          return;
        }
        handler(player, data, response);
      } catch {
        if (!response.headersSent) response.writeHead(400).end();
      }
    };
  }

  const move = withPlayer((player, { x, y, z, yaw, phrase, text, ride, drivingCar, carImpact, hat, color, pitch, roll, social, vehicleType, boatSpawn, speedMode, targetId, activity, sitting }, response) => {
    if (activity !== undefined)return activities.action(player,activity,response);
    if(ride && !['exit','eject'].includes(ride) && (player.sleepUntil>Date.now()||player.needs.energy<15||activities.football.gameOf(player)))return response.writeHead(409).end();
    if (social !== undefined) return features.action(player, social, response);
    if (ride === 'spawn') {
      if (color !== undefined && !colors.includes(color)) return response.writeHead(400).end();
      if (vehicleType !== undefined && !['car','taxi','boat','boat4'].includes(vehicleType)) return response.writeHead(400).end();
      return spawnCar(player, response, color, vehicleType, boatSpawn);
    }
    if (ride === 'eject') {
      const car=cars.get(player.car);
      if(!car || car.driver!==player.id)return response.writeHead(403).end();
      const target=[...players.values()].find(p=>p.id===targetId && p.car===car.id && car.passengers?.includes(p.id));
      if(!target)return response.writeHead(404).end();
      leaveCar(target);
      send(target.response,'announcement',{name:'Vehículo',text:'El conductor te ha bajado del vehículo.'});
      return response.writeHead(204).end();
    }
    if (ride === 'exit') {
      leaveCar(player);
      return response.writeHead(204).end();
    }
    if (typeof ride === 'string') {
      const car = cars.get(ride);
      if (!car || player.car || !player.state) {
        return response.writeHead(409).end();
      }
      if (Math.hypot(player.state.x - car.x, player.state.z - car.z) > 5.5) {
        return response.writeHead(409).end();
      }
      if (car.owner === player.id && !car.driver) car.driver = player.id;
      else if (['taxi','boat4'].includes(car.kind) && car.owner !== player.id && car.passengers.includes(null)) {
        car.passengers[car.passengers.indexOf(null)] = player.id;
      } else return response.writeHead(409).end();
      player.car = car.id;
      carsDirty = true;
      dirty = true;
      return response.writeHead(204).end();
    }
    if (phrase !== undefined || text !== undefined) {
      if (text !== undefined && !player.admin && !player.freeChat) return response.writeHead(403).end();
      if (text !== undefined && (typeof text !== 'string' || !text.trim() || text.length > 160 || /[\p{Cc}\p{Cf}]/u.test(text))) return response.writeHead(400).end();
      if (text !== undefined && phrase !== undefined) return response.writeHead(400).end();
      if (text === undefined && (typeof phrase !== 'string' || !Object.hasOwn(phrases, phrase))) {
        response.writeHead(400).end();
        return;
      }
      const now = Date.now();
      if (now < (player.nextChat ?? 0)) {
        response.writeHead(429).end();
        return;
      }
      player.nextChat = now + 1800;
      const filtered = text === undefined ? null : moderatedText(player,text);
      if(filtered?.until)return response.writeHead(403).end();
      const message = text === undefined ? { id: player.id, name: player.name, phrase } : { id: player.id, name: player.name, text: filtered.text };
      for (const other of players.values()) send(other.response, 'chat', message);
      response.writeHead(204).end();
      return;
    }
    if(player.sleepUntil>Date.now())return response.writeHead(204).end();
    if ([pitch, roll].some(value => value !== undefined && !Number.isFinite(value))) return response.writeHead(400).end();
    if (![x, y, z, yaw].every(Number.isFinite)) {
      response.writeHead(400).end();
      return;
    }
    if (sitting !== undefined && typeof sitting !== 'boolean') return response.writeHead(400).end();
    if (sitting === true && (player.car || activities.football.gameOf(player) || !activityCatalog.benches.some(bench => Math.hypot(x - bench.x, z - bench.z) <= 3.4))) return response.writeHead(409).end();
    if (player.state?.sitting && sitting !== false) { x = player.state.x; y = player.state.y; z = player.state.z; }
    if ([8,30].includes(speedMode) && !player.admin) return response.writeHead(403).end();
    if (player.car !== (drivingCar ?? null)) return response.writeHead(409).end();
    if (player.car && carImpact !== cars.get(player.car).impact) return response.writeHead(409).end();
    if (hat !== undefined && hat !== null && (typeof hat !== 'string' || !Object.hasOwn(hats, hat))) {
      return response.writeHead(400).end();
    }
    if (color !== undefined && !colors.includes(color)) return response.writeHead(400).end();
    if (color !== undefined && color !== player.color) {
      player.color = color;
      dirty = true;
      const owned = cars.get(player.ownedCar);
      if (owned && owned.kind !== 'taxi') { owned.color = color; carsDirty = true; }
    }
    if (hat !== undefined && hat !== player.hat) {
      player.hat = hat;
      dirty = true;
    }

    if (player.car) {
      const car = cars.get(player.car);
      if (car.driver !== player.id) {
        player.state = {x:car.x,y:car.y ?? y,z:car.z,yaw:car.yaw};
        dirty = true;
        return response.writeHead(204).end();
      }
      moveCar(cars, car, { x, y, z, yaw });
      car.pitch = Math.atan2(Math.sin(pitch ?? 0), Math.cos(pitch ?? 0));
      car.roll = Math.atan2(Math.sin(roll ?? 0), Math.cos(roll ?? 0));
      carsDirty = true;
    }
    const match=activities.football.gameOf(player);
    if(match){x=Math.max(match.x-14,Math.min(match.x+14,x));z=Math.max(match.z-23.5,Math.min(match.z+23.5,z));}
    const previous = player.state;
    const nextSitting = sitting ?? Boolean(previous?.sitting);
    if (!previous || x !== previous.x || y !== previous.y || z !== previous.z || yaw !== previous.yaw || nextSitting !== Boolean(previous.sitting)) {
      player.state = { x, y, z, yaw, sitting: nextSitting };
      dirty = true;
    }
    response.writeHead(204).end();
  });

  function moderate(player, { action, targetId, name, text }, response) {
    if (!player.admin) return response.writeHead(403).end();
    const effects={fly:['flying',true],unfly:['flying',false],noclip:['noclip',true],clip:['noclip',false],groundcar:['groundCar',true],freecar:['groundCar',false],waterproof:['waterproof',true],waternormal:['waterproof',false]};
    if(Object.hasOwn(effects,action) || action==='reloadall') {
      const recipients=targetId==='all' || (action==='reloadall' && targetId===undefined) ? [...players.values()] : targetId && targetId!=='me' ? [...players.values()].filter(p=>p.id===targetId) : [player];
      if(!recipients.length)return response.writeHead(404).end();
      for(const recipient of recipients){
        if(action==='reloadall'){send(recipient.response,'reload',{delay:3000});continue;}
        const [key,value]=effects[action];recipient[key]=value;
        send(recipient.response,'permissions',{admin:Boolean(recipient.admin),freeChat:Boolean(recipient.admin||recipient.freeChat),flying:Boolean(recipient.flying),noclip:Boolean(recipient.noclip),groundCar:Boolean(recipient.groundCar),waterproof:Boolean(recipient.waterproof)});
      }
      return response.writeHead(204).end();
    }
    if(action === 'tp' || action === 'bring') {
      const target=[...players.values()].find(p=>p.id===targetId && p!==player);
      const everyone=action==='bring' && targetId==='all';
      if(!player.state || (!everyone && !target?.state))return response.writeHead(404).end();
      const anchor=action==='tp'?target:player;
      const anchorCar=cars.get(anchor.car);
      const origin=anchorCar??anchor.state;
      const moving=action==='tp'?[player]:everyone?[...players.values()].filter(p=>p!==player&&p.state):[target];
      let index=0;
      for(const person of moving) {
        const car=cars.get(person.car);
        if(car && car.driver!==person.id && moving.some(p=>p.id===car.driver))continue;
        if(car && car.driver!==person.id)leaveCar(person);
        let destination;
        for(let attempt=0;attempt<40;attempt++){
          const angle=(index+attempt)*2.4,radius=6+Math.floor((index+attempt)/8)*5;
          const x=origin.x+Math.cos(angle)*radius,z=origin.z+Math.sin(angle)*radius;
          if(carSpaceFree(cars,x,z,0,car)){destination={x,y:origin.y??0,z,yaw:0};index+=attempt+1;break;}
        }
        if(!destination)continue;
        if(car?.driver===person.id){Object.assign(car,destination,{vx:0,vz:0,pitch:0,roll:0});car.impact++;carsDirty=true;}
        person.state=destination;send(person.response,'teleport',destination);dirty=true;
      }
      return response.writeHead(204).end();
    }
    if (action === 'announce') {
      if (typeof text !== 'string' || !text.trim() || text.trim().length > 160 || /[\p{Cc}\p{Cf}]/u.test(text)) return response.writeHead(400).end();
      if (Date.now() - lastAnnouncement < 5000) return response.writeHead(429).end();
      const filtered = moderatedText(player,text);
      if(filtered.until)return response.writeHead(403).end();
      lastAnnouncement = Date.now();
      for (const recipient of players.values()) send(recipient.response, 'announcement', {name:player.name,text:filtered.text});
      return response.writeHead(204).end();
    }
    if (!['rename', 'kick', 'chat_allow', 'chat_block'].includes(action)) return response.writeHead(400).end();
    const targetEntry = [...players].find(([, target]) => target.id === targetId && target !== player);
    if (!targetEntry) return response.writeHead(404).end();
    const [targetToken, target] = targetEntry;

    if (action === 'chat_allow' || action === 'chat_block') {
      if (target.admin) return response.writeHead(409).end();
      target.freeChat = action === 'chat_allow';
      send(target.response, 'permissions', { freeChat: target.freeChat, flying:Boolean(target.flying) });
      dirty = true;
    } else if (action === 'rename') {
      const nickname = typeof name === 'string' ? name.trim() : '';
      if (!nickname || filterChat(nickname)!==nickname || nickname.length > 24 || /[\p{Cc}\p{Cf}]/u.test(nickname)) {
        return response.writeHead(400).end();
      }
      target.name = nickname;
      if (target.ownedCar) {
        cars.get(target.ownedCar).name = nickname;
        carsDirty = true;
      }
      send(target.response, 'renamed', { name: nickname });
      features.broadcast();
      dirty = true;
    } else {
      target.response.write('id: kicked\n');
      send(target.response, 'kicked', {});
      target.response.end();
      disconnect(targetToken, target.slot);
    }
    response.writeHead(204).end();
  }

  const resetAccountPassword = async (player, data, response) => {
    if (player.accountId !== ownerAccountId) return response.writeHead(403).end();
    const accountId = typeof data.accountId === 'string' ? data.accountId.trim().toUpperCase() : '';
    const password = typeof data.newPassword === 'string' ? data.newPassword : '';
    if (!/^OW-[A-F0-9]{12}$/.test(accountId) || password.length < 8 || password.length > 128) return response.writeHead(400).end();
    const target = [...accounts.values()].find(account => account.id === accountId);
    if (!target) return response.writeHead(404).end();
    const previous = { salt: target.salt, hash: target.hash };
    try {
      target.salt = randomBytes(16).toString('hex');
      target.hash = (await scrypt(password, target.salt, 64)).toString('hex');
      await persistAccount(target);
    }
    catch (error) {
      Object.assign(target, previous);
      console.error('Could not reset account password:', error.message);
      return response.writeHead(503).end();
    }
    response.writeHead(204).end();
    for (const [playerToken, active] of [...players]) if (active.accountId === target.id) {
      send(active.response, 'kicked', { reason: 'La contraseña de esta cuenta se restableció. Inicia sesión de nuevo.' });
      active.response.end();
      disconnect(playerToken, active.slot);
    }
  };

  const admin = withPlayer((player, data, response) => {
    response.setHeader('Cache-Control', 'no-store');
    if (data.action === 'reset_password') { void resetAccountPassword(player, data, response); return; }
    if (data.action !== undefined) return moderate(player, data, response);
    const { code } = data;
    if (!secret) return response.writeHead(503).end();
    if (player.admin) return response.writeHead(204).end();
    if (typeof code !== 'string' || !codeFormat.test(code)) return response.writeHead(400).end();

    const now = Date.now();
    while (failedAttempts.length && now - failedAttempts[0] >= ADMIN_WINDOW) failedAttempts.shift();
    if (failedAttempts.length >= 20 || now < (player.nextAdminAttempt ?? 0)) {
      response.writeHead(429, { 'Retry-After': '60' }).end();
      return;
    }
    if (!timingSafeEqual(Buffer.from(code), secret)) {
      failedAttempts.push(now);
      player.nextAdminAttempt = now + 2500;
      response.writeHead(403).end();
      return;
    }
    player.admin = true;
    dirty = true;
    send(player.response, 'permissions', { freeChat: true, admin:true, flying:Boolean(player.flying) });
    response.writeHead(204).end();
  });

  return { register, login, joinTicket, join, move, admin, close: () => clearInterval(timer) };
}
