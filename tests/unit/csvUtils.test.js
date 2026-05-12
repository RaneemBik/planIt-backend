const { parseGuestRow } = require('../../src/utils/csvUtils');

describe('parseGuestRow', () => {
  it('parses standard Name/Phone/Email columns', () => {
    const result = parseGuestRow({ Name: 'Alice Johnson', Phone: '+96171234567', Email: 'alice@test.com' });
    expect(result).not.toBeNull();
    expect(result.name).toBe('Alice Johnson');
    expect(result.phone).toBe('+96171234567');
    expect(result.email).toBe('alice@test.com');
  });

  it('parses lowercase column names', () => {
    const result = parseGuestRow({ name: 'Bob Smith', phone: '0501234567', email: 'bob@test.com' });
    expect(result).not.toBeNull();
    expect(result.name).toBe('Bob Smith');
  });

  it('parses "Phone 1 - Value" column (Google Contacts export)', () => {
    const result = parseGuestRow({ Name: 'Carol', 'Phone 1 - Value': '+96170987654' });
    expect(result).not.toBeNull();
    expect(result.phone).toBe('+96170987654');
  });

  it('returns null when name is missing', () => {
    const result = parseGuestRow({ Phone: '+96171234567', Email: 'no-name@test.com' });
    expect(result).toBeNull();
  });

  it('handles missing optional fields gracefully', () => {
    const result = parseGuestRow({ Name: 'Name Only' });
    expect(result).not.toBeNull();
    expect(result.name).toBe('Name Only');
    expect(result.phone).toBe('');
    expect(result.email).toBe('');
  });

  it('trims whitespace from all fields', () => {
    const result = parseGuestRow({ Name: '  Alice  ', Email: '  alice@test.com  ' });
    expect(result.name).toBe('Alice');
    expect(result.email).toBe('alice@test.com');
  });

  it('lowercases email', () => {
    const result = parseGuestRow({ Name: 'Test', Email: 'UPPER@TEST.COM' });
    expect(result.email).toBe('upper@test.com');
  });
});
