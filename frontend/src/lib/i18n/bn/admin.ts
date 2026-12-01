// Bangla strings for the super admin control panel (src/app/admin/page.tsx).
export const admin: Record<string, string> = {
  // Status and error messages
  "Failed to load control panel": "কন্ট্রোল প্যানেল লোড করা যায়নি",
  "Settings saved.": "সেটিংস সেভ হয়েছে।",
  "Could not save settings": "সেটিংস সেভ করা যায়নি",
  "Password must be at least 10 characters with upper, lower, number, and special character.":
    "পাসওয়ার্ডে কমপক্ষে ১০টি অক্ষর থাকতে হবে, সাথে বড় হাতের ও ছোট হাতের অক্ষর, সংখ্যা এবং বিশেষ চিহ্ন।",
  "User created.": "ইউজার তৈরি হয়েছে।",
  "Could not create user": "ইউজার তৈরি করা যায়নি",
  "User frozen.": "ইউজারকে ফ্রিজ করা হয়েছে।",
  "User unfrozen.": "ইউজারকে আনফ্রিজ করা হয়েছে।",
  "Could not update user": "ইউজার আপডেট করা যায়নি",
  "User deleted.": "ইউজার মুছে ফেলা হয়েছে।",
  "Could not delete user": "ইউজার মুছে ফেলা যায়নি",

  // Confirm dialogs
  "Freeze {name}? They can log in but only view.":
    "{name}-কে ফ্রিজ করবেন? তিনি লগ ইন করতে পারবেন, কিন্তু শুধু দেখতে পারবেন।",
  "Unfreeze {name}?": "{name}-কে আনফ্রিজ করবেন?",
  "Delete {name} ({email})? This permanently removes the account and all trips they own.":
    "{name} ({email})-কে মুছে ফেলবেন? এতে অ্যাকাউন্ট এবং তার নিজের সব ট্রিপ স্থায়ীভাবে মুছে যাবে।",

  // Page
  "Redirecting…": "রিডাইরেক্ট হচ্ছে…",
  "← Back to trips": "← ট্রিপসমূহে ফিরে যান",
  "Super admin settings and user management.": "সুপার অ্যাডমিন সেটিংস ও ইউজার ব্যবস্থাপনা।",
  "Loading…": "লোড হচ্ছে…",

  // App settings
  "App settings": "অ্যাপ সেটিংস",
  "Defaults and sign-in options for the whole app. Users can still change currency when creating a trip.":
    "পুরো অ্যাপের ডিফল্ট ও সাইন-ইন অপশন। ট্রিপ তৈরির সময় ইউজাররা চাইলে কারেন্সি বদলাতে পারবেন।",
  "Default currency": "ডিফল্ট কারেন্সি",
  "When off, the Google button is hidden on login and signup, and Google login or linking is refused by the API.":
    "বন্ধ থাকলে লগ ইন ও সাইন আপ পেজে Google বাটন দেখা যাবে না, এবং API Google লগ ইন বা লিংক করার অনুরোধ গ্রহণ করবে না।",
  "Google Client ID is not configured in the server environment, so the button stays hidden even if this switch is on.":
    "সার্ভার এনভায়রনমেন্টে Google Client ID কনফিগার করা নেই, তাই এই সুইচ চালু থাকলেও বাটনটি লুকানো থাকবে।",
  "Toggle Google sign-in": "Google সাইন-ইন চালু/বন্ধ করুন",
  "Currently enabled": "বর্তমানে চালু",
  "Currently disabled": "বর্তমানে বন্ধ",
  "client ID missing": "ক্লায়েন্ট ID নেই",
  "Saving…": "সেভ হচ্ছে…",
  "Save settings": "সেটিংস সেভ করুন",

  // Add user
  "Add user": "ইউজার যোগ করুন",
  "Creates an account directly with name, email, and password (same password rules as registration).":
    "নাম, ইমেইল ও পাসওয়ার্ড দিয়ে সরাসরি অ্যাকাউন্ট তৈরি করে (রেজিস্ট্রেশনের মতোই পাসওয়ার্ডের নিয়ম প্রযোজ্য)।",
  Name: "নাম",
  Email: "ইমেইল",
  Password: "পাসওয়ার্ড",
  "At least 10 characters with mixed rules": "কমপক্ষে ১০টি অক্ষর, সব নিয়ম মেনে",
  "10+ characters": "১০+ অক্ষর",
  "Uppercase letter": "বড় হাতের অক্ষর",
  "Lowercase letter": "ছোট হাতের অক্ষর",
  Number: "সংখ্যা",
  "Special character": "বিশেষ চিহ্ন",
  "Creating…": "তৈরি হচ্ছে…",
  "Create user": "ইউজার তৈরি করুন",

  // Users table
  Users: "ইউজারসমূহ",
  "Freeze = login allowed, view-only. Delete removes the user and trips they own.":
    "ফ্রিজ = লগ ইন করা যাবে, শুধু দেখা যাবে। মুছে ফেললে ইউজার ও তার নিজের সব ট্রিপ মুছে যাবে।",
  Status: "স্ট্যাটাস",
  Actions: "অ্যাকশন",
  "Super admin": "সুপার অ্যাডমিন",
  Frozen: "ফ্রিজড",
  Freeze: "ফ্রিজ করুন",
  Unfreeze: "আনফ্রিজ করুন",
};
