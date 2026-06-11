const express = require('express');
const path = require('path');
const fs = require('fs');
const { Low } = require('lowdb');
const { JSONFile } = require('lowdb/node');

const app = express();
const PORT = process.env.PORT || 3000;
const siteDir = __dirname;
const dataDir = path.join(siteDir, 'data');
const dbPath = path.join(dataDir, 'inquiries.json');

fs.mkdirSync(dataDir, { recursive: true });

const adapter = new JSONFile(dbPath);
const db = new Low(adapter, { inquiries: [] });

async function initDb() {
  await db.read();
  db.data ||= { inquiries: [] };
  if (!Array.isArray(db.data.inquiries)) {
    db.data.inquiries = [];
  }
  await db.write();
}

app.use(express.json());
app.use(express.static(siteDir));

app.post('/api/inquiries', async (req, res) => {
  const { name, email, phone, message } = req.body || {};

  if (!name || !email || !message) {
    return res.status(400).json({ error: 'Name, email, and message are required.' });
  }

  try {
    await db.read();
    db.data ||= { inquiries: [] };
    if (!Array.isArray(db.data.inquiries)) {
      db.data.inquiries = [];
    }

    const inquiry = {
      id: Date.now(),
      name: String(name).trim(),
      email: String(email).trim(),
      phone: phone ? String(phone).trim() : '',
      message: String(message).trim(),
      created_at: new Date().toISOString()
    };

    db.data.inquiries.unshift(inquiry);
    await db.write();

    res.status(201).json({ success: true, id: inquiry.id });
  } catch (error) {
    console.error('Failed to save inquiry:', error);
    res.status(500).json({ error: 'Unable to save inquiry right now.' });
  }
});

app.get('/api/inquiries', async (req, res) => {
  try {
    await db.read();
    db.data ||= { inquiries: [] };
    res.json(db.data.inquiries || []);
  } catch (error) {
    console.error('Failed to fetch inquiries:', error);
    res.status(500).json({ error: 'Unable to load inquiries.' });
  }
});

app.get('*', (req, res) => {
  if (req.path.startsWith('/api/')) {
    return res.status(404).json({ error: 'Not found.' });
  }
  res.sendFile(path.join(siteDir, 'index.html'));
});

initDb()
  .then(() => {
    app.listen(PORT, () => {
      console.log(`Server running at http://localhost:${PORT}`);
    });
  })
  .catch((error) => {
    console.error('Failed to initialize database:', error);
    process.exit(1);
  });
