const { getDb } = require('../db');
const bcrypt = require('bcryptjs');

function hasAnyUser() {
  const db = getDb();
  const row = db.prepare('SELECT COUNT(*) as c FROM users').get();
  return row.c > 0;
}

function listUsers() {
  const db = getDb();
  return db.prepare('SELECT id, name, username, role, active FROM users').all();
}

function createUser({ name, username, password, role }) {
  const db = getDb();
  const passwordHash = bcrypt.hashSync(password, 10);
  const stmt = db.prepare(
    'INSERT INTO users (name, username, password_hash, role, active) VALUES (?, ?, ?, ?, 1)'
  );
  const info = stmt.run(name, username, passwordHash, role);
  return { id: info.lastInsertRowid, name, username, role, active: 1 };
}

function updateUser({ id, name, username, password, role, active }) {
  const db = getDb();
  const user = db.prepare('SELECT * FROM users WHERE id = ?').get(id);
  if (!user) throw new Error('User not found');

  let passwordHash = user.password_hash;
  if (password && password.trim()) {
    passwordHash = bcrypt.hashSync(password, 10);
  }

  db.prepare(
    'UPDATE users SET name = ?, username = ?, password_hash = ?, role = ?, active = ? WHERE id = ?'
  ).run(name, username, passwordHash, role, active ? 1 : 0, id);

  return { id, name, username, role, active: active ? 1 : 0 };
}

function deactivateUser(id) {
  const db = getDb();
  db.prepare('UPDATE users SET active = 0 WHERE id = ?').run(id);
  return { id };
}

function login(username, password) {
  const db = getDb();
  const user = db.prepare('SELECT * FROM users WHERE username = ? AND active = 1').get(username);
  if (!user) {
    return { success: false, message: 'Invalid credentials' };
  }
  const ok = bcrypt.compareSync(password, user.password_hash);
  if (!ok) {
    return { success: false, message: 'Invalid credentials' };
  }
  return {
    success: true,
    user: {
      id: user.id,
      name: user.name,
      username: user.username,
      role: user.role
    }
  };
}

module.exports = {
  hasAnyUser,
  listUsers,
  createUser,
  updateUser,
  deactivateUser,
  login
};

