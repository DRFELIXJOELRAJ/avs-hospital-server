const express = require('express');
const router = express.Router();

let patientDatabase = [];

// REGISTER PATIENT
router.post('/register-patient', (req, res) => {
  const { name, age, gender, phone, bloodGroup, emergencyContact } = req.body;

  if (!name || !phone) {
    return res.status(400).json({ error: "Patient Name and Phone Number are required." });
  }

  const newPatient = {
    patientId: `AVS-${Date.now().toString().slice(-5)}`,
    name, age, gender, phone, bloodGroup, emergencyContact,
    registeredAt: new Date().toISOString(),
    vitals: null,
    status: 'Waiting for Nurse Vitals'
  };

  patientDatabase.push(newPatient);
  res.status(201).json({ message: "Patient registered successfully at AVS HOSPITALS", patient: newPatient });
});

// RECORD VITALS
router.post('/record-vitals', (req, res) => {
  const { patientId, bp, heartRate, temp, spo2, chiefComplaint } = req.body;
  const patient = patientDatabase.find(p => p.patientId === patientId);

  if (!patient) {
    return res.status(404).json({ error: "Patient ID not found in AVS database." });
  }

  patient.vitals = { bp, heartRate, temp, spo2, chiefComplaint, recordedAt: new Date().toISOString() };
  patient.status = 'Ready for Doctor Consultation';

  res.json({ message: "Vitals recorded by Nurse team.", patient });
});

// GET QUEUE
router.get('/queue', (req, res) => {
  res.json({ count: patientDatabase.length, queue: patientDatabase });
});

module.exports = router;