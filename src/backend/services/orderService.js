const { getDb } = require('../db');
const { formatISO } = require('date-fns');

function createOrder({
  client_id,
  cloth_type,
  num_clothes,
  price_per_unit,
  advance,
  delivery_date
}) {
  const db = getDb();
  const total = num_clothes * price_per_unit;
  const adv = advance || 0;
  const remaining = total - adv;
  const ts = formatISO(new Date());

  const stmt = db.prepare(
    `INSERT INTO orders
    (client_id, cloth_type, num_clothes, price_per_unit, total_price, advance, remaining, delivered_clothes, delivery_date, status, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, 0, ?, 'pending', ?)`
  );
  const info = stmt.run(
    client_id,
    cloth_type,
    num_clothes,
    price_per_unit,
    total,
    adv,
    remaining,
    delivery_date || null,
    ts
  );
  return {
    id: info.lastInsertRowid,
    client_id,
    cloth_type,
    num_clothes,
    price_per_unit,
    total_price: total,
    advance: adv,
    remaining,
    delivered_clothes: 0,
    delivery_date,
    status: 'pending',
    created_at: ts
  };
}

function updateOrderDelivery({ order_id, delivered_count }) {
  const db = getDb();
  const order = db.prepare('SELECT num_clothes FROM orders WHERE id = ?').get(order_id);
  if (!order) throw new Error('Order not found');

  db.prepare('UPDATE orders SET delivered_clothes = ? WHERE id = ?').run(delivered_count, order_id);

  if (delivered_count >= order.num_clothes) {
    db.prepare('UPDATE orders SET status = "delivered" WHERE id = ?').run(order_id);
  } else if (delivered_count > 0) {
    // Keep as is or maybe 'ready' if it was pending?
    // Usually if it's being delivered, it should be at least ready or pending.
  }

  return { order_id, delivered_count };
}

function listOrders({ status, todayOnly } = {}) {
  const db = getDb();
  let sql =
    'SELECT o.*, c.client_code, c.name AS client_name, c.phone AS client_phone FROM orders o JOIN clients c ON o.client_id = c.id';
  const conditions = [];
  const params = [];

  if (status) {
    conditions.push('o.status = ?');
    params.push(status);
  }

  if (todayOnly) {
    conditions.push("date(o.created_at) = date('now')");
  }

  if (conditions.length) {
    sql += ' WHERE ' + conditions.join(' AND ');
  }

  sql += ' ORDER BY o.created_at DESC LIMIT 200';
  return db.prepare(sql).all(...params);
}

function updateOrderStatus({ order_id, status }) {
  const db = getDb();
  db.prepare('UPDATE orders SET status = ? WHERE id = ?').run(status, order_id);
  return { order_id, status };
}

module.exports = {
  createOrder,
  listOrders,
  updateOrderStatus,
  updateOrderDelivery
};

