const express = require('express');
const router = express.Router();
const db = require('../config/db');

// GET all collections
router.get('/', async (req, res) => {
    try {
        const [rows] = await db.query('SELECT * FROM debt_collections ORDER BY collection_date DESC, id DESC');
        res.json({ success: true, data: rows });
    } catch (error) {
        res.status(500).json({ success: false, message: 'Database error' });
    }
});

// GET report by debt name and period (months)
router.get('/report', async (req, res) => {
    const { period_months } = req.query;
    if (!period_months) return res.status(400).json({ success: false, message: 'Period months required' });
    const months = parseInt(period_months);
    try {
        const [rows] = await db.query(
            `SELECT debt_name, SUM(amount) as total_amount 
             FROM debt_collections 
             WHERE collection_date >= DATE_SUB(CURDATE(), INTERVAL ? MONTH)
             GROUP BY debt_name
             ORDER BY total_amount DESC`,
            [months]
        );
        res.json({ success: true, data: rows });
    } catch (error) {
        res.status(500).json({ success: false, message: error.message });
    }
});

// GET single collection
router.get('/:id', async (req, res) => {
    try {
        const [rows] = await db.query('SELECT * FROM debt_collections WHERE id = ?', [req.params.id]);
        if (rows.length === 0) return res.status(404).json({ success: false, message: 'Not found' });
        res.json({ success: true, data: rows[0] });
    } catch (error) {
        res.status(500).json({ success: false, message: 'Database error' });
    }
});

// CREATE collection
router.post('/', async (req, res) => {
    const { collection_date, debt_name, item, amount, ifmis_gr } = req.body;
    if (!collection_date || !debt_name) {
        return res.status(400).json({ success: false, message: 'Date and debt name are required' });
    }
    try {
        const [result] = await db.query(
            `INSERT INTO debt_collections (collection_date, debt_name, item, amount, ifmis_gr)
             VALUES (?, ?, ?, ?, ?)`,
            [collection_date, debt_name, item || null, amount || 0, ifmis_gr || null]
        );
        res.json({ success: true, id: result.insertId, message: 'Collection added' });
    } catch (error) {
        res.status(500).json({ success: false, message: error.message });
    }
});

// UPDATE collection
router.put('/:id', async (req, res) => {
    const id = req.params.id;
    const updates = req.body;
    const fields = [];
    const values = [];
    for (const [key, value] of Object.entries(updates)) {
        if (key !== 'id' && value !== undefined) {
            fields.push(`${key} = ?`);
            values.push(value);
        }
    }
    if (fields.length === 0) return res.status(400).json({ success: false, message: 'No fields to update' });
    values.push(id);
    try {
        await db.query(`UPDATE debt_collections SET ${fields.join(', ')} WHERE id = ?`, values);
        res.json({ success: true, message: 'Collection updated' });
    } catch (error) {
        res.status(500).json({ success: false, message: error.message });
    }
});

// DELETE collection
router.delete('/:id', async (req, res) => {
    try {
        await db.query('DELETE FROM debt_collections WHERE id = ?', [req.params.id]);
        res.json({ success: true, message: 'Collection deleted' });
    } catch (error) {
        res.status(500).json({ success: false, message: error.message });
    }
});

module.exports = router;