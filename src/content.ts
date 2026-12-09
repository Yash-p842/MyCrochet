import { SHOP_NAME, WHATSAPP, CONTACT_EMAIL, INSTAGRAM } from "./lib/supabase";

// Edit the text below to match your business. Each page is a list of sections.
export type Section = { heading?: string; body: string[] };
export type Info = { title: string; sections: Section[] };

export const PAGES: Record<string, Info> = {
  about: {
    title: "About us",
    sections: [
      {
        body: [
          `Welcome to ${SHOP_NAME}! Every piece in this shop is handmade by me, stitch by stitch, using soft, quality yarn.`,
          "I started crocheting as a hobby and now love turning yarn into gifts, home decor and accessories that people treasure.",
        ],
      },
      {
        heading: "Ready items and custom pieces",
        body: ["The shop lists items that are ready to ship. If you want something of your own design, send a custom request and I'll reply with whether I can make it, the price and the time it will take."],
      },
    ],
  },
  faq: {
    title: "FAQ",
    sections: [
      { heading: "How long does delivery take?", body: ["Shop items are ready to ship once payment is confirmed. Delivery time depends on your location."] },
      { heading: "Can I order something custom?", body: ["Yes! Use the Custom order page to describe what you want. I'll reply with feasibility, price and number of days. You only pay after you accept the quote."] },
      { heading: "How do I pay?", body: ["After placing your order you'll see UPI payment instructions. I confirm the payment manually and update your order status."] },
      { heading: "How do I look after crochet items?", body: ["Hand wash gently in cool water with mild soap, press out the water without wringing, and dry flat."] },
    ],
  },
  contact: {
    title: "Contact",
    sections: [
      {
        body: [
          "Questions about an order or a custom design? Get in touch:",
          ...(WHATSAPP ? [`WhatsApp: +${WHATSAPP}`] : []),
          ...(CONTACT_EMAIL ? [`Email: ${CONTACT_EMAIL}`] : []),
          ...(INSTAGRAM ? [`Instagram: ${INSTAGRAM}`] : []),
        ],
      },
    ],
  },
  "shipping-policy": {
    title: "Shipping policy",
    sections: [
      { body: ["Orders are shipped after the item is ready and payment is confirmed. A flat shipping fee applies, shown at checkout; some orders may qualify for free shipping.", "You'll receive courier or tracking details on the My orders page once your order ships."] },
    ],
  },
  "return-policy": {
    title: "Returns & refunds",
    sections: [
      { body: ["Because items are handmade and often customised, personalised orders cannot be returned.", "If your item arrives damaged or is not what you ordered, contact me within 48 hours of delivery with photos and I'll make it right."] },
    ],
  },
  privacy: {
    title: "Privacy policy",
    sections: [
      { body: ["I collect your name, phone number, address and optional email only to process and deliver your order.", "Your details are never sold or shared, except with the courier to deliver your order."] },
    ],
  },
};
