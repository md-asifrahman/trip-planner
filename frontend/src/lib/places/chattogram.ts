import type { L10n, Place } from "./types";

// Shared advisory for the remote upazilas of Bandarban, where tourist travel has been suspended
// at times for security reasons.
const HILL_TRACTS_ACCESS: L10n = {
  en: "Tourist access to Ruma and Thanchi has been suspended at times for security reasons. Check with the Bandarban district administration before you go, register at the army camp, and travel with a registered local guide.",
  bn: "নিরাপত্তার কারণে রুমা ও থানচিতে পর্যটক যাতায়াত মাঝেমধ্যে বন্ধ রাখা হয়। যাওয়ার আগে বান্দরবান জেলা প্রশাসনের কাছ থেকে খোঁজ নিন, আর্মি ক্যাম্পে নাম নিবন্ধন করুন এবং নিবন্ধিত স্থানীয় গাইড সাথে নিন।",
};

export const CHATTOGRAM_PLACES: Place[] = [
  // Cox's Bazar
  {
    id: "coxs-bazar-beach",
    division: "chattogram",
    district: "coxs-bazar",
    category: "beach",
    name: { en: "Cox's Bazar Sea Beach", bn: "কক্সবাজার সমুদ্র সৈকত" },
    lat: 21.4293,
    lng: 91.974,
    summary: {
      en: "One of the longest natural sandy beaches in the world, running about 120 km. Laboni, Sugandha and Kolatoli points are the busiest stretches, with beach chairs, food stalls and sunsets over the Bay of Bengal.",
      bn: "প্রায় ১২০ কিলোমিটার লম্বা, পৃথিবীর দীর্ঘতম প্রাকৃতিক বালুকাময় সৈকতগুলোর একটি। লাবণী, সুগন্ধা আর কলাতলী পয়েন্টে সবচেয়ে বেশি ভিড় — বিচ চেয়ার, খাবারের দোকান আর বঙ্গোপসাগরে সূর্যাস্ত।",
    },
    howToGo: {
      en: "From Dhaka: overnight bus (10–12 hours), direct train to Cox's Bazar station, or about an hour by air. In town, use CNGs, easy-bikes or the beach jeeps.",
      bn: "ঢাকা থেকে রাতের বাসে ১০–১২ ঘণ্টা, সরাসরি ট্রেনে কক্সবাজার স্টেশন, অথবা বিমানে প্রায় এক ঘণ্টা। শহরের ভেতরে সিএনজি, ইজিবাইক বা বিচের জিপে ঘোরা যায়।",
    },
    stay: {
      en: "Hundreds of hotels in Kolatoli and the Hotel-Motel zone, from budget rooms to resorts along Marine Drive. Book early for winter weekends and holidays.",
      bn: "কলাতলী ও হোটেল-মোটেল জোনে বাজেট থেকে শুরু করে মেরিন ড্রাইভের রিসোর্ট পর্যন্ত শত শত হোটেল আছে। শীতের ছুটি আর উইকেন্ডে আগেভাগে বুক করুন।",
    },
    cost: {
      en: "Rooms roughly ৳1,500–8,000 a night; meals ৳300–1,000 per person.",
      bn: "রুম ভাড়া মোটামুটি রাতপ্রতি ৳১,৫০০–৮,০০০; খাবার জনপ্রতি ৳৩০০–১,০০০।",
    },
    duration: { en: "2–3 days", bn: "২–৩ দিন" },
    bestMonths: [11, 12, 1, 2, 3],
    tips: [
      {
        en: "Swim only between the lifeguard flags; currents are strong at low tide.",
        bn: "শুধু লাইফগার্ডের পতাকার মাঝখানে গোসল করুন; ভাটার সময় স্রোত বেশি থাকে।",
      },
      {
        en: "Fix the price for beach chairs, photographers and horse rides before you start.",
        bn: "বিচ চেয়ার, ফটোগ্রাফার বা ঘোড়ায় চড়ার আগে দাম ঠিক করে নিন।",
      },
    ],
  },
  {
    id: "himchari",
    division: "chattogram",
    district: "coxs-bazar",
    category: "nature",
    name: { en: "Himchari National Park", bn: "হিমছড়ি জাতীয় উদ্যান" },
    lat: 21.3535,
    lng: 92.0475,
    summary: {
      en: "Green hills meet the sea about 12 km south of town on Marine Drive. Climb the steps to the hilltop viewpoint, and see the small waterfall, which is at its fullest in and just after the monsoon.",
      bn: "শহর থেকে মেরিন ড্রাইভ ধরে প্রায় ১২ কিলোমিটার দক্ষিণে, যেখানে সবুজ পাহাড় এসে সমুদ্রে মিশেছে। সিঁড়ি বেয়ে পাহাড়চূড়ার ভিউপয়েন্টে উঠুন, আর দেখে নিন ছোট্ট ঝরনাটি — বর্ষায় ও বর্ষার ঠিক পরে এতে সবচেয়ে বেশি পানি থাকে।",
    },
    howToGo: {
      en: "Hire a CNG or a shared jeep from Kolatoli; it takes about 20–30 minutes. Most people combine it with Inani Beach on the same trip.",
      bn: "কলাতলী থেকে সিএনজি বা শেয়ার্ড জিপে ২০–৩০ মিনিট। বেশিরভাগ মানুষ একই যাত্রায় ইনানী বিচও ঘুরে আসেন।",
    },
    stay: {
      en: "Day trip from Cox's Bazar; a few resorts line Marine Drive nearby.",
      bn: "কক্সবাজার থেকে দিনে গিয়ে দিনেই ফেরা যায়; কাছেই মেরিন ড্রাইভের ধারে কিছু রিসোর্ট আছে।",
    },
    cost: {
      en: "Small entry fee; a CNG for Himchari and Inani together costs roughly ৳800–1,500.",
      bn: "সামান্য প্রবেশ ফি; হিমছড়ি ও ইনানী মিলিয়ে সিএনজি ভাড়া মোটামুটি ৳৮০০–১,৫০০।",
    },
    duration: { en: "2–3 hours", bn: "২–৩ ঘণ্টা" },
    bestMonths: [8, 9, 10, 11, 12, 1, 2],
    tips: [
      {
        en: "The hilltop climb is steep; go in the morning before it gets hot.",
        bn: "পাহাড়ে ওঠার সিঁড়ি বেশ খাড়া; গরম পড়ার আগে সকালে যান।",
      },
    ],
  },
  {
    id: "inani-beach",
    division: "chattogram",
    district: "coxs-bazar",
    category: "beach",
    name: { en: "Inani Beach", bn: "ইনানী সমুদ্র সৈকত" },
    lat: 21.2158,
    lng: 92.0475,
    summary: {
      en: "A quieter beach about 30 km south of Cox's Bazar, known for the coral boulders that appear at low tide and its clear water and sunsets.",
      bn: "কক্সবাজার থেকে প্রায় ৩০ কিলোমিটার দক্ষিণে তুলনামূলক নিরিবিলি সৈকত। ভাটার সময় জেগে ওঠা প্রবাল পাথর, স্বচ্ছ পানি আর সূর্যাস্তের জন্য বিখ্যাত।",
    },
    howToGo: {
      en: "About an hour from Kolatoli by CNG or jeep along Marine Drive, with the hills on one side and the sea on the other.",
      bn: "কলাতলী থেকে সিএনজি বা জিপে মেরিন ড্রাইভ ধরে প্রায় এক ঘণ্টা — এক পাশে পাহাড়, অন্য পাশে সমুদ্র।",
    },
    stay: {
      en: "A few larger resorts sit right by the beach; most visitors stay in Cox's Bazar and come for the day.",
      bn: "সৈকতের পাশেই কয়েকটি বড় রিসোর্ট আছে; তবে বেশিরভাগ মানুষ কক্সবাজারে থেকে দিনে ঘুরে আসেন।",
    },
    cost: {
      en: "No entry fee; transport is the main cost.",
      bn: "প্রবেশ ফি নেই; মূল খরচ যাতায়াতে।",
    },
    duration: { en: "Half a day", bn: "আধা দিন" },
    bestMonths: [11, 12, 1, 2, 3],
    tips: [
      {
        en: "Check the tide times: the coral rocks only show at low tide.",
        bn: "জোয়ার-ভাটার সময় দেখে যান — প্রবাল পাথর শুধু ভাটার সময় দেখা যায়।",
      },
      {
        en: "The rocks are sharp and slippery; wear sandals with grip.",
        bn: "পাথরগুলো ধারালো ও পিচ্ছিল; ভালো গ্রিপের স্যান্ডেল পরুন।",
      },
    ],
  },
  {
    id: "saint-martins-island",
    division: "chattogram",
    district: "coxs-bazar",
    category: "island",
    name: { en: "Saint Martin's Island", bn: "সেন্টমার্টিন দ্বীপ" },
    lat: 20.6284,
    lng: 92.3219,
    summary: {
      en: "Bangladesh's only coral island, in the Bay of Bengal south of Teknaf. Turquoise water, coconut palms, coral-strewn shores, and Chhera Dwip at its southern tip.",
      bn: "টেকনাফের দক্ষিণে বঙ্গোপসাগরে বাংলাদেশের একমাত্র প্রবাল দ্বীপ। ফিরোজা পানি, নারকেল গাছ, প্রবালে ভরা তীর, আর দক্ষিণ প্রান্তে ছেঁড়া দ্বীপ।",
    },
    howToGo: {
      en: "Tourist ships run in season from Teknaf, and on some services from Cox's Bazar. Travel only on authorised ships, with a ticket bought through the official system.",
      bn: "মৌসুমে টেকনাফ থেকে, আর কিছু সার্ভিসে কক্সবাজার থেকে পর্যটক জাহাজ চলে। শুধু অনুমোদিত জাহাজে, অফিসিয়াল ব্যবস্থায় কেনা টিকেটে যাতায়াত করুন।",
    },
    stay: {
      en: "Simple guesthouses and resorts on the island, where overnight stays are allowed. Rooms are limited, so book together with your ship ticket.",
      bn: "দ্বীপে সাধারণ মানের গেস্টহাউস ও রিসোর্ট আছে (রাত্রিযাপন অনুমোদিত সময়ে)। রুম সীমিত, তাই জাহাজের টিকেটের সাথেই বুক করে ফেলুন।",
    },
    cost: {
      en: "Ship tickets and rooms rise sharply at peak times; budget for a two-way ship fare plus food on the island.",
      bn: "ভরা মৌসুমে জাহাজ ও রুমের দাম অনেক বেড়ে যায়; যাওয়া-আসার জাহাজ ভাড়া আর দ্বীপে খাবারের খরচ হিসেবে রাখুন।",
    },
    duration: { en: "Day trip or 1–2 nights", bn: "দিনে গিয়ে ফেরা বা ১–২ রাত" },
    bestMonths: [11, 12, 1],
    tips: [
      {
        en: "Don't take coral, shells or plastic onto the beach; the island is an ecologically critical area.",
        bn: "প্রবাল বা ঝিনুক তুলবেন না, সৈকতে প্লাস্টিক নেবেন না — দ্বীপটি পরিবেশগতভাবে সংকটাপন্ন এলাকা।",
      },
      {
        en: "Night lights, loud music and beach bonfires are not allowed.",
        bn: "রাতে সৈকতে আলো জ্বালানো, উচ্চ শব্দে গান বা আগুন জ্বালানো নিষেধ।",
      },
    ],
    warning: {
      en: "Visits are restricted to protect the island. Under the 2024–25 rules, tourists could go only from November to January, with day trips only in November, a daily visitor limit, and online registration. Rules change each season, so check the current notice before you plan.",
      bn: "দ্বীপ রক্ষায় পর্যটক যাতায়াত সীমিত। ২০২৪–২৫ মৌসুমের নিয়মে শুধু নভেম্বর থেকে জানুয়ারি যাওয়া যেত — নভেম্বরে শুধু দিনে গিয়ে ফেরা, দৈনিক পর্যটকের সীমা আর অনলাইন নিবন্ধন বাধ্যতামূলক ছিল। প্রতি মৌসুমে নিয়ম বদলায়, তাই পরিকল্পনার আগে সর্বশেষ নোটিশ দেখে নিন।",
    },
  },
  {
    id: "ramu",
    division: "chattogram",
    district: "coxs-bazar",
    category: "heritage",
    name: { en: "Ramu Buddhist Monasteries", bn: "রামুর বৌদ্ধ বিহার" },
    lat: 21.4455,
    lng: 92.0996,
    summary: {
      en: "A quiet town of Buddhist monasteries and pagodas, with Burmese-style wooden viharas, Ramkot hill and a 100-foot reclining Buddha.",
      bn: "বৌদ্ধ বিহার আর প্যাগোডার শান্ত এক জনপদ — বার্মিজ ধাঁচের কাঠের বিহার, রামকোট পাহাড় আর ১০০ ফুট লম্বা শায়িত বুদ্ধমূর্তি।",
    },
    howToGo: {
      en: "About 30–40 minutes from Cox's Bazar town by CNG or bus towards Ramu.",
      bn: "কক্সবাজার শহর থেকে সিএনজি বা রামুগামী বাসে প্রায় ৩০–৪০ মিনিট।",
    },
    stay: {
      en: "Easy half-day trip from Cox's Bazar.",
      bn: "কক্সবাজার থেকে আধা দিনেই ঘুরে আসা যায়।",
    },
    cost: {
      en: "Monasteries are free; a CNG for the round trip costs roughly ৳600–1,000.",
      bn: "বিহারে প্রবেশ ফ্রি; যাওয়া-আসার সিএনজি ভাড়া মোটামুটি ৳৬০০–১,০০০।",
    },
    duration: { en: "Half a day", bn: "আধা দিন" },
    bestMonths: [10, 11, 12, 1, 2, 3],
    tips: [
      {
        en: "Dress modestly and take off your shoes inside the viharas.",
        bn: "শালীন পোশাক পরুন এবং বিহারের ভেতরে জুতা খুলে রাখুন।",
      },
    ],
  },
  {
    id: "maheshkhali",
    division: "chattogram",
    district: "coxs-bazar",
    category: "island",
    name: { en: "Maheshkhali Island", bn: "মহেশখালী দ্বীপ" },
    lat: 21.5284,
    lng: 91.975,
    summary: {
      en: "The only hilly island in Bangladesh, a short boat ride from Cox's Bazar. Climb to the Adinath Temple on Mainak hill and see the mangroves, salt fields and betel-leaf gardens.",
      bn: "বাংলাদেশের একমাত্র পাহাড়ি দ্বীপ, কক্সবাজার থেকে অল্প সময়ের নৌযাত্রা। মৈনাক পাহাড়ের আদিনাথ মন্দিরে উঠুন, দেখুন ম্যানগ্রোভ বন, লবণের মাঠ আর পানের বরজ।",
    },
    howToGo: {
      en: "Speedboat from 6 No. Jetty in Cox's Bazar takes about 15–20 minutes; slower boats take longer. Rickshaws and easy-bikes go to Adinath from the island jetty.",
      bn: "কক্সবাজারের ৬ নম্বর জেটি থেকে স্পিডবোটে প্রায় ১৫–২০ মিনিট; সাধারণ নৌকায় আরও বেশি সময় লাগে। দ্বীপের ঘাট থেকে রিকশা বা ইজিবাইকে আদিনাথ যাওয়া যায়।",
    },
    stay: {
      en: "Day trip from Cox's Bazar.",
      bn: "কক্সবাজার থেকে দিনে গিয়ে দিনে ফেরা যায়।",
    },
    cost: {
      en: "Speedboat fare is modest; agree on the island transport fare before you set off.",
      bn: "স্পিডবোট ভাড়া সাধ্যের মধ্যে; দ্বীপের ভেতরের গাড়ি ভাড়া আগেই ঠিক করে নিন।",
    },
    duration: { en: "Half a day", bn: "আধা দিন" },
    bestMonths: [11, 12, 1, 2, 3],
    tips: [
      {
        en: "Wear the life jacket on the speedboat, and skip the crossing when the sea is rough.",
        bn: "স্পিডবোটে লাইফ জ্যাকেট পরুন; সাগর উত্তাল থাকলে পার হবেন না।",
      },
    ],
  },

  // Bandarban
  {
    id: "nilgiri",
    division: "chattogram",
    district: "bandarban",
    category: "hills",
    name: { en: "Nilgiri", bn: "নীলগিরি" },
    lat: 21.9135,
    lng: 92.3244,
    summary: {
      en: "A hilltop viewpoint about 2,200 feet up on the Bandarban–Thanchi road, often standing above the clouds. It is run by the Bangladesh Army and has a resort at the top.",
      bn: "বান্দরবান–থানচি সড়কে প্রায় ২,২০০ ফুট উঁচু পাহাড়চূড়ার ভিউপয়েন্ট, প্রায়ই মেঘের উপরে থাকে। এটি বাংলাদেশ সেনাবাহিনী পরিচালনা করে, চূড়ায় একটি রিসোর্টও আছে।",
    },
    howToGo: {
      en: "About 47 km from Bandarban town. Hire a jeep (chander gari) for the day; it takes around 1.5–2 hours each way on winding hill roads.",
      bn: "বান্দরবান শহর থেকে প্রায় ৪৭ কিলোমিটার। সারাদিনের জন্য জিপ (চাঁদের গাড়ি) ভাড়া নিন; আঁকাবাঁকা পাহাড়ি পথে এক দিকে ১.৫–২ ঘণ্টা লাগে।",
    },
    stay: {
      en: "The Nilgiri resort is popular and books out early; otherwise stay in Bandarban town.",
      bn: "নীলগিরির রিসোর্ট জনপ্রিয়, তাড়াতাড়ি বুক হয়ে যায়; নইলে বান্দরবান শহরে থাকুন।",
    },
    cost: {
      en: "Entry fee per person; a day jeep is shared by the group, roughly ৳4,000–6,000.",
      bn: "জনপ্রতি প্রবেশ ফি; সারাদিনের জিপ ভাড়া গ্রুপে ভাগ হয়, মোটামুটি ৳৪,০০০–৬,০০০।",
    },
    duration: { en: "Full day from Bandarban", bn: "বান্দরবান থেকে সারাদিন" },
    bestMonths: [9, 10, 11, 12, 1, 2],
    tips: [
      {
        en: "Go early: clouds sit below the peak in the morning and clear by midday.",
        bn: "সকালে যান — ভোরে মেঘ চূড়ার নিচে থাকে, দুপুরের মধ্যে কেটে যায়।",
      },
      {
        en: "Stop at Chimbuk hill and Shoilo Propat waterfall on the same road.",
        bn: "একই পথে চিম্বুক পাহাড় আর শৈলপ্রপাত ঝরনায় থামতে পারেন।",
      },
    ],
  },
  {
    id: "boga-lake",
    division: "chattogram",
    district: "bandarban",
    category: "lake",
    name: { en: "Boga Lake", bn: "বগা লেক" },
    lat: 21.9803,
    lng: 92.4701,
    summary: {
      en: "A deep, still lake high in the hills of Ruma, surrounded by forest and Bawm villages. It is also the base for treks to Keokradong.",
      bn: "রুমার পাহাড়ের উঁচুতে বন আর বম পাড়ায় ঘেরা গভীর, শান্ত এক লেক। কেওক্রাডং ট্রেকের বেসক্যাম্পও এটি।",
    },
    howToGo: {
      en: "Jeep from Bandarban to Ruma Bazar (about 2–3 hours), register with the army camp and hire a guide, then continue by jeep or on foot to the lake.",
      bn: "বান্দরবান থেকে জিপে রুমা বাজার (প্রায় ২–৩ ঘণ্টা), সেখানে আর্মি ক্যাম্পে নিবন্ধন করে গাইড নিন, তারপর জিপে বা হেঁটে লেকে পৌঁছান।",
    },
    stay: {
      en: "Basic cottages run by local Bawm families beside the lake.",
      bn: "লেকের পাশে স্থানীয় বম পরিবারের চালানো সাধারণ কটেজ।",
    },
    cost: {
      en: "Guide fees, jeep hire and cottage rent are the main costs; split them across the group.",
      bn: "গাইড ফি, জিপ ভাড়া আর কটেজ ভাড়াই মূল খরচ; গ্রুপে ভাগ করে নিন।",
    },
    duration: { en: "2–3 days from Bandarban", bn: "বান্দরবান থেকে ২–৩ দিন" },
    bestMonths: [10, 11, 12, 1, 2],
    tips: [
      {
        en: "Carry your NID or passport with photocopies for the checkpoints.",
        bn: "চেকপোস্টের জন্য জাতীয় পরিচয়পত্র বা পাসপোর্ট আর তার ফটোকপি সাথে রাখুন।",
      },
    ],
    warning: HILL_TRACTS_ACCESS,
  },
  {
    id: "nafakhum",
    division: "chattogram",
    district: "bandarban",
    category: "waterfall",
    name: { en: "Nafakhum Waterfall", bn: "নাফাখুম জলপ্রপাত" },
    lat: 21.7213,
    lng: 92.5773,
    summary: {
      en: "A wide waterfall on the Remakri river deep in Thanchi, reached by boat up the Sangu river and a hike through the hills. One of the most rewarding adventure trips in the country.",
      bn: "থানচির গভীরে রেমাক্রি নদীর চওড়া জলপ্রপাত — সাঙ্গু নদীতে নৌকায় আর পাহাড়ি পথে হেঁটে পৌঁছাতে হয়। দেশের সবচেয়ে রোমাঞ্চকর ভ্রমণগুলোর একটি।",
    },
    howToGo: {
      en: "Jeep from Bandarban to Thanchi, register and hire a guide, take a boat up the Sangu to Remakri, then hike about 2–3 hours to the falls.",
      bn: "বান্দরবান থেকে জিপে থানচি, নিবন্ধন করে গাইড নিন, সাঙ্গু নদী ধরে নৌকায় রেমাক্রি, তারপর প্রায় ২–৩ ঘণ্টা হেঁটে জলপ্রপাতে।",
    },
    stay: {
      en: "Simple homestays in Remakri or Thanchi.",
      bn: "রেমাক্রি বা থানচিতে সাধারণ হোমস্টে।",
    },
    cost: {
      en: "Guide and boat hire are fixed per group, so costs fall a lot in a group of 4–6.",
      bn: "গাইড ও নৌকা ভাড়া গ্রুপপ্রতি নির্ধারিত, তাই ৪–৬ জনের গ্রুপে খরচ অনেক কমে যায়।",
    },
    duration: { en: "3 days from Bandarban", bn: "বান্দরবান থেকে ৩ দিন" },
    bestMonths: [9, 10, 11],
    tips: [
      {
        en: "After heavy rain the river can be too high to cross; follow your guide's call.",
        bn: "ভারী বৃষ্টির পর নদী পার হওয়া বিপজ্জনক হতে পারে; গাইডের সিদ্ধান্ত মেনে চলুন।",
      },
      {
        en: "Wear shoes that grip on wet rock and pack light.",
        bn: "ভেজা পাথরে আঁকড়ে থাকে এমন জুতা পরুন, ব্যাগ হালকা রাখুন।",
      },
    ],
    warning: HILL_TRACTS_ACCESS,
  },
  {
    id: "golden-temple",
    division: "chattogram",
    district: "bandarban",
    category: "heritage",
    name: { en: "Golden Temple (Buddha Dhatu Jadi)", bn: "স্বর্ণমন্দির (বুদ্ধ ধাতু জাদি)" },
    lat: 22.2231,
    lng: 92.1977,
    summary: {
      en: "A gleaming Theravada Buddhist temple on a hilltop just outside Bandarban town, with views over the surrounding hills.",
      bn: "বান্দরবান শহরের ঠিক বাইরে পাহাড়চূড়ায় ঝলমলে থেরবাদী বৌদ্ধ মন্দির, চারপাশের পাহাড়ের চমৎকার দৃশ্য।",
    },
    howToGo: {
      en: "About 15 minutes from Bandarban town by CNG or auto-rickshaw.",
      bn: "বান্দরবান শহর থেকে সিএনজি বা অটোরিকশায় প্রায় ১৫ মিনিট।",
    },
    stay: { en: "Stay in Bandarban town.", bn: "বান্দরবান শহরে থাকুন।" },
    cost: { en: "Small entry fee.", bn: "সামান্য প্রবেশ ফি।" },
    duration: { en: "1–2 hours", bn: "১–২ ঘণ্টা" },
    bestMonths: [10, 11, 12, 1, 2, 3],
    tips: [
      {
        en: "Visiting hours are limited and it closes for prayers; dress modestly and remove your shoes.",
        bn: "দর্শনের সময় সীমিত, প্রার্থনার সময় বন্ধ থাকে; শালীন পোশাক পরুন ও জুতা খুলে প্রবেশ করুন।",
      },
    ],
  },

  // Rangamati
  {
    id: "kaptai-lake",
    division: "chattogram",
    district: "rangamati",
    category: "lake",
    name: { en: "Kaptai Lake & Hanging Bridge", bn: "কাপ্তাই লেক ও ঝুলন্ত সেতু" },
    lat: 22.632,
    lng: 92.1875,
    summary: {
      en: "The country's largest man-made lake, winding between green hills around Rangamati. Walk the hanging bridge, then take a boat out to islands, monasteries and floating restaurants.",
      bn: "রাঙ্গামাটির সবুজ পাহাড়ের ফাঁকে ফাঁকে ছড়িয়ে থাকা দেশের সবচেয়ে বড় কৃত্রিম হ্রদ। ঝুলন্ত সেতুতে হেঁটে নৌকায় ঘুরে আসুন দ্বীপ, বৌদ্ধ বিহার আর ভাসমান রেস্টুরেন্টে।",
    },
    howToGo: {
      en: "Bus from Dhaka to Rangamati takes about 7–8 hours; from Chattogram, about 2.5 hours. Boats leave from the Parjatan and Reserve Bazar ghats.",
      bn: "ঢাকা থেকে বাসে রাঙ্গামাটি প্রায় ৭–৮ ঘণ্টা; চট্টগ্রাম থেকে প্রায় আড়াই ঘণ্টা। পর্যটন ও রিজার্ভ বাজার ঘাট থেকে নৌকা ছাড়ে।",
    },
    stay: {
      en: "Parjatan motel near the bridge and hotels around Reserve Bazar.",
      bn: "ঝুলন্ত সেতুর কাছে পর্যটন মোটেল আর রিজার্ভ বাজার এলাকায় হোটেল।",
    },
    cost: {
      en: "Boats are hired by the hour or the day and shared by the group; the bridge has a small entry fee.",
      bn: "নৌকা ঘণ্টা বা দিন হিসেবে ভাড়া হয়, গ্রুপে ভাগ করে নেওয়া যায়; সেতুতে সামান্য প্রবেশ ফি।",
    },
    duration: { en: "1–2 days", bn: "১–২ দিন" },
    bestMonths: [7, 8, 9, 10, 11, 12, 1, 2],
    tips: [
      {
        en: "Try bamboo chicken (bamboo-cooked chicken) and the local Chakma dishes.",
        bn: "ব্যাম্বু চিকেন আর স্থানীয় চাকমা খাবার অবশ্যই চেখে দেখুন।",
      },
      {
        en: "In late dry season the water drops and parts of the bridge stand on dry land.",
        bn: "শুষ্ক মৌসুমের শেষে পানি কমে যায়, তখন সেতুর নিচে অনেকটা শুকনো থাকে।",
      },
    ],
  },
  {
    id: "shuvolong",
    division: "chattogram",
    district: "rangamati",
    category: "waterfall",
    name: { en: "Shuvolong Waterfall", bn: "শুভলং ঝরনা" },
    lat: 22.7116,
    lng: 92.2597,
    summary: {
      en: "A tall waterfall that drops into Kaptai Lake, reached only by boat through the hills.",
      bn: "পাহাড়ের গা বেয়ে কাপ্তাই লেকে নেমে আসা উঁচু ঝরনা — শুধু নৌকাতেই যাওয়া যায়।",
    },
    howToGo: {
      en: "Boat from Rangamati's Reserve Bazar or Parjatan ghat, about 1–1.5 hours each way across the lake.",
      bn: "রাঙ্গামাটির রিজার্ভ বাজার বা পর্যটন ঘাট থেকে নৌকায় লেক পাড়ি দিয়ে এক দিকে প্রায় ১–১.৫ ঘণ্টা।",
    },
    stay: { en: "Day trip from Rangamati town.", bn: "রাঙ্গামাটি শহর থেকে দিনে ঘুরে আসা যায়।" },
    cost: {
      en: "Small entry fee at the falls; the boat is the main cost, shared by the group.",
      bn: "ঝরনায় সামান্য প্রবেশ ফি; মূল খরচ নৌকা ভাড়া, গ্রুপে ভাগ হয়।",
    },
    duration: { en: "Half a day", bn: "আধা দিন" },
    bestMonths: [6, 7, 8, 9, 10],
    tips: [
      {
        en: "In winter the falls can shrink to a trickle; go during or just after the monsoon.",
        bn: "শীতে ঝরনায় পানি খুব কম থাকে; বর্ষায় বা বর্ষার ঠিক পরে যান।",
      },
    ],
  },
  {
    id: "sajek",
    division: "chattogram",
    district: "rangamati",
    category: "hills",
    name: { en: "Sajek Valley", bn: "সাজেক ভ্যালি" },
    lat: 23.3909,
    lng: 92.2855,
    summary: {
      en: "A ridge-top village near the Mizoram border, famous for waking up above a sea of clouds. Ruilui and Konglak paras offer sunrise and sunset viewpoints.",
      bn: "মিজোরাম সীমান্তের কাছে পাহাড়ের চূড়ায় একটি গ্রাম, মেঘের সমুদ্রের ওপর ঘুম ভাঙার জন্য বিখ্যাত। রুইলুই আর কংলাক পাড়ায় সূর্যোদয় ও সূর্যাস্তের ভিউপয়েন্ট।",
    },
    howToGo: {
      en: "Although it is in Rangamati district, the road goes through Khagrachari. Take a bus from Dhaka to Khagrachari, then a jeep (chander gari) to Sajek; vehicles travel in an army-escorted convoy from Baghaihat at fixed times.",
      bn: "রাঙ্গামাটি জেলায় হলেও যেতে হয় খাগড়াছড়ি হয়ে। ঢাকা থেকে বাসে খাগড়াছড়ি, তারপর জিপে (চাঁদের গাড়ি) সাজেক; বাঘাইহাট থেকে নির্দিষ্ট সময়ে সেনা এসকর্টে গাড়িবহর যায়।",
    },
    stay: {
      en: "Many resorts and cottages in Ruilui para; book well ahead for weekends.",
      bn: "রুইলুই পাড়ায় অনেক রিসোর্ট ও কটেজ; উইকেন্ডের জন্য অনেক আগে বুক করুন।",
    },
    cost: {
      en: "The jeep is hired per group from Khagrachari; cottages range widely by season.",
      bn: "খাগড়াছড়ি থেকে জিপ গ্রুপপ্রতি ভাড়া হয়; মৌসুমভেদে কটেজ ভাড়া অনেক ওঠানামা করে।",
    },
    duration: { en: "2 days from Khagrachari", bn: "খাগড়াছড়ি থেকে ২ দিন" },
    bestMonths: [6, 7, 8, 9, 10, 11],
    tips: [
      {
        en: "Plan around the convoy times, or you may wait hours at Baghaihat.",
        bn: "এসকর্টের সময় মিলিয়ে পরিকল্পনা করুন, নইলে বাঘাইহাটে ঘণ্টার পর ঘণ্টা অপেক্ষা করতে হতে পারে।",
      },
      {
        en: "Mobile signal and power are limited; carry a power bank and some cash.",
        bn: "মোবাইল নেটওয়ার্ক ও বিদ্যুৎ সীমিত; পাওয়ার ব্যাংক আর নগদ টাকা সাথে রাখুন।",
      },
    ],
  },

  // Khagrachari
  {
    id: "alutila",
    division: "chattogram",
    district: "khagrachari",
    category: "nature",
    name: { en: "Alutila Cave", bn: "আলুটিলা গুহা" },
    lat: 23.0875,
    lng: 91.9564,
    summary: {
      en: "A pitch-dark natural tunnel through the hill, walked by torchlight with cold water underfoot, plus a viewpoint over Khagrachari town.",
      bn: "পাহাড়ের ভেতর দিয়ে ঘুটঘুটে অন্ধকার প্রাকৃতিক সুড়ঙ্গ, পায়ের নিচে ঠান্ডা পানি আর হাতে মশাল নিয়ে পার হতে হয়। সাথে খাগড়াছড়ি শহরের দারুণ ভিউপয়েন্ট।",
    },
    howToGo: {
      en: "About 7 km from Khagrachari town on the Chattogram road, by CNG or bus.",
      bn: "খাগড়াছড়ি শহর থেকে চট্টগ্রাম সড়কে প্রায় ৭ কিলোমিটার, সিএনজি বা বাসে যাওয়া যায়।",
    },
    stay: {
      en: "Stay in Khagrachari town; it pairs well with Risang Waterfall and Sajek.",
      bn: "খাগড়াছড়ি শহরে থাকুন; রিছাং ঝরনা আর সাজেকের সাথে একসাথে ঘোরা যায়।",
    },
    cost: {
      en: "Small entry fee; torches (mashal) are sold at the gate.",
      bn: "সামান্য প্রবেশ ফি; গেটেই মশাল কিনতে পাওয়া যায়।",
    },
    duration: { en: "1–2 hours", bn: "১–২ ঘণ্টা" },
    bestMonths: [10, 11, 12, 1, 2, 3],
    tips: [
      {
        en: "Wear sandals you don't mind getting wet, and bring a phone torch as backup.",
        bn: "ভিজলে সমস্যা নেই এমন স্যান্ডেল পরুন, ব্যাকআপ হিসেবে ফোনের টর্চও রাখুন।",
      },
    ],
  },
  {
    id: "risang",
    division: "chattogram",
    district: "khagrachari",
    category: "waterfall",
    name: { en: "Risang Waterfall", bn: "রিছাং ঝরনা" },
    lat: 23.0664,
    lng: 91.9438,
    summary: {
      en: "A waterfall that slides down a smooth sloping rock face, where locals slide down into the pool below.",
      bn: "মসৃণ ঢালু পাথরের গা বেয়ে নেমে আসা ঝরনা, যেখানে স্থানীয়রা পাথরে পিছলে নিচের পুকুরে নেমে আসে।",
    },
    howToGo: {
      en: "About 11 km from Khagrachari near Alutila, then a short walk down steps from the road.",
      bn: "খাগড়াছড়ি থেকে প্রায় ১১ কিলোমিটার, আলুটিলার কাছে; সড়ক থেকে সিঁড়ি বেয়ে অল্প একটু হাঁটতে হয়।",
    },
    stay: { en: "Stay in Khagrachari town.", bn: "খাগড়াছড়ি শহরে থাকুন।" },
    cost: { en: "Small entry fee.", bn: "সামান্য প্রবেশ ফি।" },
    duration: { en: "1–2 hours", bn: "১–২ ঘণ্টা" },
    bestMonths: [6, 7, 8, 9, 10],
    tips: [
      {
        en: "The rock is very slippery; only slide where locals show it is safe.",
        bn: "পাথর খুবই পিচ্ছিল; স্থানীয়রা যেখানে নিরাপদ দেখান, শুধু সেখানেই পিছলে নামুন।",
      },
    ],
  },

  // Chattogram
  {
    id: "patenga",
    division: "chattogram",
    district: "chattogram",
    category: "beach",
    name: { en: "Patenga Sea Beach", bn: "পতেঙ্গা সমুদ্র সৈকত" },
    lat: 22.2344,
    lng: 91.7923,
    summary: {
      en: "Chattogram's city beach at the mouth of the Karnaphuli river, lively in the evening with ships at anchor, sunset and street food.",
      bn: "কর্ণফুলী নদীর মোহনায় চট্টগ্রাম শহরের সৈকত। সন্ধ্যায় নোঙর করা জাহাজ, সূর্যাস্ত আর স্ট্রিট ফুডে জমজমাট।",
    },
    howToGo: {
      en: "About 30–45 minutes from central Chattogram by CNG or bus, past the airport.",
      bn: "চট্টগ্রাম শহরের কেন্দ্র থেকে সিএনজি বা বাসে এয়ারপোর্ট পেরিয়ে প্রায় ৩০–৪৫ মিনিট।",
    },
    stay: { en: "Stay in Chattogram city.", bn: "চট্টগ্রাম শহরে থাকুন।" },
    cost: { en: "Free; budget for snacks and transport.", bn: "ফ্রি; শুধু নাস্তা আর যাতায়াতের খরচ।" },
    duration: { en: "2–3 hours", bn: "২–৩ ঘণ্টা" },
    bestMonths: [10, 11, 12, 1, 2, 3],
    tips: [
      {
        en: "This is a sunset spot, not a swimming beach: the shore is lined with concrete blocks.",
        bn: "এটি সূর্যাস্ত দেখার জায়গা, গোসলের নয় — তীরজুড়ে কংক্রিটের ব্লক।",
      },
    ],
  },
  {
    id: "foys-lake",
    division: "chattogram",
    district: "chattogram",
    category: "lake",
    name: { en: "Foy's Lake", bn: "ফয়েজ লেক" },
    lat: 22.3734,
    lng: 91.7926,
    summary: {
      en: "A lake built by the railway in 1924 among the hills of Khulshi, now an amusement park and resort with boat rides between the hills.",
      bn: "১৯২৪ সালে রেলওয়ের তৈরি খুলশীর পাহাড়ঘেরা লেক, এখন অ্যামিউজমেন্ট পার্ক ও রিসোর্ট — পাহাড়ের ফাঁকে নৌকায় ঘোরা যায়।",
    },
    howToGo: {
      en: "Inside Chattogram city, about 15–20 minutes from GEC circle by CNG.",
      bn: "চট্টগ্রাম শহরের ভেতরেই, জিইসি মোড় থেকে সিএনজিতে প্রায় ১৫–২০ মিনিট।",
    },
    stay: {
      en: "Resort on site, or anywhere in Chattogram city.",
      bn: "ভেতরেই রিসোর্ট আছে, অথবা চট্টগ্রাম শহরের যেকোনো জায়গায় থাকুন।",
    },
    cost: {
      en: "Ticketed entry, with separate packages for rides and boats.",
      bn: "টিকেট কেটে প্রবেশ; রাইড ও নৌকার জন্য আলাদা প্যাকেজ।",
    },
    duration: { en: "Half a day", bn: "আধা দিন" },
    bestMonths: [10, 11, 12, 1, 2, 3],
    tips: [
      {
        en: "Weekdays are much quieter than Fridays and holidays.",
        bn: "শুক্রবার আর ছুটির দিনের চেয়ে সপ্তাহের অন্য দিনগুলোতে ভিড় অনেক কম।",
      },
    ],
  },
  {
    id: "chandranath",
    division: "chattogram",
    district: "chattogram",
    category: "hills",
    name: { en: "Chandranath Hill & Temple", bn: "চন্দ্রনাথ পাহাড় ও মন্দির" },
    lat: 22.6336,
    lng: 91.6843,
    summary: {
      en: "A steep climb up stone steps to a Hindu temple on top of Sitakunda's highest hill, with views to the sea on a clear day.",
      bn: "পাথরের সিঁড়ি বেয়ে সীতাকুণ্ডের সবচেয়ে উঁচু পাহাড়ের চূড়ার হিন্দু মন্দিরে ওঠা — পরিষ্কার দিনে চূড়া থেকে সমুদ্র দেখা যায়।",
    },
    howToGo: {
      en: "Any Dhaka–Chattogram bus can drop you at Sitakunda; from Chattogram city it is about an hour. Then a short CNG ride to the foot of the hill.",
      bn: "ঢাকা–চট্টগ্রামের যেকোনো বাস সীতাকুণ্ডে নামিয়ে দেবে; চট্টগ্রাম শহর থেকে প্রায় এক ঘণ্টা। তারপর অল্প সিএনজি যাত্রায় পাহাড়ের গোড়ায়।",
    },
    stay: {
      en: "Day trip from Chattogram; basic hotels in Sitakunda.",
      bn: "চট্টগ্রাম থেকে দিনে ঘুরে আসা যায়; সীতাকুণ্ডে সাধারণ মানের হোটেল আছে।",
    },
    cost: { en: "Free; bamboo walking sticks are rented at the base.", bn: "ফ্রি; গোড়ায় বাঁশের লাঠি ভাড়া পাওয়া যায়।" },
    duration: { en: "Half a day (2–3 hours of climbing)", bn: "আধা দিন (ওঠানামায় ২–৩ ঘণ্টা)" },
    bestMonths: [10, 11, 12, 1, 2],
    tips: [
      {
        en: "Start early and carry water; there is little shade on the way up.",
        bn: "সকাল সকাল শুরু করুন, পানি সাথে রাখুন — ওঠার পথে ছায়া কম।",
      },
      {
        en: "The Shiva Chaturdashi fair (February–March) brings huge crowds.",
        bn: "শিবচতুর্দশী মেলার সময় (ফেব্রুয়ারি–মার্চ) প্রচণ্ড ভিড় হয়।",
      },
    ],
  },
  {
    id: "guliakhali",
    division: "chattogram",
    district: "chattogram",
    category: "beach",
    name: { en: "Guliakhali Sea Beach", bn: "গুলিয়াখালী সমুদ্র সৈকত" },
    lat: 22.6009,
    lng: 91.6388,
    summary: {
      en: "An unusual beach of soft green grass carpets and keora mangroves on the tidal flats of Sitakunda, beautiful at sunset.",
      bn: "সীতাকুণ্ডের জোয়ার-ভাটার চরে সবুজ ঘাসের গালিচা আর কেওড়া বনের অন্যরকম এক সৈকত, সূর্যাস্তে অসাধারণ।",
    },
    howToGo: {
      en: "From Sitakunda bazar, about 15–20 minutes by CNG or easy-bike, then a short walk across the flats.",
      bn: "সীতাকুণ্ড বাজার থেকে সিএনজি বা ইজিবাইকে প্রায় ১৫–২০ মিনিট, তারপর চরের ওপর দিয়ে অল্প হাঁটা।",
    },
    stay: {
      en: "Day trip from Chattogram; easy to pair with Chandranath.",
      bn: "চট্টগ্রাম থেকে দিনে ঘুরে আসা যায়; চন্দ্রনাথের সাথে একসাথে ঘোরা সহজ।",
    },
    cost: { en: "Free.", bn: "ফ্রি।" },
    duration: { en: "2–3 hours", bn: "২–৩ ঘণ্টা" },
    bestMonths: [10, 11, 12, 1, 2, 3],
    tips: [
      {
        en: "Go at low tide; at high tide the grass flats are under water.",
        bn: "ভাটার সময় যান; জোয়ারে ঘাসের চর পানির নিচে চলে যায়।",
      },
      {
        en: "Expect mud; wear clothes and sandals you can wash.",
        bn: "কাদা থাকবে; ধোয়া যায় এমন কাপড় আর স্যান্ডেল পরুন।",
      },
    ],
  },
  {
    id: "khoiyachora",
    division: "chattogram",
    district: "chattogram",
    category: "waterfall",
    name: { en: "Khoiyachora Waterfall", bn: "খৈয়াছড়া ঝরনা" },
    lat: 22.7694,
    lng: 91.6119,
    summary: {
      en: "A tall, multi-tiered waterfall in the forest of Mirsharai, reached by a jungle walk along a rocky stream.",
      bn: "মীরসরাইয়ের বনের ভেতর কয়েক ধাপের উঁচু ঝরনা — পাথুরে ছড়া ধরে জঙ্গলের পথে হেঁটে পৌঁছাতে হয়।",
    },
    howToGo: {
      en: "Get off a Dhaka–Chattogram bus at Boro Takia bazar or the Khoiyachora turn in Mirsharai, take a CNG to the trailhead, then hike about an hour.",
      bn: "ঢাকা–চট্টগ্রামের বাস থেকে মীরসরাইয়ের বড়তাকিয়া বা খৈয়াছড়া মোড়ে নেমে সিএনজিতে ট্রেইলের মুখে যান, তারপর প্রায় এক ঘণ্টা হাঁটা।",
    },
    stay: {
      en: "Day trip from Chattogram or Feni.",
      bn: "চট্টগ্রাম বা ফেনী থেকে দিনে ঘুরে আসা যায়।",
    },
    cost: {
      en: "Small entry fee; a local guide is cheap and helpful.",
      bn: "সামান্য প্রবেশ ফি; স্থানীয় গাইড নিলে খরচ কম, কাজেও লাগে।",
    },
    duration: { en: "Half a day", bn: "আধা দিন" },
    bestMonths: [6, 7, 8, 9, 10],
    tips: [
      {
        en: "Don't climb the upper tiers after heavy rain; the rocks are slippery and flash floods happen.",
        bn: "ভারী বৃষ্টির পর ওপরের ধাপে উঠবেন না — পাথর পিচ্ছিল, হঠাৎ ঢল নামতে পারে।",
      },
      {
        en: "Carry salt for leeches in the monsoon.",
        bn: "বর্ষায় জোঁকের জন্য লবণ সাথে রাখুন।",
      },
    ],
  },

  // Cumilla
  {
    id: "shalban-vihara",
    division: "chattogram",
    district: "cumilla",
    category: "heritage",
    name: { en: "Shalban Vihara (Mainamati)", bn: "শালবন বিহার (ময়নামতি)" },
    lat: 23.4252,
    lng: 91.1375,
    summary: {
      en: "The excavated brick ruins of an 8th-century Buddhist monastery in the Lalmai–Mainamati hills, with the Mainamati Museum next door.",
      bn: "লালমাই–ময়নামতি পাহাড়ে খনন করে পাওয়া অষ্টম শতকের বৌদ্ধ বিহারের ইটের ধ্বংসাবশেষ, পাশেই ময়নামতি জাদুঘর।",
    },
    howToGo: {
      en: "Bus from Dhaka to Cumilla takes about 2–3 hours; from Cumilla city, a CNG to Kotbari takes about 20 minutes.",
      bn: "ঢাকা থেকে বাসে কুমিল্লা প্রায় ২–৩ ঘণ্টা; কুমিল্লা শহর থেকে সিএনজিতে কোটবাড়ি প্রায় ২০ মিনিট।",
    },
    stay: {
      en: "Easy day trip from Dhaka; hotels in Cumilla city.",
      bn: "ঢাকা থেকে সহজেই দিনে ঘুরে আসা যায়; কুমিল্লা শহরে হোটেল আছে।",
    },
    cost: { en: "Small entry fee for the site and the museum.", bn: "বিহার ও জাদুঘরে সামান্য প্রবেশ ফি।" },
    duration: { en: "Half a day", bn: "আধা দিন" },
    bestMonths: [10, 11, 12, 1, 2, 3],
    tips: [
      {
        en: "Archaeology sites are usually closed on Sundays; check opening days before you go.",
        bn: "প্রত্নতাত্ত্বিক স্থানগুলো সাধারণত রবিবার বন্ধ থাকে; যাওয়ার আগে খোলার দিন দেখে নিন।",
      },
      {
        en: "Don't leave Cumilla without trying its famous rosomalai.",
        bn: "কুমিল্লার বিখ্যাত রসমালাই না খেয়ে ফিরবেন না।",
      },
    ],
  },

  // Noakhali
  {
    id: "nijhum-dwip",
    division: "chattogram",
    district: "noakhali",
    category: "island",
    name: { en: "Nijhum Dwip", bn: "নিঝুম দ্বীপ" },
    lat: 22.0412,
    lng: 90.9807,
    summary: {
      en: "A remote island national park off Hatiya, known for herds of spotted deer, keora forest, migratory birds in winter and empty beaches.",
      bn: "হাতিয়ার কাছে দুর্গম এক দ্বীপ-জাতীয় উদ্যান — চিত্রা হরিণের দল, কেওড়া বন, শীতে পরিযায়ী পাখি আর নির্জন সৈকতের জন্য পরিচিত।",
    },
    howToGo: {
      en: "Overnight launch from Dhaka's Sadarghat to Hatiya, then road and a short boat crossing to the island. There are also sea-trucks and boats via Noakhali's Chairman Ghat.",
      bn: "ঢাকার সদরঘাট থেকে রাতের লঞ্চে হাতিয়া, তারপর সড়কপথে আর অল্প নৌপথে দ্বীপে। নোয়াখালীর চেয়ারম্যান ঘাট হয়েও সি-ট্রাক ও নৌকায় যাওয়া যায়।",
    },
    stay: {
      en: "A handful of simple resorts and guesthouses; expect basic facilities.",
      bn: "হাতে গোনা কয়েকটি সাধারণ রিসোর্ট ও গেস্টহাউস; সুবিধা খুবই সাধারণ।",
    },
    cost: {
      en: "Launch cabins and local boats are the main costs; island prices are low.",
      bn: "লঞ্চের কেবিন আর স্থানীয় নৌকাই মূল খরচ; দ্বীপে জিনিসপত্রের দাম কম।",
    },
    duration: { en: "3 days from Dhaka", bn: "ঢাকা থেকে ৩ দিন" },
    bestMonths: [11, 12, 1, 2],
    tips: [
      {
        en: "Go early in the morning or near dusk to see the deer in the forest.",
        bn: "বনে হরিণ দেখতে ভোরে বা সন্ধ্যার আগে যান।",
      },
    ],
    warning: {
      en: "Avoid the monsoon and cyclone season: river and sea crossings can be dangerous, and launches may be cancelled.",
      bn: "বর্ষা ও ঘূর্ণিঝড়ের মৌসুম এড়িয়ে চলুন — নদী ও সাগর পারাপার বিপজ্জনক হতে পারে, লঞ্চও বন্ধ থাকতে পারে।",
    },
  },
];
