import type { PlacePhoto } from "./types";

// Wikimedia Commons photos, credited as their licenses require. Regenerate the thumbnail URLs
// from each `sourceUrl` if a file is renamed on Commons.
export const PHOTOS: Record<string, PlacePhoto> = {
  "coxs-bazar-beach": {
    src: "https://thumb.wikimedia.org/wikipedia/commons/thumb/c/cf/Cox%27s_Bazaar_Sunset_Sep2019.jpg/1280px-Cox%27s_Bazaar_Sunset_Sep2019.jpg",
    author: "Mehediabedin",
    license: "CC BY-SA 4.0",
    sourceUrl: "https://commons.wikimedia.org/wiki/File:Cox%27s_Bazaar_Sunset_Sep2019.jpg",
  },
  "himchari": {
    src: "https://thumb.wikimedia.org/wikipedia/commons/thumb/0/03/Himchari_National_Park%2C_Cox%27s_Bazar%2C_Bangladesh_25.jpg/1280px-Himchari_National_Park%2C_Cox%27s_Bazar%2C_Bangladesh_25.jpg",
    author: "Tanvir Rahat",
    license: "CC BY-SA 4.0",
    sourceUrl: "https://commons.wikimedia.org/wiki/File:Himchari_National_Park,_Cox%27s_Bazar,_Bangladesh_25.jpg",
  },
  "inani-beach": {
    src: "https://thumb.wikimedia.org/wikipedia/commons/thumb/1/13/Sunset_at_the_Inani_sea_beach_Cox%27s_bazar.jpg/1280px-Sunset_at_the_Inani_sea_beach_Cox%27s_bazar.jpg",
    author: "Fatima.nisha",
    license: "CC BY-SA 4.0",
    sourceUrl: "https://commons.wikimedia.org/wiki/File:Sunset_at_the_Inani_sea_beach_Cox%27s_bazar.jpg",
  },
  "saint-martins-island": {
    src: "https://upload.wikimedia.org/wikipedia/commons/d/db/Saint_Martins_Island_with_boats_in_foreground.jpg",
    author: "Crysis Rubel (cropped by JamesA)",
    license: "CC BY 2.0",
    sourceUrl: "https://commons.wikimedia.org/wiki/File:Saint_Martins_Island_with_boats_in_foreground.jpg",
  },
  "ramu": {
    src: "https://upload.wikimedia.org/wikipedia/commons/9/95/Ramu.JPG",
    author: "Ekramul Islam Tuhin",
    license: "CC BY 3.0",
    sourceUrl: "https://commons.wikimedia.org/wiki/File:Ramu.JPG",
  },
  "maheshkhali": {
    src: "https://thumb.wikimedia.org/wikipedia/commons/thumb/5/5e/Maheshkhali_view_by_Tanweer.JPG/1280px-Maheshkhali_view_by_Tanweer.JPG",
    author: "Tanweer Morshed",
    license: "CC BY-SA 3.0",
    sourceUrl: "https://commons.wikimedia.org/wiki/File:Maheshkhali_view_by_Tanweer.JPG",
  },
  "nilgiri": {
    src: "https://thumb.wikimedia.org/wikipedia/commons/thumb/4/47/Nilgiri%2C_Bandarban%2C_Bangladesh.jpg/1280px-Nilgiri%2C_Bandarban%2C_Bangladesh.jpg",
    author: "Tanvir Rahat",
    license: "CC BY-SA 4.0",
    sourceUrl: "https://commons.wikimedia.org/wiki/File:Nilgiri,_Bandarban,_Bangladesh.jpg",
  },
  "boga-lake": {
    src: "https://thumb.wikimedia.org/wikipedia/commons/thumb/6/6f/Boga_lake_02.jpg/1280px-Boga_lake_02.jpg",
    author: "Rocky Masum",
    license: "CC BY-SA 4.0",
    sourceUrl: "https://commons.wikimedia.org/wiki/File:Boga_lake_02.jpg",
  },
  "nafakhum": {
    src: "https://thumb.wikimedia.org/wikipedia/commons/thumb/3/3f/Nafakhum_Waterfalls.jpg/1280px-Nafakhum_Waterfalls.jpg",
    author: "লাজ মাহমুদ",
    license: "CC BY-SA 4.0",
    sourceUrl: "https://commons.wikimedia.org/wiki/File:Nafakhum_Waterfalls.jpg",
  },
  "golden-temple": {
    src: "https://thumb.wikimedia.org/wikipedia/commons/thumb/c/ce/Buddha_Dhatu_Jadi_05.jpg/1280px-Buddha_Dhatu_Jadi_05.jpg",
    author: "Azimronnie",
    license: "CC BY-SA 4.0",
    sourceUrl: "https://commons.wikimedia.org/wiki/File:Buddha_Dhatu_Jadi_05.jpg",
  },
  "kaptai-lake": {
    src: "https://thumb.wikimedia.org/wikipedia/commons/thumb/8/86/Kaptai_Lake_in_Karnafuly%2C_Rangamati.jpg/1280px-Kaptai_Lake_in_Karnafuly%2C_Rangamati.jpg",
    author: "Josephite 25",
    license: "CC BY-SA 4.0",
    sourceUrl: "https://commons.wikimedia.org/wiki/File:Kaptai_Lake_in_Karnafuly,_Rangamati.jpg",
  },
  "shuvolong": {
    src: "https://thumb.wikimedia.org/wikipedia/commons/thumb/f/f9/Shuvolong_waterfall.jpg/1280px-Shuvolong_waterfall.jpg",
    author: "Khalid.hasan.dups",
    license: "CC BY-SA 4.0",
    sourceUrl: "https://commons.wikimedia.org/wiki/File:Shuvolong_waterfall.jpg",
  },
  "sajek": {
    src: "https://thumb.wikimedia.org/wikipedia/commons/thumb/e/e9/Sajek_Valley_2_%28cropped%29.jpg/1280px-Sajek_Valley_2_%28cropped%29.jpg",
    author: "Biplobkgc",
    license: "CC BY-SA 3.0",
    sourceUrl: "https://commons.wikimedia.org/wiki/File:Sajek_Valley_2_(cropped).jpg",
  },
  "alutila": {
    src: "https://thumb.wikimedia.org/wikipedia/commons/thumb/f/f8/%E0%A6%86%E0%A6%B2%E0%A7%81%E0%A6%9F%E0%A6%BF%E0%A6%B2%E0%A6%BE_%E0%A6%97%E0%A7%81%E0%A6%B9%E0%A6%BE%E0%A6%B0_%E0%A6%AA%E0%A7%8D%E0%A6%B0%E0%A6%AC%E0%A7%87%E0%A6%B6%E0%A6%AE%E0%A7%81%E0%A6%96.JPG/1280px-%E0%A6%86%E0%A6%B2%E0%A7%81%E0%A6%9F%E0%A6%BF%E0%A6%B2%E0%A6%BE_%E0%A6%97%E0%A7%81%E0%A6%B9%E0%A6%BE%E0%A6%B0_%E0%A6%AA%E0%A7%8D%E0%A6%B0%E0%A6%AC%E0%A7%87%E0%A6%B6%E0%A6%AE%E0%A7%81%E0%A6%96.JPG",
    author: "Munirul Hasan",
    license: "CC BY-SA 4.0",
    sourceUrl: "https://commons.wikimedia.org/wiki/File:%E0%A6%86%E0%A6%B2%E0%A7%81%E0%A6%9F%E0%A6%BF%E0%A6%B2%E0%A6%BE_%E0%A6%97%E0%A7%81%E0%A6%B9%E0%A6%BE%E0%A6%B0_%E0%A6%AA%E0%A7%8D%E0%A6%B0%E0%A6%AC%E0%A7%87%E0%A6%B6%E0%A6%AE%E0%A7%81%E0%A6%96.JPG",
  },
  "risang": {
    src: "https://thumb.wikimedia.org/wikipedia/commons/thumb/7/77/Risang_02.jpg/1280px-Risang_02.jpg",
    author: "Solayman .Emon",
    license: "CC BY-SA 4.0",
    sourceUrl: "https://commons.wikimedia.org/wiki/File:Risang_02.jpg",
  },
  "patenga": {
    src: "https://upload.wikimedia.org/wikipedia/commons/9/9b/Sunset_at_Patenga_beach.jpg",
    author: "Ziaul Hoque",
    license: "CC BY 2.0",
    sourceUrl: "https://commons.wikimedia.org/wiki/File:Sunset_at_Patenga_beach.jpg",
  },
  "foys-lake": {
    src: "https://thumb.wikimedia.org/wikipedia/commons/thumb/2/2c/Foy%27s_Lake_2_by_Rahat.jpg/1280px-Foy%27s_Lake_2_by_Rahat.jpg",
    author: "Ctg4Rahat",
    license: "CC0",
    sourceUrl: "https://commons.wikimedia.org/wiki/File:Foy%27s_Lake_2_by_Rahat.jpg",
  },
  "chandranath": {
    src: "https://thumb.wikimedia.org/wikipedia/commons/thumb/f/f0/Chandranath_Temple.jpg/1280px-Chandranath_Temple.jpg",
    author: "Beylarbey",
    license: "CC BY-SA 4.0",
    sourceUrl: "https://commons.wikimedia.org/wiki/File:Chandranath_Temple.jpg",
  },
  "guliakhali": {
    src: "https://thumb.wikimedia.org/wikipedia/commons/thumb/1/17/Guliakhali_Sea_Beach%2C_Sitakundu.jpg/1280px-Guliakhali_Sea_Beach%2C_Sitakundu.jpg",
    author: "Syed Sajidul Islam",
    license: "CC BY-SA 4.0",
    sourceUrl: "https://commons.wikimedia.org/wiki/File:Guliakhali_Sea_Beach,_Sitakundu.jpg",
  },
  "khoiyachora": {
    src: "https://thumb.wikimedia.org/wikipedia/commons/thumb/8/8e/June_2025_Monsoon_view_of_Khoiyachora_Waterfalls_by_Owais_Al_Qarni_30.jpg/1280px-June_2025_Monsoon_view_of_Khoiyachora_Waterfalls_by_Owais_Al_Qarni_30.jpg",
    author: "Owais Al Qarni",
    license: "CC BY-SA 4.0",
    sourceUrl: "https://commons.wikimedia.org/wiki/File:June_2025_Monsoon_view_of_Khoiyachora_Waterfalls_by_Owais_Al_Qarni_30.jpg",
  },
  "shalban-vihara": {
    src: "https://thumb.wikimedia.org/wikipedia/commons/thumb/4/43/Shalbon-vihara-04-by-Sakib-Ahmed-Nasim.jpg/1280px-Shalbon-vihara-04-by-Sakib-Ahmed-Nasim.jpg",
    author: "Sakib Ahmed Nasim",
    license: "CC BY-SA 3.0",
    sourceUrl: "https://commons.wikimedia.org/wiki/File:Shalbon-vihara-04-by-Sakib-Ahmed-Nasim.jpg",
  },
  "nijhum-dwip": {
    src: "https://thumb.wikimedia.org/wikipedia/commons/thumb/b/bc/Spotted_deer_in_Nijhum_dweep_national_park%28_char_osman_bit%29%2C_Noakhali.jpg/1280px-Spotted_deer_in_Nijhum_dweep_national_park%28_char_osman_bit%29%2C_Noakhali.jpg",
    author: "Israt hakim",
    license: "CC BY-SA 4.0",
    sourceUrl: "https://commons.wikimedia.org/wiki/File:Spotted_deer_in_Nijhum_dweep_national_park(_char_osman_bit),_Noakhali.jpg",
  },
};
