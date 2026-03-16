const { getDb } = require('../db');
const { formatISO } = require('date-fns');

function generateClientCode() {
  // Simple incremental code: C0001, C0002, ...
  const db = getDb();
  const row = db.prepare('SELECT client_code FROM clients ORDER BY id DESC LIMIT 1').get();
  if (!row) return 'C0001';
  const num = parseInt(row.client_code.substring(1)) + 1;
  return 'C' + num.toString().padStart(4, '0');
}

function createClient({ name, phone, address, notes }) {
  const db = getDb();
  const clientCode = generateClientCode();
  const ts = formatISO(new Date());
  const stmt = db.prepare(
    'INSERT INTO clients (client_code, name, phone, address, notes, created_at) VALUES (?, ?, ?, ?, ?, ?)'
  );
  const info = stmt.run(clientCode, name, phone || '', address || '', notes || '', ts);
  return {
    id: info.lastInsertRowid,
    client_code: clientCode,
    name,
    phone,
    address,
    notes,
    created_at: ts
  };
}

function updateClient({ id, name, phone, address, notes }) {
  const db = getDb();
  db.prepare(
    'UPDATE clients SET name = ?, phone = ?, address = ?, notes = ? WHERE id = ?'
  ).run(name, phone || '', address || '', notes || '', id);
  return { id, name, phone, address, notes };
}

function getClientById(id) {
  const db = getDb();
  return db.prepare('SELECT * FROM clients WHERE id = ?').get(id);
}

function listClients({ query } = {}) {
  const db = getDb();
  if (query && query.trim()) {
    const like = `%${query.trim()}%`;
    return db
      .prepare(
        'SELECT * FROM clients WHERE name LIKE ? OR phone LIKE ? OR client_code LIKE ? ORDER BY created_at DESC'
      )
      .all(like, like, like);
  }
  return db.prepare('SELECT * FROM clients ORDER BY created_at DESC LIMIT 200').all();
}

function addMeasurement(data) {
  const db = getDb();
  const existing = db.prepare('SELECT id FROM measurements WHERE client_id = ?').get(data.client_id);
  const ts = formatISO(new Date());

  if (existing) {
    const stmt = db.prepare(
      `UPDATE measurements SET 
        shoulder = ?, chest = ?, waist = ?, arm_length = ?, 
        neck = ?, shirt_length = ?, trouser_length = ?, 
        notes = ?, updated_at = ?
       WHERE id = ?`
    );
    stmt.run(
      data.shoulder || null,
      data.chest || null,
      data.waist || null,
      data.arm_length || null,
      data.neck || null,
      data.shirt_length || null,
      data.trouser_length || null,
      data.notes || '',
      ts,
      existing.id
    );
    return { id: existing.id, client_id: data.client_id, updated_at: ts };
  } else {
    const stmt = db.prepare(
      `INSERT INTO measurements
      (client_id, shoulder, chest, waist, arm_length, neck, shirt_length, trouser_length, notes, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    );
    const info = stmt.run(
      data.client_id,
      data.shoulder || null,
      data.chest || null,
      data.waist || null,
      data.arm_length || null,
      data.neck || null,
      data.shirt_length || null,
      data.trouser_length || null,
      data.notes || '',
      ts
    );
    return { id: info.lastInsertRowid, client_id: data.client_id, created_at: ts };
  }
}

function listMeasurements(clientId) {
  const db = getDb();
  return db
    .prepare('SELECT * FROM measurements WHERE client_id = ? ORDER BY created_at DESC')
    .all(clientId);
}

module.exports = {
  createClient,
  updateClient,
  getClientById,
  listClients,
  addMeasurement,
  listMeasurements
};

