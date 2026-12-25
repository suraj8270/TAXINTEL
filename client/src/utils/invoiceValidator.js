import { findStateByCode } from './gstStates.js';

const GSTIN_CHARS = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ';
const GSTIN_REGEX = /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z]{1}[1-9A-Z]{1}Z[0-9A-Z]{1}$/;
export const VALID_GST_RATES = [0, 5, 12, 18, 28];

/**
 * Natural numeric comparator so INV-2 comes before INV-10.
 */
export function compareInvoiceNumbers(a, b) {
  return String(a || '').localeCompare(String(b || ''), undefined, {
    numeric: true,
    sensitivity: 'base',
  });
}

export function sortInvoicesByNumber(invoices = [], direction = 'asc') {
  const copy = [...invoices];
  copy.sort((a, b) => {
    const cmp = compareInvoiceNumbers(a?.invoiceNumber, b?.invoiceNumber);
    return direction === 'desc' ? -cmp : cmp;
  });
  return copy;
}

/**
 * Detects duplicate invoice numbers and missing numeric gaps in a sequence (e.g. INV-001, INV-003 -> INV-002 missing).
 */
export function analyzeInvoiceSequence(invoices = []) {
  const seen = new Map();
  const duplicates = [];
  const groups = new Map();

  for (const inv of invoices) {
    const num = String(inv?.invoiceNumber || '').trim();
    if (!num) continue;
    const key = num.toUpperCase();
    if (seen.has(key)) {
      duplicates.push(num);
    } else {
      seen.set(key, num);
    }

    const match = num.match(/^(.*?)(\d+)$/);
    if (match) {
      const prefix = match[1].toUpperCase();
      const digits = match[2];
      const seq = Number(digits);
      if (!groups.has(prefix)) {
        groups.set(prefix, { nums: new Set(), width: digits.length, samplePrefix: match[1] });
      }
      const g = groups.get(prefix);
      g.nums.add(seq);
      g.width = Math.max(g.width, digits.length);
    }
  }

  const missingNumbers = [];
  for (const g of groups.values()) {
    const sorted = Array.from(g.nums).sort((a, b) => a - b);
    if (sorted.length < 2) continue;
    for (let i = 0; i < sorted.length - 1; i += 1) {
      const cur = sorted[i];
      const next = sorted[i + 1];
      if (next - cur > 1 && next - cur <= 20) {
        for (let m = cur + 1; m < next; m += 1) {
          missingNumbers.push(`${g.samplePrefix}${String(m).padStart(g.width, '0')}`);
        }
      }
    }
  }

  return {
    duplicates: [...new Set(duplicates)],
    missingNumbers: missingNumbers.slice(0, 15),
  };
}

/**
 * Validates Indian 15-character GSTIN format and official Mod-36 checksum character.
 */
export function validateGstinDetailed(rawGstin, expectedStateCode = null) {
  const normalized = String(rawGstin || '').trim().toUpperCase();
  if (!normalized) {
    return { present: false, valid: true, checksumValid: true, normalized: '', error: null };
  }

  if (!GSTIN_REGEX.test(normalized)) {
    return {
      present: true,
      valid: false,
      checksumValid: false,
      normalized,
      error: 'Invalid 15-character GSTIN format (expected e.g. 29ABCDE1234F1Z5).',
    };
  }

  const stateCode = normalized.slice(0, 2);
  if (!findStateByCode(stateCode)) {
    return {
      present: true,
      valid: false,
      checksumValid: false,
      normalized,
      error: `GSTIN state code "${stateCode}" is not a valid Indian GST state/UT code.`,
    };
  }

  if (expectedStateCode && stateCode !== String(expectedStateCode).padStart(2, '0')) {
    return {
      present: true,
      valid: false,
      checksumValid: true,
      normalized,
      error: `GSTIN state prefix (${stateCode}) does not match selected state code (${expectedStateCode}).`,
    };
  }

  // Official GSTIN Mod-36 checksum algorithm
  let sum = 0;
  for (let i = 0; i < 14; i += 1) {
    const codePoint = GSTIN_CHARS.indexOf(normalized[i]);
    if (codePoint < 0) {
      return {
        present: true,
        valid: false,
        checksumValid: false,
        normalized,
        error: `Unexpected character "${normalized[i]}" in GSTIN.`,
      };
    }
    const factor = i % 2 === 0 ? 1 : 2;
    const product = codePoint * factor;
    sum += Math.floor(product / 36) + (product % 36);
  }
  const checkCodePoint = (36 - (sum % 36)) % 36;
  const expectedChar = GSTIN_CHARS[checkCodePoint];
  const checksumValid = normalized[14] === expectedChar;

  return {
    present: true,
    valid: true,
    checksumValid,
    expectedCheckChar: expectedChar,
    normalized,
    error: checksumValid
      ? null
      : `GSTIN checksum mismatch: last digit is "${normalized[14]}", expected "${expectedChar}". Verify the uploaded GSTIN carefully.`,
  };
}

/**
 * Reconstructs text lines accurately from a PDF document using Y/X coordinates.
 */
export async function extractStructuredLinesFromPdf(pdf) {
  const allLines = [];
  for (let pageNum = 1; pageNum <= pdf.numPages; pageNum += 1) {
    const page = await pdf.getPage(pageNum);
    const content = await page.getTextContent();
    const rowBuckets = new Map();

    for (const item of content.items || []) {
      const str = String(item.str || '').trim();
      if (!str) continue;
      const x = Array.isArray(item.transform) ? item.transform[4] : 0;
      const y = Array.isArray(item.transform) ? Math.round(item.transform[5] / 4) * 4 : 0;
      if (!rowBuckets.has(y)) rowBuckets.set(y, []);
      rowBuckets.get(y).push({ x, str });
    }

    const sortedYs = Array.from(rowBuckets.keys()).sort((a, b) => b - a);
    for (const y of sortedYs) {
      const row = rowBuckets
        .get(y)
        .sort((a, b) => a.x - b.x)
        .map((cell) => cell.str)
        .join(' ')
        .replace(/\s+/g, ' ')
        .trim();
      if (row) allLines.push(row);
    }
  }
  return allLines;
}

function extractNumberNearKeywords(lines, keywords, allowZero = false) {
  for (const line of lines) {
    const lower = line.toLowerCase();
    if (keywords.some((kw) => lower.includes(kw))) {
      const matches = [...line.matchAll(/(?:₹|rs\.?|inr)?\s*([\d,]+(?:\.\d{1,2})?)/gi)];
      if (matches.length > 0) {
        // Prefer the last amount on the line (column value) that isn't a percentage like 18%
        for (let i = matches.length - 1; i >= 0; i -= 1) {
          const m = matches[i];
          const endIdx = (m.index || 0) + m[0].length;
          if (line[endIdx] === '%') continue;
          const val = Number(m[1].replace(/,/g, ''));
          if (Number.isFinite(val) && (allowZero ? val >= 0 : val > 0)) {
            return val;
          }
        }
      }
    }
  }
  return null;
}

/**
 * Thoroughly parses reconstructed invoice lines into a structured draft with extracted tax figures.
 */
export function parseInvoiceTextToDraft(rawInput, currentValues = {}) {
  const lines = Array.isArray(rawInput)
    ? rawInput.map((l) => String(l).replace(/\s+/g, ' ').trim()).filter(Boolean)
    : String(rawInput || '')
        .replace(/\r/g, '\n')
        .split('\n')
        .map((l) => l.replace(/\s+/g, ' ').trim())
        .filter(Boolean);

  const clean = lines.join('\n');
  const hasReadableText = clean.replace(/\s+/g, '').length >= 25;

  // 1. Invoice Number
  let invoiceNumber = '';
  for (const line of lines) {
    const m = line.match(
      /\b(?:tax\s*invoice|invoice|inv|bill|voucher)\s*(?:no\.?|number|num|#)?\s*[:\-–]\s*([A-Z0-9][A-Z0-9\-/]{1,28})\b/i
    ) ||
      line.match(
        /\b(?:tax\s*invoice|invoice)\s*(?:no\.?|number|num|#)\s+([A-Z0-9][A-Z0-9\-/]{1,28})\b/i
      );
    if (m && !/^(date|gstin|amount|total|value|page|state|code)$/i.test(m[1])) {
      invoiceNumber = m[1].trim();
      break;
    }
  }

  // 2. Invoice Date
  let invoiceDate = currentValues.invoiceDate || '';
  const dateMatch =
    clean.match(
      /(?:invoice\s*date|inv\.?\s*date|date)\s*[:\-–]?\s*(\d{1,2}[/\-.]\d{1,2}[/\-.]\d{2,4}|\d{4}[/\-.]\d{2}[/\-.]\d{2}|\d{1,2}\s+[A-Za-z]{3,9}\s+\d{4})/i
    ) || clean.match(/\b(\d{4}-\d{2}-\d{2})\b/);
  if (dateMatch) {
    invoiceDate = dateMatch[1].trim();
  }

  // 3. GSTINs (unique valid-pattern matches)
  const gstinMatches = [
    ...new Set(
      (clean.match(/\b\d{2}[A-Z]{5}\d{4}[A-Z]{1}[1-9A-Z]{1}Z[0-9A-Z]{1}\b/gi) || []).map((g) =>
        g.toUpperCase()
      )
    ),
  ];
  const supplierGstin = gstinMatches[0] || '';
  const customerGstin = gstinMatches[1] || '';

  const supplierStateCode = /^\d{2}/.test(supplierGstin)
    ? supplierGstin.slice(0, 2)
    : currentValues.supplierStateCode || '29';

  // Explicit Place of Supply state code if mentioned
  let placeOfSupplyStateCode = /^\d{2}/.test(customerGstin)
    ? customerGstin.slice(0, 2)
    : currentValues.placeOfSupplyStateCode || supplierStateCode;
  const posMatch = clean.match(/place\s*of\s*supply[^\n]{0,40}?\b(0[1-9]|[12]\d|3[0-8])\b/i);
  if (posMatch && findStateByCode(posMatch[1])) {
    placeOfSupplyStateCode = posMatch[1];
  }

  // 4. HSN / SAC Code
  let hsnSac = '';
  const hsnMatch = clean.match(/\b(?:hsn|sac)(?:\s*\/\s*sac|\s*code)?\s*[:\-–]?\s*(\d{4,8})\b/i);
  if (hsnMatch) {
    hsnSac = hsnMatch[1];
  }

  // 5. GST Rate
  let gstRate = Number(currentValues.gstRate || 18);
  let gstRateFound = false;
  const gstRateMatch =
    clean.match(/(?:gst|igst)\s*(?:rate|@)?\s*[:\-–]?\s*\b(0|5|12|18|28)\s*%/i) ||
    clean.match(/\b(5|12|18|28)\s*%\s*(?:gst|igst)/i);
  if (gstRateMatch) {
    gstRate = Number(gstRateMatch[1]);
    gstRateFound = true;
  } else {
    const halfRateMatch = clean.match(/(?:cgst|sgst|utgst)[^%\n]{0,18}?\b(2\.5|6|9|14)\s*%/i);
    if (halfRateMatch) {
      gstRate = Number(halfRateMatch[1]) * 2;
      gstRateFound = true;
    }
  }

  // 6. Extracted amounts for math cross-check
  const printedTaxableValue = extractNumberNearKeywords(lines, [
    'taxable value',
    'taxable amount',
    'net taxable',
    'subtotal',
    'sub total',
    'sub-total',
    'total taxable',
    'base amount',
  ]);
  const printedCgst = extractNumberNearKeywords(lines, ['cgst'], true);
  const printedSgst = extractNumberNearKeywords(lines, ['sgst', 'utgst'], true);
  const printedIgst = extractNumberNearKeywords(lines, ['igst'], true);
  const printedTotalGst = extractNumberNearKeywords(lines, [
    'total gst',
    'total tax',
    'gst amount',
    'tax amount',
  ]);
  const printedGrandTotal = extractNumberNearKeywords(lines, [
    'grand total',
    'invoice total',
    'total invoice value',
    'total amount payable',
    'net payable',
    'total payable',
  ]);

  let taxableValue = printedTaxableValue ?? 0;
  if (!taxableValue && printedGrandTotal && gstRate >= 0) {
    taxableValue = Number((printedGrandTotal / (1 + gstRate / 100)).toFixed(2));
  }

  // 7. Party Names
  let customerName = currentValues.customerName || '';
  for (let i = 0; i < lines.length; i += 1) {
    const m = lines[i].match(
      /^(?:bill\s*to|billed\s*to|customer(?:\s*name)?|buyer|recipient|client)\s*[:\-–]?\s*(.*)$/i
    );
    if (m) {
      const inlineVal = m[1].trim();
      const nextLine =
        lines[i + 1] && !/^(gstin|address|state|phone|email|pan|place)/i.test(lines[i + 1])
          ? lines[i + 1].trim()
          : '';
      const candidate = inlineVal || nextLine;
      if (candidate) {
        customerName = candidate.slice(0, 80);
        break;
      }
    }
  }

  let supplierName = currentValues.supplierName || '';
  for (let i = 0; i < lines.length; i += 1) {
    const m = lines[i].match(
      /^(?:seller|supplier|vendor|from|billed\s*by)\s*[:\-–]?\s*(.*)$/i
    );
    if (m) {
      const inlineVal = m[1].trim();
      const nextLine =
        lines[i + 1] && !/^(gstin|address|state|phone|email|pan)/i.test(lines[i + 1])
          ? lines[i + 1].trim()
          : '';
      const candidate = inlineVal || nextLine;
      if (candidate) {
        supplierName = candidate.slice(0, 80);
        break;
      }
    }
  }

  // 8. Flags
  const isReverseCharge = /reverse\s*charge\s*[:\-–]?\s*(yes|applicable|y\b)/i.test(clean);
  const isSezSupply = /\bsez\b|special\s*economic\s*zone/i.test(clean);

  const looksLikeInvoice =
    lines.some((l) => /\b(tax\s*invoice|invoice|gstin|taxable|cgst|sgst|igst|hsn|sac)\b/i.test(l)) ||
    gstinMatches.length > 0;

  return {
    hasReadableText,
    looksLikeInvoice,
    invoiceNumber: invoiceNumber || currentValues.invoiceNumber || '',
    invoiceNumberDetected: Boolean(invoiceNumber),
    invoiceDate,
    supplierName,
    supplierGstin,
    customerName,
    customerGstin,
    hsnSac,
    taxPeriod: currentValues.taxPeriod || '2026-27',
    supplierStateCode,
    placeOfSupplyStateCode,
    taxableValue: taxableValue || Number(currentValues.taxableValue || 0),
    gstRate,
    gstRateFound,
    isReverseCharge,
    isSezSupply,
    printedAmounts: {
      taxableValue: printedTaxableValue,
      cgst: printedCgst,
      sgst: printedSgst,
      igst: printedIgst,
      totalGst: printedTotalGst,
      grandTotal: printedGrandTotal,
    },
    rawLinesCount: lines.length,
    rawSnippet: clean.slice(0, 500),
  };
}

/**
 * Full 12-point statutory & math verification scan for uploaded PDFs and manual invoice entries.
 */
export function validateInvoiceData(data = {}, existingInvoices = [], options = {}) {
  const mode = options.mode === 'purchase' ? 'purchase' : 'sales';
  const fromPdf = Boolean(options.fromPdf);
  const checks = [];

  const push = (id, label, level, detail) => {
    checks.push({ id, label, level, detail });
  };

  // 1. PDF readable text check
  if (fromPdf) {
    if (data.hasReadableText === false) {
      push(
        'pdf_text',
        'PDF Text Layer',
        'error',
        'No readable text detected — this appears to be a scanned/image-only PDF. Enter values manually.'
      );
    } else {
      push(
        'pdf_text',
        'PDF Text Layer',
        'pass',
        `Extracted ${data.rawLinesCount || 1} structured text lines successfully.`
      );
    }

    if (data.looksLikeInvoice === false) {
      push(
        'doc_type',
        'Invoice Document Check',
        'error',
        'Uploaded PDF does not contain standard GST Tax Invoice keywords (Invoice / GSTIN / Taxable / CGST / SGST / IGST).'
      );
    } else {
      push(
        'doc_type',
        'Invoice Document Check',
        'pass',
        'Confirmed standard GST Tax Invoice markers in document.'
      );
    }
  }

  // 2. Invoice Number check & duplicate detection
  const invNo = String(data.invoiceNumber || '').trim();
  if (!invNo) {
    push('inv_no', 'Invoice Number', 'error', 'Invoice number is mandatory (Rule 46 CGST Rules).');
  } else if (invNo.length > 16) {
    push(
      'inv_no',
      'Invoice Number Length',
      'warning',
      `Invoice number "${invNo}" exceeds the 16-character GST Rule 46(b) limit.`
    );
  } else {
    push('inv_no', 'Invoice Number', 'pass', `Invoice number "${invNo}" satisfies GST Rule 46(b).`);
  }

  if (invNo && existingInvoices.length > 0) {
    const dup = existingInvoices.find(
      (i) => String(i.invoiceNumber || '').trim().toUpperCase() === invNo.toUpperCase()
    );
    if (dup) {
      push(
        'dup_inv',
        'Duplicate Check',
        'error',
        `Invoice number "${invNo}" already exists in your register! Change it before saving.`
      );
    } else {
      push('dup_inv', 'Duplicate Check', 'pass', 'Unique invoice number in current register.');
    }
  }

  // 3. Party Name & Date
  const partyName = String(mode === 'purchase' ? data.supplierName : data.customerName || '').trim();
  if (!partyName || partyName === 'Customer') {
    push(
      'party',
      mode === 'purchase' ? 'Supplier Name' : 'Customer Name',
      'warning',
      'Party name is missing or generic. Confirm it matches the invoice.'
    );
  } else {
    push(
      'party',
      mode === 'purchase' ? 'Supplier Name' : 'Customer Name',
      'pass',
      `Party identified: ${partyName}`
    );
  }

  if (!data.invoiceDate) {
    push(
      'inv_date',
      'Invoice Date',
      'warning',
      'Invoice date not provided/detected. Add date for audit-ready Excel records.'
    );
  } else {
    push('inv_date', 'Invoice Date', 'pass', `Date recorded: ${data.invoiceDate}`);
  }

  // 4. GSTIN Format + Mod-36 Checksum
  const primaryGstin = mode === 'purchase' ? data.supplierGstin : data.customerGstin;
  const gstinLabel = mode === 'purchase' ? 'Supplier GSTIN' : 'Customer GSTIN';
  const gstinCheck = validateGstinDetailed(primaryGstin);
  if (!gstinCheck.present) {
    push(
      'gstin',
      gstinLabel,
      mode === 'purchase' ? 'warning' : 'warning',
      mode === 'purchase'
        ? 'No supplier GSTIN found — ITC cannot be claimed without a valid 15-char GSTIN (Sec 16(2)).'
        : 'No customer GSTIN (treated as B2C supply).'
    );
  } else if (!gstinCheck.valid) {
    push('gstin', gstinLabel, 'error', gstinCheck.error);
  } else if (!gstinCheck.checksumValid) {
    push('gstin', gstinLabel, 'warning', gstinCheck.error);
  } else {
    push('gstin', gstinLabel, 'pass', `Valid GSTIN & Mod-36 checksum (${gstinCheck.normalized}).`);
  }

  // 5. State Codes & Cross-Check
  const supState = findStateByCode(data.supplierStateCode);
  const posState = findStateByCode(data.placeOfSupplyStateCode);
  if (!supState) {
    push(
      'sup_state',
      'Supplier State Code',
      'error',
      `Invalid supplier state code "${data.supplierStateCode}".`
    );
  } else if (!posState) {
    push(
      'pos_state',
      'Place of Supply Code',
      'error',
      `Invalid Place of Supply code "${data.placeOfSupplyStateCode}".`
    );
  } else {
    push(
      'state_codes',
      'State Codes',
      'pass',
      `${supState.code} (${supState.label}) → ${posState.code} (${posState.label})`
    );
  }

  if (
    data.supplierGstin &&
    supState &&
    String(data.supplierGstin).trim().slice(0, 2) !== supState.code
  ) {
    push(
      'sup_prefix',
      'Supplier GSTIN vs State',
      'error',
      `Supplier GSTIN starts with "${String(data.supplierGstin).slice(0, 2)}" but Supplier State is "${supState.code}".`
    );
  }

  if (
    mode === 'sales' &&
    data.customerGstin &&
    posState &&
    /^\d{2}/.test(data.customerGstin) &&
    String(data.customerGstin).trim().slice(0, 2) !== posState.code
  ) {
    push(
      'cust_prefix',
      'Customer GSTIN vs POS',
      'warning',
      `Customer GSTIN state (${String(data.customerGstin).slice(0, 2)}) differs from Place of Supply (${posState.code}). Valid only for ship-to/immovable/services exceptions under IGST Sec 10/12.`
    );
  }

  // 6. Taxable Value & GST Slab
  const taxable = Number(data.taxableValue || 0);
  const rate = Number(data.gstRate);
  if (!Number.isFinite(taxable) || taxable <= 0) {
    push('taxable', 'Taxable Value', 'error', 'Taxable value must be greater than ₹0.');
  } else {
    push('taxable', 'Taxable Value', 'pass', `Taxable value: ₹${taxable.toLocaleString('en-IN')}`);
  }

  if (!VALID_GST_RATES.includes(rate)) {
    push(
      'gst_rate',
      'GST Rate Slab',
      'error',
      `Invalid GST rate "${data.gstRate}%". Allowed slabs: 0%, 5%, 12%, 18%, 28%.`
    );
  } else {
    push('gst_rate', 'GST Rate Slab', 'pass', `Valid GST slab: ${rate}%.`);
  }

  // 7. Recomputed Statutory Tax Math Cross-Check against PDF printed values
  if (taxable > 0 && VALID_GST_RATES.includes(rate) && supState && posState) {
    const isInterState = Boolean(data.isSezSupply) || supState.code !== posState.code;
    const expectedTotalGst = Number(((taxable * rate) / 100).toFixed(2));
    const expectedGrandTotal = Number((taxable + expectedTotalGst).toFixed(2));
    const expectedCgst = isInterState ? 0 : Number((expectedTotalGst / 2).toFixed(2));
    const expectedSgst = isInterState ? 0 : Number((expectedTotalGst - expectedCgst).toFixed(2));
    const expectedIgst = isInterState ? expectedTotalGst : 0;

    const printed = data.printedAmounts || {};
    const tolerance = 1.5; // Allow ₹1.50 invoice rounding variance

    if (printed.grandTotal !== null && printed.grandTotal !== undefined) {
      const diff = Math.abs(printed.grandTotal - expectedGrandTotal);
      if (diff > tolerance) {
        push(
          'math_total',
          'PDF Total Math Check',
          'error',
          `PDF Grand Total (₹${printed.grandTotal.toLocaleString('en-IN')}) does NOT match Taxable + GST (₹${expectedGrandTotal.toLocaleString('en-IN')}) — difference of ₹${diff.toFixed(2)}.`
        );
      } else {
        push(
          'math_total',
          'PDF Total Math Check',
          'pass',
          `Grand Total matches recomputed ₹${expectedGrandTotal.toLocaleString('en-IN')}.`
        );
      }
    }

    if (printed.totalGst !== null && printed.totalGst !== undefined) {
      const diff = Math.abs(printed.totalGst - expectedTotalGst);
      if (diff > tolerance) {
        push(
          'math_gst',
          'PDF GST Amount Check',
          'error',
          `PDF Total GST (₹${printed.totalGst.toLocaleString('en-IN')}) differs from ${rate}% of Taxable Value (₹${expectedTotalGst.toLocaleString('en-IN')}) by ₹${diff.toFixed(2)}.`
        );
      }
    }

    if (isInterState && printed.cgst && printed.cgst > tolerance) {
      push(
        'tax_head',
        'Inter-State Tax Head',
        'error',
        `Inter-state/SEZ supply should charge IGST (₹${expectedIgst.toLocaleString('en-IN')}), NOT CGST/SGST!`
      );
    } else if (!isInterState && printed.igst && printed.igst > tolerance) {
      push(
        'tax_head',
        'Intra-State Tax Head',
        'error',
        `Intra-state supply should charge CGST (₹${expectedCgst.toLocaleString('en-IN')}) + SGST/UTGST (₹${expectedSgst.toLocaleString('en-IN')}), NOT IGST!`
      );
    } else if (fromPdf && (printed.cgst || printed.sgst || printed.igst)) {
      push(
        'tax_head',
        'Tax Head Alignment',
        'pass',
        isInterState
          ? 'IGST head correctly applied for inter-state/SEZ supply.'
          : 'CGST/SGST split correctly applied for intra-state supply.'
      );
    }
  }

  // 8. HSN / SAC check
  if (!data.hsnSac) {
    push(
      'hsn',
      'HSN / SAC Code',
      'warning',
      'HSN/SAC code not detected. Mandatory on GST tax invoices for turnover > ₹1.5 Cr.'
    );
  } else {
    push('hsn', 'HSN / SAC Code', 'pass', `HSN/SAC: ${data.hsnSac}`);
  }

  const errors = checks.filter((c) => c.level === 'error');
  const warnings = checks.filter((c) => c.level === 'warning');
  const status = errors.length > 0 ? 'error' : warnings.length > 0 ? 'warning' : 'verified';

  const penalty = errors.length * 22 + warnings.length * 7;
  const score = Math.max(0, Math.min(100, 100 - penalty));

  return {
    status,
    score,
    checks,
    errors,
    warnings,
    notes: [...errors, ...warnings].map((c) => `[${c.level.toUpperCase()}] ${c.detail}`),
  };
}
