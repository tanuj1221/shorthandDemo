const express = require('express');
const router = express.Router();
const isAuthenticated = require('../middleware/isAuthenticated');
const isAuthenticatedInsti = require('../middleware/isAunthenticatedInstitute');
const studentResults = require('../controllers/studentResults');

// Desktop app (student login)
router.post('/student-results', isAuthenticated, studentResults.saveResult);
router.get('/student-results', isAuthenticated, studentResults.getMyResults);

// Institute panel
router.get('/student-progress', isAuthenticatedInsti, studentResults.getInstituteProgress);
router.get('/student-progress/students', isAuthenticatedInsti, studentResults.getInstituteStudents);
router.get('/student-progress/student/:studentId', isAuthenticatedInsti, studentResults.getInstituteStudentDetail);

module.exports = router;
