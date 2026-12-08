import crypto from "crypto";
import axios from "axios";

const SQUARE_API_VERSION = "2025-01-23";

export const getSquareBaseUrl = () =>
  process.env.SQUARE_ENVIRONMENT === "production"
    ? "https://connect.squareup.com"
    : "https://connect.squareupsandbox.com";

export const getSquareHeaders = () => ({
  Authorization: `Bearer ${process.env.SQUARE_ACCESS_TOKEN}`,
  "Square-Version": SQUARE_API_VERSION,
  "Content-Type": "application/json",
});

export const isSquareConfigured = () =>
  Boolean(process.env.SQUARE_ACCESS_TOKEN && process.env.SQUARE_LOCATION_ID);

const appendQueryParam = (baseUrl, key, value) => {
  const separator = baseUrl.includes("?") ? "&" : "?";
  return `${baseUrl}${separator}${encodeURIComponent(key)}=${encodeURIComponent(value)}`;
};

export const createSquareCheckoutLink = async ({
  appointmentId,
  amountGbp,
  description,
  patientEmail,
  callbackUrl,
}) => {
  const amountPence = Math.round(Number(amountGbp) * 100);
  const redirectUrl = appendQueryParam(
    callbackUrl,
    "appointmentId",
    String(appointmentId)
  );

  const payload = {
    idempotency_key: crypto.randomUUID(),
    quick_pay: {
      name: description || "DocPort Consultation",
      price_money: {
        amount: amountPence,
        currency: "GBP",
      },
      location_id: process.env.SQUARE_LOCATION_ID,
    },
    checkout_options: {
      redirect_url: redirectUrl,
      ask_for_shipping_address: false,
    },
    payment_note: `appointment:${appointmentId}`,
  };

  if (patientEmail) {
    payload.pre_populated_data = { buyer_email: patientEmail };
  }

  const response = await axios.post(
    `${getSquareBaseUrl()}/v2/online-checkout/payment-links`,
    payload,
    { headers: getSquareHeaders() }
  );

  const link = response.data?.payment_link;
  if (!link?.url || !link?.order_id) {
    throw new Error("Square did not return a valid payment link");
  }

  return {
    url: link.url,
    paymentLinkId: link.id,
    orderId: link.order_id,
    amountPence,
  };
};

export const verifySquareOrderPayment = async (squareOrderId) => {
  const response = await axios.get(
    `${getSquareBaseUrl()}/v2/orders/${encodeURIComponent(squareOrderId)}`,
    { headers: getSquareHeaders() }
  );

  const order = response.data?.order;
  if (!order) {
    return { paid: false, paidPence: 0, currency: "" };
  }

  const tenders = Array.isArray(order.tenders) ? order.tenders : [];
  const gbpTenders = tenders.filter(
    (t) =>
      String(t.amount_money?.currency || "").toUpperCase() === "GBP" &&
      Number(t.amount_money?.amount || 0) > 0
  );

  const paidPence = gbpTenders.reduce(
    (sum, t) => sum + Number(t.amount_money.amount || 0),
    0
  );

  const paid =
    paidPence > 0 &&
    (order.state === "COMPLETED" ||
      order.state === "OPEN" ||
      gbpTenders.some((t) => Boolean(t.payment_id || t.id)));

  return {
    paid,
    paidPence,
    currency: gbpTenders.length > 0 ? "GBP" : "",
    orderId: order.id,
  };
};

export const chargeSquarePayment = async ({
  sourceId,
  appointmentId,
  amountGbp,
  patientEmail,
  description,
}) => {
  const amountPence = Math.round(Number(amountGbp) * 100);
  const payload = {
    source_id: String(sourceId),
    idempotency_key: crypto.randomUUID(),
    amount_money: {
      amount: amountPence,
      currency: "GBP",
    },
    location_id: process.env.SQUARE_LOCATION_ID,
    reference_id: String(appointmentId),
    note: description || `DocPort Appointment ${appointmentId}`,
    autocomplete: true,
  };

  if (patientEmail) {
    payload.buyer_email_address = patientEmail;
  }

  const response = await axios.post(
    `${getSquareBaseUrl()}/v2/payments`,
    payload,
    { headers: getSquareHeaders() }
  );

  const payment = response.data?.payment;
  if (!payment?.id) {
    throw new Error("Square did not return a payment confirmation");
  }

  const paid = payment.status === "COMPLETED" || payment.status === "APPROVED";
  return {
    paid,
    paymentId: payment.id,
    status: payment.status,
    receiptUrl: payment.receipt_url || "",
    amountPence: Number(payment.amount_money?.amount || amountPence),
  };
};
