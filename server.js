const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');

const app = express();
app.use(express.json());
app.use(cors());

app.use(express.static('.'));

const MONGO_URI = "mongodb+srv://vafelixjoelraj_db_user:Afelix%402001@cluster0.y4n4qf6.mongodb.net/avs_hospital?retryWrites=true&w=majority&appName=Cluster0";

mongoose.connect(MONGO_URI)
  .then(() => console.log('Successfully connected to MongoDB Atlas!'))
  .catch((err) => console.error('MongoDB connection error:', err));

// Patient Schema with Vitals, Height, Weight, BMI & Symptom Duration
const patientSchema = new mongoose.Schema({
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
  status: { type: String, default: 'Admitted' },
  createdAt: { type: Date, default: Date.now }
});

const Patient = mongoose.model('Patient', patientSchema);

app.get('/', (req, res) => {
  res.sendFile(__dirname + '/index.html');
});

// Create patient record
app.post('/api/patients', async (req, res) => {
  try {
    const patient = new Patient(req.body);
    await patient.save();
    res.status(201).json({ success: true, data: patient });
  } catch (error) {
    res.status(400).json({ success: false, error: error.message });
  }
});

// Get all patients
app.get('/api/patients', async (req, res) => {
  try {
    const patients = await Patient.find().sort({ createdAt: -1 });
    res.json({ success: true, data: patients });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

// Update medical notes & prescription (Doctor Console)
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

// Update status (Discharge)
app.put('/api/patients/:id/status', async (req, res) => {
  try {
    const patient = await Patient.findByIdAndUpdate(
      req.params.id, 
      { status: req.body.status }, 
      { new: true }
    );
    res.json({ success: true, data: patient });
  } catch (error) {
    res.status(400).json({ success: false, error: error.message });
  }
});

// Delete record (Admin)
app.delete('/api/patients/:id', async (req, res) => {
  try {
    await Patient.findByIdAndDelete(req.params.id);
    res.json({ success: true, message: "Patient record deleted" });
  } catch (error) {
    res.status(400).json({ success: false, error: error.message });
  }
});

const PORT = process.env.PORT || 5000;
app.listen(PORT, () => console.log(`Server running on port ${PORT}`));