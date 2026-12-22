/* ==========================================================================
   KartParty - shared code for tv.html (host) and index.html (phone controller)

   1. FIREBASE CONFIG   <- paste your own config here
   2. Constants & helpers
   3. Net               Firebase sync (+ same-browser fallback for local tests)
   4. Sfx               Web Audio synthesised sounds
   5. Track             geometry, pads, slicks, item box positions
   6. Race              authoritative 60Hz simulation (no DOM access)
   7. Art & Renderer    canvas drawing
   8. TvApp             lobby, race HUD, podium
   9. PhoneApp          controller
   ========================================================================== */
'use strict';

/* ===================== 1. FIREBASE CONFIG ================================= */
// Firebase console -> Project settings -> Your apps -> Web app -> SDK config.
// `databaseURL` is required (create a Realtime Database first).
const firebaseConfig = {
  apiKey: 'AIzaSyAXR-PgMYeN-AwM8IU5rlPXx7Y94BXcs7U',
  authDomain: 'kartparty-cb028.firebaseapp.com',
  databaseURL: 'https://kartparty-cb028-default-rtdb.europe-west1.firebasedatabase.app',
  projectId: 'kartparty-cb028',
  storageBucket: 'kartparty-cb028.firebasestorage.app',
  messagingSenderId: '988920144568',
  appId: '1:988920144568:web:3ca812857e929a12fa4a4d'
};

/* ===================== 2. CONSTANTS & HELPERS ============================= */
const FIREBASE_SDK = 'https://www.gstatic.com/firebasejs/10.12.2/';
const QR_LIB = 'https://cdn.jsdelivr.net/npm/qrcode-generator@1.4.4/qrcode.js';

const MAX_KARTS = 8;
const LAPS = 3;
const STEP = 1 / 60;

const COLORS = [
  { name: 'אדום', main: '#f0413a', dark: '#9c1d1c' },
  { name: 'כחול', main: '#2f7df6', dark: '#164598' },
  { name: 'צהוב', main: '#ffd02e', dark: '#b07f00' },
  { name: 'ירוק', main: '#27c469', dark: '#107a3d' },
  { name: 'כתום', main: '#ff8a1f', dark: '#a94c00' },
  { name: 'סגול', main: '#a35bf5', dark: '#5c269e' },
  { name: 'ורוד', main: '#ff74b8', dark: '#ad2f70' },
  { name: 'טורקיז', main: '#1fd0d6', dark: '#0b7d85' }
];

const shellSvg = (c, d) =>
  `<path d="M6 42C6 22 18 10 32 10s26 12 26 32z" fill="${c}" stroke="${d}" stroke-width="4" stroke-linejoin="round"/>
   <path d="M32 18l11 7v11l-11 5-11-5V25zM21 25l-9-1M43 25l9-1M21 36l-6 6M43 36l6 6M32 18v-7" fill="none" stroke="${d}" stroke-width="3.5" stroke-linejoin="round"/>
   <rect x="3" y="40" width="58" height="12" rx="6" fill="#fff6dc" stroke="#b9a77a" stroke-width="3"/>`;

const ITEMS = {
  turbo: {
    name: 'טורבו',
    svg: `<path d="M34 3c3 12 20 18 20 37 0 13-10 21-22 21S10 53 10 40c0-9 5-14 9-20 2 6 4 8 7 9 0-11 2-19 8-26z" fill="#ff5a1f" stroke="#a52b00" stroke-width="3.5" stroke-linejoin="round"/>
          <path d="M34 28c2 7 9 10 9 18 0 6-5 10-11 10s-11-4-11-10c0-5 3-7 5-10 2 3 3 4 4 4 0-5 1-8 4-12z" fill="#ffd53d"/>`
  },
  green: { name: 'פגז ירוק', svg: shellSvg('#2fc65b', '#0f6b2c') },
  red: { name: 'פגז מונחה', svg: shellSvg('#f0413a', '#8f1512') },
  banana: {
    name: 'בננה',
    svg: `<path d="M44 5l7 3-1 9c7 22-10 42-37 42-6 0-9-3-8-6 1-2 4-3 7-3 18-3 30-16 30-35z" fill="#ffdc3a" stroke="#a87a00" stroke-width="3.5" stroke-linejoin="round"/>
          <path d="M46 19c2 17-9 31-28 35" fill="none" stroke="#d9a90c" stroke-width="3" stroke-linecap="round"/><path d="M44 5l7 3-1 6-7-1z" fill="#6b4a12"/>`
  },
  oil: {
    name: 'שמן',
    svg: `<path d="M12 30C8 18 22 10 32 14c9-7 24 0 20 11 10 5 9 18-1 20-3 11-18 12-24 6C15 56 3 46 12 30z" fill="#17131f" stroke="#443a58" stroke-width="3"/>
          <path d="M20 29c3-7 9-9 15-8" fill="none" stroke="#7be0ff" stroke-width="4" stroke-linecap="round"/><path d="M40 43c4-1 6-4 6-7" fill="none" stroke="#ff8df0" stroke-width="4" stroke-linecap="round"/>`
  },
  shield: {
    name: 'מגן',
    svg: `<path d="M32 4l23 8v18c0 15-10 25-23 30C19 55 9 45 9 30V12z" fill="#39b9ff" stroke="#0d5c94" stroke-width="4" stroke-linejoin="round"/>
          <path d="M32 11v41c-9-5-16-12-16-22V17z" fill="#a5e4ff"/>`
  },
  star: {
    name: 'כוכב',
    svg: `<path d="M32 4l8.4 17.6 19.2 2.5-14 13.4 3.5 19.1L32 47.4 14.9 56.6l3.5-19.1-14-13.4 19.2-2.5z" fill="#ffd92e" stroke="#b07f00" stroke-width="4" stroke-linejoin="round"/>
          <path d="M26 27v8M38 27v8" stroke="#3a2a00" stroke-width="4.5" stroke-linecap="round"/>`
  },
  lightning: {
    name: 'ברק',
    svg: `<path d="M37 3L11 36h15l-6 25 32-36H36z" fill="#ffe14a" stroke="#c07a00" stroke-width="4" stroke-linejoin="round"/>`
  },
  magnet: {
    name: 'מגנט',
    svg: `<path d="M10 8h15v25a7 7 0 0014 0V8h15v25a22 22 0 01-44 0z" fill="#f0413a" stroke="#7d1512" stroke-width="3.5" stroke-linejoin="round"/>
          <path d="M10 8h15v12H10zM39 8h15v12H39z" fill="#eef1fb" stroke="#7d1512" stroke-width="3.5" stroke-linejoin="round"/>`
  },
  ghost: {
    name: 'רוח רפאים',
    svg: `<path d="M12 56V28C12 14 20 6 32 6s20 8 20 22v28l-7-6-6 6-7-6-7 6-6-6z" fill="#f3f0ff" stroke="#6d5bb0" stroke-width="3.5" stroke-linejoin="round"/>
          <ellipse cx="25" cy="27" rx="4" ry="6" fill="#2a2140"/><ellipse cx="39" cy="27" rx="4" ry="6" fill="#2a2140"/><ellipse cx="32" cy="39" rx="4" ry="5" fill="#2a2140"/>`
  },
  ink: {
    name: 'דיו',
    svg: `<path d="M32 5c12 0 19 9 19 20 0 6-2 10-2 14 0 6 8 6 8 11 0 6-9 6-12 1-2 7-9 9-13 3-4 6-11 4-13-3-3 5-12 5-12-1 0-5 8-5 8-11 0-4-2-8-2-14C13 14 20 5 32 5z" fill="#2a2140" stroke="#8f6bd8" stroke-width="3.5" stroke-linejoin="round"/>
          <circle cx="25" cy="25" r="5.5" fill="#fff"/><circle cx="39" cy="25" r="5.5" fill="#fff"/><circle cx="26" cy="26" r="2.4"/><circle cx="38" cy="26" r="2.4"/>`
  }
};

/* Kart classes. Every number multiplies the base physics. */
const KARTS = [
  { name: 'מהיר', hint: 'מהירות שיא', max: 1.035, accel: 0.85, turn: 0.95, mass: 1, spin: 1, charge: 1 },
  { name: 'כבד', hint: 'הודף את כולם', max: 1.01, accel: 0.92, turn: 0.98, mass: 1.9, spin: 0.7, charge: 0.95 },
  { name: 'זריז', hint: 'תאוצה ופניות', max: 1.005, accel: 1.3, turn: 1.12, mass: 0.7, spin: 1, charge: 1.3 }
];
const CHARS = ['נהג', 'חתול', 'דינוזאור', 'רובוט', 'פינגווין', 'חייזר', 'פנדה', 'ארנב', 'צפרדע', 'אריה', 'חד-קרן', 'כריש', 'נינג\'ה', 'פיראט', 'ליצן'];
const HATS = ['בלי', 'כתר', 'משקפי שמש', 'כובע מסיבה', 'צילינדר', 'כובע מצחייה', 'הילה', 'פרח'];
const REACTIONS = ['😂', '🔥', '😱', '👏', '😡', '❤️'];
const CUP_RACES = 4;
const TEAMS = [{ name: 'אדומים', color: '#ff5a4d' }, { name: 'כחולים', color: '#4a9bff' }];
/* Every game on the home screen. `pad` is the phone layout it needs:
   drive (steering), tap / hold (one big button), aim (drag + fire). */
const MODES = {
  party: { name: 'מצב מסיבה', pad: 'drive', how: 'כמה משחקים ברצף. לפני כל אחד מצביעים מהטלפון, ובסוף מוכתר מי שצבר הכי הרבה נקודות.',
    svg: '<path d="M8 58l14-36 22 22z" fill="#ffd23f"/><path d="M13 45l10 7M18 32l19 15" stroke="#e8362f" stroke-width="5"/><path d="M34 22c0-8 6-6 6-14M42 30c6-8 10 0 16-6" fill="none" stroke="#5ce1ff" stroke-width="4" stroke-linecap="round"/><circle cx="50" cy="12" r="4" fill="#ff74b8"/><circle cx="26" cy="11" r="3.5" fill="#7dff8a"/><circle cx="55" cy="40" r="3.5" fill="#ffd23f"/>' },
  race: { name: 'מרוץ', pad: 'drive', how: 'שלוש הקפות במסלול שבוחרים בהצבעה.',
    svg: '<path d="M12 6v54" stroke="#e8362f" stroke-width="6" stroke-linecap="round"/><path d="M16 8h38v28H16z" fill="#fff" stroke="#1b1d2a" stroke-width="3"/><path d="M16 8h9.5v9.3H16zM35 8h9.5v9.3H35zM25.5 17.3H35v9.3h-9.5zM44.5 17.3H54v9.3h-9.5zM16 26.7h9.5V36H16zM35 26.7h9.5V36H35z" fill="#1b1d2a"/>' },
  cup: { name: 'גביע', pad: 'drive', how: 'ארבעה מסלולים ברצף, עם ניקוד מצטבר ומנצח אחד.',
    svg: '<path d="M18 8h28v18c0 10-6 16-14 16s-14-6-14-16z" fill="#ffd23f"/><path d="M18 13H8c0 11 4 17 12 18M46 13h10c0 11-4 17-12 18" fill="none" stroke="#ffd23f" stroke-width="5"/><path d="M29 42h6v8h9v7H20v-7h9z" fill="#e0a800"/>' },
  battle: { name: 'קרב בלונים', pad: 'drive', how: 'שלושה בלונים לכל אחד. פוצצו לאחרים ושמרו על שלכם.',
    svg: '<path d="M22 34l9 24 11-24M32 28v30" fill="none" stroke="#fff" stroke-width="2.5"/><ellipse cx="20" cy="22" rx="11" ry="14" fill="#f0413a"/><ellipse cx="44" cy="22" rx="11" ry="14" fill="#2f7df6"/><ellipse cx="32" cy="17" rx="11" ry="14" fill="#ffd02e"/>' },
  sumo: { name: 'סומו', pad: 'drive', how: 'דחפו את כולם מהפלטפורמה. היא הולכת ומתכווצת!',
    svg: '<ellipse cx="32" cy="44" rx="28" ry="13" fill="#e8362f"/><ellipse cx="32" cy="41" rx="24" ry="10" fill="#f2dfb4"/><rect x="11" y="22" width="19" height="15" rx="4" fill="#2f7df6"/><rect x="34" y="22" width="19" height="15" rx="4" fill="#27c469"/><path d="M32 8v10M22 10l4 8M42 10l-4 8" stroke="#ffd23f" stroke-width="4" stroke-linecap="round"/>' },
  crown: { name: 'תפוס את הכתר', pad: 'drive', how: 'מי שמחזיק בכתר הכי הרבה זמן מנצח. געו במחזיק כדי לגנוב.',
    svg: '<path d="M10 48L6 18l14 12L32 10l12 20 14-12-4 30z" fill="#ffd23f" stroke="#8a5a00" stroke-width="3" stroke-linejoin="round"/><path d="M10 52h44" stroke="#f0413a" stroke-width="6" stroke-linecap="round"/>' },
  bomb: { name: 'פצצה מתקתקת', pad: 'drive', how: 'געו במישהו כדי להעביר לו את הפצצה, לפני שהיא מתפוצצת.',
    svg: '<circle cx="28" cy="38" r="20" fill="#11131f" stroke="#fff" stroke-width="3"/><path d="M40 22c4-8 9-8 13-5" fill="none" stroke="#d9b27a" stroke-width="5" stroke-linecap="round"/><path d="M54 7v6M54 21v5M61 15h-4M47 9l3 3M60 22l-3-2" stroke="#ffd23f" stroke-width="3.5" stroke-linecap="round"/><circle cx="21" cy="31" r="5" fill="#fff" opacity=".7"/>' },
  soccer: { name: 'כדורגל', pad: 'drive', teams: true, how: 'אדומים מול כחולים. הראשונים שמגיעים לשלושה גולים מנצחים.',
    svg: '<circle cx="32" cy="32" r="25" fill="#fff" stroke="#1b1d2a" stroke-width="3"/><path d="M32 21l10 7.5-4 12H26l-4-12zM32 7v14M42 28.5l14-4M38 40.5l8 12M26 40.5l-8 12M22 28.5l-14-4" fill="#1b1d2a" stroke="#1b1d2a" stroke-width="3" stroke-linejoin="round"/>' },
  snack: { name: 'כדורגל־חטיפים', pad: 'drive', teams: true, how: 'כמה כדורים יחד ושערים שזזים. כדור הזהב שווה שלוש!',
    svg: '<circle cx="24" cy="38" r="20" fill="#d9924e" stroke="#7a4518" stroke-width="3"/><path d="M6 36c0-26 36-26 36 0-5 6-8-1-12 3s-7-2-11 2-8-1-13-5z" fill="#ff74b8"/><circle cx="24" cy="38" r="6" fill="#26305e"/><path d="M14 28l4 3M30 27l3-4M36 34l3 3" stroke="#fff" stroke-width="3" stroke-linecap="round"/><circle cx="49" cy="17" r="12" fill="#ffd23f" stroke="#8a5a00" stroke-width="3"/><path d="M49 10l2 5 5 .5-4 3.5 1.5 5-4.5-3-4.5 3 1.5-5-4-3.5 5-.5z" fill="#fff"/>' },
  zombie: { name: 'תופסת זומבים', pad: 'drive', how: 'הזומבי תופס בנגיעה, וכל מי שנתפס מצטרף אליו. ברחו!',
    svg: '<path d="M12 30C12 14 20 6 32 6s20 8 20 24-6 28-20 28-20-12-20-28z" fill="#7fc45a" stroke="#2f5a22" stroke-width="3"/><path d="M12 24c2-14 12-20 24-18l-6 9 9-3 3 8 9-2" fill="#3a2f4d"/><circle cx="24" cy="31" r="7" fill="#fff"/><circle cx="42" cy="31" r="5" fill="#fff"/><circle cx="25" cy="32" r="2.5"/><circle cx="42" cy="31" r="2"/><path d="M22 46h20M26 43v6M32 43v6M38 43v6" stroke="#2f5a22" stroke-width="3" stroke-linecap="round"/>' },
  paint: { name: 'צובעים את הרצפה', pad: 'drive', how: 'כל נסיעה משאירה צבע. מי שצבע הכי הרבה רצפה מנצח.',
    svg: '<rect x="8" y="8" width="42" height="18" rx="5" fill="#ff74b8"/><path d="M50 16h7v14H32v8" fill="none" stroke="#fff" stroke-width="4"/><rect x="27" y="38" width="10" height="20" rx="4" fill="#ffd02e"/><path d="M12 26v12M20 26v7" stroke="#ff74b8" stroke-width="6" stroke-linecap="round"/>' },
  light: { name: 'רמזור', pad: 'hold', btn: 'החזיקו כדי לנסוע', how: 'החזיקו את הכפתור כדי לנסוע, ועזבו לפני האדום. מי שנתפס נזרק אחורה.',
    svg: '<rect x="18" y="3" width="28" height="58" rx="10" fill="#11131f" stroke="#fff" stroke-width="2.5"/><circle cx="32" cy="15" r="7" fill="#ff3b30"/><circle cx="32" cy="32" r="7" fill="#ffd23f"/><circle cx="32" cy="49" r="7" fill="#34d058"/>' },
  west: { name: 'מערב פרוע', pad: 'tap', btn: 'אש!', how: 'חכו למילה "אש!" ורק אז לחצו. מילים דומות הן מלכודת!',
    svg: '<ellipse cx="32" cy="44" rx="29" ry="9" fill="#8a5a2f"/><path d="M16 43c0-20 4-30 10-30 3 0 4 3 6 3s3-3 6-3c6 0 10 10 10 30-8 5-24 5-32 0z" fill="#b87846"/><path d="M16 38c9 5 23 5 32 0" fill="none" stroke="#e8362f" stroke-width="5"/>' },
  clock: { name: 'בול בזמן', pad: 'tap', btn: 'עצור!', how: 'השעון מתחיל לרוץ ואז נעלם. עצרו אותו הכי קרוב לזמן שמופיע במסך!',
    svg: '<path d="M26 3h12v9H26z" fill="#ffd23f"/><path d="M50 14l6 6" stroke="#ffd23f" stroke-width="5" stroke-linecap="round"/><circle cx="32" cy="36" r="24" fill="#fff" stroke="#e8362f" stroke-width="5"/><path d="M32 36V20" stroke="#1b1d2a" stroke-width="5" stroke-linecap="round"/><path d="M32 36l11 7" stroke="#e8362f" stroke-width="4" stroke-linecap="round"/><circle cx="32" cy="36" r="4" fill="#1b1d2a"/>' },
  tug: { name: 'משיכת חבל', pad: 'tap', teams: true, btn: 'למשוך!', how: 'קבוצה מול קבוצה. תופפו על הכפתור הכי מהר שאפשר!',
    svg: '<path d="M4 32h56" stroke="#d9b27a" stroke-width="8" stroke-linecap="round"/><path d="M14 28l5 8M24 28l5 8M38 28l5 8M48 28l5 8" stroke="#8a6238" stroke-width="3"/><path d="M26 32h12l-6 18z" fill="#e8362f"/><path d="M12 14l-8 7 8 7M52 14l8 7-8 7" fill="none" stroke="#fff" stroke-width="4" stroke-linecap="round" stroke-linejoin="round" transform="translate(0 -4)"/>' },
  shoot: { name: 'קליעה למטרה', pad: 'aim', btn: 'אש!', how: 'גררו אצבע כדי לכוון ולחצו לירות. זהב שווה 3, פצצה מורידה 2.',
    svg: '<circle cx="32" cy="32" r="26" fill="#fff"/><circle cx="32" cy="32" r="19" fill="#e8362f"/><circle cx="32" cy="32" r="12" fill="#fff"/><circle cx="32" cy="32" r="5" fill="#e8362f"/><path d="M32 1v14M32 49v14M1 32h14M49 32h14" stroke="#1b1d2a" stroke-width="4" stroke-linecap="round"/>' },
  chairs: { name: 'כיסאות מוזיקליים', pad: 'drive', how: 'כשהמוזיקה נעצרת ממהרים לחניה. תמיד חסרה אחת!',
    svg: '<rect x="6" y="6" width="38" height="38" rx="9" fill="#2467d6" stroke="#fff" stroke-width="3"/><path d="M20 36V15h7a7 7 0 010 14h-7" fill="none" stroke="#fff" stroke-width="5"/><path d="M44 54V32l14-4v22" fill="none" stroke="#ffd23f" stroke-width="4"/><circle cx="39" cy="54" r="6" fill="#ffd23f"/><circle cx="53" cy="50" r="6" fill="#ffd23f"/>' },
  floor: { name: 'הרצפה נופלת', pad: 'drive', how: 'האריחים נשברים מתחת לגלגלים. הטורבו מרחף מעל חורים. מי שנופל בחוץ!',
    svg: '<rect x="5" y="8" width="24" height="24" rx="4" fill="#4fc3d9"/><rect x="35" y="8" width="24" height="24" rx="4" fill="#ffb13d"/><rect x="5" y="36" width="24" height="24" rx="4" fill="#ffb13d"/><rect x="38" y="40" width="18" height="18" rx="3" fill="#ff5a4d" transform="rotate(18 47 49)"/><path d="M40 12l5 8-3 4 6 6" fill="none" stroke="#1b1d2a" stroke-width="3"/>' },
  simon: { name: 'סימון', pad: 'simon', how: 'הסתכלו על רצף הצבעים בטלוויזיה וחזרו עליו בטלפון. לכל אחד שני לבבות.',
    svg: '<path d="M30 30H5A25 25 0 0130 5z" fill="#f0413a"/><path d="M34 30h25A25 25 0 0034 5z" fill="#2f7df6"/><path d="M30 34H5a25 25 0 0025 25z" fill="#ffd02e"/><path d="M34 34h25a25 25 0 01-25 25z" fill="#27c469"/><circle cx="32" cy="32" r="8" fill="#1b1d2a"/>' },
  draw: { name: 'ציור וניחוש', pad: 'draw', how: 'אחד מצייר בטלפון וכל השאר כותבים ניחושים. מי שמנחש מהר מקבל יותר.',
    svg: '<rect x="5" y="10" width="46" height="40" rx="5" fill="#fff"/><path d="M12 40c6-16 10-16 14-6s8 4 12-10" fill="none" stroke="#2f7df6" stroke-width="4" stroke-linecap="round"/><path d="M34 46L54 18l7 5-20 28-9 4z" fill="#ffd23f" stroke="#1b1d2a" stroke-width="2.5" stroke-linejoin="round"/>' }
};
const MODE_IDS = Object.keys(MODES);
const POINTS = [10, 8, 6, 5, 4, 3, 2, 1];

const iconSvg = id => ITEMS[id]
  ? `<svg viewBox="0 0 64 64" aria-hidden="true">${ITEMS[id].svg}</svg>` : '';

const $ = id => document.getElementById(id);
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const lerp = (a, b, t) => a + (b - a) * t;
const rand = (a, b) => a + Math.random() * (b - a);
const TAU = Math.PI * 2;
const wrapAngle = a => { a = (a + Math.PI) % TAU; return (a < 0 ? a + TAU : a) - Math.PI; };
const cleanName = s => String(s ?? '').replace(/[\u0000-\u001f\u007f\u200e\u200f\u202a-\u202e\u2066-\u2069]/g, '').trim().slice(0, 12);

// Storage can throw in private mode; the game must still work without it.
const store = kind => ({
  get(k) { try { return window[kind].getItem(k); } catch { return null; } },
  set(k, v) { try { window[kind].setItem(k, v); } catch { /* ignore */ } }
});
const localStore = store('localStorage');
const tabStore = store('sessionStorage');

const loadScript = src => new Promise((ok, fail) => {
  const s = document.createElement('script');
  s.src = src;
  s.onload = ok;
  s.onerror = () => fail(new Error('script failed: ' + src));
  document.head.appendChild(s);
});

function keepAwake() {
  const request = () => {
    if (document.visibilityState === 'visible') navigator.wakeLock?.request('screen').catch(() => {});
  };
  document.addEventListener('visibilitychange', request);
  request();
}

/* ===================== 3. NET ============================================= */
/* Database layout (every line is one small document):
     rooms/CODE/host          { online }
     rooms/CODE/state         { phase, mode, teams, level, bots, host, vote, ... }
     rooms/CODE/players/PID   { name, color, kart, char, online }
     rooms/CODE/inputs/PID    { steer, drift, brake, gas, useItem }   phone -> TV
                              or { tap, at, hold, ax, ay } in games without driving
     rooms/CODE/cmds/PID-N    { act, v }   menu taps, removed once handled   phone -> TV
     rooms/CODE/faces/PID     selfie, removed the moment the TV has it   phone -> TV
     rooms/CODE/ink/N         piece of a drawn line, removed every round  phone -> TV
     rooms/CODE/fb/PID        { item, rank, lap, ev, n, ... }         TV -> phone  */

const isFirebaseConfigured = () =>
  !!firebaseConfig.databaseURL && !JSON.stringify(firebaseConfig).includes('YOUR_');

class FirebaseNet {
  static async create() {
    await loadScript(FIREBASE_SDK + 'firebase-app-compat.js');
    await loadScript(FIREBASE_SDK + 'firebase-database-compat.js');
    if (!window.firebase.apps.length) window.firebase.initializeApp(firebaseConfig);
    return new FirebaseNet(window.firebase.database());
  }
  constructor(db) {
    this.db = db;
    this.local = false;
    this.connected = false;
    this.onError = () => {};
    this.connListeners = [];
    this.offset = 0;
    db.ref('.info/serverTimeOffset').on('value', s => { this.offset = Number(s.val()) || 0; });
    db.ref('.info/connected').on('value', s => {
      this.connected = s.val() === true;
      this.connListeners.forEach(f => f(this.connected));
    });
  }
  now() { return Date.now() + this.offset; } // the same clock on every device
  onConnection(cb) { this.connListeners.push(cb); cb(this.connected); }
  set(path, v) { return this.db.ref(path).set(v).catch(e => this.onError(e)); }
  remove(path) { return this.db.ref(path).remove().catch(e => this.onError(e)); }
  tidy(path) { this.db.ref(path).onDisconnect().remove().catch(e => this.onError(e)); } // the server deletes it if we vanish
  get(path) { return this.db.ref(path).get().then(s => s.val()); }
  watch(path, cb) {
    const ref = this.db.ref(path);
    const fn = s => cb(s.val());
    ref.on('value', fn, e => this.onError(e));
    return () => ref.off('value', fn);
  }
  watchChildren(path, cb) {
    const ref = this.db.ref(path);
    const err = e => this.onError(e);
    ref.on('child_added', s => cb(s.key, s.val()), err);
    ref.on('child_changed', s => cb(s.key, s.val()), err);
    ref.on('child_removed', s => cb(s.key, null), err);
  }
  /* Keeps `path` equal to makeDoc() while connected; the server flips `online`
     to false when the socket dies. A late server timeout of an OLD socket can
     mark us offline after we already reconnected, so we also self-heal. */
  presence(path, makeDoc) {
    let active = true;
    const write = () => {
      if (!active || !this.connected) return;
      this.db.ref(path + '/online').onDisconnect().set(false).catch(e => this.onError(e));
      this.set(path, makeDoc());
    };
    this.onConnection(c => c && write());
    const unwatch = this.watch(path, v => { if (!v || v.online !== true) write(); });
    return () => {
      active = false;
      unwatch();
      this.db.ref(path + '/online').onDisconnect().cancel().catch(() => {});
      return this.remove(path);
    };
  }
}

/* Used while firebaseConfig is still the placeholder: tabs of the SAME browser
   talk through localStorage, so the full phone flow can be tried on one PC. */
class LocalNet {
  constructor() {
    this.local = true;
    this.connected = true;
    this.onError = () => {};
    this.prefix = 'kartparty:';
    this.subs = [];
    window.addEventListener('storage', e => {
      if (!e.key || !e.key.startsWith(this.prefix)) return;
      this.notify(e.key.slice(this.prefix.length), e.newValue ? JSON.parse(e.newValue) : null);
    });
  }
  notify(path, v) { this.subs.slice().forEach(s => s(path, v)); }
  now() { return Date.now(); }
  tidy() {}
  onConnection(cb) { cb(true); }
  async set(path, v) {
    localStorage.setItem(this.prefix + path, JSON.stringify(v));
    this.notify(path, v);
  }
  async remove(path) {
    for (const k of Object.keys(localStorage)) {
      const p = k.slice(this.prefix.length);
      if (k.startsWith(this.prefix) && (p === path || p.startsWith(path + '/'))) {
        localStorage.removeItem(k);
        this.notify(p, null);
      }
    }
  }
  read(path) { return JSON.parse(localStorage.getItem(this.prefix + path) || 'null'); }
  async get(path) { return this.read(path); }
  watch(path, cb) {
    const fn = (p, v) => { if (p === path) cb(v); };
    this.subs.push(fn);
    cb(this.read(path));
    return () => { this.subs = this.subs.filter(s => s !== fn); };
  }
  watchChildren(path, cb) {
    const base = path + '/';
    this.subs.push((p, v) => { if (p.startsWith(base)) cb(p.slice(base.length), v); });
    for (const k of Object.keys(localStorage)) {
      if (k.startsWith(this.prefix + base)) {
        const p = k.slice(this.prefix.length);
        cb(p.slice(base.length), this.read(p));
      }
    }
  }
  presence(path, makeDoc) {
    const off = () => this.set(path, { ...makeDoc(), online: false });
    const on = () => this.set(path, makeDoc());
    window.addEventListener('pagehide', off);
    window.addEventListener('pageshow', on);
    on();
    return () => {
      window.removeEventListener('pagehide', off);
      window.removeEventListener('pageshow', on);
      return this.remove(path);
    };
  }
}

const createNet = () => (isFirebaseConfigured() ? FirebaseNet.create() : Promise.resolve(new LocalNet()));

/* ===================== 4. SFX ============================================= */
class Sfx {
  constructor() { this.ctx = null; this.muted = false; this.hum = null; }

  // Must be called from a user gesture at least once (browser autoplay rules).
  unlock() {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    if (!this.ctx) {
      this.ctx = new AC();
      this.master = this.ctx.createGain();
      this.master.gain.value = this.muted ? 0 : 0.6;
      const comp = this.ctx.createDynamicsCompressor();
      this.master.connect(comp).connect(this.ctx.destination);
      const len = this.ctx.sampleRate;
      this.noiseBuf = this.ctx.createBuffer(1, len, len);
      const d = this.noiseBuf.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    }
    if (this.ctx.state === 'suspended') this.ctx.resume();
  }
  setMuted(m) {
    this.muted = m;
    if (this.ctx) this.master.gain.setTargetAtTime(m ? 0 : 0.6, this.ctx.currentTime, 0.02);
  }
  tone(freq, dur, { type = 'square', vol = 0.18, to = freq, delay = 0 } = {}) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime + delay;
    const o = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, t);
    o.frequency.exponentialRampToValueAtTime(Math.max(20, to), t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(this.master);
    o.start(t);
    o.stop(t + dur + 0.03);
  }
  noise(dur, { from = 1200, to = from, vol = 0.25, q = 1 } = {}) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const s = this.ctx.createBufferSource();
    s.buffer = this.noiseBuf;
    s.loop = true;
    const f = this.ctx.createBiquadFilter();
    f.type = 'bandpass';
    f.Q.value = q;
    f.frequency.setValueAtTime(from, t);
    f.frequency.exponentialRampToValueAtTime(to, t + dur);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f).connect(g).connect(this.master);
    s.start(t);
    s.stop(t + dur);
  }
  startHum() {
    if (!this.ctx || this.hum) return;
    const c = this.ctx;
    const g = c.createGain();
    g.gain.value = 0;
    const lp = c.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 400;
    const a = c.createOscillator(), b = c.createOscillator();
    a.type = 'sawtooth';
    b.type = 'square';
    a.connect(lp);
    b.connect(lp);
    lp.connect(g).connect(this.master);
    a.start();
    b.start();
    const s = c.createBufferSource();
    s.buffer = this.noiseBuf;
    s.loop = true;
    const f = c.createBiquadFilter();
    f.type = 'bandpass';
    f.Q.value = 5;
    f.frequency.value = 2600;
    const dg = c.createGain();
    dg.gain.value = 0;
    s.connect(f).connect(dg).connect(this.master);
    s.start();
    this.hum = { a, b, s, g, lp, dg, f };
  }
  setHum(speed, driftLevel) { // speed 0..1.4, driftLevel 0 (none) .. 3
    if (!this.hum) return;
    const t = this.ctx.currentTime, h = this.hum;
    const f = 46 + speed * 95;
    h.a.frequency.setTargetAtTime(f, t, 0.06);
    h.b.frequency.setTargetAtTime(f * 0.503, t, 0.06);
    h.lp.frequency.setTargetAtTime(260 + speed * 700, t, 0.08);
    h.g.gain.setTargetAtTime(0.07 + speed * 0.05, t, 0.08);
    h.dg.gain.setTargetAtTime(driftLevel ? 0.1 + driftLevel * 0.04 : 0, t, 0.03);
    h.f.frequency.setTargetAtTime(2000 + driftLevel * 900, t, 0.05);
  }
  stopHum() {
    if (!this.hum) return;
    const h = this.hum, t = this.ctx.currentTime;
    h.g.gain.setTargetAtTime(0, t, 0.1);
    h.dg.gain.setTargetAtTime(0, t, 0.05);
    [h.a, h.b, h.s].forEach(n => n.stop(t + 0.6));
    this.hum = null;
  }
  play(name) {
    switch (name) {
      case 'beep': this.tone(440, 0.22, { vol: 0.25 }); break;
      case 'go': this.tone(880, 0.6, { vol: 0.3 }); this.tone(1320, 0.6, { vol: 0.12 }); break;
      case 'join': this.tone(520, 0.1); this.tone(780, 0.16, { delay: 0.09 }); break;
      case 'pickup': [660, 880, 1100, 1320].forEach((f, i) => this.tone(f, 0.09, { type: 'triangle', vol: 0.22, delay: i * 0.06 })); break;
      case 'item': this.tone(1047, 0.1, { vol: 0.14 }); this.tone(1568, 0.2, { vol: 0.14, delay: 0.09 }); break;
      case 'boost': this.noise(0.55, { from: 500, to: 3500, vol: 0.4 }); this.tone(180, 0.5, { type: 'sawtooth', vol: 0.16, to: 620 }); break;
      case 'shell': this.tone(900, 0.22, { vol: 0.2, to: 240 }); this.noise(0.15, { from: 2500, to: 700 }); break;
      case 'drop': this.tone(500, 0.2, { type: 'sine', vol: 0.3, to: 170 }); break;
      case 'bounce': this.tone(700, 0.07, { type: 'triangle', vol: 0.2, to: 500 }); break;
      case 'bump': this.tone(130, 0.12, { type: 'triangle', vol: 0.35, to: 65 }); this.noise(0.07, { from: 700, vol: 0.2 }); break;
      case 'hit': this.noise(0.4, { from: 1800, to: 200, vol: 0.5 }); this.tone(640, 0.7, { type: 'sawtooth', vol: 0.18, to: 90 }); break;
      case 'lightning': this.noise(0.9, { from: 5000, to: 120, vol: 0.6 }); this.tone(1600, 0.5, { type: 'sawtooth', vol: 0.16, to: 60 }); break;
      case 'star': [784, 988, 1175, 1568, 1175, 1568].forEach((f, i) => this.tone(f, 0.12, { vol: 0.13, delay: i * 0.08 })); break;
      case 'magnet': this.tone(120, 0.5, { type: 'sawtooth', vol: 0.16, to: 420 }); this.tone(240, 0.5, { vol: 0.12, to: 840 }); break;
      case 'ghost': this.tone(700, 0.7, { type: 'sine', vol: 0.25, to: 280 }); this.tone(1050, 0.6, { type: 'sine', vol: 0.12, to: 420, delay: 0.08 }); break;
      case 'react': this.tone(620, 0.07, { type: 'sine', vol: 0.16, to: 900 }); break;
      case 'shield': this.tone(330, 0.4, { type: 'triangle', vol: 0.3, to: 990 }); break;
      case 'block': this.tone(1400, 0.25, { type: 'triangle', vol: 0.3, to: 500 }); break;
      case 'ink': this.noise(0.35, { from: 500, to: 180, vol: 0.6, q: 2 }); break;
      case 'pop': this.noise(0.12, { from: 3000, to: 900, vol: 0.6 }); this.tone(900, 0.12, { vol: 0.2, to: 200 }); break;
      case 'out': [440, 349, 262].forEach((f, i) => this.tone(f, 0.22, { vol: 0.18, delay: i * 0.16 })); break;
      case 'n0': case 'n1': case 'n2': case 'n3': this.tone([392, 523, 659, 784][name[1]], 0.3, { type: 'triangle', vol: 0.4 }); break;
      case 'tick': this.tone(1250, 0.05, { vol: 0.2 }); break;
      case 'shot': this.noise(0.16, { from: 2600, to: 300, vol: 0.45 }); this.tone(320, 0.09, { type: 'triangle', vol: 0.2, to: 90 }); break;
      case 'boom': this.noise(0.9, { from: 900, to: 60, vol: 0.9 }); this.tone(120, 0.8, { type: 'sawtooth', vol: 0.3, to: 30 }); break;
      case 'whistle': this.tone(2300, 0.18, { type: 'triangle', vol: 0.2, to: 2100 }); this.tone(2300, 0.5, { type: 'triangle', vol: 0.2, to: 1900, delay: 0.24 }); break;
      case 'early': this.tone(160, 0.4, { type: 'sawtooth', vol: 0.18, to: 70 }); break;
      case 'lap': this.tone(784, 0.12); this.tone(1175, 0.22, { delay: 0.11 }); break;
      case 'finish': [523, 659, 784, 1047, 784, 1047].forEach((f, i) => this.tone(f, 0.2, { vol: 0.2, delay: i * 0.12 })); break;
    }
  }
}

/* Generated chip-tune loop. speed(true) is the last-lap version: faster and higher. */
class Music {
  constructor(sfx) { this.sfx = sfx; this.on = true; this.timer = null; this.fast = false; this.hushed = this.ducked = false; }
  start(theme) {
    this.stop();
    const c = this.sfx.ctx;
    if (!c) return;
    if (!this.bus) { this.bus = c.createGain(); this.bus.connect(this.sfx.master); }
    this.hushed = false;
    this.level();
    this.root = theme.root;
    this.minor = theme.root === 5 || theme.root === 3 || theme.root === 2;
    this.fast = false;
    this.step = 0;
    this.next = c.currentTime + 0.1;
    this.timer = setInterval(() => this.pump(), 30);
  }
  stop() { clearInterval(this.timer); this.timer = null; }
  speed(fast) { this.fast = fast; }
  setOn(on) {
    this.on = on;
    this.level();
  }
  hush(on) { this.hushed = on; this.level(); } // musical chairs
  duck(on) { this.ducked = on; this.level(); } // while the announcer speaks
  level() {
    if (this.bus) this.bus.gain.setTargetAtTime(!this.on || this.hushed ? 0 : this.ducked ? 0.17 : 0.5, this.sfx.ctx.currentTime, 0.02);
  }
  pump() {
    const c = this.sfx.ctx;
    if (this.next < c.currentTime) this.next = c.currentTime + 0.02;
    while (this.next < c.currentTime + 0.16) {
      this.tick(this.step++, this.next);
      this.next += 15 / (this.fast ? 172 : 134);
    }
  }
  note(semi, t, dur, type, vol) {
    const c = this.sfx.ctx, o = c.createOscillator(), g = c.createGain();
    o.type = type;
    o.frequency.value = 110 * 2 ** ((semi + this.root + (this.fast ? 2 : 0)) / 12);
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(this.bus);
    o.start(t);
    o.stop(t + dur + 0.02);
  }
  drum(t, freq, dur, vol) {
    const c = this.sfx.ctx, s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
    s.buffer = this.sfx.noiseBuf;
    f.type = 'bandpass';
    f.frequency.value = freq;
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f).connect(g).connect(this.bus);
    s.start(t, Math.random() * 0.5);
    s.stop(t + dur);
  }
  tick(i, t) {
    const chords = this.minor ? [0, -4, 3, -2] : [0, 7, 9, 5];
    const bar = Math.floor(i / 16) % 8, p = i % 16, chord = chords[bar % 4];
    const minorChord = this.minor ? bar % 4 === 0 : bar % 4 === 2;
    const tones = [0, minorChord ? 3 : 4, 7, 12];
    if (p % 4 === 0 || p === 6 || p === 14) this.note(chord - 12 + (p === 14 ? 7 : 0), t, 0.2, 'triangle', 0.34);
    if (p % 2 === 0) this.note(chord + 12 + tones[(p / 2 + bar) % 4], t, 0.13, 'square', 0.055);
    // Lead line enters on the second half of the loop.
    const lead = [3, null, 2, 3, null, 1, null, 2, 3, null, null, 2, 1, null, 0, null][p];
    if (bar >= 4 && lead !== null) this.note(chord + 24 + tones[lead], t, 0.18, 'square', 0.06);
    if (p % 8 === 0) this.note(-22, t, 0.12, 'sine', 0.6);
    if (p % 8 === 4) this.drum(t, 1700, 0.13, 0.35);
    if (p % 2 === 0) this.drum(t, 7500, 0.04, p % 4 === 2 ? 0.2 : 0.1);
  }
}

/* ===================== 5. TRACKS ========================================== */
const WORLD_W = 3600, WORLD_H = 2440;
const ROAD = 105;   // half width of the asphalt
const WALL = 168;   // distance from the centre line to the tyre wall
const KART_R = 22;

/* Look and feel of every location. `grip` and `offroad` also change the driving. */
const THEMES = {
  meadow: {
    ground: '#4fae4b', verge: '#6cc257', road: '#4a4d63', road2: '#52556d', line: 'rgba(255,255,255,.4)',
    wall: ['#f7f3e8', '#2f7df6'], kerb: ['#fff', '#e8362f'], dots: ['#3f9a3e', '#3f9a3e', '#6cc65e', '#fff3b0', '#ffb3d1'],
    water: ['#e8d591', '#2f9fd8', '#4db9ea'], decor: 'trees', dust: 'rgba(120,96,60,.55)', grip: 1, offroad: 0.5, root: 0
  },
  desert: {
    ground: '#dba55c', verge: '#ebc682', road: '#6a5854', road2: '#75625d', line: 'rgba(255,240,210,.45)',
    wall: ['#fff3d6', '#c2501f'], kerb: ['#fff3d6', '#d9542b'], dots: ['#c98f47', '#c98f47', '#eec27f', '#b87f3d', '#f3d79c'],
    water: ['#7fae4c', '#1f9fae', '#45c3cc'], decor: 'desert', dust: 'rgba(225,180,110,.7)', grip: 0.92, offroad: 0.42, root: 5
  },
  snow: {
    ground: '#dce8f4', verge: '#f4f9fe', road: '#7488ab', road2: '#8095b8', line: 'rgba(255,255,255,.6)',
    wall: ['#ffffff', '#1c6dd0'], kerb: ['#fff', '#d8324a'], dots: ['#c9d9ea', '#c9d9ea', '#ffffff', '#b9cfe6', '#ffffff'],
    water: ['#ffffff', '#8fc9ea', '#b9e2f6'], decor: 'snow', dust: 'rgba(255,255,255,.85)', grip: 0.55, offroad: 0.5, root: 7
  },
  city: {
    ground: '#1a1d3a', verge: '#30355f', road: '#30334b', road2: '#383c57', line: 'rgba(255,210,63,.6)',
    wall: ['#ff3fa4', '#27d8ff'], kerb: ['#ffd23f', '#16182a'], dots: ['#232750', '#232750', '#2a2f5e', '#ffd23f', '#27d8ff'],
    water: null, decor: 'city', dust: 'rgba(140,150,210,.5)', grip: 1.05, offroad: 0.55, root: 3
  },
  volcano: {
    ground: '#3b2a30', verge: '#5b4140', road: '#4b4650', road2: '#55505b', line: 'rgba(255,190,110,.5)',
    wall: ['#ffb13d', '#8f2415'], kerb: ['#ffd9a0', '#d9421f'], dots: ['#2c1f25', '#2c1f25', '#523a3f', '#ff7a2b', '#6a4a48'],
    water: ['#1f1418', '#ff5a1f', '#ffc33d'], decor: 'volcano', dust: 'rgba(90,70,70,.7)', grip: 0.95, offroad: 0.45, root: 2
  },
  beach: {
    ground: '#f0d596', verge: '#f8e6b8', road: '#7b6f78', road2: '#877a83', line: 'rgba(255,255,255,.55)',
    wall: ['#ffffff', '#ff6f61'], kerb: ['#fff', '#1fb5c9'], dots: ['#e0c07a', '#e0c07a', '#fff3cf', '#ffb3a8', '#d9b56a'],
    water: ['#ffffff', '#2fb7d6', '#5fd3e6'], decor: 'beach', dust: 'rgba(240,215,160,.8)', grip: 0.95, offroad: 0.42, root: 4
  },
  cosmos: {
    ground: '#0d0e26', verge: '#2b2560', road: '#3a3570', road2: '#443e80', line: 'rgba(120,240,255,.6)',
    wall: ['#7cf5ff', '#b04dff'], kerb: ['#ff5fd2', '#201a4d'], dots: ['#ffffff', '#ffffff', '#5c66b8', '#ffd23f', '#2a2f5e'],
    water: null, decor: 'planets', dust: 'rgba(150,140,255,.6)', grip: 0.75, offroad: 0.55, root: 6
  },
  arena: {
    ground: '#6b3fa0', verge: '#3e4266', road: '#474b70', road2: '#4f5479', line: 'rgba(255,255,255,.16)',
    wall: ['#ffd23f', '#e8362f'], kerb: ['#ffd23f', '#e8362f'], dots: ['#7a4bb3', '#7a4bb3', '#5b338c', '#ffd23f', '#ff74b8'],
    water: null, decor: 'crowd', dust: 'rgba(255,255,255,.4)', grip: 1, offroad: 1, root: 2
  }
};

/* Closed Catmull-Rom loops; the first point is the start/finish line. */
const TRACKS = [
  {
    id: 'meadow', name: 'אחו ירוק', theme: 'meadow', slicks: [[0.17, 45], [0.385, -48], [0.565, 42], [0.79, -35]],
    points: [
      [1500, 2060], [2100, 2060], [2700, 2050], [3180, 1920], [3360, 1540], [3230, 1150],
      [3310, 760], [3060, 440], [2620, 420], [2370, 730], [2450, 1130], [2280, 1500],
      [1880, 1540], [1640, 1220], [1640, 780], [1390, 460], [900, 400], [400, 940], [650, 1130],
      [930, 1250], [920, 1520], [560, 1590], [330, 1760], [440, 2010], [760, 2060], [1100, 2060]
    ]
  },
  {
    id: 'desert', name: 'דיונות', theme: 'desert', slicks: [[0.2, -45], [0.43, 45], [0.68, -40]],
    points: [
      [1700, 2090], [2400, 2090], [3000, 2030], [3330, 1720], [3180, 1340], [2720, 1240], [2480, 960],
      [2780, 700], [3170, 610], [3130, 310], [2600, 270], [2050, 420], [1800, 800], [1620, 1230],
      [1200, 1380], [900, 1130], [1000, 720], [800, 380], [440, 440], [300, 900], [330, 1500], [560, 1950], [1100, 2090]
    ]
  },
  {
    id: 'snow', name: 'פסגה קפואה', theme: 'snow', slicks: [[0.3, 40], [0.62, -40]],
    points: [
      [1500, 2100], [2200, 2100], [2850, 2080], [3280, 1830], [3200, 1450], [2700, 1330], [2100, 1430],
      [1720, 1180], [1950, 860], [2500, 860], [3070, 830], [3320, 540], [2960, 290], [2300, 320], [1600, 330],
      [1180, 620], [1200, 1080], [980, 1420], [560, 1330], [300, 1620], [480, 1990], [900, 2100]
    ]
  },
  {
    id: 'city', name: 'לילה בעיר', theme: 'city', slicks: [[0.24, 42], [0.5, -42], [0.74, 40]],
    points: [
      [1500, 2100], [2300, 2100], [3050, 2080], [3330, 1850], [3330, 1250], [3330, 640], [3020, 370], [2700, 640],
      [2690, 1180], [2350, 1500], [2010, 1180], [2000, 640], [1660, 360], [1320, 640], [1310, 1180], [1010, 1480],
      [560, 1540], [320, 1800], [540, 2070], [1000, 2100]
    ]
  },
  { // lava bombs fall on the road
    id: 'volcano', name: 'הר געש', theme: 'volcano', gimmick: 'lava', slicks: [[0.36, -42]],
    points: [
      [1500, 2080], [2150, 2080], [2780, 2070], [3240, 1880], [3340, 1430], [3300, 900], [3060, 480], [2620, 330], [2230, 560],
      [2190, 980], [2480, 1290], [2440, 1640], [2050, 1720], [1650, 1600], [1560, 1180], [1620, 760], [1330, 430], [860, 330],
      [420, 520], [300, 940], [560, 1250], [960, 1360], [960, 1660], [560, 1650], [290, 1850], [480, 2080], [980, 2080]
    ]
  },
  { // crabs walk across the road
    id: 'beach', name: 'חוף הסרטנים', theme: 'beach', gimmick: 'crabs', slicks: [[0.6, 44]],
    points: [
      [1500, 2100], [2200, 2100], [2900, 2090], [3300, 1850], [3260, 1450], [2850, 1290], [2420, 1400], [2020, 1560], [1640, 1390],
      [1700, 1010], [2110, 860], [2600, 900], [3080, 820], [3330, 540], [3040, 270], [2500, 300], [1950, 390], [1400, 300], [860, 280],
      [400, 470], [330, 900], [700, 1110], [1120, 1190], [1180, 1560], [800, 1680], [380, 1660], [260, 1920], [520, 2100], [1000, 2100]
    ]
  },
  { // black holes pull karts sideways
    id: 'cosmos', name: 'מסלול החלל', theme: 'cosmos', gimmick: 'wells', slicks: [],
    points: [
      [1500, 2100], [2200, 2100], [2850, 2090], [3290, 1870], [3320, 1440], [2960, 1200], [2500, 1290], [2220, 1590], [1830, 1640],
      [1560, 1370], [1700, 1010], [2100, 850], [2620, 800], [3110, 740], [3300, 430], [2920, 250], [2350, 330], [1800, 440], [1300, 300],
      [760, 270], [340, 480], [310, 980], [320, 1500], [480, 1880], [640, 2060], [1000, 2100]
    ]
  }
];

function buildTrack(def) {
  const P = def.points, n = P.length, raw = [];
  for (let i = 0; i < n; i++) {
    const p0 = P[(i + n - 1) % n], p1 = P[i], p2 = P[(i + 1) % n], p3 = P[(i + 2) % n];
    for (let j = 0; j < 60; j++) {
      const t = j / 60, t2 = t * t, t3 = t2 * t;
      const f = k => 0.5 * (2 * p1[k] + (p2[k] - p0[k]) * t + (2 * p0[k] - 5 * p1[k] + 4 * p2[k] - p3[k]) * t2 + (3 * p1[k] - p0[k] - 3 * p2[k] + p3[k]) * t3);
      raw.push([f(0), f(1)]);
    }
  }
  // Re-sample at equal arc length (about 10 units apart).
  const cum = [0];
  for (let i = 0; i < raw.length; i++) {
    const a = raw[i], b = raw[(i + 1) % raw.length];
    cum.push(cum[i] + Math.hypot(b[0] - a[0], b[1] - a[1]));
  }
  const length = cum[raw.length];
  const N = Math.round(length / 10), ds = length / N;
  const pts = [];
  for (let i = 0, k = 0; i < N; i++) {
    const s = i * ds;
    while (cum[k + 1] < s) k++;
    const a = raw[k], b = raw[(k + 1) % raw.length], t = (s - cum[k]) / (cum[k + 1] - cum[k]);
    pts.push({ x: lerp(a[0], b[0], t), y: lerp(a[1], b[1], t), tx: 0, ty: 0 });
  }
  for (let i = 0; i < N; i++) {
    const a = pts[(i + N - 1) % N], b = pts[(i + 1) % N], l = Math.hypot(b.x - a.x, b.y - a.y);
    pts[i].tx = (b.x - a.x) / l;
    pts[i].ty = (b.y - a.y) / l;
  }
  const track = {
    id: def.id, name: def.name, theme: THEMES[def.theme], gimmick: def.gimmick, pts, N, ds, length,
    at(i) { return pts[((i % N) + N) % N]; },
    // Nearest centre-line sample; `hint` limits the search to the neighbourhood.
    nearest(x, y, hint) {
      let best = 0, bd = Infinity;
      const from = hint == null ? 0 : hint - 25, to = hint == null ? N - 1 : hint + 25;
      for (let i = from; i <= to; i++) {
        const p = this.at(i), d = (p.x - x) ** 2 + (p.y - y) ** 2;
        if (d < bd) { bd = d; best = i; }
      }
      return ((best % N) + N) % N;
    },
    // idx -> arc position `s`, signed lateral offset `lat` (+ = right of travel)
    locate(x, y, hint) {
      const idx = this.nearest(x, y, hint), p = pts[idx], rx = x - p.x, ry = y - p.y;
      return { idx, s: idx * ds + rx * p.tx + ry * p.ty, lat: -rx * p.ty + ry * p.tx };
    },
    place(s, lat) {
      const f = s / ds, i = Math.floor(f), a = this.at(i), b = this.at(i + 1), t = f - i;
      return {
        x: lerp(a.x, b.x, t) - a.ty * lat,
        y: lerp(a.y, b.y, t) + a.tx * lat,
        a: Math.atan2(a.ty, a.tx),
        idx: ((i % N) + N) % N
      };
    }
  };
  // Pads and boxes belong on straight pieces: slide each one to the straightest
  // spot near its nominal position.
  const straight = f => {
    let best = f, low = Infinity;
    for (let d = -0.03; d <= 0.0301; d += 0.005) {
      const i = Math.round((f + d) * N), a = track.at(i - 9), b = track.at(i + 9);
      const bend = Math.abs(wrapAngle(Math.atan2(b.ty, b.tx) - Math.atan2(a.ty, a.tx))) + Math.abs(d) * 2;
      if (bend < low) { low = bend; best = f + d; }
    }
    return best * length;
  };
  track.pads = [[0.075, -45], [0.265, 40], [0.45, 0], [0.655, -40], [0.93, 45]].map(([f, lat]) => track.place(straight(f), lat));
  track.slicks = def.slicks.map(([f, lat]) => ({ ...track.place(f * length, lat), r: 30 }));
  track.boxes = [0.13, 0.34, 0.54, 0.73, 0.87].flatMap(f => {
    const s = straight(f);
    return [-66, -22, 22, 66].map(lat => track.place(s, lat));
  });
  return track;
}

/* Battle arena: a rounded rectangle with round tyre stacks to hide behind. */
function buildArena(over = {}) {
  const arena = {
    x0: 620, y0: 360, x1: 2980, y1: 2080, r: 260,
    blocks: [[1800, 1220, 130], [1180, 860, 85], [2420, 860, 85], [1180, 1580, 85], [2420, 1580, 85], [1800, 660, 60], [1800, 1780, 60]]
      .map(([x, y, r]) => ({ x, y, r })),
    ...over
  };
  const spots = [[900, 1220], [2700, 1220], [1500, 560], [2100, 560], [1500, 1880], [2100, 1880], [1480, 1220], [2120, 1220], [900, 700], [2700, 1740], [2700, 700], [900, 1740]];
  return {
    id: 'arena', name: 'זירת קרב', theme: THEMES.arena, arena,
    pads: [[1480, 900, 0], [2120, 1540, Math.PI], [820, 1480, -Math.PI / 2], [2780, 960, Math.PI / 2]].map(([x, y, a]) => ({ x, y, a })),
    slicks: [[2130, 880], [1470, 1560]].map(([x, y]) => ({ x, y, a: 0.4, r: 30 })),
    boxes: spots.map(([x, y]) => ({ x, y })),
    start(i, n) {
      const t = (i / n) * TAU + 0.35, x = 1800 + Math.cos(t) * (arena.x1 - arena.x0) * 0.428, y = 1220 + Math.sin(t) * (arena.y1 - arena.y0) * 0.4;
      return { x, y, a: Math.atan2(1220 - y, 1800 - x), idx: 0 };
    },
    // Outward normal and depth when a circle touches the wall or a tyre stack.
    contact(x, y, r) {
      for (const b of arena.blocks) {
        const dx = b.x - x, dy = b.y - y, d = Math.hypot(dx, dy) || 1;
        if (d < b.r + r) return { nx: dx / d, ny: dy / d, over: b.r + r - d };
      }
      const cx = clamp(x, arena.x0 + arena.r, arena.x1 - arena.r), cy = clamp(y, arena.y0 + arena.r, arena.y1 - arena.r);
      const dx = x - cx, dy = y - cy, d = Math.hypot(dx, dy);
      return d > arena.r - r ? { nx: dx / d, ny: dy / d, over: d - (arena.r - r) } : null;
    }
  };
}

/* ===================== 6. RACE (authoritative simulation) ================= */
const PHY = {
  maxSpeed: 400, accel: 380, brake: 900, reverse: 150,
  turn: 2.75, grip: 9, driftGrip: 3.2, boostMul: 1.42,
  driftMin: 170, miniTurbo: [0.65, 1.4], miniTurboTime: [0.65, 1.25]
};
const BATTLE_TIME = 150, BALLOONS = 3;
// Computer drivers: speed range, seconds before using an item, perfect-start chance.
const LEVELS = [
  { name: 'קל', perf: [0.76, 0.85], use: [4, 8], start: 0.05 },
  { name: 'בינוני', perf: [0.9, 0.985], use: [1.8, 4], start: 0.3 },
  { name: 'קשה', perf: [1.0, 1.05], use: [0.7, 1.8], start: 0.7 }
];

class Race {
  /* entrants: [{ id, name, color, kart, char, team, bot, phone }]
     onEvent(type, kart, data) */
  constructor(track, entrants, { onEvent = () => {}, demo = false, teams = false, level = 1, twist = null } = {}) {
    this.track = track;
    this.battle = !!track.arena; // free driving in an arena, no laps
    this.lives = this.battle;    // hits cost balloons
    this.twist = twist;          // surprise from the wheel
    this.size = twist === 'giant' ? 1.6 : twist === 'tiny' ? 0.62 : 1;
    this.pace = twist === 'tiny' ? 1.18 : 1;
    this.slip = twist === 'ice' ? 0.4 : 1;
    this.mirror = twist === 'mirror';
    this.dark = twist === 'dark';
    this.shove = 1;              // how hard karts bounce off each other
    this.teams = teams;
    this.level = LEVELS[level];
    this.emit = onEvent;
    this.demo = demo;
    this.time = 0;
    this.phase = demo ? 'race' : 'countdown';
    this.countdown = 3.6;
    this.lastCount = 4;
    this.finishers = 0;
    this.deadline = this.battle ? BATTLE_TIME : Infinity;
    this.endAt = Infinity;
    this.lightningAt = -99;
    this.shells = [];
    this.hazards = [];
    this.boxes = track.boxes.map(b => ({ x: b.x, y: b.y, wait: 0, born: -1 }));
    // What makes the track special: crabs, black holes or lava bombs, all { x, y, r }.
    this.perils = track.gimmick === 'crabs' ? [0.2, 0.39, 0.585, 0.78, 0.9].map((f, i) => ({ s: f * track.length, t: i * 1.7, r: 25, x: 0, y: 0 }))
      : track.gimmick === 'wells' ? [[0.17, 62], [0.4, -62], [0.62, 62], [0.82, -62]].map(([f, lat]) => ({ ...track.place(f * track.length, lat), r: 24 })) : [];
    this.nextLava = 3;
    this.karts = entrants.map((e, i) => this.makeKart(e, i, entrants.length));
    this.updateRanks();
  }

  makeKart(e, i, n) {
    const s = this.battle ? 0 : this.demo
      ? (i / 6) * this.track.length * 0.5
      : -70 - Math.floor(i / 2) * 85 - (i % 2) * 30;
    const p = this.battle ? this.track.start(i, n) : this.track.place(s, i % 2 ? 48 : -48);
    return {
      id: e.id, name: e.name, color: e.color, kart: e.kart || 0, char: e.char || 0, hat: e.hat || 0, team: e.team ?? null,
      type: KARTS[e.kart || 0], bot: !!e.bot, phone: !!e.phone, offline: false,
      x: p.x, y: p.y, a: p.a, ox: p.x, oy: p.y, oa: p.a, vx: 0, vy: 0, vf: 0,
      idx: p.idx, s, lat: 0, prog: s, rank: i + 1, lap: 1, onGrass: false,
      lapAt: 0, lapClean: true, best: null,
      input: { steer: 0, drift: false, brake: false, gas: true }, use: false,
      steer: 0, drift: 0, charge: 0, boost: 0, spin: 0, spinDur: 1, safe: 0, padWait: 0,
      star: 0, shield: 0, shrink: 0, ink: 0, stall: 0, ghost: 0, magnet: 0, magTo: null, pulled: 0, tried: false, perfect: false,
      balloons: this.battle ? BALLOONS : 0, hits: 0, score: 0, out: 0,
      item: null, roll: 0, finished: 0, stuck: 0, wrong: 0, bumpWait: 0,
      botLat: rand(-50, 50), botWait: 0, botUse: 0, botGoal: null,
      perf: e.bot ? rand(...this.level.perf) * (this.mirror ? 0.93 : 1) : 1
    };
  }

  /* Hooks for the mini-games (minigames.js) */
  touch() {}               // two karts are in contact
  paceOf() { return 1; }   // extra speed factor
  // What stays visible in the dark
  lights() { return this.karts.filter(k => !k.out).map(k => ({ x: k.x, y: k.y, r: 260 })); }
  /* The audience: whoever is out throws bananas or gives a push. */
  get crowdOk() { return true; }
  crowd(act, k) {
    if (act === 'push') { this.boost(k, 0.9, 'turbo'); return; }
    let x = k.x + k.vx * 0.85, y = k.y + k.vy * 0.85;
    if (this.battle && this.track.contact(x, y, 24)) { x = k.x; y = k.y; }
    this.hazards.push({ type: 'banana', x, y, owner: null, thrown: true, drop: 0.8, age: 0, r: 17, rot: rand(-0.5, 0.5) });
  }
  /* What the TV and the phones show about this game */
  headline() {
    if (!this.battle) return `הקפה ${clamp(Math.max(...this.karts.map(k => k.lap)), 1, LAPS)} מתוך ${LAPS}`;
    const t = clamp(Math.ceil(this.phase === 'countdown' ? BATTLE_TIME : this.deadline - this.time), 0, BATTLE_TIME);
    return `${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}`;
  }
  subline() { return this.track.name; }
  boardText(k) { return this.battle ? (k.out ? 'בחוץ' : '●'.repeat(k.balloons)) : k.finished ? 'סיים' : `${clamp(k.lap, 1, LAPS)}/${LAPS}`; }
  podiumText(k) {
    if (this.battle) return k.out ? `החזיק ${fmtTime(k.out)}` : `בלונים: ${k.balloons}`;
    return k.finished ? fmtTime(k.finished) : 'לא סיים';
  }
  liveText() { return ''; }
  hurry() { return this.battle && this.phase === 'race' && this.deadline - this.time < 30; }

  isAuto(k) { return k.bot || k.offline || k.finished > 0; }
  sameTeam(a, b) { return this.teams && a.team !== null && a.team === b.team; }
  driftLevel(k) { return !k.drift ? 0 : k.charge > PHY.miniTurbo[1] ? 3 : k.charge > PHY.miniTurbo[0] ? 2 : 1; }

  /* The item button: around GO it is the start-boost button. */
  press(k) {
    if (k.item || this.demo || this.time > 0.6 && this.phase === 'race' || this.phase === 'over') { k.use = true; return; }
    if (k.tried || (this.phase === 'countdown' && this.countdown > 3)) return;
    k.tried = true;
    if (this.phase === 'countdown' && this.countdown > 0.15) {
      k.stall = 0.7;
      this.emit('early', k);
    } else if (this.phase === 'countdown') k.perfect = true;
    else this.boost(k, 1.1, 'start');
  }

  step(dt) {
    this.time += dt;
    for (const k of this.karts) { k.ox = k.x; k.oy = k.y; k.oa = k.a; }
    for (const s of this.shells) { s.ox = s.x; s.oy = s.y; }
    if (this.phase === 'countdown') {
      this.countdown -= dt;
      const c = Math.ceil(this.countdown);
      if (c < this.lastCount) {
        this.lastCount = c;
        if (c > 0) this.emit('count', null, c);
      }
      for (const k of this.karts) k.use = false;
      if (this.countdown > 0) return;
      this.phase = 'race';
      this.time = 0;
      this.emit('go');
      for (const k of this.karts) {
        if (k.perfect || (k.bot && Math.random() < this.level.start)) this.boost(k, k.bot ? 0.8 : 1.1, 'start');
      }
    }
    for (const k of this.karts) {
      if (k.out) continue;
      this.updateKart(k, dt);
      if (k.use) { k.use = false; this.useItem(k); }
    }
    this.collideKarts();
    for (const k of this.karts) if (!k.out) this.updatePosition(k, dt);
    this.updateRanks();
    this.updateBoxes(dt);
    this.updateShells(dt);
    this.updateHazards(dt);
    this.updatePerils(dt);
    if (this.phase === 'race' && !this.demo) this.checkEnd();
  }

  /* --- driving --- */
  updateKart(k, dt) {
    for (const t of ['boost', 'safe', 'padWait', 'bumpWait', 'star', 'shield', 'shrink', 'ink', 'stall', 'ghost', 'magnet', 'pulled']) k[t] = Math.max(0, k[t] - dt);
    if (k.offline) k.lapClean = false;
    if (k.roll > 0) {
      k.roll -= dt;
      if (k.roll <= 0) { k.roll = 0; k.item = this.rollItem(k); this.emit('item', k); }
    }
    if (k.magnet > 0) this.pull(k, dt);
    const inp = this.isAuto(k) ? this.think(k, dt) : k.input;

    if (k.spin > 0) {
      k.spin = Math.max(0, k.spin - dt);
      const f = Math.exp(-2.4 * dt);
      k.vx *= f;
      k.vy *= f;
      k.vf = k.vx * Math.cos(k.a) + k.vy * Math.sin(k.a);
      k.steer = 0;
      return;
    }

    // Ink hides a phone's screen; drivers without a phone get shaky steering.
    const wobble = k.ink > 0 && (!k.phone || this.isAuto(k)) ? Math.sin(this.time * 7 + k.color) * 0.75 : 0;
    k.steer += (clamp((this.mirror && !this.isAuto(k) ? -inp.steer : inp.steer) + wobble, -1, 1) - k.steer) * Math.min(1, dt * 14);
    let fx = Math.cos(k.a), fy = Math.sin(k.a);
    let vf = k.vx * fx + k.vy * fy, vl = -k.vx * fy + k.vy * fx;

    // Engine. Karts that trail far behind get up to 6% extra to keep it a party.
    const T = k.type, theme = this.track.theme;
    const boosting = k.boost > 0, slowed = k.onGrass && !boosting && !k.star && !k.ghost;
    const catchUp = this.battle ? 1 : 1 + 0.06 * clamp((this.leadProg - k.prog) / 2500, 0, 1);
    const max = PHY.maxSpeed * T.max * k.perf * catchUp * this.paceOf(k) * this.pace * (this.battle ? 0.86 : 1) * (boosting ? PHY.boostMul : 1) *
      (slowed ? theme.offroad : 1) * (k.star ? 1.17 : 1) * (k.shrink ? 0.68 : 1) * (k.stall ? 0.25 : 1) * (k.magnet ? 1.24 : 1) * (k.pulled ? 0.85 : 1);
    if (inp.brake) {
      vf = vf > 0 ? Math.max(0, vf - PHY.brake * dt) - 1 : Math.max(-PHY.reverse, vf - 350 * dt);
    } else if (inp.gas || boosting) {
      if (vf < max) vf = Math.min(max, vf + (boosting ? 1300 : PHY.accel * T.accel * (1 - 0.55 * Math.max(0, vf) / max)) * dt);
      else vf = Math.max(max, vf - (slowed ? 800 : 280) * dt);
    } else {
      vf -= Math.sign(vf) * Math.min(Math.abs(vf), 220 * dt);
    }

    // Drift: hold to charge, release for a mini-turbo.
    if (!k.drift && inp.drift && Math.abs(inp.steer) > 0.3 && vf > PHY.driftMin) {
      k.drift = Math.sign(inp.steer);
      k.charge = 0;
    } else if (k.drift) {
      if (!inp.drift || vf < PHY.driftMin * 0.7) {
        const lvl = this.driftLevel(k);
        k.drift = 0;
        if (!inp.drift && lvl > 1) this.boost(k, PHY.miniTurboTime[lvl - 2], 'drift');
      } else {
        k.charge += dt * T.charge * (k.steer * k.drift > 0.3 ? 1.15 : 0.8);
      }
    }

    // Steering. A little authority is kept at standstill so nobody gets stuck.
    const wx = vf * fx - vl * fy, wy = vf * fy + vl * fx;
    const authority = clamp(Math.abs(vf) / 130, 0.35, 1) * (vf < -5 ? -1 : 1);
    const rate = T.turn * (k.drift ? k.drift * (1.85 + 1.15 * k.steer * k.drift) : k.steer * PHY.turn * authority);
    k.a = wrapAngle(k.a + rate * dt);
    fx = Math.cos(k.a);
    fy = Math.sin(k.a);
    vf = wx * fx + wy * fy;
    vl = -wx * fy + wy * fx;
    // Tyres turn sideways motion into forward motion instead of just losing it.
    const before = Math.hypot(vf, vl);
    vl *= Math.exp(-(k.drift ? PHY.driftGrip : PHY.grip) * theme.grip * this.slip * dt);
    vf += (before - Math.hypot(vf, vl)) * (k.drift ? 0.97 : 0.9) * (vf < 0 ? -1 : 1);
    k.vf = vf;
    k.vx = vf * fx - vl * fy;
    k.vy = vf * fy + vl * fx;
  }

  /* Pushes a kart out of a wall. nx,ny point into the wall. */
  hitWall(k, nx, ny, over, dt) {
    k.x -= nx * over;
    k.y -= ny * over;
    const vn = k.vx * nx + k.vy * ny;
    if (vn > 0) {
      const keep = 1 - Math.min(0.3, vn / 1000);
      k.vx = (k.vx - nx * vn * 1.45) * keep;
      k.vy = (k.vy - ny * vn * 1.45) * keep;
      if (vn > 200) k.drift = 0;
      if (vn > 110 && k.bumpWait <= 0) { k.bumpWait = 0.3; this.emit('wall', k); }
    }
    // Nudge the nose along the wall, in whichever direction it is closer to.
    let diff = wrapAngle(Math.atan2(nx, -ny) - k.a);
    if (Math.abs(diff) > Math.PI / 2) diff = wrapAngle(diff + Math.PI);
    if (k.spin <= 0) k.a = wrapAngle(k.a + diff * Math.min(1, 3.5 * dt));
  }

  updatePosition(k, dt) {
    k.x += k.vx * dt;
    k.y += k.vy * dt;
    if (this.battle) {
      const c = this.track.contact(k.x, k.y, KART_R * this.size);
      if (c) this.hitWall(k, c.nx, c.ny, c.over, dt);
    } else this.followTrack(k, dt);

    if (k.padWait <= 0 && k.spin <= 0) {
      for (const pad of this.track.pads) {
        const dx = k.x - pad.x, dy = k.y - pad.y, c = Math.cos(pad.a), s = Math.sin(pad.a);
        if (Math.abs(dx * c + dy * s) < 50 && Math.abs(-dx * s + dy * c) < 46) {
          k.padWait = 0.8;
          this.boost(k, 0.85, 'pad');
        }
      }
    }
    const wantsToMove = this.isAuto(k) || (k.input.gas && !k.input.brake);
    k.stuck = wantsToMove && k.spin <= 0 && !k.stall && Math.hypot(k.vx, k.vy) < 30 ? k.stuck + dt : 0;
    if (k.stuck > 2.2) this.rescue(k);
  }

  followTrack(k, dt) {
    const loc = this.track.locate(k.x, k.y, k.idx);
    const p = this.track.pts[loc.idx], limit = WALL - KART_R * this.size;
    if (Math.abs(loc.lat) > limit) {
      const side = Math.sign(loc.lat);
      this.hitWall(k, -p.ty * side, p.tx * side, Math.abs(loc.lat) - limit, dt);
      loc.lat = limit * side;
    }
    // Progress is cumulative along the track: driving backwards over the line
    // subtracts, so laps cannot be farmed or skipped.
    const L = this.track.length;
    let d = loc.s - (((k.prog % L) + L) % L);
    if (d > L / 2) d -= L;
    if (d < -L / 2) d += L;
    k.prog += d;
    k.idx = loc.idx;
    k.s = loc.s;
    k.lat = loc.lat;
    k.onGrass = Math.abs(loc.lat) > ROAD + 4;
    const lap = Math.floor(k.prog / L) + 1;
    if (lap > k.lap && !k.finished) {
      const time = this.time - k.lapAt, clean = k.lapClean;
      k.lap = lap;
      k.lapAt = this.time;
      k.lapClean = true;
      if (!this.demo) {
        if (clean && (k.best === null || time < k.best)) k.best = time;
        if (lap > LAPS) this.finish(k);
        else this.emit('lap', k, lap);
      }
    }
    const facing = Math.cos(k.a) * p.tx + Math.sin(k.a) * p.ty;
    k.wrong = facing < -0.4 && k.vf > 40 ? k.wrong + dt : 0;
  }

  rescue(k) {
    let p;
    if (this.battle) {
      // Slide to open ground beside whatever is blocking, facing away from it.
      p = { x: k.x, y: k.y, a: Math.atan2(1220 - k.y, 1800 - k.x) + (Math.hypot(k.x - 1800, k.y - 1220) < 260 ? Math.PI : 0) };
      if (this.track.contact(p.x + Math.cos(p.a) * 60, p.y + Math.sin(p.a) * 60, KART_R)) p.a += Math.PI / 2;
    } else p = this.track.place(k.s, clamp(k.lat, -50, 50));
    Object.assign(k, { x: p.x, y: p.y, ox: p.x, oy: p.y, a: p.a, oa: p.a, vx: 0, vy: 0, stuck: 0, drift: 0, safe: 1.5 });
  }

  collideKarts() {
    const ks = this.karts.filter(k => !k.out), R = KART_R * 2 * this.size;
    for (let i = 0; i < ks.length; i++) {
      for (let j = i + 1; j < ks.length; j++) {
        const a = ks[i], b = ks[j];
        const dx = b.x - a.x, dy = b.y - a.y, d2 = dx * dx + dy * dy;
        if (d2 >= R * R || a.ghost || b.ghost) continue;
        this.touch(a, b);
        if (a.star && !b.star) this.hit(b, 1.1, 'star', a);
        if (b.star && !a.star) this.hit(a, 1.1, 'star', b);
        const d = Math.sqrt(d2) || 0.01, nx = d2 ? dx / d : 1, ny = d2 ? dy / d : 0;
        // The lighter kart takes the bigger share of the shove.
        const ma = a.type.mass * (a.shrink ? 0.5 : 1), mb = b.type.mass * (b.shrink ? 0.5 : 1);
        const sa = mb / (ma + mb), sb = 1 - sa;
        a.x -= nx * (R - d) * sa; a.y -= ny * (R - d) * sa;
        b.x += nx * (R - d) * sb; b.y += ny * (R - d) * sb;
        const rel = (a.vx - b.vx) * nx + (a.vy - b.vy) * ny;
        if (rel <= 0) continue;
        const imp = (rel * 0.85 + 25) * 2 * this.shove; // bouncy, with a minimum kick
        a.vx -= nx * imp * sa; a.vy -= ny * imp * sa;
        b.vx += nx * imp * sb; b.vy += ny * imp * sb;
        if (rel > 40 && a.bumpWait <= 0 && b.bumpWait <= 0) {
          a.bumpWait = b.bumpWait = 0.25;
          this.emit('bump', a, { other: b, x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });
        }
      }
    }
  }

  boost(k, time, src) {
    k.boost = Math.max(k.boost, time);
    this.emit('boost', k, src);
  }

  /* Returns true when the attack is used up (it landed, or a shield ate it). */
  hit(k, dur, src, by = null) {
    if (k.out || k.spin > 0 || k.safe > 0 || k.star > 0 || k.ghost > 0) return false;
    if (by && by !== k && this.sameTeam(k, by)) return false;
    if (k.shield > 0) {
      if (src === 'slick') return false;
      k.shield = 0;
      k.safe = 0.7;
      this.emit('block', k);
      return true;
    }
    k.spin = k.spinDur = dur * k.type.spin;
    k.safe = k.spin + (this.battle ? 2 : 1.3);
    k.drift = 0;
    k.boost = 0;
    k.vx *= 0.45;
    k.vy *= 0.45;
    this.emit('hit', k, src);
    if (this.lives && !this.demo && src !== 'slick' && src !== 'lightning' && this.phase === 'race') {
      k.balloons--;
      if (by && by !== k) by.hits++;
      if (k.balloons <= 0) {
        k.out = this.time;
        k.item = null;
        k.roll = 0;
        this.emit('out', k, by);
      } else this.emit('pop', k);
    }
    return true;
  }

  /* --- items --- */
  rollItem(k) {
    const n = this.karts.length, r = n > 1 ? (k.rank - 1) / (n - 1) : 0;
    const calm = this.time - this.lightningAt > 20;
    const w = this.battle ? {
      turbo: 0.14, green: 0.34, red: 0.2, banana: 0.2, shield: 0.16, star: 0.06, lightning: calm ? 0.04 : 0, ink: 0.08, magnet: 0.09, ghost: 0.09
    } : {
      turbo: 0.2 + 0.25 * r,
      green: 0.25,
      red: k.rank === 1 ? 0 : 0.14 + 0.2 * r,
      banana: 0.38 - 0.3 * r,
      shield: 0.2 - 0.08 * r,
      star: Math.max(0, r - 0.4) * 0.35,
      lightning: calm ? Math.max(0, r - 0.5) * 0.24 : 0,
      ink: k.rank === 1 ? 0 : 0.13,
      magnet: k.rank === 1 ? 0 : 0.16,
      ghost: 0.1
    };
    let x = Math.random() * Object.values(w).reduce((a, b) => a + b, 0);
    for (const id in w) if ((x -= w[id]) < 0) return id === 'banana' && Math.random() < 0.4 ? 'oil' : id;
    return 'green';
  }

  rivals(k) { return this.karts.filter(o => o !== k && !o.out && !o.finished && !this.sameTeam(o, k)); }

  useItem(k) {
    if (!k.item || k.spin > 0 || k.out || this.phase !== 'race') return;
    const item = k.item, fx = Math.cos(k.a), fy = Math.sin(k.a);
    k.item = null;
    this.emit('use', k, item);
    if (item === 'turbo') {
      this.boost(k, 1.7, 'turbo');
    } else if (item === 'shield') {
      k.shield = 12;
    } else if (item === 'ghost') {
      k.ghost = 5;
      k.ink = 0;
    } else if (item === 'magnet') {
      const all = this.rivals(k).filter(o => !o.ghost && !o.star), far = o => Math.hypot(o.x - k.x, o.y - k.y);
      const t = this.battle ? all.sort((a, b) => far(a) - far(b))[0] : all.filter(o => o.prog > k.prog).sort((a, b) => a.prog - b.prog)[0];
      if (!t) this.boost(k, 0.8, 'turbo');
      else if (t.shield > 0) { t.shield = 0; this.emit('block', t); }
      else { k.magnet = 4.5; k.magTo = t; }
    } else if (item === 'star') {
      k.star = 6.5;
      k.shrink = k.ink = 0;
    } else if (item === 'lightning') {
      this.lightningAt = this.time;
      for (const o of this.rivals(k)) {
        if (this.hit(o, 0.6, 'lightning', k) && o.spin > 0) { o.shrink = 7; o.item = null; }
      }
    } else if (item === 'ink') {
      const all = this.rivals(k), ahead = all.filter(o => o.rank < k.rank);
      for (const o of this.battle || !ahead.length ? all : ahead) {
        if (o.star || o.shield) continue;
        o.ink = 5;
        this.emit('ink', o);
      }
    } else if (item === 'banana' || item === 'oil') {
      this.hazards.push({ type: item, x: k.x - fx * 50, y: k.y - fy * 50, owner: k, age: 0, r: 17, rot: rand(-0.5, 0.5) });
      if (this.hazards.length > 24) this.hazards.shift();
    } else {
      const speed = (item === 'red' ? 610 : 660) + (k.boost > 0 ? 100 : 0);
      let target = null;
      if (item === 'red') {
        const all = this.rivals(k);
        target = this.battle
          ? all.sort((a, b) => Math.hypot(a.x - k.x, a.y - k.y) - Math.hypot(b.x - k.x, b.y - k.y))[0]
          : all.filter(o => o.prog > k.prog).sort((a, b) => a.prog - b.prog)[0];
      }
      const x = k.x + fx * 40, y = k.y + fy * 40;
      this.shells.push({ type: item, x, y, ox: x, oy: y, vx: fx * speed, vy: fy * speed, speed, owner: k, target: target || null, age: 0, bounces: 0, idx: k.idx });
    }
  }

  /* The magnet drags both karts together; on contact it grabs the other one's item. */
  pull(k, dt) {
    const t = k.magTo, dx = t.x - k.x, dy = t.y - k.y, d = Math.hypot(dx, dy) || 1;
    if (t.out || t.finished || t.ghost || t.star || (!this.battle && t.prog < k.prog)) { k.magnet = 0; return; }
    t.pulled = 0.1;
    if (this.battle || d < 260) { k.vx += (dx / d) * 420 * dt; k.vy += (dy / d) * 420 * dt; }
    if (d > KART_R * 2 * this.size + 14) return;
    k.magnet = 0;
    if (t.item && !k.item && !k.roll) {
      k.item = t.item;
      k.botUse = rand(...this.level.use);
      t.item = null;
      this.emit('item', k);
    }
  }

  /* --- the special obstacle of the track --- */
  updatePerils(dt) {
    const kind = this.track.gimmick;
    if (!kind) return;
    if (kind === 'crabs') {
      for (const p of this.perils) {
        p.t += dt;
        // Walk across, rest at the edge, walk back.
        const w = clamp(Math.sin(p.t * 0.85) * 1.25, -1, 1);
        const at = this.track.place(p.s, w * 128);
        p.walking = Math.abs(w) < 1;
        Object.assign(p, { x: at.x, y: at.y });
      }
    } else if (kind === 'wells') {
      for (const p of this.perils) {
        for (const k of this.karts) {
          const dx = p.x - k.x, dy = p.y - k.y, d = Math.hypot(dx, dy) || 1;
          if (d > 210 || k.safe > 0 || k.star || k.ghost || k.shield) continue;
          const f = 620 * (1 - d / 210) * dt;
          k.vx += (dx / d) * f;
          k.vy += (dy / d) * f;
        }
      }
    } else {
      if ((this.nextLava -= dt) <= 0) {
        // Somewhere ahead of a random kart, far enough to see it coming.
        const live = this.karts.filter(k => !k.finished), k = live[Math.floor(rand(0, live.length))];
        this.nextLava = rand(2.2, 3.8);
        if (k) this.perils.push({ ...this.track.place(k.s + rand(420, 800), rand(-78, 78)), r: 44, fall: 1.4, left: 2.2 });
      }
      for (const p of this.perils) {
        if (p.fall > 0) {
          if ((p.fall -= dt) <= 0) { p.fall = 0; this.emit('spark', null, { x: p.x, y: p.y, n: 26, speed: 340, colors: ['#ffc33d', '#ff5a1f', '#3b2a30'] }); }
        } else p.left -= dt;
      }
      this.perils = this.perils.filter(p => p.left > 0);
    }
    for (const p of this.perils) {
      if (p.fall > 0) continue;
      for (const k of this.karts) if (!k.finished && (k.x - p.x) ** 2 + (k.y - p.y) ** 2 < (p.r + 12) ** 2) this.hit(k, 0.8, 'slick');
    }
  }
  drawUnder(c, alpha, t) {
    const kind = this.track.gimmick;
    for (const p of this.perils) {
      c.save();
      c.translate(p.x, p.y);
      if (kind === 'wells') {
        const g = c.createRadialGradient(0, 0, 14, 0, 0, 120);
        g.addColorStop(0, 'rgba(0,0,0,.95)');
        g.addColorStop(0.35, 'rgba(120,40,220,.75)');
        g.addColorStop(1, 'rgba(120,40,220,0)');
        c.fillStyle = g;
        c.beginPath();
        c.arc(0, 0, 120, 0, TAU);
        c.fill();
        c.rotate(-t * 2.4);
        c.lineWidth = 6;
        c.lineCap = 'round';
        for (let i = 0; i < 3; i++) {
          c.strokeStyle = ['#7cf5ff', '#ff5fd2', '#fff'][i];
          c.beginPath();
          for (let j = 0; j <= 14; j++) { const a = (i / 3) * TAU + j * 0.17, r = 30 + j * 4.6; c.lineTo(Math.cos(a) * r, Math.sin(a) * r); }
          c.stroke();
        }
        c.fillStyle = '#05040f';
        c.beginPath();
        c.arc(0, 0, 25, 0, TAU);
        c.fill();
      } else if (kind === 'crabs') {
        const step = p.walking ? Math.sin(p.t * 22) * 4 : 0;
        c.fillStyle = 'rgba(20,20,40,.3)';
        c.beginPath();
        c.ellipse(4, 12, 32, 17, 0, 0, TAU);
        c.fill();
        c.strokeStyle = '#a3261c';
        c.lineWidth = 6;
        c.lineCap = 'round';
        c.beginPath();
        for (const x of [-1, 1]) for (const i of [0, 1, 2]) { c.moveTo(x * 18, i * 7 - 2); c.lineTo(x * (35 + step * (i % 2 ? 1 : -1)), i * 10 + 2); }
        for (const x of [-1, 1]) { c.moveTo(x * 20, -8); c.lineTo(x * 31, -22); }
        c.stroke();
        c.fillStyle = '#f0503c';
        c.beginPath();
        c.ellipse(0, 0, 26, 19, 0, 0, TAU);
        for (const x of [-1, 1]) { c.moveTo(x * 33 + 11, -27); c.arc(x * 33, -27, 11, 0, TAU); }
        c.fill();
        for (const x of [-8, 8]) {
          c.fillStyle = '#fff';
          c.beginPath();
          c.arc(x, -14, 6.5, 0, TAU);
          c.fill();
          c.fillStyle = '#1b1d2a';
          c.beginPath();
          c.arc(x, -13, 3, 0, TAU);
          c.fill();
        }
      } else if (p.fall > 0) { // the shadow warns
        c.fillStyle = `rgba(20,8,10,${0.25 + 0.4 * (1 - p.fall / 1.4)})`;
        c.strokeStyle = `rgba(255,${Math.sin(t * 20) > 0 ? 200 : 90},40,.95)`;
        c.lineWidth = 6;
        c.beginPath();
        c.arc(0, 0, p.r + p.fall * 28, 0, TAU);
        c.fill();
        c.stroke();
      } else {
        const k = Math.min(1, p.left * 1.6);
        for (const [q, f] of [[1.15, '#241519'], [1, '#e8421a'], [0.68, '#ff9a2e'], [0.36, '#ffe27a']]) {
          c.fillStyle = f;
          c.beginPath();
          c.ellipse(0, 0, p.r * q * k * (1 + 0.05 * Math.sin(t * 7 + q * 9)), p.r * q * k * 0.85, 0, 0, TAU);
          c.fill();
        }
      }
      c.restore();
    }
  }
  drawOver(c) {
    for (const p of this.perils) {
      if (!(p.fall > 0)) continue;
      const y = p.y - p.fall * 950;
      c.fillStyle = 'rgba(255,140,40,.5)';
      c.beginPath();
      c.moveTo(p.x - 24, y);
      c.lineTo(p.x, y - 130);
      c.lineTo(p.x + 24, y);
      c.fill();
      for (const [q, f] of [[30, '#3b2226'], [24, '#e8421a'], [13, '#ffc33d']]) { c.fillStyle = f; c.beginPath(); c.arc(p.x, y, q, 0, TAU); c.fill(); }
    }
  }

  updateBoxes(dt) {
    for (const b of this.boxes) {
      if (b.wait > 0) {
        b.wait -= dt;
        if (b.wait <= 0) b.born = this.time;
        continue;
      }
      for (const k of this.karts) {
        if (!k.out && (k.x - b.x) ** 2 + (k.y - b.y) ** 2 < 40 * 40) {
          b.wait = this.battle ? 6 : 4;
          if (!k.item && !k.roll && !k.finished) {
            k.roll = 1;
            k.botUse = rand(...this.level.use);
            this.emit('pickup', k, b);
          } else this.emit('smash', k, b);
          break;
        }
      }
    }
  }

  /* Wall contact for shells, same shape as Arena.contact(). */
  shellContact(s) {
    if (this.battle) return this.track.contact(s.x, s.y, 13);
    const loc = this.track.locate(s.x, s.y, s.idx), over = Math.abs(loc.lat) - (WALL - 13);
    s.idx = loc.idx;
    if (over <= 0) return null;
    const p = this.track.pts[loc.idx], side = Math.sign(loc.lat);
    return { nx: -p.ty * side, ny: p.tx * side, over };
  }

  updateShells(dt) {
    for (const s of this.shells) {
      s.age += dt;
      if (s.type === 'red') {
        // Follow the road until close, then lock on to the target.
        const t = s.target && !s.target.out ? s.target : null;
        const near = t && (this.battle || Math.hypot(t.x - s.x, t.y - s.y) < 230);
        const aim = near ? t : this.battle ? null : this.track.at(s.idx + 12);
        if (aim) {
          const cur = Math.atan2(s.vy, s.vx);
          const diff = wrapAngle(Math.atan2(aim.y - s.y, aim.x - s.x) - cur);
          const a = cur + clamp(diff, -1, 1) * Math.min(1, (this.battle ? 3.2 : 7) * dt / Math.max(0.001, Math.min(1, Math.abs(diff))));
          s.vx = Math.cos(a) * s.speed;
          s.vy = Math.sin(a) * s.speed;
        }
        if (s.age > (this.battle ? 4 : t ? 10 : 5) || s.bounces > 3) s.dead = true;
      } else if (s.age > (this.battle ? 5 : 8) || s.bounces > 6) s.dead = true;

      s.x += s.vx * dt;
      s.y += s.vy * dt;
      const c = this.shellContact(s);
      if (c) {
        s.x -= c.nx * c.over;
        s.y -= c.ny * c.over;
        const vn = s.vx * c.nx + s.vy * c.ny;
        if (vn > 0) {
          s.vx -= 2 * vn * c.nx;
          s.vy -= 2 * vn * c.ny;
          if (this.battle || s.type === 'green') s.bounces++;
          this.emit('bounce', null, s);
        }
      }
      for (const k of this.karts) {
        if (s.dead) break;
        if (k.out || k.ghost || this.sameTeam(k, s.owner) && k !== s.owner) continue;
        if (k === s.owner && (s.type === 'red' || s.age < 0.5)) continue;
        if ((k.x - s.x) ** 2 + (k.y - s.y) ** 2 < 34 * 34) {
          this.hit(k, 1.2, s.type, s.owner);
          s.dead = true;
        }
      }
      for (const h of this.hazards) {
        if (!s.dead && h.type === 'banana' && (h.x - s.x) ** 2 + (h.y - s.y) ** 2 < 30 * 30) h.dead = s.dead = true;
      }
      if (s.dead) this.emit('break', null, s);
    }
    this.shells = this.shells.filter(s => !s.dead);
  }

  updateHazards(dt) {
    for (const h of this.hazards) {
      if (h.drop > 0) { h.drop -= dt; continue; } // still in the air
      h.age += dt;
      if (h.age > 45) h.dead = true;
      for (const k of this.karts) {
        if (h.dead || k.out || (k === h.owner && h.age < 0.7)) continue;
        if ((k.x - h.x) ** 2 + (k.y - h.y) ** 2 < (KART_R + h.r - 5) ** 2 && this.hit(k, h.thrown ? 0.8 : 1.1, h.thrown ? 'slick' : h.type, h.owner)) h.dead = true;
      }
    }
    this.hazards = this.hazards.filter(h => !h.dead);
    for (const o of this.track.slicks) {
      for (const k of this.karts) {
        if ((k.x - o.x) ** 2 + (k.y - o.y) ** 2 < (o.r + 10) ** 2) this.hit(k, 0.7, 'slick');
      }
    }
  }

  /* --- ranking & finish --- */
  updateRanks() {
    const byRace = (a, b) => a.finished && b.finished ? a.finished - b.finished
      : a.finished ? -1 : b.finished ? 1 : b.prog - a.prog;
    const byBattle = (a, b) => (a.out ? 1 : 0) - (b.out ? 1 : 0) || (a.out ? b.out - a.out : b.balloons - a.balloons || b.hits - a.hits);
    this.order = this.karts.slice().sort(this.battle ? byBattle : byRace);
    this.order.forEach((k, i) => { k.rank = i + 1; });
    this.leadProg = Math.max(...this.karts.map(k => k.prog));
  }

  finish(k) {
    k.finished = this.time;
    k.item = null;
    k.roll = 0;
    k.drift = 0;
    this.finishers++;
    if (this.deadline === Infinity) this.deadline = this.time + 45;
    this.emit('finish', k, this.finishers);
  }

  checkEnd() {
    if (this.endAt === Infinity) {
      const people = this.karts.filter(k => !k.bot && !k.offline);
      const waitFor = people.length ? people : this.karts;
      let over = this.time > this.deadline;
      if (this.battle) {
        const alive = this.karts.filter(k => !k.out);
        const sides = new Set(alive.map(k => (this.teams ? k.team : k.id)));
        over = over || sides.size <= 1 || waitFor.every(k => k.out);
      } else over = over || waitFor.every(k => k.finished);
      if (over) this.endAt = this.time + 2.5;
    }
    if (this.time > this.endAt) {
      this.phase = 'over';
      this.results = this.order.slice();
      this.emit('end');
    }
  }

  /* --- computer driver (bots, disconnected phones, finished karts) --- */
  think(k, dt) {
    if (k.item && !k.finished) {
      k.botUse -= dt;
      if (k.botUse <= 0) k.use = true;
    }
    if (this.battle) return this.thinkBattle(k, dt);
    k.botWait -= dt;
    if (k.botWait <= 0) { k.botWait = rand(1.5, 3.5); k.botLat = rand(-60, 60); }
    let lat = k.botLat;
    const L = this.track.length;
    for (const h of this.hazards.concat(this.track.slicks, this.perils)) {
      if (Math.abs(h.x - k.x) > 280 || Math.abs(h.y - k.y) > 280) continue;
      const loc = this.track.locate(h.x, h.y, k.idx), ahead = (loc.s - k.s + L) % L;
      if (ahead < 270 && Math.abs(loc.lat - lat) < Math.max(52, (h.r || 0) + 34)) lat = loc.lat + (loc.lat > 0 ? -1 : 1) * Math.max(62, (h.r || 0) + 40);
    }
    const p = this.track.place(k.s + 100 + Math.max(0, k.vf) * 0.3, clamp(lat, -80, 80));
    const diff = wrapAngle(Math.atan2(p.y - k.y, p.x - k.x) - k.a);
    return { steer: clamp(diff * 3.2, -1, 1), drift: false, gas: true, brake: Math.abs(diff) > 1.1 && k.vf > 240 };
  }

  thinkBattle(k, dt) {
    k.botWait -= dt;
    if (k.botWait <= 0 || !k.botGoal || k.botGoal.out || k.botGoal.wait > 0 ||
        Math.hypot(k.botGoal.x - k.x, k.botGoal.y - k.y) < 50) {
      k.botWait = rand(2, 4);
      const near = list => list.sort((a, b) => Math.hypot(a.x - k.x, a.y - k.y) - Math.hypot(b.x - k.x, b.y - k.y));
      const boxes = near(this.boxes.filter(b => b.wait <= 0)), foes = near(this.rivals(k));
      k.botGoal = (k.item || k.star ? foes[0] : boxes[Math.floor(rand(0, Math.min(3, boxes.length)))]) || foes[0] || { x: 1800, y: 900 };
    }
    let want = Math.atan2(k.botGoal.y - k.y, k.botGoal.x - k.x);
    // Steer around tyre stacks and dropped items that sit on the way.
    const things = this.track.arena.blocks.concat(this.hazards.filter(h => h.owner !== k || h.age > 0.7), this.track.slicks);
    for (const b of things) {
      const dx = b.x - k.x, dy = b.y - k.y, d = Math.hypot(dx, dy);
      if (d > b.r + 190) continue;
      const off = wrapAngle(Math.atan2(dy, dx) - want), need = Math.asin(clamp((b.r + 48) / d, 0, 1));
      if (Math.abs(off) < need) want += off > 0 ? off - need : off + need;
    }
    const diff = wrapAngle(want - k.a);
    // Aimed items wait until somebody is roughly in front.
    if (k.use && (k.item === 'green' || k.item === 'red')) {
      k.use = this.rivals(k).some(o => Math.hypot(o.x - k.x, o.y - k.y) < 650 && Math.abs(wrapAngle(Math.atan2(o.y - k.y, o.x - k.x) - k.a)) < 0.3);
    }
    return { steer: clamp(diff * 3, -1, 1), drift: false, gas: true, brake: Math.abs(diff) > 1.5 && k.vf > 200 };
  }
}

/* ===================== 7. ART & RENDERER ================================== */
function roundRect(c, x, y, w, h, r) {
  c.beginPath();
  c.moveTo(x + r, y);
  c.arcTo(x + w, y, x + w, y + h, r);
  c.arcTo(x + w, y + h, x, y + h, r);
  c.arcTo(x, y + h, x, y, r);
  c.arcTo(x, y, x + w, y, r);
  c.closePath();
}

/* Kart outlines, nose towards +x: slim racer, wide bruiser, stubby buggy. */
function kartBody(c, type) {
  c.beginPath();
  if (type === 1) {
    c.moveTo(-27, -15);
    c.lineTo(20, -15);
    c.quadraticCurveTo(30, -14, 30, -8);
    c.lineTo(30, 8);
    c.quadraticCurveTo(30, 14, 20, 15);
    c.lineTo(-27, 15);
    c.quadraticCurveTo(-31, 0, -27, -15);
  } else if (type === 2) {
    c.moveTo(-21, -13);
    c.quadraticCurveTo(6, -17, 19, -9);
    c.quadraticCurveTo(26, 0, 19, 9);
    c.quadraticCurveTo(6, 17, -21, 13);
    c.quadraticCurveTo(-27, 0, -21, -13);
  } else {
    c.moveTo(-25, -12);
    c.lineTo(2, -12);
    c.quadraticCurveTo(24, -9, 34, -4);
    c.quadraticCurveTo(36, 0, 34, 4);
    c.quadraticCurveTo(24, 9, 2, 12);
    c.lineTo(-25, 12);
    c.quadraticCurveTo(-29, 0, -25, -12);
  }
  c.closePath();
}

/* Driver head seen from above, centred on 0,0 and looking towards +x. */
function driverHead(c, char, col) {
  const dot = (x, y, r, f) => { c.fillStyle = f; c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill(); };
  const tri = (pts, f) => { c.fillStyle = f; c.beginPath(); pts.forEach(p => c.lineTo(p[0], p[1])); c.closePath(); c.fill(); };
  if (char === -1) { // zombie
    dot(0, 0, 9.8, '#7fc45a');
    c.fillStyle = '#3a2f4d';
    c.beginPath();
    c.arc(0, 0, 9.8, 1.9, TAU - 1.6);
    c.fill();
    dot(4.5, -4, 3.4, '#fff');
    dot(4.5, 4.2, 2.5, '#fff');
    dot(5.4, -4, 1.3, '#c4221c');
    dot(5.2, 4.2, 1.1, '#c4221c');
    c.fillStyle = '#c4221c';
    c.fillRect(8, -2, 1.8, 4);
  } else if (char === 1) { // cat
    for (const s of [-1, 1]) { tri([[-3, 5 * s], [5, 14 * s], [7, 4 * s]], '#f59a3c'); tri([[0, 6.5 * s], [4.5, 11.5 * s], [5.5, 5.5 * s]], '#ffd0dc'); }
    dot(0, 0, 9.5, '#f59a3c');
    c.fillStyle = '#c96a16';
    c.fillRect(-8, -1.5, 8, 3);
    c.fillRect(-6, -6, 5, 2.4);
    c.fillRect(-6, 3.6, 5, 2.4);
    dot(8, 0, 4, '#fff3e0');
    dot(6, -4.4, 1.9, '#1b1d2a');
    dot(6, 4.4, 1.9, '#1b1d2a');
  } else if (char === 2) { // dinosaur
    c.fillStyle = '#4ecb5a';
    roundRect(c, -9, -8.5, 25, 17, 8);
    c.fill();
    for (const x of [-9, -3, 3]) tri([[x - 4, -3.5], [x + 3, 0], [x - 4, 3.5]], '#ff8a1f');
    dot(4, -6.5, 3, '#fff');
    dot(4, 6.5, 3, '#fff');
    dot(5, -6.5, 1.5, '#1b1d2a');
    dot(5, 6.5, 1.5, '#1b1d2a');
  } else if (char === 3) { // robot
    c.fillStyle = '#8a93ad';
    c.fillRect(-3, -12, 6, 24);
    c.fillStyle = '#d4dbea';
    roundRect(c, -9, -9, 18, 18, 4);
    c.fill();
    c.fillStyle = '#1b1d2a';
    c.fillRect(3, -7, 6, 14);
    dot(6, -3.5, 2, '#3df0ff');
    dot(6, 3.5, 2, '#3df0ff');
    dot(-3, 0, 3, '#ff4d4d');
  } else if (char === 4) { // penguin
    dot(0, 0, 9.8, '#232638');
    dot(4, -3.6, 4.3, '#fff');
    dot(4, 3.6, 4.3, '#fff');
    tri([[6, -3.6], [15, 0], [6, 3.6]], '#ffab2e');
    dot(4, -4.6, 1.6, '#1b1d2a');
    dot(4, 4.6, 1.6, '#1b1d2a');
  } else if (char === 5) { // alien
    c.fillStyle = '#b4f04a';
    c.beginPath();
    c.ellipse(0, 0, 9, 12, 0, 0, TAU);
    c.fill();
    for (const s of [-1, 1]) {
      c.fillStyle = '#1b1d2a';
      c.beginPath();
      c.ellipse(4, 5 * s, 3, 4.6, -0.5 * s, 0, TAU);
      c.fill();
      dot(-6, 10 * s, 2.6, '#ff74b8');
    }
  } else if (char === 6) { // panda
    for (const s of [-1, 1]) dot(-4, 8.5 * s, 4.2, '#1b1d2a');
    dot(0, 0, 9.8, '#fff');
    for (const s of [-1, 1]) {
      c.fillStyle = '#1b1d2a';
      c.beginPath();
      c.ellipse(4, 4.4 * s, 3.6, 2.7, 0.5 * s, 0, TAU);
      c.fill();
      dot(4.8, 4.2 * s, 1.1, '#fff');
    }
    dot(8.6, 0, 1.9, '#1b1d2a');
  } else if (char === 7) { // rabbit
    for (const s of [-1, 1]) {
      for (const [rx, ry, f] of [[9, 3.6, '#fff'], [6.5, 1.8, '#ff9dbb']]) {
        c.fillStyle = f;
        c.beginPath();
        c.ellipse(-10, 5.5 * s, rx, ry, -0.3 * s, 0, TAU);
        c.fill();
      }
    }
    dot(0, 0, 9.3, '#fff');
    for (const s of [-1, 1]) dot(5.5, 4.4 * s, 1.9, '#1b1d2a');
    dot(8.6, 0, 2, '#ff6f9c');
  } else if (char === 8) { // frog
    c.fillStyle = '#35b04a';
    c.beginPath();
    c.ellipse(0, 0, 9, 11.5, 0, 0, TAU);
    c.fill();
    c.strokeStyle = '#14602a';
    c.lineWidth = 1.8;
    c.beginPath();
    c.arc(-2, 0, 9, -0.75, 0.75);
    c.stroke();
    for (const s of [-1, 1]) { dot(2, 7.5 * s, 4.6, '#35b04a'); dot(2.8, 7.5 * s, 3.4, '#fff'); dot(4, 7.5 * s, 1.8, '#1b1d2a'); }
  } else if (char === 9) { // lion
    for (let i = 0; i < 10; i++) dot(-1 + 8.5 * Math.cos(i * TAU / 10), 8.5 * Math.sin(i * TAU / 10), 4.4, i % 2 ? '#a4500f' : '#c46a1a');
    dot(1, 0, 8, '#ffc94d');
    dot(7, 0, 3.6, '#fff3e0');
    dot(9, 0, 1.8, '#5b2c12');
    dot(4, -4, 1.7, '#1b1d2a');
    dot(4, 4, 1.7, '#1b1d2a');
  } else if (char === 10) { // unicorn
    for (const s of [-1, 1]) tri([[-5, 4 * s], [-3, 12 * s], [2, 6 * s]], '#fff');
    c.fillStyle = '#fff';
    roundRect(c, -9, -7.5, 21, 15, 7);
    c.fill();
    ['#ff5fa2', '#ffc21f', '#43c6f5', '#a35bf5'].forEach((f, i) => dot(-12 + i * 3.6, 0, 3.6, f));
    tri([[3, -2.6], [17, 0], [3, 2.6]], '#ffb51f');
    dot(5, -5, 1.7, '#1b1d2a');
    dot(5, 5, 1.7, '#1b1d2a');
  } else if (char === 11) { // shark
    for (const s of [-1, 1]) tri([[-5, 6 * s], [-9, 14 * s], [3, 7 * s]], '#4d7391');
    c.fillStyle = '#6f9dbf';
    c.beginPath();
    c.moveTo(16, 0);
    c.quadraticCurveTo(8, -10, -9, -7);
    c.lineTo(-9, 7);
    c.quadraticCurveTo(8, 10, 16, 0);
    c.fill();
    tri([[-10, -2.2], [3, 0], [-10, 2.2]], '#33546e');
    for (const s of [-1, 1]) { dot(6, 4.4 * s, 2.3, '#fff'); dot(6.6, 4.4 * s, 1.3, '#1b1d2a'); }
  } else if (char === 12) { // ninja
    tri([[-7, 0], [-17, -7], [-14, 0]], '#e8362f');
    tri([[-7, 0], [-17, 6], [-13, 1]], '#b3221d');
    dot(0, 0, 10.6, '#9aa1cc'); // light rim, so the hood shows on dark tiles
    dot(0, 0, 9.2, '#2a2d42');
    c.fillStyle = '#e8362f';
    c.fillRect(-4, -9, 3.4, 18);
    c.fillStyle = '#f2c39b';
    roundRect(c, 2.5, -7, 5, 14, 2.5);
    c.fill();
    dot(5.2, -3.6, 1.6, '#1b1d2a');
    dot(5.2, 3.6, 1.6, '#1b1d2a');
  } else if (char === 13) { // pirate
    dot(3, 0, 8.6, '#f2c39b');
    dot(7, -4, 2.8, '#1b1d2a');
    dot(7.5, 4, 1.6, '#1b1d2a');
    c.fillStyle = '#1b1d2a';
    c.beginPath();
    c.moveTo(4, -14);
    c.quadraticCurveTo(5, 0, 4, 14);
    c.quadraticCurveTo(-14, 10, -13, 0);
    c.quadraticCurveTo(-14, -10, 4, -14);
    c.fill();
    c.strokeStyle = '#ffc21f';
    c.lineWidth = 1.6;
    c.stroke();
    dot(-3.5, 0, 3.4, '#fff');
    dot(-2.6, -1.3, 0.9, '#1b1d2a');
    dot(-2.6, 1.3, 0.9, '#1b1d2a');
  } else if (char === 14) { // clown
    for (const s of [-1, 1]) { dot(-3, 9 * s, 4.8, '#ff4fa0'); dot(-7, 6 * s, 4.4, '#43c6f5'); }
    dot(0, 0, 9, '#fff3e6');
    dot(-4, 0, 4.6, '#ffc21f');
    dot(-4, 0, 2, '#a35bf5');
    dot(4, -4.6, 1.8, '#1b1d2a');
    dot(4, 4.6, 1.8, '#1b1d2a');
    dot(8.6, 0, 3.3, '#f0312b');
  } else { // racing helmet
    dot(0, 0, 9.5, '#fff');
    c.fillStyle = col.main;
    c.beginPath();
    c.arc(0, 0, 9.5, 0.75, TAU - 0.75);
    c.fill();
    c.strokeStyle = '#141624';
    c.lineWidth = 4.5;
    c.beginPath();
    c.arc(0, 0, 7.2, -0.75, 0.75);
    c.stroke();
  }
}

/* Hats always stand upright. 0,0 is the top of the head. `face` is the radius of a
   selfie, whose hats sit higher. Sunglasses on a drawn head turn with it instead. */
function drawHat(c, hat, face = 0) {
  const poly = (f, ...p) => { c.fillStyle = f; c.beginPath(); p.forEach(q => c.lineTo(q[0], q[1])); c.closePath(); c.fill(); c.stroke(); };
  const oval = (f, x, y, rx, ry) => { c.fillStyle = f; c.beginPath(); c.ellipse(x, y, rx, ry, 0, 0, TAU); c.fill(); c.stroke(); };
  c.save();
  if (face) c.scale(1.35, 1.35);
  c.lineJoin = 'round';
  c.lineWidth = 1.4;
  c.strokeStyle = '#1b1d2a';
  if (hat === 1) {
    poly('#ffd23f', [-9, 1], [-10.5, -11], [-4.5, -5.5], [0, -13.5], [4.5, -5.5], [10.5, -11], [9, 1]);
    for (const x of [-5, 0, 5]) { c.fillStyle = x ? '#2f7df6' : '#f0413a'; c.beginPath(); c.arc(x, -2, 1.5, 0, TAU); c.fill(); }
  } else if (hat === 2) { // seen from the front, on a selfie
    const y = (face * 0.9) / 1.35;
    c.fillStyle = '#14151f';
    c.beginPath();
    c.roundRect(-10, y - 3, 8.5, 6.5, 2.5);
    c.roundRect(1.5, y - 3, 8.5, 6.5, 2.5);
    c.rect(-2, y - 2, 4, 1.8);
    c.fill();
    c.fillStyle = 'rgba(255,255,255,.55)';
    c.fillRect(-8, y - 2, 2.5, 1.6);
    c.fillRect(3.5, y - 2, 2.5, 1.6);
  } else if (hat === 3) {
    poly('#ff5fa2', [-7.5, 1], [0, -18], [7.5, 1]);
    c.save();
    c.clip();
    c.fillStyle = '#ffe14a';
    c.fillRect(-9, -4, 18, 2.6);
    c.fillRect(-9, -10, 18, 2.6);
    c.restore();
    oval('#5ce1ff', 0, -18, 3, 3);
  } else if (hat === 4) {
    oval('#20222f', 0, 0, 12, 3.4);
    c.fillStyle = '#20222f';
    c.beginPath();
    c.roundRect(-7.5, -15, 15, 15, 2);
    c.fill();
    c.stroke();
    c.fillStyle = '#e8362f';
    c.fillRect(-7.5, -5, 15, 3.4);
    c.fillStyle = '#3b3e52';
    c.fillRect(-5, -13, 2.4, 7);
  } else if (hat === 5) {
    c.fillStyle = '#2f7df6';
    c.beginPath();
    c.arc(0, 0, 9, Math.PI, TAU);
    c.closePath();
    c.fill();
    c.stroke();
    oval('#1d4fa8', 7, 0, 8.5, 2.4);
    oval('#ffd23f', 0, -9, 1.6, 1.6);
  } else if (hat === 6) {
    for (const [w, f] of [[4.4, '#8a5a00'], [2.8, '#ffe66b']]) {
      c.strokeStyle = f;
      c.lineWidth = w;
      c.beginPath();
      c.ellipse(0, -8, 9.5, 3.4, 0, 0, TAU);
      c.stroke();
    }
  } else if (hat === 7) {
    c.lineWidth = 1;
    for (let i = 0; i < 6; i++) oval('#ff74b8', 4 + Math.cos(i * TAU / 6) * 4.4, -3 + Math.sin(i * TAU / 6) * 4.4, 3.1, 3.1);
    oval('#ffd23f', 4, -3, 2.9, 2.9);
  }
  c.restore();
}

/* Stacks rotated layers at increasing height -> chunky 2.5D look. */
function drawKart(c, colorIdx, angle, steer = 0, S = 1, type = 0, char = 0, hat = 0) {
  const col = COLORS[colorIdx] || COLORS[0];
  const layer = (h, fn) => {
    c.save();
    c.translate(0, -h * S);
    c.rotate(angle);
    c.scale(S, S);
    fn();
    c.restore();
  };
  c.save();
  c.translate(5 * S, 8 * S);
  c.rotate(angle);
  c.scale(S, S);
  c.fillStyle = 'rgba(10,14,30,.32)';
  roundRect(c, -29, -20, 60, 40, 12);
  c.fill();
  c.restore();

  const big = type === 1 ? 3 : 0, fx = type === 2 ? 13 : 16;
  const wheels = fill => {
    c.fillStyle = fill;
    for (const [x, y, w, front] of [[-17, -17 - big, 9 + big, 0], [-17, 17 + big, 9 + big, 0], [fx, -15 - big, 7 + big, 1], [fx, 15 + big, 7 + big, 1]]) {
      c.save();
      c.translate(x, y);
      if (front) c.rotate(steer * 0.45);
      roundRect(c, -8, -w / 2, 16, w, 3);
      c.fill();
      c.restore();
    }
  };
  layer(0, () => wheels('#0d0e16'));
  layer(4, () => wheels('#2b2e3e'));
  const top = type === 1 ? 10 : 8;
  for (let h = 3; h < top; h += 1.5) layer(h, () => { c.fillStyle = col.dark; kartBody(c, type); c.fill(); });
  layer(top, () => {
    c.fillStyle = col.main;
    kartBody(c, type);
    c.fill();
    c.fillStyle = 'rgba(255,255,255,.85)';
    if (type === 1) { c.fillRect(12, -11, 5, 22); c.fillRect(20, -11, 4, 22); }
    else if (type === 2) { c.beginPath(); c.arc(13, 0, 5, 0, TAU); c.fill(); }
    else c.fillRect(9, -2.5, 23, 5);
    c.fillStyle = '#1b1d2a';
    c.beginPath();
    c.ellipse(-7, 0, 13, 9, 0, 0, TAU);
    c.fill();
    c.fillStyle = '#8d93a8';
    c.fillRect(-29, -8, 6, 5);
    c.fillRect(-29, 3, 6, 5);
    if (type === 0) { c.fillStyle = col.dark; c.fillRect(-29, -15, 6, 30); }
  });
  layer(top + 4, () => { c.fillStyle = col.dark; c.beginPath(); c.arc(-7, 0, 9, 0, TAU); c.fill(); });
  if (typeof char === 'number') {
    layer(top + 9, () => {
      c.translate(-7, 0);
      driverHead(c, char, col);
      if (hat !== 2) return;
      c.fillStyle = '#14151f';
      c.beginPath();
      c.roundRect(2, -9, 6, 8, 2.5);
      c.roundRect(2, 1, 6, 8, 2.5);
      c.rect(4, -2, 2.4, 4);
      c.fill();
      c.fillStyle = 'rgba(255,255,255,.6)';
      c.fillRect(5.5, -7, 1.5, 3);
      c.fillRect(5.5, 3, 1.5, 3);
    });
    if (hat && hat !== 2) {
      c.save();
      c.translate(-7 * Math.cos(angle) * S, -7 * Math.sin(angle) * S - (top + 14) * S);
      c.scale(S, S);
      drawHat(c, hat);
      c.restore();
    }
  }
  else { // a selfie always stands upright, whichever way the kart points
    c.save();
    c.translate(-7 * Math.cos(angle) * S, -7 * Math.sin(angle) * S - (top + 10) * S);
    c.fillStyle = '#fff';
    c.beginPath();
    c.arc(0, 0, 17 * S, 0, TAU);
    c.fill();
    c.drawImage(char, -15.5 * S, -15.5 * S, 31 * S, 31 * S);
    if (hat) { c.scale(S, S); c.translate(0, -13); drawHat(c, hat, 12); }
    c.restore();
  }
}

function kartThumb(canvas, colorIdx, angle = -0.55, type = 0, char = 0, hat = 0) {
  const w = canvas.width, h = canvas.height, c = canvas.getContext('2d');
  canvas.oncontextrestored = () => kartThumb(canvas, colorIdx, angle, type, char, hat);
  c.clearRect(0, 0, w, h);
  c.save();
  const tall = hat && hat !== 2; // room for the hat
  c.translate(w / 2, h * (tall ? 0.68 : 0.58));
  drawKart(c, colorIdx, angle, 0, Math.min(w / 82, h / 66) * (tall ? 0.86 : 1), type, char, hat);
  c.restore();
}

/* Selfies travel as a tiny JPEG data URL. Returns a round canvas, or null. */
const FACE = 96;
function loadFace(url) {
  return new Promise(ok => {
    if (typeof url !== 'string' || url.length > 40000 || !/^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(url)) { ok(null); return; }
    const img = new Image();
    img.onerror = () => ok(null);
    img.onload = () => {
      const cv = document.createElement('canvas'), c = cv.getContext('2d');
      cv.width = cv.height = FACE;
      c.arc(FACE / 2, FACE / 2, FACE / 2, 0, TAU);
      c.clip();
      c.drawImage(img, 0, 0, FACE, FACE);
      ok(cv);
    };
    img.src = url;
  });
}

/* Small map of a track for the voting cards. */
function trackThumb(canvas, track) {
  const c = canvas.getContext('2d'), w = canvas.width, h = canvas.height, t = track.theme;
  const paint = () => {
    c.fillStyle = t.ground;
    c.fillRect(0, 0, w, h);
    const s = Math.min(w / WORLD_W, h / WORLD_H);
    c.save();
    c.translate((w - WORLD_W * s) / 2, (h - WORLD_H * s) / 2);
    c.scale(s, s);
    c.lineJoin = 'round';
    c.beginPath();
    track.pts.forEach(p => c.lineTo(p.x, p.y));
    c.closePath();
    for (const [lw, f] of [[340, t.verge], [250, t.wall[1]], [205, t.road]]) { c.lineWidth = lw; c.strokeStyle = f; c.stroke(); }
    c.fillStyle = '#fff';
    c.fillRect(track.pts[0].x - 25, track.pts[0].y - 105, 50, 210);
    c.restore();
  };
  canvas.oncontextrestored = paint;
  paint();
}

const itemImages = {};
function loadItemImages() {
  for (const id in ITEMS) {
    const img = new Image();
    img.src = 'data:image/svg+xml;utf8,' + encodeURIComponent(
      `<svg xmlns="http://www.w3.org/2000/svg" width="128" height="128" viewBox="0 0 64 64">${ITEMS[id].svg}</svg>`);
    itemImages[id] = img;
  }
}

/* The scenery is painted once per track to an off-screen canvas. */
class Backdrop {
  constructor() {
    this.scale = 4096 / WORLD_W; // stays within common 4096px texture limits
    this.canvas = document.createElement('canvas');
    this.canvas.width = Math.round(WORLD_W * this.scale);
    this.canvas.height = Math.round(WORLD_H * this.scale);
    // Half-size copy for the zoomed-out camera: sharper and far cheaper than
    // asking the browser for high-quality downscaling on every frame.
    this.half = document.createElement('canvas');
    this.half.width = this.canvas.width >> 1;
    this.half.height = this.canvas.height >> 1;
    // The browser may wipe canvases (GPU reset, TV waking from sleep): paint again.
    this.canvas.oncontextrestored = this.half.oncontextrestored = () => this.paint(this.track);
  }
  paint(track) {
    this.track = track;
    const c = this.canvas.getContext('2d');
    c.save();
    c.setTransform(this.scale, 0, 0, this.scale, 0, 0);
    paintScenery(c, track);
    c.restore();
    const h = this.half.getContext('2d');
    h.imageSmoothingQuality = 'high';
    h.drawImage(this.canvas, 0, 0, this.half.width, this.half.height);
  }
}

function paintScenery(c, track) {
  const T = track.theme, A = track.arena;
  let seed = 7;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  c.setLineDash([]);
  c.lineCap = 'butt';
  c.lineJoin = 'round';
  c.fillStyle = T.ground;
  c.fillRect(0, 0, WORLD_W, WORLD_H);
  c.fillStyle = 'rgba(255,255,255,.045)';
  for (let x = 0; x < WORLD_W; x += 240) c.fillRect(x, 0, 120, WORLD_H);

  // Distance from a point to the drivable corridor (negative = inside it).
  const clear = (x, y) => {
    if (A) {
      const dx = Math.max(A.x0 - x, 0, x - A.x1), dy = Math.max(A.y0 - y, 0, y - A.y1);
      return dx || dy ? Math.hypot(dx, dy) : -1;
    }
    const p = track.pts[track.nearest(x, y)];
    return Math.hypot(p.x - x, p.y - y) - WALL;
  };

  for (let i = 0; i < 900; i++) {
    c.fillStyle = T.dots[Math.floor(rnd() * T.dots.length)];
    c.beginPath();
    c.arc(rnd() * WORLD_W, rnd() * WORLD_H, 2 + rnd() * 4, 0, TAU);
    c.fill();
  }

  if (track.paint) { track.paint(c, rnd); return; } // mini-games without a road

  // Ponds / oases / frozen lakes go wherever there is enough room.
  const ponds = [];
  if (T.water) {
    for (let i = 0; i < 700 && ponds.length < 4; i++) {
      const x = 250 + rnd() * (WORLD_W - 500), y = 200 + rnd() * (WORLD_H - 400);
      const r = Math.min(230, clear(x, y) - 45);
      if (r < 105 || ponds.some(p => Math.hypot(p.x - x, p.y - y) < p.r + r + 150)) continue;
      ponds.push({ x, y, r });
      const tilt = rnd() * 0.8 - 0.4;
      [[1.12, 0], [1, 1], [0.72, 2]].forEach(([k, n]) => {
        c.fillStyle = T.water[n];
        c.beginPath();
        c.ellipse(x, y, r * 0.9 * k, r * 0.58 * k, tilt, 0, TAU);
        c.fill();
      });
    }
  }

  // Tyre wall (raised), verge, kerbs, asphalt. Wide strokes of the centre line
  // are exactly "all points within distance d", the same test physics uses.
  const shape = new Path2D();
  if (A) shape.roundRect(A.x0, A.y0, A.x1 - A.x0, A.y1 - A.y0, A.r);
  else {
    track.pts.forEach(p => shape.lineTo(p.x, p.y));
    shape.closePath();
  }
  const stroke = (w, style, dash) => {
    c.setLineDash(dash || []);
    c.lineWidth = w;
    c.strokeStyle = style;
    c.stroke(shape);
  };
  const w = A ? 28 : (WALL + 14) * 2;
  c.save();
  c.translate(8, 12);
  stroke(w, 'rgba(10,20,30,.35)');
  c.restore();
  stroke(w, '#23253a');
  c.save();
  c.translate(0, -7);
  stroke(w, T.wall[0]);
  stroke(w, T.wall[1], [60, 60]);
  c.restore();
  if (A) {
    c.save();
    c.clip(shape);
    c.fillStyle = T.road;
    c.fillRect(0, 0, WORLD_W, WORLD_H);
    // Checkerboard floor
    c.fillStyle = T.road2;
    for (let i = 0; i < 24; i++) for (let j = 0; j < 17; j++) if ((i + j) % 2) c.fillRect(A.x0 + i * 100, A.y0 + j * 104, 100, 104);
    if (track.floor) track.floor(c, A);
    else {
      c.strokeStyle = 'rgba(255,210,63,.5)';
      c.lineWidth = 12;
      c.beginPath();
      c.arc(1800, 1220, 300, 0, TAU);
      c.stroke();
    }
    c.restore();
    c.setLineDash([]);
    for (const b of A.blocks) {
      const ring = (dy, r, f) => { c.fillStyle = f; c.beginPath(); c.arc(b.x, b.y + dy, r, 0, TAU); c.fill(); };
      c.fillStyle = 'rgba(10,14,30,.35)';
      c.beginPath();
      c.arc(b.x + 12, b.y + 16, b.r, 0, TAU);
      c.fill();
      for (let h = 0; h <= 24; h += 6) ring(-h, b.r - 1, h % 12 ? '#3b3f5c' : '#1b1d2e');
      ring(-26, b.r - 1, T.wall[1]);
      for (let i = 0; i < 12; i += 2) {
        c.fillStyle = T.wall[0];
        c.beginPath();
        c.moveTo(b.x, b.y - 26);
        c.arc(b.x, b.y - 26, b.r - 1, (i / 12) * TAU, ((i + 1) / 12) * TAU);
        c.fill();
      }
      ring(-26, b.r * 0.62, '#2b2e48');
      ring(-26, b.r * 0.42, '#3d4268');
    }
  } else {
    stroke(WALL * 2, '#23253a');
    stroke(WALL * 2 - 6, T.verge);
    stroke((ROAD + 11) * 2, T.kerb[0]);
    stroke((ROAD + 11) * 2, T.kerb[1], [34, 34]);
    stroke(ROAD * 2, T.road);
    stroke(ROAD * 2 - 26, T.road2);
    stroke(5, T.line, [38, 46]);
    c.setLineDash([]);
    for (let i = 0; i < 2600; i++) {
      const p = track.place(rnd() * track.length, (rnd() * 2 - 1) * (ROAD - 6));
      c.fillStyle = rnd() > 0.5 ? 'rgba(255,255,255,.06)' : 'rgba(0,0,0,.09)';
      c.fillRect(p.x, p.y, 4 + rnd() * 6, 3 + rnd() * 3);
    }
    paintRoadMarks(c, track);
  }
  for (const o of track.slicks) {
    c.save();
    c.translate(o.x, o.y);
    c.rotate(o.a);
    c.fillStyle = '#15121d';
    c.beginPath();
    c.ellipse(0, 0, 42, 30, 0, 0, TAU);
    c.ellipse(30, 14, 16, 12, 0, 0, TAU);
    c.ellipse(-32, -13, 14, 10, 0, 0, TAU);
    c.fill();
    c.lineWidth = 5;
    c.lineCap = 'round';
    [['#7be0ff', 24, 3.4, 4.6], ['#ff8df0', 17, 3.5, 4.7], ['#ffe27a', 22, 0.4, 1.2]].forEach(([s, r, a, b]) => {
      c.strokeStyle = s;
      c.globalAlpha = 0.55;
      c.beginPath();
      c.ellipse(0, 0, r * 1.3, r * 0.9, 0, a, b);
      c.stroke();
    });
    c.restore();
  }

  // Scenery objects, back to front
  const things = [], [min, max, count] = { city: [55, 105, 150], crowd: [26, 34, 420] }[T.decor] || [26, 50, 170];
  for (let i = 0; i < 2600 && things.length < count; i++) {
    const x = rnd() * WORLD_W, y = rnd() * WORLD_H, r = min + rnd() * (max - min);
    if (clear(x, y) > r + 34 && ponds.every(p => Math.hypot(p.x - x, p.y - y) > p.r + r) &&
        things.every(t => Math.hypot(t.x - x, t.y - y) > (t.r + r) * (T.decor === 'city' ? 1.05 : 0.8))) things.push({ x, y, r, v: rnd() });
  }
  things.sort((a, b) => a.y - b.y).forEach(t => DECOR[T.decor](c, t, rnd));
}

function paintRoadMarks(c, track) {
  const at = (s, lat, fn) => {
    const p = track.place(s, lat);
    c.save();
    c.translate(p.x, p.y);
    c.rotate(p.a);
    fn();
    c.restore();
  };
  at(0, 0, () => {
    const q = ROAD / 7;
    for (let i = 0; i < 4; i++) for (let j = 0; j < 14; j++) {
      c.fillStyle = (i + j) % 2 ? '#fff' : '#16182a';
      c.fillRect((i - 2) * q, -ROAD + j * q, q, q);
    }
  });
  c.strokeStyle = 'rgba(255,255,255,.75)';
  c.lineWidth = 5;
  for (let i = 0; i < MAX_KARTS; i++) {
    at(-70 - Math.floor(i / 2) * 85 - (i % 2) * 30, i % 2 ? 48 : -48, () => {
      c.beginPath();
      c.moveTo(12, -26); c.lineTo(36, -26); c.lineTo(36, 26); c.lineTo(12, 26);
      c.stroke();
    });
  }
  c.fillStyle = 'rgba(255,255,255,.22)';
  for (let f = 0.035; f < 1; f += 0.083) {
    at(f * track.length, 0, () => {
      c.beginPath();
      c.moveTo(34, 0); c.lineTo(-6, -30); c.lineTo(-6, -11); c.lineTo(-40, -11);
      c.lineTo(-40, 11); c.lineTo(-6, 11); c.lineTo(-6, 30);
      c.closePath();
      c.fill();
    });
  }
}

const blobShadow = (c, t, k = 1) => {
  c.fillStyle = 'rgba(15,25,50,.24)';
  c.beginPath();
  c.ellipse(t.x + t.r * 0.45, t.y + t.r * 0.45, t.r * 1.05 * k, t.r * 0.8 * k, 0.5, 0, TAU);
  c.fill();
};
/* One painter per location. t = { x, y, r, v } with v a random 0..1. */
const DECOR = {
  trees(c, t) {
    const cols = t.v > 0.86 ? ['#c2557f', '#e57fa5', '#ffb0cb'] : t.v > 0.4 ? ['#1f7a3a', '#2f9a4a', '#52b85f'] : ['#2b6f45', '#3c8f57', '#63ad6e'];
    blobShadow(c, t);
    c.fillStyle = '#6b4a2d';
    c.fillRect(t.x - 5, t.y - 4, 10, t.r * 0.8);
    cols.forEach((f, i) => {
      c.fillStyle = f;
      c.beginPath();
      c.arc(t.x - i * t.r * 0.1, t.y - 8 - i * t.r * 0.24, t.r * (1 - i * 0.27), 0, TAU);
      c.fill();
    });
  },
  desert(c, t) {
    const { x, y, r } = t;
    blobShadow(c, t, 0.7);
    if (t.v < 0.45) { // rocks
      [['#8f5a34', 0], ['#b87846', -r * 0.2], ['#d29a62', -r * 0.38]].forEach(([f, dy], i) => {
        c.fillStyle = f;
        c.beginPath();
        c.ellipse(x - i * r * 0.08, y + dy, r * (0.85 - i * 0.2), r * (0.55 - i * 0.13), 0.2, 0, TAU);
        c.fill();
      });
      return;
    }
    c.lineCap = 'round';
    const arm = (w, col, off) => {
      c.strokeStyle = col;
      c.lineWidth = w;
      c.beginPath();
      c.moveTo(x + off, y + r * 0.3); c.lineTo(x + off, y - r * 1.2);
      c.moveTo(x + off, y - r * 0.2); c.lineTo(x + off - r * 0.6, y - r * 0.2); c.lineTo(x + off - r * 0.6, y - r * 0.75);
      c.moveTo(x + off, y - r * 0.45); c.lineTo(x + off + r * 0.6, y - r * 0.45); c.lineTo(x + off + r * 0.6, y - r * 0.95);
      c.stroke();
    };
    arm(r * 0.42, '#2f7a42', 0);
    arm(r * 0.14, '#5cb06a', -r * 0.07);
    c.lineCap = 'butt';
  },
  snow(c, t) {
    const { x, y, r } = t;
    blobShadow(c, t);
    c.fillStyle = '#5d4332';
    c.fillRect(x - 5, y, 10, r * 0.6);
    for (let i = 0; i < 3; i++) {
      const w = r * (1 - i * 0.26), base = y + r * 0.25 - i * r * 0.55;
      c.fillStyle = t.v > 0.5 ? '#256b5b' : '#2f7d68';
      c.beginPath();
      c.moveTo(x - w, base); c.lineTo(x, base - r * 0.95); c.lineTo(x + w, base);
      c.closePath();
      c.fill();
      c.fillStyle = '#fff';
      c.beginPath();
      c.moveTo(x - w * 0.55, base - r * 0.43); c.lineTo(x, base - r * 0.95); c.lineTo(x + w * 0.55, base - r * 0.43);
      c.quadraticCurveTo(x, base - r * 0.25, x - w * 0.55, base - r * 0.43);
      c.fill();
    }
  },
  city(c, t, rnd) {
    const { x, y } = t, w = t.r * 0.95, d = t.r * 0.6, h = t.r * (0.6 + t.v * 1.1);
    c.fillStyle = 'rgba(0,0,0,.4)';
    c.fillRect(x - w + 14, y - d + 18, w * 2, d * 2);
    const base = ['#3a3f78', '#4b3a78', '#2f4f7d', '#5b3a66'][Math.floor(t.v * 3.99)];
    c.fillStyle = base; // front wall
    c.fillRect(x - w, y + d - h, w * 2, h);
    for (let i = 0; i < 5; i++) for (let j = 0; j < Math.floor(h / 20); j++) {
      c.fillStyle = rnd() > 0.45 ? ['#ffd86b', '#fff0b8', '#7fe3ff'][Math.floor(rnd() * 3)] : 'rgba(0,0,0,.3)';
      c.fillRect(x - w + 10 + i * ((w * 2 - 14) / 5), y + d - h + 8 + j * 20, (w * 2 - 14) / 5 - 8, 10);
    }
    c.fillStyle = 'rgba(255,255,255,.12)'; // roof
    c.fillRect(x - w, y - d - h + d * 0.6, w * 2, d * 1.4);
    c.fillStyle = base;
    c.globalAlpha = 0.85;
    c.fillRect(x - w + 5, y - d - h + d * 0.6 + 5, w * 2 - 10, d * 1.4 - 10);
    c.globalAlpha = 1;
    c.fillStyle = t.v > 0.5 ? '#ff3fa4' : '#27d8ff';
    c.fillRect(x - w, y + d - h - 3, w * 2, 4);
  },
  volcano(c, t) {
    const { x, y, r } = t;
    blobShadow(c, t);
    if (t.v < 0.62) { DECOR.rock(c, t, ['#241a20', '#40303a', '#5b4650']); return; }
    c.fillStyle = '#2c1f25'; // a small smoking cone
    c.beginPath();
    c.moveTo(x - r * 1.1, y + r * 0.6); c.lineTo(x - r * 0.35, y - r); c.lineTo(x + r * 0.35, y - r); c.lineTo(x + r * 1.1, y + r * 0.6);
    c.fill();
    c.fillStyle = '#4a343b';
    c.beginPath();
    c.moveTo(x - r * 1.1, y + r * 0.6); c.lineTo(x - r * 0.35, y - r); c.lineTo(x, y - r); c.lineTo(x - r * 0.1, y + r * 0.6);
    c.fill();
    c.fillStyle = '#ff6a1f';
    c.beginPath();
    c.ellipse(x, y - r, r * 0.35, r * 0.13, 0, 0, TAU);
    c.moveTo(x - 4, y - r); c.lineTo(x + r * 0.3, y - r * 0.1); c.lineTo(x + 6, y - r);
    c.fill();
  },
  rock(c, { x, y, r }, cols) {
    cols.forEach((f, i) => {
      c.fillStyle = f;
      c.beginPath();
      c.ellipse(x - i * r * 0.1, y - i * r * 0.2, r * (0.9 - i * 0.22), r * (0.62 - i * 0.15), 0.2, 0, TAU);
      c.fill();
    });
  },
  beach(c, t) {
    const { x, y, r } = t;
    blobShadow(c, t);
    if (t.v < 0.4) { // parasol
      for (let i = 0; i < 8; i++) {
        c.fillStyle = i % 2 ? '#fff' : ['#ff6f61', '#1fb5c9', '#ffb51f'][Math.floor(t.v * 7.4)];
        c.beginPath();
        c.moveTo(x, y - 8);
        c.arc(x, y - 8, r * 0.95, (i / 8) * TAU, ((i + 1) / 8) * TAU);
        c.fill();
      }
      c.fillStyle = '#fff';
      c.beginPath();
      c.arc(x, y - 8, 5, 0, TAU);
      c.fill();
      return;
    }
    c.strokeStyle = '#8a5f35'; // palm
    c.lineWidth = r * 0.22;
    c.beginPath();
    c.moveTo(x, y + r * 0.6);
    c.quadraticCurveTo(x + r * 0.2, y - r * 0.2, x - r * 0.05, y - r * 0.8);
    c.stroke();
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * TAU + t.v * 3;
      c.fillStyle = i % 2 ? '#2f9a4a' : '#45b85c';
      c.beginPath();
      c.ellipse(x + Math.cos(a) * r * 0.55, y - r * 0.8 + Math.sin(a) * r * 0.42, r * 0.62, r * 0.17, a * 0.85, 0, TAU);
      c.fill();
    }
    c.fillStyle = '#7a4a22';
    c.beginPath();
    c.arc(x - 4, y - r * 0.76, r * 0.12, 0, TAU);
    c.arc(x + 6, y - r * 0.72, r * 0.12, 0, TAU);
    c.fill();
  },
  planets(c, t) {
    const { x, y } = t, r = t.r * 0.8;
    if (t.v < 0.45) { DECOR.rock(c, { x, y, r: t.r * 0.8 }, ['#2c2a55', '#4a4680', '#6d67a8']); return; }
    const [a, b] = [['#ff8a5c', '#c4503a'], ['#5ce1ff', '#2a7fc0'], ['#ffd23f', '#c98a1f'], ['#c78bff', '#7a3fd0']][Math.floor(t.v * 37) % 4];
    c.fillStyle = b;
    c.beginPath();
    c.arc(x, y, r, 0, TAU);
    c.fill();
    c.fillStyle = a;
    c.beginPath();
    c.arc(x - r * 0.18, y - r * 0.18, r * 0.8, 0, TAU);
    c.fill();
    if (t.v < 0.7) return;
    c.strokeStyle = 'rgba(255,255,255,.75)';
    c.lineWidth = r * 0.16;
    c.beginPath();
    c.ellipse(x, y, r * 1.55, r * 0.45, -0.35, -0.35, Math.PI + 0.35);
    c.stroke();
  },
  crowd(c, t) {
    const col = COLORS[Math.floor(t.v * 7.99)];
    blobShadow(c, t, 0.6);
    c.fillStyle = col.dark;
    c.beginPath();
    c.ellipse(t.x, t.y, t.r * 0.62, t.r * 0.42, 0, 0, TAU);
    c.fill();
    c.fillStyle = col.main;
    c.beginPath();
    c.ellipse(t.x, t.y - 5, t.r * 0.58, t.r * 0.38, 0, 0, TAU);
    c.fill();
    c.fillStyle = ['#f3c9a0', '#c98f63', '#8a5a3c'][Math.floor(t.v * 97) % 3];
    c.beginPath();
    c.arc(t.x, t.y - 14, t.r * 0.33, 0, TAU);
    c.fill();
  }
};


class Renderer {
  constructor(canvas, track) {
    this.cv = canvas;
    this.c = canvas.getContext('2d', { alpha: false });
    this.bg = new Backdrop();
    this.setTrack(track);
    this.flash = 0;
    this.parts = [];
    this.skids = [];
    this.cam = { x: WORLD_W / 2, y: WORLD_H / 2, z: 0.4 };
    this.hudFraction = 0; // share of the width covered by the leaderboard (right)
    this.t = 0;
    this.quality = 1;
    this.frameAvg = 1 / 60;
    this.slowFor = 0;
    this.resize();
    window.addEventListener('resize', () => this.resize());
  }
  resize() {
    const w = Math.max(1, innerWidth), h = Math.max(1, innerHeight);
    const q = Math.min(devicePixelRatio || 1, 2, Math.max(1, 1920 / w)) * this.quality;
    if (this.q) this.cam.z *= q / this.q;
    this.q = q;
    this.cv.width = Math.round(w * q);
    this.cv.height = Math.round(h * q);
  }
  // Slow screens (smart TVs): lower the resolution until the frame rate holds.
  adapt(dt) {
    if (dt <= 0 || dt > 0.25 || document.hidden || this.quality <= 0.5) return;
    this.frameAvg = lerp(this.frameAvg, dt, 0.05);
    this.slowFor = this.frameAvg > 1 / 42 ? this.slowFor + dt : 0;
    if (this.slowFor > 1.5) {
      this.quality = Math.max(0.5, this.quality * 0.8);
      this.frameAvg = 1 / 60;
      this.slowFor = 0;
      this.resize();
    }
  }
  setTrack(track) {
    if (this.track === track) return;
    this.track = track;
    this.bg.paint(track);
  }
  clear() { this.parts.length = 0; this.skids.length = 0; }

  camTarget(race, a) {
    const vw = this.cv.width * (1 - this.hudFraction), vh = this.cv.height;
    const fit = Math.min(vw / WORLD_W, vh / WORLD_H);
    if (race.demo) return { x: WORLD_W / 2, y: WORLD_H / 2, z: Math.max(this.cv.width / WORLD_W, vh / WORLD_H) * 1.02, vw };
    if (race.frame) { const f = race.frame; return { x: f.x, y: f.y, z: Math.min(vw / f.w, vh / f.h), vw }; }
    let ks = race.karts.filter(k => !k.finished && !k.out);
    if (!ks.length) ks = race.karts;
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    for (const k of ks) {
      const x = lerp(k.ox, k.x, a), y = lerp(k.oy, k.y, a);
      x0 = Math.min(x0, x, x + k.vx * 0.35); x1 = Math.max(x1, x, x + k.vx * 0.35);
      y0 = Math.min(y0, y, y + k.vy * 0.35); y1 = Math.max(y1, y, y + k.vy * 0.35);
    }
    const pad = 250;
    const z = clamp(Math.min(vw / (x1 - x0 + pad * 2), vh / (y1 - y0 + pad * 2)), fit, 1.15 * this.q);
    const hw = vw / 2 / z, hh = vh / 2 / z;
    return {
      x: hw * 2 >= WORLD_W ? WORLD_W / 2 : clamp((x0 + x1) / 2, hw, WORLD_W - hw),
      y: hh * 2 >= WORLD_H ? WORLD_H / 2 : clamp((y0 + y1) / 2, hh, WORLD_H - hh),
      z, vw
    };
  }
  snap(race) { const t = this.camTarget(race, 1); Object.assign(this.cam, { x: t.x, y: t.y, z: t.z }); }

  spawn(p) {
    if (this.parts.length > 500) this.parts.shift();
    this.parts.push(Object.assign({ vx: 0, vy: 0, life: 0.5, age: 0, r: 5, grow: 0, color: '#fff' }, p));
  }
  burst(x, y, n, colors, speed = 220, r = 6) {
    for (let i = 0; i < n; i++) {
      const a = rand(0, TAU), v = rand(0.3, 1) * speed;
      this.spawn({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: rand(0.3, 0.7), r: rand(0.5, 1) * r, grow: -6, color: colors[i % colors.length] });
    }
  }
  onEvent(type, k, d) {
    if (type === 'spark') this.burst(d.x, d.y, d.n, d.colors, d.speed, 8);
    else if (type === 'hit') this.burst(k.x, k.y, 22, ['#fff', '#ffd23f', '#ff7b2e'], 300, 8);
    else if (type === 'bump') this.burst(d.x, d.y, 8, ['#fff', '#ffe58a'], 180, 4);
    else if (type === 'wall') this.burst(k.x, k.y, 7, ['#fff', '#c9cede'], 150, 4);
    else if (type === 'pickup' || type === 'smash') this.burst(d.x, d.y, 16, ['#ffd23f', '#5ce1ff', '#ff74b8', '#fff'], 260, 7);
    else if (type === 'break') this.burst(d.x, d.y, 14, [d.type === 'red' ? '#f0413a' : '#2fc65b', '#fff6dc'], 240, 7);
    else if (type === 'block') this.burst(k.x, k.y, 20, ['#a5e4ff', '#39b9ff', '#fff'], 280, 7);
    else if (type === 'pop') this.burst(k.x, k.y - 40, 16, [COLORS[k.color].main, '#fff'], 260, 7);
    else if (type === 'out') this.burst(k.x, k.y, 60, [COLORS[k.color].main, '#ffd23f', '#fff'], 460, 10);
    else if (type === 'ink') this.burst(k.x, k.y, 26, ['#2a2140', '#46366b'], 240, 11);
    else if (type === 'use' && d === 'lightning') this.flash = 0.55;
    else if (type === 'finish') this.burst(k.x, k.y, 50, COLORS.map(c => c.main), 420, 8);
  }

  // Per-frame exhaust: flames, drift sparks, grass dust, skid marks.
  trail(race, dt) {
    for (const k of race.karts) {
      if (k.out) continue;
      const fx = Math.cos(k.a), fy = Math.sin(k.a);
      const bx = k.x - fx * 28, by = k.y - fy * 28;
      if (k.boost > 0) {
        for (let i = 0; i < 2; i++) {
          this.spawn({ x: bx + rand(-6, 6), y: by - 6 + rand(-6, 6), vx: k.vx * 0.3 - fx * rand(60, 200), vy: k.vy * 0.3 - fy * rand(60, 200), life: rand(0.15, 0.38), r: rand(7, 13), grow: -22, color: ['#fff2a8', '#ffc22e', '#ff7a1a', '#f0413a'][Math.floor(rand(0, 4))] });
        }
      }
      if (k.star > 0 && Math.random() < 0.6) this.spawn({ x: k.x + rand(-24, 24), y: k.y + rand(-24, 24), life: 0.45, r: rand(3, 7), grow: -10, color: `hsl(${Math.floor(rand(0, 360))} 95% 65%)` });
      if (k.stall > 0 && Math.random() < 0.5) this.spawn({ x: bx, y: by, vx: rand(-30, 30), vy: rand(-60, -20), life: 0.7, r: 7, grow: 18, color: 'rgba(60,62,80,.6)' });
      const lvl = race.driftLevel(k);
      if (lvl) {
        const col = [null, ['#fff', '#d7dcec'], ['#4fc3ff', '#d2f1ff'], ['#ff9a2e', '#ffe27a']][lvl];
        for (const side of [-15, 15]) {
          const wx = k.x - fx * 18 - fy * side, wy = k.y - fy * 18 + fx * side;
          if (Math.random() < 0.7) this.spawn({ x: wx, y: wy, vx: -fx * 90 + rand(-90, 90), vy: -fy * 90 + rand(-90, 90), life: rand(0.12, 0.32), r: lvl > 1 ? rand(3, 6) : rand(2, 4), grow: -8, color: col[Math.random() < 0.6 ? 0 : 1] });
          const last = side < 0 ? 'skidA' : 'skidB';
          if (k[last]) this.skids.push({ x0: k[last].x, y0: k[last].y, x1: wx, y1: wy, age: 0 });
          k[last] = { x: wx, y: wy };
        }
      } else k.skidA = k.skidB = null;
      if (k.onGrass && Math.abs(k.vf) > 60 && Math.random() < 0.4) {
        this.spawn({ x: bx, y: by, vx: rand(-40, 40), vy: rand(-40, 40), life: 0.5, r: 5, grow: 12, color: this.track.theme.dust });
      }
    }
    for (const s of race.shells) {
      if (Math.random() < 0.5) this.spawn({ x: s.x, y: s.y, life: 0.3, r: 7, grow: -14, color: s.type === 'red' ? '#ff9b94' : '#a5f5b8' });
    }
    for (const p of this.parts) {
      p.age += dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.r = Math.max(0, p.r + p.grow * dt);
    }
    this.parts = this.parts.filter(p => p.age < p.life);
    for (const s of this.skids) s.age += dt;
    this.skids = this.skids.filter(s => s.age < 4).slice(-500);
  }

  draw(race, alpha, dt) {
    const c = this.c, cam = this.cam;
    this.t += dt;
    this.trail(race, dt);
    const T = this.camTarget(race, alpha);
    const kp = 1 - Math.exp(-3.2 * dt), kz = 1 - Math.exp(-(T.z < cam.z ? 3.5 : 1.6) * dt);
    cam.x = lerp(cam.x, T.x, kp);
    cam.y = lerp(cam.y, T.y, kp);
    cam.z = lerp(cam.z, T.z, kz);
    // While zooming, never show past the edge of the world.
    const hw = T.vw / 2 / cam.z, hh = this.cv.height / 2 / cam.z;
    if (!race.demo && hw * 2 < WORLD_W) cam.x = clamp(cam.x, hw, WORLD_W - hw);
    if (!race.demo && hh * 2 < WORLD_H) cam.y = clamp(cam.y, hh, WORLD_H - hh);

    c.setTransform(1, 0, 0, 1, 0, 0);
    c.fillStyle = this.track.theme.ground;
    c.fillRect(0, 0, this.cv.width, this.cv.height);
    // The free area is on the left; the leaderboard covers the right edge.
    c.setTransform(cam.z, 0, 0, cam.z, T.vw / 2 - cam.x * cam.z, this.cv.height / 2 - cam.y * cam.z);
    c.drawImage(cam.z < this.bg.scale * 0.55 ? this.bg.half : this.bg.canvas, 0, 0, WORLD_W, WORLD_H);

    race.drawUnder?.(c, alpha, this.t);
    this.drawPads();
    c.lineWidth = 7;
    c.lineCap = 'round';
    for (const s of this.skids) {
      c.strokeStyle = `rgba(20,20,32,${0.4 * (1 - s.age / 4)})`;
      c.beginPath();
      c.moveTo(s.x0, s.y0);
      c.lineTo(s.x1, s.y1);
      c.stroke();
    }
    // Far-out camera: enlarge karts and items a bit so they stay readable.
    const zoom = cam.z / this.q, S = clamp(0.72 / zoom, 1, 1.45);
    for (const h of race.hazards) {
      const s = 46 * S * (h.drop > 0 ? 1.4 : Math.min(1, h.age * 6 + 0.3));
      if (h.drop > 0) {
        c.fillStyle = 'rgba(10,14,30,.35)';
        c.beginPath();
        c.ellipse(h.x, h.y + 6, 24 * S, 12 * S, 0, 0, TAU);
        c.fill();
      }
      c.save();
      c.translate(h.x, h.y - Math.max(0, h.drop || 0) * 620);
      c.rotate(h.rot);
      c.drawImage(itemImages[h.type], -s / 2, -s / 2, s, s);
      c.restore();
    }
    this.drawBoxes(race, S);
    for (const s of race.shells) {
      const x = lerp(s.ox, s.x, alpha), y = lerp(s.oy, s.y, alpha), z = 42 * S;
      c.fillStyle = 'rgba(10,14,30,.3)';
      c.beginPath();
      c.ellipse(x + 3, y + 12, z * 0.42, z * 0.22, 0, 0, TAU);
      c.fill();
      c.save();
      c.translate(x, y - 4);
      c.rotate(Math.sin(this.t * 24) * 0.3);
      c.drawImage(itemImages[s.type], -z / 2, -z / 2, z, z);
      c.restore();
    }
    const ks = race.karts.filter(k => !k.out).sort((a, b) => a.y - b.y);
    for (const k of ks) {
      if (!k.magnet) continue;
      c.lineCap = 'round';
      c.setLineDash([16, 18]);
      c.lineDashOffset = this.t * 160;
      for (const [w, f] of [[13, 'rgba(240,65,58,.45)'], [5, '#fff']]) {
        c.lineWidth = w;
        c.strokeStyle = f;
        c.beginPath();
        c.moveTo(k.x, k.y);
        c.lineTo(k.magTo.x, k.magTo.y);
        c.stroke();
      }
      c.setLineDash([]);
    }
    for (const k of ks) {
      const x = lerp(k.ox, k.x, alpha), y = lerp(k.oy, k.y, alpha) - 24 * S * Math.min(1, (k.air || 0) * 5);
      let a = k.oa + wrapAngle(k.a - k.oa) * alpha + k.drift * 0.32;
      if (k.spin > 0) a += (1 - k.spin / k.spinDur) * TAU * (k.spinDur > 1 ? 3 : 2);
      c.save();
      c.translate(x, y);
      if (k.safe > 0 && k.spin <= 0 && Math.sin(this.t * 30) > 0.2) c.globalAlpha = 0.5;
      const size = S * race.size * (k.shrink > 0 ? 0.5 : 1);
      if (k.team !== null) {
        c.strokeStyle = TEAMS[k.team].color;
        c.lineWidth = 6 * S;
        c.beginPath();
        c.ellipse(0, 4 * S, 42 * size, 34 * size, 0, 0, TAU);
        c.stroke();
      }
      if (k.star > 0) {
        c.fillStyle = `hsl(${(this.t * 500) % 360} 95% 65% / .5)`;
        c.beginPath();
        c.arc(0, -4 * S, 42 * S, 0, TAU);
        c.fill();
      }
      if (k.ghost > 0) c.globalAlpha = k.ghost > 1.2 || Math.sin(this.t * 22) > 0 ? 0.38 : 0.75;
      drawKart(c, k.color, a, k.steer, size, k.kart, k.char, k.hat);
      if (k.shield > 0 && (k.shield > 2 || Math.sin(this.t * 20) > 0)) {
        c.fillStyle = 'rgba(90,200,255,.25)';
        c.strokeStyle = '#a5e4ff';
        c.lineWidth = 4 * S;
        c.beginPath();
        c.arc(0, -5 * S, 40 * S, 0, TAU);
        c.fill();
        c.stroke();
      }
      for (let i = 0; i < k.balloons; i++) {
        const ox = (i - (k.balloons - 1) / 2) * 20 * S, oy = -46 * S + Math.sin(this.t * 3 + i + k.color) * 3;
        c.strokeStyle = 'rgba(255,255,255,.7)';
        c.lineWidth = 1.5 * S;
        c.beginPath();
        c.moveTo(0, -12 * S);
        c.lineTo(ox, oy + 10 * S);
        c.stroke();
        c.fillStyle = COLORS[k.color].main;
        c.strokeStyle = COLORS[k.color].dark;
        c.beginPath();
        c.ellipse(ox, oy, 9 * S, 11 * S, 0, 0, TAU);
        c.fill();
        c.stroke();
        c.fillStyle = 'rgba(255,255,255,.65)';
        c.beginPath();
        c.arc(ox - 3 * S, oy - 4 * S, 2.6 * S, 0, TAU);
        c.fill();
      }
      c.restore();
    }
    for (const p of this.parts) {
      c.globalAlpha = 1 - p.age / p.life;
      c.fillStyle = p.color;
      c.beginPath();
      c.arc(p.x, p.y, p.r * S, 0, TAU);
      c.fill();
    }
    c.globalAlpha = 1;
    race.drawOver?.(c, alpha, this.t, S);
    for (const k of ks) k.tall = k.balloons > 0 || (k.hat > 0 && k.hat !== 2) || race.crown?.by === k || race.holder === k;
    this.hideItems = !!race.dash; // everybody always has the dash button
    if (!race.demo) this.drawLabels(ks, alpha, S);
    if (race.dark && race.phase !== 'countdown') this.drawDark(race, T.vw);
    if (this.flash > 0) {
      c.setTransform(1, 0, 0, 1, 0, 0);
      c.fillStyle = `rgba(255,255,230,${this.flash})`;
      c.fillRect(0, 0, this.cv.width, this.cv.height);
      this.flash -= dt * 1.2;
    }
  }

  // The lights go out: only circles around the karts stay visible.
  drawDark(race, vw) {
    const n = this.night ||= document.createElement('canvas'), q = 0.25, cam = this.cam, c = n.getContext('2d');
    const w = Math.ceil(this.cv.width * q), h = Math.ceil(this.cv.height * q);
    if (n.width !== w || n.height !== h) { n.width = w; n.height = h; }
    c.globalCompositeOperation = 'source-over';
    c.clearRect(0, 0, w, h);
    c.fillStyle = 'rgba(7,8,22,.95)';
    c.fillRect(0, 0, w, h);
    c.globalCompositeOperation = 'destination-out';
    for (const o of race.lights()) {
      const x = ((o.x - cam.x) * cam.z + vw / 2) * q, y = ((o.y - cam.y) * cam.z + this.cv.height / 2) * q, r = o.r * cam.z * q;
      const g = c.createRadialGradient(x, y, r * 0.35, x, y, r);
      g.addColorStop(0, '#000');
      g.addColorStop(1, 'rgba(0,0,0,0)');
      c.fillStyle = g;
      c.fillRect(x - r, y - r, r * 2, r * 2);
    }
    this.c.setTransform(1, 0, 0, 1, 0, 0);
    this.c.drawImage(n, 0, 0, this.cv.width, this.cv.height);
  }

  drawPads() {
    const c = this.c;
    for (const p of this.track.pads) {
      c.save();
      c.translate(p.x, p.y);
      c.rotate(p.a);
      c.fillStyle = '#ff7a1a';
      roundRect(c, -48, -36, 96, 72, 10);
      c.fill();
      c.clip();
      c.fillStyle = '#ffe04a';
      const off = (this.t * 70) % 34;
      for (let x = -90; x < 60; x += 34) {
        c.beginPath();
        c.moveTo(x + off, -36); c.lineTo(x + off + 15, -36); c.lineTo(x + off + 37, 0);
        c.lineTo(x + off + 15, 36); c.lineTo(x + off, 36); c.lineTo(x + off + 22, 0);
        c.closePath();
        c.fill();
      }
      c.restore();
    }
  }

  drawBoxes(race, S) {
    const c = this.c;
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.font = '900 27px Rubik, Arial, sans-serif';
    race.boxes.forEach((b, i) => {
      if (b.wait > 0) return;
      const grow = b.born < 0 ? 1 : clamp((race.time - b.born) * 4, 0, 1);
      const hop = Math.sin(this.t * 3 + i) * 4;
      c.fillStyle = 'rgba(10,14,30,.3)';
      c.beginPath();
      c.ellipse(b.x + 4, b.y + 14, 19 * S * grow, 9 * S * grow, 0, 0, TAU);
      c.fill();
      c.save();
      c.translate(b.x, b.y - 8 + hop);
      c.scale(S * grow, S * grow);
      c.rotate(Math.sin(this.t * 2 + i) * 0.16);
      c.fillStyle = `hsl(${(this.t * 70 + i * 40) % 360} 85% 42%)`;
      roundRect(c, -18, -13, 36, 36, 7);
      c.fill();
      c.fillStyle = `hsl(${(this.t * 70 + i * 40) % 360} 90% 62%)`;
      roundRect(c, -18, -19, 36, 36, 7);
      c.fill();
      c.strokeStyle = 'rgba(255,255,255,.9)';
      c.lineWidth = 3;
      c.stroke();
      c.fillStyle = '#fff';
      c.fillText('?', 0, 1);
      c.restore();
    });
  }

  drawLabels(ks, alpha, S) {
    const c = this.c, u = this.q / this.cam.z; // u = one CSS pixel in world units
    const size = Math.max(15, innerHeight / 52) * u;
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.direction = 'rtl';
    c.font = `700 ${size}px Rubik, Arial, sans-serif`;
    for (const k of ks) {
      const x = lerp(k.ox, k.x, alpha), y = lerp(k.oy, k.y, alpha) - (k.tall ? 62 : 38) * S - size * 0.6;
      const w = c.measureText(k.name).width + size * 0.9;
      c.fillStyle = 'rgba(18,20,38,.78)';
      roundRect(c, x - w / 2, y - size * 0.7, w, size * 1.4, size * 0.4);
      c.fill();
      c.fillStyle = k.team !== null ? TEAMS[k.team].color : COLORS[k.color].main;
      c.fillRect(x - w / 2 + size * 0.4, y + size * 0.52, w - size * 0.8, size * 0.13);
      c.fillStyle = '#fff';
      c.fillText(k.name, x, y);
      if (k.wrong > 0.6 && !this.auto(k)) {
        c.fillStyle = '#ffd23f';
        c.fillText('כיוון הפוך!', x, y - size * 1.5);
      } else if (k.item && !this.hideItems) {
        const s = size * 1.9;
        c.drawImage(itemImages[k.item], x - s / 2, y - size * 0.8 - s, s, s);
      }
    }
  }
  auto(k) { return k.bot || k.offline || k.finished; }
}

/* ===================== 8. TV APP ========================================== */
const ROOM_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // no 0/O/1/I mix-ups
const BOT_NAMES = ['בורג', 'צמיגי', 'טורבינה', 'בלמס', 'ניטרו', 'גלגלון', 'פנצ׳ר', 'קפיץ'];
const RANK_HE = ['', 'ראשון', 'שני', 'שלישי', 'רביעי', 'חמישי', 'שישי', 'שביעי', 'שמיני'];
const fmtTime = t => `${Math.floor(t / 60)}:${(t % 60).toFixed(2).padStart(5, '0')}`;

/* A row of mutually exclusive buttons. Returns a function that marks the active one. */
function segment(el, labels, pick) {
  const buttons = labels.map((text, i) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.textContent = text;
    b.addEventListener('click', () => pick(i));
    return b;
  });
  el.classList.add('segment');
  el.replaceChildren(...buttons);
  return active => buttons.forEach((b, i) => b.setAttribute('aria-pressed', String(i === active)));
}
/* The game picker: one tile per game. Same contract as segment(). */
function gameGrid(box, pick) {
  const tiles = MODE_IDS.map((id, i) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.innerHTML = `<svg viewBox="0 0 64 64" aria-hidden="true">${MODES[id].svg}</svg>`;
    b.append(Object.assign(document.createElement('span'), { textContent: MODES[id].name }));
    if (id === 'party') b.className = 'wide';
    b.addEventListener('click', () => pick(i));
    return b;
  });
  box.classList.add('games');
  box.replaceChildren(...tiles);
  return active => tiles.forEach((b, i) => b.setAttribute('aria-pressed', String(i === active)));
}
const el = (tag, cls, text) => {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text != null) e.textContent = text;
  return e;
};
const VOTE_TIME = 15, PARTY_LENGTHS = [5, 10];
/* A voting card for a track or for a game. */
function voteCard(o, w, h) {
  const b = el('button', 'track-card');
  if (o.pts) {
    const cv = el('canvas');
    cv.width = w;
    cv.height = h;
    trackThumb(cv, o);
    b.append(cv, el('b', '', o.name));
  } else {
    b.innerHTML = `<svg viewBox="0 0 64 64" aria-hidden="true">${MODES[o.id].svg}</svg>`;
    b.append(el('b', '', o.name), el('small', '', MODES[o.id].how));
  }
  return b;
}

/* Tiles that switch games in and out of the party. Returns a painter: list of ids -> marks. */
const PARTY_GAMES = MODE_IDS.filter(id => id !== 'party' && id !== 'cup');
const POOL_SETS = [['הכול', () => true], ['רק נהיגה', id => MODES[id].pad === 'drive'], ['בלי נהיגה', id => MODES[id].pad !== 'drive']];
function poolGrid(box, sets, pick) {
  const tiles = PARTY_GAMES.map((id, i) => {
    const b = el('button');
    b.type = 'button';
    b.innerHTML = `<svg viewBox="0 0 64 64" aria-hidden="true">${MODES[id].svg}</svg>`;
    b.append(el('span', '', MODES[id].name));
    b.addEventListener('click', () => pick(i));
    return b;
  });
  box.classList.add('games', 'pool');
  box.replaceChildren(...tiles);
  sets.replaceChildren(...POOL_SETS.map(([name], i) => {
    const b = el('button', '', name);
    b.type = 'button';
    b.addEventListener('click', () => pick(-1 - i));
    return b;
  }));
  return ids => tiles.forEach((b, i) => b.setAttribute('aria-pressed', String(ids.includes(PARTY_GAMES[i]))));
}

/* --- the summary picture --------------------------------------------------
   d: { title, sub, date, rows: [{ id, n: name, c: color, k: kart, h: char, t: hat, p: points }],
        awards: [{ i: row index, title, text }] }.  faces: Map(id -> selfie canvas) or null */
function drawRecap(cv, d, faces) {
  const extra = Math.ceil(Math.max(0, d.rows.length - 3) / 3) * 70 + Math.ceil(d.awards.length / 2) * 156;
  const W = cv.width = 1080, H = cv.height = 880 + Math.max(60, extra + 18), c = cv.getContext('2d');
  const text = (str, x, y, size, color, max = 900, font = 'Rubik', align = 'center') => {
    c.font = `${font === 'Rubik' ? 900 : 700} ${size}px ${font}, Arial, sans-serif`;
    const w = c.measureText(str).width;
    if (w > max) c.font = c.font.replace(/[\d.]+px/, `${size * max / w}px`);
    c.textAlign = align;
    c.fillStyle = color;
    c.fillText(str, x, y);
  };
  const kart = (row, x, y, S, a) => {
    c.save();
    c.translate(x, y);
    drawKart(c, row.c, a, 0, S, row.k, faces?.get(row.id) || row.h, row.t);
    c.restore();
  };
  c.direction = 'rtl';
  c.textBaseline = 'middle';
  c.fillStyle = '#1d2038';
  c.fillRect(0, 0, W, H);
  c.save(); // slanted light stripes
  c.rotate(-0.35);
  c.fillStyle = 'rgba(255,255,255,.035)';
  for (let x = -800; x < W + 400; x += 150) c.fillRect(x, -200, 75, H + 800);
  c.restore();
  for (let i = 0; i < 54; i++) { c.fillStyle = i % 2 ? '#fff' : '#e8362f'; c.fillRect(i * 40, 0, 40, 26); c.fillRect(i * 40, H - 26, 40, 26); }
  for (let i = 0; i < 70; i++) {
    c.save();
    c.translate((i * 397) % W, 320 + ((i * 251) % 380));
    c.rotate(i);
    c.fillStyle = COLORS[i % 8].main;
    c.fillRect(-7, -11, 14, 22);
    c.restore();
  }
  text('קארט פארטי', W / 2, 92, 74, '#fff8e7', 900, 'Karantina');
  text(d.title, W / 2, 192, 118, '#ffd23f', 980, 'Karantina');
  text(`${d.sub} · ${d.date}`, W / 2, 272, 34, '#b9bddb');
  const top = 730;
  for (const [i, x, h] of [[1, W / 2 + 310, 145], [2, W / 2 - 310, 105], [0, W / 2, 205]]) {
    const row = d.rows[i];
    if (!row) continue;
    c.fillStyle = COLORS[row.c].main;
    c.beginPath();
    c.roundRect(x - 148, top - h, 296, h, [24, 24, 0, 0]);
    c.fill();
    text(String(i + 1), x, top - h / 2 + 6, 92, '#1d2038');
    kart(row, x + 6, top - h - 105, i ? 2.3 : 2.8, i === 2 ? -2.6 : -0.55);
    c.lineJoin = 'round';
    text(row.n, x, top + 40, 46, '#fff8e7', 290);
    text(`${row.p} נקודות`, x, top + 86, 30, '#b9bddb', 290);
  }
  const rest = d.rows.slice(3);
  rest.forEach((row, i) => {
    const cols = Math.min(3, rest.length), line = Math.floor(i / 3), inLine = Math.min(3, rest.length - line * 3);
    const x = W / 2 + ((inLine - 1) / 2 - (i % 3)) * 330, y = 890 + line * 70;
    c.fillStyle = '#2b2f4e';
    roundRect(c, x - 155, y - 30, 310, 60, 14);
    c.fill();
    c.fillStyle = COLORS[row.c].main;
    c.fillRect(x - 141, y + 23, 282, 6);
    text(`${i + 4}. ${row.n} · ${row.p}`, x, y - 2, 28, '#fff8e7', 280);
  });
  const y0 = 878 + Math.ceil(rest.length / 3) * 70;
  d.awards.forEach((a, i) => {
    const row = d.rows[a.i], x = W / 2 + (i % 2 ? -1 : 1) * 250, y = y0 + 65 + Math.floor(i / 2) * 156;
    c.fillStyle = '#fff8e7';
    roundRect(c, x - 236, y - 68, 472, 138, 20);
    c.fill();
    c.fillStyle = COLORS[row.c].main;
    c.fillRect(x + 214, y - 48, 10, 98);
    kart(row, x + 142, y + 22, 1.5, -0.55);
    text(a.title, x + 72, y - 38, 32, '#a3271f', 285, 'Rubik', 'right');
    text(row.n, x + 72, y + 4, 38, '#1d2038', 285, 'Rubik', 'right');
    text(a.text, x + 72, y + 42, 26, '#4a4f73', 285, 'Rubik', 'right');
  });
}
/* The picture on a sheet of its own, with sharing and saving. Selfies are left
   out until somebody ticks the box. */
class RecapView {
  constructor(label) {
    $('recap-face-text').textContent = label;
    $('recap-close').addEventListener('click', () => this.close());
    $('recap-face').addEventListener('change', () => this.paint());
    $('recap-share').addEventListener('click', async () => {
      try { await navigator.share({ files: [this.file] }); } catch { /* closed without sharing */ }
    });
    $('recap-save').addEventListener('click', () => {
      const a = el('a'), url = URL.createObjectURL(this.file);
      a.href = url;
      a.download = this.file.name;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 5000);
    });
  }
  open(data, faces) {
    this.data = data;
    this.faces = faces;
    $('recap-face').checked = false;
    $('recap-face-row').hidden = !data.rows.some(r => faces.has(r.id));
    $('recap').hidden = false;
    this.paint();
  }
  async paint() {
    const cv = $('recap-cv'), n = this.job = (this.job || 0) + 1;
    $('recap-share').disabled = $('recap-save').disabled = true;
    await Promise.all(['900 40px Rubik', '700 40px Karantina'].map(f => document.fonts.load(f, 'א').catch(() => {})));
    if (n !== this.job || !this.data) return;
    drawRecap(cv, this.data, $('recap-face').checked ? this.faces : null);
    const blob = await new Promise(ok => cv.toBlob(ok, 'image/png'));
    if (n !== this.job || !blob) return;
    this.file = new File([blob], 'kart-party.png', { type: 'image/png' });
    $('recap-save').disabled = $('recap-share').disabled = false;
    $('recap-share').hidden = !navigator.canShare?.({ files: [this.file] });
  }
  close() {
    this.job = (this.job || 0) + 1;
    this.data = this.faces = this.file = null;
    $('recap').hidden = true;
    $('recap-cv').width = 1; // no selfie stays behind
  }
}

/* Best clean lap per track and wins per name, kept in this browser. */
class Records {
  constructor() {
    let d = null;
    try { d = JSON.parse(localStore.get('kp-records')); } catch { /* start over */ }
    this.laps = d?.laps || {};
    this.wins = d?.wins || {};
    this.champs = d?.champs || {}; // name -> { w: evenings won, n: evenings played }
  }
  save() { localStore.set('kp-records', JSON.stringify({ laps: this.laps, wins: this.wins, champs: this.champs })); }
  lap(track, k) {
    if (k.best === null || (this.laps[track.id] && this.laps[track.id].time <= k.best)) return false;
    this.laps[track.id] = { time: k.best, name: k.name };
    this.save();
    return true;
  }
  win(name) {
    this.wins[name] = (Object.hasOwn(this.wins, name) ? this.wins[name] : 0) + 1;
    this.save();
  }
  // One finished party: everybody played, some of them won.
  evening(names, winners) {
    for (const name of new Set(names)) {
      const c = Object.hasOwn(this.champs, name) ? this.champs[name] : { w: 0, n: 0 };
      this.champs[name] = { w: c.w + (winners.includes(name) ? 1 : 0), n: c.n + 1 };
    }
    this.save();
  }
  table() { return Object.entries(this.champs).sort((a, b) => b[1].w - a[1].w || a[1].n - b[1].n); }
  top(n) { return Object.entries(this.wins).sort((a, b) => b[1] - a[1]).slice(0, n); }
}

class TvApp {
  constructor() {
    this.tracks = TRACKS.map(buildTrack);
    this.arena = buildArena();
    this.stages = {};      // mini-game stages, built when first played
    this.sfx = new Sfx();
    this.music = new Music(this.sfx);
    this.voice = new Voice(this.music);
    this.records = new Records();
    this.mode = 'race';
    this.teams = false;
    this.level = 1;
    this.cup = null;       // a series: { party, total, round, played: [ids], points: Map(id -> total), stats, game }
    this.vote = null;      // { options: [tracks or games], by: Map(id -> index), until, chosen, then }
    this.wheel = null;     // { ids, i, from, then, until } while the surprise wheel turns
    this.twist = null;     // the surprise of this round
    this.wheels = { party: true, other: false };
    this.len = PARTY_LENGTHS[0];
    this.skip = new Set(PARTY_GAMES.filter(id => (localStore.get('kp-skip') || '').split(',').includes(id))); // games left out of the party
    if (this.skip.size === PARTY_GAMES.length) this.skip.clear();
    this.recap = null;     // what the summary picture shows
    this.faces = new Map(); // pid -> selfie canvas, only ever kept in memory
    this.players = new Map();  // phones: pid -> player
    this.inputs = new Map();   // latest raw input docs
    this.keyboard = false;
    this.bots = 0;
    this.keys = {};
    this.phase = 'lobby';
    this.net = null;
    this.room = '----';
    loadItemImages();
    this.view = new Renderer($('game'), this.tracks[0]);
    this.bindUi();
    this.showLobby();
    this.acc = 0;
    this.last = performance.now();
    this.hudAt = 0;
    requestAnimationFrame(t => this.frame(t));
    keepAwake();
    this.connect();
  }

  /* --- networking --- */
  async connect() {
    try {
      this.net = await createNet();
    } catch (e) {
      console.error(e);
      this.notice('לא הצלחנו לטעון את Firebase. בדקו את החיבור לאינטרנט ורעננו. מצב מקלדת עובד גם בלי רשת.');
      return;
    }
    const net = this.net;
    net.onError = e => {
      console.error(e);
      this.notice(/permission/i.test(e.message || e.code || '')
        ? 'Firebase חסם את הגישה. הדביקו את כללי האבטחה שמופיעים בקובץ README.'
        : 'שגיאת Firebase: ' + (e.message || e));
    };
    if (net.local) {
      this.notice('מצב מקומי: עדיין לא הוגדר firebaseConfig ב-game.js, ולכן טלפונים לא יוכלו להתחבר. אפשר לפתוח שלט בלשונית נוספת באותו דפדפן.');
    } else {
      let timer = setTimeout(() => this.notice('אין חיבור ל-Firebase. בדקו את databaseURL ואת הרשת.'), 9000);
      net.onConnection(c => {
        if (c) { clearTimeout(timer); this.notice(''); }
      });
    }

    // A refresh keeps the same room, so phones stay connected.
    const timeout = ms => new Promise(r => setTimeout(r, ms, null));
    const saved = tabStore.get('kp-room');
    let code = /^[A-Z2-9]{4}$/.test(saved || '') ? saved : null;
    if (!code) {
      for (let i = 0; i < 6; i++) {
        code = Array.from({ length: 4 }, () => ROOM_CHARS[Math.floor(Math.random() * ROOM_CHARS.length)]).join('');
        const host = await Promise.race([net.get(`rooms/${code}/host`).catch(() => null), timeout(5000)]);
        if (!host || !host.online) break;
      }
      net.remove('rooms/' + code);
      tabStore.set('kp-room', code);
    }
    this.room = code;
    const boot = Math.random().toString(36).slice(2, 8); // a new one tells the phones to send selfies again
    net.presence(`rooms/${code}/host`, () => ({ online: true, id: boot }));
    net.onConnection(c => c && ['faces', 'ink'].forEach(n => net.tidy(`rooms/${code}/${n}`)));
    this.sent = '';
    this.publishState();
    this.sweepRooms();
    await net.remove(`rooms/${code}/cmds`); // taps from before a refresh
    net.watchChildren(`rooms/${code}/cmds`, (key, v) => this.onCommand(key, v));
    net.watchChildren(`rooms/${code}/players`, (id, v) => this.onPlayer(id, v));
    net.watchChildren(`rooms/${code}/inputs`, (id, v) => this.onInput(id, v));
    net.watchChildren(`rooms/${code}/faces`, (id, v) => this.onFace(id, v));
    net.watchChildren(`rooms/${code}/ink`, (key, v) => { if (v && this.inRace()) this.race.stroke?.(v.by, v); });
    setInterval(() => this.dropOffline(), 1000);
    this.showJoinInfo();
  }

  /* Everything the phones' menus need. Sent only when it changed. */
  publishState() {
    if (!this.net || this.room === '----') return;
    const host = this.host();
    const doc = {
      phase: this.phase, mode: this.mode, game: this.play, len: this.len, wheel: this.wheelOn(), canWheel: this.canWheel(), block: this.blocked(),
      pool: this.pool().join(), recap: this.phase === 'podium' && this.recap ? JSON.stringify(this.recap) : '',
      twist: this.twist ? `${TWISTS[this.twist].name}: ${TWISTS[this.twist].hint}` : '', crowd: this.crowdList(), teams: this.teamsOn(), level: this.level, bots: this.bots,
      host: host?.id || '', hostName: host?.name || '',
      round: this.cup ? this.cup.round : 0, last: !this.cup || this.cup.round >= this.cup.total,
      vote: this.phase === 'vote' ? this.vote.options.map(t => t.id).join() : '',
      chosen: this.phase === 'vote' ? this.vote.chosen : -1
    };
    const key = JSON.stringify(doc);
    if (key === this.sent) return;
    this.sent = key;
    this.net.set(`rooms/${this.room}/state`, doc);
  }
  // The game on the screen right now; inside a party it changes every round.
  get play() { return this.cup?.game || this.mode; }
  canWheel() { return this.mode === 'party' || twistsFor(this.mode, false).length > 0; }
  wheelOn() { return this.canWheel() && this.wheels[this.mode === 'party' ? 'party' : 'other']; }
  phones() { return [...this.players.values()].filter(p => p.online).length; }
  // Why the chosen game cannot start, or ''.
  blocked() {
    if (this.mode === 'party' && !this.playable().length) return 'ציור וניחוש לבד צריך שני טלפונים מחוברים. הוסיפו עוד משחק למסיבה';
    return this.mode === 'draw' && !this.phones() ? 'בשביל לצייר צריך לפחות טלפון אחד מחובר' : '';
  }
  pool() { return PARTY_GAMES.filter(id => !this.skip.has(id)); }
  playable() { return this.pool().filter(id => id !== 'draw' || this.phones() > 1); }
  // i: a game to switch, or -1, -2... for a ready-made set.
  setPool(i) {
    if (i < 0) {
      const set = POOL_SETS[-1 - i];
      if (set) this.skip = new Set(PARTY_GAMES.filter(id => !set[1](id)));
    } else if (PARTY_GAMES[i]) {
      const id = PARTY_GAMES[i];
      if (!this.skip.delete(id) && this.pool().length > 1) this.skip.add(id);
    }
    localStore.set('kp-skip', [...this.skip].join());
  }

  /* An emoji from a phone floats up the screen. */
  react(p, i) {
    const now = performance.now(), box = $('reactions');
    if (!REACTIONS[i] || now < (p.reactAt || 0) || box.children.length > 30) return;
    p.reactAt = now + 450;
    const d = el('div', '', REACTIONS[i]);
    d.append(el('b', '', p.name));
    d.style.left = rand(3, this.inRace() ? 72 : 92) + '%';
    d.style.setProperty('--kart', COLORS[p.color].main);
    d.style.setProperty('--sway', rand(-3, 3) + 'em');
    setTimeout(() => d.remove(), 3000);
    box.append(d);
    this.sfx.play('react');
  }

  /* --- audience --- */
  crowdList() {
    if (this.phase !== 'race' || !this.race.crowdOk) return '';
    return JSON.stringify(this.race.karts.map((k, i) => [i, k.name, k.color, k]).filter(o => !o[3].out && !o[3].finished).map(o => o.slice(0, 3)));
  }
  crowdAct(p, act, i) {
    const r = this.race, me = r.karts.find(k => k.id === p.id), k = r.karts[i], now = performance.now();
    if (this.phase !== 'race' || !r.crowdOk || (me && !me.out && !me.finished) || !k || k.out || k.finished || now < (p.crowdAt || 0)) return;
    p.crowdAt = now + 3500;
    r.crowd(act, k);
    this.tally(p, 'crowd');
    this.sfx.play(act === 'push' ? 'boost' : 'drop');
    const feed = $('feed');
    feed.textContent = act === 'push' ? `דחיפה מהקהל: ${p.name} ← ${k.name}` : `בננה מהקהל: ${p.name} ← ${k.name}`;
    feed.classList.remove('pop');
    void feed.offsetWidth;
    feed.classList.add('pop');
  }
  // Counts for the awards at the end of a party.
  tally(k, what, n = 1) {
    if (!this.cup?.party || !k || !n) return;
    const st = this.cup.stats.get(k.id) || {};
    st[what] = (st[what] || 0) + n;
    this.cup.stats.set(k.id, st);
  }

  /* The picture stays in the database only until it arrives here. */
  async onFace(id, v) {
    if (!v) return;
    this.net.remove(`rooms/${this.room}/faces/${id}`);
    const cv = await loadFace(v);
    if (!cv) return;
    this.faces.set(id, cv);
    this.renderPlayers();
    const k = this.race.karts.find(o => o.id === id);
    if (k) k.char = this.charOf(this.players.get(id) || { char: 0 });
  }
  charOf(p) { return (p.face && this.faces.get(p.id)) || p.char; }

  // The longest-connected phone runs the menus; if it drops, the next one does.
  host() { return [...this.players.values()].find(p => p.online); }

  /* Delete rooms this browser opened in the past and nobody hosts any more.
     (The security rules do not let anyone list other people's rooms.) */
  async sweepRooms() {
    let mine = {};
    try { mine = JSON.parse(localStore.get('kp-rooms')) || {}; } catch { /* corrupt list: start over */ }
    for (const [code, seen] of Object.entries(mine)) {
      if (code === this.room || Date.now() - seen < 2 * 3600e3) continue;
      if (/^[A-Z2-9]{4}$/.test(code)) {
        const host = await this.net.get(`rooms/${code}/host`).catch(() => ({ online: true }));
        if (host?.online) continue;
        await this.net.remove('rooms/' + code);
      }
      delete mine[code];
    }
    const touch = () => { mine[this.room] = Date.now(); localStore.set('kp-rooms', JSON.stringify(mine)); };
    touch();
    setInterval(touch, 600e3);
  }

  /* Menu taps from phones. Everyone may vote and switch team, the host does the rest. */
  onCommand(key, v) {
    if (!v) return;
    this.net.remove(`rooms/${this.room}/cmds/${key}`);
    const id = key.split('-')[0];
    const p = this.players.get(id);
    if (!p || !p.online) return;
    if (v.act === 'vote') return this.castVote(id, Number(v.v));
    if (v.act === 'react') return this.react(p, Number(v.v));
    if (v.act === 'push' || v.act === 'banana') return this.crowdAct(p, v.act, Number(v.v));
    if (v.act === 'guess') { if (this.phase === 'race') this.race.guess?.(this.race.karts.find(k => k.id === id), v.v); return; }
    if (v.act === 'team' && this.phase === 'lobby' && this.teamsOn()) { p.team = 1 - p.team; this.renderPlayers(); return; }
    if (this.host() !== p) return;
    if (this.phase === 'podium') {
      if (v.act === 'next') this.next();
      else if (v.act === 'lobby') this.showLobby();
    } else if (this.phase === 'lobby') {
      if (v.act === 'start') this.start();
      else this.setOption(v.act, Number(v.v));
    }
  }
  teamsOn() { return this.teams || !!MODES[this.play].teams; } // some games only exist in teams
  setOption(name, v) {
    if (name === 'mode' && MODE_IDS[v]) this.mode = MODE_IDS[v];
    else if (name === 'level' && LEVELS[v]) this.level = v;
    else if (name === 'teams') this.teams = v === 1;
    else if (name === 'len' && PARTY_LENGTHS[v]) this.len = PARTY_LENGTHS[v];
    else if (name === 'pool') this.setPool(v);
    else if (name === 'wheel') this.wheels[this.mode === 'party' ? 'party' : 'other'] = v === 1;
    else if (name === 'bots') this.bots = clamp(this.bots + Math.sign(v || 0), 0, this.freeSlots());
    this.renderPlayers();
  }

  onPlayer(id, v) {
    let p = this.players.get(id);
    if (!v || !cleanName(v.name)) {
      if (p) { p.online = false; p.offSince ||= Date.now(); }
      if (this.faces.delete(id)) { // they left: the picture goes at once
        const k = this.race.karts.find(o => o.id === id);
        if (k) k.char = p?.char || 0;
        this.renderPlayers();
      }
      this.syncOffline();
      return;
    }
    if (!p) {
      if (!v.online) return;
      if (this.players.size + (this.keyboard ? 1 : 0) >= MAX_KARTS) {
        this.net.set(`rooms/${this.room}/fb/${id}`, { full: true });
        return;
      }
      this.voice.say(`ברוכים הבאים, ${cleanName(v.name)}`);
      p = { id, color: -1, wish: -1, n: 0, sent: '', sentAt: 0, ev: '', team: this.smallerTeam([...this.players.values()]), lastUse: this.inputs.get(id)?.useItem };
      this.players.set(id, p);
      this.sfx.play('join');
    }
    p.name = cleanName(v.name);
    p.kart = clamp(Math.floor(Number(v.kart)) || 0, 0, KARTS.length - 1);
    p.char = clamp(Math.floor(Number(v.char)) || 0, 0, CHARS.length - 1);
    p.hat = clamp(Math.floor(Number(v.hat)) || 0, 0, HATS.length - 1);
    p.face = v.face === true;
    if (!p.face) this.faces.delete(id);
    p.online = v.online === true;
    p.offSince = p.online ? 0 : p.offSince || Date.now();
    if (p.online) p.sent = ''; // a (re)connected phone gets a fresh status
    const wish = clamp(Math.floor(Number(v.color)) || 0, 0, COLORS.length - 1);
    if (p.wish !== wish) {
      p.wish = wish;
      const taken = new Set([...this.players.values()].filter(o => o !== p).map(o => o.color));
      p.color = !taken.has(wish) ? wish : COLORS.findIndex((_, i) => !taken.has(i));
    }
    this.syncOffline();
    this.renderPlayers();
  }

  onInput(id, v) {
    if (!v) { this.inputs.delete(id); return; }
    this.inputs.set(id, v);
    const p = this.players.get(id);
    const k = this.race && this.race.karts.find(o => o.id === id);
    if (k) {
      k.input.steer = clamp(Number(v.steer) || 0, -1, 1);
      k.input.drift = v.drift === true;
      k.input.brake = v.brake === true;
      const gas = v.gas !== false;
      if (gas && !k.input.gas) this.launch(k);
      k.input.gas = gas;
      k.input.hold = v.hold === true;
      const flip = n => (this.race.mirror ? 1 - n : n);
      const ax = flip(Number(v.ax)), ay = flip(Number(v.ay)), aimed = v.ax !== undefined && Number.isFinite(ax + ay);
      if (typeof v.seq === 'string') this.race.answer?.(k, v.seq, Number(v.r));
      if (v.pick !== undefined && Number(v.r) === this.race.round) this.race.choose?.(k, Number(v.pick));
      if (aimed) { k.input.ax = clamp(ax, 0, 1); k.input.ay = clamp(ay, 0, 1); }
      const taps = Number(v.tap) || 0;
      if (taps > k.taps && this.race.tap) this.race.tap(k, taps - k.taps, Number(v.at) || 0, ...(aimed ? [ax, ay] : []));
      k.taps = taps; // smaller = the phone started counting again
    }
    if (p && v.useItem !== undefined && v.useItem !== p.lastUse) {
      // The first value we ever see is only a baseline, not a button press.
      if (k && p.lastUse !== undefined) this.race.press(k);
      p.lastUse = v.useItem;
    }
  }

  // Pressing gas right at GO is the other way to get the start boost.
  launch(k) { if (this.race.phase === 'countdown' || this.race.time <= 0.6) this.race.press(k); }

  // A phone that dropped out mid-race is driven by the computer until it returns.
  syncOffline() {
    if (!this.race || this.race.demo) return;
    for (const k of this.race.karts) {
      if (!k.bot && k.id !== 'kb') k.offline = !this.players.get(k.id)?.online;
    }
  }

  dropOffline() {
    if (this.phase === 'countdown' || this.phase === 'race') return;
    let changed = false;
    for (const [id, p] of this.players) {
      if (!p.online && Date.now() - p.offSince > 8000) {
        this.players.delete(id);
        this.inputs.delete(id);
        this.faces.delete(id);
        for (const n of ['players', 'inputs', 'fb', 'faces']) this.net.remove(`rooms/${this.room}/${n}/${id}`);
        changed = true;
      }
    }
    if (changed) this.renderPlayers();
  }

  // Per-phone status; sent only when changed. Rank/lap flicker is throttled.
  sendFeedback(now) {
    if (!this.net) return;
    for (const p of this.players.values()) {
      if (!p.online) continue;
      const k = this.race && !this.race.demo ? this.race.karts.find(o => o.id === p.id) : null;
      const fb = {
        color: p.color, item: k?.item || '', roll: !!k && k.roll > 0,
        ink: !!k && k.ink > 0, balloons: k ? k.balloons : 0, out: !!k && k.out > 0, battle: this.race.battle && !this.race.demo, team: this.teamsOn() ? p.team : -1,
        text: k ? this.race.liveText(k) : '', x: (k && this.race.extra?.(k)) || null,
        rank: k ? (this.phase === 'podium' && this.finalRank?.get(p.id)) || k.rank : 0, lap: k ? clamp(k.lap, 1, LAPS) : 0,
        done: !!k && k.finished > 0, racing: !!k, ev: p.ev, n: p.n
      };
      const urgent = `${fb.color}|${fb.item}|${fb.roll}|${fb.done}|${fb.racing}|${fb.n}|${fb.ink}|${fb.balloons}|${fb.out}|${fb.battle}|${fb.team}|${JSON.stringify(fb.x)}`;
      const key = `${urgent}|${fb.rank}|${fb.lap}|${fb.text}`;
      if (key === p.sent || (urgent === p.sentUrgent && p.sent && now - p.sentAt < 300)) continue;
      p.sent = key;
      p.sentUrgent = urgent;
      p.sentAt = now;
      this.net.set(`rooms/${this.room}/fb/${p.id}`, fb);
    }
  }

  /* --- UI wiring --- */
  bindUi() {
    const click = (id, fn) => $(id).addEventListener('click', () => { this.sfx.unlock(); fn(); });
    click('btn-start', () => this.start());
    click('btn-again', () => this.next());
    this.segMode = gameGrid($('opt-mode'), i => this.setOption('mode', i));
    this.segLevel = segment($('opt-level'), LEVELS.map(l => l.name), i => this.setOption('level', i));
    this.segLen = segment($('opt-len'), PARTY_LENGTHS.map(n => `${n} משחקים`), i => this.setOption('len', i));
    click('opt-wheel', () => this.setOption('wheel', this.wheelOn() ? 0 : 1));
    click('btn-voice', () => { this.voice.setOn(!this.voice.on); this.showSound(); if (this.voice.on) this.voice.say('שלום! אני הקריין', true); });
    this.voice.onChange = () => this.showSound();
    this.markPool = poolGrid($('pool-grid'), $('pool-sets'), i => this.setOption('pool', i));
    click('opt-pool', () => this.sheet('pool', true));
    click('pool-close', () => this.sheet('pool', false));
    click('btn-champs', () => { this.renderChamps(); this.sheet('champs', true); });
    click('champs-close', () => this.sheet('champs', false));
    click('champs-reset', () => {
      const b = $('champs-reset');
      if (!b.dataset.sure) { b.dataset.sure = '1'; b.textContent = 'בטוח? לחצו שוב למחיקה'; return; }
      this.records.champs = {};
      this.records.save();
      this.renderChamps();
    });
    this.recapView = new RecapView('לצרף את הסלפים לתמונה');
    click('btn-recap', () => this.recapView.open(this.recap, this.faces));
    addEventListener('keydown', e => { if (e.key === 'Escape') this.closeSheets(); });
    click('opt-teams', () => this.setOption('teams', this.teams ? 0 : 1));
    KARTS.forEach((k, i) => $('kb-kart').add(new Option(k.name, i)));
    CHARS.forEach((n, i) => $('kb-char').add(new Option(n, i)));
    HATS.forEach((n, i) => $('kb-hat').add(new Option(n, i)));
    $('kb-hat').addEventListener('change', () => this.renderPlayers());
    $('kb-kart').addEventListener('change', () => this.renderPlayers());
    $('kb-char').addEventListener('change', () => this.renderPlayers());
    // Browsers keep sound locked until somebody touches this page once.
    const wake = () => {
      this.sfx.unlock();
      if (this.inRace() && !this.music.timer) { this.sfx.startHum(); this.music.start(this.race.track.theme); }
      this.showSound();
    };
    addEventListener('pointerdown', wake);
    addEventListener('keydown', wake);
    click('btn-music', () => { this.music.setOn(!this.music.on); this.showSound(); });
    this.showSound();
    click('btn-lobby', () => this.showLobby());
    click('btn-quit', () => this.showLobby());
    click('btn-keyboard', () => {
      if (!this.keyboard && this.players.size >= MAX_KARTS) return;
      this.keyboard = !this.keyboard;
      if (this.keyboard && !this.bots && !this.players.size) this.bots = 3;
      this.renderPlayers();
    });
    click('bots-more', () => { this.bots = Math.min(this.bots + 1, this.freeSlots()); this.renderPlayers(); });
    click('bots-less', () => { this.bots = Math.max(0, Math.min(this.bots, this.freeSlots()) - 1); this.renderPlayers(); });
    click('btn-sound', () => {
      this.sfx.setMuted(!this.sfx.muted);
      this.showSound();
    });
    click('btn-full', () => {
      if (document.fullscreenElement) document.exitFullscreen();
      else document.documentElement.requestFullscreen?.().catch(() => {});
    });
    const used = ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space', 'KeyZ', 'ShiftLeft', 'ShiftRight'];
    addEventListener('keydown', e => {
      if (!this.driving() || !used.includes(e.code)) return;
      e.preventDefault();
      if (e.code === 'Space' && !e.repeat) {
        const k = this.race.karts.find(o => o.id === 'kb');
        if (k) this.race.press(k);
      }
      if (!e.repeat) this.race.key?.(this.race.karts.find(o => o.id === 'kb'), e.code);
      if (e.code === 'ArrowUp' && !e.repeat) {
        const k = this.race.karts.find(o => o.id === 'kb');
        if (k) this.launch(k);
      }
      this.keys[e.code] = true;
      this.applyKeys();
    });
    addEventListener('keyup', e => {
      if (this.driving() && used.includes(e.code)) e.preventDefault();
      this.keys[e.code] = false;
      this.applyKeys();
    });
    addEventListener('blur', () => { this.keys = {}; this.applyKeys(); });
  }
  inRace() { return this.phase === 'countdown' || this.phase === 'race'; }
  driving() { return this.keyboard && this.inRace(); }
  showSound() {
    $('btn-sound').textContent = !this.sfx.ctx ? 'לחצו להפעלת צליל' : this.sfx.muted ? 'צליל כבוי' : 'צליל פועל';
    $('btn-sound').setAttribute('aria-pressed', String(!!this.sfx.ctx && !this.sfx.muted));
    $('btn-music').textContent = this.music.on ? 'מוזיקה פועלת' : 'מוזיקה כבויה';
    $('btn-music').setAttribute('aria-pressed', String(this.music.on));
    const v = this.voice;
    $('btn-voice').disabled = !v.voice;
    $('btn-voice').textContent = !v.voice ? 'אין כאן קול בעברית' : v.on ? 'קריין פועל' : 'קריין כבוי';
    $('btn-voice').setAttribute('aria-pressed', String(!!v.voice && v.on));
  }
  applyKeys() {
    const k = this.race && this.race.karts.find(o => o.id === 'kb'), K = this.keys;
    if (!k) return;
    k.input.steer = (K.ArrowRight ? 1 : 0) - (K.ArrowLeft ? 1 : 0);
    k.input.drift = !!(K.KeyZ || K.ShiftLeft || K.ShiftRight);
    k.input.brake = !!K.ArrowDown;
    k.input.gas = $('kb-auto').checked || !!K.ArrowUp;
    k.input.up = !!K.ArrowUp;
    k.input.hold = !!K.Space;
  }

  sheet(id, open) {
    $(id).hidden = !open;
    if (open) $(id).querySelector('button').focus({ preventScroll: true });
  }
  closeSheets() {
    this.sheet('pool', false);
    this.sheet('champs', false);
    this.recapView.close();
  }
  renderChamps() {
    const rows = this.records.table().filter(r => r[1].w).slice(0, 10), reset = $('champs-reset');
    delete reset.dataset.sure;
    reset.textContent = 'איפוס הטבלה';
    reset.hidden = !rows.length;
    $('champs-empty').hidden = !!rows.length;
    $('champs-list').replaceChildren(...rows.map(([name, c], i) => {
      const li = el('li');
      li.append(el('i', '', i + 1), el('b', '', name), el('span', '', `${c.w === 1 ? 'ניצחון אחד' : `${c.w} ניצחונות`} · ${c.n === 1 ? 'מסיבה אחת' : `${c.n} מסיבות`}`));
      return li;
    }));
  }

  notice(msg) { $('notice').textContent = msg; $('notice').hidden = !msg; }
  freeSlots() { return MAX_KARTS - this.players.size - (this.keyboard ? 1 : 0); }

  async showJoinInfo() {
    const url = new URL('index.html', location.href);
    url.search = '?room=' + this.room;
    url.hash = '';
    $('room-code').textContent = this.room;
    $('join-link').href = url.href;
    $('join-link').textContent = this.net.local ? 'פתיחת שלט בלשונית חדשה' : url.host + url.pathname.replace(/index\.html$/, '');
    const localhost = location.protocol === 'file:' || /^(localhost|127\.|\[::1\])/.test(location.hostname);
    if (localhost && !this.net.local) this.notice('הדף נפתח מהמחשב עצמו (localhost). כדי שטלפונים יוכלו לסרוק את הקוד, העלו את התיקייה ל-GitHub Pages.');
    try {
      if (!window.qrcode) await loadScript(QR_LIB);
      const qr = window.qrcode(0, 'M');
      qr.addData(url.href);
      qr.make();
      $('qr').innerHTML = qr.createSvgTag({ cellSize: 8, margin: 16, scalable: true });
      $('qr').firstElementChild.setAttribute('aria-label', 'קוד QR להצטרפות');
    } catch {
      $('qr').textContent = 'הקלידו את הכתובת והקוד בטלפון';
    }
  }

  smallerTeam(list) {
    const reds = list.filter(p => p.team === 0).length;
    return reds > list.length - reds ? 1 : 0;
  }
  /* Everybody who would race right now: phones, the keyboard, computer drivers. */
  entrants() {
    this.bots = clamp(this.bots, 0, this.freeSlots());
    const free = this.unusedColors();
    const list = [...this.players.values()].map(p => ({ id: p.id, name: p.name, color: p.color, kart: p.kart, char: this.charOf(p), hat: p.hat, team: p.team, phone: true, off: !p.online }));
    const add = e => list.push({ color: free.shift(), team: this.smallerTeam(list), ...e });
    if (this.keyboard) add({ id: 'kb', name: 'מקלדת', kart: +$('kb-kart').value, char: +$('kb-char').value, hat: +$('kb-hat').value });
    for (let i = 0; i < this.bots; i++) add({ id: 'bot' + i, name: BOT_NAMES[i], kart: i % 3, char: (i * 2 + 1 + Math.floor(i / 3)) % CHARS.length, hat: i % 2 ? 0 : (i * 3 + 3) % HATS.length, bot: true });
    // Nobody to play against: the last one changes sides.
    if (list.length > 1 && list.every(e => e.team === list[0].team)) list[list.length - 1].team = 1 - list[0].team;
    if (!this.teamsOn()) list.forEach(e => { e.team = null; });
    return list;
  }

  renderPlayers() {
    const list = this.entrants();
    const slots = [];
    for (let i = 0; i < MAX_KARTS; i++) {
      const p = list[i];
      if (!p) { slots.push(el('li', 'slot', 'פנוי')); continue; }
      const li = el('li', 'slot taken' + (p.off ? ' off' : ''));
      li.style.setProperty('--kart', p.team === null ? COLORS[p.color].main : TEAMS[p.team].color);
      const cv = el('canvas');
      cv.width = 150;
      cv.height = 110;
      kartThumb(cv, p.color, -0.55, p.kart, p.char, p.hat);
      li.append(cv, el('b', '', p.name));
      const tag = p.off ? 'מתחבר מחדש…' : p.team !== null ? TEAMS[p.team].name : p.bot ? 'מחשב' : p.id === this.host()?.id ? 'מנהל' : '';
      if (tag) li.append(el('small', '', tag));
      slots.push(li);
    }
    $('players').replaceChildren(...slots);
    $('player-count').textContent = `${list.length} מתוך ${MAX_KARTS}`;
    $('bots-count').textContent = this.bots;
    $('btn-keyboard').setAttribute('aria-pressed', String(this.keyboard));
    $('kb-help').hidden = !this.keyboard;
    const party = this.mode === 'party', block = this.blocked();
    $('btn-start').disabled = !list.length || !!block;
    $('btn-start').textContent = party ? 'מתחילים מסיבה' : `משחקים ${MODES[this.mode].name}`;
    $('mode-hint').textContent = block || MODES[this.mode].how;
    $('len-box').hidden = $('opt-pool').hidden = !party;
    $('opt-pool').textContent = `משחקים בהצבעה: ${this.pool().length} מתוך ${PARTY_GAMES.length}`;
    this.markPool(this.pool());
    this.segLen(PARTY_LENGTHS.indexOf(this.len));
    $('opt-wheel').disabled = !this.canWheel();
    $('opt-wheel').setAttribute('aria-pressed', String(this.wheelOn()));
    this.segMode(MODE_IDS.indexOf(this.mode));
    this.segLevel(this.level);
    $('opt-teams').setAttribute('aria-pressed', String(this.teamsOn()));
    $('opt-teams').disabled = !!MODES[this.mode].teams;
    this.publishState();
  }
  renderRecords() {
    const items = this.tracks.filter(t => this.records.laps[t.id]).map(t => {
      const r = this.records.laps[t.id], li = el('li', '', t.name + ' ');
      li.append(el('b', '', fmtTime(r.time)), ' ' + r.name);
      return li;
    });
    const wins = this.records.top(3).map(([name, n]) => `${name} (${n})`).join(', ');
    if (wins) items.push(el('li', '', 'הכי הרבה ניצחונות: ' + wins));
    $('records').replaceChildren(...items);
    $('records-box').hidden = !items.length;
  }
  unusedColors() {
    const used = new Set([...this.players.values()].map(p => p.color));
    return COLORS.map((_, i) => i).filter(i => !used.has(i));
  }

  /* --- phases --- */
  setPhase(p) {
    this.phase = p;
    this.closeSheets();
    document.body.dataset.phase = p;
    this.publishState();
  }
  showLobby() {
    this.sfx.stopHum();
    this.music.stop();
    this.cup = this.vote = this.wheel = this.twist = null;
    const track = this.tracks[Math.floor(rand(0, this.tracks.length))];
    this.view.setTrack(track);
    this.race = new Race(track, COLORS.slice(0, 6).map((_, i) => ({ id: 'demo' + i, name: '', color: i, kart: i % 3, char: i, hat: i, bot: true })), { demo: true, onEvent: (t, k, d) => this.view.onEvent(t, k, d) });
    this.view.clear();
    this.view.hudFraction = 0;
    this.view.snap(this.race);
    this.setPhase('lobby');
    this.renderPlayers();
    this.renderRecords();
    $('btn-start').focus({ preventScroll: true });
  }

  /* start -> (vote) -> race -> podium -> next ... */
  start() {
    if (this.phase !== 'lobby' && this.phase !== 'podium') return;
    const drivers = this.entrants().filter(e => !e.off).length;
    if (!drivers || this.blocked()) { this.showLobby(); return; }
    // Everything except a plain race needs somebody to play against.
    if (drivers < 2 && (this.mode !== 'race' || this.teams)) this.bots++;
    const party = this.mode === 'party';
    this.cup = party || this.mode === 'cup'
      ? { party, total: party ? this.len : CUP_RACES, round: 0, played: [], points: new Map(), stats: new Map(), game: null } : null;
    this.nextRound();
  }
  next() {
    if (this.phase !== 'podium') return;
    if (this.cup && this.cup.round < this.cup.total) this.nextRound();
    else this.start();
  }
  /* (vote for a game) -> (wheel) -> (vote for a track) -> play */
  nextRound() {
    this.twist = null;
    if (!this.cup?.party) { this.spin(() => this.toStage()); return; }
    const cup = this.cup;
    cup.game = null;
    // Phones may have left since the start, so the drawing game can drop out.
    const some = this.playable(), all = some.length ? some : PARTY_GAMES.filter(id => id !== 'draw');
    let pool = all.filter(id => !cup.played.includes(id));
    if (pool.length < Math.min(3, all.length)) pool = all.filter(id => id !== cup.played.at(-1));
    if (!pool.length) pool = all;
    const options = pool.sort(() => Math.random() - 0.5).slice(0, 3).map(id => ({ id, name: MODES[id].name }));
    const go = o => {
      cup.game = o.id;
      this.spin(() => this.toStage());
    };
    if (options.length === 1) go(options[0]);
    else this.showVote(options, `משחק ${cup.round + 1} מתוך ${cup.total}: מה משחקים?`, go);
  }
  toStage() {
    const id = this.play;
    if (id === 'battle') { this.startRace(this.arena); return; }
    if (MINIS[id]) { this.startRace(this.stages[id] ||= STAGES[id]()); return; }
    if (this.cup?.party) { this.startRace(this.tracks[Math.floor(rand(0, this.tracks.length))]); return; }
    const options = this.tracks.filter(t => !this.cup?.played.includes(t.id)).sort(() => Math.random() - 0.5).slice(0, 4);
    const title = this.cup ? `גביע, מרוץ ${this.cup.round + 1} מתוך ${this.cup.total}: איפה מתחרים?` : 'איפה מתחרים?';
    if (options.length === 1) this.startRace(options[0]);
    else this.showVote(options, title, t => this.startRace(t));
  }

  /* The surprise wheel. Calls `then` when it has shown the result. */
  spin(then) {
    const list = this.wheelOn() ? twistsFor(this.play, !!this.cup?.party) : [];
    if (!list.length) { then(); return; }
    const ids = list.slice();
    while (ids.length < 6) ids.push(...list);
    this.wheel = { ids, i: Math.floor(rand(0, ids.length)), from: performance.now(), then, until: 0, slice: -1, off: rand(-0.35, 0.35) };
    $('wheel-title').textContent = this.cup?.party ? `${MODES[this.play].name}, ועם איזו הפתעה?` : 'איזו הפתעה הפעם?';
    $('wheel-result').textContent = '';
    $('wheel-hint').textContent = '';
    this.setPhase('wheel');
    this.tickWheel(performance.now());
  }
  tickWheel(now) {
    const w = this.wheel, step = TAU / w.ids.length, t = clamp((now - w.from) / 3400, 0, 1);
    const angle = (-Math.PI / 2 - (w.i + 0.5 + w.off) * step + TAU * 5) * (1 - (1 - t) ** 3);
    if (!w.until) drawWheel($('wheel-cv'), w.ids, angle);
    const slice = Math.floor(angle / step);
    if (slice !== w.slice && !w.until) { w.slice = slice; this.sfx.play('tick'); }
    if (t < 1) return;
    if (!w.until) {
      w.until = now + 2300;
      this.twist = w.ids[w.i];
      const o = TWISTS[this.twist];
      $('wheel-result').textContent = `${o.name}!`;
      $('wheel-hint').textContent = o.hint;
      this.sfx.play('finish');
      this.voice.say(`${o.name}!`, true);
    } else if (now > w.until) {
      this.wheel = null;
      w.then();
    }
  }

  showVote(options, title, then) {
    this.vote = { options, by: new Map(), until: performance.now() + VOTE_TIME * 1000, chosen: -1, then };
    $('vote-title').textContent = title;
    $('vote-cards').replaceChildren(...options.map((o, i) => {
      const b = voteCard(o, 360, 244);
      b.append(el('span', 'votes'));
      b.addEventListener('click', () => this.choose(i));
      return b;
    }));
    this.setPhase('vote');
    this.showVotes();
    this.voice.say('מצביעים!', false);
    $('vote-cards').firstElementChild.focus({ preventScroll: true });
  }
  castVote(id, i) {
    if (this.phase !== 'vote' || this.vote.chosen >= 0 || !this.vote.options[i]) return;
    this.vote.by.set(id, i);
    this.showVotes();
    if ([...this.players.values()].every(p => !p.online || this.vote.by.has(p.id))) this.choose();
  }
  showVotes() {
    [...$('vote-cards').children].forEach((card, i) => {
      const names = [...this.vote.by].filter(([, v]) => v === i).map(([id]) => this.players.get(id)?.name).filter(Boolean);
      card.lastElementChild.textContent = names.join(', ');
      card.classList.toggle('chosen', this.vote.chosen === i);
      card.classList.toggle('lost', this.vote.chosen >= 0 && this.vote.chosen !== i);
    });
  }
  // Most votes wins, ties (and no votes at all) are settled by chance.
  choose(i) {
    const v = this.vote;
    if (this.phase !== 'vote' || v.chosen >= 0) return;
    if (i === undefined) {
      const count = v.options.map((_, n) => [...v.by.values()].filter(x => x === n).length), max = Math.max(...count);
      const best = v.options.map((_, n) => n).filter(n => count[n] === max);
      i = best[Math.floor(rand(0, best.length))];
    }
    v.chosen = i;
    v.until = performance.now() + 1600;
    this.sfx.play('item');
    this.showVotes();
    this.publishState();
  }
  tickVote(now) {
    const left = Math.ceil((this.vote.until - now) / 1000);
    $('vote-time').textContent = this.vote.chosen >= 0 ? this.vote.options[this.vote.chosen].name + '!' : `בוחרים בטלפון. נשארו ${Math.max(0, left)} שניות`;
    if (left > 0) return;
    if (this.vote.chosen < 0) this.choose();
    else this.vote.then(this.vote.options[this.vote.chosen]);
  }

  startRace(track) {
    const list = this.entrants().filter(e => !e.off);
    if (!list.length) { this.showLobby(); return; }
    // Computer karts start in front, people get a random spot behind them.
    list.sort((a, b) => (b.bot ? 1 : 0) - (a.bot ? 1 : 0) || Math.random() - 0.5);
    document.activeElement?.blur();
    this.keys = {};
    this.view.setTrack(track);
    this.last = performance.now(); // painting the scenery is not race time
    const id = this.play, Game = MINIS[id] || Race, twist = this.twist && this.twist !== 'plain' ? TWISTS[this.twist] : null;
    this.race = new Game(track, list, { teams: this.teamsOn(), level: this.level, twist: this.twist, party: !!this.cup?.party, now: () => (this.net ? this.net.now() : Date.now()), onEvent: (t, k, d) => this.onRaceEvent(t, k, d) });
    $('howto-text').textContent = MINIS[id] ? MODES[id].how : '';
    $('howto-text').hidden = !MINIS[id];
    $('howto-twist').textContent = twist ? `${twist.name}: ${twist.hint}` : '';
    $('howto-twist').hidden = !twist;
    $('feed').classList.remove('pop');
    this.voice.say(MINIS[id] ? `${MODES[id].name}. ${MODES[id].how}` : MODES[id].name, true);
    for (const k of this.race.karts) {
      const v = this.inputs.get(k.id);
      k.taps = Number(v?.tap) || 0;
      if (v) this.onInput(k.id, v);
      k.use = false;
    }
    this.applyKeys();
    this.view.clear();
    this.view.hudFraction = 0.19;
    this.view.snap(this.race);
    this.buildBoard();
    $('big').textContent = '';
    this.setPhase('countdown');
    this.sfx.stopHum();
    this.sfx.startHum();
    this.music.start(track.theme);
  }
  big(text, cls = '') {
    const el = $('big');
    el.className = cls;
    el.textContent = text;
    void el.offsetWidth; // restart the CSS animation
    el.classList.add('pop');
  }

  onRaceEvent(type, k, d) {
    this.view.onEvent(type, k, d);
    const human = k && !k.bot;
    if (human && ['hit', 'boost', 'pickup', 'finish', 'block', 'pop', 'out', 'ink', 'early', 'crown', 'bomb', 'score', 'rush'].includes(type)) {
      const p = this.players.get(k.id);
      if (p) { p.ev = type === 'boost' && d === 'start' ? 'start' : type; p.n++; }
    }
    if (['out', 'early', 'boost', 'guess', 'bite', 'bull'].includes(type)) this.tally(k, type);
    else if (type === 'hit') this.tally(k, 'bump');
    else if (type === 'bump') { this.tally(k, 'bump'); this.tally(d.other, 'bump'); }
    switch (type) {
      case 'music': this.music.hush(!d); break;
      case 'wipe': this.net?.remove(`rooms/${this.room}/ink`); break;
      case 'count': this.big(String(d)); this.sfx.play('beep'); break;
      case 'go': this.big('סע!', 'go'); this.sfx.play('go'); this.setPhase('race'); break;
      case 'use': this.sfx.play(d === 'red' || d === 'green' ? 'shell' : d === 'banana' || d === 'oil' ? 'drop' : ['star', 'shield', 'lightning', 'magnet', 'ghost'].includes(d) ? d : ''); break;
      case 'bump': if (human || !d.other.bot) this.sfx.play('bump'); break;
      case 'wall': if (human) this.sfx.play('bump'); break;
      case 'boost': case 'pickup': case 'item': if (human) this.sfx.play(type); break;
      case 'hit': case 'bounce': case 'block': case 'pop': case 'ink': this.sfx.play(type); break;
      case 'early': this.sfx.play(type); break;
      case 'say':
        this.big(d.text, d.cls);
        this.sfx.play(d.sfx);
        if (this.play !== 'west') this.voice.say(d.text, true); // there, a voice would give the signal away
        break;
      case 'sfx': this.sfx.play(d); break;
      case 'crown': this.sfx.play('item'); this.voice.say(`הכתר אצל ${k.name}`); break;
      case 'bomb': case 'kick': this.sfx.play(type === 'kick' ? 'bump' : 'drop'); break;
      case 'out': this.sfx.play(type); if (human) { this.big(`${k.name} בחוץ!`, 'small'); this.voice.say(`${k.name} בחוץ!`); } break;
      case 'lap':
        if (human) this.sfx.play('lap');
        if (d === LAPS && k.rank === 1) { this.big('הקפה אחרונה!', 'small'); this.music.speed(true); }
        break;
      case 'finish':
        if (human || d === 1) this.sfx.play('finish');
        if (d === 1) { this.big(`${k.name} במקום הראשון!`, 'small'); this.voice.say(`${k.name} במקום הראשון!`, true); }
        break;
      case 'end': this.showPodium(); break;
    }
  }

  buildBoard() {
    const ol = $('board');
    ol.replaceChildren();
    ol.classList.toggle('mini', !!MINIS[this.play]);
    this.rows = new Map();
    for (const k of this.race.karts) {
      const li = document.createElement('li');
      li.style.setProperty('--kart', COLORS[k.color].main);
      if (k.team !== null) { li.style.setProperty('--team', TEAMS[k.team].color); li.classList.add('team'); }
      const parts = ['rank', 'name', 'held', 'lap'].map(c => {
        const s = document.createElement('span');
        s.className = c;
        li.append(s);
        return s;
      });
      parts[1].textContent = k.name;
      ol.append(li);
      this.rows.set(k.id, { li, rank: parts[0], held: parts[2], lap: parts[3], item: null });
    }
    this.updateBoard();
  }
  updateBoard() {
    const r = this.race;
    for (const k of r.karts) {
      const row = this.rows.get(k.id);
      row.li.style.setProperty('--pos', k.rank - 1);
      row.rank.textContent = k.rank;
      row.lap.textContent = r.boardText(k);
      row.li.classList.toggle('off', k.offline || k.out > 0);
      const item = r.dash ? '' : k.roll > 0 ? '?' : k.item || '';
      if (item !== row.item) {
        row.item = item;
        row.held.innerHTML = item === '?' ? '?' : iconSvg(item);
      }
    }
    const left = Math.ceil(r.deadline - r.time);
    const head = r.headline();
    $('lap-box').textContent = head;
    $('lap-box').classList.toggle('long', head.length > 13);
    if (r.hurry()) this.music.speed(true);
    $('round-info').textContent = this.cup && !this.cup.party ? `גביע: מרוץ ${this.cup.round + 1} מתוך ${this.cup.total}` : r.subline();
    const twist = this.twist && this.twist !== 'plain' ? TWISTS[this.twist].name : '';
    $('series').textContent = [this.cup?.party ? `משחק ${this.cup.round + 1} מתוך ${this.cup.total}` : '', twist].filter(Boolean).join(' · ');
    $('deadline').hidden = !(!MINIS[this.play] && r.phase === 'race' && left <= 30 && r.endAt === Infinity);
    $('deadline').textContent = `${r.battle ? 'הקרב' : 'המרוץ'} נגמר בעוד ${Math.max(0, left)}`;
  }

  /* Team totals of any per-kart number. Uneven teams are scaled to the bigger
     one, so three drivers do not beat two just by being three. */
  teamTotals(value) {
    const sides = TEAMS.map((_, t) => this.race.karts.filter(k => k.team === t));
    const size = Math.max(...sides.map(s => s.length));
    return sides.map(s => (s.length ? Math.round(s.reduce((sum, k) => sum + value(k), 0) * size / s.length) : 0));
  }

  showPodium() {
    this.sfx.stopHum();
    this.music.stop();
    this.view.hudFraction = 0;
    this.updateBoard();
    const { race, cup } = this, res = race.results, human = k => !k.bot, party = !!cup?.party;
    const gained = k => POINTS[k.rank - 1] * (party && this.twist === 'double' ? 2 : 1);
    if (race.stroke) this.net?.remove(`rooms/${this.room}/ink`);

    // Lap records
    const fresh = [];
    for (const k of res) if (human(k) && [null, undefined, 'plain', 'double', 'steal'].includes(this.twist) && !race.battle && this.records.lap(race.track, k)) fresh[0] = k;

    let final = false, note = '';
    if (cup) {
      const old = res.slice().sort((a, b) => (cup.points.get(b.id) || 0) - (cup.points.get(a.id) || 0))[0], had = cup.points.get(old.id) || 0;
      for (const k of res) cup.points.set(k.id, (cup.points.get(k.id) || 0) + gained(k));
      if (party && this.twist === 'steal' && had && old !== res[0]) {
        const n = Math.min(5, had);
        cup.points.set(old.id, cup.points.get(old.id) - n);
        cup.points.set(res[0].id, cup.points.get(res[0].id) + n);
        note = `גניבה! ${n} נקודות עברו: ${old.name} ← ${res[0].name}`;
      }
      cup.played.push(party ? cup.game : race.track.id);
      if (this.play === 'shoot') for (const k of res) this.tally(k, 'aim', k.hits);
      cup.round++;
      final = cup.round >= cup.total;
    }
    const total = k => cup.points.get(k.id);
    const standing = cup ? res.slice().sort((a, b) => total(b) - total(a) || a.rank - b.rank) : null;
    const order = final ? standing : res;
    this.finalRank = final ? new Map(standing.map((k, i) => [k.id, i + 1])) : null; // the phones show the place in the whole series

    // Who won, and the headline
    let title, winners = [res[0]];
    const classic = race.track === this.arena; // balloon battle
    if (final ? this.teams : this.teamsOn()) {
      let score = final ? this.teamTotals(total) : race.sides?.() || this.teamTotals(classic ? k => k.balloons : race.teamValue ? k => race.teamValue(k) : gained);
      let lead = score[0] - score[1];
      if (!lead && classic && !final) { score = this.teamTotals(k => k.hits); lead = score[0] - score[1]; }
      const t = lead > 0 ? 0 : lead < 0 ? 1 : res[0].team; // still tied: the best single driver decides
      if (!final) winners = res.filter(k => k.team === t);
      title = `קבוצת ה${TEAMS[t].name} ${final ? (party ? 'לקחה את הערב' : 'לקחה את הגביע') : 'ניצחה'}!${classic && !final ? '' : ` ${score[t]} מול ${score[1 - t]}`}`;
      if (!lead && race.sides && !final) { title = `תיקו! ${score[0]} מול ${score[1]}`; winners = []; }
    } else {
      title = final ? `${party ? 'הערב' : 'הגביע'} של ${order[0].name}!` : cup ? `${party ? 'משחק' : 'מרוץ'} ${cup.round} מתוך ${cup.total}: ${party ? MODES[cup.game].name : race.track.name}` : MINIS[this.play] ? `${race.track.name}: המנצחים` : 'המנצחים';
    }
    $('podium-title').textContent = title;
    if (party && final) {
      const best = this.teams ? order.filter(k => title.includes(TEAMS[k.team].name)) : [order[0]];
      this.records.evening(res.filter(human).map(k => k.name), best.filter(human).map(k => k.name));
    }
    if (res.length > 1) winners.filter(human).forEach(k => this.records.win(k.name));
    if (res.length > 1) winners.forEach(k => this.tally(k, 'win'));
    this.voice.say(this.teamsOn() || final ? title : `במקום הראשון: ${res[0].name}!`, true);

    const detail = k => {
      if (final) return `${total(k)} נקודות`;
      const base = race.podiumText(k);
      return cup || (this.teamsOn() && !race.battle) ? `${base} · \u2066+${gained(k)}\u2069` : base;
    };
    const stage = $('podium-stage');
    stage.replaceChildren();
    for (const i of [1, 0, 2]) {
      const k = order[i];
      if (!k) continue;
      const div = el('div', 'place p' + (i + 1));
      div.style.setProperty('--kart', k.team === null ? COLORS[k.color].main : TEAMS[k.team].color);
      const cv = el('canvas');
      cv.width = 300;
      cv.height = 220;
      kartThumb(cv, k.color, i === 0 ? -0.55 : i === 1 ? -0.35 : -2.7, k.kart, k.char, k.hat);
      div.append(cv, el('b', '', k.name), el('span', '', detail(k)), el('div', 'block', i + 1));
      stage.append(div);
    }
    // Below the podium: everyone's cup total, or simply the other places.
    const rows = cup && !final ? standing.map((k, i) => [k, `${i + 1}. ${k.name} ${total(k)}`])
      : order.slice(3).map((k, i) => [k, `${i + 4}. ${k.name}${final ? ' ' + total(k) : ''}`]);
    $('podium-rest').replaceChildren(...rows.map(([k, text]) => {
      const li = el('li', '', text);
      li.style.setProperty('--kart', COLORS[k.color].main);
      return li;
    }));
    $('standings-title').hidden = !(cup && !final);
    $('standings-title').textContent = party ? 'הניקוד עד עכשיו' : 'טבלת הגביע';
    const people = race.karts.filter(human);
    const awards = party && final ? giveAwards(cup.stats, people.length ? people : race.karts) : [];
    $('awards').hidden = !awards.length;
    $('awards').replaceChildren(...awards.map(a => {
      const li = el('li'), cv = el('canvas');
      li.style.setProperty('--kart', COLORS[a.who.color].main);
      cv.width = 132;
      cv.height = 100;
      kartThumb(cv, a.who.color, -0.55, a.who.kart, a.who.char, a.who.hat);
      const text = el('div');
      text.append(el('small', '', a.title), el('b', '', a.who.name), el('span', '', a.text));
      li.append(cv, text);
      return li;
    }));
    // Selfies never go into this: it travels to the phones.
    this.recap = final ? {
      title, sub: party ? `מסיבה של ${cup.total} משחקים` : `גביע של ${cup.total} מרוצים`, date: new Date().toLocaleDateString('he-IL'),
      rows: order.map(k => ({ id: k.id, n: k.name, c: k.color, k: k.kart, h: typeof k.char === 'number' ? k.char : this.players.get(k.id)?.char || 0, t: k.hat, p: total(k) })),
      awards: awards.map(a => ({ i: order.indexOf(a.who), title: a.title, text: a.text }))
    } : null;
    $('btn-recap').hidden = !final;
    $('podium-record').hidden = !fresh.length && !note;
    if (note) $('podium-record').textContent = note;
    else if (fresh.length) $('podium-record').textContent = `שיא מסלול חדש! ${fresh[0].name} עם הקפה של ${fmtTime(fresh[0].best)}`;
    $('btn-again').textContent = cup && !final ? (party ? 'למשחק הבא' : 'למרוץ הבא') : party ? 'עוד מסיבה' : cup ? 'גביע חדש' : 'שחקו שוב';
    const conf = $('confetti');
    conf.replaceChildren();
    for (let i = 0; i < 70; i++) {
      const s = document.createElement('i');
      s.style.cssText = `left:${rand(0, 100)}%;background:${COLORS[i % 8].main};animation-delay:${rand(-5, 0)}s;animation-duration:${rand(3, 6)}s`;
      conf.append(s);
    }
    this.setPhase('podium');
    $('btn-again').focus({ preventScroll: true });
  }

  /* --- main loop: fixed 60Hz physics, interpolated drawing --- */
  frame(now) {
    requestAnimationFrame(t => this.frame(t));
    this.view.adapt((now - this.last) / 1000);
    const dt = Math.min(0.1, Math.max(0, (now - this.last) / 1000));
    this.last = now;
    this.acc += dt;
    while (this.acc >= STEP) {
      this.acc -= STEP;
      this.race.step(STEP);
    }
    this.view.draw(this.race, this.acc / STEP, dt);
    if (this.phase === 'countdown' || this.phase === 'race') {
      const mine = this.race.karts.filter(k => !k.bot && !k.finished && !k.out);
      const top = mine.length ? mine : this.race.karts;
      this.sfx.setHum(
        top.reduce((s, k) => s + Math.abs(k.vf), 0) / top.length / PHY.maxSpeed,
        Math.max(0, ...mine.map(k => this.race.driftLevel(k))));
      if (now - this.hudAt > 120) { this.hudAt = now; this.updateBoard(); }
    }
    if (this.phase === 'vote') this.tickVote(now);
    else if (this.phase === 'wheel') this.tickWheel(now);
    this.publishState();
    this.sendFeedback(now);
  }
}

/* ===================== 9. PHONE APP ======================================= */
class PhoneApp {
  constructor() {
    this.net = null;
    this.joined = false;
    this.phase = 'lobby';
    this.room = {};
    this.goAt = 0;
    this.myVote = -1;
    this.kart = clamp(Number(localStore.get('kp-kart')) || 0, 0, KARTS.length - 1);
    this.char = clamp(Number(localStore.get('kp-char')) || 0, 0, CHARS.length - 1);
    this.hat = clamp(Number(localStore.get('kp-hat')) || 0, 0, HATS.length - 1);
    this.hostOnline = true;
    this.fb = null;
    this.evSeen = null;
    this.useItem = 0;
    this.touch = { steer: 0, drift: false, brake: false, gas: false, hold: false };
    this.taps = 0;
    this.tapAt = 0;
    this.aim = { x: 0.5, y: 0.5 };
    this.seq = '';        // Simon: everything pressed this round
    this.pick = -1;       // drawing: the chosen word
    this.askRound = -1;
    this.crowdUntil = 0;
    this.face = null;     // selfie data URL, kept in this tab only
    this.faceCv = null;
    this.useFace = false;
    this.tiltOn = false;
    this.tiltSteer = 0;
    this.tilt = 0;
    this.neutral = 0;
    this.auto = localStore.get('kp-auto') !== '0';
    this.lastSent = '';
    this.color = clamp(Number(localStore.get('kp-color')) || 0, 0, COLORS.length - 1);
    this.buildJoin();
    this.bindPad();
    this.bindMenu();
    this.bindParty();
    this.blockGestures();
    this.netReady = createNet().then(n => {
      this.net = n;
      n.onError = e => { console.error(e); this.error('שגיאת תקשורת עם Firebase. נסו שוב.'); };
      $('local-note').hidden = !n.local;
      return n;
    });
    this.netReady.catch(() => this.error('אין חיבור לאינטרנט. בדקו את הרשת ורעננו את הדף.'));
  }

  /* --- join screen --- */
  buildJoin() {
    const room = (new URLSearchParams(location.search).get('room') || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 4);
    $('in-room').value = room;
    $('in-name').value = localStore.get('kp-name') || '';
    $('in-room').addEventListener('input', e => {
      e.target.value = e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '');
    });
    COLORS.forEach((c, i) => {
      const label = document.createElement('label');
      label.style.setProperty('--kart', c.main);
      const input = document.createElement('input');
      input.type = 'radio';
      input.name = 'color';
      input.value = i;
      input.checked = i === this.color;
      input.setAttribute('aria-label', c.name);
      input.addEventListener('change', () => { this.color = i; });
      const cv = document.createElement('canvas');
      cv.width = 132;
      cv.height = 100;
      kartThumb(cv, i);
      label.append(input, cv);
      $('colors').append(label);
    });
    $('join-form').addEventListener('submit', e => { e.preventDefault(); this.join(); });
  }
  error(msg) {
    if (this.joined) { this.status(msg); return; }
    $('join-error').textContent = msg;
  }

  async join() {
    const room = $('in-room').value.trim(), name = cleanName($('in-name').value);
    this.error('');
    if (room.length !== 4) return this.error('קוד החדר הוא 4 תווים. הוא מופיע על מסך הטלוויזיה.');
    if (!name) return this.error('כתבו כינוי כדי שיזהו אתכם במרוץ.');
    if (this.joining || this.joined) return;
    this.joining = true;
    $('btn-join').disabled = true;
    // Needs the click gesture, so it runs before any await.
    document.documentElement.requestFullscreen?.()
      .then(() => screen.orientation?.lock?.('landscape')).catch(() => {});
    try {
      const net = await this.netReady;
      const host = await Promise.race([
        net.get(`rooms/${room}/host`),
        new Promise((_, no) => setTimeout(() => no(new Error('timeout')), 8000))
      ]);
      if (!host) throw new Error('missing');
      if (!host.online) throw new Error('offline');
      this.enter(net, room, name);
    } catch (e) {
      if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
      this.error(e.message === 'missing' ? 'לא מצאנו חדר עם הקוד הזה. בדקו את הקוד על הטלוויזיה.'
        : e.message === 'offline' ? 'הטלוויזיה של החדר הזה לא מחוברת כרגע.'
          : 'לא הצלחנו להתחבר. בדקו את האינטרנט ונסו שוב.');
    } finally {
      this.joining = false;
      $('btn-join').disabled = false;
    }
  }

  enter(net, room, name) {
    localStore.set('kp-name', name);
    localStore.set('kp-color', this.color);
    // Remember who we are so a refresh returns to the same kart. In local test
    // mode every tab has to be a different player.
    const mem = net.local ? tabStore : localStore;
    this.pid = mem.get('kp-pid') || 'p' + Math.random().toString(36).slice(2, 12);
    mem.set('kp-pid', this.pid);
    this.base = `rooms/${room}`;
    this.joined = true;
    this.name = name;
    this.lastSent = '';
    this.evSeen = null;
    this.fb = null;
    document.body.dataset.screen = 'menu';
    $('my-name').textContent = $('menu-name').textContent = name;
    this.paint();

    const first = net.remove(`${this.base}/fb/${this.pid}`); // forget old "room full"
    this.send();
    net.onConnection(c => { if (c && this.joined) this.sendFace(); });
    this.leaveRoom = net.presence(`${this.base}/players/${this.pid}`, () => this.me());
    this.unwatch = [
      net.watch(`${this.base}/state`, v => this.onState(v)),
      net.watch(`${this.base}/host`, v => { this.hostOnline = !!v && v.online === true; if (v?.id !== this.hostId) { this.hostId = v?.id; this.sendFace(); } this.watchHost(); this.refresh(); })
    ];
    Promise.resolve(first).then(() => {
      if (this.joined) this.unwatch.push(net.watch(`${this.base}/fb/${this.pid}`, v => this.onFeedback(v)));
    });
    if (!this.awake) { this.awake = true; keepAwake(); }
  }

  me() { return { name: this.name, color: this.color, kart: this.kart, char: this.char, hat: this.hat, face: this.useFace && !!this.face, online: true }; }
  // The TV deletes the picture as soon as it has it; if either side vanishes, the server does.
  sendFace() {
    if (!this.useFace || !this.face || !this.joined) return;
    this.net.tidy(`${this.base}/faces/${this.pid}`);
    this.net.set(`${this.base}/faces/${this.pid}`, this.face);
  }
  cmd(act, v = 0) {
    if (!this.joined) return;
    // A key per tap: reusing one could lose a tap to the TV's removal of the last one.
    this.cmdNo = Math.max(Date.now(), (this.cmdNo || 0) + 1);
    this.net.set(`${this.base}/cmds/${this.pid}-${this.cmdNo}`, { act, v });
  }
  isHost() { return this.room.host === this.pid; }

  onState(v) {
    if (v) {
      if (v.phase === 'race' && this.phase === 'countdown') this.goAt = Date.now();
      if (v.phase === 'vote' && this.phase !== 'vote') { this.myVote = -1; navigator.vibrate?.(40); }
      this.phase = v.phase;
      this.room = v;
    }
    this.refresh();
  }
  // The TV is gone for good: tidy up so the room does not stay in the database.
  watchHost() {
    clearTimeout(this.goneTimer);
    if (this.hostOnline) return;
    this.goneTimer = setTimeout(async () => {
      if (!this.joined || this.hostOnline || !this.net.connected) return;
      const base = this.base;
      this.leave('הטלוויזיה נסגרה. סרקו קוד חדש כדי לשחק שוב.');
      await this.leaving;
      this.net.remove(base);
    }, 10 * 60e3);
  }

  /* --- menus (lobby, vote, results) --- */
  bindMenu() {
    this.segMode = gameGrid($('m-mode'), i => this.cmd('mode', i));
    this.segLevel = segment($('m-level'), LEVELS.map(l => l.name), i => this.cmd('level', i));
    $('m-teams').addEventListener('click', () => this.cmd('teams', this.room.teams ? 0 : 1));
    this.segLen = segment($('m-len'), PARTY_LENGTHS.map(n => `${n} משחקים`), i => this.cmd('len', i));
    $('m-wheel').addEventListener('click', () => this.cmd('wheel', this.room.wheel ? 0 : 1));
    this.markPool = poolGrid($('m-pool-grid'), $('m-pool-sets'), i => this.cmd('pool', i));
    $('m-pool-btn').addEventListener('click', () => { this.poolOpen = !this.poolOpen; this.refresh(); });
    this.recapView = new RecapView('לצרף את הסלפי שלי');
    $('m-recap').addEventListener('click', () => {
      if (this.room.recap) this.recapView.open(JSON.parse(this.room.recap), new Map(this.faceCv && this.useFace ? [[this.pid, this.faceCv]] : []));
    });
    $('reacts').append(...REACTIONS.map((e, i) => {
      const b = el('button', '', e);
      b.setAttribute('aria-label', 'תגובה ' + e);
      b.addEventListener('click', () => {
        if (Date.now() < (this.reactAt || 0)) return;
        this.reactAt = Date.now() + 500;
        this.cmd('react', i);
        navigator.vibrate?.(12);
        document.body.classList.remove('reacting');
        b.classList.remove('hit');
        void b.offsetWidth;
        b.classList.add('hit');
      });
      return b;
    }));
    $('btn-react').addEventListener('click', () => document.body.classList.toggle('reacting'));
    $('m-less').addEventListener('click', () => this.cmd('bots', -1));
    $('m-more').addEventListener('click', () => this.cmd('bots', 1));
    $('m-start').addEventListener('click', () => this.cmd('start'));
    $('m-next').addEventListener('click', () => this.cmd('next'));
    $('m-lobby').addEventListener('click', () => this.cmd('lobby'));
    $('m-side').addEventListener('click', () => this.cmd('team'));
    $('m-leave').addEventListener('click', () => this.leave());
    const picker = (box, list, key, label) => {
      $(box).replaceChildren(...list.map((_, i) => {
        const b = el('button');
        const cv = el('canvas');
        cv.width = 132;
        cv.height = 100;
        b.append(cv, ...label(i));
        b.addEventListener('click', () => {
          if (key === 'char' && i === CHARS.length) { this.openSelfie(); return; }
          if (key === 'char') this.useFace = false;
          this[key] = i;
          localStore.set('kp-' + key, i);
          this.net.set(`${this.base}/players/${this.pid}`, this.me());
          this.drawPickers();
        });
        return b;
      }));
    };
    picker('m-karts', KARTS, 'kart', i => [el('b', '', KARTS[i].name), el('small', '', KARTS[i].hint)]);
    picker('m-hats', HATS, 'hat', i => [el('b', '', HATS[i])]);
    picker('m-chars', [...CHARS, ''], 'char', i => [el('b', '', CHARS[i] || 'סלפי')]);
  }
  drawPickers() {
    const color = this.fb?.color ?? this.color;
    const key = [color, this.kart, this.char, this.hat, this.useFace, (this.face || '').length].join();
    const char = this.useFace && this.faceCv ? this.faceCv : this.char;
    if (key === this.drawn) return;
    this.drawn = key;
    [...$('m-karts').children].forEach((b, i) => {
      kartThumb(b.firstChild, color, -0.55, i, char, this.hat);
      b.setAttribute('aria-pressed', String(i === this.kart));
    });
    [...$('m-hats').children].forEach((b, i) => {
      kartThumb(b.firstChild, color, -0.55, this.kart, char, i);
      b.setAttribute('aria-pressed', String(i === this.hat));
    });
    [...$('m-chars').children].forEach((b, i) => {
      const cv = b.firstChild, paint = () => {
        const c = cv.getContext('2d');
        c.clearRect(0, 0, cv.width, cv.height);
        c.save();
        c.translate(cv.width / 2 - 4, cv.height / 2);
        c.scale(3.5, 3.5);
        if (i < CHARS.length) driverHead(c, i, COLORS[color]);
        else if (this.faceCv) c.drawImage(this.faceCv, -12, -12, 24, 24);
        else { // a camera
          c.fillStyle = '#fff8e7';
          roundRect(c, -12, -7, 24, 16, 3);
          c.fill();
          c.fillRect(-5, -10, 10, 5);
          c.fillStyle = '#1d2038';
          c.beginPath();
          c.arc(0, 1, 5.5, 0, TAU);
          c.fill();
        }
        c.restore();
      };
      cv.oncontextrestored = paint;
      paint();
      b.setAttribute('aria-pressed', String(this.useFace ? i === CHARS.length : i === this.char));
    });
  }
  refreshMenu() {
    const r = this.room, host = this.isHost(), lobby = this.phase === 'lobby';
    $('m-host').hidden = !(lobby && host);
    $('m-me').hidden = !lobby;
    $('m-start').disabled = !!r.block;
    $('m-end').hidden = !(this.phase === 'podium' && host);
    $('m-recap').hidden = !(this.phase === 'podium' && r.recap);
    if (!r.recap && this.recapView.data) this.recapView.close();
    $('m-vote').hidden = this.phase !== 'vote';
    if (lobby) {
      this.segMode(MODE_IDS.indexOf(r.mode));
      this.segLevel(r.level);
      $('m-teams').setAttribute('aria-pressed', String(!!r.teams));
      $('m-teams').disabled = !!MODES[r.mode]?.teams;
      $('m-hint').textContent = r.block || MODES[r.mode]?.how || '';
      const pool = (r.pool || '').split(',');
      $('m-len-row').hidden = $('m-pool-btn').hidden = r.mode !== 'party';
      $('m-pool').hidden = r.mode !== 'party' || !this.poolOpen;
      $('m-pool-btn').textContent = `משחקים בהצבעה: ${pool.length} מתוך ${PARTY_GAMES.length}`;
      $('m-pool-btn').setAttribute('aria-expanded', String(!!this.poolOpen));
      this.markPool(pool);
      this.segLen(PARTY_LENGTHS.indexOf(r.len));
      $('m-wheel').disabled = !r.canWheel;
      $('m-wheel').setAttribute('aria-pressed', String(!!r.wheel));
      $('m-bots').textContent = r.bots ?? 0;
      const team = TEAMS[this.fb?.team];
      $('m-side').hidden = !r.teams || !team;
      if (team) {
        $('m-side').textContent = `אתם ב${team.name}. להחלפת קבוצה`;
        $('m-side').style.setProperty('--kart', team.color);
      }
      this.drawPickers();
    }
    $('m-next').textContent = r.mode === 'party' ? (r.last ? 'עוד מסיבה' : 'למשחק הבא') : r.mode === 'cup' ? (r.last ? 'גביע חדש' : 'למרוץ הבא') : 'שחקו שוב';
    if (this.phase === 'vote') {
      if (this.voteKey !== r.vote) {
        this.voteKey = r.vote;
        $('m-vote').replaceChildren(...(r.vote || '').split(',').map((id, i) => {
          const def = TRACKS.find(t => t.id === id);
          if (!def && !MODES[id]) return el('button', 'track-card');
          const b = voteCard(def ? buildTrack(def) : { id, name: MODES[id].name }, 240, 163);
          b.addEventListener('click', () => { this.myVote = i; this.cmd('vote', i); this.refresh(); });
          return b;
        }));
      }
      [...$('m-vote').children].forEach((b, i) => {
        b.classList.toggle('chosen', (r.chosen >= 0 ? r.chosen : this.myVote) === i);
        b.classList.toggle('lost', r.chosen >= 0 && r.chosen !== i);
      });
    }
  }

  leave(msg = '') {
    clearTimeout(this.goneTimer);
    this.joined = false;
    this.unwatch.forEach(f => f());
    this.leaving = Promise.resolve(this.leaveRoom());
    for (const n of ['inputs', 'faces']) this.net.remove(`${this.base}/${n}/${this.pid}`);
    this.closeSelfie();
    this.recapView.close();
    this.face = this.faceCv = null;
    this.useFace = false;
    this.setTilt(false);
    document.body.dataset.screen = 'join';
    if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
    this.error(msg);
  }

  /* --- TV -> phone --- */
  onFeedback(v) {
    if (!v) return;
    if (v.full) { this.leave('החדר מלא (8 נהגים). נסו שוב כשמישהו יוצא.'); return; }
    this.fb = v;
    if (this.evSeen !== null && v.n !== this.evSeen) {
      if (v.ev === 'hit' || v.ev === 'pop' || v.ev === 'out') this.buzz([140, 50, 220], 'hit');
      else if (v.ev === 'boost') this.buzz([70], 'boost');
      else if (v.ev === 'start') this.buzz([40, 30, 120], 'boost');
      else if (v.ev === 'block') this.buzz([60, 30, 60]);
      else if (v.ev === 'ink') this.buzz([200]);
      else if (v.ev === 'crown') this.buzz([40, 40, 40], 'boost');
      else if (v.ev === 'bomb') this.buzz([90, 40, 90, 40, 90], 'hit');
      else if (v.ev === 'score') this.buzz([30]);
      else if (v.ev === 'rush') this.buzz([60, 40, 60], 'boost');
      else if (v.ev === 'early') this.buzz([300], 'hit');
      else if (v.ev === 'pickup') this.buzz([25]);
      else if (v.ev === 'finish') this.buzz([80, 60, 80, 60, 200], 'boost');
    }
    this.evSeen = v.n;
    this.refresh();
  }
  buzz(pattern, flash) {
    navigator.vibrate?.(pattern);
    if (!flash) return; // iPhones cannot vibrate from the web: flash as well
    const b = document.body;
    b.classList.remove('flash-hit', 'flash-boost');
    void b.offsetWidth;
    b.classList.add('flash-' + flash);
  }
  status(t) { $('status').textContent = $('menu-status').textContent = $('crowd-status').textContent = t; }
  paint() {
    const c = COLORS[this.fb?.color ?? this.color] || COLORS[0];
    document.body.style.setProperty('--kart', c.main);
    document.body.style.setProperty('--kart-dark', c.dark);
  }
  refresh() {
    if (!this.joined) return;
    const f = this.fb;
    this.paint();
    const live = this.phase === 'countdown' || this.phase === 'race', id = this.room.game || this.room.mode, game = MODES[id];
    const mini = !!game && !['race', 'cup', 'battle', 'party'].includes(id), twist = this.room.twist && !this.room.twist.startsWith('בלי') ? this.room.twist : '';
    const crowd = this.phase === 'race' && !!this.room.crowd && !!f && (!f.racing || f.out || f.done);
    document.body.dataset.pad = game?.pad || 'drive';
    $('btn-tap').textContent = game?.btn || '';
    const screen = crowd ? 'crowd' : live && f?.racing ? 'pad' : 'menu';
    if (document.body.dataset.screen !== screen) {
      document.body.dataset.screen = screen;
      document.body.classList.remove('reacting');
      this.taps = 0; // every game counts from zero
      this.askRound = -1;
      this.closeSelfie();
      this.aim = { x: 0.5, y: 0.5 };
      $('aim-dot').style.left = $('aim-dot').style.top = '50%';
      this.lastSent = '';
      this.releaseAll();
    }
    document.body.classList.toggle('inked', live && !!f?.ink);
    this.refreshMenu();
    this.refreshParty(f?.x || {});
    if (crowd) this.refreshCrowd();
    const boss = this.room.hostName || 'הטלוויזיה', place = f?.rank ? `סיימתם במקום ה${RANK_HE[f.rank]}!` : '';
    if (!this.hostOnline) this.status('הטלוויזיה התנתקה. מחכים שתחזור…');
    else if (this.phase === 'lobby') this.status(this.isHost() ? 'אתם מנהלים את המשחק. כשכולם בפנים, התחילו' : `${game ? `המשחק: ${game.name}. ` : ''}מחכים ל${boss}`);
    else if (this.phase === 'vote') this.status(this.room.chosen >= 0 ? 'יוצאים לדרך!' : this.myVote >= 0 ? 'הצבעתם. אפשר עוד לשנות' : MODES[(this.room.vote || '').split(',')[0]] ? 'מה משחקים עכשיו? הצביעו' : 'איפה מתחרים? בחרו מסלול');
    else if (this.phase === 'wheel') this.status(this.room.twist || 'הגלגל מסתובב…');
    else if (this.phase === 'podium') this.status(this.isHost() ? place || 'מה עכשיו?' : `${place} מחכים ל${boss}`.trim());
    else if (crowd) this.status(f.done ? `${place} עכשיו אתם בקהל` : f.out ? 'אתם בחוץ, אבל הקהל קובע!' : 'המשחק כבר התחיל. בינתיים אתם בקהל');
    else if (!f?.racing) this.status('המשחק כבר התחיל. תצטרפו לסיבוב הבא');
    else if (this.phase === 'countdown') this.status(mini ? `${game.how}${twist ? ` ${twist}` : ''}` : twist || 'לחצו "זינוק" בדיוק כשמופיע "סע!"');
    else if (f.text) this.status(f.text);
    else if (f.out) this.status('נגמרו הבלונים! צפו בטלוויזיה');
    else if (f.battle) this.status(`מקום ${f.rank} · בלונים: ${f.balloons}`);
    else if (f.done) this.status(place);
    else this.status(`מקום ${f.rank} · הקפה ${f.lap}/${LAPS}`);

    const item = f?.item || '';
    const btn = $('btn-item'), launch = this.canLaunch();
    btn.classList.toggle('launch', launch);
    if (launch && this.phase === 'race') setTimeout(() => this.refresh(), 750);
    btn.classList.toggle('ready', !!item);
    btn.classList.toggle('rolling', !!f?.roll);
    if (btn.dataset.item !== item) {
      btn.dataset.item = item;
      $('item-icon').innerHTML = iconSvg(item);
    }
    $('item-label').textContent = launch ? 'זינוק!' : item ? 'הפעל ' + ITEMS[item].name : f?.roll ? 'מגריל…' : 'אין פריט';
  }

  canLaunch() { return this.phase === 'countdown' || (this.phase === 'race' && Date.now() - this.goAt < 700); }

  /* --- phone -> TV: one small write, only when something changed --- */
  send() {
    if (!this.joined) return;
    const t = this.touch;
    let doc = {
      steer: t.steer || (this.tiltOn ? this.tiltSteer : 0),
      drift: t.drift, brake: t.brake,
      gas: this.auto || t.gas,
      useItem: this.useItem
    };
    const kind = document.body.dataset.pad;
    if (kind === 'hold') doc = { hold: t.hold };
    else if (kind === 'tap') doc = { tap: this.taps, at: this.tapAt };
    else if (kind === 'aim') doc = { tap: this.taps, at: this.tapAt, ax: +this.aim.x.toFixed(3), ay: +this.aim.y.toFixed(3) };
    else if (kind === 'simon') doc = { seq: this.seq, r: this.askRound };
    else if (kind === 'draw') doc = { pick: this.pick, r: this.askRound };
    const key = JSON.stringify(doc);
    if (key === this.lastSent) return;
    this.lastSent = key;
    this.net.set(`${this.base}/inputs/${this.pid}`, doc);
  }

  // Fast streams (aiming, tug of war): at most one write per `ms`, last one always sent.
  sendSoon(ms) {
    this.soon ||= setTimeout(() => { this.soon = 0; this.send(); }, ms);
  }
  bindTap() {
    const b = $('btn-tap'), pad = $('aim');
    b.addEventListener('pointerdown', e => {
      e.preventDefault();
      if (document.body.dataset.pad === 'hold') return;
      this.taps++;
      this.tapAt = this.net.now();
      b.classList.remove('hit');
      void b.offsetWidth;
      b.classList.add('hit');
      navigator.vibrate?.(12);
      if ((this.room.game || this.room.mode) === 'tug') this.sendSoon(130);
      else this.send();
    });
    // Aiming works like a laptop touchpad: only the movement counts.
    let id = null, x = 0, y = 0;
    const show = () => { $('aim-dot').style.left = this.aim.x * 100 + '%'; $('aim-dot').style.top = this.aim.y * 100 + '%'; };
    pad.addEventListener('pointerdown', e => { e.preventDefault(); capture(pad, e); id = e.pointerId; x = e.clientX; y = e.clientY; });
    pad.addEventListener('pointermove', e => {
      if (e.pointerId !== id) return;
      const box = pad.getBoundingClientRect();
      this.aim.x = clamp(this.aim.x + ((e.clientX - x) / box.width) * 1.35, 0, 1);
      this.aim.y = clamp(this.aim.y + ((e.clientY - y) / box.height) * 1.35, 0, 1);
      x = e.clientX;
      y = e.clientY;
      show();
      this.sendSoon(60);
    });
    ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(t => pad.addEventListener(t, e => { if (e.pointerId === id) id = null; }));
  }

  /* --- Simon, drawing, audience, selfie --- */
  bindParty() {
    [...$('simon').children].forEach((b, i) => b.addEventListener('pointerdown', e => {
      e.preventDefault();
      if (!this.fb?.x?.open || this.seq.length > 40) return;
      this.seq += i;
      b.classList.remove('hit');
      void b.offsetWidth;
      b.classList.add('hit');
      navigator.vibrate?.(15);
      this.send();
    }));

    // Drawing: shown here at once, sent to the TV in small pieces.
    const cv = $('d-paper'), c = cv.getContext('2d');
    const pens = ['#1b1d2a', '#e8362f', '#2f7df6', '#1fae58', '#ffc21f', '#ff8a1f', '#8a5a2f', '#ff74b8', '#a35bf5', '#ffffff'], sizes = [7, 18, 44];
    let pen = 0, size = 0, id = null, last = null, buffer = [], timer = 0;
    this.wipePaper = () => { c.fillStyle = '#fff'; c.fillRect(0, 0, cv.width, cv.height); buffer = []; id = null; };
    this.wipePaper();
    const put = doc => {
      this.inkNo = Math.max(Date.now() * 10, (this.inkNo || 0) + 1);
      this.net.set(`${this.base}/ink/${this.inkNo}`, { by: this.pid, r: this.askRound, ...doc });
    };
    const flush = () => {
      clearTimeout(timer);
      timer = 0;
      if (buffer.length < 2) return;
      put({ c: pens[pen], w: sizes[size], p: buffer.join() });
      buffer = buffer.slice(-2); // the next piece starts where this one ended
    };
    const at = e => { const b = cv.getBoundingClientRect(); return [e.clientX, e.clientY].map((v, i) => Math.round(clamp((v - (i ? b.top : b.left)) / (i ? b.height : b.width), 0, 1) * 1000)); };
    const move = e => {
      const p = at(e);
      c.strokeStyle = pens[pen];
      c.lineWidth = sizes[size];
      c.lineCap = c.lineJoin = 'round';
      c.beginPath();
      c.moveTo(last[0] * cv.width / 1000, last[1] * cv.height / 1000);
      c.lineTo(p[0] * cv.width / 1000 + 0.1, p[1] * cv.height / 1000);
      c.stroke();
      last = p;
      buffer.push(...p);
      timer ||= setTimeout(flush, 90);
    };
    cv.addEventListener('pointerdown', e => {
      e.preventDefault();
      if (id !== null || this.fb?.x?.role !== 'draw') return;
      capture(cv, e);
      id = e.pointerId;
      last = at(e);
      buffer = [];
      move(e);
    });
    cv.addEventListener('pointermove', e => { if (e.pointerId === id) (e.getCoalescedEvents?.() || [e]).concat(e).slice(-6).forEach(move); });
    ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(t => cv.addEventListener(t, e => { if (e.pointerId === id) { flush(); buffer = []; id = null; } }));
    const mark = () => {
      [...$('d-colors').children].forEach((b, i) => b.setAttribute('aria-pressed', String(i === pen)));
      [...$('d-sizes').children].forEach((b, i) => b.setAttribute('aria-pressed', String(i === size)));
    };
    $('d-colors').replaceChildren(...pens.map((p, i) => {
      const b = el('button');
      b.style.background = p;
      b.setAttribute('aria-label', i === pens.length - 1 ? 'מחק' : `צבע ${i + 1}`);
      if (i === pens.length - 1) b.textContent = 'מחק';
      b.addEventListener('click', () => { flush(); buffer = []; pen = i; if (i === pens.length - 1 && !size) size = 1; mark(); });
      return b;
    }));
    $('d-sizes').replaceChildren(...sizes.map((s, i) => {
      const b = el('button'), dot = el('i');
      dot.style.width = dot.style.height = `${6 + i * 8}px`;
      b.append(dot);
      b.setAttribute('aria-label', `עובי ${i + 1}`);
      b.addEventListener('click', () => { flush(); buffer = []; size = i; mark(); });
      return b;
    }));
    mark();
    $('d-clear').addEventListener('click', () => { this.wipePaper(); put({ clear: true }); });
    $('d-guess').addEventListener('submit', e => {
      e.preventDefault();
      const text = $('d-text').value.trim();
      $('d-text').value = '';
      if (text) this.cmd('guess', text.slice(0, 20));
    });

    $('selfie-shoot').addEventListener('click', () => this.shootSelfie());
    $('selfie-cancel').addEventListener('click', () => this.closeSelfie());
    $('selfie-file').addEventListener('change', async e => {
      const f = e.target.files[0];
      e.target.value = '';
      if (!f) return;
      const img = new Image();
      img.onload = () => { this.takeFace(img, img.naturalWidth, img.naturalHeight, false); URL.revokeObjectURL(img.src); };
      img.src = URL.createObjectURL(f);
    });
  }
  refreshParty(x) {
    if (x.r !== undefined && x.r !== this.askRound) { // a new round
      this.askRound = x.r;
      this.seq = '';
      this.pick = -1;
      this.wipePaper();
      $('d-text').value = '';
    }
    $('simon').classList.toggle('closed', !x.open);
    const role = x.role || 'wait', box = $('sketch');
    if (box.dataset.role !== role) {
      box.dataset.role = role;
      if (role !== 'guess') $('d-text').blur();
    }
    if (role === 'pick' && this.wordsKey !== x.words) {
      this.wordsKey = x.words;
      $('d-words').replaceChildren(...x.words.split(',').map((w, i) => {
        const b = el('button', 'go', w);
        b.addEventListener('click', () => { this.pick = i; this.send(); });
        return b;
      }));
    }
  }
  refreshCrowd() {
    const wait = this.crowdUntil - Date.now(), list = $('crowd-list');
    list.classList.toggle('cool', wait > 0);
    if (wait > 0) { clearTimeout(this.crowdTimer); this.crowdTimer = setTimeout(() => this.refresh(), wait + 30); }
    if (this.crowdKey === this.room.crowd) return;
    this.crowdKey = this.room.crowd;
    list.replaceChildren(...JSON.parse(this.room.crowd).map(([i, name, color]) => {
      const li = el('li');
      li.style.setProperty('--kart', COLORS[color].main);
      const act = (what, html, label) => {
        const b = el('button');
        b.innerHTML = html;
        b.append(label);
        b.addEventListener('click', () => {
          if (Date.now() < this.crowdUntil) return;
          this.crowdUntil = Date.now() + 3800;
          this.cmd(what, i);
          navigator.vibrate?.(20);
          this.refresh();
        });
        return b;
      };
      li.append(el('b', '', name), act('banana', iconSvg('banana'), 'בננה'), act('push', iconSvg('turbo'), 'דחיפה'));
      return li;
    }));
  }
  async openSelfie() {
    if (!navigator.mediaDevices?.getUserMedia) { $('selfie-file').click(); return; }
    $('selfie').hidden = false;
    $('selfie-shoot').disabled = true;
    try {
      const s = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user', width: { ideal: 640 }, height: { ideal: 640 } } });
      if ($('selfie').hidden) { s.getTracks().forEach(t => t.stop()); return; }
      this.camera = s;
      $('selfie-video').srcObject = s;
      await $('selfie-video').play();
      $('selfie-shoot').disabled = false;
    } catch {
      this.closeSelfie();
      this.status('אין גישה למצלמה. אשרו אותה בהגדרות הדפדפן ונסו שוב');
    }
  }
  closeSelfie() {
    this.camera?.getTracks().forEach(t => t.stop());
    this.camera = null;
    $('selfie-video').srcObject = null;
    $('selfie').hidden = true;
  }
  shootSelfie() {
    const v = $('selfie-video');
    if (v.videoWidth) this.takeFace(v, v.videoWidth, v.videoHeight, true);
  }
  // Crops the circle that the guide shows (76% of the short side) to a tiny JPEG.
  async takeFace(src, w, h, mirror) {
    const cv = el('canvas'), c = cv.getContext('2d'), s = Math.min(w, h) * 0.76;
    cv.width = cv.height = FACE;
    if (mirror) { c.translate(FACE, 0); c.scale(-1, 1); }
    c.drawImage(src, (w - s) / 2, (h - s) / 2, s, s, 0, 0, FACE, FACE);
    this.face = cv.toDataURL('image/jpeg', 0.8);
    this.faceCv = await loadFace(this.face);
    this.useFace = !!this.faceCv;
    this.closeSelfie();
    this.sendFace();
    this.net.set(`${this.base}/players/${this.pid}`, this.me());
    this.drawPickers();
  }

  bindPad() {
    this.bindTap();
    // Steering is one surface: a thumb can slide from left to right without lifting.
    const pad = $('steer');
    const fingers = new Map();
    const update = () => {
      this.touch.steer = fingers.size ? [...fingers.values()].pop() : 0;
      $('steer-l').classList.toggle('on', this.touch.steer < 0);
      $('steer-r').classList.toggle('on', this.touch.steer > 0);
      this.send();
    };
    const track = e => {
      const r = pad.getBoundingClientRect();
      fingers.set(e.pointerId, e.clientX < r.left + r.width / 2 ? -1 : 1);
      update();
    };
    pad.addEventListener('pointerdown', e => { e.preventDefault(); capture(pad, e); fingers.delete(e.pointerId); track(e); });
    pad.addEventListener('pointermove', e => { if (fingers.has(e.pointerId)) track(e); });
    const lift = e => { if (fingers.delete(e.pointerId)) update(); };
    ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(t => pad.addEventListener(t, lift));

    const releases = [];
    const hold = (id, key) => {
      const el = $(id), ids = new Set();
      const set = () => {
        this.touch[key] = ids.size > 0;
        el.classList.toggle('on', ids.size > 0);
        this.send();
      };
      el.addEventListener('pointerdown', e => { e.preventDefault(); capture(el, e); ids.add(e.pointerId); set(); });
      ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(t =>
        el.addEventListener(t, e => { if (ids.delete(e.pointerId)) set(); }));
      releases.push(() => { ids.clear(); set(); });
    };
    hold('btn-drift', 'drift');
    hold('btn-tap', 'hold');
    hold('btn-brake', 'brake');
    hold('btn-gas', 'gas');

    const item = $('btn-item');
    item.addEventListener('pointerdown', e => {
      e.preventDefault();
      item.classList.add('on');
      if (!this.fb?.item && !this.canLaunch()) return;
      this.useItem = Math.max(Date.now(), this.useItem + 1);
      this.send();
    });
    ['pointerup', 'pointercancel', 'pointerleave'].forEach(t => item.addEventListener(t, () => item.classList.remove('on')));

    // Never leave a button stuck when a call or notification interrupts.
    const releaseAll = this.releaseAll = () => { fingers.clear(); update(); releases.forEach(f => f()); };
    addEventListener('blur', releaseAll);
    document.addEventListener('visibilitychange', () => { if (document.hidden) releaseAll(); });

    $('btn-tilt').addEventListener('click', () => this.toggleTilt());
    $('btn-calibrate').addEventListener('click', () => { this.neutral = this.tilt; navigator.vibrate?.(30); });
    $('btn-auto').addEventListener('click', () => {
      this.auto = !this.auto;
      localStore.set('kp-auto', this.auto ? '1' : '0');
      this.showAuto();
      this.send();
    });
    for (const id of ['btn-leave', 'crowd-leave']) $(id).addEventListener('click', () => this.leave());
    $('btn-portrait-ok').addEventListener('click', () => document.body.classList.add('portrait-ok'));
    this.showAuto();
  }
  showAuto() {
    $('btn-auto').setAttribute('aria-pressed', String(this.auto));
    document.body.classList.toggle('manual-gas', !this.auto);
  }

  /* --- tilt steering --- */
  async toggleTilt() {
    if (this.tiltOn) { this.setTilt(false); return; }
    const D = window.DeviceOrientationEvent;
    if (!D) { this.status('הטלפון הזה לא תומך בהיגוי בהטיה'); return; }
    try { // iOS asks for permission, and only from a tap
      if (D.requestPermission && (await D.requestPermission()) !== 'granted') throw new Error('denied');
    } catch {
      this.status('אין הרשאה לחיישן התנועה. ההיגוי נשאר בכפתורים');
      return;
    }
    this.setTilt(true);
  }
  setTilt(on) {
    this.tiltOn = on;
    this.tiltSteer = 0;
    $('btn-tilt').setAttribute('aria-pressed', String(on));
    $('btn-calibrate').hidden = !on;
    document.body.classList.toggle('tilting', on);
    if (on) {
      this.needNeutral = true;
      this.onTilt ||= e => this.readTilt(e);
      addEventListener('deviceorientation', this.onTilt);
    } else if (this.onTilt) {
      removeEventListener('deviceorientation', this.onTilt);
    }
    this.send();
  }
  readTilt(e) {
    if (e.beta == null || e.gamma == null) return;
    // Gravity along the screen's horizontal axis: works held flat or upright.
    const rad = Math.PI / 180, b = e.beta * rad, g = e.gamma * rad;
    const gx = Math.cos(b) * Math.sin(g), gy = -Math.sin(b);
    const angle = (((screen.orientation?.angle ?? window.orientation ?? 0) % 360) + 360) % 360;
    const side = angle === 90 ? -gy : angle === 270 ? gy : angle === 180 ? -gx : gx;
    this.tilt = Math.asin(clamp(side, -1, 1)) / rad;
    if (this.needNeutral) { this.needNeutral = false; this.neutral = this.tilt; }
    // Hysteresis: engage at 9 degrees, release at 5, so it never chatters.
    const d = this.tilt - this.neutral, s = Math.sign(d);
    const next = Math.abs(d) > 9 ? s : Math.abs(d) < 5 || s !== this.tiltSteer ? 0 : this.tiltSteer;
    if (next !== this.tiltSteer) { this.tiltSteer = next; this.send(); }
    $('tilt-dot').style.transform = `translateX(${clamp(d, -30, 30) * 3}%)`;
  }

  blockGestures() {
    const inPad = () => document.body.dataset.screen === 'pad';
    document.addEventListener('touchmove', e => { if (inPad()) e.preventDefault(); }, { passive: false });
    ['gesturestart', 'dblclick', 'contextmenu'].forEach(t =>
      document.addEventListener(t, e => { if (t !== 'contextmenu' || inPad()) e.preventDefault(); }));
  }
}
function capture(el, e) { try { el.setPointerCapture(e.pointerId); } catch { /* synthetic pointer */ } }

/* ===================== BOOT =============================================== */
document.addEventListener('DOMContentLoaded', () => {
  window.kartParty = document.body.dataset.page === 'tv' ? new TvApp() : new PhoneApp();
});
