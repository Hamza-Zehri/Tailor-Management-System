const { getDb } = require('../db');

function getShopProfile() {
  const db = getDb();
  const row = db.prepare('SELECT * FROM shops WHERE id = 1').get();
  return row || null;
}

function saveShopProfile({ name, logo_path, owner_name, phone, address }) {
  const db = getDb();
  const existing = getShopProfile();
  if (existing) {
    db.prepare(
      'UPDATE shops SET name = ?, logo_path = ?, owner_name = ?, phone = ?, address = ? WHERE id = 1'
    ).run(name, logo_path || null, owner_name || '', phone || '', address || '');
  } else {
    db.prepare(
      'INSERT INTO shops (id, name, logo_path, owner_name, phone, address) VALUES (1, ?, ?, ?, ?, ?)'
    ).run(name, logo_path || null, owner_name || '', phone || '', address || '');
  }
  return getShopProfile();
}

function getSettings() {
  const db = getDb();
  const rows = db.prepare('SELECT key, value FROM settings').all();
  const result = {};
  for (const r of rows) {
    result[r.key] = r.value;
  }
  return result;
}

function saveSettings(settings) {
  const db = getDb();
  const insert = db.prepare(
    'INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value'
  );
  const tx = db.transaction((entries) => {
    for (const [k, v] of Object.entries(entries)) {
      insert.run(k, JSON.stringify(v));
    }
  });
  tx(settings);
  return getSettings();
}

module.exports = {
  getShopProfile,
  saveShopProfile,
  getSettings,
  saveSettings
};

