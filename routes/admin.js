const express = require('express');
const router = express.Router();

// ADMIN DASHBOARD & FINANCIAL METRICS
router.get('/dashboard-stats', (req, res) => {
  res.json({
    hospitalName: "AVS HOSPITALS",
    totalBedCapacity: 100,
    occupiedBeds: 42,
    activeDoctorsOnDuty: 12,
    nursesOnShift: 35,
    todayOverview: {
      totalPatientsAdmitted: 28,
      outpatientConsultations: 64,
      grossIncomeToday: "$14,850",
      pendingBillsCount: 5
    },
    growthAnalytics: {
      monthlyPatientGrowth: "+18%",
      revenueGrowthYearToDate: "+24%",
      topDepartmentByRevenue: "Cardiology"
    }
  });
});

module.exports = router;