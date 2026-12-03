/**
 * Centralized Business Configuration for ANIL COMMUNICATION & ZEROX
 * Online Booking & In-Store Collection Platform
 */

export const BUSINESS = {
  name: "ANIL COMMUNICATION & ZEROX",
  brandSlug: "anil-communication",
  tagline: "Online Product Booking & In-Store Collection",
  domain: "master.d24f9e3ionvzbw.amplifyapp.com",
  url: process.env.NEXT_PUBLIC_APP_URL || "https://master.d24f9e3ionvzbw.amplifyapp.com",

  phone: {
    primary: "+91 9380124254",
    primaryRaw: "919380124254",
    alt1: "+91 8095908042",
    alt2: "+91 9538865867",
  },

  whatsapp: {
    link: "https://wa.me/919380124254",
    displayNumber: "+91 9380124254",
    chatLink: (message: string) =>
      `https://wa.me/919380124254?text=${encodeURIComponent(message)}`,
  },

  address: {
    line1: "Bagalkot Main Road, Pant Nagar",
    line2: "Near Canara Bank",
    city: "Belagavi",
    landmark: "Near Canara Bank",
    pincode: "591103",
    state: "Karnataka",
    country: "India",
    full: "Anil Communication & Zerox, Bagalkot Main Road, Pant Nagar, Near Canara Bank, PIN 591103, Karnataka, India.",
    short: "Bagalkot Main Road, Pant Nagar, Near Canara Bank, PIN 591103",
  },

  services: [
    "Mobile phones & accessories",
    "All types of mobile repairing",
    "Colour printing & lamination",
    "Vehicle insurance",
    "Mobile EMI loans",
    "Taxi availability",
  ] as const,

  owner: {
    displayName: "Shop Owner",
    adminEmail: "anilsdayappanavar001@gmail.com",
  },

  gst: {
    registered: false,
    gstin: "",
  },

  booking: {
    advancePercent: 10,
    defaultExpiryHours: 48,
    collectionInstructions:
      "Please visit Anil Communication & Zerox with your Booking ID / QR Code and a valid photo ID. If you reserved with a 10% advance, pay the remaining 90% balance in-store via Cash, UPI, or Card upon inspection and collection.",
  },

  copyright: (year = new Date().getFullYear()) =>
    `© ${year} ANIL COMMUNICATION & ZEROX. All rights reserved.`,

  seo: {
    title: "ANIL COMMUNICATION & ZEROX | Online Booking & In-Store Collection",
    description:
      "Browse genuine smartphones, keypad phones, and accessories online. Reserve with 10% advance or pay 100% online and collect directly from Anil Communication & Zerox, Pant Nagar, PIN 591103.",
    ogTitle: "ANIL COMMUNICATION & ZEROX – Online Booking & In-Store Collection",
    ogDescription:
      "Reserve smartphones and accessories online with 10% advance or 100% online payment and collect at our shop near Canara Bank, Pant Nagar.",
  },

  receiptFooter:
    "Thank you for booking with ANIL COMMUNICATION & ZEROX!\nPlease present this receipt and Booking ID at the store counter for verification and collection.",
} as const;

export default BUSINESS;
