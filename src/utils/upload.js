export const MAX_ORDER_FILE_SIZE_BYTES = 10 * 1024 * 1024;
export const ORDER_FILE_EXTENSIONS = new Set([
  "pdf", "jpg", "jpeg", "png", "webp", "gif", "bmp", "tif", "tiff", "svg",
  "doc", "docx", "ppt", "pptx", "xls", "xlsx", "odt", "ods", "odp",
  "rtf", "txt", "csv", "html", "htm",
]);
export const ORDER_FILE_ACCEPT = [...ORDER_FILE_EXTENSIONS].map((extension) => `.${extension}`).join(",");

export function validateOrderUploadFile(file) {
  if (!(file instanceof File)) return "Choose a valid file.";
  const extension = String(file.name || "").split(".").pop()?.toLowerCase() || "";
  if (!ORDER_FILE_EXTENSIONS.has(extension)) return "Choose a printable document or image file (PDF, Office, text, or common image formats).";
  if (file.size <= 0) return "The file is empty.";
  if (file.size > MAX_ORDER_FILE_SIZE_BYTES) return "Each file must be 10 MB or smaller.";
  return "";
}
