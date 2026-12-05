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

export function printOrderFiles(order) {
  const fileList = Array.isArray(order.files) ? order.files : [];
  const escape = (value) => String(value ?? "").replace(/[&<>"']/g, (char) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[char]);
  const documents = fileList.filter((file) => file.fileUrl).map((file) => `
    <section class="document"><h2>${escape(file.name)}</h2><p>${Number(file.copies) || 1} copies · ${Number(file.pageCount) || 0} pages · ${escape(file.printOptions?.paperSize || "A4")}</p>
    <iframe title="${escape(file.name)}" src="${escape(file.fileUrl)}#toolbar=0&navpanes=0"></iframe></section>`).join("");
  const frame = document.createElement("iframe");
  frame.setAttribute("aria-hidden", "true");
  frame.style.cssText = "position:fixed;width:1px;height:1px;right:0;bottom:0;border:0;opacity:0;pointer-events:none";
  frame.srcdoc = `<!doctype html><html><head><title>Print order ${escape(order.pickupCode)}</title><style>@page{margin:10mm}.document{page-break-after:always;break-after:page}.document iframe{width:100%;height:95vh;border:0}h2,p{font:14px Arial}</style></head><body><h1>Order ${escape(order.pickupCode)}</h1><p>${escape(order.customerName || "Customer")} · ${escape(order.paymentMethod || "")}</p>${documents || "<p>No printable files found.</p>"}</body></html>`;
  frame.onload = () => window.setTimeout(() => {
    try { frame.contentWindow.focus(); frame.contentWindow.print(); }
    catch { frame.remove(); }
    window.setTimeout(() => frame.remove(), 60000);
  }, 1800);
  document.body.appendChild(frame);
}
