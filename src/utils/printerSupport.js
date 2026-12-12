import { PDFDocument } from "pdf-lib";
import { toast } from "react-toastify";

export async function requestPrinterAccess(kind) {
  if (!window.isSecureContext) throw new Error("Printer access requires HTTPS or localhost.");
  if (kind === "usb") {
    if (!navigator.usb) throw new Error("This browser does not support USB device access.");
    return navigator.usb.requestDevice({ filters: [{ classCode: 7 }] });
  }
  if (kind === "bluetooth") {
    if (!navigator.bluetooth) throw new Error("This browser does not support Bluetooth device access.");
    return navigator.bluetooth.requestDevice({ acceptAllDevices: true });
  }
  if (kind === "serial") {
    if (!navigator.serial) throw new Error("This browser does not support serial printer access.");
    return navigator.serial.requestPort();
  }
  throw new Error("Choose a supported connection type.");
}

export function browserCanRequestPrinter(kind) {
  if (!window.isSecureContext) return false;
  if (kind === "usb") return Boolean(navigator.usb);
  if (kind === "bluetooth") return Boolean(navigator.bluetooth);
  if (kind === "serial") return Boolean(navigator.serial);
  return false;
}

export async function printOrderFiles(order) {
  const fileList = Array.isArray(order.files) ? order.files : [];
  const escape = (value) => String(value ?? "").replace(/[&<>"']/g, (char) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[char]);
  const printableFiles = [];
  for (const file of fileList.filter((item) => item.fileUrl)) {
    if (Number(file.pageCount) === 0) continue;
    let url = file.fileUrl;
    const selection = file.printOptions?.pageSelection || {};
    const mode = String(selection.mode || "ALL").toUpperCase();
    const isPdf = String(file.mimeType || "").toLowerCase() === "application/pdf" || /\.pdf(?:$|\?)/i.test(url);
    if (isPdf && mode !== "ALL" && !file.printOptions?.pageSelectionApplied) {
      try {
        const response = await fetch(url);
        if (!response.ok) throw new Error("Could not load PDF for page selection.");
        const source = await PDFDocument.load(await response.arrayBuffer());
        const pageCount = source.getPageCount();
        const from = Math.max(1, Number(selection.from) || 1);
        const to = Math.min(pageCount, Number(selection.to) || pageCount);
        const indices = Array.from({ length: pageCount }, (_, index) => index).filter((index) => {
          const page = index + 1;
          if (mode === "ODD") return page % 2 === 1;
          if (mode === "EVEN") return page % 2 === 0;
          return page >= from && page <= to;
        });
        if (!indices.length) continue;
        const selected = await PDFDocument.create();
        const pages = await selected.copyPages(source, indices);
        pages.forEach((page) => selected.addPage(page));
        url = URL.createObjectURL(new Blob([await selected.save()], { type: "application/pdf" }));
      } catch {
        toast.error(`Could not apply the ${mode.toLowerCase()} page selection for ${file.name}. The file was not sent to print.`);
        return;
      }
    }
    const copies = Math.max(1, Math.min(99, Number(file.copies) || 1));
    for (let copy = 1; copy <= copies; copy += 1) printableFiles.push({ file, url, copy, filtered: url.startsWith("blob:") });
  }
  const documents = printableFiles.map(({ file, url, copy }) => `
    <section class="document"><h2>${escape(file.name)}${Number(file.copies) > 1 ? ` · Copy ${copy}` : ""}</h2><p>${Number(file.pageCount) || 0} document pages · ${escape(file.printOptions?.pageSelection?.mode || "ALL")} selection · ${escape(file.printOptions?.paperSize || "A4")}</p>
    <iframe title="${escape(file.name)}" src="${escape(url)}#toolbar=0&navpanes=0"></iframe></section>`).join("");
  const frame = document.createElement("iframe");
  frame.setAttribute("aria-hidden", "true");
  frame.style.cssText = "position:fixed;width:1px;height:1px;right:0;bottom:0;border:0;opacity:0;pointer-events:none";
  frame.srcdoc = `<!doctype html><html><head><title>Print order ${escape(order.pickupCode)}</title><style>@page{margin:10mm}.document{page-break-after:always;break-after:page}.document iframe{width:100%;height:95vh;border:0}h2,p{font:14px Arial}</style></head><body><h1>Order ${escape(order.pickupCode)}</h1><p>${escape(order.customerName || "Customer")} · ${escape(order.paymentMethod || "")}</p>${documents || "<p>No printable files found.</p>"}</body></html>`;
  frame.onload = () => window.setTimeout(() => {
    try { frame.contentWindow.focus(); frame.contentWindow.print(); }
    catch { frame.remove(); }
    window.setTimeout(() => {
      frame.remove();
      printableFiles.filter((item) => item.filtered).forEach((item) => URL.revokeObjectURL(item.url));
    }, 60000);
  }, 1800);
  document.body.appendChild(frame);
}
