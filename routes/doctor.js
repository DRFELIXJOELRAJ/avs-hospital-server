const express = require('express');
const router = express.Router();

let medicalRecords = [];

// CONSULTATION & PRESCRIPTION
router.post('/add-consultation', (req, res) => {
  const { patientId, doctorName, diagnosis, medicines, labTestsRequested, nursingNotes } = req.body;

  if (!patientId || !diagnosis) {
    return res.status(400).json({ error: "Patient ID and Diagnosis are required." });
  }

  const consultationEntry = {
    consultationId: `CONS-${Date.now().toString().slice(-4)}`,
    patientId, doctorName, diagnosis, medicines, labTestsRequested, nursingNotes,
    timestamp: new Date().toISOString()
  };

  medicalRecords.push(consultationEntry);

  res.status(201).json({ message: "Consultation saved to AVS HOSPITALS EHR.", consultation: consultationEntry });
});

module.exports = router;