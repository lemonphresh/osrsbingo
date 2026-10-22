export function escapeCsvCell(value, { quoteAll = false } = {}) {
  const stringValue = value == null ? '' : String(value);
  const escapedValue = stringValue.replace(/"/g, '""');
  return quoteAll || /[",\n\r]/.test(stringValue) ? `"${escapedValue}"` : escapedValue;
}

export function serializeCsvRows(rows, { quoteAll = false, lineEnding = '\r\n' } = {}) {
  return rows
    .map((row) => row.map((value) => escapeCsvCell(value, { quoteAll })).join(','))
    .join(lineEnding);
}

export function downloadCsvFile(filename, csv, { includeBom = false } = {}) {
  const parts = includeBom ? ['\ufeff', csv] : [csv];
  const blob = new Blob(parts, { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}
