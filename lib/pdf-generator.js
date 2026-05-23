const PDFDocument = require('pdfkit');
const { resolveImage, prepareImageForPdf } = require('./assets');

const COLORS = {
  primary: '#1e40af',
  primaryLight: '#3b82f6',
  text: '#0f172a',
  muted: '#475569',
  border: '#e2e8f0',
  rowAlt: '#f8fafc',
  discount: '#dc2626',
  white: '#ffffff',
};

function formatMoney(n) {
  return `LKR ${Number(n).toLocaleString('en-LK', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

function calcTotals(items, discountValue, discountType, labourCharge) {
  let subtotal = 0;
  items.forEach((item) => {
    if (item.price != null && item.price > 0) subtotal += item.price * item.qty;
  });
  let discount = 0;
  if (discountValue > 0) {
    discount = discountType === 'percent' ? (subtotal * discountValue) / 100 : discountValue;
  }
  const labour = Number(labourCharge) || 0;
  return { subtotal, discount, labour, grandTotal: Math.max(0, subtotal - discount + labour) };
}

const LOGO_SIZE = [155, 100];
const NAME_IMAGE_SIZE = [230, 72];
const PAGE_MARGIN = 45;
const M = PAGE_MARGIN;

function embedPdfImage(doc, imageData, x, y, fit) {
  if (!imageData?.buffer) return { ok: false, w: 0, h: 0 };
  try {
    doc.image(imageData.buffer, x, y, { fit });
    return { ok: true, w: fit[0], h: fit[1] };
  } catch (err) {
    console.warn('embedPdfImage failed:', err.message);
    return { ok: false, w: 0, h: 0 };
  }
}

function embedPdfImageTopRight(doc, imageData, margin, y, fit) {
  if (!imageData?.buffer) return { ok: false, w: 0, h: 0 };
  try {
    const img = doc.openImage(imageData.buffer);
    const scale = Math.min(fit[0] / img.width, fit[1] / img.height);
    const w = img.width * scale;
    const h = img.height * scale;
    const x = doc.page.width - margin - w;
    doc.image(imageData.buffer, x, y, { width: w, height: h });
    return { ok: true, w, h };
  } catch (err) {
    console.warn('embedPdfImageTopRight failed:', err.message);
    return { ok: false, w: 0, h: 0 };
  }
}

function drawTotalsBlock(doc, opts) {
  const { pageW, y, subtotal, discount, labour, grandTotal, discountValue, discountType, isInternal } = opts;
  const totalsX = M;
  const totalsW = pageW;
  let cy = y;

  doc.fontSize(9).fillColor(COLORS.text);
  doc.text(`Subtotal: ${formatMoney(subtotal)}`, totalsX, cy, { width: totalsW, align: 'right' });
  cy += 15;

  if (discount > 0) {
    const discLabel = discountType === 'percent' ? `Discount (${discountValue}%):` : 'Special Discount:';
    doc.fillColor(COLORS.discount).font('Helvetica-Bold');
    doc.text(`${discLabel} - ${formatMoney(discount)}`, totalsX, cy, { width: totalsW, align: 'right' });
    doc.fillColor(COLORS.text).font('Helvetica');
    cy += 16;
  }

  if (isInternal && labour > 0) {
    doc.text(`Labour / Installation: ${formatMoney(labour)}`, totalsX, cy, { width: totalsW, align: 'right' });
    cy += 15;
  }

  doc.rect(totalsX + totalsW - 200, cy, 200, 28).fillColor('#eff6ff');
  doc.fillColor(COLORS.primary).font('Helvetica-Bold').fontSize(12);
  doc.text(`Grand Total: ${formatMoney(grandTotal)}`, totalsX, cy + 7, { width: totalsW, align: 'right' });
  doc.font('Helvetica');
  return cy + 36;
}

async function generateQuotationPdf(data) {
  const {
    mode = 'customer',
    settings = {},
    quoteId,
    customerName,
    customerAddress,
    customerPhone,
    quoteDate,
    items = [],
    discountValue = 0,
    discountType = 'fixed',
    labourCharge = 0,
    preparedBy = '',
  } = data;

  const isInternal = mode === 'internal';
  const { subtotal, discount, labour, grandTotal } = calcTotals(
    items,
    Number(discountValue) || 0,
    discountType,
    labourCharge
  );

  const logoPath = resolveImage(settings.logo_image, '1');
  const namePath = resolveImage(settings.company_name_image, '2');

  const [logoImg, nameImg] = await Promise.all([
    prepareImageForPdf(logoPath),
    prepareImageForPdf(namePath),
  ]);

  const dateFormatted = quoteDate
    ? new Date(quoteDate + 'T00:00:00').toLocaleDateString('en-LK', {
        year: 'numeric',
        month: 'long',
        day: 'numeric',
      })
    : new Date().toLocaleDateString('en-LK');

  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ size: 'A4', margin: M });
    const chunks = [];
    doc.on('data', (c) => chunks.push(c));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);

    const pageW = doc.page.width - M * 2;
    const headerTop = M;

    const logoResult = embedPdfImage(doc, logoImg, M, headerTop, LOGO_SIZE);
    const nameResult = embedPdfImageTopRight(doc, nameImg, M, headerTop, NAME_IMAGE_SIZE);

    if (!nameResult.ok) {
      doc.fontSize(15).fillColor(COLORS.primary).text(settings.company_name || 'DPCoreXLanka', M, headerTop, {
        width: pageW,
        align: 'right',
      });
    }

    const nameH = nameResult.ok ? nameResult.h : 48;
    const contactY = headerTop + Math.max(nameH * 0.72, 44);

    doc.fontSize(8.5).fillColor(COLORS.muted);
    const contactLines = [];
    if (settings.company_address) contactLines.push(settings.company_address);
    const phone = (settings.company_phone || '').trim();
    contactLines.push(phone ? `Tel: ${phone}` : 'Tel: -');
    if (settings.company_email) contactLines.push(`Email: ${settings.company_email}`);

    doc.text(contactLines.join('\n'), M, contactY, { width: pageW, align: 'right', lineGap: 1 });

    const headerBottom = Math.max(
      logoResult.ok ? headerTop + logoResult.h : headerTop + 50,
      doc.y + 6,
      headerTop + nameH + 28
    );

    let y = headerBottom + 6;
    doc.moveTo(M, y).lineTo(M + pageW, y).strokeColor(COLORS.primary).lineWidth(2).stroke();
    y += 14;

    doc.fontSize(13).fillColor(COLORS.primary).font('Helvetica-Bold');
    doc.text('QUOTATION', M, y, { align: 'center', width: pageW });
    doc.font('Helvetica');
    y += 26;

    doc.roundedRect(M, y, pageW, 76, 4).fillColor('#f1f5f9').strokeColor(COLORS.border).lineWidth(0.5).fillAndStroke();
    doc.fillColor(COLORS.text).fontSize(9);
    const colW = pageW / 2 - 12;
    doc.font('Helvetica-Bold');
    doc.text('Customer', M + 12, y + 10, { width: colW });
    doc.text('Reference', M + 12 + colW, y + 10, { width: colW });
    doc.font('Helvetica');
    doc.text(customerName, M + 12, y + 24, { width: colW });
    doc.text(`Quotation ID: ${quoteId}`, M + 12 + colW, y + 24, { width: colW });
    doc.text(`Address: ${customerAddress || '-'}`, M + 12, y + 38, { width: pageW - 24 });
    doc.text(`Tel: ${customerPhone || '-'}`, M + 12, y + 52, { width: colW });
    doc.text(`Date: ${dateFormatted}`, M + 12 + colW, y + 52, { width: colW });
    y += 88;

    const intro =
      settings.quote_intro_letter ||
      'Dear Sir/Madam,\n\nWe write with reference to the above subject and your inquiry for the same. Please find given below is our best quotation as per your requirements and specifications.';
    doc.fontSize(9).fillColor(COLORS.muted).text(intro, M, y, { width: pageW, align: 'justify', lineGap: 2 });
    y = doc.y + 14;

    const cols = isInternal
      ? [
          { w: 34, label: 'No', align: 'center' },
          { w: pageW - 34 - 38 - 82 - 82, label: 'Description', align: 'left' },
          { w: 38, label: 'Qty', align: 'center' },
          { w: 82, label: 'Unit (LKR)', align: 'right' },
          { w: 82, label: 'Amount (LKR)', align: 'right' },
        ]
      : [
          { w: 38, label: 'No', align: 'center' },
          { w: pageW - 38 - 48, label: 'Description', align: 'left' },
          { w: 48, label: 'Qty', align: 'center' },
        ];

    const drawTableHeader = () => {
      doc.roundedRect(M, y, pageW, 22, 2).fillColor(COLORS.primary);
      doc.fontSize(8).fillColor(COLORS.white).font('Helvetica-Bold');
      let x = M;
      cols.forEach((c) => {
        doc.text(c.label, x + 4, y + 7, { width: c.w - 8, align: c.align });
        x += c.w;
      });
      doc.font('Helvetica');
      y += 22;
    };

    drawTableHeader();

    items.forEach((item, i) => {
      if (y > doc.page.height - 130) {
        doc.addPage();
        y = M;
        drawTableHeader();
      }
      const priced = item.price != null && item.price > 0;
      const amt = priced ? item.price * item.qty : null;
      let x = M;
      const rowH = 24;
      if (i % 2 === 0) doc.rect(M, y, pageW, rowH).fillColor(COLORS.rowAlt);
      doc.fillColor(COLORS.text).fontSize(8);

      const cells = isInternal
        ? [
            String(i + 1),
            item.name,
            String(item.qty),
            priced ? formatMoney(item.price) : 'On request',
            priced ? formatMoney(amt) : '-',
          ]
        : [String(i + 1), item.name, String(item.qty)];

      cells.forEach((text, ci) => {
        doc.text(text, x + 4, y + 7, { width: cols[ci].w - 8, align: cols[ci].align, lineBreak: false });
        x += cols[ci].w;
      });
      y += rowH;
    });

    y += 10;
    y = drawTotalsBlock(doc, {
      pageW,
      y,
      subtotal,
      discount,
      labour,
      grandTotal,
      discountValue,
      discountType,
      isInternal,
    });

    if (y > doc.page.height - 90) {
      doc.addPage();
      y = M;
    }

    const terms = settings.terms_and_conditions || '';
    if (terms) {
      doc.fontSize(7).fillColor(COLORS.muted).text(terms, M, y, { width: pageW, lineGap: 1 });
      y = doc.y + 14;
    }

    doc.moveTo(M, y).lineTo(M + pageW, y).strokeColor(COLORS.border).lineWidth(0.5).stroke();
    y += 12;
    doc.fontSize(9).fillColor(COLORS.text).text('Thank You.', M, y);
    y += 14;
    doc.fontSize(10).fillColor(COLORS.primary).font('Helvetica-Bold');
    doc.text('Sincerely,', M, y);
    doc.text('DPCoreXLanka', M, y + 14);
    doc.font('Helvetica');
    if (isInternal && preparedBy) {
      doc.fontSize(7).fillColor('#94a3b8').text(`Prepared by: ${preparedBy}`, M, y + 32);
    }

    doc.end();
  });
}

module.exports = { generateQuotationPdf };
