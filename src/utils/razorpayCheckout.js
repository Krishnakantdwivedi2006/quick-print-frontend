let checkoutScriptPromise;

function loadCheckoutScript() {
  if (window.Razorpay) return Promise.resolve();
  if (checkoutScriptPromise) return checkoutScriptPromise;
  checkoutScriptPromise = new Promise((resolve, reject) => {
    const script = document.createElement("script");
    script.src = "https://checkout.razorpay.com/v1/checkout.js";
    script.async = true;
    script.onload = resolve;
    script.onerror = () => reject(new Error("Razorpay Checkout could not be loaded."));
    document.body.appendChild(script);
  });
  return checkoutScriptPromise;
}

export async function openRazorpayCheckout({ key, orderId, amount, currency = "INR", name, description, prefill = {} }) {
  await loadCheckoutScript();
  return new Promise((resolve, reject) => {
    const checkout = new window.Razorpay({
      key,
      order_id: orderId,
      amount,
      currency,
      name,
      description,
      prefill,
      handler: resolve,
      modal: { ondismiss: () => reject(new Error("Payment was not completed. You can try again.")) },
      theme: { color: "#0f5c45" },
    });
    checkout.on("payment.failed", (event) => reject(new Error(event?.error?.description || "Payment failed. Please try again.")));
    checkout.open();
  });
}
