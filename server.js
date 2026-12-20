const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');
const jwt = require('jsonwebtoken');
const bcrypt = require('bcryptjs');

const app = express();
app.use(express.json());
app.use(cors());
app.use(express.static('.'));

const JWT_SECRET = "avs_hospital_super_secret_key_2026";
const MONGO_URI = process.env.MONGO_URI || "mongodb+srv://vafelixjoelraj_db_user:Dr.felixjoelraj%40221001@cluster0.y4n4qf6.mongodb.net/avs_hospital?retryWrites=true&w=majority&appName=Cluster0";

const userSchema = new mongoose.Schema({
  username: { type: String, required: true, unique: true },
  password: { type: String, required: true },
  passwordPlain: { type: String, required: true },
  role: { type: String, enum: ['pharmacist', 'receptionist', 'nurse', 'doctor', 'admin', 'lab'], required: true },
  displayName: { type: String, required: true },
  defaultRegNo: { type: String, default: '' },
  isMasterController: { type: Boolean, default: false }
});
const User = mongoose.model('User', userSchema);

const doctorAvailabilitySchema = new mongoose.Schema({
  username: { type: String, required: true, unique: true },
  displayName: { type: String, required: true },
  specialty: { type: String, default: 'MD General Medicine' },
  status: { type: String, enum: ['Available', 'Unavailable'], default: 'Unavailable' },
  updatedAt: { type: Date, default: Date.now }
});
const DoctorAvailability = mongoose.model('DoctorAvailability', doctorAvailabilitySchema);

const pharmacyDrugSchema = new mongoose.Schema({
  name: { type: String, required: true },
  drugType: { type: String, default: 'Tablet' },
  combinationName: { type: String, default: '' },
  batchNo: { type: String, default: '' },
  quantity: { type: Number, required: true, default: 0 },
  unitPrice: { type: Number, required: true, default: 0 },
  expiryDate: { type: Date, required: true },
  updatedAt: { type: Date, default: Date.now }
});
const PharmacyDrug = mongoose.model('PharmacyDrug', pharmacyDrugSchema);

const attendanceSchema = new mongoose.Schema({
  username: { type: String, required: true },
  displayName: { type: String, required: true },
  role: { type: String, required: true },
  fingerprintId: { type: String, required: true },
  dateKey: { type: String, required: true },
  monthKey: { type: String, required: true },
  punchIn: { type: Date, required: true },
  punchOut: { type: Date, default: null },
  durationHours: { type: Number, default: 0 },
  daysEquivalent: { type: Number, default: 0 }
});
const Attendance = mongoose.model('Attendance', attendanceSchema);

const counterSchema = new mongoose.Schema({ id: { type: String, required: true }, seq: { type: Number, default: 0 } });
const Counter = mongoose.model('Counter', counterSchema);

const patientSchema = new mongoose.Schema({
  patientId: { type: String, unique: true },
  patientType: String, name: String, contact: String, age: Number, gender: String, department: String, doctorAssigned: String,
  billing: {
    registrationFee: { type: Number, default: 0 }, registrationStatus: { type: String, default: 'Pending' },
    pharmacyFee: { type: Number, default: 0 }, pharmacyStatus: { type: String, default: 'Pending' }
  },
  createdAt: { type: Date, default: Date.now }
});
const Patient = mongoose.model('Patient', patientSchema);

async function seedUsers() {
  const seedList = [
    { username: 'ARULSAMUEL', passwordRaw: '9965409903', role: 'admin', displayName: 'ARUL SAMUEL', isMasterController: true },
    { username: 'DRFELIXJOELRAJ', passwordRaw: '9790127457', role: 'admin', displayName: 'DR. FELIX JOEL RAJ', isMasterController: true },
    { username: 'RECEPTIONIST00001', passwordRaw: 'REC00001', role: 'receptionist', displayName: 'RECEPTIONIST 00001', isMasterController: false },
    { username: 'PHARMASIST0001', passwordRaw: 'PHARM0001', role: 'pharmacist', displayName: 'PHARMASIST 0001', isMasterController: false },
    { username: 'DOCTOR1', passwordRaw: 'DOCTOR111', role: 'doctor', displayName: 'DR. DOCTOR 1', isMasterController: false }
  ];
  for (const u of seedList) {
    if (!(await User.findOne({ username: u.username }))) {
      await new User({ username: u.username, password: await bcrypt.hash(u.passwordRaw, 10), passwordPlain: u.passwordRaw, role: u.role, displayName: u.displayName, isMasterController: u.isMasterController }).save();
    }
  }
}

async function syncDocs() {
  const docs = await User.find({ $or: [{ role: 'doctor' }, { username: /^DR/ }] });
  for (const d of docs) {
    await DoctorAvailability.findOneAndUpdate({ username: d.username }, { $setOnInsert: { username: d.username, displayName: d.displayName, status: 'Unavailable' } }, { upsert: true });
  }
}

mongoose.connect(MONGO_URI).then(async () => { await seedUsers(); await syncDocs(); console.log('MongoDB Atlas connected'); });

app.post('/api/login', async (req, res) => {
  const u = (req.body.username || '').trim().toUpperCase();
  const user = await User.findOne({ username: u });
  if (!user || !(await bcrypt.compare((req.body.password || '').trim(), user.password))) return res.status(401).json({ success: false, message: 'Invalid credentials' });
  const role = u.startsWith('PHARMASIST') ? 'pharmacist' : u.startsWith('RECEPTIONIST') ? 'receptionist' : user.role;
  const isMasterController = ['DRFELIXJOELRAJ', 'ARULSAMUEL'].includes(u);
  const token = jwt.sign({ username: user.username, role, isMasterController }, JWT_SECRET, { expiresIn: '24h' });
  res.json({ success: true, token, username: user.username, role, displayName: user.displayName, isMasterController });
});

app.post('/api/patient-login', async (req, res) => {
  const id = (req.body.patientId || '').trim().toUpperCase();
  const phone = (req.body.phone || '').replace(/\D/g, '');
  const p = await Patient.findOne({ patientId: id });
  if (!p || !(p.contact || '').replace(/\D/g, '').endsWith(phone)) return res.status(401).json({ success: false, message: 'Patient not found' });
  res.json({ success: true, patient: p });
});

app.get('/api/patients', async (req, res) => res.json({ success: true, data: await Patient.find().sort({ createdAt: -1 }) }));
app.post('/api/patients', async (req, res) => {
  const prefix = req.body.patientType === 'Out Patient' ? 'OP' : 'AD';
  const counter = await Counter.findOneAndUpdate({ id: prefix }, { $inc: { seq: 1 } }, { new: true, upsert: true });
  const p = await new Patient({ ...req.body, patientId: `${prefix}-${String(counter.seq).padStart(4, '0')}` }).save();
  res.status(201).json({ success: true, data: p });
});

app.put('/api/patients/:id/receptionist-payment', async (req, res) => {
  const add = parseFloat(req.body.addAmount) || 0;
  if (add < 0) return res.status(400).json({ success: false, message: 'Cannot reduce payment' });
  const p = await Patient.findById(req.params.id);
  p.billing.registrationFee = (parseFloat(p.billing.registrationFee) || 0) + add;
  if (req.body.registrationStatus) p.billing.registrationStatus = req.body.registrationStatus;
  await p.save();
  res.json({ success: true, data: p });
});

app.get('/api/pharmacy/drugs', async (req, res) => res.json({ success: true, drugs: await PharmacyDrug.find().sort({ expiryDate: 1 }) }));
app.post('/api/pharmacy/drugs', async (req, res) => {
  const d = await new PharmacyDrug(req.body).save();
  res.status(201).json({ success: true, drug: d });
});
app.post('/api/pharmacy/bill', async (req, res) => {
  const { patientId, drugId, quantity, discountPercent, paymentStatus } = req.body;
  const disc = Number(discountPercent) || 0;
  if (disc < 0 || disc > 20) return res.status(400).json({ success: false, message: 'Max discount is 20%' });
  const [p, d] = await Promise.all([Patient.findById(patientId), PharmacyDrug.findById(drugId)]);
  if (!p || !d || d.quantity < quantity) return res.status(400).json({ success: false, message: 'Invalid stock/patient' });
  const sub = d.unitPrice * quantity;
  const finalAmount = sub - (sub * disc / 100);
  d.quantity -= quantity; await d.save();
  p.billing.pharmacyFee = (parseFloat(p.billing.pharmacyFee) || 0) + finalAmount;
  p.billing.pharmacyStatus = paymentStatus || 'Paid';
  await p.save();
  res.json({ success: true, sale: { finalAmount } });
});

app.get('/api/doctors-availability', async (req, res) => { await syncDocs(); res.json({ success: true, doctors: await DoctorAvailability.find().sort({ displayName: 1 }) }); });

app.post('/api/attendance/punch-in', async (req, res) => {
  const u = (req.body.username || '').trim().toUpperCase();
  const user = await User.findOne({ username: u });
  if (!user) return res.status(404).json({ success: false, message: 'User not found' });
  if (await Attendance.findOne({ username: u, punchOut: null })) return res.status(400).json({ success: false, message: 'Already punched in' });
  const now = new Date();
  const rec = await new Attendance({ username: u, displayName: user.displayName, role: user.role, fingerprintId: req.body.fingerprintId || `FP-${u}`, dateKey: now.toISOString().slice(0,10), monthKey: now.toISOString().slice(0,7), punchIn: now }).save();
  if (user.role === 'doctor' || u.startsWith('DR')) await DoctorAvailability.findOneAndUpdate({ username: u }, { $set: { status: 'Available', updatedAt: now } }, { upsert: true });
  res.json({ success: true, message: `${user.displayName} punched IN`, record: rec });
});

app.post('/api/attendance/punch-out', async (req, res) => {
  const u = (req.body.username || '').trim().toUpperCase();
  const rec = await Attendance.findOne({ username: u, punchOut: null }).sort({ punchIn: -1 });
  if (!rec) return res.status(400).json({ success: false, message: 'No active punch-in' });
  const now = new Date();
  const hrs = Math.max(0, (now - rec.punchIn) / 3600000);
  rec.punchOut = now; rec.durationHours = Number(hrs.toFixed(4)); rec.daysEquivalent = Number((hrs/8).toFixed(4));
  await rec.save();
  if (rec.role === 'doctor' || u.startsWith('DR')) await DoctorAvailability.findOneAndUpdate({ username: u }, { $set: { status: 'Unavailable', updatedAt: now } });
  res.json({ success: true, message: `${rec.displayName} punched OUT (${hrs.toFixed(2)}h / ${(hrs/8).toFixed(2)}d)`, record: rec });
});

app.get('/api/attendance/monthly', async (req, res) => {
  const month = req.query.month || new Date().toISOString().slice(0,7);
  const logs = await Attendance.find({ monthKey: month }).sort({ punchIn: -1 });
  const map = {};
  for (const l of logs) {
    if (!map[l.username]) map[l.username] = { username:l.username, displayName:l.displayName, role:l.role, sessions:0, totalHours:0 };
    map[l.username].sessions += 1;
    map[l.username].totalHours += Number(l.durationHours || 0);
  }
  res.json({ success: true, month, logs, summary: Object.values(map) });
});

app.put('/api/attendance/:id', async (req, res) => {
  const admin = (req.body.adminUsername || '').trim().toUpperCase();
  if (!['DRFELIXJOELRAJ', 'ARULSAMUEL'].includes(admin)) return res.status(403).json({ success: false, message: 'Master Controllers only' });
  const rec = await Attendance.findById(req.params.id);
  if (!rec) return res.status(404).json({ success: false, message: 'Not found' });
  const inT = new Date(req.body.punchIn), outT = req.body.punchOut ? new Date(req.body.punchOut) : null;
  rec.punchIn = inT; rec.dateKey = inT.toISOString().slice(0,10); rec.monthKey = rec.dateKey.slice(0,7); rec.punchOut = outT;
  if (outT && outT >= inT) { const hrs = (outT - inT) / 3600000; rec.durationHours = Number(hrs.toFixed(4)); rec.daysEquivalent = Number((hrs/8).toFixed(4)); }
  else { rec.durationHours = 0; rec.daysEquivalent = 0; }
  await rec.save();
  res.json({ success: true, record: rec });
});

const PORT = process.env.PORT || 10000;
app.listen(PORT, () => console.log(`Server running on port ${PORT}`));
