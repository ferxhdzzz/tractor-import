import { Router } from 'express';
import multer from 'multer';
import sharp from 'sharp';
import { HttpError } from '../lib/http.js';
import { clientSchema, expenseSchema, itemSchema, landSchema, machineSchema } from '../lib/schemas.js';
import { Client, Expense, Image, Item, Land, Machine } from '../models/index.js';
import { crudRouter } from './crud.js';

export const MAX_IMAGES = 12;
sharp.concurrency(1);
sharp.cache(false);

/** Añade a cada maquinaria el cliente que la compró, si existe. */
export async function withBuyer(machines) {
  const clients = await Client.find({ machines: { $in: machines.map((m) => m._id) } }, 'code name machines').lean();
  const buyers = new Map(
    clients.flatMap((c) => c.machines.map((id) => [String(id), { _id: c._id, code: c.code, name: c.name }])),
  );
  return machines.map((m) => ({ ...m, buyer: buyers.get(String(m._id)) ?? null }));
}

export const withMachines = (clients) =>
  Client.populate(clients, { path: 'machines', select: 'code name serialNumber finalPrice images', options: { lean: true } });

const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 10 * 1024 * 1024, files: 1 } });

export function machinesRouter() {
  const router = Router();

  router.post('/:id/images', upload.single('image'), async (req, res) => {
    if (!req.file) throw new HttpError(400, 'Selecciona una imagen.');
    if (!(await Machine.exists({ _id: req.params.id }))) throw new HttpError(404, 'Esta maquinaria ya no existe.');
    let full, thumb;
    try {
      const source = sharp(req.file.buffer, { limitInputPixels: 60_000_000 }).rotate();
      full = await source.clone().resize(1600, 1600, { fit: 'inside', withoutEnlargement: true }).webp({ quality: 80 }).toBuffer();
      thumb = await source.clone().resize(480, 360, { fit: 'cover' }).webp({ quality: 74 }).toBuffer();
    } catch {
      throw new HttpError(400, 'No se pudo leer la imagen. Usa JPG, PNG o WebP.');
    }
    const image = await Image.create({ machine: req.params.id, full, thumb });
    const machine = await Machine.findOneAndUpdate(
      { _id: req.params.id, [`images.${MAX_IMAGES - 1}`]: { $exists: false } },
      { $push: { images: image._id } },
      { returnDocument: 'after' },
    );
    if (!machine) {
      await image.deleteOne();
      throw new HttpError(409, `Cada maquinaria admite hasta ${MAX_IMAGES} imágenes.`);
    }
    res.status(201).json({ images: machine.images });
  });

  router.delete('/:id/images/:imageId', async (req, res) => {
    const machine = await Machine.findByIdAndUpdate(
      req.params.id, { $pull: { images: req.params.imageId } }, { returnDocument: 'after' },
    );
    if (!machine) throw new HttpError(404, 'Esta maquinaria ya no existe.');
    await Image.deleteOne({ _id: req.params.imageId, machine: machine._id });
    res.json({ images: machine.images });
  });

  router.use(crudRouter({
    Model: Machine,
    schema: machineSchema,
    sortable: ['code', 'name', 'purchaseDate', 'finalPrice'],
    totals: ['finalPrice'],
    notFound: 'Esta maquinaria ya no existe.',
    hooks: {
      present: withBuyer,
      filter: async ({ status }) => {
        if (!['disponible', 'vendida'].includes(status)) return {};
        const sold = await Client.distinct('machines');
        return { _id: { [status === 'vendida' ? '$in' : '$nin']: sold } };
      },
      beforeDelete: async (doc) => {
        const buyer = await Client.findOne({ machines: doc._id }, 'name');
        if (buyer) {
          throw new HttpError(409, `No se puede eliminar: está vendida a ${buyer.name}. Quítala primero de ese cliente.`);
        }
      },
      afterDelete: (doc) => Image.deleteMany({ machine: doc._id }),
    },
  }));
  return router;
}

export const clientsRouter = () => crudRouter({
  Model: Client,
  schema: clientSchema,
  sortable: ['code', 'name', 'purchaseDate', 'finalPrice', 'balance'],
  totals: ['finalPrice', 'balance'],
  notFound: 'Este cliente ya no existe.',
  hooks: {
    present: withMachines,
    filter: ({ status }) =>
      status === 'pendiente' ? { balance: { $gt: 0 } } : status === 'pagado' ? { balance: 0 } : {},
    beforeSave: async (data, doc) => {
      const fail = (status, message) => { throw new HttpError(status, message, { machines: message }); };
      if ((await Machine.countDocuments({ _id: { $in: data.machines } })) !== data.machines.length) {
        fail(400, 'Una de las maquinarias seleccionadas ya no existe.');
      }
      const other = await Client.findOne(
        { machines: { $in: data.machines }, ...(doc && { _id: { $ne: doc._id } }) }, 'name',
      );
      if (other) fail(409, `Una de las maquinarias ya está vendida a ${other.name}.`);
    },
  },
});

export const expensesRouter = () => crudRouter({
  Model: Expense,
  schema: expenseSchema,
  sortable: ['code', 'name', 'date', 'total'],
  totals: ['total'],
  notFound: 'Este gasto ya no existe.',
  hooks: { filter: ({ status }) => (['dias', 'horas'].includes(status) ? { mode: status } : {}) },
});

export const landsRouter = () => crudRouter({
  Model: Land,
  schema: landSchema,
  sortable: ['code', 'clientName', 'date', 'cost', 'balance'],
  totals: ['cost', 'balance'],
  notFound: 'Este terreno ya no existe.',
  hooks: { filter: ({ status }) => (['contado', 'promesa'].includes(status) ? { mode: status } : {}) },
});

export const itemsRouter = () => crudRouter({
  Model: Item,
  schema: itemSchema,
  sortable: ['code', 'name', 'unitPrice', 'finalPrice'],
  totals: ['finalPrice'],
  notFound: 'Este artículo ya no existe.',
});

export function imagesRouter() {
  const router = Router();
  router.get('/:id', async (req, res) => {
    const field = req.query.size === 'thumb' ? 'thumb' : 'full';
    const image = await Image.findById(req.params.id, field).lean();
    if (!image) throw new HttpError(404, 'La imagen ya no existe.');
    res.set({ 'Content-Type': 'image/webp', 'Cache-Control': 'private, max-age=31536000, immutable' });
    res.send(Buffer.from(image[field].buffer));
  });
  return router;
}
