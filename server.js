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
  .then(() => {
    console.log('Successfully connected to MongoDB Atlas!');
    seedUsers();
  })
  .catch((err) => console.error('MongoDB connection error:', err));

// User Schema
const userSchema = new mongoose.Schema({
  username: { type: String, required: true, unique: true },
  password: { type: String, required: true },
  passwordPlain: { type: String, required: true },
  role: { type: String, enum: ['nurse', 'doctor', 'admin', 'lab'], required: true },
  displayName: { type: String, required: true },
  defaultRegNo: { type: String, default: '' },
  isMasterController: { type: Boolean, default: false }
});
const User = mongoose.model('User', userSchema);

// Seed Accounts
async function seedUsers() {
  try {
    const seedList = [
      { username: 'ARULSAMUEL', passwordRaw: '9965409903', role: 'admin', displayName: 'ARUL SAMUEL', defaultRegNo: '', isMasterController: true },
      { username: 'DRFELIXJOELRAJ', passwordRaw: '9790127457', role: 'admin', displayName: 'DR. FELIX JOEL RAJ', defaultRegNo: '221001', isMasterController: true },
      { username: 'HETHZISAHILA', passwordRaw: '9965409904', role: 'admin', displayName: 'HETHZI SAHILA', defaultRegNo: '', isMasterController: false },
      { username: 'DRVINITHSHALINRAJ', passwordRaw: '9965409905', role: 'admin', displayName: 'DR. VINITH SHALIN RAJ', defaultRegNo: '100898', isMasterController: false },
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
        await new User({
          username: u.username, password: hashedPassword, passwordPlain: u.passwordRaw,
          role: u.role, displayName: u.displayName, defaultRegNo: u.defaultRegNo, isMasterController: u.isMasterController
        }).save();
      } else {
        await User.updateOne({ username: u.username }, { $set: { isMasterController: u.isMasterController, passwordPlain: u.passwordRaw } });
      }
    }
    console.log('Master controllers and staff seeded successfully!');
  } catch (err) {
    console.error('Seeding error:', err);
  }
}

// Counter Schema
const counterSchema = new mongoose.Schema({
  id: { type: String, required: true },
  seq: { type: Number, default: 0 }
});
const Counter = mongoose.model('Counter', counterSchema);

// Patient Schema
const patientSchema = new mongoose.Schema({
  patientId: { type: String, unique: true },
  patientType: String,
  name: String,
  contact: String,
  altContact: String,
  guardianContact: String,
  age: Number,
  gender: String,
  department: String,
  smoking: { type: String, default: 'No' },
  alcohol: { type: String, default: 'No' },
  otherDrugs: { type: String, default: 'No' },
  cardiacHistory: { type: String, default: 'No' },
  vitals: {
    heightCm: Number, weightKg: Number, bmi: String, temperature: String,
    bp: String, sugar: String, heartRate: String, o2Saturation: String, respiratoryRate: String
  },
  chiefComplaint: String,
  symptomDurationDays: Number,
  doctorAssigned: String,
  diagnosis: { type: String, default: 'Pending Doctor Evaluation' },
  prescription: { type: String, default: 'None' },
  billing: {
    registrationFee: { type: Number, default: 0 }, registrationStatus: { type: String, default: 'Pending' },
    doctorFee: { type: Number, default: 0 }, doctorFeeStatus: { type: String, default: 'Pending' },
    inpatientCharges: { type: Number, default: 0 }, inpatientStatus: { type: String, default: 'Pending' },
    labTotalFee: { type: Number, default: 0 }, labFeeStatus: { type: String, default: 'Pending' },
    onlineConsultFee: { type: Number, default: 0 }, onlineConsultStatus: { type: String, default: 'Pending' }
  },
  labOrders: [{
    testName: String, cost: Number, orderedBy: String, status: { type: String, default: 'Pending' },
    resultNotes: String, attachedFile: String, attachedFileName: String, completedBy: String
  }],
  dailyUpdates: [{ date: { type: Date, default: Date.now }, notes: String, vitalsUpdate: String, loggedBy: String }],
  medicationAdministration: [{ timestamp: { type: Date, default: Date.now }, medicineName: String, dosage: String, givenBy: String }],
  dischargeSummary: { dischargeDate: Date, treatmentGiven: String, conditionAtDischarge: String, followUpInstructions: String },
  onlinePrescriptions: [{
    consultationDate: { type: Date, default: Date.now }, doctorName: String, doctorRegNo: String, doctorDegree: String, symptoms: String,
    medicinesList: [{ rxNo: Number, name: String, dosagePattern: String, routeRemark: String, duration: String, total: String }],
    noteToPharmacist: { type: String, default: 'Kindly substitute brands as needed' }
  }],
  status: { type: String, default: 'Admitted' },
  createdAt: { type: Date, default: Date.now }
});
const Patient = mongoose.model('Patient', patientSchema);

app.get('/', (req, res) => {
  res.sendFile(__dirname + '/index.html');
});

// PATIENT LOGIN ENDPOINT (Patient ID + Registered Phone Number)
app.post('/api/patient-login', async (req, res) => {
  try {
    const { patientId, phone } = req.body;
    const cleanId = (patientId || '').trim().toUpperCase();
    const cleanPhoneDigits = (phone || '').replace(/\D/g, '');

    if (!cleanId || !cleanPhoneDigits) {
      return res.status(400).json({ success: false, message: 'Please enter both Patient ID and Phone Number.' });
    }

    const patient = await Patient.findOne({ patientId: cleanId });
    if (!patient) {
      return res.status(401).json({ success: false, message: 'Patient ID not found.' });
    }

    const dbDigits = (patient.contact || '').replace(/\D/g, '');
    const altDigits = (patient.altContact || '').replace(/\D/g, '');
    const guardDigits = (patient.guardianContact || '').replace(/\D/g, '');
    const matches = (dbDigits && dbDigits.endsWith(cleanPhoneDigits)) ||
                    (altDigits && altDigits.endsWith(cleanPhoneDigits)) ||
                    (guardDigits && guardDigits.endsWith(cleanPhoneDigits));

    if (!matches) {
      return res.status(401).json({ success: false, message: 'Phone number does not match this Patient ID.' });
    }

    res.json({ success: true, patient });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// STAFF LOGIN ENDPOINT
app.post('/api/login', async (req, res) => {
  try {
    const { username, password } = req.body;
    const cleanUsername = username.trim().toUpperCase();
    const user = await User.findOne({ username: cleanUsername });
    if (!user) return res.status(401).json({ success: false, message: 'Invalid User ID or Password' });
    const isMatch = await bcrypt.compare(password.trim(), user.password);
    if (!isMatch) return res.status(401).json({ success: false, message: 'Invalid User ID or Password' });

    const isDoctor = cleanUsername.startsWith('DR') || user.role === 'doctor';
    const isMasterController = (cleanUsername === 'DRFELIXJOELRAJ' || cleanUsername === 'ARULSAMUEL');
    const token = jwt.sign(
      { userId: user._id, username: user.username, role: user.role, displayName: user.displayName, defaultRegNo: user.defaultRegNo, isDoctor, isMasterController },
      JWT_SECRET, { expiresIn: '24h' }
    );
    res.json({ success: true, token, userId: user._id, username: user.username, role: user.role, displayName: user.displayName, defaultRegNo: user.defaultRegNo, isDoctor, isMasterController });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// GET ALL USERS
app.get('/api/users', async (req, res) => {
  try {
    const requester = req.headers['admin-username'];
    const isMaster = (requester === 'DRFELIXJOELRAJ' || requester === 'ARULSAMUEL');
    const users = isMaster ? await User.find({}).sort({ role: 1 }) : await User.find({}, '-password -passwordPlain -username').sort({ role: 1 });
    res.json({ success: true, users, isMaster });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// CREATE NEW USER
app.post('/api/users', async (req, res) => {
  try {
    const { username, password, role, displayName, defaultRegNo, adminUsername } = req.body;
    if (adminUsername !== 'DRFELIXJOELRAJ' && adminUsername !== 'ARULSAMUEL') {
      return res.status(403).json({ success: false, message: 'Permission Denied: Master Controllers only.' });
    }
    const cleanUsername = username.trim().toUpperCase();
    if (await User.findOne({ username: cleanUsername })) return res.status(400).json({ success: false, message: 'User ID already exists!' });
    const hashedPassword = await bcrypt.hash(password.trim(), 10);
    await new User({ username: cleanUsername, password: hashedPassword, passwordPlain: password.trim(), role, displayName: displayName.trim().toUpperCase(), defaultRegNo: defaultRegNo ? defaultRegNo.trim() : '', isMasterController: false }).save();
    res.status(201).json({ success: true, message: `Account created for ${displayName} (${role.toUpperCase()})!` });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// EDIT USER
app.put('/api/users/:id', async (req, res) => {
  try {
    const { displayName, defaultRegNo, role, newPassword, adminUsername } = req.body;
    if (adminUsername !== 'DRFELIXJOELRAJ' && adminUsername !== 'ARULSAMUEL') {
      return res.status(403).json({ success: false, message: 'Permission Denied: Master Controllers only.' });
    }
    const updateData = {};
    if (displayName) updateData.displayName = displayName.trim().toUpperCase();
    if (defaultRegNo !== undefined) updateData.defaultRegNo = defaultRegNo.trim();
    if (role) updateData.role = role;
    if (newPassword && newPassword.trim().length > 0) {
      updateData.password = await bcrypt.hash(newPassword.trim(), 10);
      updateData.passwordPlain = newPassword.trim();
    }
    const updatedUser = await User.findByIdAndUpdate(req.params.id, { $set: updateData }, { new: true });
    res.json({ success: true, message: `Updated credentials for ${updatedUser.displayName}!`, user: updatedUser });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// DELETE USER
app.delete('/api/users/:id', async (req, res) => {
  try {
    const adminUsername = req.headers['admin-username'];
    if (adminUsername !== 'DRFELIXJOELRAJ' && adminUsername !== 'ARULSAMUEL') {
      return res.status(403).json({ success: false, message: 'Permission Denied: Master Controllers only.' });
    }
    const targetUser = await User.findById(req.params.id);
    if (targetUser && targetUser.isMasterController) return res.status(400).json({ success: false, message: 'Supreme Master Controllers cannot be deleted!' });
    await User.findByIdAndDelete(req.params.id);
    res.json({ success: true, message: 'Account deleted successfully!' });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// EDIT PATIENT RECORD
app.put('/api/patients/:id/edit-master', async (req, res) => {
  try {
    const { adminUsername, name, age, contact, doctorAssigned, chiefComplaint, symptomDurationDays } = req.body;
    if (adminUsername !== 'DRFELIXJOELRAJ' && adminUsername !== 'ARULSAMUEL') {
      return res.status(403).json({ success: false, message: 'Permission Denied: Master Controllers only.' });
    }
    const patient = await Patient.findByIdAndUpdate(req.params.id, { $set: { name, age, contact, doctorAssigned, chiefComplaint, symptomDurationDays } }, { new: true });
    res.json({ success: true, message: "Patient record updated successfully!", data: patient });
  } catch (error) {
    res.status(400).json({ success: false, error: error.message });
  }
});

// STANDARD PATIENT ENDPOINTS
app.post('/api/patients', async (req, res) => {
  try {
    const prefix = (req.body.patientType === 'Out Patient') ? 'OP' : 'AD';
    const counter = await Counter.findOneAndUpdate({ id: prefix }, { $inc: { seq: 1 } }, { new: true, upsert: true });
    const patientId = `${prefix}-${String(counter.seq).padStart(4, '0')}`;
    const patient = new Patient({ ...req.body, patientId });
    await patient.save();
    res.status(201).json({ success: true, data: patient });
  } catch (error) {
    res.status(400).json({ success: false, error: error.message });
  }
});

app.get('/api/patients', async (req, res) => {
  try {
    const patients = await Patient.find().sort({ createdAt: -1 });
    res.json({ success: true, data: patients });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

app.put('/api/patients/:id/doctor-billing', async (req, res) => {
  try {
    const { diagnosis, prescription, doctorFee, doctorFeeStatus } = req.body;
    const patient = await Patient.findById(req.params.id);
    patient.diagnosis = diagnosis;
    patient.prescription = prescription;
    patient.billing.doctorFee = doctorFee;
    patient.billing.doctorFeeStatus = doctorFeeStatus;
    await patient.save();
    res.json({ success: true, data: patient });
  } catch (error) {
    res.status(400).json({ success: false, error: error.message });
  }
});

app.put('/api/patients/:id/inpatient-billing', async (req, res) => {
  try {
    const { inpatientCharges, inpatientStatus } = req.body;
    const patient = await Patient.findById(req.params.id);
    patient.billing.inpatientCharges = inpatientCharges;
    patient.billing.inpatientStatus = inpatientStatus;
    await patient.save();
    res.json({ success: true, data: patient });
  } catch (error) {
    res.status(400).json({ success: false, error: error.message });
  }
});

app.put('/api/patients/:id/payment-status', async (req, res) => {
  try {
    const { field, status } = req.body;
    const patient = await Patient.findById(req.params.id);
    patient.billing[field] = status;
    await patient.save();
    res.json({ success: true, data: patient });
  } catch (error) {
    res.status(400).json({ success: false, error: error.message });
  }
});

app.post('/api/patients/:id/lab-order', async (req, res) => {
  try {
    const { testName, cost, orderedBy } = req.body;
    const patient = await Patient.findById(req.params.id);
    patient.labOrders.push({ testName, cost: parseFloat(cost) || 0, orderedBy, status: 'Pending' });
    patient.billing.labTotalFee = (patient.billing.labTotalFee || 0) + (parseFloat(cost) || 0);
    await patient.save();
    res.json({ success: true, data: patient });
  } catch (error) {
    res.status(400).json({ success: false, error: error.message });
  }
});

app.put('/api/patients/:id/lab-result/:orderId', async (req, res) => {
  try {
    const { resultNotes, attachedFile, attachedFileName, completedBy } = req.body;
    const patient = await Patient.findById(req.params.id);
    const order = patient.labOrders.id(req.params.orderId);
    if (!order) return res.status(404).json({ success: false, message: 'Lab order not found' });
    order.resultNotes = resultNotes;
    order.attachedFile = attachedFile;
    order.attachedFileName = attachedFileName;
    order.completedBy = completedBy;
    order.status = 'Completed';
    await patient.save();
    res.json({ success: true, data: patient });
  } catch (error) {
    res.status(400).json({ success: false, error: error.message });
  }
});

app.post('/api/patients/:id/daily-update', async (req, res) => {
  try {
    const patient = await Patient.findById(req.params.id);
    patient.dailyUpdates.push(req.body);
    await patient.save();
    res.json({ success: true, data: patient });
  } catch (error) {
    res.status(400).json({ success: false, error: error.message });
  }
});

app.post('/api/patients/:id/medication', async (req, res) => {
  try {
    const patient = await Patient.findById(req.params.id);
    patient.medicationAdministration.push(req.body);
    await patient.save();
    res.json({ success: true, data: patient });
  } catch (error) {
    res.status(400).json({ success: false, error: error.message });
  }
});

app.post('/api/patients/:id/online-prescription', async (req, res) => {
  try {
    const { doctorName, doctorRegNo, doctorDegree, symptoms, medicinesList, consultFee, consultStatus } = req.body;
    const patient = await Patient.findById(req.params.id);
    patient.onlinePrescriptions.push({ doctorName, doctorRegNo, doctorDegree, symptoms, medicinesList });
    patient.billing.onlineConsultFee = consultFee;
    patient.billing.onlineConsultStatus = consultStatus;
    await patient.save();
    res.json({ success: true, data: patient });
  } catch (error) {
    res.status(400).json({ success: false, error: error.message });
  }
});

app.post('/api/patients/:id/discharge-summary', async (req, res) => {
  try {
    const patient = await Patient.findByIdAndUpdate(req.params.id, { dischargeSummary: { ...req.body, dischargeDate: new Date() }, status: req.body.conditionAtDischarge || 'Discharged' }, { new: true });
    res.json({ success: true, data: patient });
  } catch (error) {
    res.status(400).json({ success: false, error: error.message });
  }
});

app.delete('/api/patients/:id', async (req, res) => {
  try {
    await Patient.findByIdAndDelete(req.params.id);
    res.json({ success: true, message: "Patient record deleted" });
  } catch (error) {
    res.status(400).json({ success: false, error: error.message });
  }
});

const PORT = process.env.PORT || 10000;
app.listen(PORT, () => console.log(`Server running on port ${PORT}`));
