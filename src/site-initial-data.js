export function readInitialData(storage, key, initial) {
  const value = storage.getItem(key);
  return value === null ? structuredClone(initial) : JSON.parse(value);
}
