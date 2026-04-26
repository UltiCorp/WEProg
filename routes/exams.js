const express = require('express');
const router = express.Router();
const auth = require('../middleware/authMiddleware');
const examController = require('../controllers/examController');

router.post('/', auth, examController.create);
router.get('/', auth, examController.listByProfessor);
router.get('/:id', auth, examController.getById);
router.put('/:id', auth, examController.update);
router.delete('/:id', auth, examController.remove);

router.post('/:id/tokens', auth, examController.generateToken);
router.delete('/:id/tokens/:token', auth, examController.revokeToken);

router.patch('/:id/pause', auth, examController.togglePause);

// Precisa vir ANTES de /:id
router.post('/join', examController.joinByToken);
router.get('/:id/questions', examController.getQuestionsByToken);

module.exports = router;