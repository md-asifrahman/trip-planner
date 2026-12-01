// Bangla strings for sign-in, registration, password reset, and the profile page.
export const auth: Record<string, string> = {
  // Login
  "Google sign-in failed": "গুগল দিয়ে সাইন ইন ব্যর্থ হয়েছে",
  "Login failed": "লগ ইন ব্যর্থ হয়েছে",
  "Secure login with email or Google.": "ইমেইল বা গুগল দিয়ে নিরাপদে লগ ইন করুন।",
  Email: "ইমেইল",
  Password: "পাসওয়ার্ড",
  "Forgot password?": "পাসওয়ার্ড ভুলে গেছেন?",
  "Signing in…": "সাইন ইন হচ্ছে…",
  "New here?": "নতুন এসেছেন?",
  "Create an account": "অ্যাকাউন্ট খুলুন",

  // Register
  "Password must be at least 10 characters with upper, lower, number, and special character.":
    "পাসওয়ার্ডে কমপক্ষে ১০টি অক্ষর থাকতে হবে, সাথে বড় হাতের ও ছোট হাতের অক্ষর, সংখ্যা এবং বিশেষ চিহ্ন।",
  "Passwords do not match": "পাসওয়ার্ড দুটি মিলছে না",
  "Registration failed": "নিবন্ধন ব্যর্থ হয়েছে",
  "Create account": "অ্যাকাউন্ট খুলুন",
  "Strong password required — or continue with Google.":
    "শক্তিশালী পাসওয়ার্ড দরকার — অথবা গুগল দিয়ে চালিয়ে যান।",
  Name: "নাম",
  "10+ characters": "১০+ অক্ষর",
  "Uppercase letter": "বড় হাতের অক্ষর",
  "Lowercase letter": "ছোট হাতের অক্ষর",
  Number: "সংখ্যা",
  "Special character": "বিশেষ চিহ্ন",
  "Confirm password": "পাসওয়ার্ড নিশ্চিত করুন",
  "Creating…": "তৈরি হচ্ছে…",
  "Sign up": "সাইন আপ",
  "Already have an account?": "আগে থেকেই অ্যাকাউন্ট আছে?",

  // Forgot password
  "Could not send the reset link": "রিসেট লিংক পাঠানো যায়নি",
  "Check your email": "আপনার ইমেইল দেখুন",
  "If an account exists for {email}, we've sent a link to reset the password. It expires in 30 minutes and can only be used once.":
    "{email} ঠিকানায় কোনো অ্যাকাউন্ট থাকলে, পাসওয়ার্ড রিসেট করার একটি লিংক পাঠানো হয়েছে। লিংকটির মেয়াদ ৩০ মিনিট এবং এটি একবারই ব্যবহার করা যাবে।",
  "Nothing arrived? Check your spam folder, or {link}.":
    "কিছু আসেনি? স্প্যাম ফোল্ডার দেখুন, অথবা {link}।",
  "try a different address": "অন্য ঠিকানা দিয়ে চেষ্টা করুন",
  "Back to sign in": "সাইন ইনে ফিরে যান",
  "Forgot password": "পাসওয়ার্ড ভুলে গেছেন",
  "Enter the email you signed up with and we'll send a reset link.":
    "যে ইমেইল দিয়ে সাইন আপ করেছিলেন সেটি লিখুন, আমরা একটি রিসেট লিংক পাঠাব।",
  "Sending…": "পাঠানো হচ্ছে…",
  "Send reset link": "রিসেট লিংক পাঠান",
  "Remembered it?": "মনে পড়েছে?",

  // Reset password
  "Could not reset the password": "পাসওয়ার্ড রিসেট করা যায়নি",
  "Checking your link…": "আপনার লিংক যাচাই করা হচ্ছে…",
  "Link expired": "লিংকের মেয়াদ শেষ",
  "This reset link is invalid, already used, or has expired. Reset links last 30 minutes and work once.":
    "এই রিসেট লিংকটি অবৈধ, আগেই ব্যবহৃত হয়েছে, অথবা এর মেয়াদ শেষ হয়ে গেছে। রিসেট লিংক ৩০ মিনিট পর্যন্ত কার্যকর থাকে এবং একবারই কাজ করে।",
  "Request a new link": "নতুন লিংক চান",
  "Password updated": "পাসওয়ার্ড আপডেট হয়েছে",
  "You've been signed out everywhere for safety. Sign in with your new password.":
    "নিরাপত্তার জন্য আপনাকে সব জায়গা থেকে সাইন আউট করা হয়েছে। নতুন পাসওয়ার্ড দিয়ে সাইন ইন করুন।",
  "Go to sign in": "সাইন ইনে যান",
  "Choose a new password": "নতুন পাসওয়ার্ড দিন",
  "Signing in on other devices will be required again afterwards.":
    "এরপর অন্যান্য ডিভাইসে আবার সাইন ইন করতে হবে।",
  "New password": "নতুন পাসওয়ার্ড",
  "Confirm new password": "নতুন পাসওয়ার্ড নিশ্চিত করুন",
  "Updating…": "আপডেট হচ্ছে…",
  "Update password": "পাসওয়ার্ড আপডেট করুন",
  "Loading…": "লোড হচ্ছে…",

  // Google sign-in button
  "Google sign-in returned no credential": "গুগল সাইন ইন থেকে কোনো ক্রেডেনশিয়াল পাওয়া যায়নি",
  "Could not load Google sign-in. Check that accounts.google.com is reachable.":
    "গুগল সাইন ইন লোড করা যায়নি। accounts.google.com-এ সংযোগ করা যাচ্ছে কি না দেখুন।",
  or: "অথবা",
  "Loading Google…": "গুগল লোড হচ্ছে…",

  // Profile
  "Could not load profile": "প্রোফাইল লোড করা যায়নি",
  "Please choose an image file": "অনুগ্রহ করে একটি ছবির ফাইল বেছে নিন",
  "Could not process that image": "ছবিটি প্রসেস করা যায়নি",
  "Could not save profile": "প্রোফাইল সেভ করা যায়নি",
  "Could not change password": "পাসওয়ার্ড পরিবর্তন করা যায়নি",
  "Google sign-in connected.": "গুগল সাইন ইন যুক্ত হয়েছে।",
  "Could not connect Google": "গুগল যুক্ত করা যায়নি",
  "Google sign-in disconnected.": "গুগল সাইন ইন বিচ্ছিন্ন করা হয়েছে।",
  "Could not disconnect Google": "গুগল বিচ্ছিন্ন করা যায়নি",
  "← Back to trips": "← ট্রিপসমূহে ফিরে যান",
  "Update your name, photo, and password.": "আপনার নাম, ছবি ও পাসওয়ার্ড আপডেট করুন।",
  "Your account is frozen. Profile changes are disabled.":
    "আপনার অ্যাকাউন্ট ফ্রিজ করা আছে। প্রোফাইল পরিবর্তন বন্ধ রয়েছে।",
  "Loading profile…": "প্রোফাইল লোড হচ্ছে…",
  "Profile unavailable": "প্রোফাইল পাওয়া যাচ্ছে না",
  "Photo & name": "ছবি ও নাম",
  "Editing is disabled while your account is frozen.":
    "অ্যাকাউন্ট ফ্রিজ থাকা অবস্থায় সম্পাদনা বন্ধ থাকে।",
  "These fields update your public profile details.":
    "এই ঘরগুলো আপনার পাবলিক প্রোফাইলের তথ্য আপডেট করে।",
  "Display name": "প্রদর্শিত নাম",
  "Change photo": "ছবি পরিবর্তন করুন",
  "Saving…": "সেভ হচ্ছে…",
  Save: "সেভ করুন",
  "Profile saved.": "প্রোফাইল সেভ হয়েছে।",
  "Account details": "অ্যাকাউন্টের তথ্য",
  "Read-only information for your account.": "আপনার অ্যাকাউন্টের শুধু দেখার জন্য তথ্য।",
  "Sign-in method": "সাইন ইনের পদ্ধতি",
  Google: "গুগল",
  "Email + Google": "ইমেইল + গুগল",
  "Email & password": "ইমেইল ও পাসওয়ার্ড",
  "Member since": "সদস্য হয়েছেন",
  "Change password": "পাসওয়ার্ড পরিবর্তন করুন",
  "Set a password": "পাসওয়ার্ড সেট করুন",
  "This account signs in with Google. Adding a password gives you a second way in and lets you disconnect Google later.":
    "এই অ্যাকাউন্টে গুগল দিয়ে সাইন ইন করা হয়। পাসওয়ার্ড যোগ করলে সাইন ইনের আরেকটি উপায় পাবেন, এবং পরে গুগল বিচ্ছিন্নও করতে পারবেন।",
  "Password changes are disabled while your account is frozen.":
    "অ্যাকাউন্ট ফ্রিজ থাকা অবস্থায় পাসওয়ার্ড পরিবর্তন করা যায় না।",
  "Current password": "বর্তমান পাসওয়ার্ড",
  "Password updated. Other devices have been signed out.":
    "পাসওয়ার্ড আপডেট হয়েছে। অন্যান্য ডিভাইস থেকে সাইন আউট করা হয়েছে।",
  "Set password": "পাসওয়ার্ড সেট করুন",
  "Sign-in methods cannot be changed while your account is frozen.":
    "অ্যাকাউন্ট ফ্রিজ থাকা অবস্থায় সাইন ইনের পদ্ধতি পরিবর্তন করা যায় না।",
  "Google sign-in is connected to this account.": "এই অ্যাকাউন্টে গুগল সাইন ইন যুক্ত আছে।",
  "Confirm your password to disconnect": "বিচ্ছিন্ন করতে আপনার পাসওয়ার্ড দিন",
  "Working…": "কাজ চলছে…",
  Disconnect: "বিচ্ছিন্ন করুন",
  "Set a password first — Google is currently your only way to sign in.":
    "আগে একটি পাসওয়ার্ড সেট করুন — এখন গুগলই আপনার সাইন ইনের একমাত্র উপায়।",
  "Connect Google to sign in with one tap. For your security we ask for your password before linking a new sign-in method.":
    "এক ট্যাপে সাইন ইন করতে গুগল যুক্ত করুন। আপনার নিরাপত্তার জন্য নতুন সাইন ইন পদ্ধতি যুক্ত করার আগে আমরা পাসওয়ার্ড চাই।",
  "Your password": "আপনার পাসওয়ার্ড",
};
