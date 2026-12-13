// '0.4.10' vs '0.4.2': compare part by part as numbers, not as text
export const versionAtLeast = (have, need) => {
  const a = String(have).split('.').map(Number), b = String(need).split('.').map(Number);
  for (let i = 0; i < 3; i++) if ((a[i] || 0) !== (b[i] || 0)) return (a[i] || 0) > (b[i] || 0);
  return true;
};
