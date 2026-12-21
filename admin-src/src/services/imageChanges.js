// Upload immutable objects first. Only the version-checked database write changes the visible menu.
export async function commitImageChanges(original, values, changes, operations) {
  const payload = {...values};
  const uploads = [];
  const previous = [];
  let writing = false;
  let row;
  try {
    for (const [column, selection] of Object.entries(changes)) {
      if (selection === undefined) continue;
      const path = selection === null ? null : await operations.upload(column, selection);
      payload[column] = path;
      if (path) uploads.push(path);
      if (original?.[column]) previous.push(original[column]);
    }
    writing = true;
    row = await operations.save(payload);
  } catch (error) {
    // A disconnected request may still commit. Never remove its potentially referenced upload.
    if (uploads.length && (!writing || error.definite)) await operations.removeUnused(uploads);
    throw error;
  }
  const clean = previous.length ? await operations.removeUnused(previous) : true;
  return {row, warning:clean ? '' : 'اطلاعات ذخیره شد. پاک‌سازی فایل قبلی نیاز به بررسی دارد.'};
}
