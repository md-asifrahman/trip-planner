// Bangla strings for trip budgets (BudgetPanel).
export const budget: Record<string, string> = {
  // Expense categories (display labels only; API values stay English)
  Advance: "অগ্রিম",
  Food: "খাবার",
  Lodging: "থাকা",
  Transport: "যাতায়াত",
  Activities: "অ্যাক্টিভিটি",
  Shopping: "কেনাকাটা",
  Other: "অন্যান্য",

  // Member roles as returned by the API
  OWNER: "মালিক",
  EDITOR: "এডিটর",
  guest: "অতিথি",
  "(guest)": "(অতিথি)",

  // Trip budget panel
  "Could not load settlement": "হিসাব নিষ্পত্তি লোড করা যায়নি",
  "Could not add expense": "খরচ যোগ করা যায়নি",
  "Could not delete expense": "খরচ মুছে ফেলা যায়নি",
  "Amount is too large": "পরিমাণটি অনেক বেশি",
  "Trip expenses": "ট্রিপের খরচ",
  "Advances {advances} · Other {other} · {count} people": "অগ্রিম {advances} · অন্যান্য {other} · {count} জন",
  "No expenses yet": "এখনো কোনো খরচ নেই",
  "Add expense / advance": "খরচ / অগ্রিম যোগ করুন",
  "This trip is locked — expenses can no longer be changed.": "এই ট্রিপটি লক করা — খরচ আর পরিবর্তন করা যাবে না।",
  "Editors can log bills for guests. Guests never log in — share the PDF export with them.":
    "এডিটররা অতিথিদের বিল যোগ করতে পারেন। অতিথিরা লগ ইন করেন না — তাদের সাথে PDF এক্সপোর্ট শেয়ার করুন।",
  "What was paid?": "কীসের জন্য টাকা দেওয়া হলো?",
  "Paid by": "কে দিয়েছেন",
  Amount: "পরিমাণ",
  Date: "তারিখ",
  Time: "সময়",
  "Add expense": "খরচ যোগ করুন",
  Settlement: "হিসাব নিষ্পত্তি",
  "Equal split of trip expenses (including guests). Advances are deposits — balances stay at zero until non-advance expenses are added. Export PDF for non-users.":
    "ট্রিপের খরচ সবার মধ্যে সমানভাবে ভাগ হয় (অতিথিসহ)। অগ্রিম হলো জমা — অগ্রিম ছাড়া অন্য খরচ যোগ না হওয়া পর্যন্ত ব্যালেন্স শূন্য থাকে। যারা অ্যাপ ব্যবহার করেন না, তাদের জন্য PDF এক্সপোর্ট করুন।",
  "Export PDF": "PDF এক্সপোর্ট",
  "Fair share each: {amount} {currency}": "প্রত্যেকের ন্যায্য ভাগ: {amount} {currency}",
  "Only advances so far ({amount} {currency}). No one owes anyone until you log trip expenses.":
    "এখন পর্যন্ত শুধু অগ্রিম জমা হয়েছে ({amount} {currency})। ট্রিপের খরচ যোগ না করা পর্যন্ত কেউ কারো কাছে ঋণী নয়।",
  Member: "সদস্য",
  Share: "ভাগ",
  Balance: "ব্যালেন্স",
  "Suggested payments": "প্রস্তাবিত পেমেন্ট",
  "Everyone is settled up.": "সবার হিসাব মিটে গেছে।",
  "{from} pays {amount} to {to}": "{from} {to}-কে {amount} দেবেন",
  "All expenses": "সব খরচ",
  "No expenses logged yet.": "এখনো কোনো খরচ যোগ করা হয়নি।",
  "Remove expense": "খরচ সরান",

  // Shared form words
  Title: "শিরোনাম",
  Currency: "মুদ্রা",
  Members: "সদস্যরা",
  "Add member": "সদস্য যোগ করুন",
  Expenses: "খরচসমূহ",
  "Saving…": "সেভ হচ্ছে…",
};
