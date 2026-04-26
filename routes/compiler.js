const express = require('express');
const router = express.Router();
const rateLimiter = require('../middleware/rateLimiter');
const compilerController = require('../controllers/compilerController');

// 10 execuções por minuto por IP — evita flood
router.post('/run', rateLimiter(10, 60 * 1000), compilerController.run);

module.exports = router;