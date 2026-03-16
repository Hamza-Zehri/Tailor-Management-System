const express = require('express');
const cors = require('cors');
const path = require('path');
const { initDatabase, getDb } = require('./db');

const app = express();
app.use(cors());
app.use(express.json());

const dbPath = path.join(__dirname, '..', 'data', 'tailor_shop.db');
initDatabase(dbPath);

app.get('/clients', (req, res) => {
  try {
    const db = getDb();
    const clients = db
      .prepare('SELECT * FROM clients ORDER BY datetime(created_at) DESC')
      .all();
    res.json(clients);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to load clients' });
  }
});

const port = process.env.PORT || 4000;
app.listen(port, () => {
  console.log(`API listening on http://localhost:${port}`);
});

