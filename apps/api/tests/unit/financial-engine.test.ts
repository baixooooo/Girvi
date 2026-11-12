import {
  allocateRepayment,
  calculateBillingPeriods,
  calculateElapsedDays,
  calculateLoanQuote,
  monthlyInterestPaise,
  parseMonthlyRate,
} from "@girvii/contracts";
import { describe, expect, it } from "vitest";

describe("Financial Engine Unit Tests", () => {
  describe("Billing Period Calculations", () => {
    it("counts day 0 as 1 started billing period", () => {
      expect(calculateBillingPeriods(0)).toBe(1);
    });

    it("verifies exact monthly interest boundary days: 0, 1, 29, 30, 31, 59, 60, 61", () => {
      // Period 1: Days 0 through 30 (full 30 elapsed days)
      expect(calculateBillingPeriods(0)).toBe(1);
      expect(calculateBillingPeriods(1)).toBe(1);
      expect(calculateBillingPeriods(29)).toBe(1);
      expect(calculateBillingPeriods(30)).toBe(1);

      // Period 2: Days 31 through 60 (entering second 30-day period)
      expect(calculateBillingPeriods(31)).toBe(2);
      expect(calculateBillingPeriods(59)).toBe(2);
      expect(calculateBillingPeriods(60)).toBe(2);

      // Period 3: Days 61 through 90 (entering third 30-day period)
      expect(calculateBillingPeriods(61)).toBe(3);
    });

    it("counts days 1 through 30 as 1 billing period", () => {
      expect(calculateBillingPeriods(1)).toBe(1);
      expect(calculateBillingPeriods(15)).toBe(1);
      expect(calculateBillingPeriods(30)).toBe(1);
    });

    it("counts day 31 through 60 as 2 billing periods", () => {
      expect(calculateBillingPeriods(31)).toBe(2);
      expect(calculateBillingPeriods(40)).toBe(2);
      expect(calculateBillingPeriods(60)).toBe(2);
    });

    it("counts day 61 as entering 3 billing periods", () => {
      expect(calculateBillingPeriods(61)).toBe(3);
      expect(calculateBillingPeriods(90)).toBe(3);
    });

    it("correctly calculates elapsed calendar days", () => {
      expect(calculateElapsedDays("2026-01-01", "2026-01-01")).toBe(0);
      expect(calculateElapsedDays("2026-01-01", "2026-01-31")).toBe(30);
      expect(calculateElapsedDays("2026-01-01", "2026-02-10")).toBe(40);
    });
  });

  describe("Monthly Simple Interest Calculations (Exact BigInt Paise)", () => {
    it("parses monthly rate percentage into exact numerator and denominator", () => {
      expect(parseMonthlyRate("2")).toEqual({ numerator: 2n, denominator: 100n });
      expect(parseMonthlyRate("1.5")).toEqual({ numerator: 15n, denominator: 1000n });
      expect(parseMonthlyRate("1.75")).toEqual({ numerator: 175n, denominator: 10000n });
    });

    it("calculates exact monthly interest in paise with half-up rounding", () => {
      // ₹10,000 = 1,000,000 paise at 2% monthly -> ₹200.00 = 20,000 paise
      expect(monthlyInterestPaise(1_000_000n, "2")).toBe(20_000n);

      // ₹10,000 at 1.5% monthly -> ₹150.00 = 15,000 paise
      expect(monthlyInterestPaise(1_000_000n, "1.5")).toBe(15_000n);

      // ₹1,050.50 (105,050 paise) at 1.75% -> 105,050 * 0.0175 = 1,838.375 paise -> rounds to 1,838 paise
      expect(monthlyInterestPaise(105_050n, "1.75")).toBe(1_838n);
    });

    it("matches the user specification example for 40 days elapsed time", () => {
      // Principal: ₹10,000
      // Monthly interest: 2%
      // Elapsed time: 40 days
      // 2 billing periods -> ₹400 interest due before payments
      const quote = calculateLoanQuote({
        originalPrincipalPaise: 1_000_000n,
        outstandingPrincipalPaise: 1_000_000n,
        monthlyRatePercent: "2",
        pledgeDate: "2026-01-01",
        asOfDate: "2026-02-10", // 40 days later
        allocations: [],
      });

      expect(quote.elapsedDays).toBe(40);
      expect(quote.totalStartedPeriods).toBe(2);
      expect(quote.totalAccruedInterestPaise).toBe(40_000n); // ₹400.00
      expect(quote.outstandingInterestDuePaise).toBe(40_000n);
      expect(quote.outstandingPrincipalPaise).toBe(1_000_000n); // ₹10,000.00
      expect(quote.totalPayablePaise).toBe(1_040_000n); // ₹10,400.00
    });
  });

  describe("Repayment Allocation & Interest-First Rule", () => {
    it("allocates interest first and reduces principal only after interest is cleared", () => {
      // Specification example:
      // Outstanding principal: ₹10,000 (1,000,000 paise)
      // Outstanding interest: ₹400 (40,000 paise)
      // Customer pays: ₹3,000 (300,000 paise)
      const allocation = allocateRepayment(300_000n, 40_000n, 1_000_000n);

      expect(allocation.interestPaidPaise).toBe(40_000n); // ₹400 to interest
      expect(allocation.principalPaidPaise).toBe(260_000n); // ₹2,600 to principal
      expect(allocation.remainingInterestPaise).toBe(0n);
      expect(allocation.remainingPrincipalPaise).toBe(740_000n); // ₹7,400 remaining principal
    });

    it("does not permit partial principal repayment when interest is not fully cleared", () => {
      // Customer pays ₹300 against ₹400 interest
      const allocation = allocateRepayment(30_000n, 40_000n, 1_000_000n);

      expect(allocation.interestPaidPaise).toBe(30_000n); // ₹300 to interest
      expect(allocation.principalPaidPaise).toBe(0n); // ₹0 to principal
      expect(allocation.remainingInterestPaise).toBe(10_000n); // ₹100 remaining interest
      expect(allocation.remainingPrincipalPaise).toBe(1_000_000n); // ₹10,000 principal unchanged
    });

    it("rejects overpayments exceeding total balance due", () => {
      // Total due is ₹10,400. Customer attempts to pay ₹11,000
      expect(() => allocateRepayment(1_100_000n, 40_000n, 1_000_000n)).toThrowError(
        /exceeds total balance due/,
      );
    });

    it("applies the reduced principal to subsequent billing periods", () => {
      // After repaying ₹2,600 principal on Day 40, loan has ₹7,400 principal.
      // At Day 70 (3rd billing period started):
      // Period 1: ₹10,000 * 2% = ₹200
      // Period 2: ₹10,000 * 2% = ₹200
      // Period 3: ₹7,400 * 2% = ₹148
      // Total accrued = ₹548. Previous interest paid = ₹400.
      // Due today = ₹148 interest + ₹7,400 principal = ₹7,548.
      const quote = calculateLoanQuote({
        originalPrincipalPaise: 1_000_000n,
        outstandingPrincipalPaise: 740_000n,
        monthlyRatePercent: "2",
        pledgeDate: "2026-01-01",
        asOfDate: "2026-03-12", // 70 days later
        allocations: [
          {
            principalPaidPaise: 260_000n,
            interestPaidPaise: 40_000n,
            paymentDate: "2026-02-10",
          },
        ],
      });

      expect(quote.totalStartedPeriods).toBe(3);
      expect(quote.totalAccruedInterestPaise).toBe(54_800n); // ₹548
      expect(quote.totalInterestPaidPaise).toBe(40_000n); // ₹400
      expect(quote.outstandingInterestDuePaise).toBe(14_800n); // ₹148
      expect(quote.outstandingPrincipalPaise).toBe(740_000n); // ₹7,400
      expect(quote.totalPayablePaise).toBe(754_800n); // ₹7,548
    });

    it("guarantees repeatable quotes without state mutation", () => {
      const params = {
        originalPrincipalPaise: 500_000n,
        outstandingPrincipalPaise: 500_000n,
        monthlyRatePercent: "1.5",
        pledgeDate: "2026-05-01",
        asOfDate: "2026-06-15",
        allocations: [],
      };

      const quote1 = calculateLoanQuote(params);
      const quote2 = calculateLoanQuote(params);
      expect(quote1).toEqual(quote2);
    });

    it("verifies the user's exact specification example: partial repayment of ₹5,200 after first period", () => {
      // Original principal: ₹10,000 (1,000,000 paise)
      // Monthly interest: 2%
      // Customer pays ₹5,200 (520,000 paise) after the first chargeable period (Day 30)
      // ₹200 is allocated to interest.
      // ₹5,000 reduces principal.
      // Remaining principal: ₹5,000.
      const allocation = allocateRepayment(520_000n, 20_000n, 1_000_000n);
      expect(allocation.interestPaidPaise).toBe(20_000n); // ₹200.00
      expect(allocation.principalPaidPaise).toBe(500_000n); // ₹5,000.00
      expect(allocation.remainingInterestPaise).toBe(0n);
      expect(allocation.remainingPrincipalPaise).toBe(500_000n); // ₹5,000.00

      // Next eligible billing period (Day 40, inside Period 2):
      // Period 1 (Days 0-30): applicable principal = ₹10,000 -> interest = ₹200
      // Period 2 (Days 31-60): applicable principal = ₹5,000 -> interest = 2% of ₹5,000 = ₹100
      // Total accrued interest = ₹300
      // Previous interest paid = ₹200
      // Outstanding interest due = ₹100
      // Outstanding principal = ₹5,000
      // Total payable = ₹5,100
      const quote = calculateLoanQuote({
        originalPrincipalPaise: 1_000_000n,
        outstandingPrincipalPaise: 500_000n,
        monthlyRatePercent: "2",
        pledgeDate: "2026-01-01",
        asOfDate: "2026-02-10", // 40 days later (Period 2)
        allocations: [
          {
            principalPaidPaise: 500_000n,
            interestPaidPaise: 20_000n,
            paymentDate: "2026-01-31", // paid on Day 30
          },
        ],
      });

      expect(quote.totalStartedPeriods).toBe(2);
      expect(quote.periods[0]?.applicablePrincipalPaise).toBe(1_000_000n);
      expect(quote.periods[0]?.periodInterestPaise).toBe(20_000n);
      expect(quote.periods[1]?.applicablePrincipalPaise).toBe(500_000n);
      expect(quote.periods[1]?.periodInterestPaise).toBe(10_000n); // ₹100
      expect(quote.totalAccruedInterestPaise).toBe(30_000n); // ₹300
      expect(quote.totalInterestPaidPaise).toBe(20_000n); // ₹200
      expect(quote.outstandingInterestDuePaise).toBe(10_000n); // ₹100
      expect(quote.outstandingPrincipalPaise).toBe(500_000n); // ₹5,000
      expect(quote.totalPayablePaise).toBe(510_000n); // ₹5,100
    });

    it("tests multiple repayments across different periods without charging repaid interest again", () => {
      // 1. Initial Loan: ₹10,000 at 2% on 2026-01-01
      // 2. Repayment 1 on Day 30 (2026-01-31): ₹5,200 (clears ₹200 int, ₹5,000 prin). Remaining: ₹5,000
      // 3. Repayment 2 on Day 60 (2026-03-02): ₹2,100 (clears ₹100 int for Period 2, ₹2,000 prin). Remaining: ₹3,000
      // 4. Quote on Day 75 (2026-03-17, inside Period 3):
      //    Period 1: principal ₹10,000 -> int ₹200
      //    Period 2: principal ₹5,000  -> int ₹100
      //    Period 3: principal ₹3,000  -> int 2% of ₹3,000 = ₹60
      //    Total accrued interest = ₹360
      //    Total interest paid = ₹200 + ₹100 = ₹300
      //    Outstanding interest due = ₹60
      //    Outstanding principal = ₹3,000
      //    Total payable = ₹3,060
      const quote = calculateLoanQuote({
        originalPrincipalPaise: 1_000_000n,
        outstandingPrincipalPaise: 300_000n,
        monthlyRatePercent: "2",
        pledgeDate: "2026-01-01",
        asOfDate: "2026-03-17", // 75 days later -> 3 billing periods
        allocations: [
          {
            principalPaidPaise: 500_000n,
            interestPaidPaise: 20_000n,
            paymentDate: "2026-01-31", // Day 30
          },
          {
            principalPaidPaise: 200_000n,
            interestPaidPaise: 10_000n,
            paymentDate: "2026-03-02", // Day 60
          },
        ],
      });

      expect(quote.totalStartedPeriods).toBe(3);
      expect(quote.periods[0]?.applicablePrincipalPaise).toBe(1_000_000n);
      expect(quote.periods[0]?.periodInterestPaise).toBe(20_000n);
      expect(quote.periods[1]?.applicablePrincipalPaise).toBe(500_000n);
      expect(quote.periods[1]?.periodInterestPaise).toBe(10_000n);
      expect(quote.periods[2]?.applicablePrincipalPaise).toBe(300_000n);
      expect(quote.periods[2]?.periodInterestPaise).toBe(6_000n); // ₹60
      expect(quote.totalAccruedInterestPaise).toBe(36_000n); // ₹360
      expect(quote.totalInterestPaidPaise).toBe(30_000n); // ₹300
      expect(quote.outstandingInterestDuePaise).toBe(6_000n); // ₹60
      expect(quote.outstandingPrincipalPaise).toBe(300_000n); // ₹3,000
      expect(quote.totalPayablePaise).toBe(306_000n); // ₹3,060
    });
  });
});
