const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const path = require('path'); // Handles file paths on your computer

const app = express();
const PORT = process.env.PORT || 5000;

// Security & Middleware
app.use(helmet({ contentSecurityPolicy: false })); // Allows loading UI scripts
app.use(cors());
app.use(express.json());

// Load Portal Routes
const receptionRoutes = require('./routes/reception');
const doctorRoutes = require('./routes/doctor');
const adminRoutes = require('./routes/admin');

// Assign API Endpoints
app.use('/api/reception', receptionRoutes);
app.use('/api/doctor', doctorRoutes);
app.use('/api/admin', adminRoutes);

// THIS IS THE UPDATED PART:
// When you visit http://localhost:5000, send the index.html website file!
app.get('/', (req, res) => {
  res.sendFile(path.join(__dirname, 'index.html'));
});

// Start Server Listener
app.listen(PORT, () => {
  console.log(`AVS HOSPITALS Server running safely on http://localhost:${PORT}`);
});