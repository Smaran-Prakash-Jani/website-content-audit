import express from 'express';
import { MongoClient, ObjectId } from 'mongodb';
import { runAudit } from '../lib/audit.js';

const app = express();
app.disable('x-powered-by');
app.use(express.json({ limit: '32kb' }));
let clientPromise;
function collection() {
  if (!process.env.MONGODB_URI) { const error = new Error('MongoDB is not configured'); error.status = 503; throw error; }
  clientPromise ??= new MongoClient(process.env.MONGODB_URI, { maxPoolSize: 5 }).connect().catch(error => { clientPromise = undefined; throw error; });
  return clientPromise.then(client => client.db(process.env.MONGODB_DB || 'pagewise').collection('pages'));
}
const statuses = new Set(['Published', 'Needs review', 'In progress', 'Draft']);
const allowed = new Set(['title','url','owner','status','lastReviewed','notes']);
function validate(input, partial = false) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) throw Object.assign(new Error('Invalid request body'), { status: 400 });
  if (Object.keys(input).some(key => !allowed.has(key))) throw Object.assign(new Error('Unknown field in request'), { status: 400 });
  const out = {};
  for (const field of allowed) if (Object.hasOwn(input, field)) {
    if (typeof input[field] !== 'string') throw Object.assign(new Error(`${field} must be text`), { status: 400 });
    out[field] = input[field].trim();
  }
  if (!partial && (!out.title || !out.url)) throw Object.assign(new Error('Title and URL are required'), { status: 400 });
  if (out.title !== undefined && (!out.title || out.title.length > 120)) throw Object.assign(new Error('Title must be 1–120 characters'), { status: 400 });
  if (out.owner !== undefined && out.owner.length > 80) throw Object.assign(new Error('Owner is too long'), { status: 400 });
  if (out.notes !== undefined && out.notes.length > 500) throw Object.assign(new Error('Notes are too long'), { status: 400 });
  if (out.url !== undefined) { try { const u = new URL(out.url); if (!['http:','https:'].includes(u.protocol)) throw new Error(); out.url = u.href; } catch { throw Object.assign(new Error('Enter a valid http or https URL'), { status: 400 }); } }
  if (out.status !== undefined && !statuses.has(out.status)) throw Object.assign(new Error('Invalid status'), { status: 400 });
  if (out.lastReviewed !== undefined && out.lastReviewed && (!/^\d{4}-\d{2}-\d{2}$/.test(out.lastReviewed) || Number.isNaN(Date.parse(out.lastReviewed)) || out.lastReviewed > new Date().toISOString().slice(0,10))) throw Object.assign(new Error('Invalid review date'), { status: 400 });
  return out;
}
const serialize = page => ({ ...page, id: page._id.toString(), _id: undefined });
app.get('/api/health', async (_req, res, next) => { try { const db = await collection(); await db.db.command({ ping: 1 }); res.json({ ok: true, persistence: 'mongodb' }); } catch (e) { next(e); } });
app.get('/api/pages', async (_req, res, next) => { try { const db = await collection(); res.json((await db.find({}).sort({ createdAt: -1 }).limit(1000).toArray()).map(serialize)); } catch (e) { next(e); } });
app.post('/api/audit', async (req, res, next) => { res.set('Cache-Control', 'no-store'); try { res.json(await runAudit(req.body)); } catch (e) { next(e); } });
app.post('/api/pages', async (req, res, next) => { try { const data = validate(req.body); const now = new Date(); const page = { ...data, owner: data.owner || '', notes: data.notes || '', status: data.status || 'Draft', lastReviewed: data.lastReviewed || '', createdAt: now, updatedAt: now }; const db = await collection(); const result = await db.insertOne(page); res.status(201).json(serialize({ ...page, _id: result.insertedId })); } catch (e) { next(e); } });
app.patch('/api/pages/:id', async (req, res, next) => { try { if (!ObjectId.isValid(req.params.id)) return res.status(400).json({ error: 'Invalid page ID' }); const data = validate(req.body, true); if (!Object.keys(data).length) return res.status(400).json({ error: 'No fields to update' }); const db = await collection(); const page = await db.findOneAndUpdate({ _id: new ObjectId(req.params.id) }, { $set: { ...data, updatedAt: new Date() } }, { returnDocument: 'after' }); if (!page) return res.status(404).json({ error: 'Page not found' }); res.json(serialize(page)); } catch (e) { next(e); } });
app.delete('/api/pages/:id', async (req, res, next) => { try { if (!ObjectId.isValid(req.params.id)) return res.status(400).json({ error: 'Invalid page ID' }); const db = await collection(); const result = await db.deleteOne({ _id: new ObjectId(req.params.id) }); if (!result.deletedCount) return res.status(404).json({ error: 'Page not found' }); res.status(204).end(); } catch (e) { next(e); } });
app.use((error, _req, res, _next) => { if (!error.status || error.status >= 500) console.error(error); res.status(error.status || 500).json({ error: error.status ? error.message : 'Something went wrong. Please try again.' }); });
export default app;
if (process.env.LOCAL_API === '1') app.listen(3001, () => console.log('API listening on http://localhost:3001'));
