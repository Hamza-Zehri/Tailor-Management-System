const { getDb } = require('../db');
const PDFDocument = require('pdfkit');
const fs = require('fs');

function getDashboardMetrics() {
  const db = getDb();
  const totalClients = db.prepare('SELECT COUNT(*) as c FROM clients').get().c;
  const activeOrders = db
    .prepare("SELECT COUNT(*) as c FROM orders WHERE status IN ('pending', 'ready')")
    .get().c;
  const deliveredOrders = db
    .prepare("SELECT COUNT(*) as c FROM orders WHERE status = 'delivered'")
    .get().c;
  const pendingPayments = db
    .prepare('SELECT COUNT(*) as c FROM orders WHERE remaining > 0')
    .get().c;
  const todaysOrders = db
    .prepare("SELECT COUNT(*) as c FROM orders WHERE date(created_at) = date('now')")
    .get().c;

  return {
    totalClients,
    activeOrders,
    deliveredOrders,
    pendingPayments,
    todaysOrders
  };
}

// ─── Design Helpers ────────────────────────────────────────────────────────────

const COLORS = {
  primary: '#1a2e4a',
  accent: '#2563eb',
  lightBg: '#f1f5f9',
  border: '#cbd5e1',
  text: '#1e293b',
  muted: '#64748b',
  success: '#15803d',
  danger: '#dc2626',
  white: '#ffffff'
};

function writeProfessionalHeader(doc, shop, reportTitle) {
  const pageWidth = doc.page.width - doc.page.margins.left - doc.page.margins.right;

  // Top banner background
  doc
    .rect(doc.page.margins.left, doc.page.margins.top - 10, pageWidth, 70)
    .fill(COLORS.primary);

  // Logo if available
  if (shop && shop.logo_path && fs.existsSync(shop.logo_path)) {
    try {
      doc.image(shop.logo_path, doc.page.margins.left + 8, doc.page.margins.top - 4, { width: 50, height: 50 });
    } catch (e) { /* ignore logo errors */ }
  }

  // Shop name
  doc
    .fillColor(COLORS.white)
    .fontSize(18)
    .font('Helvetica-Bold')
    .text(shop?.name || 'Tailor Shop', doc.page.margins.left + 70, doc.page.margins.top + 2, {
      width: pageWidth - 70,
      align: 'left'
    });

  // Shop phone + address
  const contactLine = [shop?.phone || '', shop?.address || ''].filter(Boolean).join('  |  ');
  if (contactLine) {
    doc
      .fillColor('#94a3b8')
      .fontSize(9)
      .font('Helvetica')
      .text(contactLine, doc.page.margins.left + 70, doc.page.margins.top + 25, {
        width: pageWidth - 70
      });
  }

  // Report title on the right side
  doc
    .fillColor(COLORS.white)
    .fontSize(12)
    .font('Helvetica-Bold')
    .text(reportTitle, doc.page.margins.left, doc.page.margins.top + 2, {
      width: pageWidth,
      align: 'right'
    });

  // Date on the right
  const dateStr = new Date().toLocaleDateString('en-PK', {
    year: 'numeric', month: 'long', day: 'numeric'
  });
  doc
    .fillColor('#94a3b8')
    .fontSize(8)
    .font('Helvetica')
    .text(dateStr, doc.page.margins.left, doc.page.margins.top + 22, {
      width: pageWidth,
      align: 'right'
    });

  // Accent bar below header
  doc
    .rect(doc.page.margins.left, doc.page.margins.top + 60, pageWidth, 3)
    .fill(COLORS.accent);

  doc.fillColor(COLORS.text).moveDown(4);
}

function drawTableHeader(doc, columns, startX, rowWidth) {
  const rowHeight = 22;
  const y = doc.y;

  // Header background
  doc.rect(startX, y, rowWidth, rowHeight).fill(COLORS.accent);

  let x = startX + 6;
  columns.forEach(col => {
    doc
      .fillColor(COLORS.white)
      .fontSize(8)
      .font('Helvetica-Bold')
      .text(col.label.toUpperCase(), x, y + 6, { width: col.width - 12, ellipsis: true });
    x += col.width;
  });

  doc.y = y + rowHeight;
  doc.fillColor(COLORS.text);
}

function drawTableRow(doc, columns, values, startX, rowIndex) {
  const rowHeight = 20;
  const y = doc.y;

  // Alternating row backgrounds
  if (rowIndex % 2 === 0) {
    doc.rect(startX, y, columns.reduce((s, c) => s + c.width, 0), rowHeight).fill(COLORS.lightBg);
  }

  let x = startX + 6;
  columns.forEach((col, i) => {
    const val = String(values[i] ?? '-');
    doc
      .fillColor(COLORS.text)
      .fontSize(8)
      .font('Helvetica')
      .text(val, x, y + 5, { width: col.width - 12, ellipsis: true });
    x += col.width;
  });

  // Bottom border
  doc
    .moveTo(startX, y + rowHeight)
    .lineTo(startX + columns.reduce((s, c) => s + c.width, 0), y + rowHeight)
    .strokeColor(COLORS.border)
    .lineWidth(0.5)
    .stroke();

  doc.y = y + rowHeight;
}

function drawSummaryBox(doc, label, value, startX, color) {
  const w = 160, h = 35;
  const y = doc.y + 6;
  doc.rect(startX, y, w, h).fill(color || COLORS.lightBg);
  doc
    .fillColor(COLORS.muted)
    .fontSize(8)
    .font('Helvetica')
    .text(label.toUpperCase(), startX + 10, y + 6, { width: w - 20 });
  doc
    .fillColor(COLORS.text)
    .fontSize(12)
    .font('Helvetica-Bold')
    .text(String(value), startX + 10, y + 17, { width: w - 20 });
  doc.y = y + h + 8;
}

function writeFooter(doc) {
  const pageWidth = doc.page.width - doc.page.margins.left - doc.page.margins.right;
  const footerY = doc.page.height - doc.page.margins.bottom - 20;
  doc
    .moveTo(doc.page.margins.left, footerY)
    .lineTo(doc.page.margins.left + pageWidth, footerY)
    .strokeColor(COLORS.border)
    .lineWidth(0.5)
    .stroke();
  doc
    .fillColor(COLORS.muted)
    .fontSize(7)
    .font('Helvetica')
    .text(
      'Generated by Tailor Management System',
      doc.page.margins.left,
      footerY + 5,
      { width: pageWidth, align: 'center' }
    );
}

// ─── Reports ───────────────────────────────────────────────────────────────────

function generateClientReportPdf(clientId, filePath) {
  const db = getDb();
  const client = db.prepare('SELECT * FROM clients WHERE id = ?').get(clientId);
  if (!client) throw new Error('Client not found');

  const measurements = db
    .prepare('SELECT * FROM measurements WHERE client_id = ? ORDER BY created_at DESC LIMIT 1')
    .all(clientId);
  const orders = db
    .prepare('SELECT * FROM orders WHERE client_id = ? ORDER BY created_at DESC')
    .all(clientId);
  const payments = db
    .prepare(
      `SELECT p.*, o.id as order_id
       FROM payments p
       JOIN orders o ON p.order_id = o.id
       WHERE o.client_id = ?
       ORDER BY p.paid_at DESC`
    )
    .all(clientId);

  const shop = db.prepare('SELECT * FROM shops WHERE id = 1').get();
  const totalBalance = orders.reduce((sum, o) => sum + (Number(o.remaining) || 0), 0);
  const totalPaid = orders.reduce((sum, o) => sum + (Number(o.advance) || 0), 0);

  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ margin: 50, size: 'A4' });
    const stream = fs.createWriteStream(filePath);
    doc.pipe(stream);

    writeProfessionalHeader(doc, shop, 'CLIENT REPORT');

    // ── Client Info Card ──
    const pageWidth = doc.page.width - doc.page.margins.left - doc.page.margins.right;
    const cardY = doc.y;
    doc.rect(doc.page.margins.left, cardY, pageWidth, 75).fill(COLORS.lightBg);

    doc.fillColor(COLORS.text).fontSize(14).font('Helvetica-Bold')
      .text(client.name, doc.page.margins.left + 12, cardY + 10, { width: pageWidth - 24 });

    doc.fillColor(COLORS.muted).fontSize(9).font('Helvetica')
      .text(`ID: ${client.client_code}   |   Phone: ${client.phone || '-'}   |   Address: ${client.address || '-'}`,
        doc.page.margins.left + 12, cardY + 30, { width: pageWidth - 24 });

    if (client.notes) {
      doc.fillColor(COLORS.muted).fontSize(8)
        .text(`Notes: ${client.notes}`, doc.page.margins.left + 12, cardY + 48, { width: pageWidth - 24 });
    }

    doc.y = cardY + 85;

    // ── Summary Boxes ──
    doc.fillColor(COLORS.text).fontSize(10).font('Helvetica-Bold').text('Financial Summary', { underline: false });
    doc.moveDown(0.3);

    const summaryY = doc.y;
    const boxSpacing = 170;

    [
      { label: 'Total Orders', value: orders.length, x: doc.page.margins.left },
      { label: 'Total Billed', value: `Rs ${orders.reduce((s, o) => s + (Number(o.total_price) || 0), 0).toFixed(0)}`, x: doc.page.margins.left + boxSpacing },
      { label: 'Advance Paid', value: `Rs ${totalPaid.toFixed(0)}`, x: doc.page.margins.left + boxSpacing * 2 },
      { label: 'Remaining', value: `Rs ${totalBalance.toFixed(0)}`, x: doc.page.margins.left + boxSpacing * 3 }
    ].forEach(b => {
      doc.rect(b.x, summaryY, 160, 40).fill(totalBalance > 0 && b.label === 'Remaining' ? '#fef2f2' : COLORS.lightBg);
      doc.fillColor(COLORS.muted).fontSize(7).font('Helvetica').text(b.label.toUpperCase(), b.x + 8, summaryY + 6, { width: 144 });
      doc.fillColor(totalBalance > 0 && b.label === 'Remaining' ? COLORS.danger : COLORS.text)
        .fontSize(13).font('Helvetica-Bold')
        .text(String(b.value), b.x + 8, summaryY + 19, { width: 144 });
    });

    doc.y = summaryY + 55;

    // ── Measurements ──
    if (measurements.length > 0) {
      const m = measurements[0];
      doc.moveDown(0.5);
      doc.fillColor(COLORS.primary).fontSize(11).font('Helvetica-Bold').text('Measurements');
      doc.moveDown(0.3);

      const mFields = [
        ['Shoulder', m.shoulder], ['Chest', m.chest], ['Waist', m.waist],
        ['Arm Length', m.arm_length], ['Neck', m.neck],
        ['Shirt Length', m.shirt_length], ['Trouser Length', m.trouser_length]
      ];
      const mY = doc.y;
      const mColW = Math.floor(pageWidth / 4);
      mFields.forEach((pair, idx) => {
        const col = idx % 4;
        const row = Math.floor(idx / 4);
        const bx = doc.page.margins.left + col * mColW;
        const by = mY + row * 36;
        doc.rect(bx + 2, by, mColW - 4, 32).fill(COLORS.lightBg);
        doc.fillColor(COLORS.muted).fontSize(7).font('Helvetica').text(pair[0].toUpperCase(), bx + 8, by + 5, { width: mColW - 16 });
        doc.fillColor(COLORS.text).fontSize(11).font('Helvetica-Bold').text(String(pair[1] || '-'), bx + 8, by + 15, { width: mColW - 16 });
      });
      doc.y = mY + (Math.ceil(mFields.length / 4)) * 36 + 10;
      if (m.notes) {
        doc.fillColor(COLORS.muted).fontSize(8).font('Helvetica').text(`Notes: ${m.notes}`, { width: pageWidth });
      }
    }

    // ── Orders Table ──
    doc.moveDown(0.5);
    doc.fillColor(COLORS.primary).fontSize(11).font('Helvetica-Bold').text('Orders History');
    doc.moveDown(0.3);

    const orderCols = [
      { label: '#', width: 30 },
      { label: 'Date', width: 80 },
      { label: 'Cloth Type', width: 90 },
      { label: 'Qty', width: 30 },
      { label: 'Total', width: 65 },
      { label: 'Advance', width: 65 },
      { label: 'Remaining', width: 65 },
      { label: 'Status', width: 65 }
    ];
    const orderRowW = orderCols.reduce((s, c) => s + c.width, 0);

    drawTableHeader(doc, orderCols, doc.page.margins.left, orderRowW);
    orders.forEach((o, idx) => {
      const dateStr = o.created_at ? o.created_at.slice(0, 10) : '-';
      drawTableRow(doc, orderCols, [
        o.id, dateStr, o.cloth_type, `${o.delivered_clothes || 0}/${o.num_clothes}`,
        `Rs ${o.total_price}`, `Rs ${o.advance}`, `Rs ${o.remaining}`,
        o.status.charAt(0).toUpperCase() + o.status.slice(1)
      ], doc.page.margins.left, idx);
    });

    // ── Payments Table ──
    if (payments.length > 0) {
      doc.moveDown(0.7);
      doc.fillColor(COLORS.primary).fontSize(11).font('Helvetica-Bold').text('Payment History');
      doc.moveDown(0.3);

      const payCols = [
        { label: 'Order #', width: 70 },
        { label: 'Amount', width: 100 },
        { label: 'Date', width: 160 }
      ];
      const payRowW = payCols.reduce((s, c) => s + c.width, 0);
      drawTableHeader(doc, payCols, doc.page.margins.left, payRowW);
      payments.forEach((p, idx) => {
        drawTableRow(doc, payCols, [p.order_id, `Rs ${p.amount}`, p.paid_at], doc.page.margins.left, idx);
      });
    }

    writeFooter(doc);
    doc.end();
    stream.on('finish', () => resolve());
    stream.on('error', (err) => reject(err));
  });
}

function generateDailyOrdersReportPdf(filePath) {
  const db = getDb();
  const shop = db.prepare('SELECT * FROM shops WHERE id = 1').get();
  const orders = db
    .prepare(
      `SELECT o.*, c.client_code, c.name AS client_name
       FROM orders o
       JOIN clients c ON o.client_id = c.id
       WHERE date(o.created_at) = date('now')
       ORDER BY o.created_at ASC`
    )
    .all();

  const todayStr = new Date().toLocaleDateString('en-PK', {
    weekday: 'long', year: 'numeric', month: 'long', day: 'numeric'
  });

  const totalRevenue = orders.reduce((s, o) => s + (Number(o.total_price) || 0), 0);
  const totalAdvance = orders.reduce((s, o) => s + (Number(o.advance) || 0), 0);
  const totalClothes = orders.reduce((s, o) => s + (Number(o.num_clothes) || 0), 0);

  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ margin: 50, size: 'A4' });
    const stream = fs.createWriteStream(filePath);
    doc.pipe(stream);

    writeProfessionalHeader(doc, shop, 'DAILY ORDERS REPORT');

    const pageWidth = doc.page.width - doc.page.margins.left - doc.page.margins.right;

    // Subtitle bar
    doc
      .rect(doc.page.margins.left, doc.y, pageWidth, 24)
      .fill('#e2e8f0');
    doc
      .fillColor(COLORS.muted).fontSize(9).font('Helvetica-Bold')
      .text(todayStr, doc.page.margins.left + 10, doc.y + 6, { width: pageWidth - 20, align: 'center' });
    doc.y = doc.y + 34;

    // Summary boxes
    const summaryY = doc.y;
    [
      { label: 'Total Orders', value: orders.length },
      { label: 'Total Clothes', value: totalClothes },
      { label: 'Total Revenue', value: `Rs ${totalRevenue.toFixed(0)}` },
      { label: 'Advance Collected', value: `Rs ${totalAdvance.toFixed(0)}` }
    ].forEach((b, i) => {
      const bx = doc.page.margins.left + i * 120;
      doc.rect(bx, summaryY, 115, 42).fill(i % 2 === 0 ? COLORS.lightBg : '#e0f2fe');
      doc.fillColor(COLORS.muted).fontSize(7).font('Helvetica').text(b.label.toUpperCase(), bx + 8, summaryY + 6, { width: 99 });
      doc.fillColor(COLORS.text).fontSize(14).font('Helvetica-Bold').text(String(b.value), bx + 8, summaryY + 18, { width: 99 });
    });
    doc.y = summaryY + 55;

    if (!orders.length) {
      doc.fillColor(COLORS.muted).fontSize(11).font('Helvetica').text('No orders recorded for today.', { align: 'center' });
    } else {
      doc.fillColor(COLORS.primary).fontSize(11).font('Helvetica-Bold').text('Order Details');
      doc.moveDown(0.3);

      const cols = [
        { label: '#', width: 30 },
        { label: 'Client', width: 100 },
        { label: 'Client ID', width: 60 },
        { label: 'Cloth Type', width: 90 },
        { label: 'Qty', width: 30 },
        { label: 'Total', width: 70 },
        { label: 'Advance', width: 65 },
        { label: 'Status', width: 60 }
      ];
      const rowW = cols.reduce((s, c) => s + c.width, 0);

      drawTableHeader(doc, cols, doc.page.margins.left, rowW);
      orders.forEach((o, idx) => {
        drawTableRow(doc, cols, [
          o.id, o.client_name, o.client_code, o.cloth_type, o.num_clothes,
          `Rs ${o.total_price}`, `Rs ${o.advance}`,
          o.status.charAt(0).toUpperCase() + o.status.slice(1)
        ], doc.page.margins.left, idx);
      });
    }

    writeFooter(doc);
    doc.end();
    stream.on('finish', () => resolve());
    stream.on('error', (err) => reject(err));
  });
}

function generateMonthlyIncomeReportPdf(year, month, filePath) {
  const db = getDb();
  const shop = db.prepare('SELECT * FROM shops WHERE id = 1').get();
  const ym = `${year}-${String(month).padStart(2, '0')}`;

  const rows = db
    .prepare(
      `SELECT date(p.paid_at) as day, SUM(p.amount) as total
       FROM payments p
       WHERE strftime('%Y-%m', p.paid_at) = ?
       GROUP BY date(p.paid_at)
       ORDER BY day ASC`
    )
    .all(ym);

  const grandTotal = rows.reduce((acc, r) => acc + (Number(r.total) || 0), 0) || 0;
  const avgDaily = rows.length ? grandTotal / rows.length : 0;
  const monthName = new Date(year, month - 1, 1).toLocaleString('en-PK', { month: 'long', year: 'numeric' });

  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ margin: 50, size: 'A4' });
    const stream = fs.createWriteStream(filePath);
    doc.pipe(stream);

    writeProfessionalHeader(doc, shop, 'MONTHLY INCOME REPORT');

    const pageWidth = doc.page.width - doc.page.margins.left - doc.page.margins.right;

    // Month title
    doc.rect(doc.page.margins.left, doc.y, pageWidth, 24).fill('#e2e8f0');
    doc.fillColor(COLORS.muted).fontSize(9).font('Helvetica-Bold')
      .text(monthName, doc.page.margins.left + 10, doc.y + 6, { width: pageWidth - 20, align: 'center' });
    doc.y = doc.y + 34;

    // Summary boxes
    const summaryY = doc.y;
    const boxes = [
      { label: 'Days with Income', value: rows.length, color: COLORS.lightBg },
      { label: 'Average Daily Income', value: `Rs ${avgDaily.toFixed(0)}`, color: '#e0f2fe' },
      { label: 'Total Monthly Income', value: `Rs ${grandTotal.toFixed(0)}`, color: '#dcfce7' }
    ];
    boxes.forEach((b, i) => {
      const bx = doc.page.margins.left + i * 165;
      doc.rect(bx, summaryY, 158, 45).fill(b.color);
      doc.fillColor(COLORS.muted).fontSize(7).font('Helvetica').text(b.label.toUpperCase(), bx + 10, summaryY + 6, { width: 138 });
      doc.fillColor(COLORS.text).fontSize(14).font('Helvetica-Bold').text(String(b.value), bx + 10, summaryY + 20, { width: 138 });
    });
    doc.y = summaryY + 60;

    if (!rows.length) {
      doc.fillColor(COLORS.muted).fontSize(11).font('Helvetica').text('No payments recorded for this month.', { align: 'center' });
    } else {
      doc.fillColor(COLORS.primary).fontSize(11).font('Helvetica-Bold').text('Daily Breakdown');
      doc.moveDown(0.3);

      const cols = [
        { label: 'Date', width: 150 },
        { label: 'Day Name', width: 120 },
        { label: 'Amount Received', width: 150 },
        { label: '% of Total', width: 95 }
      ];
      const rowW = cols.reduce((s, c) => s + c.width, 0);

      drawTableHeader(doc, cols, doc.page.margins.left, rowW);
      rows.forEach((r, idx) => {
        const d = new Date(r.day);
        const dayName = d.toLocaleDateString('en-PK', { weekday: 'long' });
        const pct = grandTotal ? ((Number(r.total) / grandTotal) * 100).toFixed(1) + '%' : '-';
        drawTableRow(doc, cols, [r.day, dayName, `Rs ${Number(r.total).toFixed(2)}`, pct], doc.page.margins.left, idx);
      });

      // Total row
      const totalRowY = doc.y;
      const tRowW = cols.reduce((s, c) => s + c.width, 0);
      doc.rect(doc.page.margins.left, totalRowY, tRowW, 22).fill(COLORS.primary);
      doc.fillColor(COLORS.white).fontSize(9).font('Helvetica-Bold')
        .text('TOTAL', doc.page.margins.left + 6, totalRowY + 6, { width: 144 });
      doc.fillColor(COLORS.white).fontSize(9).font('Helvetica-Bold')
        .text(`Rs ${grandTotal.toFixed(2)}`, doc.page.margins.left + 270, totalRowY + 6, { width: 144 });
      doc.y = totalRowY + 30;
    }

    writeFooter(doc);
    doc.end();
    stream.on('finish', () => resolve());
    stream.on('error', (err) => reject(err));
  });
}

function generatePendingPaymentsReportPdf(filePath) {
  const db = getDb();
  const shop = db.prepare('SELECT * FROM shops WHERE id = 1').get();
  const rows = db
    .prepare(
      `SELECT o.*, c.client_code, c.name AS client_name, c.phone
       FROM orders o
       JOIN clients c ON o.client_id = c.id
       WHERE o.remaining > 0
       ORDER BY o.remaining DESC`
    )
    .all();

  const totalRemaining = rows.reduce((acc, r) => acc + (Number(r.remaining) || 0), 0) || 0;
  const clientCount = new Set(rows.map(r => r.client_id)).size;

  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ margin: 50, size: 'A4' });
    const stream = fs.createWriteStream(filePath);
    doc.pipe(stream);

    writeProfessionalHeader(doc, shop, 'PENDING PAYMENTS REPORT');

    const pageWidth = doc.page.width - doc.page.margins.left - doc.page.margins.right;

    // Summary boxes
    const summaryY = doc.y;
    const boxes = [
      { label: 'Pending Orders', value: rows.length, color: COLORS.lightBg },
      { label: 'Clients with Balance', value: clientCount, color: '#fef9c3' },
      { label: 'Total Outstanding', value: `Rs ${totalRemaining.toFixed(0)}`, color: '#fef2f2' }
    ];
    boxes.forEach((b, i) => {
      const bx = doc.page.margins.left + i * 175;
      doc.rect(bx, summaryY, 165, 45).fill(b.color);
      doc.fillColor(COLORS.muted).fontSize(7).font('Helvetica').text(b.label.toUpperCase(), bx + 10, summaryY + 6, { width: 145 });
      const valColor = b.label === 'Total Outstanding' ? COLORS.danger : COLORS.text;
      doc.fillColor(valColor).fontSize(14).font('Helvetica-Bold').text(String(b.value), bx + 10, summaryY + 20, { width: 145 });
    });
    doc.y = summaryY + 60;

    if (!rows.length) {
      doc.fillColor(COLORS.success).fontSize(12).font('Helvetica-Bold').text('✓ All payments are cleared!', { align: 'center' });
    } else {
      doc.fillColor(COLORS.primary).fontSize(11).font('Helvetica-Bold').text('Outstanding Orders Detail');
      doc.moveDown(0.3);

      const cols = [
        { label: '#', width: 30 },
        { label: 'Client Name', width: 110 },
        { label: 'Client ID', width: 55 },
        { label: 'Phone', width: 80 },
        { label: 'Total', width: 65 },
        { label: 'Advance', width: 65 },
        { label: 'Remaining', width: 70 },
        { label: 'Status', width: 55 }
      ];
      const rowW = cols.reduce((s, c) => s + c.width, 0);

      drawTableHeader(doc, cols, doc.page.margins.left, rowW);
      rows.forEach((r, idx) => {
        drawTableRow(doc, cols, [
          r.id, r.client_name, r.client_code, r.phone || '-',
          `Rs ${r.total_price}`, `Rs ${r.advance}`, `Rs ${r.remaining}`,
          r.status.charAt(0).toUpperCase() + r.status.slice(1)
        ], doc.page.margins.left, idx);
      });

      // Total row
      const tRowY = doc.y;
      const tRowW = cols.reduce((s, c) => s + c.width, 0);
      doc.rect(doc.page.margins.left, tRowY, tRowW, 22).fill(COLORS.danger);
      doc.fillColor(COLORS.white).fontSize(9).font('Helvetica-Bold')
        .text('TOTAL OUTSTANDING', doc.page.margins.left + 6, tRowY + 6, { width: 309 });
      doc.fillColor(COLORS.white).fontSize(9).font('Helvetica-Bold')
        .text(`Rs ${totalRemaining.toFixed(2)}`, doc.page.margins.left + 315, tRowY + 6, { width: 135 });
      doc.y = tRowY + 30;
    }

    writeFooter(doc);
    doc.end();
    stream.on('finish', () => resolve());
    stream.on('error', (err) => reject(err));
  });
}

module.exports = {
  getDashboardMetrics,
  generateClientReportPdf,
  generateDailyOrdersReportPdf,
  generateMonthlyIncomeReportPdf,
  generatePendingPaymentsReportPdf
};
