// src/data/blog.js

/* ================================================================
   Authors — one record per author. `slug` is used in URLs
   (/blog/author/:slug) and must stay stable.
   ================================================================ */
export const AUTHORS = {
  "ama-mensah": {
    slug: "ama-mensah",
    name: "Ama Mensah",
    role: "Head of Seller Success",
    bio: "Ama has spent 8 years helping Ghanaian sellers move off WhatsApp DMs and onto real storefronts. She runs seller onboarding at Emco and writes about the boring-but-important parts of running a small business.",
    location: "Accra, Ghana",
  },
  "kofi-owusu": {
    slug: "kofi-owusu",
    name: "Kofi Owusu",
    role: "Payments & Payouts",
    bio: "Kofi writes about MoMo, Paystack, and why 'the screenshot cleared' is not a payment method. He's worked on payment infrastructure in Ghana and Nigeria for a decade.",
    location: "Kumasi, Ghana",
  },
  "efua-asante": {
    slug: "efua-asante",
    name: "Efua Asante",
    role: "Product Marketing",
    bio: "Efua writes about how real sellers actually sell — the photos they take, the prices they set, the words they use. She has 12 years of retail and marketing experience across West Africa.",
    location: "Tema, Ghana",
  },
};

/* ================================================================
   Categories — the top-level filter. `slug` is stable, `name` is
   what shows in the UI. One post can only have one category, but
   any number of tags.
   ================================================================ */
export const CATEGORIES = {
  "getting-started": {
    slug: "getting-started",
    name: "Getting started",
    description:
      "Your first store, first product, first order. The fundamentals, explained without jargon.",
  },
  "selling-playbook": {
    slug: "selling-playbook",
    name: "Selling playbook",
    description:
      "Pricing, photos, packaging, customer service — the small decisions that add up to a real business.",
  },
  payments: {
    slug: "payments",
    name: "Payments",
    description:
      "How MoMo settlement works, why payment protection matters, and how to stop losing money to fake transfers.",
  },
  operations: {
    slug: "operations",
    name: "Operations",
    description:
      "Orders, inventory, delivery, and the systems that let a one-person shop behave like a team.",
  },
  "seller-stories": {
    slug: "seller-stories",
    name: "Seller stories",
    description:
      "Real sellers, real numbers, real problems. Interviews and case studies from across Ghana.",
  },
};

/* ================================================================
   Posts. `date` is an ISO date string. `cover` should be a
   real image URL. `body` is an array of blocks — this keeps the
   article renderer simple and prevents XSS from raw HTML.

   Block types supported by BlogPost.jsx:
     { type: "p",       text }
     { type: "h2",      text, id }       ← id is optional, auto-slugged if missing
     { type: "h3",      text, id }
     { type: "quote",   text, attribution? }
     { type: "ul",      items: [string] }
     { type: "ol",      items: [string] }
     { type: "code",    language, code }
     { type: "callout", variant: "info" | "warn" | "tip", title, text }
     { type: "image",   src, alt, caption? }
   ================================================================ */
export const POSTS = [
  {
    slug: "how-to-price-your-first-product",
    title: "How to price your first product (without guessing)",
    excerpt:
      "Most new sellers price by copying what they saw someone else charge. That's a losing strategy. Here's a five-minute exercise that gets you to a real number.",
    category: "selling-playbook",
    tags: ["pricing", "getting-started", "margin"],
    author: "ama-mensah",
    date: "2025-03-18",
    readTimeFallback: 7,
    cover:
      "https://images.unsplash.com/photo-1556740758-90de374c12ad?w=1600&h=900&fit=crop",
    featured: true,
    body: [
      {
        type: "p",
        text: "Every new seller I've talked to has done the same thing: they look at what a competitor charges, subtract 10% so they're 'competitive', and hope for the best. It works for about three weeks. Then a customer asks for a discount, the delivery fee eats the margin, and they realize the 'competitive' price was actually below cost.",
      },
      {
        type: "p",
        text: "This is a five-minute exercise that gets you to a real number, not a vibe. It works for physical products, digital products, and services. Run it once per product and you'll never guess at pricing again.",
      },
      { type: "h2", text: "Step 1: Add up your true cost" },
      {
        type: "p",
        text: "Your true cost is not what you paid the supplier. It's what you paid the supplier, plus the cost of getting the item to your customer, plus the cost of replacing it if it's lost or damaged.",
      },
      {
        type: "ul",
        items: [
          "Supplier cost — what you paid for the item",
          "Inbound shipping — how it got to you",
          "Packaging — the bag, tape, and paper you actually use",
          "Outbound delivery — the real average across all your orders",
          "Damage/loss reserve — assume 3% of stock won't survive",
        ],
      },
      {
        type: "callout",
        variant: "tip",
        title: "If you don't know a number, guess high",
        text: "It's better to overestimate your cost by 10% than underestimate by 10%. Overestimating means you keep more margin at the end. Underestimating means you sold at a loss and didn't notice until the money was gone.",
      },
      { type: "h2", text: "Step 2: Decide your target margin" },
      {
        type: "p",
        text: "Margin is not the same as markup. If your cost is GHS 100 and you sell at GHS 150, your markup is 50% but your margin is 33%. Margin is the number that matters because it's what you actually keep from every cedi of sales.",
      },
      {
        type: "p",
        text: "For a small seller in Ghana, a 25–35% net margin after all costs is realistic. Anything below 15% and you're working for free. Anything above 50% and you'll be beaten on price the moment a competitor shows up.",
      },
      { type: "h2", text: "Step 3: Work backwards from price" },
      {
        type: "p",
        text: "Now that you know your cost and your target margin, the formula is simple: Price = Cost ÷ (1 − Target Margin). If your true cost is GHS 80 and you want a 30% margin: Price = 80 ÷ 0.70 = GHS 114.28. Round it to GHS 115. Done.",
      },
      {
        type: "code",
        language: "text",
        code: "Price = True Cost ÷ (1 − Target Margin)\n\nExample:\nTrue Cost   = GHS 80\nTarget      = 30% margin\nPrice       = 80 ÷ (1 - 0.30)\nPrice       = 80 ÷ 0.70\nPrice       = GHS 114.28 → round to GHS 115",
      },
      { type: "h2", text: "Step 4: Sanity-check against the market" },
      {
        type: "p",
        text: "If your calculated price is wildly higher than what competitors charge, you have two options: reduce your true cost (better supplier, cheaper packaging, bundle delivery) or accept a lower margin on this product and make it up on another. What you must not do is sell at a loss just because 'everyone else is cheaper' — they're probably losing money too, and you don't need to join them.",
      },
      {
        type: "callout",
        variant: "warn",
        title: "The discount trap",
        text: "A 10% discount on a 30%-margin product doesn't reduce your profit by 10%. It reduces your profit by 33%. Always calculate the margin impact before you send a discount code.",
      },
      { type: "h2", text: "Step 5: Put it on the shelf and watch" },
      {
        type: "p",
        text: "Price is never final. Put your number up, sell for two weeks, and look at three numbers: how many people clicked 'Buy now', how many actually paid, and what your average order value was. If clicks are high but payments are low, price is too high. If clicks are low, it's a photo or description problem, not a price problem.",
      },
      {
        type: "p",
        text: "The sellers who succeed aren't the ones who get pricing right the first time. They're the ones who check their numbers every two weeks and adjust. That's it.",
      },
    ],
  },
  {
    slug: "why-your-momo-is-not-a-payment-system",
    title: "Why your MoMo is not a payment system",
    excerpt:
      "The 'I sent the money, check your SMS' workflow has cost Ghanaian sellers more than any single other thing. Here's what 'settled' actually means, and how to build a checkout that doesn't need a screenshot.",
    category: "payments",
    tags: ["momo", "payments", "fraud"],
    author: "kofi-owusu",
    date: "2025-03-12",
    readTimeFallback: 6,
    cover:
      "https://images.unsplash.com/photo-1563013544-824ae1b704d3?w=1600&h=900&fit=crop",
    featured: false,
    body: [
      {
        type: "p",
        text: "I want to say this carefully because I know how frustrating it is: if you are taking orders through WhatsApp and asking customers to send MoMo 'and screenshot it', you do not have a payment system. You have a hope system.",
      },
      {
        type: "p",
        text: "That's not an insult. It's a description of what the workflow actually does. A screenshot is a picture of an SMS. An SMS is a claim. A claim is not a payment. The money might have left the buyer. It might arrive in your MoMo in 2 minutes or 2 days. It might not arrive at all, because the SMS was fake and the buyer has already blocked you.",
      },
      { type: "h2", text: "What 'settled' actually means" },
      {
        type: "p",
        text: "A payment is settled when the money is in an account that you control, that no one can reverse without your consent. For MoMo, that's when it's in your wallet and reflected in your balance — not when the buyer says they sent it, not when an SMS arrives, not when Paystack sends a 'successful' webhook (that last one is close, but the money still needs to route to your MoMo).",
      },
      {
        type: "p",
        text: "Settled means: the money is yours, and no one is going to come take it back.",
      },
      { type: "h2", text: "Why sellers lose money to screenshots" },
      {
        type: "p",
        text: "There are three failure modes, and they all cost real money:",
      },
      {
        type: "ol",
        items: [
          "The screenshot is fake. Photoshop exists. WhatsApp groups sell template fake screenshots for GHS 20. You dispatch the product and never see the money.",
          "The transfer is real but reversed. A buyer sends the money, you dispatch, then they file a dispute with their bank claiming the transfer was fraudulent. Bank reverses it. You're out the product and the cash.",
          "The transfer is to the wrong number. You gave the buyer the MoMo number of a friend who was holding stock, the friend doesn't check, the buyer sends to your old number, nobody notices for two days. Order is 'paid' and the money is missing.",
        ],
      },
      {
        type: "callout",
        variant: "warn",
        title: "The rule that saves you",
        text: "If money has not appeared in an account you control, the order has not been paid. Full stop. No exceptions for 'regular customers'. No exceptions for 'they sent a screenshot'. This is not about trust — it's about not letting your business depend on someone else's honesty.",
      },
      { type: "h2", text: "What a real checkout looks like" },
      {
        type: "p",
        text: "A real checkout has five properties. Each one removes a specific way you lose money:",
      },
      {
        type: "ul",
        items: [
          "The buyer pays through a system that verifies the payment before telling you it succeeded.",
          "The money routes to an account that you control, not to a shared number.",
          "You get a signed confirmation from the payment processor — not a screenshot from the buyer.",
          "The confirmation includes the exact amount, the currency, and the reference, so you can match it to the order.",
          "You can reconcile it against a ledger — a list of every payment you've ever received, in one place.",
        ],
      },
      {
        type: "p",
        text: "Emco does all five. So does any real checkout — Paystack, Flutterwave, Hubtel, and Stripe all give you the same guarantees. The question is not 'which processor' — it's 'am I using one at all, or am I running a business off SMS messages'.",
      },
      { type: "h2", text: "But my customers prefer MoMo" },
      {
        type: "p",
        text: "Good news: a real checkout still lets them pay with MoMo. The buyer selects MTN MoMo, gets a prompt on their phone, approves it, and the money lands in your MoMo — but the payment processor is the one verifying it, not the buyer. You get a confirmation you can trust. The buyer gets the same simple experience. Everyone wins except the people running fake screenshot scams.",
      },
      {
        type: "callout",
        variant: "info",
        title: "The number that should scare you",
        text: "Across sellers we've onboarded, the average loss to fake screenshots in the first 30 days is about GHS 340. Over a year, that's more than the cost of a paid Emco plan. You're already paying for payment protection — you're just paying in lost product instead of a subscription.",
      },
      {
        type: "p",
        text: "The move off screenshot-based payment is not a technology upgrade. It's a decision that your business is worth protecting. Once you make it, you don't go back.",
      },
    ],
  },
  {
    slug: "product-photos-that-sell-on-a-phone",
    title: "Product photos that sell (taken on the phone you already have)",
    excerpt:
      "You don't need a camera, a lightbox, or a studio. You need north-facing window light, a plain surface, and 12 minutes. Here's the exact setup we teach every new seller.",
    category: "selling-playbook",
    tags: ["photos", "marketing", "phone"],
    author: "efua-asante",
    date: "2025-03-05",
    readTimeFallback: 8,
    cover:
      "https://images.unsplash.com/photo-1441986300917-64674bd600d8?w=1600&h=900&fit=crop",
    featured: false,
    body: [
      {
        type: "p",
        text: "I've reviewed thousands of seller photos in my career. The ones that sell are almost never taken in a studio. They're taken near a window, on a clean surface, with the phone the seller already owns. The ones that don't sell are taken in dim rooms, against a cluttered background, with the seller's thumb in the corner.",
      },
      {
        type: "p",
        text: "The difference is not equipment. It's light and clutter. Fix both and your photos will outperform 80% of what's on Instagram.",
      },
      { type: "h2", text: "The 12-minute setup" },
      {
        type: "p",
        text: "You need three things. None of them cost money.",
      },
      {
        type: "ol",
        items: [
          "A north-facing window. North light is soft and even. South light is harsh and casts shadows. If you only have south light, hang a thin white curtain in front of it.",
          "A plain surface. A white bedsheet, a wooden table, or a clean floor tile. The point is that the background does not compete with the product.",
          "A second surface for bounce light. A piece of white A4 paper, a white pillow, or a book with white pages. Put it on the shadow side of your product to fill in the shadows.",
        ],
      },
      {
        type: "callout",
        variant: "tip",
        title: "The 2-minute test",
        text: "Take one photo of your product in the setup above, and one photo in your normal spot. Send both to a friend and ask which one looks more like a real store. That's the only review that matters.",
      },
      { type: "h2", text: "Shoot at eye level, then drop" },
      {
        type: "p",
        text: "The single biggest upgrade you can make is to stop taking photos from above. Phone-at-eye-level, looking at the product from the side, makes products look bigger and more real. Then take a second photo from slightly above at a 45-degree angle — this is the 'beauty shot' most e-commerce uses.",
      },
      {
        type: "ul",
        items: [
          "Eye level (0°) — best for showing shape and silhouette",
          "45° above — the standard product shot, good for most things",
          "90° above (flat lay) — only for small items like jewelry or cosmetics",
          "Close-up detail — one photo of a texture, stitch, or label",
        ],
      },
      { type: "h2", text: "Clean the background, don't blur it" },
      {
        type: "p",
        text: "Portrait-mode bokeh on a product photo looks like a mistake. Instead, remove the background entirely — you can do this in 30 seconds in the Emco editor, or with free tools like remove.bg. A product on a plain background sells more than the same product on a blurry couch.",
      },
      {
        type: "callout",
        variant: "warn",
        title: "Don't use stock photos",
        text: "Buyers on Instagram have seen every stock photo ever taken. Using one signals 'this seller is not real'. If you can't photograph your product yet, photograph the box it came in. Anything real beats anything fake.",
      },
      { type: "h2", text: "The 5-photo rule" },
      {
        type: "p",
        text: "Every product needs 5 photos, minimum. Not 1. Five:",
      },
      {
        type: "ol",
        items: [
          "A hero shot — the whole product, centered, on a clean background",
          "A 45° angle — same product, slightly different angle",
          "A scale shot — product next to something people know the size of (a hand, a coin, a phone)",
          "A detail shot — close-up of a texture, stitch, label, or button",
          "A 'in use' shot — someone actually holding or using the product",
        ],
      },
      {
        type: "p",
        text: "Five photos is not about looking professional. It's about answering the question every buyer has before they pay: 'will this actually look like the picture when it arrives?' The more angles you show, the less they have to guess, and the higher your conversion rate goes.",
      },
      { type: "h2", text: "What to do when you finish shooting" },
      {
        type: "p",
        text: "Take 10x more than you need. Then delete everything that isn't sharp. Then pick the 5 that best answer 'what does this look like, and how big is it'. Don't over-edit — a slightly warm white balance reads as 'real', a heavily-filtered photo reads as 'hiding something'.",
      },
      {
        type: "p",
        text: "That's the whole guide. Twelve minutes, one window, five photos, and a plain background. The sellers who do this consistently sell more than the sellers with better equipment. Every time.",
      },
    ],
  },
  {
    slug: "from-30-orders-a-week-to-140",
    title: "From 30 orders a week to 140: how Ama's Kitchen did it",
    excerpt:
      "No ads. No influencer deal. No new products. Just a storefront, a WhatsApp broadcast list, and a decision to stop answering the same three questions fifty times a day.",
    category: "seller-stories",
    tags: ["case-study", "growth", "accra"],
    author: "ama-mensah",
    date: "2025-02-26",
    readTimeFallback: 9,
    cover:
      "https://images.unsplash.com/photo-1556910103-1c02745aae4d?w=1600&h=900&fit=crop",
    featured: false,
    body: [
      {
        type: "p",
        text: "Ama Serwaa runs Ama's Kitchen out of her home in East Legon. She sells jollof, waakye, and a rotating menu of pastries that sells out within an hour of posting. When I first talked to her, she was doing about 30 orders a week. Six months later, she was doing 140. Same menu. Same prices. Same WhatsApp number.",
      },
      {
        type: "p",
        text: "I asked her what changed. Her answer was not what I expected.",
      },
      {
        type: "quote",
        text: "I stopped answering 'how much is it'. That's it. That's the whole change.",
        attribution: "Ama Serwaa, Ama's Kitchen",
      },
      { type: "h2", text: "The problem with DM-based ordering" },
      {
        type: "p",
        text: "Before, every customer would DM Ama to ask three things: how much, what's on the menu today, and can you deliver to [area]. She answered those questions 50 times a day. Each answer took 2 minutes. That's 100 minutes of copy-pasting a day, on top of actually cooking and delivering.",
      },
      {
        type: "p",
        text: "She wasn't losing customers to competitors. She was losing them to the bottleneck of her own replies. Buyers would message at 6pm and not hear back until 7:30 because she was cooking. By then they'd ordered somewhere else.",
      },
      { type: "h2", text: "What she actually changed" },
      {
        type: "p",
        text: "Three things, in this order:",
      },
      {
        type: "ol",
        items: [
          "She put her whole menu on a real storefront — every item, every price, every delivery zone, with photos. The link is what she shares on WhatsApp now.",
          "She moved payment to the checkout. Buyers pay when they order, not when the food arrives. No more 'I'll send when you drop off'.",
          "She set up a WhatsApp broadcast list — once a day at 10am, the day's menu goes out with the store link. Not a group chat. A broadcast. Nobody sees anyone else's number.",
        ],
      },
      {
        type: "callout",
        variant: "tip",
        title: "The broadcast list was the multiplier",
        text: "The storefront alone got her to ~60 orders a week. The daily broadcast is what took her from 60 to 140. Buyers don't want to remember to check your store — they want to be reminded at the same time every day. 10am is the sweet spot for lunch orders.",
      },
      { type: "h2", text: "The numbers" },
      {
        type: "p",
        text: "After 6 months:",
      },
      {
        type: "ul",
        items: [
          "Orders per week: 30 → 140 (4.6x)",
          "Average order value: GHS 45 → GHS 68 (higher because buyers order more per checkout when prices are visible)",
          "Time spent on DMs: ~2 hours/day → ~15 minutes/day (she still replies to questions, but they're 'real' questions now, not 'how much')",
          "Lost orders to 'someone else answered first': ~40% → under 5%",
          "Fake transfer screenshots per month: 3–4 → 0 (payment happens at checkout)",
        ],
      },
      { type: "h2", text: "What she says she'd do differently" },
      {
        type: "p",
        text: "I asked her this specifically, because I ask every seller we feature. Her answer:",
      },
      {
        type: "quote",
        text: "I would have done it a year earlier. I thought a real storefront would feel less personal, like I was becoming a supermarket. It's the opposite. My regulars say it's easier to order now. And I actually have time to talk to them when they call, because I'm not copy-pasting prices all day.",
        attribution: "Ama Serwaa",
      },
      {
        type: "p",
        text: "Ama's Kitchen is still on WhatsApp. She still answers every DM. But the DM is no longer where the transaction happens — it's where the relationship happens. That's the shift every food seller eventually has to make.",
      },
    ],
  },
  {
    slug: "inventory-for-one-person-shops",
    title: "Inventory management for one-person shops",
    excerpt:
      "You don't need a spreadsheet with 40 tabs. You need three lists and a weekly habit. Here's the exact system we recommend for solo sellers doing under 500 orders a month.",
    category: "operations",
    tags: ["inventory", "systems", "spreadsheet"],
    author: "ama-mensah",
    date: "2025-02-19",
    readTimeFallback: 5,
    cover:
      "https://images.unsplash.com/photo-1553413077-190dd305871c?w=1600&h=900&fit=crop",
    featured: false,
    body: [
      {
        type: "p",
        text: "Every 'inventory management' guide I've ever read was written for a company with a warehouse and a full-time ops person. Solo sellers don't need that. They need three lists and a 15-minute weekly habit.",
      },
      { type: "h2", text: "The three lists" },
      {
        type: "ol",
        items: [
          "What you have right now. Item, quantity, cost per unit. One line per SKU. This is your 'current stock' list.",
          "What you've ordered but hasn't arrived. Item, quantity, expected date. This is your 'in transit' list.",
          "What you've promised to customers but haven't shipped yet. Order number, item, quantity, customer. This is your 'committed' list.",
        ],
      },
      {
        type: "p",
        text: "That's it. Three lists. The first list is what you can sell today. The second list is what you'll have soon. The third list is what's already promised but not yet dispatched — if you don't track this, you will sell the last item twice and disappoint someone.",
      },
      {
        type: "callout",
        variant: "info",
        title: "The 'available to sell' formula",
        text: "Available to sell = Current stock − Committed. If you have 10 units in stock and 4 are committed to existing orders, you have 6 available. Never sell more than what's available to sell.",
      },
      { type: "h2", text: "The weekly 15-minute habit" },
      {
        type: "p",
        text: "Every Sunday evening, do three things:",
      },
      {
        type: "ol",
        items: [
          "Count your actual physical stock for the 5 items that matter most (your best-sellers). Compare to what the list says. Fix any differences.",
          "Move anything from 'in transit' that's actually arrived into 'current stock'.",
          "Look at 'committed' and make sure nothing has been sitting there more than 5 days. If it has, either dispatch it or contact the customer.",
        ],
      },
      {
        type: "p",
        text: "Fifteen minutes, once a week. If your business is bigger than this can handle, you'll know — you'll have a second person helping, or your weekly count will take more than 30 minutes. At that point, upgrade to a real system. Until then, don't over-engineer.",
      },
      { type: "h2", text: "When to stop using a spreadsheet" },
      {
        type: "p",
        text: "Spreadsheets break at three points: when you have more than ~50 SKUs, when you have more than ~2 people touching the inventory, or when you're doing more than ~500 orders a month. Before any of those, a spreadsheet is the right tool. After any of them, you need a real inventory system — Emco's built-in inventory covers up to about 500 orders/month, then you'd want to look at something heavier.",
      },
      {
        type: "p",
        text: "The most common mistake I see is a seller with 8 products trying to set up a full ERP. That's not ambition — it's procrastination. Ship some orders. The system can come later.",
      },
    ],
  },
  {
    slug: "how-to-write-product-descriptions",
    title: "How to write product descriptions that don't sound like everyone else's",
    excerpt:
      "'High quality, affordable, perfect for any occasion.' Three clichés that mean nothing. Here's the structure that turns a description into a reason to buy.",
    category: "selling-playbook",
    tags: ["copywriting", "product", "marketing"],
    author: "efua-asante",
    date: "2025-02-12",
    readTimeFallback: 6,
    cover:
      "https://images.unsplash.com/photo-1523381210434-271e8be1f52b?w=1600&h=900&fit=crop",
    featured: false,
    body: [
      {
        type: "p",
        text: "Here's a product description I saw last week, word for word: 'Beautiful high-quality leather bag, perfect for any occasion, affordable price, fast delivery.' I have no idea what that bag looks like. I have no idea why I should buy it. I have no idea who it's for. Neither does anyone else reading it.",
      },
      {
        type: "p",
        text: "The problem isn't that the seller is bad at writing. The problem is that they're writing the same thing as every other bag seller, and buyers have learned to skip those descriptions entirely.",
      },
      { type: "h2", text: "The 4-question structure" },
      {
        type: "p",
        text: "Every good description answers four questions, in this order:",
      },
      {
        type: "ol",
        items: [
          "What is it, specifically? Not 'a bag' — 'a 12-inch leather tote with a zip pocket and a shoulder strap'.",
          "Who is it for, and where will they use it? Not 'everyone' — 'women who carry a laptop and want a bag that doesn't look like a laptop bag'.",
          "What's one detail that's unusually good? Not 'high quality' — 'the lining is cotton, not polyester, so it doesn't get clammy in heat'.",
          "What's the exact size or spec? Not 'one size fits all' — '38cm wide, 30cm tall, 12cm deep'.",
        ],
      },
      {
        type: "callout",
        variant: "tip",
        title: "The 'would I say this to a friend' test",
        text: "If you wouldn't say the sentence to a friend in real life, don't put it in the description. 'High quality' is not a sentence you say. 'The zipper is YKK and won't stick' is a sentence you say.",
      },
      { type: "h2", text: "The 5-line template" },
      {
        type: "p",
        text: "Here's the exact structure I give every seller I work with. Fill it in for every product:",
      },
      {
        type: "code",
        language: "text",
        code: "1. [Product] is a [what it is] for [who] who want to [outcome].\n2. Made from [material] — [one specific detail about the material].\n3. [One sentence about the exact size or spec].\n4. [One sentence about a specific use case].\n5. [One sentence on what makes it different from similar products].",
      },
      {
        type: "p",
        text: "Five sentences. That's the whole description. It's more than 90% of what's on Instagram, and it's actually useful.",
      },
      { type: "h2", text: "Example: before and after" },
      {
        type: "p",
        text: "Before: 'Beautiful high-quality leather bag, perfect for any occasion, affordable price, fast delivery.'",
      },
      {
        type: "p",
        text: "After: 'The Akosua Tote is a 12-inch leather shoulder bag for women who carry a laptop to work but want to look like they don't. Made from full-grain cowhide, with a cotton lining that doesn't get clammy. 38cm wide, 30cm tall, 12cm deep — fits a 13-inch laptop plus a water bottle. The zip pocket on the inside is big enough for a phone and wallet, so you don't have to dig. Unlike most totes at this price, the leather is vegetable-tanned, so it darkens over time instead of peeling.'",
      },
      {
        type: "p",
        text: "Same product. Same price. But now you know who it's for, what it's made of, how big it is, and why it's different. One of those descriptions sells. The other doesn't.",
      },
      { type: "h2", text: "The one line most sellers skip" },
      {
        type: "p",
        text: "The last line of the template — what makes it different — is the one most sellers skip. It feels like bragging. It's not. It's information. A buyer choosing between your bag and someone else's needs a reason to pick yours. If you don't give them one, they'll pick the one with the better photo, and that decision has nothing to do with how good your product actually is.",
      },
    ],
  },
];

/* ================================================================
   Helpers. Kept here so any page can import { POSTS, getPostBySlug }
   without pulling in the whole module.
   ================================================================ */
export const getPostBySlug = (slug) =>
  POSTS.find((p) => p.slug === slug) || null;

export const getPostsByCategory = (categorySlug) =>
  POSTS.filter((p) => p.category === categorySlug);

export const getPostsByTag = (tagSlug) =>
  POSTS.filter((p) => p.tags.includes(tagSlug));

export const getPostsByAuthor = (authorSlug) =>
  POSTS.filter((p) => p.author === authorSlug);

export const getFeaturedPost = () => POSTS.find((p) => p.featured) || POSTS[0];

export const getAllTags = () => {
  const set = new Set();
  POSTS.forEach((p) => p.tags.forEach((t) => set.add(t)));
  return Array.from(set).sort();
};

export const getAuthor = (slug) => AUTHORS[slug] || null;
export const getCategory = (slug) => CATEGORIES[slug] || null;