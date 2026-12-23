/**
 * In-browser mock database.
 *
 * Synthetic school and college records used to initialize or reset the local database.
 */
import type {
  ActivityLog,
  Assignment,
  AssignmentGrade,
  AttendanceRecord,
  AuthCredential,
  AttendanceStatus,
  Book,
  BorrowRecord,
  BusRoute,
  Course,
  CourseModule,
  DiscussionPost,
  Enrollment,
  Exam,
  ExamResult,
  Expense,
  FeeInvoice,
  FeeStructure,
  HostelAllocation,
  HostelBlock,
  LeaveRequest,
  Lesson,
  LessonPdf,
  MockDatabase,
  Notice,
  Payment,
  PaymentMethod,
  SchoolEvent,
  Student,
  Teacher,
  TimetableSlot,
  Weekday,
} from '../types';
import { avatarColorFor, getAcademicYear, parseISODate, toISODate } from '../lib/utils';
import { credentialKey } from '../lib/password';
import seedHashes from './mockSeedHashes.json';
import { institutionForClass, streamForClass } from '../lib/programmes';

export const ACADEMIC_YEAR = getAcademicYear();

/* -------------------------------------------------------------------------- */
/*  Deterministic helpers                                                     */
/* -------------------------------------------------------------------------- */

function mulberry32(seed: number) {
  let a = seed;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const rand = mulberry32(20260401);
const pick = <T,>(arr: T[]): T => arr[Math.floor(rand() * arr.length)];
const between = (min: number, max: number) => min + rand() * (max - min);

const NOW = new Date();
const hoursFromNow = (hours: number) => new Date(NOW.getTime() + hours * 3600 * 1000).toISOString();
const dateOnlyOffset = (days: number) => {
  const d = new Date(NOW);
  d.setDate(d.getDate() + days);
  return toISODate(d);
};
const isoDateOffset = (days: number, hour = 10) => {
  const d = new Date(NOW);
  d.setDate(d.getDate() + days);
  d.setHours(hour, 0, 0, 0);
  return d.toISOString();
};

function addActivity(
  db: Pick<MockDatabase, 'activities'>,
  activity: Omit<ActivityLog, 'id'>,
): ActivityLog {
  const log: ActivityLog = { ...activity, id: `act-${Date.now()}-${Math.random().toString(36).slice(2, 7)}` };
  db.activities.unshift(log);
  return log;
}

/* -------------------------------------------------------------------------- */
/*  Course content helpers                                                    */
/* -------------------------------------------------------------------------- */

function pdf(title: string, fileName: string, sizeMb: number, pages: number, description: string): LessonPdf {
  return { title, fileName, sizeMb, pages, description };
}

function lesson(
  id: string,
  title: string,
  durationMinutes: number,
  type: Lesson['type'],
  description: string,
  contentTitle: string,
  contentSummary: string,
  keyPoints: string[],
  lessonPdf?: LessonPdf,
): Lesson {
  return { id, title, durationMinutes, type, description, contentTitle, contentSummary, keyPoints, pdf: lessonPdf };
}

function mod(id: string, title: string, lessons: Lesson[]): CourseModule {
  return { id, title, lessons };
}

/* -------------------------------------------------------------------------- */
/*  Teachers                                                                  */
/* -------------------------------------------------------------------------- */

const teachers: Teacher[] = [
  {
    id: 't1', employeeId: 'SAH-T-001', name: 'Dr. Rohan Mehta', email: 'rohan.mehta@sahilms.edu.in',
    phone: '9811122331', gender: 'Male', qualification: 'Ph.D. Computer Science, IIT Delhi', experienceYears: 12,
    department: 'Computer Science', designation: 'Senior Faculty — Computer Science', subjects: ['Data Structures', 'Web Development'],
    classes: ['Class 11 - Science', 'B.Sc Computer Science'], joinDate: '2018-06-12', status: 'active', avatarColor: 'indigo',
    bio: 'Senior Software Engineer & Educator. Dr. Mehta makes algorithms feel simple with visual explanations and hands-on Python labs.',
  },
  {
    id: 't2', employeeId: 'SAH-T-002', name: 'Ms. S. Iyer', email: 'shruti.iyer@sahilms.edu.in',
    phone: '9811122332', gender: 'Female', qualification: 'M.Sc. Physics, University of Delhi', experienceYears: 9,
    department: 'Physics', designation: 'PGT Physics', subjects: ['Physics'],
    classes: ['Class 11 - Science', 'Class 12 - Science'], joinDate: '2020-04-02', status: 'active', avatarColor: 'sky',
    bio: 'Passionate about experiment-led physics teaching and helping students build strong numerical problem-solving habits.',
  },
  {
    id: 't3', employeeId: 'SAH-T-003', name: 'Mr. R. Verma', email: 'rajesh.verma@sahilms.edu.in',
    phone: '9811122333', gender: 'Male', qualification: 'M.Sc. Mathematics, B.Ed.', experienceYears: 14,
    department: 'Mathematics', designation: 'PGT Mathematics', subjects: ['Mathematics'],
    classes: ['Class 11 - Science', 'Class 12 - Science'], joinDate: '2016-07-18', status: 'active', avatarColor: 'violet',
    bio: 'Believes every student can love mathematics once concepts are connected to real life.',
  },
  {
    id: 't4', employeeId: 'SAH-T-004', name: 'Mr. A. Singh', email: 'amarjeet.singh@sahilms.edu.in',
    phone: '9811122334', gender: 'Male', qualification: 'M.Sc. Chemistry, B.Ed.', experienceYears: 11,
    department: 'Chemistry', designation: 'PGT Chemistry', subjects: ['Chemistry'],
    classes: ['Class 11 - Science', 'Class 12 - Science'], joinDate: '2019-04-01', status: 'active', avatarColor: 'emerald',
    bio: 'Chemistry educator who blends board exam rigour with practical lab demonstrations.',
  },
  {
    id: 't5', employeeId: 'SAH-T-005', name: 'Ms. P. Desai', email: 'pooja.desai@sahilms.edu.in',
    phone: '9811122335', gender: 'Female', qualification: 'M.A. English Literature, B.Ed.', experienceYears: 8,
    department: 'English', designation: 'PGT English', subjects: ['English'],
    classes: ['Class 11 - Science', 'Class 11 - Commerce'], joinDate: '2022-06-06', status: 'active', avatarColor: 'rose',
    bio: 'Literature enthusiast helping students find their voice through reading, writing and thoughtful discussion.',
  },
  {
    id: 't6', employeeId: 'SAH-T-006', name: 'Dr. N. Kapoor', email: 'neha.kapoor@sahilms.edu.in',
    phone: '9811122336', gender: 'Female', qualification: 'Ph.D. Botany, M.Sc. Life Sciences', experienceYears: 10,
    department: 'Biology', designation: 'PGT Biology', subjects: ['Biology'],
    classes: ['Class 11 - Science', 'Class 12 - Science'], joinDate: '2020-07-01', status: 'active', avatarColor: 'teal',
    bio: 'Encourages curiosity through field visits, microscope labs and concept mapping.',
  },
  {
    id: 't7', employeeId: 'SAH-T-007', name: 'Mrs. K. Nair', email: 'kavita.nair@sahilms.edu.in',
    phone: '9811122337', gender: 'Female', qualification: 'M.Com., CA (Inter)', experienceYears: 13,
    department: 'Commerce', designation: 'PGT Commerce', subjects: ['Accountancy', 'Business Studies'],
    classes: ['Class 11 - Commerce', 'B.Com'], joinDate: '2017-04-10', status: 'active', avatarColor: 'amber',
    bio: 'Brings real-world ledgers and case studies into every accountancy class.',
  },
  {
    id: 't8', employeeId: 'SAH-T-008', name: 'Mr. V. Joshi', email: 'vikram.joshi@sahilms.edu.in',
    phone: '9811122338', gender: 'Male', qualification: 'M.A. History, M.Ed.', experienceYears: 16,
    department: 'Social Science', designation: 'PGT Social Science', subjects: ['History', 'Civics'],
    classes: ['Class 9', 'Class 10'], joinDate: '2014-04-15', status: 'on_leave', avatarColor: 'orange',
    bio: 'Storyteller-historian with a knack for connecting civics to everyday citizenship.',
  },
];

/* -------------------------------------------------------------------------- */
/*  Courses                                                                   */
/* -------------------------------------------------------------------------- */

const courses: Course[] = [
  {
    id: 'c1', code: 'CS301', title: 'Data Structures', teacherId: 't1',
    description: 'Learn the fundamentals of data structures and algorithms to build efficient and scalable software.',
    className: 'Class 11 - Science', stream: 'Science', credits: 4, color: 'indigo', icon: 'network', enrolledStudentIds: [], createdAt: isoDateOffset(-160),
    modules: [
      mod('c1-m1', 'Introduction to Data Structures', [
        lesson('c1-l1', '1.1 What are Data Structures?', 8, 'video', 'Start your journey with the building blocks of efficient programs.', 'Welcome to Data Structures', 'A data structure is a way of organising data in memory so that it can be used efficiently. Choosing the right one is the first step towards writing fast, scalable software.', ['Data structures organise data for efficient access and modification.', 'The right structure can turn a slow solution into a fast one.', 'We measure efficiency using time and space complexity.']),
        lesson('c1-l2', '1.2 Types of Data Structures', 12, 'video', 'Explore linear and non-linear data structures with real examples.', 'Linear vs Non-Linear Data Structures', 'Linear structures such as arrays, stacks and queues arrange elements in sequence. Non-linear structures such as trees and graphs model richer relationships.', ['Linear: arrays, linked lists, stacks, queues.', 'Non-linear: trees and graphs.', 'Static structures have fixed size; dynamic structures grow at runtime.']),
        lesson('c1-l3', '1.3 Time & Space Complexity', 10, 'pdf', 'A handy reference for Big-O notation and complexity analysis.', 'Complexity Analysis — Notes', 'Big-O notation describes how running time or memory grows as input size increases. Learn to analyse loops, nested loops and recursive calls.', ['O(1) is constant time; O(n) grows linearly.', 'Drop constants and non-dominant terms in Big-O.', 'Space complexity counts extra memory used by an algorithm.'], pdf('Time & Space Complexity', 'Big-O-Cheat-Sheet.pdf', 1.2, 8, 'Concise revision notes covering Big-O, common complexities and worked examples.')),
      ]),
      mod('c1-m2', 'Arrays and Strings', [
        lesson('c1-l4', '2.1 Arrays: Basics and Operations', 14, 'video', 'Insertion, deletion, traversal and searching in arrays.', 'Working with Arrays', 'Arrays store elements in contiguous memory, making index-based access O(1). We explore traversal, insertion, deletion and two-pointer techniques.', ['Index access is O(1).', 'Insertion in the middle costs O(n) due to shifting.', 'Two-pointer techniques solve many array problems elegantly.']),
        lesson('c1-l5', '2.2 String Manipulation', 16, 'video', 'Master palindrome checks, anagrams and substring problems.', 'Strings in Python', 'Strings are sequences of characters with many built-in operations. Learn frequency counting, sliding windows and pattern matching.', ['Strings are immutable in Python.', 'Frequency maps make anagram checks O(n).', 'Sliding window avoids repeated recomputation.']),
        lesson('c1-l6', '2.3 Practice Questions', 15, 'pdf', 'Ten curated questions with hints to consolidate arrays and strings.', 'Arrays & Strings Practice Set', 'Work through ten progressively harder problems. Try each problem before peeking at the hint.', ['Reverse an array in place.', 'Check whether two strings are anagrams.', 'Find the maximum sum subarray of length k.'], pdf('Arrays & Strings — Practice Set', 'Arrays-Strings-Practice.pdf', 1.8, 10, 'Ten practice problems with hints and full solutions for self-assessment.')),
      ]),
      mod('c1-m3', 'Linked Lists', [
        lesson('c1-l7', '3.1 Introduction to Linked Lists', 18, 'video', 'Understand nodes, pointers and why linked lists matter.', 'Linked Lists Overview', 'Understand what linked lists are, how nodes connect using pointers, and why they are useful for dynamic memory allocation, efficient insertion and deletion.', ['Each node stores data and a reference to the next node.', 'Linked lists allow efficient insertion and deletion at known positions.', 'Traversal always starts from the head node.'], pdf('Linked Lists - Notes', 'Linked-Lists-Notes.pdf', 2.4, 12, 'Detailed notes covering types, operations, and examples of linked lists.')),
        lesson('c1-l8', '3.2 Singly and Doubly Linked Lists', 20, 'video', 'Compare singly, doubly and circular linked lists.', 'Variants of Linked Lists', 'Singly linked lists move in one direction, doubly linked lists allow backward traversal, and circular lists connect the tail back to the head.', ['Doubly linked nodes store both next and previous pointers.', 'Circular lists have no null terminator.', 'Choose a variant based on traversal and deletion needs.']),
        lesson('c1-l9', '3.3 Linked List Operations', 22, 'pdf', 'Insertion, deletion, reversal and cycle detection with code walkthroughs.', 'Linked List Operations — Handbook', 'Step-by-step pseudocode and Python implementations for every core linked-list operation.', ['Insert at head is O(1).', 'Floyd’s cycle detection uses slow and fast pointers.', 'Reversing a list needs three pointers: prev, curr, next.'], pdf('Linked List Operations', 'Linked-List-Operations.pdf', 3.1, 16, 'Insertion, deletion, reversal and cycle detection with Python snippets.')),
      ]),
      mod('c1-m4', 'Stacks and Queues', [
        lesson('c1-l10', '4.1 Stack Operations', 17, 'video', 'LIFO behaviour, balanced parentheses and expression evaluation.', 'Stacks — Last In, First Out', 'A stack supports push and pop at one end. Explore how stacks power undo, recursion and expression evaluation.', ['push, pop, peek and isEmpty are O(1).', 'Stacks are ideal for matching nested symbols.', 'The call stack manages function calls in every language.']),
        lesson('c1-l11', '4.2 Queues and Deques', 19, 'video', 'FIFO queues, circular queues and double-ended queues.', 'Queues in Action', 'Queues process items in arrival order. Learn how BFS, scheduling and buffering rely on queues and deques.', ['Enqueue at rear, dequeue from front.', 'A deque allows insertion and removal at both ends.', 'Breadth-first search uses a queue.']),
      ]),
    ],
  },
  {
    id: 'c2', code: 'PHY201', title: 'Physics: Mechanics & Waves', teacherId: 't2',
    description: 'From kinematics to waves — build a strong conceptual and numerical foundation in physics.',
    className: 'Class 11 - Science', stream: 'Science', credits: 4, color: 'sky', icon: 'atom', enrolledStudentIds: [], createdAt: isoDateOffset(-158),
    modules: [
      mod('c2-m1', 'Kinematics', [
        lesson('c2-l1', '1.1 Motion in a Straight Line', 15, 'video', 'Position, displacement, speed and velocity with graphs.', 'Describing Motion', 'Learn how to describe motion using displacement-time and velocity-time graphs, and connect slopes and areas to physical quantities.', ['Slope of x–t graph gives velocity.', 'Area under v–t graph gives displacement.', 'Uniform acceleration equations apply only when acceleration is constant.']),
        lesson('c2-l2', '1.2 Projectile Motion', 18, 'video', 'Break two-dimensional motion into independent horizontal and vertical parts.', 'Projectiles Made Simple', 'Analyse projectile motion by treating horizontal and vertical motion independently.', ['Horizontal velocity stays constant (ignoring air resistance).', 'Vertical motion is uniform acceleration due to gravity.', 'Maximum range at 45° for a given launch speed.'], pdf('Projectile Motion Notes', 'Projectile-Motion-Notes.pdf', 1.4, 9, 'Formulae, graphs and solved examples for projectile motion.')),
      ]),
      mod('c2-m2', 'Laws of Motion', [
        lesson('c2-l3', '2.1 Newton’s Laws', 16, 'video', 'Inertia, F = ma and action-reaction pairs in everyday contexts.', 'Newton’s Three Laws', 'Understand how forces change motion and how to draw clean free-body diagrams.', ['Net force equals mass times acceleration.', 'Action and reaction act on different bodies.', 'Always draw a free-body diagram first.']),
        lesson('c2-l4', '2.2 Friction', 14, 'video', 'Static and kinetic friction, incline problems and tension.', 'Friction & Free-Body Diagrams', 'Use free-body diagrams to solve problems involving friction on flat and inclined surfaces.', ['Static friction adjusts up to a maximum value.', 'Kinetic friction is approximately constant.', 'Normal force is perpendicular to the contact surface.']),
      ]),
      mod('c2-m3', 'Work, Energy & Power', [
        lesson('c2-l5', '3.1 Work-Energy Theorem', 17, 'video', 'Connect work done by net force to change in kinetic energy.', 'Work & Energy', 'Work is force times displacement along the force. The work-energy theorem links it directly to kinetic energy.', ['W = F·d·cos θ.', 'Work-energy theorem: W_net = ΔKE.', 'Conservative forces have path-independent work.']),
        lesson('c2-l6', '3.2 Conservation of Energy', 19, 'video', 'Solve pendulum and roller-coaster problems using energy conservation.', 'Energy is Conserved', 'In the absence of non-conservative forces, total mechanical energy remains constant.', ['KE + PE = constant for conservative systems.', 'Energy can transform between forms but is never lost.', 'Power is the rate of doing work.']),
      ]),
    ],
  },
  {
    id: 'c3', code: 'MATH201', title: 'Mathematics: Calculus & Algebra', teacherId: 't3',
    description: 'Build rigorous problem-solving skills across sets, trigonometry, limits and derivatives.',
    className: 'Class 11 - Science', stream: 'Science', credits: 4, color: 'violet', icon: 'sigma', enrolledStudentIds: [], createdAt: isoDateOffset(-158),
    modules: [
      mod('c3-m1', 'Sets & Functions', [
        lesson('c3-l1', '1.1 Sets and Venn Diagrams', 13, 'video', 'Union, intersection, complement and practical set problems.', 'Understanding Sets', 'Represent collections using roster and set-builder form, and visualise relationships with Venn diagrams.', ['Union combines elements; intersection finds common ones.', 'n(A∪B) = n(A) + n(B) − n(A∩B).', 'The empty set is a subset of every set.']),
        lesson('c3-l2', '1.2 Relations and Functions', 15, 'video', 'Domain, range and types of functions with mappings.', 'Relations to Functions', 'A function assigns exactly one output to each valid input. Explore domain, range and standard function families.', ['Every function is a relation, not every relation is a function.', 'Vertical line test identifies functions.', 'Domain restrictions come from denominators and square roots.']),
      ]),
      mod('c3-m2', 'Trigonometric Functions', [
        lesson('c3-l3', '2.1 Trigonometric Ratios', 14, 'video', 'Angles, radians and the unit circle.', 'The Unit Circle', 'Move beyond right triangles and see sine and cosine as coordinates on the unit circle.', ['π radians = 180°.', 'sin²θ + cos²θ = 1.', 'Signs of ratios change by quadrant.'], pdf('Trigonometry Formula Sheet', 'Trigonometry-Formulae.pdf', 0.9, 6, 'All essential identities and values in one printable sheet.')),
        lesson('c3-l4', '2.2 Identities & Equations', 18, 'video', 'Prove identities and solve trigonometric equations.', 'Trigonometric Identities', 'Use compound-angle and multiple-angle formulae to simplify expressions and solve equations.', ['sin(A+B) = sinA cosB + cosA sinB.', 'Factorise before solving quadratic trigonometric equations.', 'Always check for extraneous solutions.']),
      ]),
      mod('c3-m3', 'Limits & Derivatives', [
        lesson('c3-l5', '3.1 Introduction to Limits', 16, 'video', 'What does it mean to approach a value?', 'Limits — The Idea of Approaching', 'Limits describe the value a function approaches as the input gets arbitrarily close to a point.', ['Left-hand and right-hand limits must match.', 'Algebraic simplification removes 0/0 indeterminacy.', 'Continuity at a point requires limit = function value.']),
        lesson('c3-l6', '3.2 First Principles of Derivatives', 20, 'video', 'Derive standard derivatives from the definition.', 'Derivatives from First Principles', 'The derivative measures instantaneous rate of change and is defined as a limit of difference quotients.', ['f′(x) = lim(h→0) [f(x+h) − f(x)] / h.', 'Geometrically, the derivative is the slope of the tangent.', 'Differentiability implies continuity.']),
      ]),
    ],
  },
  {
    id: 'c4', code: 'CHEM201', title: 'Chemistry: Chemical Bonding', teacherId: 't4',
    description: 'Discover how atoms bond, why molecules take their shapes, and how bonding explains properties.',
    className: 'Class 11 - Science', stream: 'Science', credits: 4, color: 'emerald', icon: 'flask', enrolledStudentIds: [], createdAt: isoDateOffset(-156),
    modules: [
      mod('c4-m1', 'Atomic Structure', [
        lesson('c4-l1', '1.1 Bohr’s Model', 12, 'video', 'Bohr’s postulates and hydrogen spectrum.', 'Bohr’s Atomic Model', 'Understand quantised energy levels and how electron transitions produce spectral lines.', ['Electrons occupy fixed energy levels.', 'Energy is absorbed or emitted during transitions.', 'The hydrogen spectrum supports quantisation.']),
        lesson('c4-l2', '1.2 Quantum Numbers', 15, 'video', 'Principal, azimuthal, magnetic and spin quantum numbers.', 'Quantum Numbers Explained', 'Four quantum numbers describe the address and spin of every electron in an atom.', ['n describes shell size and energy.', 'l describes subshell shape.', 'Pauli’s exclusion principle forbids identical quantum states.']),
      ]),
      mod('c4-m2', 'Periodic Table', [
        lesson('c4-l3', '2.1 Periodic Trends', 14, 'video', 'Atomic radius, ionisation enthalpy and electronegativity.', 'Periodic Trends', 'See how properties vary across periods and down groups, and explain the trends using nuclear charge and shielding.', ['Atomic radius decreases across a period.', 'Ionisation enthalpy increases across a period.', 'Electronegativity increases across a period.']),
        lesson('c4-l4', '2.2 s-Block and p-Block Elements', 17, 'video', 'Key anomalies and reactions of group 1, 2, 13 and 14 elements.', 's- and p-Block Essentials', 'Survey the important elements, their anomalous behaviour and common compounds.', ['Diagonal relationships exist among light elements.', 'Inert pair effect becomes important in heavier p-block elements.', 'Group 1 metals are strong reducing agents.']),
      ]),
      mod('c4-m3', 'Chemical Bonding', [
        lesson('c4-l5', '3.1 Ionic and Covalent Bonds', 16, 'video', 'Lewis structures, octet rule and bond polarity.', 'Why Atoms Bond', 'Atoms bond to attain stability. Explore ionic, covalent and coordinate bonds with Lewis dot structures.', ['Ionic bonds form by electron transfer.', 'Covalent bonds share electron pairs.', 'Bond polarity depends on electronegativity difference.'], pdf('Chemical Bonding — Visual Notes', 'Chemical-Bonding-Notes.pdf', 2.0, 11, 'Illustrated notes on ionic, covalent and coordinate bonds.')),
        lesson('c4-l6', '3.2 VSEPR Theory', 18, 'video', 'Predict molecular shapes from electron-pair repulsions.', 'Shapes of Molecules', 'VSEPR theory predicts geometry by minimising repulsion between electron pairs around a central atom.', ['Lone pairs repel more strongly than bond pairs.', 'CH₄ is tetrahedral; NH₃ is pyramidal; H₂O is bent.', 'Multiple bonds count as a single electron domain.']),
      ]),
    ],
  },
  {
    id: 'c5', code: 'ENG201', title: 'English: Literature & Composition', teacherId: 't5',
    description: 'Read closely, think critically and write with clarity and confidence.',
    className: 'Class 11 - Science', stream: 'Science', credits: 3, color: 'rose', icon: 'book', enrolledStudentIds: [], createdAt: isoDateOffset(-155),
    modules: [
      mod('c5-m1', 'Reading Comprehension', [
        lesson('c5-l1', '1.1 Skimming and Scanning', 10, 'video', 'Read faster while retaining what matters.', 'Reading Strategically', 'Skimming gives you the gist; scanning finds specific details. Use both to manage long passages efficiently.', ['Read the questions first to set a purpose.', 'Topic sentences carry the main idea.', 'Underline names, dates and numbers while scanning.']),
        lesson('c5-l2', '1.2 Inference Questions', 12, 'video', 'Read between the lines without over-interpreting.', 'Making Smart Inferences', 'Inference questions ask what a passage implies rather than states. Support every answer with textual evidence.', ['An inference must be supported by the text.', 'Eliminate options that are too broad or extreme.', 'Pay attention to tone and transition words.']),
      ]),
      mod('c5-m2', 'Writing Skills', [
        lesson('c5-l3', '2.1 Essay Structure', 14, 'video', 'Introductions, thesis statements and strong conclusions.', 'Building a Great Essay', 'A clear structure makes complex ideas readable. Learn to write focused introductions, developed paragraphs and resonant conclusions.', ['Open with context, then state a precise thesis.', 'One central idea per body paragraph.', 'Conclude by synthesising, not merely repeating.']),
        lesson('c5-l4', '2.2 Formal Letters & Notices', 12, 'pdf', 'Formats, tone and samples for school and board exams.', 'Formal Writing Formats', 'Revision notes for letters to the editor, complaints, enquiries and school notices.', ['Follow the prescribed format exactly.', 'Keep tone impersonal and formal.', 'Notice answers the 5Ws in under 50 words.'], pdf('Formal Writing Formats', 'Formal-Writing-Formats.pdf', 0.8, 7, 'Formats and model answers for letters and notices.')),
      ]),
      mod('c5-m3', 'Literature: The Portrait of a Lady', [
        lesson('c5-l5', '3.1 The Portrait of a Lady — Summary', 15, 'video', 'Khushwant Singh’s tender portrait of his grandmother.', 'The Portrait of a Lady', 'Trace the changing relationship between the narrator and his grandmother across three phases of life.', ['The grandmother’s appearance and routine define her character.', 'The city phase creates an emotional distance.', 'The sparrows at her funeral echo the bond they shared.']),
        lesson('c5-l6', '3.2 Character Sketch & Themes', 16, 'video', 'Discuss piety, friendship, change and the generation gap.', 'Characters & Themes', 'Build a character sketch with textual evidence and explore the story’s central themes.', ['Her unconditional love is expressed through quiet actions.', 'The story contrasts village and city life.', 'The theme of mortality is handled with understatement.']),
      ]),
    ],
  },
  {
    id: 'c6', code: 'BCA105', title: 'Web Development Fundamentals', teacherId: 't1',
    description: 'Design and build responsive websites with HTML, CSS and modern JavaScript.',
    className: 'B.Sc Computer Science', stream: 'Computer Science', credits: 4, color: 'amber', icon: 'code', enrolledStudentIds: [], createdAt: isoDateOffset(-120),
    modules: [
      mod('c6-m1', 'HTML & CSS', [
        lesson('c6-l1', '1.1 Semantic HTML', 14, 'video', 'Structure accessible pages with meaningful elements.', 'HTML that Means Something', 'Semantic elements describe content, improving accessibility, SEO and maintainability.', ['Use header, nav, main, section and footer purposefully.', 'Every image needs meaningful alt text.', 'Labels must be connected to form inputs.']),
        lesson('c6-l2', '1.2 Responsive CSS Layouts', 18, 'video', 'Flexbox, grid and mobile-first breakpoints.', 'Layouts for Every Screen', 'Combine Flexbox and CSS Grid with mobile-first media queries to create layouts that adapt gracefully.', ['Start styles for small screens, then enhance.', 'Flexbox is ideal for one-dimensional layouts.', 'CSS Grid shines for two-dimensional page layouts.']),
      ]),
      mod('c6-m2', 'JavaScript Essentials', [
        lesson('c6-l3', '2.1 DOM & Events', 16, 'video', 'Select, update and respond to user interactions.', 'The DOM Comes Alive', 'The Document Object Model lets JavaScript read and update page content in response to events.', ['querySelector returns the first matching element.', 'addEventListener keeps behaviour separate from markup.', 'Use event delegation for dynamic lists.']),
        lesson('c6-l4', '2.2 Fetch & Promises', 20, 'video', 'Call APIs asynchronously and handle errors gracefully.', 'Async JavaScript', 'Promises and async/await make network requests readable and robust.', ['A Promise is pending, fulfilled or rejected.', 'async/await is syntactic sugar over Promises.', 'Always handle rejected requests with try/catch.']),
      ]),
    ],
  },
  {
    id: 'c7', code: 'COM102', title: 'Financial Accounting', teacherId: 't7',
    description: 'Master the language of business — from journal entries to final accounts.',
    className: 'B.Com', stream: 'Commerce', credits: 4, color: 'teal', icon: 'landmark', enrolledStudentIds: [], createdAt: isoDateOffset(-110),
    modules: [
      mod('c7-m1', 'Accounting Basics', [
        lesson('c7-l1', '1.1 Accounting Equation', 13, 'video', 'Assets, liabilities and capital — the foundation of every balance sheet.', 'The Accounting Equation', 'Every transaction preserves the equality Assets = Liabilities + Capital.', ['Assets are resources owned by the business.', 'Liabilities are obligations to outsiders.', 'Capital is the owner’s claim on assets.']),
        lesson('c7-l2', '1.2 Double Entry System', 15, 'video', 'Debits, credits and golden rules of accounting.', 'Debit the Receiver, Credit the Giver', 'Understand the dual aspect concept and apply the traditional and modern rules of debit and credit.', ['Every debit has an equal credit.', 'Assets and expenses increase with debit.', 'Liabilities, capital and income increase with credit.']),
      ]),
      mod('c7-m2', 'Journal & Ledger', [
        lesson('c7-l3', '2.1 Journal Entries', 16, 'video', 'Record transactions with narration and correct accounts.', 'Recording Journal Entries', 'Analyse transactions into accounts, identify the two aspects and record a balanced journal entry.', ['Identify the two accounts affected.', 'Apply the debit and credit rule.', 'Write a clear narration for each entry.']),
        lesson('c7-l4', '2.2 Ledger Posting & Trial Balance', 18, 'pdf', 'Posting rules, balancing accounts and preparing a trial balance.', 'Ledger & Trial Balance Notes', 'A worked example that takes journal entries through ledger accounts to a tallied trial balance.', ['Each ledger account has a debit and credit side.', 'Balance the account and bring down the balance.', 'Total debits must equal total credits in the trial balance.'], pdf('Ledger & Trial Balance', 'Ledger-Trial-Balance.pdf', 1.6, 9, 'Step-by-step worked example from journal to trial balance.')),
      ]),
    ],
  },
  {
    id: 'c8', code: 'BIO201', title: 'Biology: Cell Structure & Genetics', teacherId: 't6',
    description: 'Explore the living world at cellular and molecular levels with diagrams and labs.',
    className: 'Class 11 - Science', stream: 'Science', credits: 4, color: 'orange', icon: 'dna', enrolledStudentIds: [], createdAt: isoDateOffset(-150),
    modules: [
      mod('c8-m1', 'Cell: The Unit of Life', [
        lesson('c8-l1', '1.1 Cell Theory & Organelles', 14, 'video', 'Tour the cell and the jobs of its organelles.', 'Inside the Cell', 'Compare prokaryotic and eukaryotic cells and learn how each organelle contributes to cellular function.', ['Mitochondria are the powerhouse of the cell.', 'Ribosomes are the site of protein synthesis.', 'Plant cells have a cell wall and chloroplasts.']),
        lesson('c8-l2', '1.2 Cell Membrane & Transport', 15, 'video', 'Fluid mosaic model, diffusion and active transport.', 'The Fluid Mosaic Membrane', 'The plasma membrane is selectively permeable and uses both passive and active transport.', ['The membrane is a phospholipid bilayer with embedded proteins.', 'Osmosis is diffusion of water across a membrane.', 'Active transport requires energy.']),
      ]),
      mod('c8-m2', 'Genetics', [
        lesson('c8-l3', '2.1 Mendel’s Laws', 16, 'video', 'Monohybrid and dihybrid crosses with Punnett squares.', 'Mendelian Genetics', 'Learn how Mendel’s experiments revealed the laws of dominance, segregation and independent assortment.', ['Alleles separate during gamete formation.', 'A monohybrid cross gives a 3:1 phenotypic ratio.', 'Independent assortment applies to genes on different chromosomes.']),
        lesson('c8-l4', '2.2 DNA & RNA', 18, 'video', 'Structure, replication and the central dogma.', 'The Molecule of Heredity', 'DNA stores genetic information in its nucleotide sequence, which is transcribed to RNA and translated into protein.', ['DNA is a double helix with complementary base pairing.', 'A pairs with T; G pairs with C.', 'Transcription makes RNA from a DNA template.'], pdf('DNA & RNA — Diagrams', 'DNA-RNA-Diagrams.pdf', 2.2, 10, 'Labelled diagrams and revision tables for nucleic acids.')),
      ]),
    ],
  },
];

/* -------------------------------------------------------------------------- */
/*  Students                                                                  */
/* -------------------------------------------------------------------------- */

const STUDENT_NAMES = [
  'Aarav Sharma', 'Ananya Iyer', 'Vivaan Patel', 'Diya Nair', 'Aditya Verma', 'Ishita Singh',
  'Arjun Reddy', 'Kavya Joshi', 'Rohan Das', 'Meera Pillai', 'Kabir Malhotra', 'Saanvi Kulkarni',
  'Ishaan Chatterjee', 'Anika Bose', 'Advait Deshmukh', 'Riya Menon', 'Dhruv Kapoor', 'Navya Agarwal',
  'Yash Thakur', 'Sara Khan', 'Rudra Chauhan', 'Myra Sinha', 'Vihaan Rao', 'Aadhya Mishra',
  'Krish Saxena', 'Tanvi Bhatt', 'Devansh Yadav', 'Pari Mehta', 'Shaurya Pandey', 'Nitya Krishnan',
  'Om Prakash', 'Zoya Sheikh', 'Veer Chopra', 'Ira Trivedi', 'Neel Shah',
  'Reyansh Bansal', 'Aarohi Dutta', 'Atharv Rathore', 'Vanya Patil', 'Pranav Shetty',
  'Samaira Sen', 'Ayaan Qureshi', 'Mahika Varma', 'Samar Sood', 'Prisha George',
  'Aarush Jain', 'Avni Chandran', 'Ved Rajput', 'Rhea Dey', 'Neil Fernandes',
  'Mihika Dubey', 'Raghav Sethi', 'Jhanvi Naidu', 'Darsh Walia', 'Simran Kaur',
  'Arnav Grover', 'Anvi Banerjee', 'Laksh Sahni', 'Mira Mathew', 'Darshan Nayak',
  'Tara Bhatia', 'Armaan Siddiqui', 'Suhani Thomas', 'Manav Bhandari',
];

const CLASS_POOL = [
  ...Array(12).fill({ classSection: 'Class 11 - Science', stream: 'Science' }),
  ...Array(4).fill({ classSection: 'Class 11 - Commerce', stream: 'Commerce' }),
  ...Array(4).fill({ classSection: 'Class 12 - Science', stream: 'Science' }),
  ...Array(5).fill({ classSection: 'Class 10', stream: 'General' }),
  ...Array(3).fill({ classSection: 'B.Sc Computer Science', stream: 'Computer Science' }),
  ...Array(3).fill({ classSection: 'B.Com', stream: 'Commerce' }),
  ...Array(4).fill({ classSection: 'Class 9', stream: 'General' }),
  ...Array.from({ length: 24 }, (_, index) => ({ classSection: `Class ${Math.floor(index / 3) + 1}`, stream: 'General' })),
  ...Array(3).fill({ classSection: 'BCA', stream: 'Information Technology' }),
  ...Array(2).fill({ classSection: 'B.Tech', stream: 'Engineering' }),
];

const CITIES: Array<[string, string]> = [
  ['New Delhi', 'Delhi'], ['Noida', 'Uttar Pradesh'], ['Gurugram', 'Haryana'], ['Jaipur', 'Rajasthan'],
  ['Lucknow', 'Uttar Pradesh'], ['Pune', 'Maharashtra'], ['Bengaluru', 'Karnataka'], ['Ahmedabad', 'Gujarat'],
];

const CITY_PINS: Record<string, string> = {
  'New Delhi': '110070', Noida: '201301', Gurugram: '122001', Jaipur: '302001',
  Lucknow: '226001', Pune: '411001', Bengaluru: '560001', Ahmedabad: '380001',
};
const BLOOD_GROUPS = ['A+', 'B+', 'O+', 'AB+', 'O-', 'A-', 'B-'];
const OCCUPATIONS = ['Business', 'Government Service', 'Doctor', 'Engineer', 'Teacher', 'Bank Manager', 'Advocate', 'Architect'];

function classNumber(classSection: string): number {
  const m = classSection.match(/Class (\d+)/);
  if (m) return Number(m[1]);
  return 17;
}

function buildStudents(): Student[] {
  const list: Student[] = [];
  STUDENT_NAMES.forEach((name, i) => {
    const pool = CLASS_POOL[i] ?? { classSection: 'Class 11 - Science', stream: 'Science' };
    const isAarav = i === 0;
    const first = name.split(' ')[0].toLowerCase();
    const last = name.split(' ')[1].toLowerCase();
    const [city, state] = isAarav ? ['New Delhi', 'Delhi'] : pick(CITIES);
    const clsNum = classNumber(pool.classSection);
    const birthYear = NOW.getFullYear() - (clsNum >= 17 ? 19 + (i % 3) : clsNum + 5);
    const status: Student['status'] = i === 34 || i === 31 ? 'inactive' : 'active';
    const surname = name.split(' ')[1];
    const fatherFirst = pick(['Rajesh', 'Suresh', 'Amit', 'Vikram', 'Manoj', 'Sanjay', 'Deepak', 'Anil', 'Rakesh', 'Sunil']);
    const student: Student = {
      id: `s${i + 1}`,
      rollNo: isAarav ? 'SAH-2026-1042' : `SAH-${ACADEMIC_YEAR.slice(0, 4)}-${1043 + i}`,
      name,
      email: isAarav ? 'aarav.sharma@sahilms.edu.in' : `${first}.${last}@sahilms.edu.in`,
      phone: isAarav ? '9876543210' : `98${Math.floor(between(10000000, 99999999))}`,
      gender: i % 2 === 0 ? 'Male' : 'Female',
      dob: isAarav ? '2009-08-14' : `${birthYear}-${String(1 + Math.floor(rand() * 12)).padStart(2, '0')}-${String(1 + Math.floor(rand() * 27)).padStart(2, '0')}`,
      bloodGroup: isAarav ? 'O+' : pick(BLOOD_GROUPS),
      address: isAarav ? '42, Rosewood Enclave, Vasant Kunj' : `${10 + Math.floor(rand() * 80)}, ${pick(['Green Park', 'Shastri Nagar', 'MG Road', 'Nehru Colony', 'Sector 21', 'Gandhi Marg'])}`,
      city,
      state,
      pinCode: CITY_PINS[city],
      institution: institutionForClass(pool.classSection),
      classSection: pool.classSection,
      stream: pool.stream,
      academicYear: ACADEMIC_YEAR,
      admissionDate: isAarav ? '2024-04-08' : `${NOW.getFullYear() - 1}-04-${String(1 + Math.floor(rand() * 15)).padStart(2, '0')}`,
      guardian: {
        name: isAarav ? 'Rajesh Sharma' : `${fatherFirst} ${surname}`,
        relation: 'Father',
        phone: isAarav ? '9810012345' : `98${Math.floor(between(10000000, 99999999))}`,
        occupation: isAarav ? 'Business' : pick(OCCUPATIONS),
      },
      status,
      avatarColor: isAarav ? 'indigo' : avatarColorFor(name),
      attendancePercent: 0,
      gpa: isAarav ? 8.6 : Number(between(7.1, 9.4).toFixed(1)),
      feeStatus: 'due',
      totalFee: 0,
      paidFee: 0,
      documents: [
        { id: `doc-${i + 1}-1`, name: 'Aadhaar Card', type: 'ID Proof', sizeKb: 412, uploadedOn: '2026-04-06' },
        { id: `doc-${i + 1}-2`, name: 'Class 10 Marksheet', type: 'Academic', sizeKb: 685, uploadedOn: '2026-04-06' },
        { id: `doc-${i + 1}-3`, name: 'Transfer Certificate', type: 'Academic', sizeKb: 298, uploadedOn: '2026-04-07' },
        { id: `doc-${i + 1}-4`, name: 'Passport Photo', type: 'Photo', sizeKb: 124, uploadedOn: '2026-04-07' },
      ],
    };
    list.push(student);
  });
  return list;
}

const additionalFaculty = [
  ['Aditi Kulkarni', 'Primary Education'], ['Kunal Sethi', 'Mathematics'], ['Rekha Bose', 'Hindi'],
  ['Farah Ansari', 'Environmental Studies'], ['Nitin Reddy', 'Social Science'],
  ['Leena D’Souza', 'English'], ['Prachi Sinha', 'General Science'],
  ['Siddharth Jha', 'Computer Applications'], ['Vandana Shah', 'Commerce'],
  ['Anil Menon', 'Engineering'], ['Pallavi Nair', 'Life Sciences'], ['Kiran Bhat', 'Economics'],
] as const;

additionalFaculty.forEach(([name, department], index) => {
  const id = index + 9;
  teachers.push({
    id: `t${id}`, employeeId: `SAH-T-${String(id).padStart(3, '0')}`, name,
    email: `faculty.${id}@sahilms.edu.in`, phone: `98111223${String(id + 30).padStart(2, '0')}`,
    gender: [0, 2, 3, 5, 6, 8, 10].includes(index) ? 'Female' : 'Male',
    qualification: index === 7 ? 'MCA' : index === 9 ? 'M.Tech' : index >= 8 ? 'Master’s degree' : 'B.Ed.',
    experienceYears: 5 + index, department, designation: index >= 7 ? 'Lecturer' : 'Faculty',
    subjects: [department], classes: [], joinDate: `202${index % 5}-06-15`,
    status: 'active', avatarColor: avatarColorFor(name), bio: `Faculty member in ${department} with a focus on practical learning.`,
  });
});

const additionalCourses: ReadonlyArray<readonly [string, string, string, string]> = [
  ['LIT101', 'Reading and Storytelling', 'Class 1', 't9'],
  ['MAT102', 'Numbers and Patterns', 'Class 2', 't10'],
  ['HIN103', 'Hindi Bhasha', 'Class 3', 't11'],
  ['EVS104', 'Our Environment', 'Class 4', 't12'],
  ['SOC105', 'Communities of India', 'Class 5', 't13'],
  ['ENG106', 'English Reading and Writing', 'Class 6', 't14'],
  ['SCI107', 'Science and Everyday Life', 'Class 7', 't15'],
  ['MAT108', 'Algebra and Geometry', 'Class 8', 't10'],
  ['HIS109', 'Modern Indian History', 'Class 9', 't13'],
  ['GEO110', 'India and the World', 'Class 10', 't13'],
  ['ECO111', 'Foundations of Economics', 'Class 11 - Commerce', 't20'],
  ['PHY112', 'Mechanics and Waves', 'Class 12 - Science', 't2'],
  ['FIN201', 'Business Finance', 'B.Com', 't17'],
  ['SCI201', 'Scientific Computing', 'B.Sc Computer Science', 't19'],
  ['BCA201', 'Database Fundamentals', 'BCA', 't16'],
  ['BCA202', 'Programming with Python', 'BCA', 't16'],
  ['ENG201', 'Engineering Design', 'B.Tech', 't18'],
];

additionalCourses.forEach(([code, title, className, teacherId], index) => {
  const id = `c${index + 9}`;
  const teacher = teachers.find((row) => row.id === teacherId)!;
  if (!teacher.classes.includes(className)) teacher.classes.push(className);
  if (!teacher.subjects.includes(title)) teacher.subjects.push(title);
  const topics = ['Introduction', 'Core concepts', 'Worked examples', 'Practice and revision', 'Knowledge check'];
  courses.push({
    id, code, title, className, teacherId, stream: streamForClass(className),
    description: `An introduction to ${title.toLowerCase()} through examples, guided practice and revision.`,
    credits: 3, color: 'indigo', icon: className.startsWith('B') ? 'code' : 'book',
    enrolledStudentIds: [], createdAt: '2026-04-01',
    modules: [{
      id: `mod-${id}-1`, title: title + ' · Foundations',
      lessons: topics.map((topic, lessonIndex): Lesson => ({
        id: `lesson-${id}-${lessonIndex + 1}`, title: topic,
        type: lessonIndex === 4 ? 'quiz' : lessonIndex % 2 ? 'pdf' : 'video',
        durationMinutes: 10 + lessonIndex * 3, description: `${topic} in ${title}.`,
        contentTitle: topic, contentSummary: `Review ${topic.toLowerCase()} in the context of ${title}.`,
        keyPoints: ['Review the examples.', 'Write a short summary.', 'Check your understanding with a practice question.'],
      })),
    }],
  });
});

const students = buildStudents();

const science11Ids = students.filter((s) => s.classSection === 'Class 11 - Science').map((s) => s.id);
const bscIds = students.filter((s) => s.classSection === 'B.Sc Computer Science').map((s) => s.id);
const bcomIds = students.filter((s) => s.classSection === 'B.Com').map((s) => s.id);

courses.find((c) => c.id === 'c1')!.enrolledStudentIds = science11Ids;
courses.find((c) => c.id === 'c2')!.enrolledStudentIds = science11Ids;
courses.find((c) => c.id === 'c3')!.enrolledStudentIds = science11Ids;
courses.find((c) => c.id === 'c4')!.enrolledStudentIds = science11Ids;
courses.find((c) => c.id === 'c5')!.enrolledStudentIds = science11Ids;
courses.find((c) => c.id === 'c6')!.enrolledStudentIds = bscIds;
courses.find((c) => c.id === 'c7')!.enrolledStudentIds = bcomIds;
courses.find((c) => c.id === 'c8')!.enrolledStudentIds = science11Ids;

/* -------------------------------------------------------------------------- */
/*  Timetable                                                                 */
/* -------------------------------------------------------------------------- */

const timetable: TimetableSlot[] = [];
const weekdays: Weekday[] = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'];
const periods: Array<[string, string, string, string, string]> = [
  ['08:00', '08:45', 'c3', 't3', 'Room 203'],
  ['09:00', '09:45', 'c2', 't2', 'Lab 1'],
  ['10:00', '10:45', 'c4', 't4', 'Room 205'],
  ['11:00', '11:45', 'c5', 't5', 'Room 102'],
  ['12:00', '12:45', 'c1', 't1', 'Computer Lab'],
];
weekdays.forEach((day) => {
  periods.forEach(([start, end, courseId, teacherId, room], idx) => {
    timetable.push({
      id: `tt-${day}-${idx + 1}`, day, start, end, courseId, teacherId,
      className: 'Class 11 - Science', room,
    });
  });
});
['Monday', 'Wednesday', 'Friday'].forEach((day, i) => {
  timetable.push({
    id: `tt-bsc-${i}`, day: day as Weekday, start: '14:00', end: '15:30', courseId: 'c6', teacherId: 't1',
    className: 'B.Sc Computer Science', room: 'Computer Lab 2',
  });
});
['Tuesday', 'Thursday'].forEach((day, i) => {
  timetable.push({
    id: `tt-bcom-${i}`, day: day as Weekday, start: '14:00', end: '15:30', courseId: 'c7', teacherId: 't7',
    className: 'B.Com', room: 'Room 301',
  });
});

courses.slice(8).forEach((course, index) => {
  timetable.push({
    id: `tt-${course.id}`, day: weekdays[index % weekdays.length], start: '15:30', end: '16:15',
    className: course.className, courseId: course.id, teacherId: course.teacherId, room: `Room ${210 + index}`,
  });
});

/* -------------------------------------------------------------------------- */
/*  Enrollments                                                               */
/* -------------------------------------------------------------------------- */

const AARAV_COMPLETED: Record<string, number> = { c1: 6, c2: 4, c3: 4, c4: 3, c5: 5 };
const enrollments: Enrollment[] = [];

AARAV_COMPLETED && Object.entries(AARAV_COMPLETED).forEach(([courseId, count], idx) => {
  const course = courses.find((c) => c.id === courseId)!;
  const allLessons = course.modules.flatMap((m) => m.lessons);
  enrollments.push({
    id: `en-s1-${courseId}`, studentId: 's1', courseId,
    completedLessonIds: allLessons.slice(0, count).map((l) => l.id),
    enrolledOn: dateOnlyOffset(-150 + idx),
  });
});

const otherScience = science11Ids.filter((id) => id !== 's1');
otherScience.forEach((studentId) => {
  ['c1', 'c2', 'c3', 'c4', 'c5'].forEach((courseId) => {
    const course = courses.find((c) => c.id === courseId)!;
    const allLessons = course.modules.flatMap((m) => m.lessons);
    const count = Math.floor(allLessons.length * between(0.25, 0.9));
    enrollments.push({
      id: `en-${studentId}-${courseId}`, studentId, courseId,
      completedLessonIds: allLessons.slice(0, count).map((l) => l.id),
      enrolledOn: dateOnlyOffset(-145),
    });
  });
});
bscIds.forEach((studentId) => {
  const course = courses.find((c) => c.id === 'c6')!;
  const allLessons = course.modules.flatMap((m) => m.lessons);
  const count = Math.floor(allLessons.length * between(0.3, 0.85));
  enrollments.push({ id: `en-${studentId}-c6`, studentId, courseId: 'c6', completedLessonIds: allLessons.slice(0, count).map((l) => l.id), enrolledOn: dateOnlyOffset(-100) });
});
bcomIds.forEach((studentId) => {
  const course = courses.find((c) => c.id === 'c7')!;
  const allLessons = course.modules.flatMap((m) => m.lessons);
  const count = Math.floor(allLessons.length * between(0.3, 0.9));
  enrollments.push({ id: `en-${studentId}-c7`, studentId, courseId: 'c7', completedLessonIds: allLessons.slice(0, count).map((l) => l.id), enrolledOn: dateOnlyOffset(-100) });
});

courses.slice(8).forEach((course) => {
  course.enrolledStudentIds = students.filter((student) => student.classSection === course.className && student.status === 'active').map((student) => student.id);
  course.enrolledStudentIds.forEach((studentId, index) => {
    enrollments.push({
      id: `en-${studentId}-${course.id}`, studentId, courseId: course.id,
      completedLessonIds: course.modules[0].lessons.slice(0, index % 4).map((lesson) => lesson.id), enrolledOn: dateOnlyOffset(-90),
    });
  });
});

/* -------------------------------------------------------------------------- */
/*  Attendance                                                                */
/* -------------------------------------------------------------------------- */

const attendance: AttendanceRecord[] = [];

function recentWeekdays(count: number): string[] {
  const days: string[] = [];
  const cursor = new Date(NOW);
  while (days.length < count) {
    const dayOfWeek = cursor.getDay();
    if (dayOfWeek !== 0 && dayOfWeek !== 6) days.push(toISODate(cursor));
    cursor.setDate(cursor.getDate() - 1);
  }
  return days;
}
const recentDays = recentWeekdays(50);

function buildAttendanceFor(student: Student, isAarav: boolean): AttendanceRecord[] {
  const records: AttendanceRecord[] = [];
  // Aarav: 44 present + 2 late = 46 attended, 4 absent => 92% attendance.
  const aaravAbsent = new Set([3, 8, 17, 29]);
  const aaravLate = new Set([12, 36]);
  const total = recentDays.length;
  let attended = 0;
  recentDays.forEach((date, i) => {
    let status: AttendanceStatus;
    if (isAarav) {
      status = aaravAbsent.has(i) ? 'absent' : aaravLate.has(i) ? 'late' : 'present';
    } else {
      const r = rand();
      status = r < 0.86 ? 'present' : r < 0.93 ? 'late' : 'absent';
    }
    if (status !== 'absent') attended += 1;
    records.push({ id: `att-${student.id}-${date}`, studentId: student.id, date, status });
  });
  student.attendancePercent = Math.round((attended / total) * 100);
  return records;
}
students.forEach((student) => {
  attendance.push(...buildAttendanceFor(student, student.id === 's1'));
});

/* -------------------------------------------------------------------------- */
/*  Fees, payments and expenses                                               */
/* -------------------------------------------------------------------------- */

const feeInvoices: FeeInvoice[] = [];
const payments: Payment[] = [];
let receiptCounter = 1;

function addPaymentForInvoice(studentId: string, invoiceId: string, amount: number, method: PaymentMethod, date: string) {
  payments.push({
    id: `pay-${receiptCounter}`, receiptNo: `SAH-RCPT-${String(receiptCounter).padStart(5, '0')}`,
    studentId, invoiceId, amount, method, txnId: `TXN${Math.floor(between(100000000000, 999999999999))}`, date, status: 'success',
  });
  receiptCounter += 1;
}

function finalizeStudentFees(student: Student) {
  const invoices = feeInvoices.filter((inv) => inv.studentId === student.id);
  student.totalFee = invoices.reduce((sum, inv) => sum + inv.amount, 0);
  student.paidFee = invoices.reduce((sum, inv) => sum + inv.paidAmount, 0);
  student.feeStatus = student.paidFee >= student.totalFee ? 'paid' : student.paidFee === 0 ? 'due' : 'partial';
}

const invoiceMethods: PaymentMethod[] = ['UPI', 'Net Banking', 'Card', 'UPI', 'UPI'];

students.forEach((student, sIdx) => {
  const isAarav = student.id === 's1';
  // 0 = paid, 1 = partial, 2 = due, 3 = overdue
  const outcome = isAarav ? 1 : sIdx % 9 === 1 ? 1 : sIdx % 9 === 4 ? 2 : sIdx % 9 === 7 ? 3 : 0;

  const t1Id = `inv-${student.id}-1`;
  const t1: FeeInvoice = {
    id: t1Id, studentId: student.id, title: 'Tuition Fee — Term 1', term: 'Term 1 (Apr – Sep)',
    amount: 45000, paidAmount: 45000, dueDate: isoDateOffset(-95), status: 'paid', academicYear: ACADEMIC_YEAR,
    paidOn: isoDateOffset(-112 + (sIdx % 10)),
  };
  feeInvoices.push(t1);
  addPaymentForInvoice(student.id, t1Id, 45000, invoiceMethods[sIdx % invoiceMethods.length], t1.paidOn!);

  const term2Paid = outcome === 0 ? 45000 : outcome === 1 ? (isAarav ? 30000 : 15000 + (sIdx % 3) * 5000) : 0;
  const t2: FeeInvoice = {
    id: `inv-${student.id}-2`, studentId: student.id, title: 'Tuition Fee — Term 2', term: 'Term 2 (Oct – Mar)',
    amount: 45000, paidAmount: term2Paid,
    dueDate: outcome === 3 ? isoDateOffset(-12) : isoDateOffset(isAarav ? 9 : 4 + (sIdx % 18)),
    status: 'due', academicYear: ACADEMIC_YEAR,
  };
  if (term2Paid > 0) {
    t2.paidOn = isoDateOffset(-(6 + (sIdx % 12)));
    addPaymentForInvoice(student.id, t2.id, term2Paid, sIdx % 2 === 0 ? 'UPI' : 'Card', t2.paidOn);
  }
  t2.status = term2Paid >= 45000 ? 'paid' : term2Paid > 0 ? (new Date(t2.dueDate) < NOW ? 'overdue' : 'partial') : (new Date(t2.dueDate) < NOW ? 'overdue' : 'due');
  feeInvoices.push(t2);

  const labPaid = outcome === 3 ? 0 : 12000;
  const lab: FeeInvoice = {
    id: `inv-${student.id}-3`, studentId: student.id, title: 'Lab & Examination Fee', term: 'Annual',
    amount: 12000, paidAmount: labPaid, dueDate: isoDateOffset(isAarav ? 25 : 15 + (sIdx % 20)),
    status: labPaid >= 12000 ? 'paid' : 'due', academicYear: ACADEMIC_YEAR,
  };
  if (labPaid > 0) {
    lab.paidOn = isoDateOffset(-(20 + (sIdx % 15)));
    addPaymentForInvoice(student.id, lab.id, labPaid, sIdx % 3 === 0 ? 'Net Banking' : 'UPI', lab.paidOn);
  } else if (new Date(lab.dueDate) < NOW) {
    lab.status = 'overdue';
  }
  feeInvoices.push(lab);

  finalizeStudentFees(student);

  // Update paidOn of term 1 to match the deterministic payment date.
  const firstPayment = payments.find((p) => p.invoiceId === t1Id);
  if (firstPayment) t1.paidOn = firstPayment.date;
});

const feeStructures: FeeStructure[] = [
  { id: 'fs-1', className: 'Class 9 – 10', tuition: 72000, labAndExam: 8000, transport: 18000, hostel: 60000, total: 98000, academicYear: ACADEMIC_YEAR },
  { id: 'fs-2', className: 'Class 11 – 12 (Science)', tuition: 90000, labAndExam: 12000, transport: 18000, hostel: 65000, total: 102000, academicYear: ACADEMIC_YEAR },
  { id: 'fs-3', className: 'Class 11 – 12 (Commerce)', tuition: 78000, labAndExam: 8000, transport: 18000, hostel: 65000, total: 86000, academicYear: ACADEMIC_YEAR },
  { id: 'fs-4', className: 'B.Sc / B.Com', tuition: 84000, labAndExam: 10000, transport: 18000, hostel: 70000, total: 94000, academicYear: ACADEMIC_YEAR },
];

const expenses: Expense[] = [
  { id: 'e1', category: 'Salaries', description: 'Faculty and staff salaries — December', amount: 1850000, date: dateOnlyOffset(-4), vendor: 'Payroll', status: 'paid' },
  { id: 'e2', category: 'Infrastructure', description: 'Computer lab hardware upgrade (20 desktops)', amount: 640000, date: dateOnlyOffset(-9), vendor: 'TechNova Systems', status: 'paid' },
  { id: 'e3', category: 'Utilities', description: 'Electricity and water charges', amount: 118500, date: dateOnlyOffset(-6), vendor: 'State Utilities Board', status: 'paid' },
  { id: 'e4', category: 'Library', description: 'New academic year book consignment', amount: 94500, date: dateOnlyOffset(-14), vendor: 'Bharat Book Depot', status: 'paid' },
  { id: 'e5', category: 'Transport', description: 'Bus fleet servicing and insurance renewal', amount: 132000, date: dateOnlyOffset(-3), vendor: 'Shree Auto Works', status: 'pending' },
  { id: 'e6', category: 'Events', description: 'Annual Sports Meet — tents and equipment', amount: 78000, date: dateOnlyOffset(5), vendor: 'Khelo Events', status: 'pending' },
  { id: 'e7', category: 'Maintenance', description: 'Classroom painting and furniture repair', amount: 56000, date: dateOnlyOffset(-20), vendor: 'Campus Care', status: 'paid' },
  { id: 'e8', category: 'Digital', description: 'LMS cloud hosting and software licenses', amount: 48000, date: dateOnlyOffset(-11), vendor: 'CloudBridge', status: 'paid' },
];

/* -------------------------------------------------------------------------- */
/*  Exams and results                                                         */
/* -------------------------------------------------------------------------- */

const exams: Exam[] = [
  { id: 'ex1', title: 'Data Structures — Unit Test 3', courseId: 'c1', className: 'Class 11 - Science', date: isoDateOffset(10, 10), startTime: '10:00', durationMinutes: 90, maxMarks: 25, room: 'Computer Lab', type: 'Unit Test', resultsPublished: false },
  { id: 'ex2', title: 'Physics — Mid Term Examination', courseId: 'c2', className: 'Class 11 - Science', date: isoDateOffset(14, 9), startTime: '09:00', durationMinutes: 180, maxMarks: 75, room: 'Exam Hall A', type: 'Mid Term', resultsPublished: false },
  { id: 'ex3', title: 'Web Development — Project Review', courseId: 'c6', className: 'B.Sc Computer Science', date: isoDateOffset(12, 14), startTime: '14:00', durationMinutes: 120, maxMarks: 50, room: 'Computer Lab 2', type: 'Mid Term', resultsPublished: false },
  { id: 'ex4', title: 'Mathematics — Unit Test 3', courseId: 'c3', className: 'Class 11 - Science', date: isoDateOffset(17, 10), startTime: '10:00', durationMinutes: 90, maxMarks: 25, room: 'Exam Hall B', type: 'Unit Test', resultsPublished: false },
  { id: 'ex5', title: 'Chemistry — Practical Examination', courseId: 'c4', className: 'Class 11 - Science', date: isoDateOffset(20, 9), startTime: '09:30', durationMinutes: 120, maxMarks: 30, room: 'Chemistry Lab', type: 'Unit Test', resultsPublished: false },
  { id: 'ex6', title: 'English — Language & Literature Paper', courseId: 'c5', className: 'Class 11 - Science', date: isoDateOffset(23, 9), startTime: '09:00', durationMinutes: 180, maxMarks: 75, room: 'Exam Hall A', type: 'Mid Term', resultsPublished: false },
  { id: 'ex7', title: 'Mathematics — Unit Test 2', courseId: 'c3', className: 'Class 11 - Science', date: isoDateOffset(-21, 10), startTime: '10:00', durationMinutes: 90, maxMarks: 25, room: 'Exam Hall B', type: 'Unit Test', resultsPublished: true },
  { id: 'ex8', title: 'Physics — Unit Test 2', courseId: 'c2', className: 'Class 11 - Science', date: isoDateOffset(-18, 9), startTime: '09:00', durationMinutes: 90, maxMarks: 25, room: 'Exam Hall A', type: 'Unit Test', resultsPublished: true },
];

const examResults: ExamResult[] = [];

const COURSE_SUBJECT: Record<string, string> = {
  c1: 'Computer Science', c2: 'Physics', c3: 'Mathematics', c4: 'Chemistry', c5: 'English',
  c6: 'Web Development', c7: 'Accountancy', c8: 'Biology',
};

const AARAV_MARKS: Record<string, [number, number, number]> = {
  // [UT1 /25, Mid Term /75, UT2 /25]
  c2: [22, 66, 22], // 88%
  c4: [22, 67, 23], // ~90%
  c3: [21, 63, 21], // 84%
  c5: [21, 66, 22], // ~87%
  c1: [20, 63, 21], // ~83%
};

function remarkFor(pct: number): string {
  if (pct >= 90) return 'Outstanding grasp of concepts. Keep it up!';
  if (pct >= 80) return 'Excellent performance. Focus on presentation for full marks.';
  if (pct >= 70) return 'Good work. Revise the weaker topics and practise more questions.';
  if (pct >= 60) return 'Satisfactory. Regular revision will help build confidence.';
  return 'Needs consistent effort. Please attend the doubt-clearing sessions.';
}

function buildResults() {
  const results: ExamResult[] = [];
  const terms: Array<{ term: string; max: number; offset: number; key: 0 | 1 | 2 }> = [
    { term: 'Unit Test 1', max: 25, offset: -52, key: 0 },
    { term: 'Mid Term', max: 75, offset: -32, key: 1 },
    { term: 'Unit Test 2', max: 25, offset: -18, key: 2 },
  ];
  enrollments.forEach((en) => {
    const subject = COURSE_SUBJECT[en.courseId] ?? courses.find((course) => course.id === en.courseId)?.title ?? 'Subject';
    terms.forEach((t) => {
      let pct: number;
      if (en.studentId === 's1') {
        const marks = AARAV_MARKS[en.courseId];
        if (!marks) return;
        const obtained = marks[t.key];
        results.push({
          id: `res-${en.studentId}-${en.courseId}-${t.key}`, studentId: en.studentId, courseId: en.courseId, subject,
          term: t.term, marksObtained: obtained, maxMarks: t.max, examDate: isoDateOffset(t.offset, 10),
          remark: remarkFor((obtained / t.max) * 100),
        });
        return;
      }
      const student = students.find((s) => s.id === en.studentId);
      pct = Math.min(97, Math.max(48, student!.gpa * 10 + between(-5, 5)));
      const obtained = Math.round((pct / 100) * t.max);
      results.push({
        id: `res-${en.studentId}-${en.courseId}-${t.key}`, studentId: en.studentId, courseId: en.courseId, subject,
        term: t.term, marksObtained: obtained, maxMarks: t.max, examDate: isoDateOffset(t.offset, 10),
        remark: remarkFor((obtained / t.max) * 100),
      });
    });
  });
  return results;
}
examResults.push(...buildResults());

/* -------------------------------------------------------------------------- */
/*  Notices and events                                                        */
/* -------------------------------------------------------------------------- */

const notices: Notice[] = [
  {
    id: 'n1', title: 'Mid-Term Examination Time Table Released', category: 'exam', audience: 'students', pinned: true,
    content: 'The Mid-Term Examination schedule for Classes 9–12 and undergraduate programmes is now available. Exams begin from next week. Students must carry their school ID cards to the examination hall. Please reach 15 minutes before the reporting time.',
    date: hoursFromNow(-4), author: "Controller of Examinations",
  },
  {
    id: 'n2', title: 'Term 2 Fee Payment Window Open', category: 'fee', audience: 'parents', pinned: true,
    content: 'Parents can now pay the Term 2 tuition fee through the SAHI LMS portal using UPI, debit/credit card or net banking. Kindly clear dues before the due date to avoid a late fee of ₹500 per month.',
    date: hoursFromNow(-19), author: 'Accounts Department',
  },
  {
    id: 'n3', title: 'Annual Sports Meet — “Spirit of India”', category: 'event', audience: 'all', pinned: false,
    content: 'Our Annual Sports Meet will be held on the school grounds next week. Students interested in track events, kabaddi, kho-kho and relay races should register with their class teachers by Friday.',
    date: hoursFromNow(-30), author: 'Sports Department',
  },
  {
    id: 'n4', title: 'Winter Assembly Timing Update', category: 'general', audience: 'all', pinned: false,
    content: 'With the onset of winter, the morning assembly will begin at 7:45 AM from Monday. School gates will open at 7:30 AM. Students are advised to wear the prescribed winter uniform.',
    date: hoursFromNow(-52), author: 'Principal’s Office',
  },
  {
    id: 'n5', title: 'Science Exhibition — Call for Projects', category: 'event', audience: 'students', pinned: false,
    content: 'Teams of up to three students can register their working models and research posters for the SAHI LMS Science Exhibition. This year’s theme is “Innovate for a Sustainable India”.',
    date: hoursFromNow(-75), author: 'Science Club',
  },
  {
    id: 'n6', title: 'Library Book Return Reminder', category: 'general', audience: 'students', pinned: false,
    content: 'All borrowed books must be returned or renewed before the last working day of this month. Overdue books attract a fine of ₹2 per day.',
    date: hoursFromNow(-96), author: 'Librarian',
  },
  {
    id: 'n7', title: 'Parent–Teacher Meeting', category: 'event', audience: 'parents', pinned: false,
    content: 'A Parent–Teacher Meeting will be held on the second Saturday of this month from 9:00 AM to 12:30 PM. Report cards will be shared during the meeting.',
    date: hoursFromNow(-120), author: 'Principal’s Office',
  },
];

const events: SchoolEvent[] = [
  { id: 'ev1', title: 'Unit Test 3 — Data Structures', date: dateOnlyOffset(10), type: 'exam', venue: 'Computer Lab', description: '90-minute written and coding test covering linked lists, stacks and queues.' },
  { id: 'ev2', title: 'Annual Sports Meet', date: dateOnlyOffset(5), endDate: dateOnlyOffset(6), type: 'sports', venue: 'School Ground', description: 'Two days of athletics, kabaddi, kho-kho and team relays.' },
  { id: 'ev3', title: 'Parent–Teacher Meeting', date: dateOnlyOffset(8), type: 'meeting', venue: 'Respective Classrooms', description: 'Discuss Term 1 progress and Term 2 learning goals.' },
  { id: 'ev4', title: 'Science Exhibition', date: dateOnlyOffset(12), type: 'cultural', venue: 'Science Block', description: 'Working models and posters on “Innovate for a Sustainable India”.' },
  { id: 'ev5', title: 'Physics Mid Term', date: dateOnlyOffset(14), type: 'exam', venue: 'Exam Hall A', description: 'Mid Term examination for Class 11 Science.' },
  { id: 'ev6', title: 'Republic Day Celebration', date: dateOnlyOffset(34), type: 'cultural', venue: 'School Ground', description: 'Flag hoisting, cultural performances and prize distribution.' },
  { id: 'ev7', title: 'Winter Vacation Begins', date: dateOnlyOffset(20), endDate: dateOnlyOffset(29), type: 'holiday', venue: '—', description: 'School remains closed for winter vacation. Online library access stays open.' },
  { id: 'ev8', title: 'Faculty Development Workshop', date: dateOnlyOffset(-3), type: 'meeting', venue: 'Seminar Hall', description: 'Hands-on workshop on active learning with SAHI LMS analytics.' },
  { id: 'ev9', title: 'Monthly Staff Meeting', date: dateOnlyOffset(-8), type: 'meeting', venue: 'Conference Room', description: 'Review of academic progress and student support plans.' },
  { id: 'ev10', title: 'Inter-House Quiz Finals', date: dateOnlyOffset(17), type: 'cultural', venue: 'Auditorium', description: 'Final round of the inter-house general knowledge quiz.' },
];

/* -------------------------------------------------------------------------- */
/*  Library                                                                   */
/* -------------------------------------------------------------------------- */

const books: Book[] = [
  { id: 'b1', title: 'Introduction to Algorithms', author: 'Cormen, Leiserson, Rivest & Stein', isbn: '978-0262046305', category: 'Computer Science', totalCopies: 8, availableCopies: 5, coverColor: 'indigo', rating: 4.8, description: 'The definitive guide to algorithms and data structures, used by universities worldwide.' },
  { id: 'b2', title: 'Concepts of Physics — Vol. 1', author: 'H. C. Verma', isbn: '978-8177091878', category: 'Physics', totalCopies: 12, availableCopies: 7, coverColor: 'sky', rating: 4.9, description: 'Classic Indian physics textbook with brilliant conceptual questions.' },
  { id: 'b3', title: 'Mathematics for Class 11', author: 'R. D. Sharma', isbn: '978-9352834866', category: 'Mathematics', totalCopies: 15, availableCopies: 9, coverColor: 'violet', rating: 4.6, description: 'Comprehensive textbook with chapter-wise practice and board-aligned problems.' },
  { id: 'b4', title: 'NCERT Chemistry — Class 11', author: 'NCERT', isbn: '978-8174507105', category: 'Chemistry', totalCopies: 20, availableCopies: 13, coverColor: 'emerald', rating: 4.5, description: 'Official NCERT textbook covering physical, organic and inorganic chemistry.' },
  { id: 'b5', title: 'The Portrait of a Lady', author: 'Khushwant Singh', isbn: '978-0143064947', category: 'Literature', totalCopies: 6, availableCopies: 2, coverColor: 'rose', rating: 4.7, description: 'A tender memoir of the author’s grandmother — part of the Class 11 English syllabus.' },
  { id: 'b6', title: 'Wings of Fire', author: 'A. P. J. Abdul Kalam', isbn: '978-8173711466', category: 'Biography', totalCopies: 7, availableCopies: 4, coverColor: 'amber', rating: 4.9, description: 'The inspiring autobiography of India’s Missile Man and former President.' },
  { id: 'b7', title: 'Indian Polity', author: 'M. Laxmikanth', isbn: '978-9355326948', category: 'Social Science', totalCopies: 5, availableCopies: 3, coverColor: 'teal', rating: 4.8, description: 'An accessible introduction to the Constitution and governance of India.' },
  { id: 'b8', title: 'Clean Code', author: 'Robert C. Martin', isbn: '978-0132350884', category: 'Computer Science', totalCopies: 6, availableCopies: 4, coverColor: 'orange', rating: 4.7, description: 'A handbook of agile software craftsmanship with practical refactoring advice.' },
  { id: 'b9', title: 'Financial Accounting', author: 'S. N. Maheshwari', isbn: '978-9355323411', category: 'Commerce', totalCopies: 9, availableCopies: 6, coverColor: 'emerald', rating: 4.4, description: 'Principles and practices of accounting with Indian case studies.' },
  { id: 'b10', title: 'The Alchemist', author: 'Paulo Coelho', isbn: '978-0062315007', category: 'Fiction', totalCopies: 5, availableCopies: 3, coverColor: 'indigo', rating: 4.6, description: 'A shepherd boy’s journey towards his personal legend.', isEbook: true },
  { id: 'b11', title: 'Ikigai', author: 'Héctor García & Francesc Miralles', isbn: '978-1786330895', category: 'Self Help', totalCopies: 4, availableCopies: 2, coverColor: 'rose', rating: 4.5, description: 'The Japanese secret to a long and happy life.', isEbook: true },
  { id: 'b12', title: 'Academic Writing: A Handbook', author: 'Stephen Bailey', isbn: '978-1138778744', category: 'Literature', totalCopies: 4, availableCopies: 4, coverColor: 'sky', rating: 4.3, description: 'Practical guidance for essays, reports and research writing.', isEbook: true },
];

// availableCopies = totalCopies − active loans.
const borrows: BorrowRecord[] = [
  { id: 'br1', bookId: 'b1', studentId: 's1', borrowedOn: dateOnlyOffset(-8), dueOn: dateOnlyOffset(6), status: 'borrowed' },
  { id: 'br2', bookId: 'b2', studentId: 's1', borrowedOn: dateOnlyOffset(-3), dueOn: dateOnlyOffset(11), status: 'borrowed' },
  { id: 'br3', bookId: 'b5', studentId: 's2', borrowedOn: dateOnlyOffset(-12), dueOn: dateOnlyOffset(2), status: 'borrowed' },
  { id: 'br4', bookId: 'b2', studentId: 's3', borrowedOn: dateOnlyOffset(-11), dueOn: dateOnlyOffset(3), status: 'borrowed' },
  { id: 'br5', bookId: 'b1', studentId: 's4', borrowedOn: dateOnlyOffset(-9), dueOn: dateOnlyOffset(5), status: 'borrowed' },
  { id: 'br6', bookId: 'b3', studentId: 's5', borrowedOn: dateOnlyOffset(-14), dueOn: dateOnlyOffset(0), status: 'borrowed' },
  { id: 'br7', bookId: 'b6', studentId: 's1', borrowedOn: dateOnlyOffset(-40), dueOn: dateOnlyOffset(-26), returnedOn: dateOnlyOffset(-27), status: 'returned' },
  { id: 'br8', bookId: 'b5', studentId: 's6', borrowedOn: dateOnlyOffset(-30), dueOn: dateOnlyOffset(-16), returnedOn: dateOnlyOffset(-18), status: 'returned' },
  { id: 'br9', bookId: 'b7', studentId: 's1', borrowedOn: dateOnlyOffset(-70), dueOn: dateOnlyOffset(-56), returnedOn: dateOnlyOffset(-58), status: 'returned' },
];
function syncBookAvailability() {
  books.forEach((book) => {
    const active = borrows.filter((b) => b.bookId === book.id && !b.returnedOn).length;
    book.availableCopies = Math.max(0, book.totalCopies - active);
  });
}
syncBookAvailability();

/* -------------------------------------------------------------------------- */
/*  Transport                                                                 */
/* -------------------------------------------------------------------------- */

const busRoutes: BusRoute[] = [
  {
    id: 'r1', name: 'Route 1 — Vasant Kunj / Munirka', busNumber: 'DL 01 PC 4521', driverName: 'Ramesh Kumar', driverPhone: '9810011221',
    capacity: 42, occupied: 36, fee: 18000, status: 'active',
    stops: [
      { name: 'School Campus', time: '07:10' }, { name: 'Munirka Flyover', time: '07:28' }, { name: 'Vasant Kunj Sector C', time: '07:40' },
      { name: 'Green Park Metro', time: '07:52' }, { name: 'Hauz Khas', time: '08:02' },
    ],
  },
  {
    id: 'r2', name: 'Route 2 — Dwarka / Janakpuri', busNumber: 'DL 01 PC 4522', driverName: 'Suresh Yadav', driverPhone: '9810011222',
    capacity: 42, occupied: 39, fee: 18000, status: 'active',
    stops: [
      { name: 'Janakpuri District Centre', time: '06:55' }, { name: 'Dwarka Sector 10', time: '07:12' },
      { name: 'Dwarka Mor', time: '07:24' }, { name: 'Uttam Nagar', time: '07:36' }, { name: 'School Campus', time: '08:05' },
    ],
  },
  {
    id: 'r3', name: 'Route 3 — Noida / Mayur Vihar', busNumber: 'UP 16 CT 7788', driverName: 'Mohan Lal', driverPhone: '9810011223',
    capacity: 50, occupied: 31, fee: 22000, status: 'active',
    stops: [
      { name: 'Mayur Vihar Phase 1', time: '06:45' }, { name: 'Noida Sector 18', time: '07:02' },
      { name: 'Botanical Garden', time: '07:15' }, { name: 'Okhla Bird Sanctuary', time: '07:28' }, { name: 'School Campus', time: '08:00' },
    ],
  },
  {
    id: 'r4', name: 'Route 4 — Rohini / Pitampura', busNumber: 'DL 01 PC 4530', driverName: 'Karan Singh', driverPhone: '9810011224',
    capacity: 42, occupied: 0, fee: 18000, status: 'maintenance',
    stops: [
      { name: 'Rohini West Metro', time: '07:00' }, { name: 'Pitampura TV Tower', time: '07:20' }, { name: 'Netaji Subhash Place', time: '07:35' }, { name: 'School Campus', time: '08:05' },
    ],
  },
];

const transportAllocations = [
  { id: 'ta1', studentId: 's2', routeId: 'r1', stop: 'Green Park Metro', session: 'Morning' },
  { id: 'ta2', studentId: 's3', routeId: 'r2', stop: 'Dwarka Sector 10', session: 'Morning' },
  { id: 'ta3', studentId: 's4', routeId: 'r1', stop: 'Vasant Kunj Sector C', session: 'Morning' },
  { id: 'ta4', studentId: 's5', routeId: 'r3', stop: 'Noida Sector 18', session: 'Both' },
  { id: 'ta5', studentId: 's7', routeId: 'r2', stop: 'Janakpuri District Centre', session: 'Both' },
  { id: 'ta6', studentId: 's9', routeId: 'r3', stop: 'Mayur Vihar Phase 1', session: 'Morning' },
  { id: 'ta7', studentId: 's12', routeId: 'r1', stop: 'Hauz Khas', session: 'Both' },
];

/* -------------------------------------------------------------------------- */
/*  Hostel                                                                    */
/* -------------------------------------------------------------------------- */

const hostelBlocks: HostelBlock[] = [
  {
    id: 'h1', name: 'Nalanda Boys’ Hostel', warden: 'Mr. D. K. Tiwari', wardenPhone: '9810099001', gender: 'Boys',
    capacity: 8, occupied: 2, feePerYear: 65000,
    rooms: [
      { id: 'h1-r101', roomNo: '101', floor: 1, capacity: 2, occupied: 1, type: 'AC' },
      { id: 'h1-r102', roomNo: '102', floor: 1, capacity: 2, occupied: 1, type: 'Non-AC' },
      { id: 'h1-r103', roomNo: '103', floor: 1, capacity: 2, occupied: 0, type: 'Non-AC' },
      { id: 'h1-r104', roomNo: '104', floor: 1, capacity: 2, occupied: 0, type: 'AC' },
    ],
  },
  {
    id: 'h2', name: 'Gargi Girls’ Hostel', warden: 'Mrs. S. Bhattacharya', wardenPhone: '9810099002', gender: 'Girls',
    capacity: 8, occupied: 2, feePerYear: 65000,
    rooms: [
      { id: 'h2-r201', roomNo: '201', floor: 2, capacity: 2, occupied: 1, type: 'AC' },
      { id: 'h2-r202', roomNo: '202', floor: 2, capacity: 2, occupied: 1, type: 'Non-AC' },
      { id: 'h2-r203', roomNo: '203', floor: 2, capacity: 2, occupied: 0, type: 'Non-AC' },
      { id: 'h2-r204', roomNo: '204', floor: 2, capacity: 2, occupied: 0, type: 'AC' },
    ],
  },
];

const hostelAllocations: HostelAllocation[] = [
  { id: 'ha1', studentId: 's28', blockId: 'h1', roomNo: '101', allocatedOn: dateOnlyOffset(-60) },
  { id: 'ha2', studentId: 's27', blockId: 'h1', roomNo: '102', allocatedOn: dateOnlyOffset(-55) },
  { id: 'ha3', studentId: 's29', blockId: 'h2', roomNo: '201', allocatedOn: dateOnlyOffset(-48) },
  { id: 'ha4', studentId: 's30', blockId: 'h2', roomNo: '202', allocatedOn: dateOnlyOffset(-42) },
];

/* -------------------------------------------------------------------------- */
/*  Leave requests                                                            */
/* -------------------------------------------------------------------------- */

const leaveRequests: LeaveRequest[] = [
  { id: 'lr1', teacherId: 't1', type: 'Casual Leave', fromDate: dateOnlyOffset(4), toDate: dateOnlyOffset(5), reason: 'Family function at hometown.', status: 'pending', appliedOn: hoursFromNow(-20) },
  { id: 'lr2', teacherId: 't1', type: 'Sick Leave', fromDate: dateOnlyOffset(-22), toDate: dateOnlyOffset(-21), reason: 'Viral fever — advised rest by physician.', status: 'approved', appliedOn: hoursFromNow(-24 * 24), reviewedBy: 'Dr. S. K. Rao (Principal)' },
  { id: 'lr3', teacherId: 't2', type: 'Casual Leave', fromDate: dateOnlyOffset(2), toDate: dateOnlyOffset(2), reason: 'Personal work at bank.', status: 'pending', appliedOn: hoursFromNow(-8) },
  { id: 'lr4', teacherId: 't3', type: 'Earned Leave', fromDate: dateOnlyOffset(10), toDate: dateOnlyOffset(13), reason: 'Family vacation — syllabus will be shared with substitute.', status: 'pending', appliedOn: hoursFromNow(-30) },
  { id: 'lr5', teacherId: 't4', type: 'Sick Leave', fromDate: dateOnlyOffset(-9), toDate: dateOnlyOffset(-8), reason: 'Dental procedure.', status: 'rejected', appliedOn: hoursFromNow(-24 * 11), reviewedBy: 'Dr. S. K. Rao (Principal)' },
  { id: 'lr6', teacherId: 't6', type: 'Compensatory Off', fromDate: dateOnlyOffset(7), toDate: dateOnlyOffset(7), reason: 'Worked on Saturday for the science workshop.', status: 'pending', appliedOn: hoursFromNow(-14) },
];

/* -------------------------------------------------------------------------- */
/*  Assignments                                                               */
/* -------------------------------------------------------------------------- */

const assignments: Assignment[] = [];

function mkGrade(marks: number, feedback: string, gradedBy: string, daysAgo: number): AssignmentGrade {
  return { marksObtained: marks, feedback, gradedAt: hoursFromNow(-24 * daysAgo), gradedBy };
}

// Aarav's assignments
assignments.push(
  {
    id: 'a1', title: 'Singly Linked List in Python', courseId: 'c1', teacherId: 't1', studentId: 's1', className: 'Class 11 - Science',
    description: 'Implement a singly linked list in Python with functions for insertion, deletion and traversal.',
    instructions: [
      'Create a Node class with data and next attributes.',
      'Implement insert_at_head, insert_at_tail, delete_by_value and display methods.',
      'Add a function to reverse the linked list iteratively.',
      'Include at least three test cases in a main block.',
      'Submit a single .py file named linked_list_<yourname>.py.',
    ],
    dueDate: hoursFromNow(56), maxMarks: 20, fileTypes: ['.py'], maxFileSizeMb: 10, timeLimitMinutes: 90, status: 'pending', createdAt: hoursFromNow(-50),
  },
  {
    id: 'a2', title: 'Physics Numerical Set 3', courseId: 'c2', teacherId: 't2', studentId: 's1', className: 'Class 11 - Science',
    description: 'Solve the numerical problems on laws of motion and friction from the worksheet shared in class.',
    instructions: ['Attempt all 12 questions.', 'Show formula, substitution and units for each step.', 'Upload a single merged PDF.', 'Handwritten neat solutions are accepted if scanned clearly.'],
    dueDate: hoursFromNow(104), maxMarks: 25, fileTypes: ['.pdf'], maxFileSizeMb: 10, timeLimitMinutes: 75, status: 'pending', createdAt: hoursFromNow(-30),
  },
  {
    id: 'a3', title: 'English Essay — My Vision India', courseId: 'c5', teacherId: 't5', studentId: 's1', className: 'Class 11 - Science',
    description: 'Write a 400–450 word essay on “My Vision for India @ 2047”, highlighting education, innovation and inclusive growth.',
    instructions: ['Word limit: 400–450 words.', 'Use at least three well-developed paragraphs.', 'Include a clear introduction and conclusion.', 'Submit as PDF or DOCX.', 'Plagiarised work will not be accepted.'],
    dueDate: hoursFromNow(152), maxMarks: 20, fileTypes: ['.pdf', '.docx'], maxFileSizeMb: 10, timeLimitMinutes: 60, status: 'pending', createdAt: hoursFromNow(-26),
  },
  {
    id: 'a4', title: 'Mathematics Worksheet 5', courseId: 'c3', teacherId: 't3', studentId: 's1', className: 'Class 11 - Science',
    description: 'Practice worksheet on trigonometric identities and equations.',
    instructions: ['Solve all questions in Part A and any 5 in Part B.', 'Mention the identity used beside each step.', 'Upload a clear PDF scan.'],
    dueDate: hoursFromNow(74), maxMarks: 15, fileTypes: ['.pdf'], maxFileSizeMb: 10, timeLimitMinutes: 45, status: 'pending', createdAt: hoursFromNow(-22),
  },
  {
    id: 'a5', title: 'Arrays & Strings Coding Practice', courseId: 'c1', teacherId: 't1', studentId: 's1', className: 'Class 11 - Science',
    description: 'Submit your solutions to the five array and string problems discussed in Module 2.',
    instructions: ['One function per problem.', 'Add comments explaining time complexity.'],
    dueDate: hoursFromNow(28), maxMarks: 20, fileTypes: ['.py', '.pdf'], maxFileSizeMb: 10, timeLimitMinutes: 60, status: 'submitted',
    createdAt: hoursFromNow(-90), submittedAt: hoursFromNow(-26),
    submission: { id: 'sub-a5', fileName: 'arrays_strings_aarav.py', sizeKb: 14, note: 'All five problems completed with complexity comments.', submittedAt: hoursFromNow(-26), late: false },
  },
  {
    id: 'a6', title: 'Periodic Table & Periodicity Quiz', courseId: 'c4', teacherId: 't4', studentId: 's1', className: 'Class 11 - Science',
    description: 'Short online-style assignment on periodic trends and anomalous behaviour.',
    instructions: ['Answer all 15 questions.', 'Upload a single PDF with question numbers clearly marked.'],
    dueDate: hoursFromNow(20), maxMarks: 15, fileTypes: ['.pdf'], maxFileSizeMb: 10, timeLimitMinutes: 30, status: 'submitted',
    createdAt: hoursFromNow(-70), submittedAt: hoursFromNow(-44),
    submission: { id: 'sub-a6', fileName: 'periodic_quiz_aarav.pdf', sizeKb: 486, note: 'Completed all questions.', submittedAt: hoursFromNow(-44), late: false },
  },
  {
    id: 'a7', title: 'Trigonometric Identities Quiz', courseId: 'c3', teacherId: 't3', studentId: 's1', className: 'Class 11 - Science',
    description: 'Class quiz on fundamental trigonometric identities.',
    instructions: ['Attempt all questions.', 'Time limit: 30 minutes.'],
    dueDate: hoursFromNow(-96), maxMarks: 25, fileTypes: ['.pdf'], maxFileSizeMb: 10, timeLimitMinutes: 30, status: 'graded',
    createdAt: hoursFromNow(-170), submittedAt: hoursFromNow(-120),
    submission: { id: 'sub-a7', fileName: 'trig_quiz_aarav.pdf', sizeKb: 322, note: '', submittedAt: hoursFromNow(-120), late: false },
    grade: mkGrade(22, 'Excellent work! Every identity was applied correctly. Watch the sign while expanding cos(π + θ).', 't3', 3),
  },
  {
    id: 'a8', title: 'The Portrait of a Lady — Character Sketch', courseId: 'c5', teacherId: 't5', studentId: 's1', className: 'Class 11 - Science',
    description: 'Write a character sketch of the narrator’s grandmother in 250–300 words.',
    instructions: ['Use textual evidence from the chapter.', 'Cover her appearance, daily routine and values.'],
    dueDate: hoursFromNow(-144), maxMarks: 20, fileTypes: ['.pdf', '.docx'], maxFileSizeMb: 10, timeLimitMinutes: 45, status: 'graded',
    createdAt: hoursFromNow(-200), submittedAt: hoursFromNow(-168),
    submission: { id: 'sub-a8', fileName: 'grandmother_character_sketch.docx', sizeKb: 38, note: '', submittedAt: hoursFromNow(-168), late: false },
    grade: mkGrade(18, 'Beautifully written. Your description of the village phase is vivid — add one more textual reference to the city phase next time.', 't5', 5),
  },
  {
    id: 'a9', title: 'Kinematics Lab Record', courseId: 'c2', teacherId: 't2', studentId: 's1', className: 'Class 11 - Science',
    description: 'Submit the complete lab record for the velocity-time graph experiment.',
    instructions: ['Include aim, apparatus, observations, graph and conclusion.', 'Upload a single PDF.'],
    dueDate: hoursFromNow(-53), maxMarks: 20, fileTypes: ['.pdf'], maxFileSizeMb: 10, timeLimitMinutes: 60, status: 'overdue',
    createdAt: hoursFromNow(-190),
  },
);

// Class copies for Dr. Mehta's grading queue (Data Structures)
const dsCopyStatuses: Array<Assignment['status']> = ['submitted', 'submitted', 'submitted', 'graded', 'pending'];
otherScience.slice(0, 5).forEach((studentId, i) => {
  const student = students.find((s) => s.id === studentId)!;
  const status = dsCopyStatuses[i];
  assignments.push({
    id: `a1-${studentId}`, title: 'Singly Linked List in Python', courseId: 'c1', teacherId: 't1', studentId, className: student.classSection,
    description: 'Implement a singly linked list in Python with functions for insertion, deletion and traversal.',
    instructions: ['Create a Node class with data and next attributes.', 'Implement insert_at_head, insert_at_tail, delete_by_value and display methods.', 'Add a function to reverse the linked list iteratively.'],
    dueDate: hoursFromNow(56), maxMarks: 20, fileTypes: ['.py'], maxFileSizeMb: 10, timeLimitMinutes: 90, status,
    createdAt: hoursFromNow(-50),
    submittedAt: status === 'submitted' || status === 'graded' ? hoursFromNow(-(10 + i * 8)) : undefined,
    submission: status === 'submitted' || status === 'graded'
      ? { id: `sub-a1-${studentId}`, fileName: `linked_list_${student.name.split(' ')[0].toLowerCase()}.py`, sizeKb: 16 + i * 3, note: 'Submitted for evaluation.', submittedAt: hoursFromNow(-(10 + i * 8)), late: false }
      : undefined,
    grade: status === 'graded' ? mkGrade(17, 'Very good implementation. Handle the empty-list case in delete_by_value explicitly.', 't1', 2) : undefined,
  });
});

// Web Development copies for B.Sc students
bscIds.forEach((studentId, i) => {
  const student = students.find((s) => s.id === studentId)!;
  const submitted = i !== 2;
  assignments.push({
    id: `wd-${studentId}`, title: 'Responsive Portfolio Page', courseId: 'c6', teacherId: 't1', studentId, className: student.classSection,
    description: 'Build a responsive personal portfolio using semantic HTML, Flexbox and CSS Grid.',
    instructions: ['Use semantic HTML5 landmarks.', 'Must be responsive at 360px, 768px and 1280px.', 'Submit a zipped project folder or a PDF with screenshots and code links.'],
    dueDate: hoursFromNow(80), maxMarks: 30, fileTypes: ['.zip', '.pdf'], maxFileSizeMb: 20, timeLimitMinutes: 120,
    status: submitted ? 'submitted' : 'pending', createdAt: hoursFromNow(-60),
    submittedAt: submitted ? hoursFromNow(-(6 + i * 5)) : undefined,
    submission: submitted ? { id: `sub-wd-${studentId}`, fileName: `portfolio_${student.name.split(' ')[0].toLowerCase()}.zip`, sizeKb: 2450 + i * 300, note: 'Portfolio with live deployment link in README.', submittedAt: hoursFromNow(-(6 + i * 5)), late: false } : undefined,
  });
});

/* -------------------------------------------------------------------------- */
/*  Discussions                                                               */
/* -------------------------------------------------------------------------- */

courses.slice(8).forEach((course) => {
  course.enrolledStudentIds.forEach((studentId, index) => {
    const id = `as-${course.id}-${studentId}`;
    const statuses: Assignment['status'][] = ['pending', 'submitted', 'graded', 'overdue'];
    const status = statuses[index % statuses.length];
    const turnedIn = status === 'submitted' || status === 'graded';
    const submittedAt = turnedIn ? isoDateOffset(-2) : undefined;
    assignments.push({
      id, title: course.title + ' · Practice worksheet', courseId: course.id, studentId,
      teacherId: course.teacherId, className: course.className,
      description: 'Complete the examples from the foundations unit and show your working.',
      instructions: ['Label each answer.', 'Upload your completed worksheet as a PDF.'],
      status, dueDate: isoDateOffset(status === 'overdue' ? -3 : status === 'pending' ? 5 : -1),
      maxMarks: 20, fileTypes: ['.pdf'], maxFileSizeMb: 8, timeLimitMinutes: 45, createdAt: isoDateOffset(-8),
      submittedAt,
      submission: submittedAt ? { id: `sub-${id}`, fileName: 'worksheet.pdf', sizeKb: 180, note: '', submittedAt, late: false } : undefined,
      grade: status === 'graded' ? mkGrade(17, 'Good work. Check the final example again.', course.teacherId, 1) : undefined,
    });
  });
});

const discussions: DiscussionPost[] = [
  {
    id: 'dp1', courseId: 'c1', authorId: 's2', authorName: 'Ananya Iyer', authorRole: 'student', authorColor: 'rose',
    content: 'Can someone explain why the slow and fast pointer approach finds the middle of a linked list in one pass? I understand the code but not the intuition.',
    createdAt: hoursFromNow(-7), likes: ['s1', 's3'], replies: [
      { id: 'dpr1', authorId: 't1', authorName: 'Dr. Rohan Mehta', authorColor: 'indigo', content: 'Great question, Ananya! The fast pointer moves twice as far as the slow pointer in the same time. So when fast reaches the end (n steps), slow has covered n/2 steps — exactly the middle. Try tracing it on a list of 5 nodes.', createdAt: hoursFromNow(-6) },
      { id: 'dpr2', authorId: 's4', authorName: 'Diya Nair', authorColor: 'sky', content: 'Tracing it on paper helped me! For 5 nodes the pointers move: (1,1) → (2,3) → (3,5). Slow is at node 3, the middle. ', createdAt: hoursFromNow(-5) },
    ],
  },
  {
    id: 'dp2', courseId: 'c1', authorId: 's3', authorName: 'Vivaan Patel', authorRole: 'student', authorColor: 'amber',
    content: 'Sharing a trick for reversing a linked list: draw prev, curr and next as three boxes before writing any code. It makes the pointer rewiring much less confusing.',
    createdAt: hoursFromNow(-26), likes: ['s1'], replies: [],
  },
  {
    id: 'dp3', courseId: 'c1', authorId: 't1', authorName: 'Dr. Rohan Mehta', authorRole: 'teacher', authorColor: 'indigo',
    content: 'Reminder: tomorrow’s lab will be a hands-on session on linked list operations. Please bring your laptops with Python 3.10+ installed and attempt the warm-up problem in Module 3 before class.',
    createdAt: hoursFromNow(-48), likes: ['s1', 's2', 's4'], replies: [],
  },
  {
    id: 'dp4', courseId: 'c2', authorId: 's4', authorName: 'Diya Nair', authorRole: 'student', authorColor: 'sky',
    content: 'For projectile motion, do we always split the initial velocity into horizontal and vertical components?',
    createdAt: hoursFromNow(-12), likes: [], replies: [
      { id: 'dpr3', authorId: 't2', authorName: 'Ms. S. Iyer', authorColor: 'sky', content: 'Yes! Resolve u into u cos θ horizontally and u sin θ vertically. After that, treat the two directions independently.', createdAt: hoursFromNow(-10) },
    ],
  },
  {
    id: 'dp5', courseId: 'c3', authorId: 's5', authorName: 'Aditya Verma', authorRole: 'student', authorColor: 'emerald',
    content: 'Is there a shortcut for remembering the signs of trigonometric ratios in all four quadrants?',
    createdAt: hoursFromNow(-15), likes: ['s1'], replies: [],
  },
  {
    id: 'dp6', courseId: 'c5', authorId: 's6', authorName: 'Ishita Singh', authorRole: 'student', authorColor: 'violet',
    content: 'Loved the ending of “The Portrait of a Lady”. The detail about the sparrows was so moving.',
    createdAt: hoursFromNow(-40), likes: ['s1', 's2'], replies: [],
  },
];

/* -------------------------------------------------------------------------- */
/*  Activity feed                                                             */
/* -------------------------------------------------------------------------- */

const activities: ActivityLog[] = [
  { id: 'act-s1', type: 'submission', title: 'Assignment submitted', description: 'Aarav Sharma submitted “Arrays & Strings Coding Practice” for Data Structures.', timestamp: hoursFromNow(-26), userId: 's1', userName: 'Aarav Sharma', role: 'student' },
  { id: 'act-s2', type: 'grade', title: 'Assignment graded', description: 'Ms. P. Desai graded “The Portrait of a Lady — Character Sketch” — 18/20.', timestamp: hoursFromNow(-24 * 5), userId: 's1', userName: 'Aarav Sharma', role: 'student' },
  { id: 'act-s3', type: 'announcement', title: 'New notice published', description: 'Mid-Term Examination Time Table Released by the Controller of Examinations.', timestamp: hoursFromNow(-4), userId: 's1', userName: 'Aarav Sharma', role: 'system' },
  { id: 'act-s4', type: 'lesson', title: 'Lesson completed', description: 'Aarav Sharma completed “2.3 Practice Questions” in Data Structures.', timestamp: hoursFromNow(-28), userId: 's1', userName: 'Aarav Sharma', role: 'student' },
  { id: 'act-s5', type: 'submission', title: 'New submission to grade', description: 'Ananya Iyer submitted “Singly Linked List in Python” for Data Structures.', timestamp: hoursFromNow(-10), userId: 's2', userName: 'Ananya Iyer', role: 'student' },
  { id: 'act-a1', type: 'payment', title: 'Fee payment received', description: '₹30,000 received from Aarav Sharma towards Tuition Fee — Term 2 (UPI).', timestamp: hoursFromNow(-18), role: 'system' },
  { id: 'act-a2', type: 'student', title: 'Student record updated', description: 'Admin updated the guardian contact for Ishita Singh (Class 11 - Science).', timestamp: hoursFromNow(-22), role: 'admin' },
  { id: 'act-a3', type: 'course', title: 'Course content updated', description: 'Dr. Rohan Mehta added Linked Lists — Notes to Data Structures.', timestamp: hoursFromNow(-34), role: 'teacher' },
  { id: 'act-a4', type: 'announcement', title: 'Notice published', description: 'Term 2 Fee Payment Window Open was published to parents.', timestamp: hoursFromNow(-19), role: 'admin' },
  { id: 'act-a5', type: 'leave', title: 'Leave request approved', description: 'Sick leave for Dr. Rohan Mehta was approved by the Principal.', timestamp: hoursFromNow(-24 * 23), role: 'admin' },
  { id: 'act-a6', type: 'exam', title: 'Exam schedule published', description: 'Mid-Term Examination schedule added for Classes 11 and 12.', timestamp: hoursFromNow(-44), role: 'admin' },
  { id: 'act-a7', type: 'submission', title: 'New submission to grade', description: 'Vivaan Patel submitted “Singly Linked List in Python” for Data Structures.', timestamp: hoursFromNow(-18), userId: 's3', userName: 'Vivaan Patel', role: 'student' },
  { id: 'act-a8', type: 'library', title: 'Book issued', description: 'Concepts of Physics — Vol. 1 issued to Aarav Sharma.', timestamp: hoursFromNow(-72), role: 'system' },
];

/* -------------------------------------------------------------------------- */
/*  Database bootstrap                                                        */
/* -------------------------------------------------------------------------- */

/* -------------------------------------------------------------------------- */
/*  Sign-in credentials (simulated auth)                                      */
/* -------------------------------------------------------------------------- */

/**
 * Build credentials for a set of students/teachers.
 * All seed credentials have distinct salts. New or reset credentials are
 * hashed by the browser when the user runs the corresponding operation.
 */
function buildSeedCredentials(
  studentList: Student[],
  teacherList: Teacher[],
  now = new Date().toISOString(),
): Record<string, AuthCredential> {
  const hashes: Record<string, string> = seedHashes;
  const credentials: Record<string, AuthCredential> = {};
  const adminEmail = 'admin@sahilms.edu.in';
  credentials[credentialKey('admin', 'admin-1')] = {
    role: 'admin', linkedId: 'admin-1', identifier: adminEmail, email: adminEmail, name: 'Dr. S. K. Rao',
    passwordHash: hashes['admin-1'], isDefaultPassword: false, createdAt: now, updatedAt: now,
  };
  const primaryTeacher = teacherList.find((teacher) => teacher.id === 't1');
  if (primaryTeacher) {
    credentials[credentialKey('teacher', primaryTeacher.id)] = {
      role: 'teacher', linkedId: primaryTeacher.id, identifier: primaryTeacher.email, email: primaryTeacher.email,
      name: primaryTeacher.name, passwordHash: hashes.t1, isDefaultPassword: false, createdAt: now, updatedAt: now,
    };
  }
  studentList.forEach((student) => {
    credentials[credentialKey('student', student.id)] = {
      role: 'student', linkedId: student.id, identifier: student.rollNo, email: student.email, name: student.name,
      passwordHash: hashes[student.id], isDefaultPassword: student.id !== 's1', createdAt: now, updatedAt: now,
    };
  });
  return credentials;
}

export function createSeedDatabase(version: number): MockDatabase {
  const seedStudents = structuredClone(students);
  const seedTeachers = structuredClone(teachers);
  return {
    version,
    students: seedStudents,
    teachers: seedTeachers,
    courses: structuredClone(courses),
    timetable: structuredClone(timetable),
    enrollments: structuredClone(enrollments),
    assignments: structuredClone(assignments),
    feeInvoices: structuredClone(feeInvoices),
    payments: structuredClone(payments),
    feeStructures: structuredClone(feeStructures),
    expenses: structuredClone(expenses),
    attendance: structuredClone(attendance),
    exams: structuredClone(exams),
    examResults: structuredClone(examResults),
    notices: structuredClone(notices),
    events: structuredClone(events),
    books: structuredClone(books),
    borrows: structuredClone(borrows),
    busRoutes: structuredClone(busRoutes),
    transportAllocations: structuredClone(transportAllocations),
    hostelBlocks: structuredClone(hostelBlocks),
    hostelAllocations: structuredClone(hostelAllocations),
    leaveRequests: structuredClone(leaveRequests),
    activities: structuredClone(activities),
    discussions: structuredClone(discussions),
    readNotices: {},
    credentials: buildSeedCredentials(seedStudents, seedTeachers),
  };
}

export { addActivity, hoursFromNow, dateOnlyOffset };
