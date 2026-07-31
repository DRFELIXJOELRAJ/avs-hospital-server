const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');

const app = express();
app.use(express.json());
app.use(cors());

app.use(express.static('.'));

// MongoDB Atlas URI with updated password (Dr.felixjoelraj@221001)
const MONGO_URI = "mongodb+srv://vafelixjoelraj_db_user:Dr.felixjoelraj%40221001@cluster0.y4n4qf6.mongodb.net/avs_hospital?retryWrites=true&w=majority&appName=Cluster0";

mongoose.connect(MONGO_URI)
  .then(() => console.log('Successfully connected to MongoDB Atlas!'))
  .catch((err) => console.error('MongoDB connection error:', err));

// Counter Schema for ID generation (OP-XXXX and AD-XXXX)
const counterSchema = new mongoose.Schema({
  id: { type: String, required: true },
  seq: { type: Number, default: 0 }
});
const Counter = mongoose.model('Counter', counterSchema);

// Full Patient Schema
const patientSchema = new mongoose.Schema({
  patientId: { type: String, unique: true },
  patientType: String, // 'Out Patient' or 'Admission'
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
  
  // Inpatient Care Tracking (AD- Patients)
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

  // Online Tele-Prescription Array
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

// Register New Patient with Auto-Increment Prefix ID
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

// Fetch All Patients
app.get('/api/patients', async (req, res) => {
  try {
    const patients = await Patient.find().sort({ createdAt: -1 });
    res.json({ success: true, data: patients });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

// Daily Update Logging (Admitted Inpatient)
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

// Medication Administration Logging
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

// Create Online Prescription
app.post('/api/patients/:id/online-prescription', async (req, res) => {
  try {
    const patient = await Patient.findById(req.params.id);
    patient.onlinePrescriptions.push(req.body);
    await patient.save();
    res.json({ success: true, data: patient });
  } catch (error) {
    res.status(400).json({ success: false, error: error.message });
  }
});

// Generate Discharge Summary & Mark Discharged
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

// Doctor Console Update
app.put('/api/patients/:id/medical', async (req, res) => {
  try {
    const { diagnosis, prescription } = req.body;
    const patient = await Patient.findByIdAndUpdate(
      req.params.id, 
      { diagnosis, prescription }, 
      { new: true }
    );
    res.json({ success: true, data: patient });
  } catch (error) {
    res.status(400).json({ success: false, error: error.message });
  }
});

// Admin Delete Record
app.delete('/api/patients/:id', async (req, res) => {
  try {
    await Patient.findByIdAndDelete(req.params.id);
    res.json({ success: true, message: "Patient record deleted" });
  } catch (error) {
    res.status(400).json({ success: false, error: error.message });
  }
});

// Render Environment Port Handling (Supports Render port 10000)
const PORT = process.env.PORT || 10000;
app.listen(PORT, () => console.log(`Server running on port ${PORT}`));