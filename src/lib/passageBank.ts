import type { Difficulty, PassageData, TypingMode } from '../types.ts';

interface BankEntry {
  title: string;
  text: string;
  topicTag: string;
}

const PASSAGE_BANK: Record<TypingMode, Record<Difficulty, BankEntry[]>> = {
  english: {
    easy: [
      {
        title: 'Calm Morning Practice',
        topicTag: 'morning-rhythm',
        text: 'good morning and welcome to your typing practice. keep your fingers relaxed on the home row and type with a steady gentle pace. accuracy always comes before speed when learning a new rhythm. breathe evenly and let each word flow naturally across the screen.',
      },
      {
        title: 'Riverwalk at Sunrise',
        topicTag: 'riverwalk',
        text: 'the quiet river glides past green fields as the warm sun climbs above the trees. small boats drift slowly near the wooden dock while birds call from the tall reeds. a cool breeze moves across the water and wakes up the peaceful village lane.',
      },
      {
        title: 'Fresh Bread and Tea',
        topicTag: 'bakery',
        text: 'warm loaves rest on the wooden shelf inside the corner shop each morning. the baker smiles and greets every neighbor who steps through the open door. fresh tea steams in simple clay cups while soft footsteps echo on the clean stone street.',
      },
      {
        title: 'Garden After Rain',
        topicTag: 'garden-rain',
        text: 'light drops still cling to wide green leaves after the short evening shower. the soil smells fresh and rich as tiny flowers open toward the pale sky. children laugh near the garden gate and watch paper boats float along the narrow path.',
      },
      {
        title: 'Quiet Reading Room',
        topicTag: 'library',
        text: 'rows of clean oak shelves hold stories from near and far in the town library. lamps cast a soft yellow glow over the wide wooden tables where readers turn pages slowly. silence helps every mind stay calm and focused on the words ahead.',
      },
      {
        title: 'Hillside Lantern Walk',
        topicTag: 'hillside',
        text: 'as evening arrives a line of warm lanterns marks the trail up the gentle hill. cool air drifts down from the pine grove while distant stars appear one by one. each calm step brings a clearer view of the valley resting far below.',
      },
      {
        title: 'Bicycle Through the Park',
        topicTag: 'park-ride',
        text: 'smooth stone lanes curve beneath shady trees in the middle of the city park. cyclists glide along at an easy speed while families gather on soft grass blankets. a gentle bell rings near the pond where ducks swim in bright ripples.',
      },
    ],
    medium: [
      {
        title: 'Building Daily Typing Rhythm',
        topicTag: 'typing-rhythm',
        text: 'Consistent practice turns hesitant keystrokes into effortless muscle memory. When you look steadily at the passage instead of glancing down at the keyboard, both your accuracy and confidence climb together. Start every morning with a calm minute of focused typing, keeping your wrists level and shoulders relaxed.',
      },
      {
        title: 'Coastal Lighthouses at Dusk',
        topicTag: 'lighthouses',
        text: 'For centuries, stone lighthouses have guarded rocky harbors where thick fog hides the shoreline. Inside each lantern room, carefully ground lenses gather a modest beam and cast it miles across dark waves. Even today, sailors respect those quiet beacons as reliable symbols of patience and navigation.',
      },
      {
        title: 'The Craft of Coffee Roasting',
        topicTag: 'coffee-roasting',
        text: 'Roasting coffee beans is a delicate balance of temperature, airflow, and timing. Within minutes, pale green seeds shift to warm amber and release bright notes of cocoa, toasted almond, and citrus. Skilled roasters listen closely for the first gentle crack before cooling the batch quickly.',
      },
      {
        title: 'Alpine Railways in Winter',
        topicTag: 'alpine-rail',
        text: 'Mountain trains climb steep passes that ordinary roads cannot safely cross during heavy snowfall. Engineers carve curved tunnels straight through solid granite so gradients stay gentle and predictable. Travelers peering from wide glass windows watch drifting clouds wrap silently around snow-dusted peaks.',
      },
      {
        title: 'Acoustic Concert Hall Design',
        topicTag: 'acoustics',
        text: 'Great concert halls behave like giant wooden instruments tuned carefully around their audiences. Curved ceiling panels bounce soft violin notes toward every balcony without creating harsh echoes. Architects test scale models long before placing a single seat inside the finished auditorium.',
      },
      {
        title: 'Honeybee Hive Communication',
        topicTag: 'honeybees',
        text: 'Inside a sunlit hive, foraging honeybees share precise directions using a rhythmic figure-eight dance. The angle of the run aligns with the sun, while the length signals how far flowers lie from home. Remarkable teamwork lets thousands of insects gather nectar efficiently across changing seasons.',
      },
      {
        title: 'Digital Cartography Today',
        topicTag: 'cartography',
        text: 'Modern mapmakers combine satellite imagery with local street surveys to keep navigation accurate every day. Where paper atlases once waited years for revisions, digital layers reflect new bridges, bike lanes, and trail closures almost immediately. Clear typography still guides the reader faster than raw detail ever could.',
      },
    ],
    hard: [
      {
        title: 'Precision Benchmark (2026-Q4)',
        topicTag: 'benchmark-2026',
        text: 'Report #408 (ISO-9001): Total accuracy reached 97.4%, up from 91.2% in 2025! At 09:45 AM, the CEO confirmed $12,450.00 in Q4 upgrades - including: (a) low-latency switches; (b) ergonomic wrist-rests; and (c) UNESCO-certified bilingual guides.',
      },
      {
        title: 'Harbor Logistics Audit #19',
        topicTag: 'harbor-audit',
        text: 'Terminal B-7 logged 3,842 TEU containers between 06:15 & 18:30 (avg. turnaround: 14.6 min/crane). Fuel variance dropped -6.8% YoY; savings totaled EUR 84,920! Verify manifest codes [HK-99/SG-41], GPS timestamps, and NOAA wind alerts (>28 kt?).',
      },
      {
        title: 'Solar Microgrid Specs v3.4',
        topicTag: 'microgrid',
        text: 'Field Site #204 delivers 480 kW peak (DC/AC ratio: 1.24; efficiency: 96.7%). Battery packs operate safely between 12C & 38C, storing 1,150 kWh at $0.11/kWh! Engineers must confirm IEEE-1547 relays, SCADA logs (02:00 UTC), and backup load >= 85%.',
      },
      {
        title: 'Biotech Lab Release (May 2026)',
        topicTag: 'biotech-lab',
        text: 'Batch #B-902 passed QA testing: purity hit 99.35% (limit: >= 98.0%); pH measured 7.42 +/- 0.04! Dr. A. Rahman noted, "Re-calibrate pipette #14 before 11:20 AM." Budget cap remains $45,780.25 under Grant NIH-2026/R01; see Appendix (pp. 12-18).',
      },
      {
        title: 'Aviation Weather Brief 07:30Z',
        topicTag: 'aviation-wx',
        text: 'METAR VGHS 220730Z: Wind 240@12kt (gusts 19kt), Visibility 6,500m, QNH 1011 hPa / 29.85 inHg! Cloud base at 2,800 ft; crosswind margin = 78.4%. Crew #FL-304 acknowledged alternate route (DAC -> SIN -> KUL) with 1,420 kg reserve fuel.',
      },
      {
        title: 'Financial Dispatch: Q3 Close',
        topicTag: 'finance-q3',
        text: 'Revenue climbed 18.9% to $2,490,600 (EBITDA: 24.3%; EPS: $1.87 vs. $1.52 est.). Operating costs held steady at 61.4% of gross sales! Analysts raised target prices from $48.00 -> $56.50, noting strong R&D discipline (7.8% of total FY26 cashflow).',
      },
      {
        title: 'Watchmaking Tolerance Report',
        topicTag: 'horology',
        text: 'Caliber #LC-77 beats at 28,800 vph (4.0 Hz) with -1/+2 sec/day accuracy! Over 214 components fit inside a 38.5mm Grade-5 titanium case rated to 10 ATM / 100m. Jewels: 31 synthetic rubies; power reserve: 72 hrs @ 21C (ISO-3159 test passed).',
      },
    ],
  },
  bijoy52: {
    easy: [
      {
        title: 'সহজ বাংলা অনুশীলন',
        topicTag: 'bn-easy-1',
        text: 'আমার সোনার বাংলা। সকালের রোদ আজ খুব মিষ্টি। আমরা প্রতিদিন মন দিয়ে বাংলা টাইপ শিখি। ধীরে ও নির্ভুলভাবে লিখলে গতি আপনা আপনি বাড়বে।',
      },
      {
        title: 'নদীর ধারের সকাল',
        topicTag: 'bn-easy-2',
        text: 'ভোরের আলো ফুটেছে নদীর পারে। ছোট নৌকা ধীরে চলে যায়। পাখিরা গান গায় সবুজ গাছে। বাতাস আজ খুব ঠান্ডা ও আরামদায়ক।',
      },
      {
        title: 'বই পড়ার আনন্দ',
        topicTag: 'bn-easy-3',
        text: 'বই আমাদের সবচেয়ে ভালো বন্ধু। প্রতিদিন কিছু সময় নতুন বই পড়া উচিত। ভালো বই মনকে শান্ত করে ও নতুন কথা শেখায়।',
      },
      {
        title: 'বাগানের ফুল ও পাখি',
        topicTag: 'bn-easy-4',
        text: 'আমাদের বাড়ির পাশে একটি ছোট বাগান আছে। সেখানে লাল ও সাদা ফুল ফোটে। সকালে বাগানে বসে থাকলে মন খুব ভালো হয়ে যায়।',
      },
      {
        title: 'সময়মতো কাজ করা',
        topicTag: 'bn-easy-5',
        text: 'প্রতিদিনের কাজ সময়মতো শেষ করা খুব জরুরি। নিয়মিত অনুশীলন করলে কঠিন কাজও সহজ লাগে। আজকের কাজ কালকের জন্য ফেলে রাখা ঠিক নয়।',
      },
      {
        title: 'বর্ষার মেঘলা দিন',
        topicTag: 'bn-easy-6',
        text: 'আকাশে আজ কালো মেঘ জমেছে। কিছুক্ষণ পরেই ঝমঝম করে বৃষ্টি নামবে। টিনের চালে বৃষ্টির গান শুনতে সবার খুব ভালো লাগে।',
      },
    ],
    medium: [
      {
        title: 'নিয়মিত বাংলা টাইপিং অনুশীলন',
        topicTag: 'bn-med-1',
        text: 'বিজয় ৫২ কিবোর্ডে দক্ষ হতে হলে প্রতিদিন অন্তত দশ মিনিট ধৈর্য ধরে অনুশীলন করা জরুরি। সঠিক আঙুল ব্যবহার করলে ও কিবোর্ডের দিকে না তাকালে দ্রুতই আপনার গতি এবং নির্ভুলতা উল্লেখযোগ্যভাবে বৃদ্ধি পাবে।',
      },
      {
        title: 'বইমেলা ও পাঠাভ্যাসের গুরুত্ব',
        topicTag: 'bn-med-2',
        text: 'প্রতি বছর ফেব্রুয়ারি মাসে বইমেলা আমাদের সাহিত্য ও সংস্কৃতির প্রাণকেন্দ্র হয়ে ওঠে। নতুন লেখক ও পাঠকদের মিলনমেলায় তরুণ প্রজন্ম জ্ঞান অর্জনে আরও আগ্রহী হয়। নিয়মিত পাঠাভ্যাস মানুষের চিন্তাশক্তিকে সমৃদ্ধ ও গভীর করে তোলে।',
      },
      {
        title: 'চা বাগানের শান্ত প্রকৃতি',
        topicTag: 'bn-med-3',
        text: 'সিলেট ও মৌলভীবাজারের সবুজ চা বাগান দেখলে চোখ জুড়িয়ে যায়। পাহাড়ি ঢালে সারিবদ্ধ চা গাছ আর ভোরের হালকা কুয়াশা প্রকৃতিকে অপূর্ব রূপ দেয়। শ্রমজীবী মানুষের আন্তরিক পরিশ্রমে এই শিল্প আমাদের অর্থনীতিতে বড় ভূমিকা রাখে।',
      },
      {
        title: 'ডিজিটাল শিক্ষা ও দক্ষতা উন্নয়ন',
        topicTag: 'bn-med-4',
        text: 'বর্তমান যুগে প্রযুক্তিগত দক্ষতা ছাড়া এগিয়ে যাওয়া কঠিন। বাংলা ও ইংরেজি দুই ভাষাতেই দ্রুত টাইপ করতে পারা যেকোনো শিক্ষার্থী ও পেশাজীবীর জন্য বড় সুবিধা। নিয়মিত অনুশীলন আত্মবিশ্বাস বাড়িয়ে কর্মক্ষেত্রের কাজ সহজ করে।',
      },
      {
        title: 'শীতের সকাল ও খেজুরের রস',
        topicTag: 'bn-med-5',
        text: 'কুয়াশায় মোড়ানো শীতের সকালে গ্রামের পরিবেশ থাকে একেবারেই শান্ত ও মনোরম। মিষ্টি রোদে বসে গরম পিঠা আর তাজা খেজুরের রসের স্বাদ ভুলবার নয়। ঋতু বদলের এই সৌন্দর্য আমাদের লোকজ ঐতিহ্যকে মনে করিয়ে দেয়।',
      },
      {
        title: 'সুস্থ জীবন ও নিয়মিত ব্যায়াম',
        topicTag: 'bn-med-6',
        text: 'দীর্ঘ সময় কম্পিউটারে কাজ করার সময় সঠিক ভঙ্গিমায় বসা অত্যন্ত গুরুত্বপূর্ণ। প্রতি আধা ঘণ্টা পর চোখ ও হাতকে একটু বিশ্রাম দিলে ক্লান্তি অনেক কমে যায়। পরিমিত ঘুম ও নিয়মিত হাঁটাহাঁটি মনকে সতেজ রাখে।',
      },
    ],
    hard: [
      {
        title: 'উচ্চতর দক্ষতা যাচাই (২০২৬)',
        topicTag: 'bn-hard-1',
        text: 'প্রতিবেদন-২০২৬: দাপ্তরিক কাজে সঠিকতা ৯৮.৫% নিশ্চিত করা আবশ্যক। সকাল ১০:৩০ ঘটিকায় শিক্ষা, বিজ্ঞান ও প্রযুক্তির সমন্বিত অগ্রযাত্রা নিয়ে (কর্মক্ষেত্রে দায়িত্বশীলতা ও দক্ষতা) আলোচনা অনুষ্ঠিত হয়েছে; লক্ষ্যমাত্রা পূরণে সময়ানুবর্তিতা অপরিহার্য।',
      },
      {
        title: 'অর্থনৈতিক সমীক্ষা (পর্ব-০৪)',
        topicTag: 'bn-hard-2',
        text: 'জরিপ #৪০২ অনুযায়ী, ২০২৫-২০২৬ অর্থবছরে রপ্তানি প্রবৃদ্ধি ১২.৮% বৃদ্ধি পেয়েছে! নবায়নযোগ্য সৌরশক্তি, আধুনিক কৃষি-সেচ ব্যবস্থা ও দক্ষ তথ্যপ্রযুক্তি খাতে বিনিয়োগ বাড়িয়ে (মোট বাজেটের ২৪.৫%) টেকসই উন্নয়ন নিশ্চিত করার প্রস্তাব গৃহীত হয়েছে।',
      },
      {
        title: 'মহাকাশ গবেষণা ও জ্যোতির্বিজ্ঞান',
        topicTag: 'bn-hard-3',
        text: 'আধুনিক টেলিস্কোপের সাহায্যে বিজ্ঞানীরা ১৩.৫ বিলিয়ন আলোকবর্ষ দূরের নক্ষত্রপুঞ্জ পর্যবেক্ষণ করছেন! সূক্ষ্ম যন্ত্রপাতি ও বিশ্লেষণধর্মী গণনার মাধ্যমে মহাবিশ্বের উৎপত্তি, কৃষ্ণগহ্বর ও গ্রহমণ্ডল সম্পর্কে প্রতিদিন নতুন তথ্য (সূত্র: ২০২৬ বার্ষিক প্রতিবেদন) উন্মোচিত হচ্ছে।',
      },
      {
        title: 'পরিবেশ সুরক্ষা ও জলবায়ু পরিবর্তন',
        topicTag: 'bn-hard-4',
        text: 'সতর্কবার্তা (২০২৬): গত দশকে গড় তাপমাত্রা ১.৪ ডিগ্রি বৃদ্ধি পাওয়ায় উপকূলীয় জীববৈচিত্র্য ও সুন্দরবনের ম্যানগ্রোভ বন ঝুঁকির মুখে পড়েছে। কার্বন নিঃসরণ ৩৫% কমাতে বৃক্ষরোপণ, গণপরিবহন ও পরিবেশবান্ধব শিল্পায়ন বাস্তবায়ন করা সময়ের দাবি!',
      },
      {
        title: 'দাপ্তরিক নীতিমালা ও মান নিয়ন্ত্রণ',
        topicTag: 'bn-hard-5',
        text: 'স্মারক নং-২০২৬/৭৮: সকল প্রশিক্ষণার্থীকে নির্ধারিত ৩ মিনিটের পরীক্ষায় ন্যূনতম ৯৫.০% নির্ভুলতা ও ৪৫ শব্দ/মিনিট গতি অর্জন করতে হবে। জটিল যুক্তবর্ণ (যেমন: ক্ষ, জ্ঞ, ত্র, ন্ত্র, স্থ, শ্র, দ্ধ) এবং সংখ্যাগুলোর সঠিক ব্যবহার মূল্যায়নে বিশেষ গুরুত্ব পাবে।',
      },
      {
        title: 'স্বাস্থ্যসেবা ও আধুনিক উদ্ভাবন',
        topicTag: 'bn-hard-6',
        text: 'গবেষণাগার #১২: নতুন রোগ নির্ণয় পদ্ধতিতে পরীক্ষার সময় ৬০% কমে মাত্র ১৫-২০ মিনিটে নেমে এসেছে; নির্ভুলতার হার ৯৯.২%! চিকিৎসকদের মতে, প্রাথমিক পর্যায়ে দ্রুত শনাক্তকরণ ও সচেতনতা বৃদ্ধি পেলে (বিশেষত গ্রামীণ স্বাস্থ্যকেন্দ্রে) মৃত্যুহার উল্লেখযোগ্যভাবে হ্রাস পায়।',
      },
    ],
  },
  unicode: {
    easy: [
      {
        title: 'সহজ ইউনিকোড অনুশীলন',
        topicTag: 'uc-easy-1',
        text: 'আমি বাংলা লিখি। আকাশ আজ নীল ও সুন্দর। প্রতিদিন একটু একটু অনুশীলন করলে হাত অনেক দ্রুত ও সহজ হয়ে যাবে।',
      },
      {
        title: 'সোনালি রোদের দুপুর',
        topicTag: 'uc-easy-2',
        text: 'মাঠে এখন সোনালি ধান পেকেছে। কৃষক ভাইরা হাসিমুখে কাজ করছেন। দূরের পথ ধরে হালকা বাতাস বয়ে যাচ্ছে।',
      },
      {
        title: 'পরিবারের সাথে সময়',
        topicTag: 'uc-easy-3',
        text: 'সন্ধ্যায় সবাই মিলে একসাথে বসে গল্প করি। চা আর মুড়ির আড্ডায় সারাদিনের ক্লান্তি দূর হয়ে যায়। সুন্দর সময় সবার মন ভালো রাখে।',
      },
      {
        title: 'স্কুলের খেলার মাঠ',
        topicTag: 'uc-easy-4',
        text: 'বিকেল হলেই শিশুরা মাঠে খেলতে আসে। কেউ বল খেলে আবার কেউ দৌড়াদৌড়ি করে। হাসি আর আনন্দে পুরো মাঠ ভরে ওঠে।',
      },
      {
        title: 'সকালের চা ও খবর',
        topicTag: 'uc-easy-5',
        text: 'সকালে ঘুম থেকে উঠে এক কাপ গরম চা খেতে ভালো লাগে। এরপর জানালার পাশে বসে বাইরের সবুজ গাছপালা দেখি।',
      },
      {
        title: 'ভালো অভ্যাসের শক্তি',
        topicTag: 'uc-easy-6',
        text: 'ছোট ছোট ভালো অভ্যাসই বড় সাফল্য এনে দেয়। প্রতিদিন অল্প হলেও মন দিয়ে লিখলে কয়েক সপ্তাহে দারুণ উন্নতি দেখা যায়।',
      },
    ],
    medium: [
      {
        title: 'বাংলা ইউনিকোড গতির চর্চা',
        topicTag: 'uc-med-1',
        text: 'বাংলা ইউনিকোড টাইপিং এখন শিক্ষা, অফিস ও অনলাইন লেখার অন্যতম গুরুত্বপূর্ণ দক্ষতা। নিয়মিত ফোনেটিক বা বিজয় পদ্ধতিতে চর্চা করলে বানান শুদ্ধ থাকে এবং মনের ভাব দ্রুত প্রকাশ করা সম্ভব হয়।',
      },
      {
        title: 'বাংলাদেশের নদী ও নৌকা ভ্রমণ',
        topicTag: 'uc-med-2',
        text: 'নদীমাতৃক বাংলাদেশের সৌন্দর্য নৌকা ভ্রমণে সবচেয়ে ভালোভাবে অনুভব করা যায়। পদ্মা, মেঘনা ও যমুনার বিশাল বুক জুড়ে ভেসে চলা পালতোলা নৌকা আর শান্ত ঢেউ মনে গভীর প্রশান্তি এনে দেয়।',
      },
      {
        title: 'তরুণ উদ্যোক্তা ও ই-কমার্স',
        topicTag: 'uc-med-3',
        text: 'অনলাইন ব্যবসার প্রসারের ফলে দেশের ছোট ও মাঝারি উদ্যোক্তারা নতুন সম্ভাবনার দেখা পাচ্ছেন। ঘরে বসেই দেশীয় তাঁতশিল্প, নকশিকাঁথা ও হস্তশিল্পের পণ্য এখন দেশবিদেশের ক্রেতাদের কাছে সহজে পৌঁছে যাচ্ছে।',
      },
      {
        title: 'সময়ানুবর্তিতা ও আত্মউন্নয়ন',
        topicTag: 'uc-med-4',
        text: 'যারা সময়ের সঠিক মূল্য দেন, তাঁরা জীবনের প্রতিটি ক্ষেত্রে এগিয়ে থাকেন। বড় লক্ষ্যকে ছোট ছোট ধাপে ভাগ করে প্রতিদিন কাজ করলে চাপ কমে এবং ফলাফল হয় দীর্ঘস্থায়ী ও মানসম্মত।',
      },
      {
        title: 'লোকসংগীত ও বাংলার সংস্কৃতি',
        topicTag: 'uc-med-5',
        text: 'বাউল, ভাটিয়ালি ও পল্লীগীতির সুরে বাংলার মাটি ও মানুষের জীবনগাথা জড়িয়ে আছে। প্রজন্ম থেকে প্রজন্মে এই গানগুলো ভালোবাসা, সহমর্মিতা ও প্রকৃতির প্রতি শ্রদ্ধার বার্তা পৌঁছে দেয়।',
      },
      {
        title: 'শহরের গণপরিবহন ও পরিবেশ',
        topicTag: 'uc-med-6',
        text: 'আধুনিক ও সময়নিষ্ঠ গণপরিবহন ব্যবস্থা গড়ে উঠলে শহরের যানজট ও বায়ুদূষণ অনেকটাই কমানো সম্ভব। পাশাপাশি নিরাপদ সাইকেল লেন ও হাঁটার পথ তৈরি করলে নাগরিক জীবন আরও স্বস্তিদায়ক হয়ে ওঠে।',
      },
    ],
    hard: [
      {
        title: 'বিশ্লেষণধর্মী ইউনিকোড পরীক্ষা (২০২৬)',
        topicTag: 'uc-hard-1',
        text: 'তথ্যসূত্র ২০২৬ (পর্ব-৪): জটিল যুক্তবর্ণ যেমন শিক্ষা, বিজ্ঞান, স্বাধীনতা, দায়িত্ব ও দক্ষতার সঠিক প্রয়োগ জরুরি। জরিপে দেখা গেছে ৯৬.২% ক্ষেত্রে নিয়মিত অনুশীলনই গতি ৫০+ শব্দ/মিনিটে পৌঁছে দেয়!',
      },
      {
        title: 'প্রযুক্তিগত উদ্ভাবন ও গবেষণা প্রতিবেদন',
        topicTag: 'uc-hard-2',
        text: 'অধ্যায় #০৭ (২০২৫-২০২৬): তথ্যপ্রযুক্তি খাতে দক্ষ জনশক্তি তৈরির হার ২৮.৪% বেড়েছে; মোট রপ্তানি আয় ১,৪২০ কোটি ছাড়িয়ে গেছে! উচ্চতর প্রশিক্ষণ, সূক্ষ্ম বিশ্লেষণ ও সময়ানুবর্তিতার সমন্বয়ে আন্তর্জাতিক মানদণ্ড অর্জন সম্ভব হয়েছে।',
      },
      {
        title: 'জলবায়ু ও কৃষি অর্থনীতির চ্যালেঞ্জ',
        topicTag: 'uc-hard-3',
        text: 'সমীক্ষা ২০২৬: আধুনিক ড্রিপ সেচ ও লবণাক্ততা-সহিষ্ণু বীজ ব্যবহারের ফলে উৎপাদনশীলতা ১৯.৫% বৃদ্ধি পেয়েছে। তবে অকাল বন্যা ও তাপপ্রবাহ মোকাবিলায় (বিশেষত উপকূলীয় ১২টি জেলায়) সমন্বিত পরিকল্পনা ও জরুরি তহবিল গঠন অপরিহার্য!',
      },
      {
        title: 'নবায়নযোগ্য সৌরশক্তি ও ভবিষ্যৎ লক্ষ্যমাত্রা',
        topicTag: 'uc-hard-4',
        text: 'প্রকল্প নং-২০২৬/১৯: গ্রামীণ অঞ্চলে ৪,৮৫০টি সৌরবিদ্যুৎ কেন্দ্র স্থাপনের মাধ্যমে ৩২.৭% জ্বালানি চাহিদা পূরণের উদ্যোগ নেওয়া হয়েছে। পরিচ্ছন্ন শক্তির এই অগ্রযাত্রা পরিবেশ রক্ষা ও দীর্ঘমেয়াদি অর্থনৈতিক স্থিতিশীলতা (সঞ্চয়: ১৫.৪%/বছর) নিশ্চিত করে।',
      },
      {
        title: 'পাঠাগার ও প্রত্নতাত্ত্বিক নিদর্শন সংরক্ষণ',
        topicTag: 'uc-hard-5',
        text: 'ইতিহাস ও ঐতিহ্য সংরক্ষণ বোর্ড (সকাল ০৯:৩০-০৫:০০): প্রাচীন পাণ্ডুলিপি, মুদ্রা ও স্থাপত্যশৈলী ডিজিটাল পদ্ধতিতে সংরক্ষণের কাজ ৭৮.৯% সম্পন্ন হয়েছে। ভবিষ্যৎ প্রজন্মের গবেষণার স্বার্থে শতভাগ নির্ভুল তথ্যভাণ্ডার তৈরিই মূল লক্ষ্য।',
      },
      {
        title: 'চিকিৎসা বিজ্ঞান ও জনসচেতনতা সমীক্ষা',
        topicTag: 'uc-hard-6',
        text: 'প্রতিবেদন-৮৪: নিয়মিত স্বাস্থ্য পরীক্ষা ও সুষম খাদ্যভ্যাস দীর্ঘমেয়াদি রোগের ঝুঁকি প্রায় ৪৪.০% পর্যন্ত কমিয়ে আনতে সক্ষম! বিশেষজ্ঞদের পরামর্শ (২০২৬ সংস্করণ): প্রতিদিন অন্তত ৩০ মিনিট ব্যায়াম, ৭-৮ ঘণ্টা ঘুম এবং মানসিক চাপ নিয়ন্ত্রণ জরুরি।',
      },
    ],
  },
};

function quickHash(text: string): string {
  let h = 2166136261;
  for (let i = 0; i < text.length; i += 1) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return `bk-${(h >>> 0).toString(16)}`;
}

// Picks a fresh, non-repeating passage from the local bank in < 0.1ms.
// For longer durations (2, 3, or 5 min), stitches multiple unique entries so users never run out of text.
export function pickInstantPassage(
  mode: TypingMode,
  difficulty: Difficulty,
  durationSec: number,
  recentHashes: string[] = [],
): PassageData {
  const pool = PASSAGE_BANK[mode][difficulty];
  const recentSet = new Set(recentHashes);
  const freshPool = pool.filter((entry) => !recentSet.has(quickHash(entry.text)));
  const source = freshPool.length > 0 ? freshPool : pool;

  const firstIdx = Math.floor(Math.random() * source.length);
  const primary = source[firstIdx];

  const targetSegments = durationSec >= 300 ? 4 : durationSec >= 180 ? 3 : durationSec >= 120 ? 2 : 1;
  const chosen: BankEntry[] = [primary];

  if (targetSegments > 1) {
    const others = pool.filter((entry) => entry.topicTag !== primary.topicTag);
    for (let i = 0; i < others.length && chosen.length < targetSegments; i += 1) {
      const pick = others[(firstIdx + i) % others.length];
      if (!chosen.some((c) => c.topicTag === pick.topicTag)) {
        chosen.push(pick);
      }
    }
  }

  const combinedText = chosen.map((c) => c.text).join(' ');
  const wordCount = combinedText.split(/\s+/).filter(Boolean).length;

  return {
    title: primary.title,
    text: combinedText,
    topicTag: primary.topicTag,
    wordCount,
    passageHash: quickHash(primary.text) + (targetSegments > 1 ? `-${targetSegments}` : ''),
    mode,
    difficulty,
    durationSec,
  };
}
