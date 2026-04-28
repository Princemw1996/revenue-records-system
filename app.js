require('dotenv').config();
const express = require('express');
const path = require('path');

const app = express();
const PORT = process.env.PORT || 3000;

// Middleware
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(express.static(path.join(__dirname, 'public')));

// Routes
app.use('/', require('./routes/index'));           // home page
app.use('/business', require('./routes/business'));
app.use('/invoices', require('./routes/invoices'));
app.use('/rentals', require('./routes/rentals'));
app.use('/debt', require('./routes/debt'));
app.use('/market', require('./routes/market'));

// Optional: 404 handler
app.use((req, res) => {
    res.status(404).json({ error: 'Route not found' });
});

// Start server


app.listen(PORT, '0.0.0.0', () => {
    console.log(`Revenue system running on http://localhost:${PORT}`);
    console.log(`Access from other devices: http://10.1.1.31:${PORT}`);
});