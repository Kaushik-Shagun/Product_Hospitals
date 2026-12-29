export function problem(fields: Record<string, string>): string {
  const all = [...new Set(Object.values(fields))];
  return all.length < 3 ? all.join(' ') : 'Please check the marked fields.';
}
