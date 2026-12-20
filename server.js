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
const MONGO_URI = "mongodb+srv://vafelixjoelraj_db_user:Dr.felixjoelraj%40221001@cluster0.y4n4qf6.mongodb.net/avs_hospital?retryWrites=true&w=majority&appName=Cluster0";

mongoose.connect(MONGO_URI)
  .then(async () => {
    console.log('Successfully connected to MongoDB Atlas!');
    await seedUsers();
    await syncDoctorsAvailability();
  })
  .catch((err) => console.error('MongoDB connection error:', err));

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
  defaultRegNo: { type: String, default: '' },
  specialty: { type: String, default: 'MD General Medicine' },
  status: { type: String, enum: ['Available', 'In Consultation', 'On Break', 'Unavailable'], default: 'Unavailable' },
  note: { type: String, default: '' },
  updatedAt: { type: Date, default: Date.now }
});
const DoctorAvailability = mongoose.model('DoctorAvailability', doctorAvailabilitySchema);

const attendanceSchema = new mongoose.Schema({
  username: { type: String, required: true },
  displayName: { type: String, required: true },
  role: { type: String, required: true },
  fingerprintId: { type: String, required: true },
  dateKey: { type: String, required: true },   // YYYY-MM-DD
  monthKey: { type: String, required: true },  // YYYY-MM (1st to last day)
  punchIn: { type: Date, required: true },
  punchOut: { type: Date, default: null },
  durationHours: { type: Number, default: 0 },
  daysEquivalent: { type: Number, default: 0 } // durationHours / 8
});
const Attendance = mongoose.model('Attendance', attendanceSchema);

const counterSchema = new mongoose.Schema({ id: { type: String, required: true }, seq: { type: Number, default: 0 } });
const Counter = mongoose.model('Counter', counterSchema);

const patientSchema = new mongoose.Schema({
  patientId: { type: String, unique: true },
  patientType: String, name: String, contact: String,
  age: Number, gender: String, department: String, doctorAssigned: String,
  createdAt: { type: Date, default: Date.now }
});
const Patient = mongoose.model('Patient', patientSchema);

async function seedUsers() {
  const seedList = [
    { username: 'ARULSAMUEL', passwordRaw: '9965409903', role: 'admin', displayName: 'ARUL SAMUEL', defaultRegNo: '', isMasterController: true },
    { username: 'DRFELIXJOELRAJ', passwordRaw: '9790127457', role: 'admin', displayName: 'DR. FELIX JOEL RAJ', defaultRegNo: '221001', isMasterController: true },
    { username: 'RECEPTIONIST00001', passwordRaw: 'REC00001', role: 'receptionist', displayName: 'RECEPTIONIST 00001', defaultRegNo: '', isMasterController: false },
    { username: 'PHARMASIST0001', passwordRaw: 'PHARM0001', role: 'pharmacist', displayName: 'PHARMASIST 0001', defaultRegNo: '', isMasterController: false },
    { username: 'DOCTOR1', passwordRaw: 'DOCTOR111', role: 'doctor', displayName: 'DR. DOCTOR 1', defaultRegNo: '100001', isMasterController: false },
    { username: 'NURSE1', passwordRaw: 'NURSE111', role: 'nurse', displayName: 'NURSE 1', defaultRegNo: '', isMasterController: false }
  ];
  for (const u of seedList) {
    const exists = await User.findOne({ username: u.username });
    if (!exists) {
      await new User({
        username: u.username, password: await bcrypt.hash(u.passwordRaw, 10),
        passwordPlain: u.passwordRaw, role: u.role, displayName: u.displayName,
        defaultRegNo: u.defaultRegNo, isMasterController: u.isMasterController
      }).save();
    }
  }
}

async function syncDoctorsAvailability() {
  const doctors = await User.find({ $or: [{ role: 'doctor' }, { username: /^DR/ }] });
  for (const d of doctors) {
    await DoctorAvailability.findOneAndUpdate(
      { username: d.username },
      { $setOnInsert: { username: d.username, displayName: d.displayName, defaultRegNo: d.defaultRegNo || '', specialty: 'MD General Medicine', status: 'Unavailable' } },
      { upsert: true, new: true }
    );
  }
}

app.get('/', (req, res) => res.sendFile(__dirname + '/index.html'));

app.post('/api/login', async (req, res) => {
  const cleanUsername = (req.body.username || '').trim().toUpperCase();
  const user = await User.findOne({ username: cleanUsername });
  if (!user || !(await bcrypt.compare((req.body.password || '').trim(), user.password))) {
    return res.status(401).json({ success: false, message: 'Invalid User ID or Password' });
  }
  const isMasterController = ['DRFELIXJOELRAJ', 'ARULSAMUEL'].includes(cleanUsername);
  const token = jwt.sign({ userId: user._id, username: user.username, role: user.role, isMasterController }, JWT_SECRET, { expiresIn: '24h' });
  res.json({ success: true, token, userId: user._id, username: user.username, role: user.role, displayName: user.displayName, isMasterController });
});

// FINGERPRINT PUNCH-IN (Auto-sets Doctor OP status to Available)
app.post('/api/attendance/punch-in', async (req, res) => {
  try {
    const cleanUsername = (req.body.username || '').trim().toUpperCase();
    const user = await User.findOne({ username: cleanUsername });
    if (!user) return res.status(404).json({ success: false, message: 'Staff/Doctor ID not found.' });

    const openLog = await Attendance.findOne({ username: cleanUsername, punchOut: null });
    if (openLog) return res.status(400).json({ success: false, message: `${user.displayName} is already punched in.` });

    const now = new Date();
    const dateKey = now.toISOString().slice(0, 10);
    const monthKey = dateKey.slice(0, 7);

    const record = await new Attendance({
      username: user.username,
      displayName: user.displayName,
      role: user.role,
      fingerprintId: req.body.fingerprintId || `FP-${user.username}`,
      dateKey,
      monthKey,
      punchIn: now
    }).save();

    const isDoc = user.role === 'doctor' || user.username.startsWith('DR');
    if (isDoc) {
      await DoctorAvailability.findOneAndUpdate(
        { username: user.username },
        { $set: { displayName: user.displayName, status: 'Available', note: 'Fingerprint Punched In', updatedAt: now } },
        { upsert: true }
      );
    }

    res.json({
      success: true,
      message: `${user.displayName} punched IN at ${now.toLocaleTimeString()}${isDoc ? ' — OP status set to AVAILABLE' : ''}`,
      record
    });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// FINGERPRINT PUNCH-OUT (Calculates exact hours & 8-hr days; sets Doctor OP to Unavailable)
app.post('/api/attendance/punch-out', async (req, res) => {
  try {
    const cleanUsername = (req.body.username || '').trim().toUpperCase();
    const openLog = await Attendance.findOne({ username: cleanUsername, punchOut: null }).sort({ punchIn: -1 });
    if (!openLog) return res.status(400).json({ success: false, message: 'No active punch-in found for this ID.' });

    const now = new Date();
    const hours = Math.max(0, (now - openLog.punchIn) / (1000 * 60 * 60));
    openLog.punchOut = now;
    openLog.durationHours = Number(hours.toFixed(4));
    openLog.daysEquivalent = Number((hours / 8).toFixed(4));
    await openLog.save();

    const isDoc = openLog.role === 'doctor' || cleanUsername.startsWith('DR');
    if (isDoc) {
      await DoctorAvailability.findOneAndUpdate(
        { username: cleanUsername },
        { $set: { status: 'Unavailable', note: 'Fingerprint Punched Out', updatedAt: now } }
      );
    }

    res.json({
      success: true,
      message: `${openLog.displayName} punched OUT — Duty: ${hours.toFixed(2)} hrs (${(hours / 8).toFixed(2)} days)${isDoc ? ' — OP status set to UNAVAILABLE' : ''}`,
      record: openLog
    });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// MONTHLY ATTENDANCE (STRICTLY 1st DAY TO LAST DAY OF MONTH)
app.get('/api/attendance/monthly', async (req, res) => {
  try {
    const month = req.query.month || new Date().toISOString().slice(0, 7); // YYYY-MM
    const logs = await Attendance.find({ monthKey: month }).sort({ punchIn: -1 });

    const map = {};
    for (const l of logs) {
      if (!map[l.username]) {
        map[l.username] = { username: l.username, displayName: l.displayName, role: l.role, sessions: 0, totalHours: 0 };
      }
      map[l.username].sessions += 1;
      map[l.username].totalHours += Number(l.durationHours || 0);
    }

    res.json({ success: true, month, logs, summary: Object.values(map) });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// MASTER CONTROLLER ONLY: EDIT ATTENDANCE
app.put('/api/attendance/:id', async (req, res) => {
  try {
    const adminUsername = (req.body.adminUsername || '').trim().toUpperCase();
    if (!['DRFELIXJOELRAJ', 'ARULSAMUEL'].includes(adminUsername)) {
      return res.status(403).json({ success: false, message: 'Permission Denied: Only Master Controllers can change attendance.' });
    }
    const log = await Attendance.findById(req.params.id);
    if (!log) return res.status(404).json({ success: false, message: 'Attendance record not found.' });

    const inTime = new Date(req.body.punchIn);
    const outTime = req.body.punchOut ? new Date(req.body.punchOut) : null;
    log.punchIn = inTime;
    log.dateKey = inTime.toISOString().slice(0, 10);
    log.monthKey = log.dateKey.slice(0, 7);
    log.punchOut = outTime;

    if (outTime && outTime >= inTime) {
      const hrs = (outTime - inTime) / (1000 * 60 * 60);
      log.durationHours = Number(hrs.toFixed(4));
      log.daysEquivalent = Number((hrs / 8).toFixed(4));
    } else {
      log.durationHours = 0;
      log.daysEquivalent = 0;
    }

    await log.save();
    res.json({ success: true, record: log });
  } catch (err) {
    res.status(400).json({ success: false, message: err.message });
  }
});

app.get('/api/doctors-availability', async (req, res) => {
  await syncDoctorsAvailability();
  res.json({ success: true, doctors: await DoctorAvailability.find({}).sort({ displayName: 1 }) });
});

app.post('/api/patients', async (req, res) => {
  const prefix = (req.body.patientType === 'Out Patient') ? 'OP' : 'AD';
  const counter = await Counter.findOneAndUpdate({ id: prefix }, { $inc: { seq: 1 } }, { new: true, upsert: true });
  const patient = await new Patient({ ...req.body, patientId: `${prefix}-${String(counter.seq).padStart(4, '0')}` }).save();
  res.status(201).json({ success: true, data: patient });
});

const PORT = process.env.PORT || 10000;
app.listen(PORT, () => console.log(`Server running on port ${PORT}`));
