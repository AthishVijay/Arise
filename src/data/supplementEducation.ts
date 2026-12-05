/** General, non-personalised education. No dosing, no stacks, no recommendations. */
export interface EduTopic { id: string; title: string; summary: string; points: string[] }

export const SUPPLEMENT_BASICS: EduTopic[] = [
  {
    id: 'what', title: 'What supplements are',
    summary: 'Products intended to add to the diet — powders, capsules, drinks. In many countries they are regulated more like food than medicine.',
    points: [
      'Manufacturers usually do not have to prove a product works before selling it.',
      'Label accuracy and purity vary between brands and batches.',
      'Independent third-party testing programmes check some products for contaminants and banned substances.',
      'For most people, regular meals, sleep and consistent training matter far more than any supplement.',
    ],
  },
  {
    id: 'safety', title: 'Safety considerations',
    summary: 'A product being "natural" or sold over the counter does not make it safe for everyone.',
    points: [
      'Supplements can interact with prescription medicines. A pharmacist or doctor can check this for you.',
      'People with kidney, liver or heart conditions, who are pregnant or breastfeeding, or under 18 should talk to a doctor first.',
      'High-stimulant products can affect heart rate, blood pressure, anxiety and sleep.',
      'Stop using a product and seek medical advice if you notice unexpected symptoms.',
    ],
  },
  {
    id: 'flags', title: 'Red flags on labels and adverts',
    summary: 'Marketing claims are not evidence.',
    points: [
      '"Proprietary blend" without listed amounts — you cannot know what you are taking.',
      'Promises of rapid fat loss, "steroid-like" results or muscle gain without training.',
      'Products marketed as "testosterone boosters", "SARMs" or "prohormones" — some contain unlisted drugs.',
      'Before-and-after photos, countdown timers and "doctors hate this" style claims.',
    ],
  },
];

/** Commonly discussed products — what they are and what to be careful about. */
export const COMMON_PRODUCTS: EduTopic[] = [
  {
    id: 'protein', title: 'Protein powders',
    summary: 'A convenient food product (often from milk, egg, soy or pea). It provides protein but no special benefit over protein from regular food.',
    points: ['Check for allergens such as milk, soy or gluten.', 'Some products contain added sugar, caffeine or other ingredients — read the full label.', 'Useful mainly for convenience, not as a requirement for training.'],
  },
  {
    id: 'creatine', title: 'Creatine',
    summary: 'One of the most studied sports supplements, mainly researched for short, high-intensity exercise in adults.',
    points: ['Not recommended for under-18s without medical guidance.', 'People with kidney conditions should speak to a doctor before use.', 'Amounts and use should be discussed with a qualified professional — ARISE does not provide dosing.'],
  },
  {
    id: 'caffeine', title: 'Caffeine & pre-workouts',
    summary: 'Caffeine is a stimulant found in coffee, tea and many "pre-workout" products, which often combine several stimulants.',
    points: ['Pre-workout products can contain much more caffeine than a cup of coffee.', 'Caffeine late in the day can affect sleep — which itself affects recovery.', 'Not advised for under-18s or people sensitive to stimulants or with heart conditions.'],
  },
  {
    id: 'vitamins', title: 'Vitamins & minerals',
    summary: 'Useful when a deficiency has been identified, for example through a blood test arranged by a doctor.',
    points: ['More is not better — some vitamins and minerals are harmful in excess.', 'A varied diet covers most needs for most people.', 'Ask a doctor or dietitian before taking them long-term.'],
  },
];

export const MINOR_NOTICE = 'For users under 18, health organisations generally advise against sports supplements unless a doctor recommends them. Focus on regular meals, water, sleep and enjoyable training. ARISE does not give supplement advice.';
