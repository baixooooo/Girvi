import { formatIndianRupeesInWords } from "@girvii/contracts";
import { Printer, X } from "lucide-react";
import { useEffect } from "react";

import { Button } from "../../components/ui/button.js";
import { formatINR } from "./workspace-ui.js";

export interface PrintableTicketData {
  shopName: string;
  shopCode?: string;
  shopAddress?: string;
  shopCity?: string;
  shopState?: string;
  shopPincode?: string;
  shopPhone?: string;
  shopEmail?: string;
  licenseNumber?: string;
  gstin?: string;
  ticketReference: string;
  pledgeDate: string;
  maturityDate?: string;
  status?: string;
  customerName: string;
  customerPhone?: string;
  customerAddress?: string;
  customerCity?: string;
  customerState?: string;
  customerPincode?: string;
  principalPaise: string;
  rate: string;
  ratePeriod: string;
  items: Array<{
    description: string;
    category?: string;
    metal: string;
    purity?: string;
    grossWeight?: string;
    netWeight?: string;
    appraisedValuePaise?: string;
    storageReference?: string;
  }>;
  termsAndConditions?: string;
}

export interface PrintableReceiptData {
  shopName: string;
  shopAddress?: string;
  shopPhone?: string;
  licenseNumber?: string;
  receiptNumber: string;
  paymentDate: string;
  ticketReference: string;
  customerName: string;
  paymentMethod: string;
  transactionReference?: string;
  amountPaise: string;
  principalPaidPaise?: string;
  interestPaidPaise?: string;
  remainingPrincipalPaise?: string;
  isSettled?: boolean;
}

/**
 * Form F pawn ticket print view. Statutory requirements must be verified separately.
 */
export function PrintablePawnTicketDialog({
  data,
  onClose,
}: {
  data: PrintableTicketData;
  onClose: () => void;
}) {
  const principalRupees = Number(data.principalPaise) / 100;
  const principalWords = formatIndianRupeesInWords(principalRupees);

  let totalGrossWeight = 0;
  let totalNetWeight = 0;
  let totalAppraisedPaise = 0n;

  for (const item of data.items) {
    totalGrossWeight += parseFloat(item.grossWeight || "0") || 0;
    totalNetWeight += parseFloat(item.netWeight || item.grossWeight || "0") || 0;
    if (item.appraisedValuePaise) {
      totalAppraisedPaise += BigInt(item.appraisedValuePaise);
    }
  }

  const handlePrint = () => {
    window.print();
  };

  useEffect(() => {
    function handleKeyDown(e: KeyboardEvent) {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "p") {
        e.preventDefault();
        window.print();
      } else if (e.key === "Escape") {
        onClose();
      }
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [onClose]);

  return (
    <div className="girvii-print-dialog fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4 print:static print:bg-transparent print:p-0">
      {/* Print-only media style override */}
      <style>{`
        @media print {
          @page {
            size: A4 portrait;
            margin: 12mm;
          }
          html, body {
            background: #ffffff !important;
            color: #000000 !important;
            height: auto !important;
            overflow: visible !important;
          }
          body * {
            visibility: hidden;
          }
          .no-print, .no-print * {
            display: none !important;
          }
          #girvii-print-pawn-ticket,
          #girvii-print-pawn-ticket * {
            visibility: visible !important;
          }
          .girvii-print-dialog, .girvii-print-frame {
            position: static !important;
            display: block !important;
            height: auto !important;
            max-height: none !important;
            max-width: none !important;
            overflow: visible !important;
            box-shadow: none !important;
            border: 0 !important;
          }
          #girvii-print-pawn-ticket thead { display: table-header-group; }
          #girvii-print-pawn-ticket tr { break-inside: avoid; }
          #girvii-print-pawn-ticket {
            position: absolute !important;
            left: 0 !important;
            top: 0 !important;
            width: 100% !important;
            margin: 0 !important;
            padding: 0 !important;
            border: none !important;
            box-shadow: none !important;
            background: #ffffff !important;
            color: #000000 !important;
            overflow: visible !important;
          }
        }
      `}</style>

      <div className="girvii-print-frame border-border relative max-h-[92vh] w-full max-w-4xl overflow-y-auto rounded-md border bg-white shadow-lg print:max-h-none print:w-full print:border-none print:shadow-none">
        {/* Floating action bar */}
        <div className="border-border no-print sticky top-0 z-10 flex items-center justify-between border-b bg-white px-6 py-3.5">
          <div className="flex items-center gap-2">
            <span className="text-sm font-medium text-neutral-900">Print Preview</span>
            <span className="text-xs text-neutral-600">— Ticket #{data.ticketReference}</span>
            {data.status && (
              <span className="ml-2 text-xs font-medium capitalize text-neutral-600">
                {data.status}
              </span>
            )}
          </div>
          <div className="flex items-center gap-2.5">
            <Button
              onClick={handlePrint}
              className="h-9 gap-2 bg-neutral-900 font-medium text-white hover:bg-neutral-800"
            >
              <Printer className="h-4 w-4" /> Print
            </Button>
            <Button variant="outline" size="sm" onClick={onClose} className="h-9 gap-1.5 px-3">
              <X className="h-4 w-4" />
              <span>Close</span>
            </Button>
          </div>
        </div>

        {/* Printable Ticket Body */}
        <div
          id="girvii-print-pawn-ticket"
          className="bg-white p-6 font-sans text-neutral-900 sm:p-9 print:p-0"
        >
          {/* Statutory Header */}
          <div className="border-b border-neutral-900 pb-4">
            <h1 className="text-2xl font-semibold tracking-tight text-neutral-950">
              {data.shopName || "PAWNBROKER & MONEY LENDER"}
            </h1>
            <p className="mt-1 text-xs text-neutral-700">
              {data.shopAddress && `${data.shopAddress}, `}
              {data.shopCity && `${data.shopCity}, `}
              {data.shopState && `${data.shopState} `}
              {data.shopPincode && `- ${data.shopPincode}`}
            </p>
            <div className="mt-1 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-neutral-600">
              {data.licenseNumber && (
                <span>
                  License No: <strong>{data.licenseNumber}</strong>
                </span>
              )}
              {data.gstin && (
                <span>
                  GSTIN: <strong>{data.gstin}</strong>
                </span>
              )}
              {data.shopPhone && (
                <span>
                  Phone: <strong>{data.shopPhone}</strong>
                </span>
              )}
              {data.shopEmail && (
                <span>
                  Email: <strong>{data.shopEmail}</strong>
                </span>
              )}
            </div>
            <div className="mt-4 flex flex-wrap items-baseline justify-between gap-2">
              <div className="text-sm font-semibold text-neutral-900">
                Pawn Ticket · Form F (Duplicate)
              </div>
              {data.status && ["settled", "closed"].includes(data.status.toLowerCase()) && (
                <div className="text-xs font-medium text-neutral-700">
                  Loan settled &amp; closed
                </div>
              )}
            </div>
          </div>

          {/* Ticket Metadata Bar */}
          <div className="grid grid-cols-2 gap-x-4 gap-y-2 border-b border-neutral-300 py-3 text-xs sm:grid-cols-4 print:grid-cols-4">
            <div>
              <span className="block text-neutral-600">Ticket Reference</span>
              <span className="text-base font-medium text-neutral-950">{data.ticketReference}</span>
            </div>
            <div>
              <span className="block text-neutral-600">Date of Pledge</span>
              <span className="font-medium text-neutral-900">{data.pledgeDate}</span>
            </div>
            <div>
              <span className="block text-neutral-600">Scheduled Due Date</span>
              <span className="font-medium text-neutral-900">
                {data.maturityDate || "12 Months from Pledge"}
              </span>
            </div>
            <div>
              <span className="block text-neutral-600">Interest Rate</span>
              <span className="font-medium text-neutral-900">{data.rate}% per month (Simple)</span>
            </div>
          </div>

          {/* Borrower Information */}
          <div className="border-b border-neutral-300 py-3">
            <h3 className="text-xs font-semibold text-neutral-900">Pledger / Borrower Details</h3>
            <div className="mt-2 grid grid-cols-1 gap-2 text-xs sm:grid-cols-2 print:grid-cols-2">
              <div>
                <span className="font-semibold text-neutral-600">Full Name: </span>
                <span className="text-sm font-medium text-neutral-950">{data.customerName}</span>
              </div>
              <div>
                <span className="font-semibold text-neutral-600">Contact Number: </span>
                <span className="font-medium text-neutral-900">{data.customerPhone || "—"}</span>
              </div>
              <div className="sm:col-span-2 print:col-span-2">
                <span className="font-semibold text-neutral-600">Residential Address: </span>
                <span className="text-neutral-800">
                  {data.customerAddress || "Address recorded on verification record"},{" "}
                  {data.customerCity} {data.customerState} {data.customerPincode}
                </span>
              </div>
            </div>
          </div>

          {/* Collateral Table */}
          <div className="py-3">
            <h3 className="mb-2 text-xs font-semibold text-neutral-900">
              Pledged Articles Description
            </h3>
            <table className="w-full border-collapse text-xs">
              <thead>
                <tr className="border-y border-neutral-400 text-left font-medium text-neutral-900">
                  <th className="w-10 border-b border-neutral-200 px-1.5 py-2 text-center">#</th>
                  <th className="border-b border-neutral-200 px-1.5 py-2">Article / Description</th>
                  <th className="border-b border-neutral-200 px-1.5 py-2">Category</th>
                  <th className="border-b border-neutral-200 px-1.5 py-2">Metal / Purity</th>
                  <th className="border-b border-neutral-200 px-1.5 py-2 text-right">Gross Wt</th>
                  <th className="border-b border-neutral-200 px-1.5 py-2 text-right">Net Wt</th>
                  <th className="border-b border-neutral-200 px-1.5 py-2 text-right">
                    Appraised Value
                  </th>
                </tr>
              </thead>
              <tbody>
                {data.items.map((item, index) => (
                  <tr key={index} className="align-top">
                    <td className="border-b border-neutral-200 px-1.5 py-2 text-center font-semibold">
                      {index + 1}
                    </td>
                    <td className="border-b border-neutral-200 px-1.5 py-2 font-medium">
                      {item.description}
                      {item.storageReference && (
                        <span className="block text-[10px] text-neutral-500">
                          Locker: {item.storageReference}
                        </span>
                      )}
                    </td>
                    <td className="border-b border-neutral-200 px-1.5 py-2 capitalize">
                      {item.category || "ornament"}
                    </td>
                    <td className="border-b border-neutral-200 px-1.5 py-2 capitalize">
                      {item.metal} {item.purity ? `(${item.purity})` : ""}
                    </td>
                    <td className="border-b border-neutral-200 px-1.5 py-2 text-right tabular-nums">
                      {item.grossWeight ? `${item.grossWeight} g` : "—"}
                    </td>
                    <td className="border-b border-neutral-200 px-1.5 py-2 text-right tabular-nums">
                      {item.netWeight
                        ? `${item.netWeight} g`
                        : item.grossWeight
                          ? `${item.grossWeight} g`
                          : "—"}
                    </td>
                    <td className="border-b border-neutral-200 px-1.5 py-2 text-right tabular-nums">
                      {item.appraisedValuePaise
                        ? formatINR(Number(item.appraisedValuePaise) / 100)
                        : "—"}
                    </td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr className="border-t border-neutral-400 font-semibold text-neutral-950">
                  <td
                    colSpan={4}
                    className="border-b border-neutral-200 px-1.5 py-2 text-right uppercase"
                  >
                    Total
                  </td>
                  <td className="border-b border-neutral-200 px-1.5 py-2 text-right tabular-nums">
                    {totalGrossWeight ? `${totalGrossWeight.toFixed(3)} g` : "—"}
                  </td>
                  <td className="border-b border-neutral-200 px-1.5 py-2 text-right tabular-nums">
                    {totalNetWeight ? `${totalNetWeight.toFixed(3)} g` : "—"}
                  </td>
                  <td className="border-b border-neutral-200 px-1.5 py-2 text-right tabular-nums">
                    {totalAppraisedPaise > 0n ? formatINR(Number(totalAppraisedPaise) / 100) : "—"}
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>

          {/* Financial Summary & Words */}
          <div className="border-y border-neutral-400 py-3 text-xs print:break-inside-avoid">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <span className="text-sm font-medium text-neutral-900">
                Principal Loan Amount Disbursed:
              </span>
              <span className="text-xl font-semibold text-neutral-950">
                {formatINR(principalRupees)}
              </span>
            </div>
            <p className="mt-2 text-xs text-neutral-700">
              Amount in words: <span className="font-medium not-italic">{principalWords}</span>
            </p>
            <p className="mt-1 text-[11px] text-neutral-600">
              Interest Rate: <strong>{data.rate}% per month</strong> simple interest computed
              strictly on 30-day billing periods.
            </p>
          </div>

          {/* Statutory Terms & Conditions */}
          <div className="mt-3 space-y-1 text-[11px] leading-relaxed text-neutral-700">
            <p className="font-medium text-neutral-900">Statutory Notice & Conditions of Pledge:</p>
            <ol className="list-decimal space-y-0.5 pl-4">
              <li>
                Pledged articles are redeemable within one year (12 months) from the pledge date
                with applicable statutory grace period under the State Pawn Brokers Act.
              </li>
              <li>
                Production of this original Pawn Ticket is compulsory at the time of making
                repayments or redeeming the pledged collateral.
              </li>
              <li>
                Simple interest is charged on a 30-day billing period basis. Any fraction of a
                started billing period is computed under statutory conventions.
              </li>
              <li>
                The pawnbroker shall not sell or dispose of pledged articles without issuing
                statutory legal notice and complying with prescribed public auction rules.
              </li>
              <li>
                Upon loss of this ticket, immediate written notice with proof of identity must be
                lodged with the pawnbroker.
              </li>
            </ol>
            {data.termsAndConditions && (
              <p className="mt-2 border-t border-neutral-200 pt-1 italic text-neutral-700">
                Special terms: {data.termsAndConditions}
              </p>
            )}
          </div>

          {/* Signature Blocks */}
          <div className="mt-8 grid grid-cols-2 gap-12 pt-8 text-center text-xs print:break-inside-avoid">
            <div className="border-t border-neutral-800 pt-2">
              <span className="block font-medium text-neutral-900">
                Signature / LTI of Borrower
              </span>
              <span className="mt-0.5 block text-[10px] text-neutral-500">
                (I agree to the terms, valuation & principal advanced)
              </span>
            </div>
            <div className="border-t border-neutral-800 pt-2">
              <span className="block font-medium text-neutral-900">
                For {data.shopName || "Pawnbroker"}
              </span>
              <span className="mt-0.5 block text-[10px] text-neutral-500">
                Authorized Signatory
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

/**
 * Standard Payment Receipt print view.
 */
export function PrintablePaymentReceiptDialog({
  data,
  onClose,
}: {
  data: PrintableReceiptData;
  onClose: () => void;
}) {
  const amountRupees = Number(data.amountPaise) / 100;
  const amountWords = formatIndianRupeesInWords(amountRupees);
  const principalPaidRupees = data.principalPaidPaise
    ? Number(data.principalPaidPaise) / 100
    : null;
  const interestPaidRupees = data.interestPaidPaise ? Number(data.interestPaidPaise) / 100 : null;
  const remainingRupees = data.remainingPrincipalPaise
    ? Number(data.remainingPrincipalPaise) / 100
    : null;

  const handlePrint = () => {
    window.print();
  };

  useEffect(() => {
    function handleKeyDown(e: KeyboardEvent) {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "p") {
        e.preventDefault();
        window.print();
      } else if (e.key === "Escape") {
        onClose();
      }
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [onClose]);

  return (
    <div className="girvii-print-dialog fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4 print:static print:bg-transparent print:p-0">
      <style>{`
        @media print {
          @page {
            size: A4 portrait;
            margin: 12mm;
          }
          html, body {
            background: #ffffff !important;
            color: #000000 !important;
            height: auto !important;
            overflow: visible !important;
          }
          body * {
            visibility: hidden;
          }
          .no-print, .no-print * {
            display: none !important;
          }
          #girvii-print-receipt, #girvii-print-receipt * {
            visibility: visible !important;
          }
          .girvii-print-dialog, .girvii-print-frame {
            position: static !important;
            display: block !important;
            height: auto !important;
            max-height: none !important;
            max-width: none !important;
            overflow: visible !important;
            box-shadow: none !important;
            border: 0 !important;
          }
          #girvii-print-receipt thead { display: table-header-group; }
          #girvii-print-receipt tr { break-inside: avoid; }
          #girvii-print-receipt {
            position: absolute !important;
            left: 0 !important;
            top: 0 !important;
            width: 100% !important;
            margin: 0 !important;
            padding: 0 !important;
            border: none !important;
            box-shadow: none !important;
            background: #ffffff !important;
            color: #000000 !important;
            overflow: visible !important;
          }
        }
      `}</style>

      <div className="girvii-print-frame border-border relative max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-md border bg-white shadow-lg print:max-h-none print:w-full print:border-none print:shadow-none">
        <div className="border-border no-print sticky top-0 z-10 flex items-center justify-between border-b bg-white px-5 py-3">
          <span className="text-sm font-medium text-neutral-900">Print Payment Receipt</span>
          <div className="flex items-center gap-2">
            <Button
              onClick={handlePrint}
              size="sm"
              className="h-8 gap-1.5 bg-neutral-900 font-medium text-white hover:bg-neutral-800"
            >
              <Printer className="h-3.5 w-3.5" /> Print
            </Button>
            <Button variant="outline" size="sm" onClick={onClose} className="h-8 px-2.5">
              <X className="h-3.5 w-3.5" />
            </Button>
          </div>
        </div>

        <div
          id="girvii-print-receipt"
          className="bg-white p-6 font-sans text-neutral-900 sm:p-8 print:p-0"
        >
          <div className="border-b border-neutral-900 pb-3">
            <h2 className="text-xl font-semibold text-neutral-950">{data.shopName}</h2>
            {data.shopAddress && (
              <p className="mt-0.5 text-xs text-neutral-600">{data.shopAddress}</p>
            )}
            {data.shopPhone && <p className="text-xs text-neutral-600">Phone: {data.shopPhone}</p>}
            {data.licenseNumber && (
              <p className="text-xs text-neutral-600">License No: {data.licenseNumber}</p>
            )}
            <div className="mt-3 text-sm font-semibold text-neutral-900">
              Repayment Voucher / Receipt
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2 border-b border-neutral-300 py-3 text-xs">
            <div>
              <span className="block font-semibold text-neutral-500">Receipt Number</span>
              <span className="font-medium tabular-nums text-neutral-900">
                {data.receiptNumber}
              </span>
            </div>
            <div>
              <span className="block font-semibold text-neutral-500">Payment Date</span>
              <span className="font-medium text-neutral-900">{data.paymentDate}</span>
            </div>
            <div>
              <span className="block font-semibold text-neutral-500">Pawn Ticket No</span>
              <span className="font-medium text-neutral-900">{data.ticketReference}</span>
            </div>
            <div>
              <span className="block font-semibold text-neutral-500">Customer Name</span>
              <span className="font-medium text-neutral-900">{data.customerName}</span>
            </div>
          </div>

          <div className="my-3 border-b border-neutral-300 pb-3 print:break-inside-avoid">
            <span className="text-xs font-medium text-neutral-600">Total Amount Received</span>
            <div className="mt-0.5 text-2xl font-semibold text-neutral-950">
              {formatINR(amountRupees)}
            </div>
            <p className="mt-1 text-xs font-medium italic text-neutral-700">{amountWords}</p>
          </div>

          <div className="space-y-1.5 border-b border-neutral-300 pb-3 text-xs">
            <div className="flex justify-between">
              <span className="text-neutral-600">Payment Method:</span>
              <span className="font-semibold capitalize text-neutral-900">
                {data.paymentMethod}
              </span>
            </div>
            {data.transactionReference && (
              <div className="flex justify-between">
                <span className="text-neutral-600">Transaction Reference:</span>
                <span className="tabular-nums text-neutral-900">{data.transactionReference}</span>
              </div>
            )}
            {interestPaidRupees !== null && (
              <div className="flex justify-between text-neutral-700">
                <span>Interest Allocation:</span>
                <span className="tabular-nums">{formatINR(interestPaidRupees)}</span>
              </div>
            )}
            {principalPaidRupees !== null && (
              <div className="flex justify-between text-neutral-700">
                <span>Principal Reduction:</span>
                <span className="tabular-nums">{formatINR(principalPaidRupees)}</span>
              </div>
            )}
            {remainingRupees !== null && (
              <div className="flex justify-between border-t border-neutral-200 pt-1 font-medium text-neutral-900">
                <span>Remaining Principal Balance:</span>
                <span className="tabular-nums">{formatINR(remainingRupees)}</span>
              </div>
            )}
            {data.isSettled && (
              <div className="mt-2 text-xs font-semibold text-neutral-900">
                Loan Fully Settled & Closed
              </div>
            )}
          </div>

          <div className="mt-8 flex items-end justify-between pt-4 text-xs text-neutral-600 print:break-inside-avoid">
            <div>
              <p className="text-[10px]">Thank you for your business.</p>
              <p className="text-[9px] text-neutral-400">Keep this receipt for your records.</p>
            </div>
            <div className="text-center">
              <div className="mb-1 w-32 border-b border-neutral-800 pb-1"></div>
              <span className="text-[11px] font-semibold text-neutral-900">Authorized Cashier</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
