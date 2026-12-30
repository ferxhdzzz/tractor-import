import { Router } from 'express';
import { HttpError, parse } from '../lib/http.js';
import { escapeRegex, normalize } from '../lib/text.js';

const PAGE_SIZE = 12;

/**
 * CRUD común. `hooks`:
 *  - filter(query): condiciones extra del listado
 *  - present(docs): completa los documentos antes de responder
 *  - beforeSave(data, doc) / beforeDelete(doc) / afterDelete(doc)
 */
export function crudRouter({ Model, schema, sortable, totals = [], notFound, hooks = {} }) {
  const router = Router();
  const present = hooks.present ?? ((docs) => docs);
  const find = async (id) => {
    const doc = await Model.findById(id);
    if (!doc) throw new HttpError(404, notFound);
    return doc;
  };

  router.get('/', async (req, res) => {
    const page = Math.max(1, Math.trunc(Number(req.query.page)) || 1);
    const [, desc, field] = /^(-?)(\w+)$/.exec(String(req.query.sort ?? '')) ?? [];
    const sort = sortable.includes(field) ? { [field]: desc ? -1 : 1, _id: -1 } : { createdAt: -1, _id: -1 };
    const filter = { ...(await hooks.filter?.(req.query)) };
    const terms = normalize(req.query.q).slice(0, 100).split(/\s+/).filter(Boolean);
    if (terms.length) filter.$and = terms.map((t) => ({ search: { $regex: escapeRegex(t) } }));

    const group = Object.fromEntries(totals.map((k) => [k, { $sum: `$${k}` }]));
    const [docs, [summary]] = await Promise.all([
      Model.find(filter).sort(sort).collation({ locale: 'es', numericOrdering: true })
        .skip((page - 1) * PAGE_SIZE).limit(PAGE_SIZE).lean(),
      Model.aggregate([{ $match: filter }, { $group: { _id: null, count: { $sum: 1 }, ...group } }]),
    ]);
    const { _id, count = 0, ...sums } = summary ?? {};
    res.json({
      items: await present(docs), total: count, totals: sums,
      page, pages: Math.max(1, Math.ceil(count / PAGE_SIZE)),
    });
  });

  router.get('/:id', async (req, res) => {
    const doc = await find(req.params.id);
    res.json((await present([doc.toObject()]))[0]);
  });

  router.post('/', async (req, res) => {
    const data = parse(schema, req.body);
    await hooks.beforeSave?.(data, null);
    const doc = await Model.create(data);
    res.status(201).json((await present([doc.toObject()]))[0]);
  });

  router.put('/:id', async (req, res) => {
    const doc = await find(req.params.id);
    const data = parse(schema, req.body);
    await hooks.beforeSave?.(data, doc);
    doc.set(data);
    await doc.save();
    res.json((await present([doc.toObject()]))[0]);
  });

  router.delete('/:id', async (req, res) => {
    const doc = await find(req.params.id);
    await hooks.beforeDelete?.(doc);
    await doc.deleteOne();
    await hooks.afterDelete?.(doc);
    res.status(204).end();
  });

  return router;
}
