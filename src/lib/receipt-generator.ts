import jsPDF from "jspdf";
import QRCode from "qrcode";
import { BUSINESS } from "./business-config";

export interface ReceiptBookingData {
  orderNumber: string;
  customerName: string;
  customerPhone: string;
  customerEmail?: string;
  bookingStatus: string;
  paymentState: string;
  paymentOption?: string;
  grandTotal: number;
  amountPaid: number;
  balanceDue: number;
  razorpayPaymentId?: string | null;
  collectionPaymentMethod?: string | null;
  reservedAt?: string | null;
  reservationExpiresAt?: string | null;
  collectedAt?: string | null;
  createdAt: string;
  items: Array<{
    productTitle?: string;
    productName?: string;
    variantName?: string;
    variantDetails?: string;
    quantity: number;
    unitPrice: number;
    totalPrice: number;
  }>;
}

export async function generateBookingQrDataUrl(bookingId: string): Promise<string> {
  const payload = JSON.stringify({
    store: "ANIL COMMUNICATION & ZEROX",
    bookingId,
    location: "Bagalkot Main Road, Pant Nagar, Near Canara Bank, PIN 591103",
  });
  return QRCode.toDataURL(payload, {
    width: 180,
    margin: 1,
    color: { dark: "#493129", light: "#FFFFFF" },
  });
}

function formatInr(amount: number): string {
  return `Rs. ${Number(amount || 0).toLocaleString("en-IN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

export async function downloadBookingReceiptPdf(booking: ReceiptBookingData): Promise<void> {
  const doc = new jsPDF({ unit: "mm", format: "a4" });
  const qrDataUrl = await generateBookingQrDataUrl(booking.orderNumber);

  // Header Band
  doc.setFillColor(73, 49, 41); // #493129 Deep Brown
  doc.rect(0, 0, 210, 32, "F");

  doc.setTextColor(255, 237, 219); // #FFEDDB Warm Cream
  doc.setFont("helvetica", "bold");
  doc.setFontSize(16);
  doc.text("ANIL COMMUNICATION & ZEROX", 14, 14);

  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  doc.text("IN-STORE PRODUCT BOOKING & COLLECTION RECEIPT", 14, 21);
  doc.text(`Phone: ${BUSINESS.phone.primary}  |  Belagavi, Karnataka - 591103`, 14, 27);

  // QR Code Top Right
  doc.addImage(qrDataUrl, "PNG", 168, 36, 28, 28);

  // Booking Metadata
  doc.setTextColor(48, 36, 31);
  doc.setFontSize(10);
  doc.setFont("helvetica", "bold");
  doc.text(`Booking ID: ${booking.orderNumber}`, 14, 42);

  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  const bookingDateStr = new Date(booking.createdAt).toLocaleString("en-IN", {
    timeZone: "Asia/Kolkata",
  });
  doc.text(`Booking Date: ${bookingDateStr}`, 14, 48);
  doc.text(`Booking Status: ${booking.bookingStatus}`, 14, 54);
  doc.text(`Payment Status: ${booking.paymentState.toUpperCase()}`, 14, 60);
  if (booking.razorpayPaymentId) {
    doc.text(`Payment Ref: ${booking.razorpayPaymentId}`, 14, 66);
  }

  // Customer & Collection Address Boxes
  doc.setDrawColor(232, 213, 197);
  doc.setFillColor(255, 250, 245);
  doc.roundedRect(14, 73, 88, 32, 2, 2, "FD");
  doc.roundedRect(108, 73, 88, 32, 2, 2, "FD");

  doc.setFont("helvetica", "bold");
  doc.setFontSize(8.5);
  doc.setTextColor(139, 89, 123); // #8B597B Plum
  doc.text("CUSTOMER DETAILS", 18, 79);
  doc.text("COLLECTION LOCATION", 112, 79);

  doc.setTextColor(48, 36, 31);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  doc.text(booking.customerName, 18, 86);
  doc.text(`Phone: +91 ${booking.customerPhone}`, 18, 92);
  if (booking.customerEmail) {
    doc.text(booking.customerEmail, 18, 98, { maxWidth: 80 });
  }

  doc.text("Anil Communication & Zerox", 112, 86);
  doc.text("Bagalkot Main Road, Pant Nagar,", 112, 92);
  doc.text("Near Canara Bank, PIN 591103,", 112, 98);
  doc.text("Karnataka, India", 112, 103);

  // Items Table Header
  let y = 114;
  doc.setFillColor(255, 222, 199); // #FFDEC7 Peach
  doc.rect(14, y, 182, 8, "F");
  doc.setFont("helvetica", "bold");
  doc.setFontSize(8.5);
  doc.setTextColor(73, 49, 41);
  doc.text("PRODUCT & VARIANT", 17, y + 5.5);
  doc.text("QTY", 125, y + 5.5, { align: "right" });
  doc.text("UNIT PRICE", 158, y + 5.5, { align: "right" });
  doc.text("TOTAL", 193, y + 5.5, { align: "right" });

  y += 12;
  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  for (const item of booking.items) {
    const title = item.productTitle || item.productName || "Product";
    const variant = item.variantName || item.variantDetails || "Standard";
    doc.text(`${title} (${variant})`, 17, y, { maxWidth: 98 });
    doc.text(String(item.quantity), 125, y, { align: "right" });
    doc.text(formatInr(item.unitPrice), 158, y, { align: "right" });
    doc.text(formatInr(item.totalPrice), 193, y, { align: "right" });
    y += 8;
  }

  // Payment Summary Box
  y += 4;
  doc.setDrawColor(232, 213, 197);
  doc.line(14, y, 196, y);
  y += 8;

  doc.setFontSize(9.5);
  doc.text("Total Product Price:", 120, y);
  doc.text(formatInr(booking.grandTotal), 193, y, { align: "right" });
  y += 6;

  doc.setFont("helvetica", "bold");
  doc.setTextColor(39, 132, 90);
  doc.text("Amount Paid:", 120, y);
  doc.text(formatInr(booking.amountPaid), 193, y, { align: "right" });
  y += 7;

  doc.setTextColor(booking.balanceDue > 0 ? 192 : 73, booking.balanceDue > 0 ? 57 : 49, booking.balanceDue > 0 ? 58 : 41);
  doc.text("Remaining Balance at Store:", 120, y);
  doc.text(formatInr(booking.balanceDue), 193, y, { align: "right" });

  if (booking.collectedAt) {
    y += 7;
    doc.setFont("helvetica", "normal");
    doc.setTextColor(48, 36, 31);
    doc.text(
      `Collected On: ${new Date(booking.collectedAt).toLocaleString("en-IN", { timeZone: "Asia/Kolkata" })} (${booking.collectionPaymentMethod || "verified"})`,
      14,
      y
    );
  }

  // Collection Instructions
  y += 14;
  doc.setFillColor(255, 250, 245);
  doc.setDrawColor(232, 213, 197);
  doc.roundedRect(14, y, 182, 26, 2, 2, "FD");
  doc.setFont("helvetica", "bold");
  doc.setFontSize(8.5);
  doc.setTextColor(139, 89, 123);
  doc.text("STORE COLLECTION INSTRUCTIONS", 18, y + 6);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(8.5);
  doc.setTextColor(48, 36, 31);
  doc.text(BUSINESS.booking.collectionInstructions, 18, y + 12, { maxWidth: 174 });

  if (booking.reservationExpiresAt && booking.bookingStatus !== "Collected") {
    doc.text(
      `Reservation Valid Until: ${new Date(booking.reservationExpiresAt).toLocaleString("en-IN", { timeZone: "Asia/Kolkata" })}`,
      18,
      y + 22
    );
  }

  doc.save(`${booking.orderNumber}-Receipt.pdf`);
}
