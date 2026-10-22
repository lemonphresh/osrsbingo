import { downloadCsvFile, escapeCsvCell, serializeCsvRows } from './csv';

describe('CSV utilities', () => {
  test.each([
    [null, ''],
    ['plain', 'plain'],
    ['with,comma', '"with,comma"'],
    ['with "quote"', '"with ""quote"""'],
    ['two\nlines', '"two\nlines"'],
  ])('escapes %p using conditional quoting', (value, expected) => {
    expect(escapeCsvCell(value)).toBe(expected);
  });

  test('can quote every field while still escaping embedded quotes', () => {
    expect(escapeCsvCell('the "best"', { quoteAll: true })).toBe('"the ""best"""');
  });

  test('serializes configurable line endings and quoting', () => {
    const rows = [
      ['Name', 'Score'],
      ['Ada', 42],
    ];
    expect(serializeCsvRows(rows)).toBe('Name,Score\r\nAda,42');
    expect(serializeCsvRows(rows, { quoteAll: true, lineEnding: '\n' })).toBe(
      '"Name","Score"\n"Ada","42"'
    );
  });

  test('downloads UTF-8 CSV with an optional BOM', () => {
    const originalBlob = global.Blob;
    const originalCreateObjectURL = URL.createObjectURL;
    const originalRevokeObjectURL = URL.revokeObjectURL;
    const blob = { kind: 'csv-blob' };
    global.Blob = jest.fn(() => blob);
    URL.createObjectURL = jest.fn(() => 'blob:csv');
    URL.revokeObjectURL = jest.fn();
    const click = jest.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});

    downloadCsvFile('report.csv', 'a,b', { includeBom: true });

    expect(global.Blob).toHaveBeenCalledWith(['\ufeff', 'a,b'], {
      type: 'text/csv;charset=utf-8;',
    });
    expect(URL.createObjectURL).toHaveBeenCalledWith(blob);
    expect(click).toHaveBeenCalledTimes(1);
    expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:csv');
    expect(document.querySelector('a[download="report.csv"]')).toBeNull();

    click.mockRestore();
    global.Blob = originalBlob;
    URL.createObjectURL = originalCreateObjectURL;
    URL.revokeObjectURL = originalRevokeObjectURL;
  });
});
