// Basit hız sınırlayıcı: bir anahtar (IP ya da kullanıcı adı) için
// "windowMs" süresi içinde en fazla "max" isteğe izin verir, fazlasına 429 döner.
// Sayaçlar bellekte tutulur, sunucu yeniden başlayınca sıfırlanır.
export function createRateLimiter({
  windowMs = 60_000,
  max,
  message = 'Too many requests. Please slow down.',
  keyFn = (req) => req.ip,
  now = Date.now, // testlerde sahte saat verebilmek için
}) {
  const hits = new Map(); // anahtar -> son isteklerin zamanları

  // Bellek sonsuza kadar şişmesin diye eski anahtarları arada temizler.
  function sweep(time) {
    for (const [key, times] of hits) {
      if (times.every((t) => time - t >= windowMs)) hits.delete(key);
    }
  }

  return function limiter(req, res, next) {
    const time = now();
    const key = String(keyFn(req) ?? 'unknown');
    const recent = (hits.get(key) ?? []).filter((t) => time - t < windowMs);

    if (recent.length >= max) {
      const retryAfter = Math.max(1, Math.ceil((recent[0] + windowMs - time) / 1000));
      res.set('Retry-After', String(retryAfter));
      return res.status(429).json({ error: `${message} Try again in ${retryAfter} seconds.` });
    }

    recent.push(time);
    hits.set(key, recent);
    if (hits.size > 5000) sweep(time);
    next();
  };
}