import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import mongoose from 'mongoose';
import sharp from 'sharp';

process.env.JWT_SECRET = 'secreto-de-prueba-con-mas-de-32-caracteres';
process.env.BREVO_API_KEY = 'clave-falsa';
process.env.BREVO_SENDER_EMAIL = 'remitente@example.com';
const uri = process.env.MONGODB_URI_TEST ?? 'mongodb://127.0.0.1:27017/tractor-import-test';
if (!/test/.test(new URL(uri).pathname)) throw new Error('La base de pruebas debe llevar "test" en el nombre: se borra.');

const { createApp } = await import('../src/app.js');
const { connect } = await import('../src/lib/db.js');
const { hashPassword } = await import('../src/routes/auth.js');
const { Image, User } = await import('../src/models/index.js');

const EMAIL = 'admin@example.com';
let server, base, cookie;
const mails = [];
const realFetch = globalThis.fetch;

async function api(method, path, body, opts = {}) {
  const res = await realFetch(`${base}/api${path}`, {
    method,
    headers: { ...(body && !(body instanceof FormData) && { 'content-type': 'application/json' }), cookie: opts.cookie ?? cookie ?? '' },
    body: body instanceof FormData ? body : body && JSON.stringify(body),
  });
  const type = res.headers.get('content-type') ?? '';
  return { status: res.status, headers: res.headers, data: type.includes('json') ? await res.json() : await res.arrayBuffer() };
}
const sessionOf = (r) => r.headers.get('set-cookie').split(';')[0];
const login = (password) => api('POST', '/auth/login', { email: EMAIL, password });
const ok = (r, status) => { assert.equal(r.status, status, JSON.stringify(r.data)); return r.data; };

before(async () => {
  globalThis.fetch = async (url, init) => {
    assert.equal(url, 'https://api.brevo.com/v3/smtp/email');
    mails.push({ headers: init.headers, body: JSON.parse(init.body) });
    return new Response('{"messageId":"1"}', { status: 201 });
  };
  await mongoose.connect(uri);
  await mongoose.connection.dropDatabase();
  await mongoose.disconnect();
  await connect(uri);
  await User.create({ name: 'Admin', email: EMAIL, passwordHash: await hashPassword('clave-inicial') });
  server = createApp().listen(0);
  await new Promise((r) => server.once('listening', r));
  base = `http://127.0.0.1:${server.address().port}`;
});
after(async () => {
  server?.close();
  await mongoose.disconnect();
});

test('todo exige sesión y no existe registro', async () => {
  for (const p of ['/maquinarias', '/clientes', '/gastos', '/terrenos', '/articulos', '/dashboard', '/reports/resumen', '/auth/me']) {
    assert.equal((await api('GET', p)).status, 401, p);
  }
  assert.equal((await api('POST', '/auth/register', { email: 'x@x.com', password: '12345678' })).status, 401);
});

test('inicio de sesión', async () => {
  ok(await login('incorrecta'), 401);
  ok(await api('POST', '/auth/login', { email: { $gt: '' }, password: 'x' }), 400);
  const r = await login('clave-inicial');
  ok(r, 200);
  assert.match(r.headers.get('set-cookie'), /HttpOnly; SameSite=Strict/);
  assert.ok(!JSON.stringify(r.data).includes('passwordHash'));
  cookie = sessionOf(r);
  assert.equal(ok(await api('GET', '/auth/me'), 200).user.email, EMAIL);
});

let machineA, machineB;
test('maquinaria: total calculado, serie única y búsqueda', async () => {
  const body = {
    name: 'Tractor Camión', serialNumber: 'SN-1', machineCost: '10000.10', originTransport: 500.2, seaTransport: 1200,
    taxes: 300, customsFees: 150, localTransport: 80, unloadingCost: '', finalPrice: 1, purchaseDate: '2026-02-10',
  };
  machineA = ok(await api('POST', '/maquinarias', body), 201);
  assert.equal(machineA.finalPrice, 12230.3);
  assert.equal(machineA.code, 'MAQ-0001');
  const dup = await api('POST', '/maquinarias', { name: 'Otra', serialNumber: 'SN-1' });
  assert.equal(dup.status, 409);
  assert.ok(dup.data.fields.serialNumber);
  machineB = ok(await api('POST', '/maquinarias', { name: 'Excavadora' }), 201);
  ok(await api('POST', '/maquinarias', { name: 'Sin serie' }), 201);
  for (const q of ['camion', 'maq-0001', 'sn-1', 'TRACTOR']) {
    const r = ok(await api('GET', `/maquinarias?q=${encodeURIComponent(q)}`), 200);
    assert.deepEqual(r.items.map((m) => m._id), [machineA._id], q);
  }
  assert.equal(ok(await api('GET', '/maquinarias?q=.*'), 200).total, 0);
  ok(await api('POST', '/maquinarias', { name: ' ', taxes: -1 }), 400);
  const upd = ok(await api('PUT', `/maquinarias/${machineA._id}`, { ...body, taxes: 0 }), 200);
  assert.equal(upd.finalPrice, 11930.3);
});

test('imágenes: subir varias, ver y eliminar', async () => {
  const png = await sharp({ create: { width: 2400, height: 1200, channels: 3, background: 'green' } }).png().toBuffer();
  const send = (buf) => {
    const f = new FormData();
    f.append('image', new Blob([buf]), 'a.png');
    return api('POST', `/maquinarias/${machineB._id}/images`, f);
  };
  ok(await send(png), 201);
  const { images } = ok(await send(png), 201);
  assert.equal(images.length, 2);
  const img = await api('GET', `/imagenes/${images[0]}`);
  assert.equal(img.headers.get('content-type'), 'image/webp');
  assert.equal((await sharp(Buffer.from(img.data)).metadata()).width, 1600);
  assert.equal((await api('GET', `/imagenes/${images[0]}`, null, { cookie: 'x=1' })).status, 401);
  ok(await send(Buffer.from('no es una imagen')), 400);
  assert.equal(ok(await api('DELETE', `/maquinarias/${machineB._id}/images/${images[0]}`), 200).images.length, 1);
});

let client;
test('clientes: saldo, abono y maquinaria vendida una sola vez', async () => {
  const body = {
    name: 'Peña & Hijos', machines: [machineA._id, machineB._id], purchaseDate: '2026-03-05', finalPrice: 20000,
    paymentMethod: 'cheque', hasDeposit: true, depositAmount: 7500.5, depositDate: '2026-03-05',
  };
  client = ok(await api('POST', '/clientes', body), 201);
  assert.equal(client.balance, 12499.5);
  assert.equal(client.machines.length, 2);
  ok(await api('POST', '/clientes', { ...body, name: 'Otro', machines: [machineA._id] }), 409);
  ok(await api('POST', '/clientes', { ...body, machines: [], depositAmount: 99999 }), 400);
  ok(await api('POST', '/clientes', { ...body, machines: [], paymentMethod: 'bitcoin' }), 400);
  ok(await api('POST', '/clientes', { ...body, machines: [], purchaseDate: '2026-02-30' }), 400);
  // Dos clientes sin maquinaria no chocan con el índice único.
  for (const name of ['Sin A', 'Sin B']) {
    const c = ok(await api('POST', '/clientes', { ...body, name, machines: [], hasDeposit: false }), 201);
    assert.equal(c.balance, 20000);
    ok(await api('DELETE', `/clientes/${c._id}`), 204);
  }
  const sold = ok(await api('GET', '/maquinarias?status=vendida'), 200);
  assert.equal(sold.total, 2);
  assert.equal(sold.items[0].buyer.name, 'Peña & Hijos');
  ok(await api('DELETE', `/maquinarias/${machineA._id}`), 409);
  assert.equal(ok(await api('GET', '/clientes?q=pena'), 200).total, 1);
  // Editar al mismo cliente conserva sus máquinas.
  ok(await api('PUT', `/clientes/${client._id}`, body), 200);
});

test('una venta simultánea de la misma maquinaria solo entra una vez', async () => {
  const m = ok(await api('POST', '/maquinarias', { name: 'Disputada' }), 201);
  const results = await Promise.all(Array.from({ length: 6 }, (_, i) => api('POST', '/clientes', {
    name: `Carrera ${i}`, machines: [m._id], purchaseDate: '2025-01-01', finalPrice: 10, paymentMethod: 'efectivo',
  })));
  const created = results.filter((r) => r.status === 201);
  assert.equal(created.length, 1);
  assert.equal(results.filter((r) => r.status === 409).length, 5);
  ok(await api('DELETE', `/clientes/${created[0].data._id}`), 204);
  ok(await api('DELETE', `/maquinarias/${m._id}`), 204);
});

test('gastos por día y por hora', async () => {
  const body = { name: 'Viaje a Miami', mode: 'dias', quantity: 3, unitCost: 45.5, date: '2026-03-10', fuel: 100, airFare: 320.25, lodging: 210 };
  const g = ok(await api('POST', '/gastos', body), 201);
  assert.equal(g.labor, 136.5);
  assert.equal(g.total, 766.75);
  const h = ok(await api('PUT', `/gastos/${g._id}`, { ...body, mode: 'horas', quantity: 2.5 }), 200);
  assert.equal(h.total, 744);
  ok(await api('POST', '/gastos', { ...body, quantity: 0 }), 400);
});

test('terrenos al contado y en promesa', async () => {
  const body = { mode: 'contado', clientName: 'Ana', phone: '555', address: 'Lote 4', dimension: '500 m²', date: '2026-04-01', cost: 9000, paid: 1000, installments: 5, monthlyPayment: 10 };
  const t = ok(await api('POST', '/terrenos', body), 201);
  assert.deepEqual([t.balance, t.installments, t.monthlyPayment], [8000, 0, 0]);
  ok(await api('POST', '/terrenos', { ...body, mode: 'promesa', installments: '' }), 400);
  ok(await api('PUT', `/terrenos/${t._id}`, { ...body, mode: 'promesa', installments: 8, monthlyPayment: 1000 }), 200);
  ok(await api('POST', '/terrenos', { ...body, paid: 9001 }), 400);
});

test('artículos', async () => {
  const a = ok(await api('POST', '/articulos', { name: 'Filtro', unitPrice: 20.1, taxes: 1.2, transport: 3 }), 201);
  assert.equal(a.finalPrice, 24.3);
  ok(await api('DELETE', `/articulos/${a._id}`), 204);
  ok(await api('GET', `/articulos/${a._id}`), 404);
  ok(await api('GET', '/articulos/abc'), 404);
});

test('dashboard y reportes cuadran', async () => {
  const d = ok(await api('GET', '/dashboard?year=2026'), 200);
  assert.deepEqual([d.counts.clients, d.counts.machines, d.counts.lands, d.counts.available], [1, 3, 1, 1]);
  assert.equal(d.sales.total, 29000);
  assert.equal(d.months[2].machines, 20000);
  assert.equal(d.months[3].lands, 9000);
  assert.equal(d.machineProfit, 8069.7);
  assert.equal(d.receivable.total, 20499.5);
  const r = ok(await api('GET', '/reports/resumen?from=2026-01-01&to=2026-12-31'), 200);
  assert.equal(r.totals.amount, 20000 + 9000 - 11930.3 - 744);
  assert.equal(ok(await api('GET', '/reports/ventas?from=2026-04-01'), 200).rows.length, 0);
  assert.equal(ok(await api('GET', '/reports/maquinarias'), 200).rows.length, 3);
  for (const t of ['gastos', 'terrenos', 'cobros', 'articulos']) ok(await api('GET', `/reports/${t}`), 200);
  ok(await api('GET', '/reports/constructor'), 404);
  ok(await api('GET', '/reports/ventas?from=2026-05-01&to=2026-01-01'), 400);
});

test('al borrar al cliente la maquinaria vuelve al inventario y puede eliminarse con sus fotos', async () => {
  ok(await api('DELETE', `/clientes/${client._id}`), 204);
  assert.equal(ok(await api('GET', '/maquinarias?status=disponible'), 200).total, 3);
  ok(await api('DELETE', `/maquinarias/${machineB._id}`), 204);
  assert.equal(await Image.countDocuments({ machine: machineB._id }), 0);
});

test('perfil y cambio de clave', async () => {
  ok(await api('PUT', '/auth/profile', { name: 'Fer', email: EMAIL }), 200);
  ok(await api('PUT', '/auth/profile', { name: 'Fer', email: 'otro@example.com' }), 400);
  ok(await api('PUT', '/auth/password', { currentPassword: 'mala', password: 'clave-segunda' }), 400);
  const old = cookie;
  const r = await api('PUT', '/auth/password', { currentPassword: 'clave-inicial', password: 'clave-segunda' });
  ok(r, 200);
  cookie = sessionOf(r);
  ok(await api('GET', '/auth/me'), 200);
  ok(await api('GET', '/auth/me', null, { cookie: old }), 401);
});

test('recuperar contraseña', async () => {
  const unknown = ok(await api('POST', '/auth/forgot', { email: 'nadie@example.com' }), 200);
  assert.equal(mails.length, 0);
  assert.deepEqual(ok(await api('POST', '/auth/forgot', { email: EMAIL }), 200), unknown);
  await new Promise((r) => setTimeout(r, 50));
  assert.equal(mails.length, 1);
  assert.equal(mails[0].headers['api-key'], 'clave-falsa');
  assert.equal(mails[0].body.to[0].email, EMAIL);
  const code = /letter-spacing:8px">(\d{6})</.exec(mails[0].body.htmlContent)[1];
  const wrong = code === '000000' ? '000001' : '000000';
  const verify = (c) => api('POST', '/auth/verify-code', { email: EMAIL, code: c });
  ok(await verify(wrong), 400);
  const { token } = ok(await verify(code), 200);
  // El token de recuperación no sirve como sesión.
  ok(await api('GET', '/auth/me', null, { cookie: `ti_session=${token}` }), 401);
  ok(await api('POST', '/auth/reset', { token, password: 'corta' }), 400);
  ok(await api('POST', '/auth/reset', { token, password: 'clave-tercera' }), 200);
  ok(await api('POST', '/auth/reset', { token, password: 'clave-cuarta' }), 400);
  ok(await api('GET', '/auth/me'), 401);
  ok(await login('clave-segunda'), 401);
  cookie = sessionOf(await login('clave-tercera'));

  // Límite de intentos y vencimiento.
  await api('POST', '/auth/forgot', { email: EMAIL });
  await new Promise((r) => setTimeout(r, 50));
  const second = /letter-spacing:8px">(\d{6})</.exec(mails[1].body.htmlContent)[1];
  const bad = second === '111111' ? '222222' : '111111';
  for (let i = 0; i < 5; i++) ok(await verify(bad), 400);
  ok(await verify(second), 400);
  await User.updateOne({ email: EMAIL }, { $set: { 'reset.attempts': 0, 'reset.expiresAt': new Date(0) } });
  ok(await verify(second), 400);
});
