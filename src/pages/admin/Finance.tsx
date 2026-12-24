import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { motion } from 'framer-motion';
import {
  CalendarClock,
  AlertCircle, ArrowDownRight, ArrowUpRight, Banknote, CalendarDays, CheckCircle2, CreditCard, Download,
  FileSpreadsheet, Landmark, Plus, Receipt, RefreshCw, Search, Send, Smartphone, TrendingDown, TrendingUp,
  Wallet, X,
} from 'lucide-react';
import {
  Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis,
} from 'recharts';
import { useApp } from '../../context/AppContext';
import { useApi } from '../../hooks/useApi';
import { useDocumentTitle } from '../../hooks/useDocumentTitle';
import {
  createExpense, getFinanceSummary, invoiceBalance, listExpenses, listFeeStructures, listInvoices, listPayments, payInvoice,
  receiptLines,
  type FeeSummary, type InvoiceWithStudent, type PaymentWithStudent, type PayResult,
} from '../../services/feeService';
import type { Expense, FeeStructure, InvoiceStatus, PaymentMethod } from '../../types';
import {
  cn, downloadMockPdf, downloadTextFile, formatCompactINR, formatDate, formatDateTime, formatINR, getAcademicYear,
  toISODate,
} from '../../lib/utils';
import { Card } from '../../components/ui/Card';
import { Badge, type BadgeVariant } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { Avatar } from '../../components/ui/Avatar';
import { Field, Input, Select, Textarea } from '../../components/ui/Input';
import { FlowDiagram } from '../../components/ui/FlowDiagram';
import { Modal } from '../../components/ui/Modal';
import { Table, type Column } from '../../components/ui/Table';
import { Tabs } from '../../components/ui/Tabs';
import { StatCard } from '../../components/ui/StatCard';
import { ChartTooltip } from '../../components/ui/ChartTooltip';
import { EmptyState, ErrorState } from '../../components/ui/EmptyState';
import { PageSkeleton } from '../../components/ui/PageSkeleton';
import { PageHeader } from '../../components/ui/PageHeader';
import { tr, dateLocale, useLanguage } from '../../lib/tr';

type TabId = 'overview' | 'structures' | 'invoices' | 'payments' | 'dues' | 'expenses';

const INVOICE_META: Record<InvoiceStatus, { label: string; variant: BadgeVariant }> = {
  paid: { label: 'Paid', variant: 'emerald' },
  partial: { label: 'Partial', variant: 'amber' },
  due: { label: 'Due', variant: 'indigo' },
  overdue: { label: 'Overdue', variant: 'rose' },
};

const METHOD_META: Record<PaymentMethod, { icon: typeof Wallet; hint: string; tile: string }> = {
  UPI: { icon: Smartphone, hint: 'Instant · GPay, PhonePe, Paytm', tile: 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300' },
  Card: { icon: CreditCard, hint: 'Debit / credit cards', tile: 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300' },
  'Net Banking': { icon: Landmark, hint: 'All major Indian banks', tile: 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300' },
  Cash: { icon: Banknote, hint: 'Counter collection at office', tile: 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300' },
};

const EXPENSE_CATEGORIES = ['Salaries', 'Infrastructure', 'Utilities', 'Transport', 'Library', 'Laboratory', 'Events', 'Maintenance', 'Office Supplies', 'Other'];

interface ExpenseForm {
  category: string; description: string; amount: string; date: string; vendor: string; status: Expense['status'];
}

const EMPTY_EXPENSE: ExpenseForm = {
  category: 'Maintenance', description: '', amount: '', date: toISODate(new Date()), vendor: '', status: 'paid',
};

function monthKey(iso: string): string {
  return iso.slice(0, 7);
}

/** Admin → Finance: fee overview, structures, invoices, payments, dues and expenses. */
export default function AdminFinance() {
  const language = useLanguage();
  useDocumentTitle('Finance');
  const { toast, t } = useApp();
  const [tab, setTab] = useState<TabId>('overview');

  // Data
  const summaryApi = useApi<FeeSummary>(() => getFinanceSummary(), []);
  const invoicesApi = useApi(() => listInvoices({}), []);
  const paymentsApi = useApi(() => listPayments({}), []);
  const structuresApi = useApi(() => listFeeStructures(), []);
  const expensesApi = useApi(() => listExpenses(), []);

  const summary = summaryApi.data;
  const invoices = invoicesApi.data ?? [];
  const payments = paymentsApi.data ?? [];
  const structures = structuresApi.data ?? [];
  const expenses = expensesApi.data ?? [];

  const refreshAll = async () => {
    await Promise.all([summaryApi.refetch(), invoicesApi.refetch(), paymentsApi.refetch(), expensesApi.refetch()]);
  };

  // Filters
  const [invoiceSearch, setInvoiceSearch] = useState('');
  const [invoiceStatus, setInvoiceStatus] = useState<InvoiceStatus | ''>('');
  const [invoiceClass, setInvoiceClass] = useState('');
  const [paymentSearch, setPaymentSearch] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod | ''>('');
  const [dueSeverity, setDueSeverity] = useState<'' | 'overdue' | 'partial' | 'due'>('');

  // Pay modal
  const [payTarget, setPayTarget] = useState<InvoiceWithStudent | null>(null);
  const [payAmount, setPayAmount] = useState('');
  const [payMethod, setPayMethod] = useState<PaymentMethod>('UPI');
  const [payError, setPayError] = useState('');
  const [paying, setPaying] = useState(false);
  const [payResult, setPayResult] = useState<PayResult | null>(null);

  // Receipt modal (from payments tab)
  const [receiptTarget, setReceiptTarget] = useState<PaymentWithStudent | null>(null);

  // Expense modal
  const [expenseOpen, setExpenseOpen] = useState(false);
  const [expenseForm, setExpenseForm] = useState<ExpenseForm>(EMPTY_EXPENSE);
  const [expenseErrors, setExpenseErrors] = useState<Partial<Record<keyof ExpenseForm, string>>>({});
  const [expenseError, setExpenseError] = useState('');
  const [savingExpense, setSavingExpense] = useState(false);

  // Reset search when switching tab is not needed, but clear pay state when modal closes
  const closePayModal = () => {
    if (paying) return;
    setPayTarget(null);
    setPayResult(null);
    setPayError('');
  };

  const openPay = (inv: InvoiceWithStudent) => {
    setPayTarget(inv);
    setPayAmount(String(invoiceBalance(inv)));
    setPayMethod('UPI');
    setPayError('');
    setPayResult(null);
  };

  const balanceOf = invoiceBalance;

  const handlePay = async () => {
    if (!payTarget || paying) return;
    const amount = Number(payAmount);
    const balance = balanceOf(payTarget);
    setPayError('');
    if (!payAmount.trim() || !Number.isFinite(amount) || amount <= 0) {
      setPayError(tr('Enter a valid payment amount greater than zero.'));
      return;
    }
    if (amount > balance) {
      setPayError(tr('Payment cannot exceed the outstanding balance of {0}.', formatINR(balance)));
      return;
    }
    setPaying(true);
    try {
      const result = await payInvoice(payTarget.id, amount, payMethod);
      setPayResult(result);
      await refreshAll();
      toast(tr('Payment recorded'), {
        description: tr('{0} received from {1} via {2}. Receipt {3}.', formatINR(result.payment.amount), result.student.name, tr(result.payment.method), result.payment.receiptNo),
        variant: 'success',
      });
    } catch (err) {
      setPayError(err instanceof Error ? err.message : tr('The payment could not be recorded. Please try again.'));
    } finally {
      setPaying(false);
    }
  };

  const downloadReceipt = (payment: PaymentWithStudent) => {
    downloadMockPdf(
      `${payment.receiptNo.toLowerCase()}.pdf`,
      `Fee Receipt: ${payment.receiptNo}`,
      receiptLines(payment),
    );
    toast(tr('Receipt downloaded'), { description: tr('{0} saved as a mock PDF.', payment.receiptNo), variant: 'success' });
  };

  // ----- Derived lists -----
  const classes = useMemo(() => Array.from(new Set(invoices.map((i) => i.classSection))).sort(), [invoices]);

  const filteredInvoices = useMemo(() => {
    const q = invoiceSearch.trim().toLowerCase();
    return invoices.filter((inv) => {
      const matchQ = !q || inv.studentName.toLowerCase().includes(q) || inv.rollNo.toLowerCase().includes(q) || inv.title.toLowerCase().includes(q);
      return matchQ && (!invoiceStatus || inv.status === invoiceStatus) && (!invoiceClass || inv.classSection === invoiceClass);
    });
  }, [invoices, invoiceSearch, invoiceStatus, invoiceClass]);

  const filteredPayments = useMemo(() => {
    const q = paymentSearch.trim().toLowerCase();
    return payments.filter((p) => {
      const matchQ = !q || p.studentName.toLowerCase().includes(q) || p.receiptNo.toLowerCase().includes(q) || p.txnId.toLowerCase().includes(q);
      return matchQ && (!paymentMethod || p.method === paymentMethod);
    });
  }, [payments, paymentSearch, paymentMethod]);

  const dueInvoices = useMemo(() => {
    return invoices
      .filter((inv) => inv.status !== 'paid' && (!dueSeverity || inv.status === dueSeverity))
      .sort((a, b) => a.dueDate.localeCompare(b.dueDate));
  }, [invoices, dueSeverity]);

  const dueTotal = useMemo(() => dueInvoices.reduce((sum, inv) => sum + balanceOf(inv), 0), [dueInvoices]);

  const monthly = useMemo(() => {
    const now = new Date();
    const months: Array<{ key: string; month: string; collected: number; expenses: number }> = [];
    for (let i = 5; i >= 0; i -= 1) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      months.push({ key: `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`, month: d.toLocaleDateString(dateLocale(), { month: 'short' }), collected: 0, expenses: 0 });
    }
    const byKey = new Map(months.map((m) => [m.key, m]));
    payments.forEach((p) => { const m = byKey.get(monthKey(p.date)); if (m) m.collected += p.amount; });
    expenses.forEach((e) => { const m = byKey.get(monthKey(e.date)); if (m) m.expenses += e.amount; });
    return months;
  }, [payments, expenses, language]);

  const totalExpenses = expenses.reduce((s, e) => s + e.amount, 0);
  const pendingExpenses = expenses.filter((e) => e.status === 'pending').reduce((s, e) => s + e.amount, 0);
  const latestMonth = monthly[monthly.length - 1];
  const prevMonth = monthly[monthly.length - 2];
  const collectionDelta = prevMonth && prevMonth.collected > 0 ? Math.round(((latestMonth.collected - prevMonth.collected) / prevMonth.collected) * 100) : 0;

  // ----- Expense form -----
  const openExpense = () => {
    setExpenseForm({ ...EMPTY_EXPENSE, date: toISODate(new Date()) });
    setExpenseErrors({});
    setExpenseError('');
    setExpenseOpen(true);
  };

  const setExpField = <K extends keyof ExpenseForm>(key: K, value: ExpenseForm[K]) => {
    setExpenseForm((prev) => ({ ...prev, [key]: value }));
    if (expenseErrors[key]) setExpenseErrors((prev) => ({ ...prev, [key]: undefined }));
    if (expenseError) setExpenseError('');
  };

  const handleSaveExpense = async (event: FormEvent) => {
    event.preventDefault();
    const errs: Partial<Record<keyof ExpenseForm, string>> = {};
    if (!expenseForm.category) errs.category = tr('Choose a category.');
    if (expenseForm.description.trim().length < 4) errs.description = tr('Describe the expense (at least 4 characters).');
    const amt = Number(expenseForm.amount);
    if (!expenseForm.amount.trim() || !Number.isFinite(amt) || amt <= 0) errs.amount = tr('Enter an amount greater than zero.');
    if (!expenseForm.date) errs.date = tr('Expense date is required.');
    if (expenseForm.vendor.trim().length < 2) errs.vendor = tr('Vendor or payee name is required.');
    setExpenseErrors(errs);
    if (Object.keys(errs).length > 0) {
      setExpenseError(tr('Please fix the highlighted fields before saving.'));
      return;
    }
    setSavingExpense(true);
    setExpenseError('');
    try {
      const created = await createExpense({
        category: expenseForm.category, description: expenseForm.description.trim(), amount: amt,
        date: expenseForm.date, vendor: expenseForm.vendor.trim(), status: expenseForm.status,
      });
      await Promise.all([expensesApi.refetch(), summaryApi.refetch()]);
      toast(tr('Expense recorded'), { description: tr('{0} expense of {1} added ({2}).', created.category, formatINR(created.amount), created.vendor), variant: 'success' });
      setExpenseOpen(false);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'The expense could not be saved. Please try again.';
      setExpenseError(message);
      toast(tr('Could not record expense'), { description: message, variant: 'error' });
    } finally {
      setSavingExpense(false);
    }
  };

  // ----- Exports -----
  const exportInvoicesCsv = () => {
    if (filteredInvoices.length === 0) return;
    const header = ['Invoice ID', 'Student', 'Roll No', 'Class', 'Title', 'Term', 'Amount', 'Paid', 'Balance', 'Due Date', 'Status'];
    const rows = filteredInvoices.map((inv) => [inv.id, inv.studentName, inv.rollNo, inv.classSection, inv.title, inv.term, String(inv.amount), String(inv.paidAmount), String(balanceOf(inv)), inv.dueDate, inv.status]);
    downloadTextFile('sahilms-fee-invoices.csv', [header, ...rows].map((r) => r.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(',')).join('\n'));
    toast(tr('Invoices exported'), { description: tr('{0} invoice{1} saved as CSV.', filteredInvoices.length, filteredInvoices.length === 1 ? '' : 's'), variant: 'success' });
  };

  const exportPaymentsCsv = () => {
    if (filteredPayments.length === 0) return;
    const header = ['Receipt No', 'Student', 'Roll No', 'Class', 'Towards', 'Amount', 'Method', 'Transaction ID', 'Date'];
    const rows = filteredPayments.map((p) => [p.receiptNo, p.studentName, p.rollNo, p.classSection, p.invoiceTitle, String(p.amount), p.method, p.txnId, p.date]);
    downloadTextFile('sahilms-fee-payments.csv', [header, ...rows].map((r) => r.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(',')).join('\n'));
    toast(tr('Payments exported'), { description: tr('{0} transaction{1} saved as CSV.', filteredPayments.length, filteredPayments.length === 1 ? '' : 's'), variant: 'success' });
  };

  const exportDuesCsv = () => {
    if (dueInvoices.length === 0) return;
    const header = ['Student', 'Roll No', 'Class', 'Invoice', 'Term', 'Amount', 'Paid', 'Outstanding', 'Due Date', 'Status'];
    const rows = dueInvoices.map((inv) => [inv.studentName, inv.rollNo, inv.classSection, inv.title, inv.term, String(inv.amount), String(inv.paidAmount), String(balanceOf(inv)), inv.dueDate, inv.status]);
    downloadTextFile('sahilms-fee-dues.csv', [header, ...rows].map((r) => r.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(',')).join('\n'));
    toast(tr('Dues report exported'), { description: tr('{0} outstanding invoice{1} saved as CSV.', dueInvoices.length, dueInvoices.length === 1 ? '' : 's'), variant: 'success' });
  };

  const exportDuesPdf = () => {
    const lines = [
      `Academic Year: ${getAcademicYear()}`,
      `Generated on: ${formatDate(new Date())}`,
      '',
      ...dueInvoices.slice(0, 40).map((inv) => `${inv.rollNo}  ${inv.studentName} (${inv.classSection}) - ${inv.title}: Rs. ${balanceOf(inv).toLocaleString('en-IN')} [${inv.status.toUpperCase()}]`),
      '',
      `Total outstanding: Rs. ${dueTotal.toLocaleString('en-IN')} across ${dueInvoices.length} invoices`,
      'This is a mock report generated by SAHI LMS for demonstration purposes.',
    ];
    downloadMockPdf('sahilms-outstanding-dues-report.pdf', 'Outstanding Fee Dues Report', lines);
    toast(tr('Dues report downloaded'), { description: tr('Mock PDF saved with the current outstanding invoice list.'), variant: 'success' });
  };

  const sendReminder = (inv: InvoiceWithStudent) => {
    toast(tr('Reminder sent'), { description: tr('Fee reminder sent to {0}\'s guardian ({1}) for {2}.', inv.studentName, inv.rollNo, formatINR(balanceOf(inv))), variant: 'info' });
  };

  // ----- Columns -----
  const invoiceColumns: Array<Column<InvoiceWithStudent>> = [
    {
      key: 'student', header: tr('Student'),
      render: (inv) => (
        <div className="flex items-center gap-3">
          <Avatar name={inv.studentName} color={inv.studentAvatarColor} size="sm" />
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold text-slate-900 dark:text-white">{inv.studentName}</p>
            <p className="text-xs text-slate-600 dark:text-slate-300">{inv.rollNo} · {inv.classSection}</p>
          </div>
        </div>
      ),
    },
    {
      key: 'invoice', header: tr('Invoice'),
      render: (inv) => (
        <div>
          <p className="text-sm font-medium text-slate-800 dark:text-slate-100">{inv.title}</p>
          <p className="text-xs text-slate-600 dark:text-slate-300">{tr(inv.term)} · {inv.academicYear}</p>
        </div>
      ),
    },
    { key: 'due', header: tr('Due date'), render: (inv) => <span className="text-xs text-slate-600 dark:text-slate-300">{formatDate(inv.dueDate)}</span> },
    { key: 'amount', header: tr('Amount'), align: 'right', render: (inv) => <span className="text-xs font-semibold tabular-nums text-slate-900 dark:text-white">{formatINR(inv.amount)}</span> },
    { key: 'paid', header: tr('Paid'), align: 'right', render: (inv) => <span className="text-xs font-semibold tabular-nums text-emerald-600 dark:text-emerald-400">{formatINR(inv.paidAmount)}</span> },
    {
      key: 'balance', header: tr('Balance'), align: 'right',
      render: (inv) => {
        const bal = balanceOf(inv);
        return <span className={cn('text-xs font-semibold tabular-nums', bal > 0 ? 'text-rose-600 dark:text-rose-400' : 'text-slate-600 dark:text-slate-300')}>{formatINR(bal)}</span>;
      },
    },
    { key: 'status', header: t('status'), align: 'center', render: (inv) => <Badge variant={INVOICE_META[inv.status].variant} dot>{tr(INVOICE_META[inv.status].label)}</Badge> },
    {
      key: 'actions', header: '', align: 'right',
      render: (inv) => (
        inv.status === 'paid'
          ? <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-600 dark:text-emerald-400"><CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />{' '}{tr('Settled')}</span>
          : <Button size="xs" icon={Wallet} onClick={() => openPay(inv)}>{tr('Collect')}</Button>
      ),
    },
  ];

  const paymentColumns: Array<Column<PaymentWithStudent>> = [
    {
      key: 'receipt', header: tr('Receipt'),
      render: (p) => (
        <div>
          <p className="font-mono text-xs font-semibold text-slate-800 dark:text-slate-100">{p.receiptNo}</p>
          <p className="text-xs text-slate-600 dark:text-slate-300">{formatDateTime(p.date)}</p>
        </div>
      ),
    },
    {
      key: 'student', header: tr('Student'),
      render: (p) => (
        <div className="flex items-center gap-3">
          <Avatar name={p.studentName} color={p.studentAvatarColor} size="sm" />
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold text-slate-900 dark:text-white">{p.studentName}</p>
            <p className="text-xs text-slate-600 dark:text-slate-300">{p.rollNo} · {p.classSection}</p>
          </div>
        </div>
      ),
    },
    { key: 'towards', header: tr('Towards'), render: (p) => <span className="text-xs font-medium text-slate-700 dark:text-slate-200">{p.invoiceTitle}</span> },
    { key: 'method', header: tr('Method'), render: (p) => <Badge variant="slate">{tr(p.method)}</Badge> },
    { key: 'amount', header: tr('Amount'), align: 'right', render: (p) => <span className="text-xs font-semibold tabular-nums text-slate-900 dark:text-white">{formatINR(p.amount)}</span> },
    {
      key: 'actions', header: '', align: 'right',
      render: (p) => (
        <div className="flex items-center justify-end gap-1" onClick={(e) => e.stopPropagation()}>
          <button type="button" title={tr('View receipt')} aria-label={tr('View receipt {0}', p.receiptNo)} onClick={() => setReceiptTarget(p)} className="focus-ring flex h-8 w-8 items-center justify-center rounded-lg text-slate-500 dark:text-slate-400 transition hover:bg-brand-50 hover:text-brand-600 dark:hover:bg-brand-500/15 dark:hover:text-brand-300"><Receipt className="h-4 w-4" aria-hidden="true" /></button>
          <button type="button" title={tr('Download receipt (PDF)')} aria-label={tr('Download receipt {0}', p.receiptNo)} onClick={() => downloadReceipt(p)} className="focus-ring flex h-8 w-8 items-center justify-center rounded-lg text-slate-500 dark:text-slate-400 transition hover:bg-emerald-50 hover:text-emerald-600 dark:hover:bg-emerald-500/15 dark:hover:text-emerald-300"><Download className="h-4 w-4" aria-hidden="true" /></button>
        </div>
      ),
    },
  ];

  const dueColumns: Array<Column<InvoiceWithStudent>> = [
    {
      key: 'student', header: tr('Student'),
      render: (inv) => (
        <div className="flex items-center gap-3">
          <Avatar name={inv.studentName} color={inv.studentAvatarColor} size="sm" />
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold text-slate-900 dark:text-white">{inv.studentName}</p>
            <p className="text-xs text-slate-600 dark:text-slate-300">{inv.rollNo} · {inv.classSection}</p>
          </div>
        </div>
      ),
    },
    { key: 'invoice', header: tr('Invoice'), render: (inv) => <div><p className="text-sm font-medium text-slate-800 dark:text-slate-100">{inv.title}</p><p className="text-xs text-slate-600 dark:text-slate-300">{tr(inv.term)}</p></div> },
    { key: 'due', header: tr('Due date'), render: (inv) => <span className={cn('text-xs font-medium', inv.status === 'overdue' ? 'text-rose-600 dark:text-rose-400' : 'text-slate-600 dark:text-slate-300')}>{formatDate(inv.dueDate)}</span> },
    { key: 'outstanding', header: tr('Outstanding'), align: 'right', render: (inv) => <span className="text-xs font-semibold tabular-nums text-rose-600 dark:text-rose-400">{formatINR(balanceOf(inv))}</span> },
    { key: 'status', header: t('status'), align: 'center', render: (inv) => <Badge variant={INVOICE_META[inv.status].variant} dot>{tr(INVOICE_META[inv.status].label)}</Badge> },
    {
      key: 'actions', header: '', align: 'right',
      render: (inv) => (
        <div className="flex items-center justify-end gap-1.5" onClick={(e) => e.stopPropagation()}>
          <Button size="xs" variant="outline" icon={Send} onClick={() => sendReminder(inv)}>{tr('Remind')}</Button>
          <Button size="xs" icon={Wallet} onClick={() => openPay(inv)}>{tr('Collect')}</Button>
        </div>
      ),
    },
  ];

  const structureColumns: Array<Column<FeeStructure>> = [
    {
      key: 'class', header: tr('Class / programme'),
      render: (s) => <div><p className="text-sm font-semibold text-slate-900 dark:text-white">{s.className}</p><p className="text-xs text-slate-600 dark:text-slate-300">{tr('Academic year {0}', s.academicYear)}</p></div>,
    },
    { key: 'tuition', header: tr('Tuition'), align: 'right', render: (s) => <span className="text-xs font-medium tabular-nums text-slate-700 dark:text-slate-200">{formatINR(s.tuition)}</span> },
    { key: 'lab', header: tr('Lab & exam'), align: 'right', render: (s) => <span className="text-xs font-medium tabular-nums text-slate-700 dark:text-slate-200">{formatINR(s.labAndExam)}</span> },
    { key: 'transport', header: tr('Transport'), align: 'right', render: (s) => <span className="text-xs font-medium tabular-nums text-slate-700 dark:text-slate-200">{formatINR(s.transport)}</span> },
    { key: 'hostel', header: tr('Hostel'), align: 'right', render: (s) => <span className="text-xs font-medium tabular-nums text-slate-700 dark:text-slate-200">{formatINR(s.hostel)}</span> },
    { key: 'total', header: tr('Annual total'), align: 'right', render: (s) => <span className="text-sm font-semibold tabular-nums text-brand-700 dark:text-brand-300">{formatINR(s.total)}</span> },
  ];

  const expenseColumns: Array<Column<Expense>> = [
    {
      key: 'date', header: tr('Date'),
      render: (e) => <span className="text-xs font-medium text-slate-600 dark:text-slate-300">{formatDate(e.date)}</span>,
    },
    {
      key: 'description', header: tr('Expense'),
      render: (e) => (
        <div>
          <p className="text-sm font-semibold text-slate-900 dark:text-white">{e.description}</p>
          <p className="text-xs text-slate-600 dark:text-slate-300">{e.vendor}</p>
        </div>
      ),
    },
    { key: 'category', header: tr('Category'), render: (e) => <Badge variant="violet">{tr(e.category)}</Badge> },
    { key: 'status', header: tr('Status'), align: 'center', render: (e) => <Badge variant={e.status === 'paid' ? 'emerald' : 'amber'} dot>{e.status === 'paid' ? tr('Paid') : tr('Pending')}</Badge> },
    { key: 'amount', header: tr('Amount'), align: 'right', render: (e) => <span className="text-xs font-semibold tabular-nums text-slate-900 dark:text-white">{formatINR(e.amount)}</span> },
  ];

  const loadingOverview = summaryApi.loading && !summary;

  return (
    <div>
      <PageHeader
        title={tr('Finance')}
        description={tr('Track fee collection, invoices, payments, dues and institute expenses in rupees.')}
        actions={
          <>
            <Button variant="outline" size="sm" icon={Plus} onClick={openExpense}>{tr('Record expense')}</Button>
            <Button size="sm" icon={Download} onClick={exportDuesPdf} disabled={invoices.length === 0}>{tr('Dues report (PDF)')}</Button>
          </>
        }
      />

      {/* Quick stats always visible */}
      {summary && (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <StatCard label={tr('Fees collected')} value={summary.collected} icon={Wallet} tone="emerald" formatter={(v) => formatINR(v)} hint={tr('{0}% of {1} billed', summary.collectionRate, formatINR(summary.totalBilled))} trend={{ value: `${summary.paidInvoices}`, label: tr('invoices fully paid') }} />
          <StatCard label={tr('Outstanding dues')} value={summary.outstanding} icon={TrendingDown} tone="rose" formatter={(v) => formatINR(v)} hint={tr('{0} unpaid invoice{1}', summary.unpaidInvoices, summary.unpaidInvoices === 1 ? '' : 's')} trend={{ value: `${summary.overdueInvoices}`, label: tr('overdue, follow up') }} />
          <StatCard label={tr('Total expenses')} value={totalExpenses} icon={FileSpreadsheet} tone="saffron" formatter={(v) => formatINR(v)} hint={expenses.length > 0 ? tr('{0} entries recorded', expenses.length) : tr('No expenses recorded yet')} trend={{ value: formatCompactINR(pendingExpenses), label: tr('pending payout') }} />
          <StatCard label={tr('Net surplus')} value={summary.collected - totalExpenses} icon={TrendingUp} tone={summary.collected - totalExpenses >= 0 ? 'indigo' : 'rose'} formatter={(v) => formatINR(v)} hint={tr('Collections minus recorded expenses')} trend={collectionDelta >= 0 ? { value: `+${collectionDelta}%`, label: tr('vs last month collections') } : { value: `${collectionDelta}%`, label: tr('vs last month collections') }} />
        </div>
      )}

      <Tabs
        className="mt-5" ariaLabel={tr('Finance sections')} active={tab} onChange={(v) => setTab(v as TabId)} variant="pill"
        tabs={[
          { id: 'overview', label: tr('Overview'), icon: TrendingUp },
          { id: 'invoices', label: tr('Invoices'), icon: Receipt, count: invoices.length },
          { id: 'payments', label: tr('Payments'), icon: Wallet, count: payments.length },
          { id: 'dues', label: tr('Due reports'), icon: AlertCircle, count: invoices.filter((i) => i.status !== 'paid').length },
          { id: 'structures', label: tr('Fee structure'), icon: FileSpreadsheet, count: structures.length },
          { id: 'expenses', label: tr('Expenses'), icon: Banknote, count: expenses.length },
        ]}
      />

      {/* -------------------------------- Overview ------------------------------- */}
      {tab === 'overview' && (
        <div role="tabpanel" id="panel-overview" aria-labelledby="tab-overview" className="mt-5 space-y-5">
          {loadingOverview ? (
            <PageSkeleton cards={0} />
          ) : summaryApi.error ? (
            <Card className="p-6"><ErrorState title={tr('Couldn’t load finance data')} message={summaryApi.error} onRetry={summaryApi.refetch} /></Card>
          ) : summary && (
            <>
            <Card className="p-5 sm:p-6">
              <div className="mb-5 flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1">
                <h2 className="text-base font-semibold text-slate-900 dark:text-white">{tr('From invoice to payment')}</h2>
                <p className="text-sm text-slate-600 dark:text-slate-300">{tr('Select a stage to see its invoices.')}</p>
              </div>
              <FlowDiagram
                label={tr('Fee invoice stages')} minColumn={190}
                onSelect={(id) => { setInvoiceStatus(id === 'issued' ? '' : id as InvoiceStatus); setInvoiceSearch(''); setInvoiceClass(''); setTab('invoices'); }}
                nodes={[
                  { id: 'issued', col: 0, row: 1, title: tr('Issued'), meta: formatINR(summary.totalBilled), count: invoices.length, state: 'idle', icon: Receipt },
                  ...([['due', 'Due', 0], ['partial', 'Part paid', 1], ['overdue', 'Overdue', 2]] as const).map(([id, title, row]) => {
                    const rows = invoices.filter((inv) => inv.status === id);
                    return { id, col: 1, row, title: tr(title), meta: tr('{0} to collect', formatINR(rows.reduce((sum, inv) => sum + balanceOf(inv), 0))), count: rows.length, state: id === 'overdue' && rows.length > 0 ? 'alert' as const : 'idle' as const, icon: id === 'due' ? CalendarClock : id === 'partial' ? Wallet : AlertCircle };
                  }),
                  { id: 'paid', col: 2, row: 1, title: tr('Paid'), meta: tr('{0} collected in total', formatINR(summary.collected)), count: summary.paidInvoices, state: 'done' },
                ]}
                edges={(['due', 'partial', 'overdue'] as const).flatMap((id) => {
                  const active = invoices.some((inv) => inv.status === id);
                  return [{ from: 'issued', to: id, active }, { from: id, to: 'paid' }];
                })}
              />
            </Card>
            <div className="grid gap-5 xl:grid-cols-12">
              {/* Collection vs expenses chart */}
              <Card className="p-5 sm:p-6 xl:col-span-8">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <div>
                      <h2 className="text-base font-semibold text-slate-900 dark:text-white">{tr('Collections vs expenses')}</h2>
                      <p className="text-xs text-slate-600 dark:text-slate-300">{tr('Last 6 months · fee receipts compared with operating spends')}</p>
                    </div>
                  </div>
                </div>
                <div className="mt-5 h-[290px] w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={monthly} margin={{ top: 8, right: 8, left: -8, bottom: 0 }} barGap={4} barCategoryGap="24%">
                      <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="var(--chart-grid)" />
                      <XAxis dataKey="month" tickLine={false} axisLine={false} tick={{ fontSize: 12 }} />
                      <YAxis tickLine={false} axisLine={false} tick={{ fontSize: 11 }} tickFormatter={(v: number) => formatCompactINR(v)} width={62} />
                      <Tooltip cursor={{ fill: 'var(--chart-hover)' }} content={<ChartTooltip formatter={(v) => formatINR(Number(v))} />} />
                      <Legend wrapperStyle={{ fontSize: 12, fontWeight: 500 }} iconType="circle" iconSize={8} />
                      <Bar dataKey="collected" name={tr('Fee collections')} fill="var(--chart-accent)" radius={[6, 6, 0, 0]} maxBarSize={28} />
                      <Bar dataKey="expenses" name={tr('Expenses')} fill="var(--chart-neutral)" radius={[6, 6, 0, 0]} maxBarSize={28} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
                {latestMonth && (
                  <p className="mt-3 rounded-xl bg-slate-50 px-4 py-2 text-xs text-slate-600 dark:bg-slate-800/60 dark:text-slate-300">
                    <strong className="text-slate-800 dark:text-slate-100">{latestMonth.month}:</strong>{' '}{tr('{0} collected and {1} spent.', formatINR(latestMonth.collected), formatINR(latestMonth.expenses))}{' '}{collectionDelta >= 0
                      ? <span className="font-semibold text-emerald-700 dark:text-emerald-400">{tr('Collections up {0}% vs the previous month.', collectionDelta)}</span>
                      : <span className="font-semibold text-amber-600 dark:text-amber-400">{tr('Collections down {0}% vs the previous month.', Math.abs(collectionDelta))}</span>}
                  </p>
                )}
              </Card>

              {/* Collection health */}
              <Card className="p-5 sm:p-6 xl:col-span-4">
                <div className="flex items-center gap-3">
                  <div>
                    <h2 className="text-base font-semibold text-slate-900 dark:text-white">{tr('Collection health')}</h2>
                    <p className="text-xs text-slate-600 dark:text-slate-300">{tr('Academic year {0}', getAcademicYear())}</p>
                  </div>
                </div>
                <div className="mt-5 flex items-center gap-5">
                  <div className="relative h-28 w-28 shrink-0">
                    <svg viewBox="0 0 120 120" className="h-full w-full -rotate-90" aria-hidden="true">
                      <circle cx="60" cy="60" r="50" fill="none" stroke="currentColor" strokeWidth="12" className="text-slate-100 dark:text-slate-800" />
                      <motion.circle
                        cx="60" cy="60" r="50" fill="none" stroke="var(--chart-accent)" strokeWidth="12" strokeLinecap="round"
                        strokeDasharray={`${2 * Math.PI * 50}`} initial={{ strokeDashoffset: 2 * Math.PI * 50 }}
                        animate={{ strokeDashoffset: 2 * Math.PI * 50 * (1 - Math.min(100, summary.collectionRate) / 100) }}
                        transition={{ duration: 0.9, ease: 'easeOut' }}
                      />
                    </svg>
                    <div className="absolute inset-0 flex flex-col items-center justify-center">
                      <span className="font-display text-xl font-semibold leading-none text-slate-900 dark:text-white">{summary.collectionRate}%</span>
                      <span className="mt-0.5 text-xs font-medium text-slate-500 dark:text-slate-300">{tr('collected')}</span>
                    </div>
                  </div>
                  <dl className="min-w-0 flex-1 space-y-2">
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <dt className="inline-flex items-center gap-1.5 text-slate-500 dark:text-slate-300"><span className="h-2 w-2 rounded-full bg-brand-500" aria-hidden="true" />{' '}{tr('Collected')}</dt>
                      <dd className="font-semibold tabular-nums text-slate-900 dark:text-white">{formatCompactINR(summary.collected)}</dd>
                    </div>
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <dt className="inline-flex items-center gap-1.5 text-slate-500 dark:text-slate-300"><span className="h-2 w-2 rounded-full bg-rose-500" aria-hidden="true" />{' '}{tr('Outstanding')}</dt>
                      <dd className="font-semibold tabular-nums text-slate-900 dark:text-white">{formatCompactINR(summary.outstanding)}</dd>
                    </div>
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <dt className="inline-flex items-center gap-1.5 text-slate-500 dark:text-slate-300"><span className="h-2 w-2 rounded-full bg-slate-300" aria-hidden="true" />{' '}{tr('Total billed')}</dt>
                      <dd className="font-semibold tabular-nums text-slate-900 dark:text-white">{formatCompactINR(summary.totalBilled)}</dd>
                    </div>
                  </dl>
                </div>
                <div className="mt-5 grid grid-cols-3 gap-2 text-center">
                  <div className="rounded-xl bg-emerald-50 px-2 py-2 dark:bg-emerald-500/10">
                    <p className="font-display text-lg font-semibold leading-none text-emerald-700 dark:text-emerald-300">{summary.paidInvoices}</p>
                    <p className="mt-1 text-xs font-semibold text-emerald-700 dark:text-emerald-200">{tr('Paid')}</p>
                  </div>
                  <div className="rounded-xl bg-amber-50 px-2 py-2 dark:bg-amber-500/10">
                    <p className="font-display text-lg font-semibold leading-none text-amber-700 dark:text-amber-300">{summary.unpaidInvoices}</p>
                    <p className="mt-1 text-xs font-semibold text-amber-800 dark:text-amber-200">{tr('Unpaid')}</p>
                  </div>
                  <div className="rounded-xl bg-rose-50 px-2 py-2 dark:bg-rose-500/10">
                    <p className="font-display text-lg font-semibold leading-none text-rose-700 dark:text-rose-300">{summary.overdueInvoices}</p>
                    <p className="mt-1 text-xs font-semibold text-rose-700 dark:text-rose-200">{tr('Overdue')}</p>
                  </div>
                </div>
                <div className="mt-4 flex flex-wrap gap-2">
                  <Button size="sm" variant="outline" icon={AlertCircle} onClick={() => setTab('dues')} className="flex-1">{tr('View dues')}</Button>
                  <Button size="sm" icon={Plus} onClick={openExpense} className="flex-1">{tr('Add expense')}</Button>
                </div>
              </Card>

              {/* Recent payments */}
              <Card className="overflow-hidden xl:col-span-7">
                <div className="flex items-center justify-between gap-3 border-b border-slate-100 px-5 py-4 dark:border-slate-800 sm:px-6">
                  <div className="flex items-center gap-3">
                    <div>
                      <h2 className="text-base font-semibold text-slate-900 dark:text-white">{tr('Recent payments')}</h2>
                      <p className="text-xs text-slate-600 dark:text-slate-300">{tr('Latest fee receipts across all classes')}</p>
                    </div>
                  </div>
                  <Button size="xs" variant="ghost" iconRight={ArrowUpRight} onClick={() => setTab('payments')}>{tr('View all')}</Button>
                </div>
                {payments.length === 0 ? (
                  <EmptyState compact icon={Wallet} title={tr('No payments yet')} description={tr('Fee payments recorded by students or at the counter will show up here.')} />
                ) : (
                  <ul className="divide-y divide-slate-100 dark:divide-slate-800">
                    {payments.slice(0, 6).map((p, i) => (
                      <motion.li key={p.id} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.25, delay: i * 0.04 }} className="flex items-center gap-3 px-5 py-3 sm:px-6">
                        <Avatar name={p.studentName} color={p.studentAvatarColor} size="sm" />
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-sm font-semibold text-slate-900 dark:text-white">{p.studentName}</p>
                          <p className="break-words text-xs text-slate-500 dark:text-slate-300">{p.invoiceTitle} · {tr(p.method)} · {formatDate(p.date)}</p>
                        </div>
                        <div className="shrink-0 text-right">
                          <p className="inline-flex items-center gap-0.5 text-sm font-semibold tabular-nums text-emerald-700 dark:text-emerald-400"><ArrowDownRight className="h-3.5 w-3.5" aria-hidden="true" />{formatINR(p.amount)}</p>
                          <p className="font-mono text-xs text-slate-600 dark:text-slate-300">{p.receiptNo}</p>
                        </div>
                      </motion.li>
                    ))}
                  </ul>
                )}
              </Card>

              {/* Top dues */}
              <Card className="overflow-hidden xl:col-span-5">
                <div className="flex items-center justify-between gap-3 border-b border-slate-100 px-5 py-4 dark:border-slate-800">
                  <div className="flex items-center gap-3">
                    <div>
                      <h2 className="text-base font-semibold text-slate-900 dark:text-white">{tr('Priority follow-ups')}</h2>
                      <p className="text-xs text-slate-600 dark:text-slate-300">{tr('Largest outstanding balances first')}</p>
                    </div>
                  </div>
                </div>
                {(() => {
                  const top = invoices.filter((i) => i.status !== 'paid').sort((a, b) => balanceOf(b) - balanceOf(a)).slice(0, 5);
                  if (top.length === 0) return <EmptyState compact icon={CheckCircle2} title={tr('All fees collected')} description={tr('No outstanding invoices right now.')} />;
                  return (
                    <ul className="divide-y divide-slate-100 dark:divide-slate-800">
                      {top.map((inv) => (
                        <li key={inv.id} className="flex items-center gap-3 px-5 py-3">
                          <Avatar name={inv.studentName} color={inv.studentAvatarColor} size="sm" />
                          <div className="min-w-0 flex-1">
                            <p className="truncate text-sm font-semibold text-slate-900 dark:text-white">{inv.studentName}</p>
                            <p className="break-words text-xs text-slate-500 dark:text-slate-300">{tr('{0} · due {1}', inv.title, formatDate(inv.dueDate))}</p>
                          </div>
                          <div className="shrink-0 text-right">
                            <p className="text-sm font-semibold tabular-nums text-rose-600 dark:text-rose-400">{formatINR(balanceOf(inv))}</p>
                            <Button size="xs" variant="ghost" icon={Wallet} onClick={() => openPay(inv)} className="mt-0.5 h-6 px-2 text-xs">{tr('Collect')}</Button>
                          </div>
                        </li>
                      ))}
                    </ul>
                  );
                })()}
              </Card>
            </div>
            </>
          )}
        </div>
      )}

      {/* -------------------------------- Invoices ------------------------------- */}
      {tab === 'invoices' && (
        <div role="tabpanel" id="panel-invoices" aria-labelledby="tab-invoices" className="mt-5">
          <Card className="p-4">
            <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
              <div className="relative min-w-0 flex-1">
                <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500 dark:text-slate-400" aria-hidden="true" />
                <input type="search" value={invoiceSearch} onChange={(e) => setInvoiceSearch(e.target.value)} placeholder={tr('Search by student, roll number or invoice…')} aria-label={tr('Search invoices')} className="input-base pl-10" />
              </div>
              <div className="grid grid-cols-2 gap-2 sm:flex sm:items-center">
                <Select aria-label={tr('Filter invoices by status')} value={invoiceStatus} onChange={(e) => setInvoiceStatus(e.target.value as InvoiceStatus | '')} className="sm:w-[150px]">
                  <option value="">{tr('All statuses')}</option>
                  <option value="paid">{tr('Paid')}</option>
                  <option value="partial">{tr('Partial')}</option>
                  <option value="due">{tr('Due')}</option>
                  <option value="overdue">{tr('Overdue')}</option>
                </Select>
                <Select aria-label={tr('Filter invoices by class')} value={invoiceClass} onChange={(e) => setInvoiceClass(e.target.value)} className="sm:w-[180px]">
                  <option value="">{tr('All classes')}</option>
                  {classes.map((c) => <option key={c} value={c}>{c}</option>)}
                </Select>
                <Button variant="outline" size="sm" icon={Download} onClick={exportInvoicesCsv} disabled={filteredInvoices.length === 0} className="col-span-2 sm:col-span-1">{tr('Export CSV')}</Button>
              </div>
            </div>
            <p className="mt-3 flex flex-wrap items-center gap-x-2 gap-y-1 border-t border-slate-100 pt-3 text-xs text-slate-500 dark:border-slate-800 dark:text-slate-300">{tr('Showing')}{' '}<strong className="text-slate-800 dark:text-slate-200">{filteredInvoices.length}</strong>{' '}{tr('of {0} invoice{1}', invoices.length, invoices.length === 1 ? '' : 's')}{invoiceStatus === 'paid' && summary && <>{' '}{tr('· {0} collected overall', formatINR(summary.collected))}</>}
            </p>
          </Card>

          <Card className="mt-5 overflow-hidden">
            {invoicesApi.error ? (
              <ErrorState title={tr('Couldn’t load invoices')} message={invoicesApi.error} onRetry={invoicesApi.refetch} />
            ) : (
              <Table
                columns={invoiceColumns} data={filteredInvoices} rowKey={(inv) => inv.id} loading={invoicesApi.loading && !invoicesApi.data}
                caption={tr('Fee invoices')}
                empty={<EmptyState icon={Receipt} title={tr('No invoices found')} description={tr('Try adjusting the search or filters to find the invoice you’re looking for.')} action={<Button size="sm" variant="outline" onClick={() => { setInvoiceSearch(''); setInvoiceStatus(''); setInvoiceClass(''); }}>{tr('Clear filters')}</Button>} />}
              />
            )}
          </Card>
        </div>
      )}

      {/* -------------------------------- Payments ------------------------------- */}
      {tab === 'payments' && (
        <div role="tabpanel" id="panel-payments" aria-labelledby="tab-payments" className="mt-5">
          <Card className="p-4">
            <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
              <div className="relative min-w-0 flex-1">
                <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500 dark:text-slate-400" aria-hidden="true" />
                <input type="search" value={paymentSearch} onChange={(e) => setPaymentSearch(e.target.value)} placeholder={tr('Search by student, receipt number or transaction ID…')} aria-label={tr('Search payments')} className="input-base pl-10" />
              </div>
              <div className="grid grid-cols-2 gap-2 sm:flex sm:items-center">
                <Select aria-label={tr('Filter payments by method')} value={paymentMethod} onChange={(e) => setPaymentMethod(e.target.value as PaymentMethod | '')} className="sm:w-[160px]">
                  <option value="">{tr('All methods')}</option>
                  {(Object.keys(METHOD_META) as PaymentMethod[]).map((m) => <option key={m} value={m}>{tr(m)}</option>)}
                </Select>
                <Button variant="outline" size="sm" icon={Download} onClick={exportPaymentsCsv} disabled={filteredPayments.length === 0} className="col-span-2 sm:col-span-1">{tr('Export CSV')}</Button>
              </div>
            </div>
            <p className="mt-3 flex flex-wrap items-center gap-x-2 gap-y-1 border-t border-slate-100 pt-3 text-xs text-slate-500 dark:border-slate-800 dark:text-slate-300">{tr('Showing')}{' '}<strong className="text-slate-800 dark:text-slate-200">{filteredPayments.length}</strong>{' '}{tr('of {0} transaction{1} · total value {2}', payments.length, payments.length === 1 ? '' : 's', formatINR(filteredPayments.reduce((s, p) => s + p.amount, 0)))}</p>
          </Card>

          <Card className="mt-5 overflow-hidden">
            {paymentsApi.error ? (
              <ErrorState title={tr('Couldn’t load payments')} message={paymentsApi.error} onRetry={paymentsApi.refetch} />
            ) : (
              <Table
                columns={paymentColumns} data={filteredPayments} rowKey={(p) => p.id} loading={paymentsApi.loading && !paymentsApi.data}
                onRowClick={(p) => setReceiptTarget(p)} caption={tr('Payment history')}
                empty={<EmptyState icon={Wallet} title={tr('No payments found')} description={tr('Try a different search term or payment method filter.')} action={<Button size="sm" variant="outline" onClick={() => { setPaymentSearch(''); setPaymentMethod(''); }}>{tr('Clear filters')}</Button>} />}
              />
            )}
          </Card>
        </div>
      )}

      {/* --------------------------------- Dues ---------------------------------- */}
      {tab === 'dues' && (
        <div role="tabpanel" id="panel-dues" aria-labelledby="tab-dues" className="mt-5 space-y-5">
          <div className="grid gap-4 sm:grid-cols-3">
            {[
              { label: tr('Total outstanding (filtered)'), value: dueTotal, sub: tr('{0} invoice{1}', dueInvoices.length, dueInvoices.length === 1 ? '' : 's'), icon: AlertCircle, tile: 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300' },
              { label: tr('Overdue'), value: invoices.filter((i) => i.status === 'overdue').reduce((s, i) => s + balanceOf(i), 0), sub: tr('{0} invoices past due date', invoices.filter((i) => i.status === 'overdue').length), icon: CalendarDays, tile: 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300' },
              { label: tr('Partially paid'), value: invoices.filter((i) => i.status === 'partial').reduce((s, i) => s + balanceOf(i), 0), sub: tr('{0} invoices with a balance', invoices.filter((i) => i.status === 'partial').length), icon: Wallet, tile: 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300' },
            ].map((s) => (
              <Card key={s.label} className="flex items-center gap-4 p-4">
                <div className="min-w-0">
                  <p className="text-xs font-medium text-slate-600 dark:text-slate-300">{tr(s.label)}</p>
                  <p className="mt-0.5 font-display text-2xl font-semibold leading-none text-slate-900 dark:text-white">{formatINR(s.value)}</p>
                  <p className="mt-1 break-words text-xs text-slate-500 dark:text-slate-300">{tr(s.sub)}</p>
                </div>
              </Card>
            ))}
          </div>

          <Card className="overflow-hidden">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 px-5 py-4 dark:border-slate-800 sm:px-6">
              <div className="flex items-center gap-3">
                <div>
                  <h2 className="text-base font-semibold text-slate-900 dark:text-white">{tr('Outstanding dues report')}</h2>
                  <p className="text-xs text-slate-600 dark:text-slate-300">{tr('Sorted by due date, oldest first · {0}', getAcademicYear())}</p>
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <Select aria-label={tr('Filter dues by status')} value={dueSeverity} onChange={(e) => setDueSeverity(e.target.value as '' | 'overdue' | 'partial' | 'due')} className="h-9 w-[140px] text-xs">
                  <option value="">{tr('All unpaid')}</option>
                  <option value="overdue">{tr('Overdue only')}</option>
                  <option value="partial">{tr('Partial only')}</option>
                  <option value="due">{tr('Due only')}</option>
                </Select>
                <Button size="sm" variant="outline" icon={Download} onClick={exportDuesCsv} disabled={dueInvoices.length === 0}>{tr('CSV')}</Button>
                <Button size="sm" variant="outline" icon={Download} onClick={exportDuesPdf} disabled={dueInvoices.length === 0}>{tr('PDF')}</Button>
              </div>
            </div>
            {invoicesApi.loading && !invoicesApi.data ? (
              <div className="p-5"><RefreshCw className="mx-auto h-5 w-5 animate-spin text-brand-500" aria-hidden="true" /></div>
            ) : (
              <Table
                columns={dueColumns} data={dueInvoices} rowKey={(inv) => inv.id} caption={tr('Outstanding dues')}
                empty={<EmptyState icon={CheckCircle2} title={tr('No outstanding dues')} description={tr('Every invoice in this view has been settled in full.')} />}
              />
            )}
          </Card>
        </div>
      )}

      {/* ------------------------------ Fee structures ---------------------------- */}
      {tab === 'structures' && (
        <div role="tabpanel" id="panel-structures" aria-labelledby="tab-structures" className="mt-5">
          <Card className="overflow-hidden">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 px-5 py-4 dark:border-slate-800 sm:px-6">
              <div className="flex items-center gap-3">
                <div>
                  <h2 className="text-base font-semibold text-slate-900 dark:text-white">{tr('Annual fee structure')}</h2>
                  <p className="text-xs text-slate-600 dark:text-slate-300">{tr('Class-wise tuition, lab & exam, transport and hostel components')}</p>
                </div>
              </div>
              <Badge variant="indigo">{tr('Academic year {0}', getAcademicYear())}</Badge>
            </div>
            {structuresApi.error ? (
              <ErrorState title={tr('Couldn’t load fee structures')} message={structuresApi.error} onRetry={structuresApi.refetch} />
            ) : (
              <Table
                columns={structureColumns} data={structures} rowKey={(s) => s.id} loading={structuresApi.loading && !structuresApi.data}
                caption={tr('Annual fee structure')}
                empty={<EmptyState icon={FileSpreadsheet} title={tr('No fee structure defined')} description={tr('Fee structures for each class will appear here.')} />}
              />
            )}
            <p className="flex items-start gap-2 border-t border-slate-100 px-5 py-4 text-xs leading-relaxed text-slate-500 dark:border-slate-800 dark:text-slate-300 sm:px-6">
              <AlertCircle className="mt-px h-3.5 w-3.5 shrink-0 text-slate-500 dark:text-slate-400" aria-hidden="true" />{tr('Transport and hostel components are billed only to students who opt for those facilities. Fee structures are seeded for the demo, in production they would be managed per academic year in the')}{' '}<code className="rounded bg-slate-100 px-1 font-mono text-xs dark:bg-slate-800">{tr('fee_structures')}</code>{' '}{tr('table.')}</p>
          </Card>
        </div>
      )}

      {/* -------------------------------- Expenses ------------------------------- */}
      {tab === 'expenses' && (
        <div role="tabpanel" id="panel-expenses" aria-labelledby="tab-expenses" className="mt-5 space-y-5">
          <Card className="overflow-hidden">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 px-5 py-4 dark:border-slate-800 sm:px-6">
              <div className="flex items-center gap-3">
                <div>
                  <h2 className="text-base font-semibold text-slate-900 dark:text-white">{tr('Institute expenses')}</h2>
                  <p className="text-xs text-slate-600 dark:text-slate-300">{tr('{0} entr{1} · {2} total{3}', expenses.length, expenses.length === 1 ? 'y' : 'ies', formatINR(totalExpenses), pendingExpenses > 0 ? tr(' · {0} pending payout', formatINR(pendingExpenses)) : '')}</p>
                </div>
              </div>
              <Button size="sm" icon={Plus} onClick={openExpense}>{tr('Record expense')}</Button>
            </div>
            {expensesApi.error ? (
              <ErrorState title={tr('Couldn’t load expenses')} message={expensesApi.error} onRetry={expensesApi.refetch} />
            ) : (
              <Table
                columns={expenseColumns} data={expenses} rowKey={(e) => e.id} loading={expensesApi.loading && !expensesApi.data}
                caption={tr('Expense ledger')}
                empty={<EmptyState icon={Banknote} title={tr('No expenses recorded')} description={tr('Record salaries, utilities, maintenance and other operating spends to track the institute’s net surplus.')} action={<Button size="sm" icon={Plus} onClick={openExpense}>{tr('Record expense')}</Button>} />}
              />
            )}
          </Card>
        </div>
      )}

      {/* --------------------------------- Pay modal ------------------------------ */}
      <Modal
        open={Boolean(payTarget)} onClose={closePayModal}
        title={payResult ? tr('Payment successful') : tr('Collect fee payment')}
        description={payResult ? tr('Receipt {0} has been generated.', payResult.payment.receiptNo) : payTarget ? `${payTarget.studentName} · ${payTarget.rollNo} · ${payTarget.classSection}` : undefined}
        size="lg" closeOnBackdrop={!paying}
        footer={
          payResult ? (
            <>
              <Button variant="outline" icon={Download} onClick={() => downloadReceipt(payResult.payment)}>{tr('Download receipt (PDF)')}</Button>
              <Button onClick={closePayModal}>{tr('Done')}</Button>
            </>
          ) : (
            <>
              <Button variant="outline" onClick={closePayModal} disabled={paying}>{tr('Cancel')}</Button>
              <Button icon={Wallet} loading={paying} onClick={() => void handlePay()}>{paying ? tr('Processing payment…') : tr('Collect {0}', payAmount ? formatINR(Math.max(0, Number(payAmount) || 0)) : '')}</Button>
            </>
          )
        }
      >
        {payResult ? (
          <div className="space-y-5">
            <div className="flex flex-col items-center py-2 text-center">
              <motion.span initial={{ scale: 0.6, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ type: 'spring', stiffness: 260, damping: 18 }} className="flex h-16 w-16 items-center justify-center rounded-full bg-emerald-100 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-300">
                <CheckCircle2 className="h-8 w-8" aria-hidden="true" />
              </motion.span>
              <p className="mt-3 font-display text-3xl font-semibold tracking-tight text-slate-900 dark:text-white">{formatINR(payResult.payment.amount)}</p>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-300">{tr('received from {0} via {1}', payResult.student.name, tr(payResult.payment.method))}</p>
            </div>
            <dl className="grid gap-2 rounded-2xl bg-slate-50 p-4 text-xs dark:bg-slate-800/50 sm:grid-cols-2">
              {[
                [tr('Receipt number'), payResult.payment.receiptNo],
                [tr('Transaction ID'), payResult.payment.txnId],
                [tr('Towards'), payResult.payment.invoiceTitle],
                [tr('Date & time'), formatDateTime(payResult.payment.date)],
                [tr('Invoice status'), tr(INVOICE_META[payResult.invoice.status].label)],
                [tr('Remaining balance'), formatINR(invoiceBalance(payResult.invoice))],
              ].map(([label, value]) => (
                <div key={label} className="min-w-0">
                  <dt className="text-xs font-medium text-slate-600 dark:text-slate-300">{label}</dt>
                  <dd className="mt-0.5 break-words font-medium text-slate-800 dark:text-slate-100">{value}</dd>
                </div>
              ))}
            </dl>
            <p className="flex items-start gap-2 text-xs leading-relaxed text-slate-500 dark:text-slate-300">
              <AlertCircle className="mt-px h-3.5 w-3.5 shrink-0" aria-hidden="true" />{tr('This is a mock transaction recorded in the browser’s local database. In production, this step would call your payment gateway (Razorpay / PayU) and a Supabase edge function to verify the signature.')}</p>
          </div>
        ) : payTarget && (
          <div className="space-y-5">
            {/* Invoice summary */}
            <div className="rounded-2xl border border-slate-200/80 bg-slate-50/70 p-4 dark:border-slate-800 dark:bg-slate-800/40">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-slate-900 dark:text-white">{payTarget.title}</p>
                  <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-300">{tr('{0} · due {1}', tr(payTarget.term), formatDate(payTarget.dueDate))}</p>
                </div>
                <Badge variant={INVOICE_META[payTarget.status].variant} dot>{tr(INVOICE_META[payTarget.status].label)}</Badge>
              </div>
              <dl className="mt-3 grid grid-cols-3 gap-2 text-center">
                <div className="rounded-xl bg-white px-2 py-2 dark:bg-slate-900">
                  <dt className="text-xs font-medium text-slate-600 dark:text-slate-300">{tr('Invoice')}</dt>
                  <dd className="mt-0.5 text-xs font-semibold tabular-nums text-slate-900 dark:text-white">{formatINR(payTarget.amount)}</dd>
                </div>
                <div className="rounded-xl bg-white px-2 py-2 dark:bg-slate-900">
                  <dt className="text-xs font-medium text-slate-600 dark:text-slate-300">{tr('Paid')}</dt>
                  <dd className="mt-0.5 text-xs font-semibold tabular-nums text-emerald-600 dark:text-emerald-400">{formatINR(payTarget.paidAmount)}</dd>
                </div>
                <div className="rounded-xl bg-white px-2 py-2 dark:bg-slate-900">
                  <dt className="text-xs font-medium text-slate-600 dark:text-slate-300">{tr('Balance')}</dt>
                  <dd className="mt-0.5 text-xs font-semibold tabular-nums text-rose-600 dark:text-rose-400">{formatINR(balanceOf(payTarget))}</dd>
                </div>
              </dl>
            </div>

            {/* Amount */}
            <div>
              <Field label={tr('Payment amount (₹)')} htmlFor="pay-amount" hint={tr('Maximum {0}, partial payments are allowed.', formatINR(balanceOf(payTarget)))} required>
                <div className="flex items-center gap-2">
                  <Input
                    id="pay-amount" type="number" inputMode="decimal" min={0.01} max={balanceOf(payTarget)} step="0.01"
                    value={payAmount} error={Boolean(payError && (Number(payAmount) <= 0 || Number(payAmount) > balanceOf(payTarget)))} disabled={paying}
                    onChange={(e) => { setPayAmount(e.target.value); if (payError) setPayError(''); }}
                  />
                  <Button type="button" variant="outline" size="sm" onClick={() => { setPayAmount(String(balanceOf(payTarget))); setPayError(''); }} disabled={paying}>{tr('Full balance')}</Button>
                  <Button type="button" variant="outline" size="sm" onClick={() => { setPayAmount(String(Math.max(1, Math.round(balanceOf(payTarget) / 2)))); setPayError(''); }} disabled={paying}>{tr('Half')}</Button>
                </div>
              </Field>
            </div>

            {/* Method */}
            <div>
              <p className="label-base" id="pay-method-label">{tr('Payment method')}</p>
              <div className="grid gap-2 sm:grid-cols-2" role="radiogroup" aria-labelledby="pay-method-label">
                {(Object.keys(METHOD_META) as PaymentMethod[]).map((m) => {
                  const meta = METHOD_META[m];
                  const MethodIcon = meta.icon;
                  const active = payMethod === m;
                  return (
                    <button
                      key={m} type="button" role="radio" aria-checked={active} disabled={paying} onClick={() => setPayMethod(m)}
                      className={cn(
                        'focus-ring flex items-center gap-3 rounded-2xl border px-4 py-3 text-left transition',
                        active ? 'border-brand-500 bg-brand-50/70 ring-2 ring-brand-500/20 dark:border-brand-400 dark:bg-brand-500/10' : 'border-slate-200 bg-white hover:border-brand-300 dark:border-slate-700 dark:bg-slate-900 dark:hover:border-brand-500/50',
                        paying && 'opacity-60',
                      )}
                    >
                      <span className={cn('flex h-9 w-9 shrink-0 items-center justify-center rounded-xl', meta.tile)}><MethodIcon className="h-4 w-4" aria-hidden="true" /></span>
                      <span className="min-w-0 flex-1">
                        <span className="block text-sm font-semibold text-slate-900 dark:text-white">{m}</span>
                        <span className="block truncate text-xs text-slate-500 dark:text-slate-300">{tr(meta.hint)}</span>
                      </span>
                      <span className={cn('flex h-4.5 w-4.5 shrink-0 items-center justify-center rounded-full border-2', active ? 'border-brand-600 bg-brand-600' : 'border-slate-300 dark:border-slate-600')}>
                        {active && <span className="h-1.5 w-1.5 rounded-full bg-white" aria-hidden="true" />}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {payError && (
              <p role="alert" className="flex items-start gap-2 rounded-xl bg-rose-50 px-4 py-3 text-xs font-medium leading-relaxed text-rose-700 dark:bg-rose-500/10 dark:text-rose-300">
                <AlertCircle className="mt-px h-4 w-4 shrink-0" aria-hidden="true" /> {tr(payError)}
              </p>
            )}
            <p className="flex items-start gap-2 text-xs leading-relaxed text-slate-500 dark:text-slate-300">
              <AlertCircle className="mt-px h-3.5 w-3.5 shrink-0" aria-hidden="true" />{tr('A mock receipt will be generated immediately after the payment is recorded. No real money is transferred.')}</p>
          </div>
        )}
      </Modal>

      {/* ------------------------------ Receipt modal ----------------------------- */}
      <Modal
        open={Boolean(receiptTarget)} onClose={() => setReceiptTarget(null)}
        title={tr('Payment receipt')} description={receiptTarget ? `${receiptTarget.receiptNo} · ${formatDateTime(receiptTarget.date)}` : undefined}
        size="md"
        footer={receiptTarget ? (
          <>
            <Button variant="outline" onClick={() => setReceiptTarget(null)}>{tr('Close')}</Button>
            <Button icon={Download} onClick={() => downloadReceipt(receiptTarget)}>{tr('Download PDF')}</Button>
          </>
        ) : undefined}
      >
        {receiptTarget && (
          <div className="space-y-4">
            <div className="flex items-center justify-between gap-3 rounded-2xl paper p-4 text-slate-800 dark:text-white">
              <div>
                <p className="text-xs font-medium text-slate-600 dark:text-slate-300">{tr('SAHI LMS · Fee receipt')}</p>
                <p className="mt-1 font-mono text-sm font-semibold">{receiptTarget.receiptNo}</p>
              </div>
              <span className="rounded-xl bg-emerald-100 dark:bg-emerald-500/25 px-3 py-1.5 text-xs font-semibold text-emerald-700 dark:text-emerald-200">{tr('PAID')}</span>
            </div>
            <div className="flex items-center gap-3 rounded-2xl border border-slate-100 bg-slate-50/60 p-4 dark:border-slate-800 dark:bg-slate-800/40">
              <Avatar name={receiptTarget.studentName} color={receiptTarget.studentAvatarColor} size="md" />
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold text-slate-900 dark:text-white">{receiptTarget.studentName}</p>
                <p className="text-xs text-slate-600 dark:text-slate-300">{tr('{0} · {1} · Guardian: {2}', receiptTarget.rollNo, receiptTarget.classSection, receiptTarget.guardianName)}</p>
              </div>
            </div>
            <dl className="divide-y divide-slate-100 text-xs dark:divide-slate-800">
              {[
                [tr('Towards'), receiptTarget.invoiceTitle],
                [tr('Amount paid'), formatINR(receiptTarget.amount)],
                [tr('Payment method'), tr(receiptTarget.method)],
                [tr('Transaction ID'), receiptTarget.txnId],
                [tr('Date & time'), formatDateTime(receiptTarget.date)],
                [tr('Status'), tr('Success')],
              ].map(([label, value]) => (
                <div key={label} className="flex items-start justify-between gap-3 py-2">
                  <dt className="text-slate-500 dark:text-slate-300">{label}</dt>
                  <dd className="text-right font-medium text-slate-800 dark:text-slate-100">{value}</dd>
                </div>
              ))}
            </dl>
          </div>
        )}
      </Modal>

      {/* ------------------------------ Expense modal ----------------------------- */}
      <Modal
        open={expenseOpen} onClose={() => { if (!savingExpense) setExpenseOpen(false); }}
        title={tr('Record an expense')} description={tr('Add an operating expense to the institute ledger. It will immediately be reflected in finance analytics.')}
        size="lg" closeOnBackdrop={!savingExpense}
        footer={
          <>
            <Button variant="outline" onClick={() => setExpenseOpen(false)} disabled={savingExpense}>{tr('Cancel')}</Button>
            <Button type="submit" form="expense-form" loading={savingExpense} icon={Plus}>{savingExpense ? tr('Saving…') : tr('Record expense')}</Button>
          </>
        }
      >
        <form id="expense-form" onSubmit={handleSaveExpense} noValidate className="space-y-4">
          {expenseError && (
            <div role="alert" className="flex items-start gap-2 rounded-xl bg-rose-50 px-4 py-3 text-xs font-medium leading-relaxed text-rose-700 dark:bg-rose-500/10 dark:text-rose-300">
              <AlertCircle className="mt-px h-4 w-4 shrink-0" aria-hidden="true" /> {tr(expenseError)}
            </div>
          )}
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label={tr('Category')} htmlFor="ex-category" error={expenseErrors.category} required>
              <Select id="ex-category" value={expenseForm.category} error={Boolean(expenseErrors.category)} onChange={(e) => setExpField('category', e.target.value)}>
                <option value="">{tr('Select category…')}</option>
                {EXPENSE_CATEGORIES.map((c) => <option key={c} value={c}>{tr(c)}</option>)}
              </Select>
            </Field>
            <Field label={tr('Vendor / payee')} htmlFor="ex-vendor" error={expenseErrors.vendor} required>
              <Input id="ex-vendor" value={expenseForm.vendor} error={Boolean(expenseErrors.vendor)} onChange={(e) => setExpField('vendor', e.target.value)} placeholder={tr('e.g. Sharma Electricals')} autoComplete="off" />
            </Field>
            <Field label={tr('Description')} htmlFor="ex-desc" error={expenseErrors.description} required className="sm:col-span-2">
              <Textarea id="ex-desc" rows={2} value={expenseForm.description} error={Boolean(expenseErrors.description)} onChange={(e) => setExpField('description', e.target.value)} placeholder={tr('What was this expense for?')} />
            </Field>
            <Field label={tr('Amount (₹)')} htmlFor="ex-amount" error={expenseErrors.amount} required>
              <Input id="ex-amount" type="number" inputMode="decimal" min={1} step="1" value={expenseForm.amount} error={Boolean(expenseErrors.amount)} onChange={(e) => setExpField('amount', e.target.value)} placeholder="e.g. 25000" />
            </Field>
            <Field label={tr('Date')} htmlFor="ex-date" error={expenseErrors.date} required>
              <Input id="ex-date" type="date" value={expenseForm.date} error={Boolean(expenseErrors.date)} onChange={(e) => setExpField('date', e.target.value)} max={toISODate(new Date())} />
            </Field>
            <Field label={tr('Payment status')} htmlFor="ex-status" className="sm:col-span-2">
              <Select id="ex-status" value={expenseForm.status} onChange={(e) => setExpField('status', e.target.value as Expense['status'])}>
                <option value="paid">{tr('Paid')}</option>
                <option value="pending">{tr('Pending payout')}</option>
              </Select>
            </Field>
          </div>
        </form>
      </Modal>
    </div>
  );
}
