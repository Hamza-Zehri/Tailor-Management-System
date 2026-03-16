const { getDb } = require('../db');
const { formatISO } = require('date-fns');

function recordPayment({ order_id, amount }) {
  const db = getDb();
  const ts = formatISO(new Date());
  const order = db.prepare('SELECT * FROM orders WHERE id = ?').get(order_id);
  if (!order) throw new Error('Order not found');

  const newRemaining = Math.max(0, order.remaining - amount);
  db.prepare(
    'INSERT INTO payments (order_id, amount, paid_at) VALUES (?, ?, ?)'
  ).run(order_id, amount, ts);

  db.prepare('UPDATE orders SET remaining = ? WHERE id = ?').run(newRemaining, order_id);

  return { order_id, amount, remaining: newRemaining, paid_at: ts };
}

function listPendingPayments() {
  const db = getDb();
  const sql = `
    SELECT o.*, c.client_code, c.name AS client_name, c.phone AS client_phone
    FROM orders o
    JOIN clients c ON o.client_id = c.id
    WHERE o.remaining > 0
    ORDER BY o.created_at DESC
  `;
  return db.prepare(sql).all();
}

module.exports = {
  recordPayment,
  listPendingPayments
};

