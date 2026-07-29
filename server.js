const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');

const app = express();
app.use(express.json());
app.use(cors());

// Enable serving static files (index.html, CSS, JS) from the root folder
app.use(express.static('.'));

// Your MongoDB Atlas Connection String
const MONGO_URI = "mongodb+srv://vafelixjoelraj_db_user:Afelix%402001@cluster0.y4n4qf6.mongodb.net/avs_hospital?retryWrites=true&w=majority&appName=Cluster0";

mongoose.connect(MONGO_URI)
  .then(() => console.log('Successfully connected to MongoDB Atlas!'))
  .catch((err) => console.error('MongoDB connection error:', err));

// Patient Schema & Model
const patientSchema = new mongoose.Schema({
  name: String,
  age: Number,
  gender: String,
  contact: String,
  department: String,
  doctorAssigned: String,
  status: { type: String, default: 'Admitted' },
  createdAt: { type: Date, default: Date.now }
});

const Patient = mongoose.model('Patient', patientSchema);

// API Routes
app.get('/', (req, res) => {
  res.sendFile(__dirname + '/index.html');
});

// Create new patient record
app.post('/api/patients', async (req, res) => {
  try {
    const patient = new Patient(req.body);
    await patient.save();
    res.status(201).json({ success: true, data: patient });
  } catch (error) {
    res.status(400).json({ success: false, error: error.message });
  }
});

// Get all patient records
app.get('/api/patients', async (req, res) => {
  try {
    const patients = await Patient.find().sort({ createdAt: -1 });
    res.json({ success: true, data: patients });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

const PORT = process.env.PORT || 5000;
app.listen(PORT, () => console.log(`Server running on port ${PORT}`));