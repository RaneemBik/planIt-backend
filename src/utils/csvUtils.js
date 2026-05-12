/**
 * Validate and normalize a raw CSV row into a guest object.
 * Returns null if the row has no usable name.
 */
exports.parseGuestRow = (row) => {
  // Try common column name variants
  const name = (
    row.Name || row.name || row.NAME ||
    row['Full Name'] || row['full name'] || row.fullname || ''
  ).trim();

  const phone = (
    row.Phone || row.phone || row.PHONE ||
    row['Phone 1 - Value'] || row['Mobile'] || row.mobile || ''
  ).trim();

  const email = (
    row.Email || row.email || row.EMAIL ||
    row['E-mail'] || row['e-mail'] || ''
  ).trim().toLowerCase();

  if (!name) return null;

  return { name, phone, email };
};
