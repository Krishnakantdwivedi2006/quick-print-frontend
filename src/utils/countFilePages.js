import { ORDER_FILE_EXTENSIONS } from "./upload.js";

const IMAGE_EXTENSIONS = new Set(["jpg", "jpeg", "png", "webp"]);
const MAX_PAGES_PER_FILE = 10000;

/** Counts PDF pages in the browser and treats each supported image as one page. */
export async function countFilePages(file) {
  const extension = String(file?.name || "").split(".").pop()?.toLowerCase() || "";

  if (IMAGE_EXTENSIONS.has(extension)) return 1;
  if (extension !== "pdf") {
    if (ORDER_FILE_EXTENSIONS.has(extension)) return 1;
    throw new Error("This file format is not supported.");
  }

  try {
    // PDF parsing is only needed after a customer selects a PDF. Keep it out
    // of the initial shop ordering bundle so text and pricing render first.
    const { PDFDocument } = await import("pdf-lib");
    const document = await PDFDocument.load(await file.arrayBuffer(), { updateMetadata: false });
    const pageCount = document.getPageCount();
    if (!Number.isInteger(pageCount) || pageCount < 1 || pageCount > MAX_PAGES_PER_FILE) {
      throw new Error("The PDF has no supported page count.");
    }
    return pageCount;
  } catch {
    const error = new Error("Could not read this PDF. Re-save it as a standard PDF and try again.");
    error.code = "PAGE_COUNT_READ_FAILED";
    throw error;
  }
}
