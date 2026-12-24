import { useMemo, useState, type FormEvent } from 'react';
import { motion } from 'framer-motion';
import {
  AlertCircle, ArrowDownToLine, BadgeCheck, Banknote, CalendarClock, CheckCircle2, CreditCard, Download, FileText, History, IndianRupee, Landmark, Receipt, ShieldCheck, Smartphone, Wallet,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { useApi } from '../../hooks/useApi';
import { useDocumentTitle } from '../../hooks/useDocumentTitle';
import {
  getPaymentById, getStudentFees, invoiceBalance, payInvoice, receiptLines, type PayResult, type StudentFeeData,
} from '../../services/feeService';
import type { FeeInvoice, InvoiceStatus, PaymentMethod } from '../../types';
import { cn, downloadMockPdf, formatDate, formatDateTime, formatINR } from '../../lib/utils';
import { Card } from '../../components/ui/Card';
import { Badge, type BadgeVariant } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { Modal } from '../../components/ui/Modal';
import { ProgressBar } from '../../components/ui/Progress';
import { Table, type Column } from '../../components/ui/Table';
import { PageSkeleton } from '../../components/ui/PageSkeleton';
import { EmptyState, ErrorState } from '../../components/ui/EmptyState';
import { PageHeader } from '../../components/ui/PageHeader';
import type { Payment } from '../../types';
import { tr } from '../../lib/tr';

const INVOICE_STATUS: Record<InvoiceStatus, { label: string; variant: BadgeVariant; bar: string; text: string }> = {
  paid: { label: 'Paid', variant: 'emerald', bar: 'bg-emerald-500', text: 'text-emerald-700 dark:text-emerald-400' },
  partial: { label: 'Partially paid', variant: 'amber', bar: 'bg-amber-500', text: 'text-amber-600 dark:text-amber-400' },
  due: { label: 'Due', variant: 'indigo', bar: 'bg-brand-500', text: 'text-brand-600 dark:text-brand-300' },
  overdue: { label: 'Overdue', variant: 'rose', bar: 'bg-rose-500', text: 'text-rose-600 dark:text-rose-400' },
};

const METHODS: Array<{ id: PaymentMethod; label: string; hint: string; icon: typeof Smartphone }> = [
  { id: 'UPI', label: 'UPI', hint: 'GPay, PhonePe, Paytm', icon: Smartphone },
  { id: 'Card', label: 'Card', hint: 'Debit / Credit card', icon: CreditCard },
  { id: 'Net Banking', label: 'Net Banking', hint: 'All major banks', icon: Landmark },
  { id: 'Cash', label: 'Cash', hint: 'Pay at school counter', icon: Banknote },
];

/** Student → Fees & Payments: summary, invoices with mock payment flow, receipts and payment history. */
export default function StudentFees() {
  useDocumentTitle('Fees & Payments');
  const { user, toast, t } = useApp();
  const studentId = user?.linkedId ?? 's1';

  const { data, loading, error, refetch, setData } = useApi<StudentFeeData>(() => getStudentFees(studentId), [studentId]);

  // Payment modal state
  const [target, setTarget] = useState<FeeInvoice | null>(null);
  const [amountInput, setAmountInput] = useState('');
  const [method, setMethod] = useState<PaymentMethod>('UPI');
  const [amountError, setAmountError] = useState('');
  const [paying, setPaying] = useState(false);
  const [result, setResult] = useState<PayResult | null>(null);
  const [receiptBusy, setReceiptBusy] = useState<string | null>(null);

  const invoiceTitle = useMemo(() => {
    const map = new Map<string, string>();
    (data?.invoices ?? []).forEach((inv) => map.set(inv.id, inv.title));
    return map;
  }, [data]);

  const openPay = (invoice: FeeInvoice) => {
    setTarget(invoice);
    setAmountInput(String(invoiceBalance(invoice)));
    setMethod('UPI');
    setAmountError('');
    setResult(null);
  };

  const closeModal = () => {
    if (paying) return;
    setTarget(null);
    setResult(null);
    setAmountError('');
  };

  const balance = target ? invoiceBalance(target) : 0;
  const parsedAmount = Number(amountInput);

  const handlePay = async (event: FormEvent) => {
    event.preventDefault();
    if (!target || paying) return;
    if (!amountInput.trim() || !Number.isFinite(parsedAmount) || parsedAmount <= 0) {
      setAmountError(tr('Enter a valid amount greater than ₹0.'));
      return;
    }
    if (parsedAmount > balance) {
      setAmountError(tr('You can pay at most {0} for this invoice.', formatINR(balance)));
      return;
    }
    setAmountError('');
    setPaying(true);
    try {
      const res = await payInvoice(target.id, parsedAmount, method);
      setResult(res);
      // Refresh the full fee bundle so totals, statuses and history stay in sync with the mock DB.
      const fresh = await getStudentFees(studentId);
      setData(fresh);
      toast(tr('Payment successful'), {
        description: tr('{0} paid towards {1} via {2}. Receipt {3}.', formatINR(res.payment.amount), res.payment.invoiceTitle, tr(res.payment.method), res.payment.receiptNo),
        variant: 'success',
      });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'The payment could not be completed. Please try again.';
      setAmountError(message);
      toast(tr('Payment failed'), { description: message, variant: 'error' });
    } finally {
      setPaying(false);
    }
  };

  const downloadReceiptPdf = (receiptNo: string, name: string, lines: string[], title = 'Fee Payment Receipt') => {
    downloadMockPdf(`${name}-${receiptNo}.pdf`, title, lines);
  };

  const handleDownloadFromPayment = async (payment: Payment) => {
    setReceiptBusy(payment.id);
    try {
      const full = await getPaymentById(payment.id);
      downloadReceiptPdf(full.receiptNo, 'sahilms-fee-receipt', receiptLines(full));
      toast(tr('Receipt downloaded'), { description: tr('Receipt {0} saved as a mock PDF.', full.receiptNo), variant: 'success' });
    } catch (err) {
      toast(tr('Could not download receipt'), { description: err instanceof Error ? err.message : undefined, variant: 'error' });
    } finally {
      setReceiptBusy(null);
    }
  };

  if (loading && !data) return <PageSkeleton cards={4} />;
  if (error || !data) {
    return (
      <Card className="p-6">
        <ErrorState title={tr('Couldn’t load your fees')} message={error ?? tr('Please try again in a moment.')} onRetry={refetch} />
      </Card>
    );
  }

  const { invoices, payments, summary } = data;
  const paidPercent = summary.total > 0 ? Math.round((summary.paid / summary.total) * 100) : 0;
  const dueInvoices = invoices.filter((i) => invoiceBalance(i) > 0);
  const nextDueInvoice = dueInvoices[0] ?? null;
  const overdueCount = invoices.filter((i) => i.status === 'overdue').length;

  const paymentColumns: Array<Column<Payment>> = [
    {
      key: 'receipt', header: tr('Receipt no.'),
      render: (p) => (
        <div>
          <p className="font-mono text-xs font-semibold text-slate-800 dark:text-slate-100">{p.receiptNo}</p>
          <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-300">{formatDate(p.date)} · {formatDateTime(p.date).split(', ')[1]}</p>
        </div>
      ),
    },
    {
      key: 'towards', header: tr('Towards'),
      render: (p) => (
        <div className="min-w-0">
          <p className="truncate text-sm font-medium text-slate-800 dark:text-slate-100">{invoiceTitle.get(p.invoiceId) ?? tr('Fee payment')}</p>
          <p className="truncate font-mono text-xs text-slate-600 dark:text-slate-300">{p.txnId}</p>
        </div>
      ),
    },
    {
      key: 'method', header: tr('Method'),
      render: (p) => <Badge variant="slate">{tr(p.method)}</Badge>,
    },
    {
      key: 'amount', header: tr('Amount'), align: 'right',
      render: (p) => <span className="font-semibold tabular-nums text-slate-900 dark:text-white">{formatINR(p.amount)}</span>,
    },
    {
      key: 'status', header: t('status'), align: 'center',
      render: () => <Badge variant="emerald" icon={CheckCircle2}>{tr('Success')}</Badge>,
    },
    {
      key: 'action', header: '', align: 'right',
      render: (p) => (
        <Button
          size="xs" variant="outline" icon={Download}
          loading={receiptBusy === p.id}
          onClick={(e) => { e.stopPropagation(); void handleDownloadFromPayment(p); }}
        >{tr('Receipt')}</Button>
      ),
    },
  ];

  return (
    <div>
      <PageHeader
        title={tr('Fees & Payments')}
        description={tr('View your fee invoices, pay outstanding dues securely and download receipts for every payment.')}
        actions={
          nextDueInvoice ? (
            <Button icon={IndianRupee} variant="saffron" onClick={() => openPay(nextDueInvoice)}>{tr('Pay {0}', formatINR(invoiceBalance(nextDueInvoice)))}</Button>
          ) : (
            <Badge variant="emerald" icon={BadgeCheck} size="md">{tr('All dues cleared')}</Badge>
          )
        }
      />

      {/* Summary hero + cards */}
      <div className="grid gap-5 xl:grid-cols-12">
        <motion.section
          initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.4 }}
          className="relative isolate overflow-hidden rounded-2xl paper p-6 text-slate-800 dark:text-white sm:p-7 xl:col-span-5 xl:self-start"
          aria-labelledby="fee-summary-title"
        >

          <div className="relative flex items-start justify-between gap-3">
            <div>
              <p id="fee-summary-title" className="text-xs font-medium text-slate-600 dark:text-slate-300">{tr('Annual fee summary')}</p>
              <p className="mt-2 font-display text-[40px] font-semibold leading-none tracking-tight">{formatINR(summary.total)}</p>
              <p className="mt-1.5 text-xs text-slate-600 dark:text-slate-300">{tr('Total payable for academic year {0}', invoices[0]?.academicYear ?? '—')}</p>
            </div>
            <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-white/75 dark:bg-white/10"><Wallet className="h-5 w-5" aria-hidden="true" /></span>
          </div>

          <div className="relative mt-6">
            <div className="mb-2 flex items-center justify-between text-xs font-medium">
              <span className="text-slate-600 dark:text-slate-300">{tr('Paid so far')}</span>
              <span className="font-semibold">{paidPercent}%</span>
            </div>
            <ProgressBar value={paidPercent} barClassName="bg-emerald-500" label={tr('Fee payment progress')} />
            <div className="mt-4 grid grid-cols-2 gap-3">
              <div className="rounded-2xl bg-white/75 dark:bg-white/10 px-4 py-3">
                <p className="text-xs font-medium text-slate-600 dark:text-slate-300">{tr('Paid')}</p>
                <p className="mt-1 font-display text-xl font-semibold leading-none">{formatINR(summary.paid)}</p>
              </div>
              <div className={cn('rounded-2xl px-4 py-3', summary.due > 0 ? 'bg-saffron-100 dark:bg-saffron-500/25' : 'bg-emerald-100 dark:bg-emerald-500/25')}>
                <p className="text-xs font-medium text-slate-600 dark:text-slate-300">{summary.due > 0 ? tr('Outstanding due') : tr('Outstanding')}</p>
                <p className="mt-1 font-display text-xl font-semibold leading-none">{summary.due > 0 ? formatINR(summary.due) : '₹0'}</p>
              </div>
            </div>
          </div>

          {summary.due > 0 && summary.nextDueDate && (
            <div className="relative mt-4 flex items-center gap-3 rounded-2xl bg-white/75 dark:bg-black/20 px-4 py-3">
              <CalendarClock className="h-4 w-4 shrink-0 text-saffron-700 dark:text-saffron-200" aria-hidden="true" />
              <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                {nextDueInvoice ? <>{tr('Next payment of')}{' '}<strong>{formatINR(invoiceBalance(nextDueInvoice))}</strong>{' '}{tr('is due on')}{' '}<strong>{formatDate(summary.nextDueDate)}</strong>.</> : 'You have no pending dues.'}
                {overdueCount > 0 && <span className="ml-1 font-semibold text-rose-700 dark:text-rose-200">{tr('({0} overdue invoice{1})', overdueCount, overdueCount === 1 ? '' : 's')}</span>}
              </p>
            </div>
          )}
        </motion.section>

        {/* Invoice list */}
        <div className="space-y-5 xl:col-span-7">
          <div className="grid gap-4 sm:grid-cols-3">
            {[
              { label: tr('Total billed'), value: formatINR(summary.total), icon: FileText, tile: 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300', hint: tr('{0} invoices', invoices.length) },
              { label: tr('Total paid'), value: formatINR(summary.paid), icon: CheckCircle2, tile: 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300', hint: tr('{0} payment{1}', payments.length, payments.length === 1 ? '' : 's') },
              { label: tr('Outstanding'), value: formatINR(summary.due), icon: AlertCircle, tile: summary.due > 0 ? 'bg-amber-50 text-amber-600 dark:bg-amber-500/15 dark:text-amber-300' : 'bg-emerald-50 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-300', hint: summary.due > 0 ? tr('{0} invoice{1} pending', dueInvoices.length, dueInvoices.length === 1 ? '' : 's') : tr('Nothing pending') },
            ].map((s) => {
              const Icon = s.icon;
              return (
                <Card key={s.label} className="p-4">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-xs font-medium text-slate-600 dark:text-slate-300">{tr(s.label)}</p>
                    <span className={cn('flex h-8 w-8 items-center justify-center rounded-xl', s.tile)}><Icon className="h-4 w-4" aria-hidden="true" /></span>
                  </div>
                  <p className="mt-2 font-display text-[22px] font-semibold leading-none text-slate-900 dark:text-white">{s.value}</p>
                  <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-300">{tr(s.hint)}</p>
                </Card>
              );
            })}
          </div>

          <Card className="p-5 sm:p-6">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <div>
                  <h2 className="text-base font-semibold text-slate-900 dark:text-white">{tr('Fee invoices')}</h2>
                  <p className="text-xs text-slate-600 dark:text-slate-300">{tr('Term-wise breakup of your fees and payment status')}</p>
                </div>
              </div>
              <Badge variant={summary.status === 'paid' ? 'emerald' : summary.status === 'partial' ? 'amber' : 'rose'}>
                {summary.status === 'paid' ? tr('Fully paid') : summary.status === 'partial' ? tr('Partially paid') : tr('Payment due')}
              </Badge>
            </div>

            <ul className="mt-5 space-y-4">
              {invoices.map((inv) => {
                const bal = invoiceBalance(inv);
                const meta = INVOICE_STATUS[inv.status];
                const pct = inv.amount > 0 ? Math.round((inv.paidAmount / inv.amount) * 100) : 0;
                return (
                  <li key={inv.id} className={cn('rounded-2xl border p-4 transition', bal > 0 ? 'border-slate-200 bg-white dark:border-slate-700 dark:bg-slate-900' : 'border-slate-100 bg-slate-50/60 dark:border-slate-800 dark:bg-slate-900/40')}>
                    <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <h3 className="text-sm font-semibold text-slate-900 dark:text-white">{inv.title}</h3>
                          <Badge variant={meta.variant} dot>{tr(meta.label)}</Badge>
                        </div>
                        <p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs text-slate-500 dark:text-slate-300">
                          <span>{tr(inv.term)}</span>
                          <span className="inline-flex items-center gap-1"><CalendarClock className="h-3.5 w-3.5" aria-hidden="true" />{' '}{tr('Due {0}', formatDate(inv.dueDate))}</span>
                          {inv.paidOn && inv.status === 'paid' && <span className="text-emerald-700 dark:text-emerald-400">{tr('Paid on {0}', formatDate(inv.paidOn))}</span>}
                        </p>
                      </div>
                      <div className="flex shrink-0 items-center gap-3 sm:flex-col sm:items-end sm:gap-2">
                        <div className="text-right">
                          <p className="text-sm font-semibold text-slate-900 dark:text-white">{formatINR(inv.amount)}</p>
                          {bal > 0 && <p className="text-xs font-medium text-rose-600 dark:text-rose-400">{tr('{0} due', formatINR(bal))}</p>}
                        </div>
                      </div>
                    </div>
                    <div className="mt-3 flex items-center gap-3">
                      <ProgressBar value={pct} height="xs" barClassName={meta.bar} label={tr('{0} payment progress', inv.title)} className="flex-1" />
                      <span className="w-24 shrink-0 text-right text-xs font-medium text-slate-500 dark:text-slate-300">{tr('{0} paid', formatINR(inv.paidAmount))}</span>
                    </div>
                    {bal > 0 && (
                      <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-4 dark:border-slate-800">
                        <p className="text-xs text-slate-600 dark:text-slate-300">
                          {inv.status === 'overdue' ? tr('This invoice is past its due date. Please clear it at the earliest.') : inv.paidAmount > 0 ? tr('{0} of {1} already paid.', formatINR(inv.paidAmount), formatINR(inv.amount)) : tr('No payment received yet for this invoice.')}
                        </p>
                        <Button size="sm" icon={IndianRupee} variant={inv.status === 'overdue' ? 'danger' : 'primary'} onClick={() => openPay(inv)}>{tr('Pay {0}', formatINR(bal))}</Button>
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>
          </Card>
        </div>
      </div>

      {/* Payment history */}
      <Card className="mt-5 overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 px-5 py-4 dark:border-slate-800 sm:px-6">
          <div className="flex items-center gap-3">
            <div>
              <h2 className="text-base font-semibold text-slate-900 dark:text-white">{tr('Payment history')}</h2>
              <p className="text-xs text-slate-600 dark:text-slate-300">{tr('{0} successful transaction{1} · download a mock PDF receipt for any payment', payments.length, payments.length === 1 ? '' : 's')}</p>
            </div>
          </div>
          <Badge variant="slate" icon={ShieldCheck}>{tr('All payments verified')}</Badge>
        </div>
        <Table
          columns={paymentColumns}
          data={payments}
          rowKey={(p) => p.id}
          loading={false}
          caption={tr('Payment history')}
          empty={<EmptyState compact icon={Receipt} title={tr('No payments yet')} description={tr('Once you pay a fee invoice, the transaction and its receipt will appear here.')} />}
        />
      </Card>

      <p className="mt-4 flex items-start gap-2 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
        <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700 dark:text-emerald-300" aria-hidden="true" />
        <span><strong className="text-slate-700 dark:text-slate-200">{tr('Demo note:')}</strong>{' '}{tr('payments are simulated in your browser. No real money moves and no card details are collected. Receipts are generated as mock PDFs.')}</span>
      </p>

      {/* ------------------------------- Pay modal ------------------------------- */}
      <Modal
        open={Boolean(target)}
        onClose={closeModal}
        title={result ? tr('Payment successful') : tr('Pay fee invoice')}
        description={result ? undefined : target ? `${target.title} · ${target.term}` : undefined}
        size="md"
        closeOnBackdrop={!paying}
        footer={result ? (
          <>
            <Button
              variant="outline" icon={Download}
              onClick={() => downloadReceiptPdf(result.payment.receiptNo, 'sahilms-fee-receipt', receiptLines(result.payment))}
            >{tr('Download receipt')}</Button>
            <Button onClick={closeModal}>{tr('Done')}</Button>
          </>
        ) : (
          <>
            <Button variant="outline" onClick={closeModal} disabled={paying}>{tr('Cancel')}</Button>
            <Button type="submit" form="fee-pay-form" loading={paying} icon={ShieldCheck}>
              {paying ? tr('Processing payment…') : tr('Pay {0}', Number.isFinite(parsedAmount) && parsedAmount > 0 ? formatINR(parsedAmount) : '')}
            </Button>
          </>
        )}
      >
        {result ? (
          <div className="text-center">
            <motion.span
              initial={{ scale: 0.5, opacity: 0 }} animate={{ scale: 1, opacity: 1 }}
              transition={{ type: 'spring', stiffness: 280, damping: 16 }}
              className="mx-auto flex h-20 w-20 items-center justify-center rounded-full bg-emerald-50 text-emerald-700 dark:text-emerald-300 dark:bg-emerald-500/15"
            >
              <CheckCircle2 className="h-10 w-10" aria-hidden="true" />
            </motion.span>
            <p className="mt-4 font-display text-2xl font-semibold text-slate-900 dark:text-white">{tr('{0} paid', formatINR(result.payment.amount))}</p>
            <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">{tr('towards {0} via {1}', result.payment.invoiceTitle, tr(result.payment.method))}</p>
            <dl className="mt-5 space-y-2 rounded-2xl bg-slate-50 p-4 text-left text-xs dark:bg-slate-800/60">
              {[
                { label: tr('Receipt number'), value: result.payment.receiptNo, mono: true },
                { label: tr('Transaction ID'), value: result.payment.txnId, mono: true },
                { label: tr('Date & time'), value: formatDateTime(result.payment.date) },
                { label: tr('Payment method'), value: result.payment.method },
                { label: tr('Invoice status'), value: result.invoice.status === 'paid' ? tr('Paid in full') : tr('Partially paid: {0} remaining', formatINR(invoiceBalance(result.invoice))) },
              ].map((row) => (
                <div key={row.label} className="flex items-center justify-between gap-3">
                  <dt className="text-slate-500 dark:text-slate-300">{tr(row.label)}</dt>
                  <dd className={cn('text-right font-semibold text-slate-800 dark:text-slate-100', row.mono && 'font-mono text-xs')}>{row.value}</dd>
                </div>
              ))}
            </dl>
            <p className="mt-3 flex items-center justify-center gap-1.5 text-xs text-emerald-600 dark:text-emerald-400">
              <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />{' '}{tr('A mock receipt has been added to your payment history.')}</p>
          </div>
        ) : target ? (
          <form id="fee-pay-form" onSubmit={handlePay} noValidate className="space-y-5">
            {/* Invoice summary */}
            <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-4 dark:border-slate-700 dark:bg-slate-800/50">
              <dl className="grid grid-cols-2 gap-x-4 gap-y-2 text-xs sm:grid-cols-4">
                <div>
                  <dt className="text-slate-600 dark:text-slate-300">{tr('Invoice amount')}</dt>
                  <dd className="mt-0.5 text-sm font-semibold text-slate-900 dark:text-white">{formatINR(target.amount)}</dd>
                </div>
                <div>
                  <dt className="text-slate-600 dark:text-slate-300">{tr('Already paid')}</dt>
                  <dd className="mt-0.5 text-sm font-semibold text-emerald-600 dark:text-emerald-400">{formatINR(target.paidAmount)}</dd>
                </div>
                <div>
                  <dt className="text-slate-600 dark:text-slate-300">{tr('Balance')}</dt>
                  <dd className="mt-0.5 text-sm font-semibold text-rose-600 dark:text-rose-400">{formatINR(balance)}</dd>
                </div>
                <div>
                  <dt className="text-slate-600 dark:text-slate-300">{tr('Due date')}</dt>
                  <dd className="mt-0.5 text-sm font-semibold text-slate-900 dark:text-white">{formatDate(target.dueDate)}</dd>
                </div>
              </dl>
            </div>

            {target.status === 'overdue' && (
              <p className="flex items-start gap-2 rounded-xl bg-rose-50 px-4 py-2 text-xs font-medium leading-relaxed text-rose-700 dark:bg-rose-500/10 dark:text-rose-300">
                <AlertCircle className="mt-px h-4 w-4 shrink-0" aria-hidden="true" />{' '}{tr('This invoice is overdue. Clearing it now will update your fee status immediately.')}</p>
            )}

            {/* Amount */}
            <div>
              <label htmlFor="pay-amount" className="label-base">{tr('Amount to pay (₹)')}</label>
              <div className="relative">
                <IndianRupee className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500 dark:text-slate-400" aria-hidden="true" />
                <input
                  id="pay-amount"
                  type="number"
                  inputMode="decimal"
                  min={0.01}
                  max={balance}
                  step="0.01"
                  value={amountInput}
                  disabled={paying}
                  aria-invalid={Boolean(amountError) || undefined}
                  aria-describedby={amountError ? 'pay-amount-error' : 'pay-amount-hint'}
                  onChange={(e) => { setAmountInput(e.target.value); if (amountError) setAmountError(''); }}
                  className={cn('input-base pl-10 text-base font-semibold', amountError && 'input-error')}
                />
              </div>
              {amountError ? (
                <p id="pay-amount-error" role="alert" className="mt-1.5 flex items-start gap-1 text-xs font-medium text-rose-600 dark:text-rose-400">
                  <AlertCircle className="mt-px h-3.5 w-3.5 shrink-0" aria-hidden="true" /> {tr(amountError)}
                </p>
              ) : (
                <p id="pay-amount-hint" className="mt-1.5 text-xs text-slate-500 dark:text-slate-300">{tr('You can pay any amount up to the outstanding balance of {0}.', formatINR(balance))}</p>
              )}
              <div className="mt-3 flex flex-wrap gap-2">
                <button
                  type="button" disabled={paying}
                  onClick={() => { setAmountInput(String(balance)); setAmountError(''); }}
                  className="focus-ring rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-600 transition hover:border-brand-300 hover:text-brand-700 disabled:opacity-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300"
                >{tr('Full balance · {0}', formatINR(balance))}</button>
                {balance > 1 && (
                  <button
                    type="button" disabled={paying}
                    onClick={() => { setAmountInput(String(Math.round(balance / 2))); setAmountError(''); }}
                    className="focus-ring rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-600 transition hover:border-brand-300 hover:text-brand-700 disabled:opacity-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300"
                  >{tr('Half · {0}', formatINR(Math.round(balance / 2)))}</button>
                )}
              </div>
            </div>

            {/* Method */}
            <fieldset>
              <legend className="label-base">{tr('Payment method')}</legend>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                {METHODS.map((m) => {
                  const Icon = m.icon;
                  const active = method === m.id;
                  return (
                    <label
                      key={m.id}
                      className={cn(
                        'relative flex cursor-pointer flex-col items-center gap-1.5 rounded-2xl border p-3 text-center transition',
                        active
                          ? 'border-brand-500 bg-brand-50 ring-2 ring-brand-500/25 dark:border-brand-400 dark:bg-brand-500/15'
                          : 'border-slate-200 bg-white hover:border-brand-300 dark:border-slate-700 dark:bg-slate-900 dark:hover:border-brand-500/50',
                        paying && 'pointer-events-none opacity-60',
                      )}
                    >
                      <input
                        type="radio" name="pay-method" value={m.id} checked={active}
                        onChange={() => setMethod(m.id)} className="sr-only" disabled={paying}
                      />
                      <span className={cn('flex h-9 w-9 items-center justify-center rounded-xl', active ? 'bg-brand-600 text-white' : 'bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-300')}>
                        <Icon className="h-[18px] w-[18px]" aria-hidden="true" />
                      </span>
                      <span className={cn('text-xs font-semibold', active ? 'text-brand-800 dark:text-brand-200' : 'text-slate-700 dark:text-slate-200')}>{tr(m.label)}</span>
                      <span className="text-xs leading-tight text-slate-600 dark:text-slate-300">{tr(m.hint)}</span>
                    </label>
                  );
                })}
              </div>
            </fieldset>

            {paying && (
              <div className="flex items-center gap-3 rounded-2xl bg-brand-50 px-4 py-3 text-xs font-medium text-brand-700 dark:bg-brand-500/10 dark:text-brand-200" role="status">
                <span className="h-4 w-4 animate-spin rounded-full border-2 border-brand-500 border-t-transparent" aria-hidden="true" />{tr('Contacting payment gateway (mock)… please don’t close this window.')}</div>
            )}

            <p className="flex items-start gap-2 text-xs leading-relaxed text-slate-500 dark:text-slate-300">
              <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700 dark:text-emerald-300" aria-hidden="true" />{tr('This is a simulated payment. Clicking “Pay” records a mock transaction, marks the invoice as paid/partial and generates a downloadable receipt.')}</p>
          </form>
        ) : null}
      </Modal>
    </div>
  );
}
