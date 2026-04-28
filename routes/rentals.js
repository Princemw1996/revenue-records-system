const express = require('express');
const router = express.Router();

// GET /business
router.get('/', (req, res) => {
    res.json({ message: 'Business Licenses module – ready for implementation' });
});

// POST /business
router.post('/', (req, res) => {
    res.json({ message: 'Create license – waiting for details' });
});

module.exports = router;