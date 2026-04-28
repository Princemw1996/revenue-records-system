const express = require('express');
const router = express.Router();
const db = require('../config/db');

// GET all market fees
router.get('/', async (req, res) => {
    try {
        const [rows] = await db.query('SELECT * FROM market_fees ORDER BY collection_date DESC, id DESC');
        res.json({ success: true, data: rows });
    } catch (error) {
        res.status(500).json({ success: false, message: 'Database error' });
    }
});

// GET single record
router.get('/:id', async (req, res) => {
    try {
        const [rows] = await db.query('SELECT * FROM market_fees WHERE id = ?', [req.params.id]);
        if (rows.length === 0) return res.status(404).json({ success: false, message: 'Not found' });
        res.json({ success: true, data: rows[0] });
    } catch (error) {
        res.status(500).json({ success: false, message: 'Database error' });
    }
});

// CREATE new record
router.post('/', async (req, res) => {
    const { collection_date, market_name, ticket_seller, market_fee, bueral_fee, ifmis_gr } = req.body;
    if (!collection_date || !market_name || !ticket_seller) {
        return res.status(400).json({ success: false, message: 'Date, market name and ticket seller are required' });
    }
    try {
        const [result] = await db.query(
            `INSERT INTO market_fees (collection_date, market_name, ticket_seller, market_fee, bueral_fee, ifmis_gr)
             VALUES (?, ?, ?, ?, ?, ?)`,
            [collection_date, market_name, ticket_seller, market_fee || 0, bueral_fee || 0, ifmis_gr || null]
        );
        res.json({ success: true, id: result.insertId, message: 'Record added' });
    } catch (error) {
        res.status(500).json({ success: false, message: error.message });
    }
});

// UPDATE record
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
        await db.query(`UPDATE market_fees SET ${fields.join(', ')} WHERE id = ?`, values);
        res.json({ success: true, message: 'Record updated' });
    } catch (error) {
        res.status(500).json({ success: false, message: error.message });
    }
});

// DELETE record
router.delete('/:id', async (req, res) => {
    try {
        await db.query('DELETE FROM market_fees WHERE id = ?', [req.params.id]);
        res.json({ success: true, message: 'Record deleted' });
    } catch (error) {
        res.status(500).json({ success: false, message: error.message });
    }
});

module.exports = router;