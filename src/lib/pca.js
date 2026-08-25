function normalize(v) {
  const norm = Math.sqrt(v.reduce((s, x) => s + x * x, 0));
  return norm < 1e-12 ? v : v.map((x) => x / norm);
}

function powerIterate(X, seed, iters = 80) {
  let v = normalize(seed);
  const dim = v.length;
  for (let i = 0; i < iters; i++) {
    // Compute X^T * (X * v): covariance-matrix-vector product without forming the full matrix
    const Xv = X.map((row) => row.reduce((s, x, j) => s + x * v[j], 0));
    const Av = new Array(dim).fill(0);
    X.forEach((row, r) => {
      const xr = Xv[r];
      row.forEach((x, c) => { Av[c] += xr * x; });
    });
    v = normalize(Av);
  }
  return v;
}

// Projects N high-dimensional vectors down to 2D via PCA (power iteration).
export function pca2d(vectors) {
  if (!vectors || vectors.length < 2) return (vectors || []).map(() => [0, 0]);

  const n = vectors.length;
  const dim = vectors[0].length;

  // Center
  const mean = new Array(dim).fill(0);
  vectors.forEach((v) => v.forEach((x, j) => (mean[j] += x)));
  mean.forEach((_, j) => (mean[j] /= n));
  const X = vectors.map((v) => v.map((x, j) => x - mean[j]));

  // PC1 via power iteration
  const seed1 = Array.from({ length: dim }, () => Math.random() - 0.5);
  const pc1 = powerIterate(X, seed1);

  // Deflate X by PC1 to find orthogonal PC2
  const Xdefl = X.map((row) => {
    const proj = row.reduce((s, x, j) => s + x * pc1[j], 0);
    return row.map((x, j) => x - proj * pc1[j]);
  });
  const seed2 = Array.from({ length: dim }, () => Math.random() - 0.5);
  const pc2 = powerIterate(Xdefl, seed2);

  return X.map((v) => [
    v.reduce((s, x, j) => s + x * pc1[j], 0),
    v.reduce((s, x, j) => s + x * pc2[j], 0),
  ]);
}
