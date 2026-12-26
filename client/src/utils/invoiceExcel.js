import { sortInvoicesByNumber } from './invoiceValidator';

function stripControlChars(str) {
  let out = '';
  for (let i = 0; i < str.length; i += 1) {
    const code = str.charCodeAt(i);
    if (
      code === 9 ||
      code === 10 ||
      code === 13 ||
      code >= 32
    ) {
      out += str[i];
    }
  }
  return out;
}

function xmlEscape(val) {
  return stripControlChars(String(val ?? ''))
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function rupees(paise) {
  return Number(((Number(paise) || 0) / 100).toFixed(2));
}

function buildWorksheetXml(name, columns, rows, includeTotals = true) {
  const safeName = xmlEscape(name).slice(0, 31);
  const colDefs = columns
    .map((c) => `<Column ss:AutoFitWidth="0" ss:Width="${c.width || 110}"/>`)
    .join('');

  const headerCells = columns
    .map((c) => `<Cell ss:StyleID="Header"><Data ss:Type="String">${xmlEscape(c.label)}</Data></Cell>`)
    .join('');

  const dataRowsXml = rows
    .map((row, idx) => {
      const styleBase = idx % 2 === 1 ? 'RowAlt' : 'Row';
      const cells = columns
        .map((c) => {
          const val = row[c.key];
          if (c.type === 'number' || c.type === 'currency') {
            const num = Number(val) || 0;
            const style = c.type === 'currency' ? `${styleBase}Num` : `${styleBase}Center`;
            return `<Cell ss:StyleID="${style}"><Data ss:Type="Number">${num}</Data></Cell>`;
          }
          if (c.type === 'status') {
            const st = String(val || 'verified').toLowerCase();
            const stStyle =
              st === 'error' ? 'StatusErr' : st === 'warning' ? 'StatusWarn' : 'StatusOk';
            return `<Cell ss:StyleID="${stStyle}"><Data ss:Type="String">${xmlEscape(
              st.toUpperCase()
            )}</Data></Cell>`;
          }
          return `<Cell ss:StyleID="${styleBase}"><Data ss:Type="String">${xmlEscape(
            val ?? ''
          )}</Data></Cell>`;
        })
        .join('');
      return `<Row ss:Height="20">${cells}</Row>`;
    })
    .join('');

  let totalsRowXml = '';
  if (includeTotals && rows.length > 0) {
    const rowCount = rows.length;
    const totalCells = columns
      .map((c, idx) => {
        if (idx === 0) {
          return `<Cell ss:StyleID="Total"><Data ss:Type="String">TOTAL (${rowCount})</Data></Cell>`;
        }
        if (c.sum) {
          // Live Excel formula summing the rows directly above this Totals row!
          return `<Cell ss:StyleID="TotalNum" ss:Formula="=SUM(R[-${rowCount}]C:R[-1]C)"><Data ss:Type="Number">0</Data></Cell>`;
        }
        return `<Cell ss:StyleID="Total"><Data ss:Type="String"></Data></Cell>`;
      })
      .join('');
    totalsRowXml = `<Row ss:Height="24">${totalCells}</Row>`;
  }

  return `
  <Worksheet ss:Name="${safeName}">
    <Table ss:DefaultRowHeight="19">
      ${colDefs}
      <Row ss:Height="26">${headerCells}</Row>
      ${dataRowsXml}
      ${totalsRowXml}
    </Table>
    <WorksheetOptions xmlns="urn:schemas-microsoft-com:office:excel">
      <FreezePanes/>
      <FrozenNoSplit/>
      <SplitHorizontal>1</SplitHorizontal>
      <TopRowBottomPane>1</TopRowBottomPane>
      <ActivePane>2</ActivePane>
    </WorksheetOptions>
  </Worksheet>`;
}

const SALES_COLUMNS = [
  { key: 'sno', label: 'S.No', type: 'number', width: 48 },
  { key: 'invoiceNumber', label: 'Invoice No.', type: 'string', width: 120 },
  { key: 'invoiceDate', label: 'Invoice Date', type: 'string', width: 95 },
  { key: 'partyName', label: 'Customer Name', type: 'string', width: 165 },
  { key: 'gstin', label: 'Customer GSTIN', type: 'string', width: 135 },
  { key: 'supplierStateCode', label: 'Supplier State', type: 'string', width: 85 },
  { key: 'placeOfSupplyStateCode', label: 'Place of Supply', type: 'string', width: 90 },
  { key: 'supplyType', label: 'Supply Type', type: 'string', width: 95 },
  { key: 'hsnSac', label: 'HSN / SAC', type: 'string', width: 85 },
  { key: 'taxableValue', label: 'Taxable Value (₹)', type: 'currency', width: 115, sum: true },
  { key: 'gstRate', label: 'GST %', type: 'number', width: 58 },
  { key: 'cgst', label: 'CGST (₹)', type: 'currency', width: 95, sum: true },
  { key: 'sgst', label: 'SGST/UTGST (₹)', type: 'currency', width: 105, sum: true },
  { key: 'igst', label: 'IGST (₹)', type: 'currency', width: 95, sum: true },
  { key: 'totalGst', label: 'Total GST (₹)', type: 'currency', width: 105, sum: true },
  { key: 'totalInvoiceValue', label: 'Invoice Total (₹)', type: 'currency', width: 120, sum: true },
  { key: 'verificationStatus', label: 'Verification', type: 'status', width: 92 },
  { key: 'notes', label: 'Audit Notes', type: 'string', width: 220 },
];

const PURCHASE_COLUMNS = [
  { key: 'sno', label: 'S.No', type: 'number', width: 48 },
  { key: 'invoiceNumber', label: 'Voucher No.', type: 'string', width: 120 },
  { key: 'invoiceDate', label: 'Voucher Date', type: 'string', width: 95 },
  { key: 'partyName', label: 'Supplier Name', type: 'string', width: 165 },
  { key: 'gstin', label: 'Supplier GSTIN', type: 'string', width: 135 },
  { key: 'expenseCategory', label: 'Expense Category', type: 'string', width: 145 },
  { key: 'itcStatus', label: 'ITC Status', type: 'string', width: 105 },
  { key: 'supplierStateCode', label: 'Supplier State', type: 'string', width: 85 },
  { key: 'placeOfSupplyStateCode', label: 'Place of Supply', type: 'string', width: 90 },
  { key: 'supplyType', label: 'Supply Type', type: 'string', width: 95 },
  { key: 'taxableValue', label: 'Taxable Value (₹)', type: 'currency', width: 115, sum: true },
  { key: 'gstRate', label: 'GST %', type: 'number', width: 58 },
  { key: 'cgst', label: 'CGST (₹)', type: 'currency', width: 95, sum: true },
  { key: 'sgst', label: 'SGST/UTGST (₹)', type: 'currency', width: 105, sum: true },
  { key: 'igst', label: 'IGST (₹)', type: 'currency', width: 95, sum: true },
  { key: 'totalGst', label: 'Total GST (₹)', type: 'currency', width: 105, sum: true },
  { key: 'totalInvoiceValue', label: 'Invoice Total (₹)', type: 'currency', width: 120, sum: true },
  { key: 'verificationStatus', label: 'Verification', type: 'status', width: 92 },
  { key: 'notes', label: 'Blocked / Audit Notes', type: 'string', width: 220 },
];

function mapSalesRows(salesInvoices = []) {
  return sortInvoicesByNumber(salesInvoices, 'asc').map((inv, idx) => ({
    sno: idx + 1,
    invoiceNumber: inv.invoiceNumber || '',
    invoiceDate: inv.invoiceDate || (inv.createdAt ? String(inv.createdAt).slice(0, 10) : ''),
    partyName: inv.customerName || '',
    gstin: inv.customerGstin || '',
    supplierStateCode: inv.supplierStateCode || '',
    placeOfSupplyStateCode: inv.placeOfSupplyStateCode || '',
    supplyType: String(inv.supplyType || 'intra_state').toUpperCase(),
    hsnSac: inv.hsnSac || '',
    taxableValue: rupees(inv.taxableValuePaise),
    gstRate: Number(inv.gstRate ?? 0),
    cgst: rupees(inv.cgstPaise),
    sgst: rupees(inv.sgstPaise ?? inv.sgstOrUtgstPaise),
    igst: rupees(inv.igstPaise),
    totalGst: rupees(inv.totalGstPaise),
    totalInvoiceValue: rupees(inv.totalInvoiceValuePaise),
    verificationStatus: inv.verificationStatus || 'verified',
    notes: Array.isArray(inv.verificationNotes) ? inv.verificationNotes.join(' | ') : '',
  }));
}

function mapPurchaseRows(purchaseInvoices = []) {
  return sortInvoicesByNumber(purchaseInvoices, 'asc').map((inv, idx) => ({
    sno: idx + 1,
    invoiceNumber: inv.invoiceNumber || '',
    invoiceDate: inv.invoiceDate || (inv.createdAt ? String(inv.createdAt).slice(0, 10) : ''),
    partyName: inv.supplierName || '',
    gstin: inv.supplierGstin || '',
    expenseCategory: inv.expenseCategory || 'general_business',
    itcStatus: String(inv.itcStatus || 'eligible').toUpperCase(),
    supplierStateCode: inv.supplierStateCode || '',
    placeOfSupplyStateCode: inv.placeOfSupplyStateCode || '',
    supplyType: String(inv.supplyType || 'intra_state').toUpperCase(),
    taxableValue: rupees(inv.taxableValuePaise),
    gstRate: Number(inv.gstRate ?? 0),
    cgst: rupees(inv.cgstPaise),
    sgst: rupees(inv.sgstPaise ?? inv.sgstOrUtgstPaise),
    igst: rupees(inv.igstPaise),
    totalGst: rupees(inv.totalGstPaise),
    totalInvoiceValue: rupees(inv.totalInvoiceValuePaise),
    verificationStatus: inv.verificationStatus || 'verified',
    notes: [
      inv.blockedReason || '',
      ...(Array.isArray(inv.verificationNotes) ? inv.verificationNotes : []),
    ]
      .filter(Boolean)
      .join(' | '),
  }));
}

/**
 * Generates & downloads a genuine multi-sheet Excel workbook (.xls SpreadsheetML XML)
 * with all tax invoices sorted strictly by Invoice Number and live =SUM(...) formulas.
 */
export function exportInvoicesToExcel({
  salesInvoices = [],
  purchaseInvoices = [],
  fileName = `TaxIntel-GST-Register-${new Date().toISOString().slice(0, 10)}.xls`,
  primarySheet = 'sales',
}) {
  const salesRows = mapSalesRows(salesInvoices);
  const purchaseRows = mapPurchaseRows(purchaseInvoices);

  const totalOutIgst = salesRows.reduce((s, r) => s + r.igst, 0);
  const totalOutCgst = salesRows.reduce((s, r) => s + r.cgst, 0);
  const totalOutSgst = salesRows.reduce((s, r) => s + r.sgst, 0);
  const totalOutTaxable = salesRows.reduce((s, r) => s + r.taxableValue, 0);

  const eligiblePurchases = purchaseRows.filter((r) => r.itcStatus === 'ELIGIBLE');
  const blockedPurchases = purchaseRows.filter((r) => r.itcStatus !== 'ELIGIBLE');
  const totalInIgst = eligiblePurchases.reduce((s, r) => s + r.igst, 0);
  const totalInCgst = eligiblePurchases.reduce((s, r) => s + r.cgst, 0);
  const totalInSgst = eligiblePurchases.reduce((s, r) => s + r.sgst, 0);

  const summaryCols = [
    { key: 'metric', label: 'GST Register Summary Metric', type: 'string', width: 260 },
    { key: 'igst', label: 'IGST (₹)', type: 'currency', width: 120 },
    { key: 'cgst', label: 'CGST (₹)', type: 'currency', width: 120 },
    { key: 'sgst', label: 'SGST/UTGST (₹)', type: 'currency', width: 120 },
    { key: 'total', label: 'Total (₹)', type: 'currency', width: 130 },
  ];
  const summaryRows = [
    {
      metric: `Sales Taxable Turnover (${salesRows.length} invoices)`,
      igst: 0,
      cgst: 0,
      sgst: 0,
      total: Number(totalOutTaxable.toFixed(2)),
    },
    {
      metric: 'Output GST Liability',
      igst: Number(totalOutIgst.toFixed(2)),
      cgst: Number(totalOutCgst.toFixed(2)),
      sgst: Number(totalOutSgst.toFixed(2)),
      total: Number((totalOutIgst + totalOutCgst + totalOutSgst).toFixed(2)),
    },
    {
      metric: `Eligible Input Tax Credit (${eligiblePurchases.length} vouchers)`,
      igst: Number(totalInIgst.toFixed(2)),
      cgst: Number(totalInCgst.toFixed(2)),
      sgst: Number(totalInSgst.toFixed(2)),
      total: Number((totalInIgst + totalInCgst + totalInSgst).toFixed(2)),
    },
    {
      metric: `Blocked / Ineligible ITC (${blockedPurchases.length} vouchers)`,
      igst: Number(blockedPurchases.reduce((s, r) => s + r.igst, 0).toFixed(2)),
      cgst: Number(blockedPurchases.reduce((s, r) => s + r.cgst, 0).toFixed(2)),
      sgst: Number(blockedPurchases.reduce((s, r) => s + r.sgst, 0).toFixed(2)),
      total: Number(blockedPurchases.reduce((s, r) => s + r.totalGst, 0).toFixed(2)),
    },
  ];

  const sheets = [];
  if (primarySheet === 'purchase') {
    if (purchaseRows.length > 0 || salesRows.length === 0) {
      sheets.push(buildWorksheetXml('Purchase Register', PURCHASE_COLUMNS, purchaseRows, true));
    }
    if (salesRows.length > 0) {
      sheets.push(buildWorksheetXml('Sales Register', SALES_COLUMNS, salesRows, true));
    }
  } else {
    if (salesRows.length > 0 || purchaseRows.length === 0) {
      sheets.push(buildWorksheetXml('Sales Register', SALES_COLUMNS, salesRows, true));
    }
    if (purchaseRows.length > 0) {
      sheets.push(buildWorksheetXml('Purchase Register', PURCHASE_COLUMNS, purchaseRows, true));
    }
  }
  sheets.push(buildWorksheetXml('GST Summary', summaryCols, summaryRows, false));

  const workbookXml = `<?xml version="1.0" encoding="UTF-8"?>
<?mso-application progid="Excel.Sheet"?>
<Workbook xmlns="urn:schemas-microsoft-com:office:spreadsheet"
  xmlns:o="urn:schemas-microsoft-com:office:office"
  xmlns:x="urn:schemas-microsoft-com:office:excel"
  xmlns:ss="urn:schemas-microsoft-com:office:spreadsheet">
  <Styles>
    <Style ss:ID="Default" ss:Name="Normal">
      <Font ss:FontName="Calibri" ss:Size="10" ss:Color="#1C1D20"/>
    </Style>
    <Style ss:ID="Header">
      <Font ss:FontName="Calibri" ss:Size="10" ss:Bold="1" ss:Color="#FFC928"/>
      <Interior ss:Color="#1C1D20" ss:Pattern="Solid"/>
      <Alignment ss:Vertical="Center" ss:Horizontal="Center" ss:WrapText="1"/>
      <Borders>
        <Border ss:Position="Bottom" ss:LineStyle="Continuous" ss:Weight="2" ss:Color="#FFC928"/>
      </Borders>
    </Style>
    <Style ss:ID="Row">
      <Interior ss:Color="#FFFFFF" ss:Pattern="Solid"/>
      <Alignment ss:Vertical="Center"/>
      <Borders><Border ss:Position="Bottom" ss:LineStyle="Continuous" ss:Weight="1" ss:Color="#E5E7EB"/></Borders>
    </Style>
    <Style ss:ID="RowAlt">
      <Interior ss:Color="#F8FAFC" ss:Pattern="Solid"/>
      <Alignment ss:Vertical="Center"/>
      <Borders><Border ss:Position="Bottom" ss:LineStyle="Continuous" ss:Weight="1" ss:Color="#E5E7EB"/></Borders>
    </Style>
    <Style ss:ID="RowCenter" ss:Parent="Row"><Alignment ss:Vertical="Center" ss:Horizontal="Center"/></Style>
    <Style ss:ID="RowAltCenter" ss:Parent="RowAlt"><Alignment ss:Vertical="Center" ss:Horizontal="Center"/></Style>
    <Style ss:ID="RowNum" ss:Parent="Row">
      <Alignment ss:Vertical="Center" ss:Horizontal="Right"/>
      <NumberFormat ss:Format="#,##0.00"/>
    </Style>
    <Style ss:ID="RowAltNum" ss:Parent="RowAlt">
      <Alignment ss:Vertical="Center" ss:Horizontal="Right"/>
      <NumberFormat ss:Format="#,##0.00"/>
    </Style>
    <Style ss:ID="Total">
      <Font ss:FontName="Calibri" ss:Size="10" ss:Bold="1" ss:Color="#1C1D20"/>
      <Interior ss:Color="#FEF3C7" ss:Pattern="Solid"/>
      <Alignment ss:Vertical="Center"/>
      <Borders>
        <Border ss:Position="Top" ss:LineStyle="Continuous" ss:Weight="2" ss:Color="#1C1D20"/>
        <Border ss:Position="Bottom" ss:LineStyle="Double" ss:Weight="3" ss:Color="#1C1D20"/>
      </Borders>
    </Style>
    <Style ss:ID="TotalNum" ss:Parent="Total">
      <Alignment ss:Vertical="Center" ss:Horizontal="Right"/>
      <NumberFormat ss:Format="#,##0.00"/>
    </Style>
    <Style ss:ID="StatusOk">
      <Font ss:FontName="Calibri" ss:Size="9" ss:Bold="1" ss:Color="#065F46"/>
      <Interior ss:Color="#D1FAE5" ss:Pattern="Solid"/>
      <Alignment ss:Vertical="Center" ss:Horizontal="Center"/>
    </Style>
    <Style ss:ID="StatusWarn">
      <Font ss:FontName="Calibri" ss:Size="9" ss:Bold="1" ss:Color="#92400E"/>
      <Interior ss:Color="#FEF3C7" ss:Pattern="Solid"/>
      <Alignment ss:Vertical="Center" ss:Horizontal="Center"/>
    </Style>
    <Style ss:ID="StatusErr">
      <Font ss:FontName="Calibri" ss:Size="9" ss:Bold="1" ss:Color="#991B1B"/>
      <Interior ss:Color="#FEE2E2" ss:Pattern="Solid"/>
      <Alignment ss:Vertical="Center" ss:Horizontal="Center"/>
    </Style>
  </Styles>
  ${sheets.join('\n')}
</Workbook>`;

  const blob = new Blob([workbookXml], { type: 'application/vnd.ms-excel;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', fileName);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

/**
 * Downloads UTF-8 BOM CSV strictly sorted by Invoice Number.
 */
export function exportInvoicesToCsv(invoices = [], type = 'sales', fileName = null) {
  const columns = type === 'purchase' ? PURCHASE_COLUMNS : SALES_COLUMNS;
  const rows = type === 'purchase' ? mapPurchaseRows(invoices) : mapSalesRows(invoices);

  const headerLine = columns.map((c) => `"${c.label.replace(/"/g, '""')}"`).join(',');
  const dataLines = rows.map((r) =>
    columns
      .map((c) => {
        const val = r[c.key] ?? '';
        if (c.type === 'number' || c.type === 'currency') return Number(val) || 0;
        return `"${String(val).replace(/"/g, '""')}"`;
      })
      .join(',')
  );

  const bom = '\uFEFF';
  const blob = new Blob([bom + [headerLine, ...dataLines].join('\n')], {
    type: 'text/csv;charset=utf-8;',
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute(
    'download',
    fileName || `TaxIntel-${type}-Register-${new Date().toISOString().slice(0, 10)}.csv`
  );
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
