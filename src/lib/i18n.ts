/**
 * Interface text in English and Hindi: `t('key')` for shared labels, `tr('English text')` for page text.
 * School records stay in English; navigation,
 * dashboards, auth and common actions are translated so the toggle is useful.
 */
export type Language = 'en' | 'hi';

const en = {
  // Common
  searchPlaceholder: 'Search courses, assignments and more',
  viewAll: 'View All',
  back: 'Back',
  cancel: 'Cancel',
  save: 'Save',
  delete: 'Delete',
  edit: 'Edit',
  loading: 'Loading…',
  retry: 'Try Again',
  download: 'Download',
  submit: 'Submit',
  close: 'Close',
  all: 'All',
  search: 'Search',
  status: 'Status',
  actions: 'Actions',
  language: 'Language',
  theme: 'Theme',
  logout: 'Logout',
  profile: 'Profile',
  settings: 'Settings',
  // Roles
  roleAdmin: 'Administrator',
  roleTeacher: 'Teacher',
  roleStudent: 'Student',
  // Navigation
  navDashboard: 'Dashboard',
  navMyActivities: 'My Activities',
  navEnrolledCourses: 'Enrolled Courses',
  navAssignments: 'Assignments',
  navAttendance: 'Attendance',
  navFees: 'Fees',
  navExams: 'Exams & Results',
  navTimetable: 'Timetable',
  navLibrary: 'Library',
  navNotices: 'Notices',
  navStudents: 'Students',
  navTeachers: 'Teachers',
  navCourses: 'Courses',
  navFinance: 'Finance',
  navReports: 'Reports & Analytics',
  navCalendar: 'Events Calendar',
  navTransport: 'Transport',
  navHostel: 'Hostel',
  navAdminExams: 'Examinations',
  navMyClasses: 'My Classes',
  navLeaveRequests: 'Leave Requests',
  navProfileSettings: 'Profile & Settings',
  // Landing
  landingTitle1: 'Learn Today.',
  landingTitle2: 'Build Tomorrow.',
  landingSubtitle: 'Attendance, assignments, fees, exams and reports for schools and colleges in India, kept in one place.',
  landingLogin: 'Login to SAHI LMS',
  landingExplore: 'Explore the portals',
  landingFeature1Title: 'Lessons and coursework',
  landingFeature1Desc: 'Course modules with lessons, study notes and short quizzes. Students see what is done and what comes next.',
  landingFeature2Title: 'Assignments and feedback',
  landingFeature2Desc: 'Students hand in work before the deadline. Teachers mark it and write feedback on the same record.',
  landingFeature4Title: 'Access by role',
  landingFeature4Desc: 'Administrators, teachers and students each sign in to their own portal.',
  landingCtaTitle: 'See the whole school day in one place',
  landingCtaDesc: 'Sign in as an administrator, teacher or student.',
  // Auth
  loginHeroSubtitle: 'Classes, assignments, attendance and fees in one place.',
  loginWelcome: 'Sign in',
  loginSubtitle: 'Choose your role, then enter your details.',
  identifierLabel: 'Email Address or Roll Number',
  passwordLabel: 'Password',
  passwordPlaceholder: 'Enter your password',
  forgotPassword: 'Forgot password?',
  loginButton: 'Login',
  loggingIn: 'Signing in…',
  demoTitle: 'Demo access',
  demoHint: 'Look around the selected portal with sample names and records. Changes you make are kept for this browser only.',
  or: 'or',
  resetTitle: 'Forgot your password?',
  backToLogin: 'Back to login',
  backToHome: 'Back to home',
  // Student dashboard
  continueLearning: 'Continue learning',
  attendanceOnTarget: 'Above the 90% target',
  attendanceAboveMin: 'Above the 75% minimum, below the 90% target',
  attendanceBelowMin: 'Below the 75% minimum',
  attendance: 'Attendance',
  overallGpa: 'Overall GPA',
  upcomingAssignments: 'Upcoming Assignments',
  todaysClasses: 'Today’s Classes',
  weeklyActivity: 'Your Weekly Activity',
  present: 'Present',
  absent: 'Absent',
  total: 'Total',
  left: 'left',
  overdue: 'Overdue',
  completed: 'Completed',
  ongoing: 'Ongoing',
  upcoming: 'Upcoming',
  viewTimetable: 'View Timetable',
  // Assignments
  submitAssignment: 'Submit Assignment',
  pending: 'Pending',
  submitted: 'Submitted',
  graded: 'Graded',
  // Misc
  fees: 'Fees',
  viewFees: 'View fees',
  noClassesToday: 'No classes scheduled for today',
  explore: 'Explore',
  academicYear: 'Academic Year',
} as const;

export type TranslationKey = keyof typeof en;

const hi: Record<TranslationKey, string> = {
  searchPlaceholder: 'कोर्स, असाइनमेंट या कुछ भी खोजें...',
  viewAll: 'सभी देखें',
  back: 'वापस',
  cancel: 'रद्द करें',
  save: 'सहेजें',
  delete: 'हटाएँ',
  edit: 'संपादित करें',
  loading: 'लोड हो रहा है...',
  retry: 'फिर कोशिश करें',
  download: 'डाउनलोड',
  submit: 'जमा करें',
  close: 'बंद करें',
  all: 'सभी',
  search: 'खोजें',
  status: 'स्थिति',
  actions: 'कार्य',
  language: 'भाषा',
  theme: 'थीम',
  logout: 'लॉग आउट',
  profile: 'प्रोफ़ाइल',
  settings: 'सेटिंग्स',
  roleAdmin: 'प्रशासक',
  roleTeacher: 'शिक्षक',
  roleStudent: 'विद्यार्थी',
  navDashboard: 'डैशबोर्ड',
  navMyActivities: 'मेरी गतिविधियाँ',
  navEnrolledCourses: 'नामांकित कोर्स',
  navAssignments: 'असाइनमेंट',
  navAttendance: 'उपस्थिति',
  navFees: 'शुल्क',
  navExams: 'परीक्षा और परिणाम',
  navTimetable: 'समय-सारणी',
  navLibrary: 'पुस्तकालय',
  navNotices: 'सूचनाएँ',
  navStudents: 'विद्यार्थी',
  navTeachers: 'शिक्षक',
  navCourses: 'कोर्स',
  navFinance: 'वित्त',
  navReports: 'रिपोर्ट और विश्लेषण',
  navCalendar: 'कार्यक्रम कैलेंडर',
  navTransport: 'परिवहन',
  navHostel: 'छात्रावास',
  navAdminExams: 'परीक्षाएँ',
  navMyClasses: 'मेरी कक्षाएँ',
  navLeaveRequests: 'अवकाश अनुरोध',
  navProfileSettings: 'प्रोफ़ाइल और सेटिंग्स',
  landingTitle1: 'आज सीखें।',
  landingTitle2: 'कल का निर्माण करें।',
  landingSubtitle: 'भारत के स्कूलों और कॉलेजों के लिए उपस्थिति, असाइनमेंट, शुल्क, परीक्षा और रिपोर्ट एक ही जगह।',
  landingLogin: 'SAHI LMS में लॉगिन करें',
  landingExplore: 'पोर्टल देखें',
  landingFeature1Title: 'पाठ और कोर्स',
  landingFeature1Desc: 'पाठ, अध्ययन नोट्स और छोटी क्विज़ वाले कोर्स मॉड्यूल। विद्यार्थी देख सकते हैं कि क्या पूरा हुआ और आगे क्या है।',
  landingFeature2Title: 'असाइनमेंट और फ़ीडबैक',
  landingFeature2Desc: 'विद्यार्थी समय सीमा से पहले काम जमा करते हैं। शिक्षक उसी रिकॉर्ड पर अंक और फ़ीडबैक देते हैं।',
  landingFeature4Title: 'भूमिका के अनुसार पहुँच',
  landingFeature4Desc: 'प्रशासक, शिक्षक और विद्यार्थी अपने-अपने पोर्टल में साइन इन करते हैं।',
  landingCtaTitle: 'स्कूल का पूरा दिन एक ही जगह देखें',
  landingCtaDesc: 'प्रशासक, शिक्षक या विद्यार्थी के रूप में साइन इन करें।',
  loginHeroSubtitle: 'कक्षाएँ, असाइनमेंट, उपस्थिति और शुल्क एक ही जगह।',
  loginWelcome: 'साइन इन करें',
  loginSubtitle: 'अपनी भूमिका चुनें, फिर विवरण दर्ज करें।',
  identifierLabel: 'ईमेल पता या रोल नंबर',
  passwordLabel: 'पासवर्ड',
  passwordPlaceholder: 'अपना पासवर्ड दर्ज करें',
  forgotPassword: 'पासवर्ड भूल गए?',
  loginButton: 'लॉगिन',
  loggingIn: 'साइन इन हो रहा है...',
  demoTitle: 'डेमो एक्सेस',
  demoHint: 'चुने हुए पोर्टल को नमूना नामों और रिकॉर्ड के साथ देखें। आपके बदलाव केवल इसी ब्राउज़र के लिए रखे जाते हैं।',
  or: 'या',
  resetTitle: 'पासवर्ड भूल गए?',
  backToLogin: 'लॉगिन पर वापस जाएँ',
  backToHome: 'होम पर वापस जाएँ',
  continueLearning: 'पढ़ाई जारी रखें',
  attendanceOnTarget: '90% लक्ष्य से ऊपर',
  attendanceAboveMin: '75% न्यूनतम से ऊपर, 90% लक्ष्य से नीचे',
  attendanceBelowMin: '75% न्यूनतम से नीचे',
  attendance: 'उपस्थिति',
  overallGpa: 'कुल GPA',
  upcomingAssignments: 'आगामी असाइनमेंट',
  todaysClasses: 'आज की कक्षाएँ',
  weeklyActivity: 'आपकी साप्ताहिक गतिविधि',
  present: 'उपस्थित',
  absent: 'अनुपस्थित',
  total: 'कुल',
  left: 'शेष',
  overdue: 'विलंबित',
  completed: 'पूर्ण',
  ongoing: 'चल रही',
  upcoming: 'आगामी',
  viewTimetable: 'समय-सारणी देखें',
  submitAssignment: 'असाइनमेंट जमा करें',
  pending: 'लंबित',
  submitted: 'जमा',
  graded: 'मूल्यांकित',
  fees: 'शुल्क',
  viewFees: 'फ़ीस देखें',
  noClassesToday: 'आज कोई कक्षा निर्धारित नहीं है',
  explore: 'देखें',
  academicYear: 'शैक्षणिक वर्ष',
};

export const translations: Record<Language, Record<TranslationKey, string>> = { en, hi };

export function translate(language: Language, key: string, vars?: Record<string, string | number>): string {
  const dictionary = translations[language] as Record<string, string>;
  let value = dictionary[key] ?? (translations.en as Record<string, string>)[key] ?? key;
  if (vars) {
    Object.entries(vars).forEach(([k, v]) => {
      value = value.replace(new RegExp(`\\{${k}\\}`, 'g'), String(v));
    });
  }
  return value;
}

let activeLanguage: Language = 'en';
let phrases: Record<string, string> = {};

/** Set by AppProvider while it renders, before any screen asks for text. */
export function setActiveLanguage(language: Language) {
  activeLanguage = language;
}

/** Fetches the longer Hindi dictionary the first time Hindi is needed. */
export async function loadLanguage(language: Language) {
  if (language === 'hi') phrases = (await import('./hiText')).hiText;
}

/** Interface text keyed by its English wording; {0}, {1}… are filled from `args`. Unknown text is returned as it is. */
export function tr(text: string, ...args: Array<string | number | null | undefined>): string {
  const pattern = activeLanguage === 'hi' && Object.prototype.hasOwnProperty.call(phrases, text) ? phrases[text] : text;
  return args.length === 0 ? pattern : pattern.replace(/\{(\d+)\}/g, (match, i) => (Number(i) < args.length ? String(args[Number(i)] ?? '') : match));
}

/** Locale for dates written with day or month names. */
export function dateLocale(): string {
  return activeLanguage === 'hi' ? 'hi-IN' : 'en-IN';
}
