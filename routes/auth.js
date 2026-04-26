const express = require('express');
const router = express.Router();
const rateLimiter = require('../middleware/rateLimiter');
const authController = require('../controllers/authController');

// 5 tentativas por 10 minutos no login
router.post('/register', rateLimiter(10, 10 * 60 * 1000), authController.register);
router.post('/login', rateLimiter(5, 10 * 60 * 1000), authController.login);
router.get('/me', authController.me);

module.exports = router;