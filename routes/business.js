const express = require('express');
const router = express.Router();
const db = require('../config/db'); // your MySQL connection promise

// GET all licenses
router.get('/', async (req, res) => {
    try {
        const [rows] = await db.query('SELECT * FROM business_licenses ORDER BY id DESC');
        res.json({ success: true, data: rows });
    } catch (error) {
        console.error(error);
        res.status(500).json({ success: false, message: 'Database error' });
    }
});

// GET single license by id
router.get('/:id', async (req, res) => {
    try {
        const [rows] = await db.query('SELECT * FROM business_licenses WHERE id = ?', [req.params.id]);
        if (rows.length === 0) return res.status(404).json({ success: false, message: 'Not found' });
        res.json({ success: true, data: rows[0] });
    } catch (error) {
        res.status(500).json({ success: false, message: 'Database error' });
    }
});

// CREATE new license
router.post('/', async (req, res) => {
    const {
        business_name, owner_name, contact, physical_address, business_type,
        billing, amount_paid, balance, license_number, phone_number,
        general_receipt, date_paid, date_issued
    } = req.body;

    if (!business_name || !owner_name || !license_number) {
        return res.status(400).json({ success: false, message: 'Business name, owner and license number are required' });
    }

    try {
        const [result] = await db.query(
            `INSERT INTO business_licenses 
            (business_name, owner_name, contact, physical_address, business_type, billing, 
             amount_paid, balance, license_number, phone_number, general_receipt, date_paid, date_issued)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
            [business_name, owner_name, contact, physical_address, business_type, billing,
             amount_paid || 0, balance || 0, license_number, phone_number, general_receipt, date_paid, date_issued]
        );
        res.json({ success: true, id: result.insertId, message: 'License added' });
    } catch (error) {
        if (error.code === 'ER_DUP_ENTRY') {
            return res.status(409).json({ success: false, message: 'License number already exists' });
        }
        res.status(500).json({ success: false, message: error.message });
    }
});

// UPDATE license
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
        await db.query(`UPDATE business_licenses SET ${fields.join(', ')} WHERE id = ?`, values);
        res.json({ success: true, message: 'License updated' });
    } catch (error) {
        res.status(500).json({ success: false, message: error.message });
    }
});

// DELETE license
router.delete('/:id', async (req, res) => {
    try {
        await db.query('DELETE FROM business_licenses WHERE id = ?', [req.params.id]);
        res.json({ success: true, message: 'License deleted' });
    } catch (error) {
        res.status(500).json({ success: false, message: error.message });
    }
});

module.exports = router;