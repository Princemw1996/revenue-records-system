const express = require('express');
const router = express.Router();
const db = require('../config/db');

// GET all invoices
router.get('/', async (req, res) => {
    try {
        const [rows] = await db.query('SELECT * FROM invoices ORDER BY id DESC');
        res.json({ success: true, data: rows });
    } catch (error) {
        res.status(500).json({ success: false, message: 'Database error' });
    }
});

// GET single invoice
router.get('/:id', async (req, res) => {
    try {
        const [rows] = await db.query('SELECT * FROM invoices WHERE id = ?', [req.params.id]);
        if (rows.length === 0) return res.status(404).json({ success: false, message: 'Not found' });
        res.json({ success: true, data: rows[0] });
    } catch (error) {
        res.status(500).json({ success: false, message: 'Database error' });
    }
});

// CREATE invoice
router.post('/', async (req, res) => {
    const { invoice_date, invoice_number, business_name, address, item, location, billing, gr_number, date_paid, amount_paid, balance } = req.body;
    if (!invoice_date || !invoice_number || !business_name) {
        return res.status(400).json({ success: false, message: 'Invoice date, number and business name are required' });
    }
    try {
        const [result] = await db.query(
            `INSERT INTO invoices (invoice_date, invoice_number, business_name, address, item, location, billing, gr_number, date_paid, amount_paid, balance)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
            [invoice_date, invoice_number, business_name, address, item, location, billing || 0, gr_number, date_paid || null, amount_paid || 0, balance || 0]
        );
        res.json({ success: true, id: result.insertId, message: 'Invoice added' });
    } catch (error) {
        if (error.code === 'ER_DUP_ENTRY') return res.status(409).json({ success: false, message: 'Invoice number already exists' });
        res.status(500).json({ success: false, message: error.message });
    }
});

// UPDATE invoice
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
        await db.query(`UPDATE invoices SET ${fields.join(', ')} WHERE id = ?`, values);
        res.json({ success: true, message: 'Invoice updated' });
    } catch (error) {
        res.status(500).json({ success: false, message: error.message });
    }
});

// DELETE invoice
router.delete('/:id', async (req, res) => {
    try {
        await db.query('DELETE FROM invoices WHERE id = ?', [req.params.id]);
        res.json({ success: true, message: 'Invoice deleted' });
    } catch (error) {
        res.status(500).json({ success: false, message: error.message });
    }
});
// Add to routes/invoices.js (after existing routes)

// Get all payments for an invoice
router.get('/:id/payments', async (req, res) => {
    try {
        const [rows] = await db.query(
            'SELECT * FROM invoice_payments WHERE invoice_id = ? ORDER BY payment_date DESC, id DESC',
            [req.params.id]
        );
        res.json({ success: true, data: rows });
    } catch (error) {
        res.status(500).json({ success: false, message: error.message });
    }
});

// Add a payment to an invoice
router.post('/:id/payments', async (req, res) => {
    const { payment_date, amount, gr_number, notes } = req.body;
    const invoiceId = req.params.id;
    if (!payment_date || !amount) {
        return res.status(400).json({ success: false, message: 'Payment date and amount required' });
    }
    try {
        // Start transaction
        await db.query('START TRANSACTION');
        
        // Insert payment
        await db.query(
            'INSERT INTO invoice_payments (invoice_id, payment_date, amount, gr_number, notes) VALUES (?, ?, ?, ?, ?)',
            [invoiceId, payment_date, amount, gr_number || null, notes || null]
        );
        
        // Update invoice: amount_paid = sum of all payments, balance = billing - amount_paid
        const [sumResult] = await db.query(
            'SELECT SUM(amount) as total_paid FROM invoice_payments WHERE invoice_id = ?',
            [invoiceId]
        );
        const totalPaid = sumResult[0].total_paid || 0;
        const [invResult] = await db.query('SELECT billing FROM invoices WHERE id = ?', [invoiceId]);
        const billing = invResult[0].billing;
        const newBalance = billing - totalPaid;
        await db.query(
            'UPDATE invoices SET amount_paid = ?, balance = ? WHERE id = ?',
            [totalPaid, newBalance, invoiceId]
        );
        
        await db.query('COMMIT');
        res.json({ success: true, message: 'Payment added' });
    } catch (error) {
        await db.query('ROLLBACK');
        res.status(500).json({ success: false, message: error.message });
    }
});

// Delete a payment (optional – for corrections)
router.delete('/payments/:paymentId', async (req, res) => {
    const { paymentId } = req.params;
    try {
        await db.query('START TRANSACTION');
        // Get invoice_id from payment
        const [payResult] = await db.query('SELECT invoice_id FROM invoice_payments WHERE id = ?', [paymentId]);
        if (payResult.length === 0) throw new Error('Payment not found');
        const invoiceId = payResult[0].invoice_id;
        
        await db.query('DELETE FROM invoice_payments WHERE id = ?', [paymentId]);
        
        // Recalculate total paid and balance
        const [sumResult] = await db.query('SELECT SUM(amount) as total_paid FROM invoice_payments WHERE invoice_id = ?', [invoiceId]);
        const totalPaid = sumResult[0].total_paid || 0;
        const [invResult] = await db.query('SELECT billing FROM invoices WHERE id = ?', [invoiceId]);
        const billing = invResult[0].billing;
        const newBalance = billing - totalPaid;
        await db.query('UPDATE invoices SET amount_paid = ?, balance = ? WHERE id = ?', [totalPaid, newBalance, invoiceId]);
        
        await db.query('COMMIT');
        res.json({ success: true, message: 'Payment deleted' });
    } catch (error) {
        await db.query('ROLLBACK');
        res.status(500).json({ success: false, message: error.message });
    }
});

// Subsidiary Ledger: all outstanding invoices (balance > 0)
router.get('/reports/subsidiary-ledger', async (req, res) => {
    try {
        const [rows] = await db.query(
            `SELECT id, invoice_number, business_name, address, item, location, 
                    billing, amount_paid, balance, invoice_date, date_paid 
             FROM invoices WHERE balance > 0 ORDER BY invoice_date DESC`
        );
        res.json({ success: true, data: rows });
    } catch (error) {
        res.status(500).json({ success: false, message: error.message });
    }
});

// General Ledger: outstanding balance grouped by item
router.get('/reports/general-ledger', async (req, res) => {
    try {
        const [rows] = await db.query(
            `SELECT item, SUM(balance) as total_outstanding 
             FROM invoices WHERE balance > 0 GROUP BY item ORDER BY item`
        );
        res.json({ success: true, data: rows });
    } catch (error) {
        res.status(500).json({ success: false, message: error.message });
    }
});
module.exports = router;