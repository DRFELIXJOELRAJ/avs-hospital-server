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
  role: { type: String, enum: ['pharmacist', 'receptionist', 'nurse', 'doctor', 'admin', 'lab', 'staff'], required: true },
  displayName: { type: String, required: true },
  defaultRegNo: { type: String, default: '' },
  department: { type: String, default: '' },
  phone: { type: String, default: '' },
  fingerprintId: { type: String, default: '' },
  fingerprintRegisteredAt: { type: Date, default: null },
  isMasterController: { type: Boolean, default: false }
});
const User = mongoose.model('User', userSchema);

const doctorAvailabilitySchema = new mongoose.Schema({
  username: { type: String, required: true, unique: true },
  displayName: { type: String, required: true },
  defaultRegNo: { type: String, default: '' },
  specialty: { type: String, default: 'MD General Medicine' },
  status: { type: String, enum: ['Available', 'In Consultation', 'On Break', 'Unavailable'], default: 'Available' },
  note: { type: String, default: '' },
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

const pharmacySaleSchema = new mongoose.Schema({
  patientRef: { type: mongoose.Schema.Types.ObjectId, ref: 'Patient' },
  patientCode: String,
  patientName: String,
  drugName: String,
  drugType: { type: String, default: 'Tablet' },
  combinationName: { type: String, default: '' },
  quantity: Number,
  unitPrice: Number,
  subtotal: Number,
  discountPercent: Number,
  finalAmount: Number,
  paymentStatus: { type: String, default: 'Pending' },
  billedBy: String,
  createdAt: { type: Date, default: Date.now }
});
const PharmacySale = mongoose.model('PharmacySale', pharmacySaleSchema);

async function seedUsers() {
  try {
    const seedList = [
      { username: 'ARULSAMUEL', passwordRaw: '9965409903', role: 'admin', displayName: 'ARUL SAMUEL', defaultRegNo: '', isMasterController: true },
      { username: 'DRFELIXJOELRAJ', passwordRaw: '9790127457', role: 'admin', displayName: 'DR. FELIX JOEL RAJ', defaultRegNo: '221001', isMasterController: true },
      { username: 'HETHZISAHILA', passwordRaw: '9965409904', role: 'admin', displayName: 'HETHZI SAHILA', defaultRegNo: '', isMasterController: false },
      { username: 'DRVINITHSHALINRAJ', passwordRaw: '9965409905', role: 'admin', displayName: 'DR. VINITH SHALIN RAJ', defaultRegNo: '100898', isMasterController: false },
      { username: 'RECEPTIONIST00001', passwordRaw: 'REC00001', role: 'receptionist', displayName: 'RECEPTIONIST 00001', defaultRegNo: '', isMasterController: false },
      { username: 'PHARMASIST0001', passwordRaw: 'PHARM0001', role: 'pharmacist', displayName: 'PHARMASIST 0001', defaultRegNo: '', isMasterController: false },
      { username: 'DOCTOR1', passwordRaw: 'DOCTOR111', role: 'doctor', displayName: 'DR. DOCTOR 1', defaultRegNo: '100001', isMasterController: false },
      { username: 'DOCTOR2', passwordRaw: 'DOCTOR222', role: 'doctor', displayName: 'DR. DOCTOR 2', defaultRegNo: '100002', isMasterController: false },
      { username: 'DOCTOR3', passwordRaw: 'DOCTOR333', role: 'doctor', displayName: 'DR. DOCTOR 3', defaultRegNo: '100003', isMasterController: false },
      { username: 'NURSE1', passwordRaw: 'NURSE111', role: 'nurse', displayName: 'NURSE 1', defaultRegNo: '', isMasterController: false },
      { username: 'NURSE2', passwordRaw: 'NURSE222', role: 'nurse', displayName: 'NURSE 2', defaultRegNo: '', isMasterController: false },
      { username: 'NURSE3', passwordRaw: 'NURSE333', role: 'nurse', displayName: 'NURSE 3', defaultRegNo: '', isMasterController: false }
    ];
    for (let u of seedList) {
      const exists = await User.findOne({ username: u.username });
      if (!exists) {
        const hashedPassword = await bcrypt.hash(u.passwordRaw, 10);
        await new User({ username: u.username, password: hashedPassword, passwordPlain: u.passwordRaw, role: u.role, displayName: u.displayName, defaultRegNo: u.defaultRegNo, isMasterController: u.isMasterController }).save();
      } else {
        await User.updateOne({ username: u.username }, { $set: { isMasterController: u.isMasterController, passwordPlain: u.passwordRaw } });
      }
    }
    console.log('Master controllers and staff seeded successfully!');
  } catch (err) {
    console.error('Seeding error:', err);
  }
}

async function syncDoctorsAvailability() {
  try {
    const doctors = await User.find({ $or: [{ role: 'doctor' }, { username: /^DR/ }] });
    for (const d of doctors) {
      await DoctorAvailability.findOneAndUpdate(
        { username: d.username },
        {
          $set: { displayName: d.displayName, defaultRegNo: d.defaultRegNo || '' },
          $setOnInsert: {
            username: d.username,
            specialty: d.department || 'MD General Medicine',
            status: 'Available',
            note: ''
          }
        },
        { upsert: true, new: true }
      );
    }
  } catch (err) {
    console.error('Error syncing doctor availability:', err);
  }
}

const counterSchema = new mongoose.Schema({ id: { type: String, required: true }, seq: { type: Number, default: 0 } });
const Counter = mongoose.model('Counter', counterSchema);

const patientSchema = new mongoose.Schema({
  patientId: { type: String, unique: true },
  patientType: String, name: String, contact: String, altContact: String, guardianContact: String,
  age: Number, gender: String, department: String,
  smoking: { type: String, default: 'No' }, alcohol: { type: String, default: 'No' }, otherDrugs: { type: String, default: 'No' }, cardiacHistory: { type: String, default: 'No' },
  vitals: { heightCm: Number, weightKg: Number, bmi: String, temperature: String, bp: String, sugar: String, heartRate: String, o2Saturation: String, respiratoryRate: String },
  chiefComplaint: String, symptomDurationDays: Number, doctorAssigned: String,
  waitingListStatus: { type: String, default: 'Waiting' },
  diagnosis: { type: String, default: 'Pending Doctor Evaluation' }, prescription: { type: String, default: 'None' },
  billing: {
    registrationFee: { type: Number, default: 0 }, registrationStatus: { type: String, default: 'Pending' },
    doctorFee: { type: Number, default: 0 }, doctorFeeStatus: { type: String, default: 'Pending' },
    inpatientCharges: { type: Number, default: 0 }, inpatientStatus: { type: String, default: 'Pending' },
    labTotalFee: { type: Number, default: 0 }, labFeeStatus: { type: String, default: 'Pending' },
    pharmacyFee: { type: Number, default: 0 }, pharmacyStatus: { type: String, default: 'Pending' },
    onlineConsultFee: { type: Number, default: 0 }, onlineConsultStatus: { type: String, default: 'Pending' }
  },
  labOrders: [{ testName: String, cost: Number, orderedBy: String, status: { type: String, default: 'Pending' }, resultNotes: String, attachedFile: String, attachedFileName: String, completedBy: String }],
  dailyUpdates: [{ date: { type: Date, default: Date.now }, notes: String, vitalsUpdate: String, loggedBy: String }],
  medicationAdministration: [{ timestamp: { type: Date, default: Date.now }, medicineName: String, dosage: String, givenBy: String }],
  dischargeSummary: { dischargeDate: Date, treatmentGiven: String, conditionAtDischarge: String, followUpInstructions: String },
  onlinePrescriptions: [{ consultationDate: { type: Date, default: Date.now }, doctorName: String, doctorRegNo: String, doctorDegree: String, symptoms: String, medicinesList: [{ rxNo: Number, name: String, dosagePattern: String, routeRemark: String, duration: String, total: String }], noteToPharmacist: { type: String, default: 'Kindly substitute brands as needed' } }],
  status: { type: String, default: 'Admitted' },
  createdAt: { type: Date, default: Date.now }
});
const Patient = mongoose.model('Patient', patientSchema);

app.get('/', (req, res) => res.sendFile(__dirname + '/index.html'));

app.post('/api/patient-login', async (req, res) => {
  try {
    const cleanId = (req.body.patientId || '').trim().toUpperCase();
    const cleanPhoneDigits = (req.body.phone || '').replace(/\D/g, '');
    if (!cleanId || !cleanPhoneDigits) return res.status(400).json({ success: false, message: 'Please enter both Patient ID and Phone Number.' });
    const patient = await Patient.findOne({ patientId: cleanId });
    if (!patient) return res.status(401).json({ success: false, message: 'Patient ID not found.' });
    const matches = [patient.contact, patient.altContact, patient.guardianContact].some(num => (num || '').replace(/\D/g, '').endsWith(cleanPhoneDigits) && (num || '').replace(/\D/g, '').length > 0);
    if (!matches) return res.status(401).json({ success: false, message: 'Phone number does not match this Patient ID.' });
    res.json({ success: true, patient });
  } catch (err) { res.status(500).json({ success: false, message: err.message }); }
});

app.post('/api/login', async (req, res) => {
  try {
    const cleanUsername = (req.body.username || '').trim().toUpperCase();
    const user = await User.findOne({ username: cleanUsername });
    if (!user || !(await bcrypt.compare((req.body.password || '').trim(), user.password))) return res.status(401).json({ success: false, message: 'Invalid User ID or Password' });
    let resolvedRole = user.role;
    if (cleanUsername.startsWith('PHARMASIST') || cleanUsername.startsWith('PHARMACIST')) resolvedRole = 'pharmacist';
    else if (cleanUsername.startsWith('RECEPTIONIST')) resolvedRole = 'receptionist';
    const isDoctor = cleanUsername.startsWith('DR') || resolvedRole === 'doctor';
    const isMasterController = (cleanUsername === 'DRFELIXJOELRAJ' || cleanUsername === 'ARULSAMUEL');
    const token = jwt.sign({ userId: user._id, username: user.username, role: resolvedRole, displayName: user.displayName, defaultRegNo: user.defaultRegNo, isDoctor, isMasterController }, JWT_SECRET, { expiresIn: '24h' });
    res.json({ success: true, token, userId: user._id, username: user.username, role: resolvedRole, displayName: user.displayName, defaultRegNo: user.defaultRegNo, isDoctor, isMasterController });
  } catch (err) { res.status(500).json({ success: false, message: err.message }); }
});

// STAFF & DOCTOR FINGERPRINT DIRECTORY ENDPOINTS
app.get('/api/staff-fingerprints', async (req, res) => {
  try {
    const staff = await User.find({}, '-password -passwordPlain').sort({ role: 1, displayName: 1 });
    res.json({ success: true, staff });
  } catch (err) { res.status(500).json({ success: false, message: err.message }); }
});

app.post('/api/staff-fingerprints', async (req, res) => {
  try {
    const cleanUsername = (req.body.username || '').trim().toUpperCase();
    const displayName = (req.body.displayName || '').trim().toUpperCase();
    const role = (req.body.role || 'staff').trim().toLowerCase();
    const department = (req.body.department || '').trim();
    const phone = (req.body.phone || '').trim();
    const defaultRegNo = (req.body.defaultRegNo || '').trim();
    const fingerprintId = (req.body.fingerprintId || '').trim();
    const passwordRaw = (req.body.password || 'AVS12345').trim();

    if (!cleanUsername || !displayName) {
      return res.status(400).json({ success: false, message: 'Employee Name and User ID are required.' });
    }
    if (await User.findOne({ username: cleanUsername })) {
      return res.status(400).json({ success: false, message: 'User ID already exists!' });
    }

    const newUser = await new User({
      username: cleanUsername,
      password: await bcrypt.hash(passwordRaw, 10),
      passwordPlain: passwordRaw,
      role,
      displayName,
      defaultRegNo,
      department,
      phone,
      fingerprintId,
      fingerprintRegisteredAt: fingerprintId ? new Date() : null,
      isMasterController: false
    }).save();

    await syncDoctorsAvailability();
    res.status(201).json({
      success: true,
      message: `${displayName} added to Staff & Fingerprint Directory!`,
      staff: {
        _id: newUser._id,
        username: newUser.username,
        displayName: newUser.displayName,
        role: newUser.role,
        department: newUser.department,
        phone: newUser.phone,
        defaultRegNo: newUser.defaultRegNo,
        fingerprintId: newUser.fingerprintId,
        fingerprintRegisteredAt: newUser.fingerprintRegisteredAt
      }
    });
  } catch (err) { res.status(400).json({ success: false, message: err.message }); }
});

app.put('/api/staff-fingerprints/:id', async (req, res) => {
  try {
    const updateDoc = {};
    if (req.body.displayName !== undefined && req.body.displayName.trim()) {
      updateDoc.displayName = req.body.displayName.trim().toUpperCase();
    }
    if (req.body.fingerprintId !== undefined) {
      updateDoc.fingerprintId = req.body.fingerprintId.trim();
      updateDoc.fingerprintRegisteredAt = updateDoc.fingerprintId ? new Date() : null;
    }
    if (req.body.department !== undefined) updateDoc.department = req.body.department.trim();
    if (req.body.phone !== undefined) updateDoc.phone = req.body.phone.trim();
    if (req.body.defaultRegNo !== undefined) updateDoc.defaultRegNo = req.body.defaultRegNo.trim();

    const updated = await User.findByIdAndUpdate(
      req.params.id,
      { $set: updateDoc },
      { new: true, select: '-password -passwordPlain' }
    );
    if (!updated) return res.status(404).json({ success: false, message: 'Employee not found.' });
    await syncDoctorsAvailability();
    res.json({ success: true, message: `Fingerprint & details saved for ${updated.displayName}!`, staff: updated });
  } catch (err) { res.status(400).json({ success: false, message: err.message }); }
});

// PHARMACY ENDPOINTS
const COMBO_TYPES = ['Tablet', 'Syrup', 'Gel', 'Cream'];

app.get('/api/pharmacy/drugs', async (req, res) => {
  try {
    const drugs = await PharmacyDrug.find({}).sort({ expiryDate: 1, name: 1 });
    res.json({ success: true, drugs });
  } catch (err) { res.status(500).json({ success: false, message: err.message }); }
});

app.post('/api/pharmacy/drugs', async (req, res) => {
  try {
    const { name, drugType, combinationName, batchNo, quantity, unitPrice, expiryDate } = req.body;
    const typeClean = (drugType || 'Tablet').trim();
    const comboClean = (combinationName || '').trim();
    if (COMBO_TYPES.includes(typeClean) && !comboClean) {
      return res.status(400).json({ success: false, message: 'Combination drug name is required for Tablet, Syrup, Gel, or Cream.' });
    }
    const drug = await new PharmacyDrug({
      name: (name || '').trim(),
      drugType: typeClean,
      combinationName: comboClean,
      batchNo: (batchNo || '').trim(),
      quantity: Math.max(0, parseInt(quantity, 10) || 0),
      unitPrice: Math.max(0, parseFloat(unitPrice) || 0),
      expiryDate: new Date(expiryDate),
      updatedAt: new Date()
    }).save();
    res.status(201).json({ success: true, drug });
  } catch (err) { res.status(400).json({ success: false, message: err.message }); }
});

app.put('/api/pharmacy/drugs/:id', async (req, res) => {
  try {
    const { name, drugType, combinationName, batchNo, quantity, unitPrice, expiryDate } = req.body;
    const updateDoc = { updatedAt: new Date() };
    if (name !== undefined) updateDoc.name = name.trim();
    if (drugType !== undefined) updateDoc.drugType = drugType.trim();
    if (combinationName !== undefined) updateDoc.combinationName = combinationName.trim();
    if (batchNo !== undefined) updateDoc.batchNo = batchNo.trim();
    if (quantity !== undefined) updateDoc.quantity = Math.max(0, parseInt(quantity, 10) || 0);
    if (unitPrice !== undefined) updateDoc.unitPrice = Math.max(0, parseFloat(unitPrice) || 0);
    if (expiryDate) updateDoc.expiryDate = new Date(expiryDate);

    if (updateDoc.drugType && COMBO_TYPES.includes(updateDoc.drugType) && !updateDoc.combinationName) {
      return res.status(400).json({ success: false, message: 'Combination drug name is required for Tablet, Syrup, Gel, or Cream.' });
    }

    const drug = await PharmacyDrug.findByIdAndUpdate(req.params.id, { $set: updateDoc }, { new: true });
    if (!drug) return res.status(404).json({ success: false, message: 'Drug not found' });
    res.json({ success: true, drug });
  } catch (err) { res.status(400).json({ success: false, message: err.message }); }
});

app.delete('/api/pharmacy/drugs/:id', async (req, res) => {
  try {
    await PharmacyDrug.findByIdAndDelete(req.params.id);
    res.json({ success: true });
  } catch (err) { res.status(400).json({ success: false, message: err.message }); }
});

app.get('/api/pharmacy/sales', async (req, res) => {
  try {
    const sales = await PharmacySale.find({}).sort({ createdAt: -1 }).limit(200);
    res.json({ success: true, sales });
  } catch (err) { res.status(500).json({ success: false, message: err.message }); }
});

app.post('/api/pharmacy/bill', async (req, res) => {
  try {
    const { patientId, drugId, quantity, discountPercent, paymentStatus, billedBy } = req.body;
    const qty = parseInt(quantity, 10) || 0;
    const disc = parseFloat(discountPercent) || 0;

    if (qty <= 0) return res.status(400).json({ success: false, message: 'Quantity must be greater than 0.' });
    if (disc < 0 || disc > 20) return res.status(400).json({ success: false, message: 'Discount must be between 0% and 20%.' });

    const [patient, drug] = await Promise.all([Patient.findById(patientId), PharmacyDrug.findById(drugId)]);
    if (!patient) return res.status(404).json({ success: false, message: 'Patient not found.' });
    if (!drug) return res.status(404).json({ success: false, message: 'Drug not found.' });
    if (drug.quantity < qty) return res.status(400).json({ success: false, message: `Insufficient stock. Only ${drug.quantity} pcs available.` });

    const subtotal = drug.unitPrice * qty;
    const finalAmount = subtotal - (subtotal * disc / 100);

    drug.quantity -= qty;
    drug.updatedAt = new Date();
    await drug.save();

    patient.billing.pharmacyFee = (parseFloat(patient.billing.pharmacyFee) || 0) + finalAmount;
    if (paymentStatus) patient.billing.pharmacyStatus = paymentStatus;
    await patient.save();

    const sale = await new PharmacySale({
      patientRef: patient._id,
      patientCode: patient.patientId,
      patientName: patient.name,
      drugName: drug.name,
      drugType: drug.drugType || 'Tablet',
      combinationName: drug.combinationName || '',
      quantity: qty,
      unitPrice: drug.unitPrice,
      subtotal,
      discountPercent: disc,
      finalAmount,
      paymentStatus: paymentStatus || 'Pending',
      billedBy: billedBy || 'PHARMASIST'
    }).save();

    res.status(201).json({ success: true, sale, patient });
  } catch (err) { res.status(400).json({ success: false, message: err.message }); }
});

// DOCTOR AVAILABILITY ENDPOINTS
app.get('/api/doctors-availability', async (req, res) => {
  try {
    await syncDoctorsAvailability();
    const doctors = await DoctorAvailability.find({}).sort({ displayName: 1 });
    res.json({ success: true, doctors });
  } catch (err) { res.status(500).json({ success: false, message: err.message }); }
});

app.put('/api/doctors-availability/:id', async (req, res) => {
  try {
    const { status, note, specialty } = req.body;
    const allowed = ['Available', 'In Consultation', 'On Break', 'Unavailable'];
    if (status && !allowed.includes(status)) return res.status(400).json({ success: false, message: 'Invalid availability status.' });
    const updateDoc = { updatedAt: new Date() };
    if (status) updateDoc.status = status;
    if (note !== undefined) updateDoc.note = note;
    if (specialty) updateDoc.specialty = specialty;
    const doctor = await DoctorAvailability.findByIdAndUpdate(req.params.id, { $set: updateDoc }, { new: true });
    if (!doctor) return res.status(404).json({ success: false, message: 'Doctor not found.' });
    res.json({ success: true, doctor });
  } catch (err) { res.status(400).json({ success: false, message: err.message }); }
});

// RECEPTIONIST NON-REDUCING PAYMENT & WAITING LIST ENDPOINTS
app.put('/api/patients/:id/receptionist-payment', async (req, res) => {
  try {
    const addAmount = parseFloat(req.body.addAmount) || 0;
    const registrationStatus = req.body.registrationStatus;
    if (addAmount < 0) return res.status(400).json({ success: false, message: 'Payment amount cannot be reduced.' });
    const p = await Patient.findById(req.params.id);
    if (!p) return res.status(404).json({ success: false, message: 'Patient not found.' });
    const prevFee = parseFloat(p.billing?.registrationFee) || 0;
    const nextFee = prevFee + addAmount;
    if (nextFee < prevFee) return res.status(400).json({ success: false, message: 'Payment amount cannot be reduced.' });
    p.billing.registrationFee = nextFee;
    if (registrationStatus) p.billing.registrationStatus = registrationStatus;
    await p.save();
    res.json({ success: true, data: p });
  } catch (err) { res.status(400).json({ success: false, message: err.message }); }
});

app.put('/api/patients/:id/waiting-status', async (req, res) => {
  try {
    const p = await Patient.findByIdAndUpdate(req.params.id, { $set: { waitingListStatus: req.body.waitingListStatus || 'Called' } }, { new: true });
    res.json({ success: true, data: p });
  } catch (err) { res.status(400).json({ success: false, error: err.message }); }
});

app.get('/api/users', async (req, res) => {
  try {
    const isMaster = ['DRFELIXJOELRAJ', 'ARULSAMUEL'].includes(req.headers['admin-username']);
    const users = isMaster ? await User.find({}).sort({ role: 1 }) : await User.find({}, '-password -passwordPlain -username').sort({ role: 1 });
    res.json({ success: true, users, isMaster });
  } catch (err) { res.status(500).json({ success: false, message: err.message }); }
});

app.post('/api/users', async (req, res) => {
  try {
    if (!['DRFELIXJOELRAJ', 'ARULSAMUEL'].includes(req.body.adminUsername)) return res.status(403).json({ success: false, message: 'Permission Denied: Master Controllers only.' });
    const cleanUsername = req.body.username.trim().toUpperCase();
    if (await User.findOne({ username: cleanUsername })) return res.status(400).json({ success: false, message: 'User ID already exists!' });
    let resolvedRole = req.body.role;
    if (cleanUsername.startsWith('PHARMASIST') || cleanUsername.startsWith('PHARMACIST')) resolvedRole = 'pharmacist';
    else if (cleanUsername.startsWith('RECEPTIONIST')) resolvedRole = 'receptionist';
    await new User({ username: cleanUsername, password: await bcrypt.hash(req.body.password.trim(), 10), passwordPlain: req.body.password.trim(), role: resolvedRole, displayName: req.body.displayName.trim().toUpperCase(), defaultRegNo: (req.body.defaultRegNo || '').trim(), isMasterController: false }).save();
    await syncDoctorsAvailability();
    res.status(201).json({ success: true, message: `Account created for ${req.body.displayName} (${resolvedRole.toUpperCase()})!` });
  } catch (err) { res.status(500).json({ success: false, message: err.message }); }
});

app.put('/api/users/:id', async (req, res) => {
  try {
    if (!['DRFELIXJOELRAJ', 'ARULSAMUEL'].includes(req.body.adminUsername)) return res.status(403).json({ success: false, message: 'Permission Denied: Master Controllers only.' });
    const u = {};
    if (req.body.displayName) u.displayName = req.body.displayName.trim().toUpperCase();
    if (req.body.defaultRegNo !== undefined) u.defaultRegNo = req.body.defaultRegNo.trim();
    if (req.body.role) u.role = req.body.role;
    if (req.body.newPassword && req.body.newPassword.trim()) { u.password = await bcrypt.hash(req.body.newPassword.trim(), 10); u.passwordPlain = req.body.newPassword.trim(); }
    const updated = await User.findByIdAndUpdate(req.params.id, { $set: u }, { new: true });
    await syncDoctorsAvailability();
    res.json({ success: true, message: `Updated credentials for ${updated.displayName}!`, user: updated });
  } catch (err) { res.status(500).json({ success: false, message: err.message }); }
});

app.delete('/api/users/:id', async (req, res) => {
  try {
    if (!['DRFELIXJOELRAJ', 'ARULSAMUEL'].includes(req.headers['admin-username'])) return res.status(403).json({ success: false, message: 'Permission Denied: Master Controllers only.' });
    const target = await User.findById(req.params.id);
    if (target && target.isMasterController) return res.status(400).json({ success: false, message: 'Supreme Master Controllers cannot be deleted!' });
    await User.findByIdAndDelete(req.params.id);
    res.json({ success: true, message: 'Account deleted successfully!' });
  } catch (err) { res.status(500).json({ success: false, message: err.message }); }
});

app.put('/api/patients/:id/edit-master', async (req, res) => {
  try {
    if (!['DRFELIXJOELRAJ', 'ARULSAMUEL'].includes(req.body.adminUsername)) return res.status(403).json({ success: false, message: 'Permission Denied: Master Controllers only.' });
    const { name, age, contact, doctorAssigned, chiefComplaint, symptomDurationDays } = req.body;
    const patient = await Patient.findByIdAndUpdate(req.params.id, { $set: { name, age, contact, doctorAssigned, chiefComplaint, symptomDurationDays } }, { new: true });
    res.json({ success: true, message: "Patient record updated successfully!", data: patient });
  } catch (err) { res.status(400).json({ success: false, error: err.message }); }
});

app.post('/api/patients', async (req, res) => {
  try {
    const prefix = (req.body.patientType === 'Out Patient') ? 'OP' : 'AD';
    const counter = await Counter.findOneAndUpdate({ id: prefix }, { $inc: { seq: 1 } }, { new: true, upsert: true });
    const patient = new Patient({ ...req.body, patientId: `${prefix}-${String(counter.seq).padStart(4, '0')}` });
    await patient.save();
    res.status(201).json({ success: true, data: patient });
  } catch (err) { res.status(400).json({ success: false, error: err.message }); }
});

app.get('/api/patients', async (req, res) => {
  try { res.json({ success: true, data: await Patient.find().sort({ createdAt: -1 }) }); }
  catch (err) { res.status(500).json({ success: false, error: err.message }); }
});

app.put('/api/patients/:id/doctor-billing', async (req, res) => {
  try {
    const p = await Patient.findById(req.params.id);
    p.diagnosis = req.body.diagnosis; p.prescription = req.body.prescription;
    p.billing.doctorFee = req.body.doctorFee; p.billing.doctorFeeStatus = req.body.doctorFeeStatus;
    await p.save(); res.json({ success: true, data: p });
  } catch (err) { res.status(400).json({ success: false, error: err.message }); }
});

app.put('/api/patients/:id/inpatient-billing', async (req, res) => {
  try {
    const p = await Patient.findById(req.params.id);
    p.billing.inpatientCharges = req.body.inpatientCharges; p.billing.inpatientStatus = req.body.inpatientStatus;
    await p.save(); res.json({ success: true, data: p });
  } catch (err) { res.status(400).json({ success: false, error: err.message }); }
});

app.put('/api/patients/:id/payment-status', async (req, res) => {
  try {
    const p = await Patient.findById(req.params.id); p.billing[req.body.field] = req.body.status;
    await p.save(); res.json({ success: true, data: p });
  } catch (err) { res.status(400).json({ success: false, error: err.message }); }
});

app.post('/api/patients/:id/lab-order', async (req, res) => {
  try {
    const p = await Patient.findById(req.params.id), cost = parseFloat(req.body.cost) || 0;
    p.labOrders.push({ testName: req.body.testName, cost, orderedBy: req.body.orderedBy, status: 'Pending' });
    p.billing.labTotalFee = (p.billing.labTotalFee || 0) + cost;
    await p.save(); res.json({ success: true, data: p });
  } catch (err) { res.status(400).json({ success: false, error: err.message }); }
});

app.put('/api/patients/:id/lab-result/:orderId', async (req, res) => {
  try {
    const p = await Patient.findById(req.params.id), o = p.labOrders.id(req.params.orderId);
    if (!o) return res.status(404).json({ success: false, message: 'Lab order not found' });
    o.resultNotes = req.body.resultNotes; o.attachedFile = req.body.attachedFile; o.attachedFileName = req.body.attachedFileName; o.completedBy = req.body.completedBy; o.status = 'Completed';
    await p.save(); res.json({ success: true, data: p });
  } catch (err) { res.status(400).json({ success: false, error: err.message }); }
});

app.post('/api/patients/:id/daily-update', async (req, res) => {
  try { const p = await Patient.findById(req.params.id); p.dailyUpdates.push(req.body); await p.save(); res.json({ success: true, data: p }); }
  catch (err) { res.status(400).json({ success: false, error: err.message }); }
});

app.post('/api/patients/:id/medication', async (req, res) => {
  try { const p = await Patient.findById(req.params.id); p.medicationAdministration.push(req.body); await p.save(); res.json({ success: true, data: p }); }
  catch (err) { res.status(400).json({ success: false, error: err.message }); }
});

app.post('/api/patients/:id/online-prescription', async (req, res) => {
  try {
    const p = await Patient.findById(req.params.id);
    p.onlinePrescriptions.push({ doctorName: req.body.doctorName, doctorRegNo: req.body.doctorRegNo, doctorDegree: req.body.doctorDegree, symptoms: req.body.symptoms, medicinesList: req.body.medicinesList });
    p.billing.onlineConsultFee = req.body.consultFee; p.billing.onlineConsultStatus = req.body.consultStatus;
    await p.save(); res.json({ success: true, data: p });
  } catch (err) { res.status(400).json({ success: false, error: err.message }); }
});

app.post('/api/patients/:id/discharge-summary', async (req, res) => {
  try { res.json({ success: true, data: await Patient.findByIdAndUpdate(req.params.id, { dischargeSummary: { ...req.body, dischargeDate: new Date() }, status: req.body.conditionAtDischarge || 'Discharged' }, { new: true }) }); }
  catch (err) { res.status(400).json({ success: false, error: err.message }); }
});

app.delete('/api/patients/:id', async (req, res) => {
  try { await Patient.findByIdAndDelete(req.params.id); res.json({ success: true, message: "Patient record deleted" }); }
  catch (err) { res.status(400).json({ success: false, error: err.message }); }
});

const PORT = process.env.PORT || 10000;
app.listen(PORT, () => console.log(`Server running on port ${PORT}`));
