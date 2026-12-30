// Llena una base vacía con datos ficticios para probar el sistema. No toca bases con registros.
import mongoose from 'mongoose';
import sharp from 'sharp';
import { assertConfig, config } from '../config.js';
import { connect, ensureAdmin } from '../lib/db.js';
import { Client, Expense, Image, Item, Land, Machine } from '../models/index.js';

const scene = (body, sky) => Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 600" width="1200" height="900">
<rect width="800" height="600" fill="${sky}"/><path d="M0 330Q200 280 420 325T800 300V600H0Z" fill="#7fa36a"/><path d="M0 440H800V600H0Z" fill="#8a6f4a"/>
<g stroke="#735a39" stroke-width="7">${Array.from({ length: 12 }, (_, i) => `<path d="M${i * 75 - 20} 600L${200 + i * 36} 442"/>`).join('')}</g>
<rect x="395" y="170" width="150" height="150" rx="10" fill="#22332a"/><rect x="410" y="186" width="120" height="98" rx="5" fill="#c5dde0"/><rect x="380" y="158" width="180" height="20" rx="8" fill="${body}"/>
<path d="M215 285Q220 262 245 262H420V400H215Z" fill="${body}"/><rect x="400" y="300" width="175" height="100" rx="12" fill="${body}"/><rect x="290" y="185" width="14" height="80" fill="#2b2b2b"/>
<g><circle cx="510" cy="400" r="98" fill="#242a26"/><circle cx="510" cy="400" r="52" fill="#e3c15a"/><circle cx="510" cy="400" r="16" fill="#242a26"/><circle cx="262" cy="435" r="62" fill="#242a26"/><circle cx="262" cy="435" r="32" fill="#e3c15a"/><circle cx="262" cy="435" r="10" fill="#242a26"/></g></svg>`);

try {
  assertConfig();
  if (config.production) throw new Error('Los datos de demostración no se cargan en producción.');
  await connect();
  for (const M of [Machine, Client, Expense, Land, Item]) {
    if (await M.exists({})) throw new Error('La base ya tiene registros. Los datos de demostración solo se cargan en una base vacía.');
  }
  await ensureAdmin();
  const now = new Date();
  const year = now.getFullYear();
  // Fechas repartidas en los últimos 12 meses.
  const ago = (days) => new Date(Date.UTC(year, now.getMonth(), now.getDate() - days)).toISOString().slice(0, 10);

  const machines = [];
  const list = [
    ['Tractor agrícola 90 HP', 'TA90-44817', 340, 18500, '#3b7f3f'], ['Retroexcavadora 4x4', 'RX4-20931', 325, 27400, '#d9a42a'],
    ['Excavadora 20 toneladas', 'EX20-77120', 290, 41200, '#d08a24'], ['Minicargador compacto', 'MC-10562', 262, 15800, '#c9c4b5'],
    ['Tractor compacto 45 HP', 'TC45-33090', 230, 11900, '#3b7f3f'], ['Motoniveladora', 'MN-88013', 205, 52300, '#d9a42a'],
    ['Rodillo compactador', 'RC-45127', 171, 19600, '#c77a28'], ['Montacargas todo terreno', 'MT-60288', 140, 16750, '#a63c2e'],
    ['Tractor agrícola 120 HP', 'TA120-51934', 98, 29800, '#3b7f3f'], ['Cosechadora de granos', 'CG-71045', 71, 63500, '#4d8a3d'],
    ['Cargador frontal', 'CF-29376', 44, 38700, '#d9a42a'], ['Miniexcavadora 5 toneladas', 'ME5-90412', 25, 22400, '#d08a24'],
    ['Tractor con pala frontal', 'TP-13760', 12, 17300, '#a63c2e'],
  ];
  for (const [name, serialNumber, days, cost, color] of list) {
    const machine = await Machine.create({
      name, serialNumber, purchaseDate: ago(days), machineCost: cost, originTransport: 650 + cost * 0.012, seaTransport: 2100 + cost * 0.03,
      taxes: cost * 0.05, customsFees: 780, localTransport: 420, unloadingCost: 260, description: 'Equipo de demostración.',
    });
    for (const sky of ['#cfe2dc', '#e9dcc0']) {
      const art = sharp(scene(color, sky));
      const image = await Image.create({
        machine: machine._id,
        full: await art.clone().webp({ quality: 80 }).toBuffer(),
        thumb: await art.clone().resize(480, 360).webp({ quality: 74 }).toBuffer(),
      });
      machine.images.push(image._id);
    }
    await machine.save();
    machines.push(machine);
  }

  const sales = [
    ['Finca La Esperanza (demo)', [0], 310, 'transferencia', 1], ['Constructora del Valle (demo)', [1, 2], 268, 'cheque', 0.6],
    ['Agropecuaria San Isidro (demo)', [4], 201, 'efectivo', 1], ['Caminos y Obras Norte (demo)', [5], 160, 'transferencia', 0.45],
    ['Vivero Los Cedros (demo)', [3], 118, 'money_order', 0.7], ['Transportes Rivera (demo)', [7], 82, 'tarjeta', 0.5],
    ['Cooperativa El Surco (demo)', [8], 36, 'transferencia', 0.3], ['Hacienda Santa Rita (demo)', [9], 9, 'cheque', 0.4],
  ];
  for (const [name, idx, days, paymentMethod, paid] of sales) {
    const finalPrice = Math.round(idx.reduce((a, i) => a + machines[i].finalPrice, 0) * 1.24 / 100) * 100;
    await Client.create({
      name, machines: idx.map((i) => machines[i]._id), purchaseDate: ago(days), finalPrice, paymentMethod,
      hasDeposit: true, depositAmount: Math.round(finalPrice * paid), depositDate: ago(days),
    });
  }
  const trips = [
    ['Viaje a subasta', 'dias', 4, 120, 335, { airFare: 480, lodging: 520, fuel: 90 }], ['Revisión de excavadora', 'horas', 6, 35, 288, { fuel: 65, landFare: 40 }],
    ['Entrega en obra', 'dias', 2, 110, 262, { fuel: 210, transportRental: 650 }], ['Trámites en puerto', 'dias', 3, 95, 196, { landFare: 85, lodging: 240 }],
    ['Traslado de motoniveladora', 'dias', 2, 140, 155, { fuel: 380, transportRental: 1200 }], ['Mantenimiento de taller', 'horas', 14, 28, 104, { fuel: 30 }],
    ['Inspección en isla', 'dias', 2, 120, 66, { seaFare: 160, lodging: 190 }], ['Entrega de cosechadora', 'horas', 9, 40, 8, { fuel: 270, transportRental: 900 }],
  ];
  for (const [name, mode, quantity, unitCost, days, extra] of trips) await Expense.create({ name, mode, quantity, unitCost, date: ago(days), ...extra });
  const lands = [
    ['contado', 'Marta Salinas (demo)', '555-0101', 'Lote 4, Camino al Río', '20 × 30 m', 300, 14500, 14500], ['promesa', 'Julio Paredes (demo)', '555-0102', 'Lote 11, Sector Las Palmas', '25 × 40 m', 222, 21000, 6000, 24],
    ['promesa', 'Elena Duarte (demo)', '555-0103', 'Parcela 2, Carretera Vieja', '1.5 hectáreas', 133, 38000, 8000, 36], ['contado', 'Óscar Benítez (demo)', '555-0104', 'Lote 7, Camino al Río', '20 × 30 m', 58, 15200, 9000],
    ['promesa', 'Rosa Medina (demo)', '555-0105', 'Lote 18, Sector Las Palmas', '30 × 30 m', 17, 19800, 3800, 20],
  ];
  for (const [mode, clientName, phone, address, dimension, days, cost, paid, installments = 0] of lands) {
    await Land.create({ mode, clientName, phone, address, dimension, date: ago(days), cost, paid, installments, monthlyPayment: installments ? Math.ceil((cost - paid) / installments * 100) / 100 : 0 });
  }
  for (const [name, unitPrice, taxes, transport] of [
    ['Filtro de aceite hidráulico', 42.5, 3.4, 6], ['Llanta trasera 18.4-34', 690, 55.2, 85], ['Batería 12V 950 CCA', 185, 14.8, 18], ['Juego de cuchillas', 128, 10.24, 14], ['Bomba de agua', 210, 16.8, 22],
  ]) await Item.create({ name, unitPrice, taxes, transport });
  console.log('Datos de demostración cargados.');
} catch (err) {
  console.error(err.message);
  process.exitCode = 1;
} finally {
  await mongoose.disconnect();
}
