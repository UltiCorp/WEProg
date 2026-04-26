const express = require('express');
const router = express.Router();
const auth = require('../middleware/authMiddleware');
const behaviorController = require('../controllers/behaviorController');

// Aluno envia eventos de comportamento
router.post('/log', behaviorController.log);

// Professor consulta comportamento por sessão ou por prova
router.get('/session/:sessionId', auth, behaviorController.getBySession);
router.get('/exam/:examId', auth, behaviorController.getByExam);

module.exports = router;