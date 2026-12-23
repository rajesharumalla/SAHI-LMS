/**
 * Fee service — invoices, payments, receipts, structures and expenses.
 * Future Supabase replacement: tables `fee_invoices`, `payments`, `fee_structures`,
 * `expenses` + an edge function for payment gateway webhooks.
 */
import type { Expense, FeeInvoice, FeeStructure, InvoiceStatus, Payment, PaymentMethod, Student } from '../types';
import { formatDate, formatINR } from '../lib/utils';
import { addActivity, getDb, persistDb } from './mockDb';
import { ServiceError, assert, simulate, uid } from './api';

export interface InvoiceWithStudent extends FeeInvoice {
  studentName: string;
  rollNo: string;
  classSection: string;
  studentAvatarColor: string;
}

export interface PaymentWithStudent extends Payment {
  studentName: string;
  rollNo: string;
  classSection: string;
  studentAvatarColor: string;
  invoiceTitle: string;
  guardianName: string;
}

export interface FeeSummary {
  collected: number;
  outstanding: number;
  totalBilled: number;
  paidInvoices: number;
  unpaidInvoices: number;
  overdueInvoices: number;
  collectionRate: number;
}

export interface StudentFeeData {
  invoices: FeeInvoice[];
  payments: Payment[];
  summary: {
    total: number; paid: number; due: number; status: Student['feeStatus'];
    nextDueDate: string | null; nextDueAmount: number;
  };
}

export interface PayResult {
  payment: PaymentWithStudent;
  invoice: FeeInvoice;
  student: Student;
}

function enrichInvoice(inv: FeeInvoice): InvoiceWithStudent {
  const student = getDb().students.find((s) => s.id === inv.studentId);
  return {
    ...inv,
    studentName: student?.name ?? 'Unknown student',
    rollNo: student?.rollNo ?? '—',
    classSection: student?.classSection ?? '—',
    studentAvatarColor: student?.avatarColor ?? 'indigo',
  };
}

function enrichPayment(pay: Payment): PaymentWithStudent {
  const db = getDb();
  const student = db.students.find((s) => s.id === pay.studentId);
  const invoice = db.feeInvoices.find((i) => i.id === pay.invoiceId);
  return {
    ...pay,
    studentName: student?.name ?? 'Unknown student',
    rollNo: student?.rollNo ?? '—',
    classSection: student?.classSection ?? '—',
    studentAvatarColor: student?.avatarColor ?? 'indigo',
    invoiceTitle: invoice?.title ?? 'Fee payment',
    guardianName: student?.guardian.name ?? '—',
  };
}

export async function listInvoices(query: { studentId?: string; status?: InvoiceStatus | ''; search?: string } = {}): Promise<InvoiceWithStudent[]> {
  return simulate(() => {
    const needle = (query.search ?? '').trim().toLowerCase();
    const statusWeight: Record<string, number> = { overdue: 0, due: 1, partial: 2, paid: 3 };
    return getDb().feeInvoices
      .filter((inv) => !query.studentId || inv.studentId === query.studentId)
      .map(enrichInvoice)
      .filter((inv) => (!query.status || inv.status === query.status)
        && (!needle || inv.studentName.toLowerCase().includes(needle) || inv.rollNo.toLowerCase().includes(needle) || inv.title.toLowerCase().includes(needle)))
      .sort((a, b) => statusWeight[a.status] - statusWeight[b.status] || a.dueDate.localeCompare(b.dueDate));
  });
}

export async function listPayments(query: { studentId?: string; search?: string } = {}): Promise<PaymentWithStudent[]> {
  return simulate(() => {
    const needle = (query.search ?? '').trim().toLowerCase();
    return getDb().payments
      .filter((p) => !query.studentId || p.studentId === query.studentId)
      .map(enrichPayment)
      .filter((p) => !needle || p.studentName.toLowerCase().includes(needle) || p.receiptNo.toLowerCase().includes(needle) || p.txnId.toLowerCase().includes(needle))
      .sort((a, b) => +new Date(b.date) - +new Date(a.date));
  });
}

export async function getPaymentById(paymentId: string): Promise<PaymentWithStudent> {
  return simulate(() => {
    const payment = getDb().payments.find((p) => p.id === paymentId);
    if (!payment) throw new ServiceError('Payment record not found.');
    return enrichPayment(payment);
  });
}

export async function listFeeStructures(): Promise<FeeStructure[]> {
  return simulate(() => getDb().feeStructures);
}

export async function listExpenses(): Promise<Expense[]> {
  return simulate(() => [...getDb().expenses].sort((a, b) => b.date.localeCompare(a.date)));
}

export async function createExpense(input: Omit<Expense, 'id'>): Promise<Expense> {
  return simulate(() => {
    assert(input.description.trim().length >= 4, 'Expense description is required.');
    assert(input.vendor.trim().length >= 2, 'Vendor / payee is required.');
    assert(Number.isFinite(input.amount) && input.amount > 0, 'Amount must be greater than zero.');
    assert(Boolean(input.date), 'Expense date is required.');
    const db = getDb();
    const expense: Expense = { ...input, id: uid('e'), description: input.description.trim(), vendor: input.vendor.trim() };
    db.expenses.unshift(expense);
    addActivity(db, {
      type: 'payment', title: 'Expense recorded',
      description: `${expense.category} expense of ₹${expense.amount.toLocaleString('en-IN')} added (${expense.vendor}).`,
      timestamp: new Date().toISOString(), role: 'admin',
    });
    persistDb();
    return expense;
  });
}

export async function getFinanceSummary(): Promise<FeeSummary> {
  return simulate(() => {
    const db = getDb();
    const collected = db.payments.reduce((sum, p) => sum + p.amount, 0);
    const totalBilled = db.feeInvoices.reduce((sum, i) => sum + i.amount, 0);
    const outstanding = db.feeInvoices.reduce((sum, i) => sum + invoiceBalance(i), 0);
    return {
      collected, outstanding, totalBilled,
      paidInvoices: db.feeInvoices.filter((i) => i.status === 'paid').length,
      unpaidInvoices: db.feeInvoices.filter((i) => i.status !== 'paid').length,
      overdueInvoices: db.feeInvoices.filter((i) => i.status === 'overdue').length,
      collectionRate: totalBilled ? Math.round((collected / totalBilled) * 100) : 0,
    };
  });
}

export async function getStudentFees(studentId: string): Promise<StudentFeeData> {
  return simulate(() => {
    const db = getDb();
    const student = db.students.find((s) => s.id === studentId);
    if (!student) throw new ServiceError('Student not found.');
    const invoices = db.feeInvoices
      .filter((i) => i.studentId === studentId)
      .sort((a, b) => a.dueDate.localeCompare(b.dueDate));
    const payments = db.payments
      .filter((p) => p.studentId === studentId)
      .sort((a, b) => +new Date(b.date) - +new Date(a.date));
    const total = invoices.reduce((sum, i) => sum + i.amount, 0);
    const paid = invoices.reduce((sum, i) => sum + i.paidAmount, 0);
    const unpaid = invoices.filter((i) => i.paidAmount < i.amount);
    const next = [...unpaid].sort((a, b) => a.dueDate.localeCompare(b.dueDate))[0];
    return {
      invoices, payments,
      summary: {
        total, paid, due: Math.max(0, total - paid),
        status: paid >= total ? 'paid' : paid === 0 ? 'due' : 'partial',
        nextDueDate: next?.dueDate ?? null,
        nextDueAmount: next ? invoiceBalance(next) : 0,
      },
    };
  });
}

export function invoiceBalance(invoice: Pick<FeeInvoice, 'amount' | 'paidAmount'>): number {
  return Math.max(0, Math.round(invoice.amount * 100) - Math.round(invoice.paidAmount * 100)) / 100;
}

/** Record a (mock) payment against an invoice and update all linked totals. */
export async function payInvoice(invoiceId: string, amount: number, method: PaymentMethod): Promise<PayResult> {
  return simulate(() => {
    const db = getDb();
    const invoice = db.feeInvoices.find((i) => i.id === invoiceId);
    if (!invoice) throw new ServiceError('Fee invoice not found.');
    const balance = invoiceBalance(invoice);
    assert(balance > 0, 'This invoice has already been paid in full.');
    assert(Number.isFinite(amount) && amount > 0, 'Enter a valid payment amount.');
    const amountPaise = Math.round(amount * 100);
    assert(amount === amountPaise / 100, 'Enter a payment amount with up to two decimal places.');
    assert(amount <= balance, `Payment cannot exceed the outstanding balance of ₹${balance.toLocaleString('en-IN')}.`);
    assert(['UPI', 'Card', 'Net Banking', 'Cash'].includes(method), 'Please choose a valid payment method.');
    const student = db.students.find((s) => s.id === invoice.studentId);
    if (!student) throw new ServiceError('Student record linked to this invoice was not found.');
    const now = new Date();
    const payment: Payment = {
      id: uid('pay'), receiptNo: `SAH-RCPT-${String(db.payments.length + 1).padStart(5, '0')}`,
      studentId: invoice.studentId, invoiceId, amount, method,
      txnId: `TXN${Math.floor(100000000000 + Math.random() * 899999999999)}`, date: now.toISOString(), status: 'success',
    };
    db.payments.unshift(payment);
    invoice.paidAmount = (Math.round(invoice.paidAmount * 100) + amountPaise) / 100;
    invoice.paidOn = now.toISOString();
    invoice.status = invoice.paidAmount >= invoice.amount ? 'paid' : (new Date(invoice.dueDate) < now ? 'overdue' : 'partial');
    student.paidFee = db.feeInvoices.filter((i) => i.studentId === student.id).reduce((sum, i) => sum + i.paidAmount, 0);
    student.totalFee = db.feeInvoices.filter((i) => i.studentId === student.id).reduce((sum, i) => sum + i.amount, 0);
    student.feeStatus = student.paidFee >= student.totalFee ? 'paid' : student.paidFee === 0 ? 'due' : 'partial';
    addActivity(db, {
      type: 'payment', title: 'Fee payment received',
      description: `₹${amount.toLocaleString('en-IN')} received from ${student.name} towards ${invoice.title} (${method}).`,
      timestamp: now.toISOString(), userId: student.id, userName: student.name, role: 'student',
    });
    persistDb();
    return { payment: enrichPayment(payment), invoice: { ...invoice }, student: { ...student } };
  }, 850);
}

/** Data lines used for the mock PDF receipt download. */
export function receiptLines(payment: PaymentWithStudent): string[] {
  return [
    `Receipt No: ${payment.receiptNo}`,
    `Date: ${formatDate(payment.date)}`,
    `Student: ${payment.studentName} (${payment.rollNo})`,
    `Class: ${payment.classSection}`,
    `Guardian: ${payment.guardianName}`,
    `Towards: ${payment.invoiceTitle}`,
    `Amount Paid: ${formatINR(payment.amount)}`,
    `Payment Method: ${payment.method}`,
    `Transaction ID: ${payment.txnId}`,
    `Status: SUCCESS`,
    '',
    'This is a computer-generated receipt issued by SAHI LMS.',
    'For queries contact accounts@sahilms.edu.in',
  ];
}
