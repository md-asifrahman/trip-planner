// Bangla strings for the trips dashboard, the guest draft page, and their helpers in src/lib.
export const dashboard: Record<string, string> = {
  // Trip countdown
  "Dates TBD": "তারিখ এখনো ঠিক হয়নি",
  "{days} days to go": "আর {days} দিন বাকি",
  Tomorrow: "আগামীকাল",
  "Starts today": "আজ শুরু",
  "In progress / past": "চলছে / শেষ হয়েছে",

  // Filters and empty states
  All: "সব",
  Ongoing: "চলমান",
  Upcoming: "আসন্ন",
  Expired: "মেয়াদ শেষ",
  Postponed: "স্থগিত",
  "No trips": "কোনো ট্রিপ নেই",
  "No ongoing trips": "কোনো চলমান ট্রিপ নেই",
  "No upcoming trips": "কোনো আসন্ন ট্রিপ নেই",
  "No expired trips": "মেয়াদ শেষ হওয়া কোনো ট্রিপ নেই",
  "No finished trips": "সম্পন্ন কোনো ট্রিপ নেই",
  "No cancelled trips": "বাতিল কোনো ট্রিপ নেই",
  "No postponed trips": "স্থগিত কোনো ট্রিপ নেই",
  "Try another filter or plan a new trip.": "অন্য ফিল্টার দেখুন বা নতুন ট্রিপ প্ল্যান করুন।",

  // Roles
  Owner: "মালিক",
  Editor: "এডিটর",
  "Viewer (if registered)": "ভিউয়ার (নিবন্ধিত হলে)",
  "Editor (if registered)": "এডিটর (নিবন্ধিত হলে)",

  // Dashboard page
  "Your trips": "আপনার ট্রিপসমূহ",
  "Map routes, budgets, packing — all in one place.": "রুট, বাজেট, প্যাকিং — সব এক জায়গায়।",
  "New trip": "নতুন ট্রিপ",
  "Your account is frozen. You can view trips but cannot create or edit anything.":
    "আপনার অ্যাকাউন্ট ফ্রিজ করা হয়েছে। আপনি ট্রিপ দেখতে পারবেন, কিন্তু কিছু তৈরি বা এডিট করতে পারবেন না।",
  "Loading trips…": "ট্রিপ লোড হচ্ছে…",
  "No trips yet": "এখনো কোনো ট্রিপ নেই",
  "Create your first adventure and invite friends.": "আপনার প্রথম অ্যাডভেঞ্চার তৈরি করুন আর বন্ধুদের আমন্ত্রণ জানান।",
  "Plan a trip": "ট্রিপ প্ল্যান করুন",
  "Failed to load trips": "ট্রিপ লোড করা যায়নি",
  "Could not create trip": "ট্রিপ তৈরি করা যায়নি",
  "Add at least one destination": "অন্তত একটি গন্তব্য যোগ করুন",
  "Add a name (guest) or an email (registered user).": "একটি নাম (অতিথি) বা ইমেইল (নিবন্ধিত ইউজার) দিন।",

  // New trip form
  Title: "শিরোনাম",
  "Cox's Bazar beach weekend": "কক্সবাজারে সৈকতের উইকেন্ড",
  Destination: "গন্তব্য",
  "Add more destination": "আরও গন্তব্য যোগ করুন",
  "Cox's Bazar, Bangladesh": "কক্সবাজার, বাংলাদেশ",
  "Another city or place": "অন্য শহর বা জায়গা",
  "Remove destination": "গন্তব্য সরান",
  Start: "শুরু",
  End: "শেষ",
  Currency: "মুদ্রা",
  "Budget limit": "বাজেট সীমা",
  "Your advance (optional)": "আপনার অগ্রিম (ঐচ্ছিক)",
  "Money you already paid": "যে টাকা আপনি আগেই দিয়েছেন",
  "Saved as a Budget expense (category: Advance) and used in settlement.":
    "বাজেট খরচ হিসেবে সেভ হবে (ক্যাটাগরি: অগ্রিম) এবং হিসাব মেলানোর সময় গণ্য হবে।",
  Members: "সদস্যরা",
  "Add member": "সদস্য যোগ করুন",
  "Optional. Use + to add people. Each member's advance also becomes a Budget expense.":
    "ঐচ্ছিক। লোক যোগ করতে + চাপুন। প্রত্যেক সদস্যের অগ্রিমও বাজেট খরচ হিসেবে যোগ হবে।",
  Unnamed: "নামহীন",
  "advance {amount}": "অগ্রিম {amount}",
  Edit: "এডিট",
  "No members added yet.": "এখনো কোনো সদস্য যোগ করা হয়নি।",
  Cancel: "বাতিল",
  Create: "তৈরি করুন",

  // Member modal
  "Edit member": "সদস্য এডিট করুন",
  "Add as many as you need — the form clears after each save.":
    "যত খুশি যোগ করুন — প্রতিবার সেভের পর ফর্মটি খালি হয়ে যাবে।",
  Close: "বন্ধ করুন",
  "Close member form": "সদস্য ফর্ম বন্ধ করুন",
  Name: "নাম",
  "Required for guests": "অতিথিদের জন্য আবশ্যক",
  Email: "ইমেইল",
  "If registered, they can join": "নিবন্ধিত হলে তারা যোগ দিতে পারবেন",
  Role: "ভূমিকা",
  "Advance amount": "অগ্রিমের পরিমাণ",
  Done: "সম্পন্ন",
  "Save member": "সদস্য সেভ করুন",

  // Guest draft page
  Back: "ফিরে যান",
  "Saved locally": "এই ডিভাইসে সেভ হয়েছে",
  "Guest draft — stays on this device": "অতিথি খসড়া — শুধু এই ডিভাইসে থাকবে",
  "Sketch a trip without signing up. When you create an account, you can move it into your trips.":
    "সাইন আপ ছাড়াই একটি ট্রিপের খসড়া করুন। অ্যাকাউন্ট খুললে এটি আপনার ট্রিপসমূহে নিয়ে যেতে পারবেন।",
  "Quick trip draft": "দ্রুত ট্রিপ খসড়া",
  "Trip title": "ট্রিপের নাম",
  "Sylhet tea garden trip": "সিলেটের চা বাগান ভ্রমণ",
  "Sreemangal, Sylhet": "শ্রীমঙ্গল, সিলেট",
  "Start date": "শুরুর তারিখ",
  "End date": "শেষের তারিখ",
  "Rough budget": "আনুমানিক বাজেট",
  "Places to visit": "ঘুরে দেখার জায়গা",
  "Add place": "জায়গা যোগ করুন",
  "No places yet — add a café, museum, or viewpoint.": "এখনো কোনো জায়গা নেই — একটি ক্যাফে, জাদুঘর বা ভিউপয়েন্ট যোগ করুন।",
  "Place name": "জায়গার নাম",
  "Note (optional)": "নোট (ঐচ্ছিক)",
  Notes: "নোট",
  "Flights, vibes, must-sees…": "ফ্লাইট, মুড, যা অবশ্যই দেখতে হবে…",
  "Saving…": "সেভ হচ্ছে…",
  "Save on this device": "এই ডিভাইসে সেভ করুন",
  "Saving to account…": "অ্যাকাউন্টে সেভ হচ্ছে…",
  "Save to my account": "আমার অ্যাকাউন্টে সেভ করুন",
  "Sign up to keep this trip": "ট্রিপটি রাখতে সাইন আপ করুন",
  "Clear draft": "খসড়া মুছুন",
  "Prefer a guided example?": "গাইড করা উদাহরণ দেখতে চান?",
  "Open the demo trip": "ডেমো ট্রিপটি খুলুন",
  "Could not save draft": "খসড়া সেভ করা যায়নি",
  "No draft to save": "সেভ করার মতো কোনো খসড়া নেই",

  // Client-side API errors (src/lib/api.ts); shown wherever the UI renders t(error)
  "The server took too long to respond. Please try again.": "সার্ভার সাড়া দিতে অনেক দেরি করছে। আবার চেষ্টা করুন।",
  "Cannot reach the server. Is the API running on port 8080?":
    "সার্ভারে পৌঁছানো যাচ্ছে না। API কি পোর্ট 8080-এ চলছে?",
  "Request failed": "অনুরোধ ব্যর্থ হয়েছে",
};
