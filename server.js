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
    seedInitialUsers();
  })
  .catch((err) => console.error('MongoDB connection error:', err));

// User Schema for Authentication
const userSchema = new mongoose.Schema({
  username: { type: String, required: true, unique: true },
  password: { type: String, required: true },
  role: { type: String, enum: ['nurse', 'doctor', 'admin'], required: true },
  name: { type: String, required: true }
});
const User = mongoose.model('User', userSchema);

// Seed Default System Accounts
async function seedInitialUsers() {
  try {
    const count = await User.countDocuments();
    if (count === 0) {
      const defaultUsers = [
        { username: 'admin', password: await bcrypt.hash('admin123', 10), role: 'admin', name: 'System Admin' },
        { username: 'doctor', password: await bcrypt.hash('doc123', 10), role: 'doctor', name: 'DR. FELIX JOEL RAJ' },
        { username: 'nurse', password: await bcrypt.hash('nurse123', 10), role: 'nurse', name: 'Nurse Station' }
      ];
      await User.insertMany(defaultUsers);
      console.log('Default accounts created (admin/admin123, doctor/doc123, nurse/nurse123)');
    }
  } catch (err) {
    console.error('User seeding error:', err);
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
  age: Number,
  gender: String,
  department: String,
  smoking: { type: String, default: 'No' },
  alcohol: { type: String, default: 'No' },
  otherDrugs: { type: String, default: 'No' },
  cardiacHistory: { type: String, default: 'No' },
  pulmonaryHistory: { type: String, default: 'No' },
  cancerHistory: { type: String, default: 'No' },
  surgeryHistory: { type: String, default: 'No' },
  vitals: {
    heightCm: Number,
    weightKg: Number,
    bmi: String,
    temperature: String,
    bp: String,
    sugar: String,
    heartRate: String,
    o2Saturation: String,
    respiratoryRate: String
  },
  chiefComplaint: String,
  symptomDurationDays: Number,
  doctorAssigned: String,
  diagnosis: { type: String, default: 'Pending Doctor Evaluation' },
  prescription: { type: String, default: 'None' },
  
  billing: {
    registrationFee: { type: Number, default: 0 },
    registrationStatus: { type: String, default: 'Pending' },
    doctorFee: { type: Number, default: 0 },
    doctorFeeStatus: { type: String, default: 'Pending' },
    inpatientCharges: { type: Number, default: 0 },
    inpatientStatus: { type: String, default: 'Pending' },
    onlineConsultFee: { type: Number, default: 0 },
    onlineConsultStatus: { type: String, default: 'Pending' }
  },

  dailyUpdates: [{
    date: { type: Date, default: Date.now },
    notes: String,
    vitalsUpdate: String,
    loggedBy: String
  }],
  medicationAdministration: [{
    timestamp: { type: Date, default: Date.now },
    medicineName: String,
    dosage: String,
    givenBy: String
  }],
  dischargeSummary: {
    dischargeDate: Date,
    treatmentGiven: String,
    conditionAtDischarge: String,
    followUpInstructions: String
  },

  onlinePrescriptions: [{
    consultationDate: { type: Date, default: Date.now },
    doctorName: String,
    doctorDegree: String,
    symptoms: String,
    medicinesList: [{
      rxNo: Number,
      name: String,
      dosagePattern: String,
      routeRemark: String,
      duration: String,
      total: String
    }],
    noteToPharmacist: { type: String, default: 'Kindly substitute brands as needed' }
  }],

  status: { type: String, default: 'Admitted' },
  createdAt: { type: Date, default: Date.now }
});

const Patient = mongoose.model('Patient', patientSchema);

app.get('/', (req, res) => {
  res.sendFile(__dirname + '/index.html');
});

// LOGIN ENDPOINT
app.post('/api/login', async (req, res) => {
  try {
    const { username, password } = req.body;
    const user = await User.findOne({ username });
    if (!user) {
      return res.status(401).json({ success: false, message: 'Invalid username or password' });
    }

    const isMatch = await bcrypt.compare(password, user.password);
    if (!isMatch) {
      return res.status(401).json({ success: false, message: 'Invalid username or password' });
    }

    const token = jwt.sign({ userId: user._id, role: user.role, name: user.name }, JWT_SECRET, { expiresIn: '12h' });
    res.json({ success: true, token, role: user.role, name: user.name });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// PATIENT ROUTES
app.post('/api/patients', async (req, res) => {
  try {
    const { patientType } = req.body;
    const prefix = (patientType === 'Out Patient') ? 'OP' : 'AD';

    const counter = await Counter.findOneAndUpdate(
      { id: prefix },
      { $inc: { seq: 1 } },
      { new: true, upsert: true }
    );

    const formattedNum = String(counter.seq).padStart(4, '0');
    const patientId = `${prefix}-${formattedNum}`;

    const patientData = { ...req.body, patientId };
    const patient = new Patient(patientData);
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
    const { doctorName, doctorDegree, symptoms, medicinesList, consultFee, consultStatus } = req.body;
    const patient = await Patient.findById(req.params.id);
    
    patient.onlinePrescriptions.push({ doctorName, doctorDegree, symptoms, medicinesList });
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
    const patient = await Patient.findByIdAndUpdate(
      req.params.id,
      {
        dischargeSummary: { ...req.body, dischargeDate: new Date() },
        status: 'Discharged'
      },
      { new: true }
    );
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