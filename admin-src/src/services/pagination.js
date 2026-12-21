// The server may enforce a smaller page size than requested. Advance by rows actually received.
export async function collectPages(readPage, pageSize = 200) {
  const rows = [];
  let total = null;
  for (;;) {
    const page = await readPage(rows.length, pageSize, total === null);
    if (Number.isSafeInteger(page.total)) total = page.total;
    rows.push(...page.rows);
    if (!page.rows.length || (total !== null && rows.length >= total)) return rows;
    if (total === null && page.rows.length < pageSize) return rows;
  }
}
