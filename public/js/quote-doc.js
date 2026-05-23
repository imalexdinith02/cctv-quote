function imgWithFallback(src, fallback, alt) {
  const s = escapeHtml(src || fallback);
  const fb = escapeHtml(fallback || src);
  return `<img src="${s}" alt="${escapeHtml(alt || '')}" data-fallback="${fb}" onerror="if(this.dataset.fallback)this.src=this.dataset.fallback">`;
}

function calcTotals(lines, discountValue, discountType, labourCharge) {
  let subtotal = 0;
  lines.forEach(({ product, qty }) => {
    if (product.price != null && product.price > 0) subtotal += product.price * qty;
  });
  let discount = 0;
  if (discountValue > 0) {
    discount = discountType === 'percent' ? (subtotal * discountValue) / 100 : discountValue;
  }
  const labour = Number(labourCharge) || 0;
  const grandTotal = Math.max(0, subtotal - discount + labour);
  return { subtotal, discount, labour, grandTotal };
}

function buildQuoteHtml(data) {
  const {
    mode, settings, quoteId, customerName, customerAddress, customerPhone, quoteDate,
    lines, discountValue, discountType, labourCharge, preparedBy,
  } = data;

  const isInternal = mode === 'internal';
  const logo = settings.logo_image || '/assets/1.png';
  const logoFb = '/assets/1.svg';
  const nameImg = settings.company_name_image || '/assets/2.png';
  const nameFb = '/assets/2.svg';
  const addr = settings.company_address || '';
  const phone = settings.company_phone || '';
  const email = settings.company_email || '';
  const intro = settings.quote_intro_letter || '';
  const terms = settings.terms_and_conditions || '';

  const { subtotal, discount, labour, grandTotal } = calcTotals(
    lines, Number(discountValue) || 0, discountType, labourCharge
  );

  const dateFormatted = quoteDate
    ? new Date(quoteDate + 'T00:00:00').toLocaleDateString('en-LK', { year: 'numeric', month: 'long', day: 'numeric' })
    : new Date().toLocaleDateString('en-LK');

  const tableHead = isInternal
    ? `<tr><th class="num">Item No</th><th>Description</th><th class="num">Qty</th><th class="r">Unit Price (LKR)</th><th class="r">Amount (LKR)</th></tr>`
    : `<tr><th class="num">Item No</th><th>Description</th><th class="num">Qty</th></tr>`;

  const tableRows = lines.map(({ product: p, qty }, i) => {
    const priced = p.price != null && p.price > 0;
    const unit = priced ? p.price : null;
    const amt = priced ? unit * qty : null;
    const desc = p.description
      ? `${escapeHtml(p.name)}<br><span style="font-size:8pt;color:#64748b">${escapeHtml(p.description)}</span>`
      : escapeHtml(p.name);

    if (isInternal) {
      return `<tr><td class="num">${i + 1}</td><td>${desc}</td><td class="num">${qty}</td><td class="r">${priced ? formatMoney(unit) : 'On request'}</td><td class="r">${priced ? formatMoney(amt) : '—'}</td></tr>`;
    }
    return `<tr><td class="num">${i + 1}</td><td>${desc}</td><td class="num">${qty}</td></tr>`;
  }).join('');

  const totalsBlock = isInternal
    ? `<div class="qd-totals">
        <div class="row"><span>Subtotal</span><span>${formatMoney(subtotal)}</span></div>
        ${discount > 0 ? `<div class="row"><span>Discount${discountType === 'percent' ? ` (${discountValue}%)` : ''}</span><span>− ${formatMoney(discount)}</span></div>` : ''}
        ${labour > 0 ? `<div class="row"><span>Labour / Installation</span><span>${formatMoney(labour)}</span></div>` : ''}
        <div class="row grand"><span>Grand Total</span><span>${formatMoney(grandTotal)}</span></div>
      </div>`
    : `<div class="qd-totals"><div class="row grand"><span>Grand Total</span><span>${formatMoney(grandTotal)}</span></div></div>`;

  return `
    <div class="quote-doc">
      <div class="qd-header">
        <div class="qd-logo">${imgWithFallback(logo, logoFb, 'Logo')}</div>
        <div class="qd-brand">
          ${imgWithFallback(nameImg, nameFb, 'Company')}
          <div class="qd-contact">
            ${addr ? `${escapeHtml(addr)}<br>` : ''}
            ${phone ? `Tel: ${escapeHtml(phone)}<br>` : ''}
            ${email ? `Email: ${escapeHtml(email)}` : ''}
          </div>
        </div>
      </div>
      <div class="qd-title">QUOTATION</div>
      <div class="qd-customer">
        <div><strong>Customer Name</strong> ${escapeHtml(customerName)}</div>
        <div><strong>Quotation ID</strong> ${escapeHtml(quoteId)}</div>
        <div class="full"><strong>Address</strong> ${escapeHtml(customerAddress || '—')}</div>
        <div><strong>Telephone</strong> ${escapeHtml(customerPhone || '—')}</div>
        <div><strong>Date</strong> ${escapeHtml(dateFormatted)}</div>
      </div>
      <div class="qd-letter">${escapeHtml(intro)}</div>
      <table class="qd-table"><thead>${tableHead}</thead><tbody>${tableRows}</tbody></table>
      ${totalsBlock}
      <div class="qd-terms">${escapeHtml(terms)}</div>
      <div class="qd-closing">
        <p>Thank You.</p>
        <p class="sign">Sincerely,<br>DPCoreXLanka</p>
        ${isInternal && preparedBy ? `<p style="font-size:8pt;color:#64748b;margin-top:12px">Prepared by: ${escapeHtml(preparedBy)} · Internal copy</p>` : ''}
      </div>
    </div>`;
}

function waitForImages(container) {
  const imgs = [...container.querySelectorAll('img')];
  return Promise.all(
    imgs.map(
      (img) =>
        new Promise((resolve) => {
          if (img.complete) return resolve();
          img.onload = resolve;
          img.onerror = resolve;
        })
    )
  );
}

async function generatePdf(html, filename) {
  if (typeof html2pdf === 'undefined') {
    throw new Error('PDF library not loaded. Refresh the page or check that /vendor/html2pdf.bundle.min.js exists.');
  }

  const wrap = document.getElementById('quoteDocument');
  wrap.innerHTML = html;
  wrap.classList.add('pdf-render-host');

  const element = wrap.querySelector('.quote-doc');
  if (!element) {
    wrap.classList.remove('pdf-render-host');
    wrap.innerHTML = '';
    throw new Error('Could not build quotation document.');
  }

  try {
    await waitForImages(wrap);
    await new Promise((r) => setTimeout(r, 150));

    await html2pdf()
      .set({
        margin: [10, 10, 12, 10],
        filename: filename.replace(/[<>:"/\\|?*]/g, '_'),
        image: { type: 'jpeg', quality: 0.95 },
        html2canvas: {
          scale: 2,
          useCORS: true,
          allowTaint: true,
          logging: false,
          scrollX: 0,
          scrollY: 0,
          windowWidth: element.scrollWidth,
          windowHeight: element.scrollHeight,
        },
        jsPDF: { unit: 'mm', format: 'a4', orientation: 'portrait' },
        pagebreak: { mode: ['avoid-all', 'css', 'legacy'] },
      })
      .from(element)
      .save();
  } finally {
    wrap.classList.remove('pdf-render-host');
    wrap.innerHTML = '';
  }
}
