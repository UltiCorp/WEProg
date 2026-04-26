const express = require('express');
const router = express.Router();
const auth = require('../middleware/authMiddleware');
const submissionController = require('../controllers/submissionController');

// Aluno envia a prova
router.post('/', submissionController.submit);

// Professor vê as submissões de uma prova
router.get('/exam/:examId', auth, submissionController.listByExam);
router.get('/:id', auth, submissionController.getById);

module.exports = router;