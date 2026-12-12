export function formatDisplayName(value) {
  return String(value || "")
    .trim()
    .toLocaleLowerCase()
    .replace(/(^|[\s-])(\p{L})/gu, (_match, separator, letter) => separator + letter.toLocaleUpperCase());
}
