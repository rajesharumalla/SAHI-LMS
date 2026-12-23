/**
 * SAHI LMS service layer — public barrel.
 *
 * Every function here returns a Promise and can be swapped for a Supabase
 * query without changing any page/component. See README for the mapping.
 */
export * as authService from './authService';
export * as dataService from './mockDb';
export * as studentService from './studentService';
export * as teacherService from './teacherService';
export * as courseService from './courseService';
export * as assignmentService from './assignmentService';
export * as feeService from './feeService';
export * as attendanceService from './attendanceService';
export * as examService from './examService';
export * as noticeService from './noticeService';
export * as libraryService from './libraryService';
export * as transportService from './transportService';
export * as hostelService from './hostelService';
export * as dashboardService from './dashboardService';
export * as api from './api';
export { supabase, supabaseConfig, isSupabaseConfigured } from './supabaseClient';
