const ICAO_US_START = 0xa00001; // N1
const ICAO_US_END = 0xadf7c7; // N99999
const LETTERS = "ABCDEFGHJKLMNPQRSTUVWXYZ"; // 24 letters (no I or O)

function formatSuffix(offset: number): string {
  if (offset === 0) return "";
  const first = Math.floor((offset - 1) / 25);
  const second = (offset - 1) % 25;
  return (
    LETTERS.charAt(first) + (second === 0 ? "" : LETTERS.charAt(second - 1))
  );
}

export function icaoHexToNNumber(hex: string): string | null {
  const cleaned = hex.replace(/^0x/i, "").trim();
  if (!/^[0-9a-fA-F]{6}$/.test(cleaned)) return null;

  const value = parseInt(cleaned, 16);
  if (value < ICAO_US_START || value > ICAO_US_END) return null;

  let rem = value - ICAO_US_START;

  // Digit 1 (1–9)
  let reg = "N" + (Math.floor(rem / 101711) + 1);
  rem %= 101711;

  // Digits 2–4 (0–9) with stride weights, or a 1–2 letter suffix when rem < 601
  const strides = [10111, 951, 35];
  for (const stride of strides) {
    if (rem < 601) return reg + formatSuffix(rem);
    rem -= 601;
    reg += Math.floor(rem / stride);
    rem %= stride;
  }

  // Position 5: empty (0), letter A–Z (1–24), or digit 0–9 (25–34)
  if (rem === 0) return reg;
  if (rem <= 24) return reg + LETTERS.charAt(rem - 1);
  return reg + (rem - 25);
}
