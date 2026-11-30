import { useClerk } from "@clerk/clerk-react";
import {
  ArrowLeft,
  ArrowRight,
  Building2,
  Check,
  LogOut,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import * as React from "react";
import { useNavigate } from "react-router-dom";

import { apiClient } from "../../lib/api-client.js";
import { AuthAlert } from "../auth/components/auth-alert.js";
import { AuthButton } from "../auth/components/auth-button.js";
import { FormInput } from "../auth/components/form-input.js";
import { useCurrentUser } from "../auth/hooks/use-current-user.js";

const INDIAN_STATES = [
  "Andhra Pradesh",
  "Arunachal Pradesh",
  "Assam",
  "Bihar",
  "Chhattisgarh",
  "Goa",
  "Gujarat",
  "Haryana",
  "Himachal Pradesh",
  "Jharkhand",
  "Karnataka",
  "Kerala",
  "Madhya Pradesh",
  "Maharashtra",
  "Manipur",
  "Meghalaya",
  "Mizoram",
  "Nagaland",
  "Odisha",
  "Punjab",
  "Rajasthan",
  "Sikkim",
  "Tamil Nadu",
  "Telangana",
  "Tripura",
  "Uttar Pradesh",
  "Uttarakhand",
  "West Bengal",
  "Delhi",
  "Puducherry",
  "Chandigarh",
];

const FEATURE_OPTIONS = [
  "Gold & Silver Loan Calculation",
  "Automated Interest Tracking",
  "Customer Verification & KYC",
  "SMS & WhatsApp Alerts",
  "Collateral Vault Management",
  "Multi-branch Consolidated Reporting",
];

const RECORD_METHODS = [
  {
    value: "paper",
    label: "Paper ledger & notebooks",
    desc: "Handwritten records and receipt books",
  },
  { value: "excel", label: "Excel or spreadsheets", desc: "Digital sheets with manual formulas" },
  {
    value: "software",
    label: "Legacy desktop software",
    desc: "Old Windows or offline shop software",
  },
  { value: "other", label: "Other / None", desc: "Starting new or hybrid processes" },
] as const;

export function OnboardingPage() {
  const { signOut } = useClerk();
  const navigate = useNavigate();
  const { user, onboardingProgress, refetch } = useCurrentUser();

  const [step, setStep] = React.useState<number>(1);
  const [direction, setDirection] = React.useState<1 | -1>(1);

  // Step 1: Business
  const [businessName, setBusinessName] = React.useState("");
  const [city, setCity] = React.useState("");
  const [state, setState] = React.useState("Tamil Nadu");
  const [shopCode, setShopCode] = React.useState("");

  // Step 2: Operations
  const [shopsCount, setShopsCount] = React.useState<"1" | "2-5" | "6-10" | "10+">("1");
  const [teamSize, setTeamSize] = React.useState<"1" | "2-5" | "6-10" | "10+">("1");
  const [recordMethod, setRecordMethod] = React.useState<"paper" | "excel" | "software" | "other">(
    "paper",
  );
  const [pawnVolume, setPawnVolume] = React.useState<
    "<500" | "500-2000" | "2000-5000" | "5000+" | ""
  >("500-2000");

  // Step 3: Survey
  const [interestedFeatures, setInterestedFeatures] = React.useState<string[]>([
    "Gold & Silver Loan Calculation",
    "Automated Interest Tracking",
  ]);
  const [discoverySource, setDiscoverySource] = React.useState<
    "google" | "referral" | "social" | "whatsapp" | "other"
  >("referral");
  const [challenges, setChallenges] = React.useState("");

  // Errors & Loading
  const [generalError, setGeneralError] = React.useState<string | null>(null);
  const [nameError, setNameError] = React.useState<string | null>(null);
  const [cityError, setCityError] = React.useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = React.useState(false);

  // Initialize draft data if present from server
  React.useEffect(() => {
    if (onboardingProgress) {
      if (onboardingProgress.step && onboardingProgress.step >= 1 && onboardingProgress.step <= 4) {
        setStep(onboardingProgress.step);
      }
      if (onboardingProgress.business) {
        setBusinessName(onboardingProgress.business.businessName || "");
        setCity(onboardingProgress.business.city || "");
        setState(onboardingProgress.business.state || "Tamil Nadu");
        setShopCode(onboardingProgress.business.shopCode || "");
      }
      if (onboardingProgress.operations) {
        setShopsCount(onboardingProgress.operations.shopsCount || "1");
        setTeamSize(onboardingProgress.operations.teamSize || "1");
        setRecordMethod(onboardingProgress.operations.recordMethod || "paper");
        if (onboardingProgress.operations.pawnVolume) {
          setPawnVolume(onboardingProgress.operations.pawnVolume);
        }
      }
      if (onboardingProgress.survey) {
        if (onboardingProgress.survey.interestedFeatures?.length) {
          setInterestedFeatures(onboardingProgress.survey.interestedFeatures);
        }
        if (onboardingProgress.survey.discoverySource) {
          setDiscoverySource(onboardingProgress.survey.discoverySource);
        }
        if (onboardingProgress.survey.challenges) {
          setChallenges(onboardingProgress.survey.challenges);
        }
      }
    }
  }, [onboardingProgress]);

  const saveCurrentProgress = async (targetStep: number) => {
    try {
      const payload = {
        step: targetStep,
        business: {
          businessName: businessName.trim(),
          city: city.trim(),
          state: state.trim(),
          shopCode: shopCode.trim() ? shopCode.trim().toUpperCase() : undefined,
        },
        operations: {
          shopsCount,
          teamSize,
          recordMethod,
          pawnVolume: pawnVolume || undefined,
        },
        survey: {
          interestedFeatures,
          discoverySource,
          challenges: challenges.trim() || undefined,
        },
      };
      await apiClient.post("/api/v1/onboarding/progress", payload);
    } catch {
      // Background auto-save failures shouldn't block the UI
    }
  };

  const handleStep1Next = () => {
    setNameError(null);
    setCityError(null);
    setGeneralError(null);

    let hasError = false;
    if (!businessName.trim() || businessName.trim().length < 2) {
      setNameError("Enter your pawnshop or business name (at least 2 characters).");
      hasError = true;
    }
    if (!city.trim() || city.trim().length < 2) {
      setCityError("Enter your shop city.");
      hasError = true;
    }

    if (hasError) return;

    setDirection(1);
    setStep(2);
    void saveCurrentProgress(2);
  };

  const handleStep2Next = () => {
    setGeneralError(null);
    setDirection(1);
    setStep(3);
    void saveCurrentProgress(3);
  };

  const handleStep3Next = () => {
    setGeneralError(null);
    setDirection(1);
    setStep(4);
    void saveCurrentProgress(4);
  };

  const handleBack = () => {
    if (step > 1) {
      setDirection(-1);
      const prevStep = step - 1;
      setStep(prevStep);
      void saveCurrentProgress(prevStep);
    }
  };

  const handleSubmitEarlyAccess = async () => {
    if (isSubmitting) return;
    setIsSubmitting(true);
    setGeneralError(null);

    try {
      // 1. Ensure progress is fully saved first
      await saveCurrentProgress(4);

      // 2. Submit early access request
      await apiClient.post("/api/v1/onboarding/submit");

      // 3. Invalidate auth query so status changes to 'pending'
      refetch();

      // 4. Navigate to access-pending page
      navigate("/access-pending", { replace: true });
    } catch (err: unknown) {
      const errorObj = err as {
        response?: { data?: { error?: { message?: string } } };
        message?: string;
      };
      setGeneralError(
        errorObj.response?.data?.error?.message ||
          errorObj.message ||
          "Failed to submit early access request. Please try again.",
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleSignOut = async () => {
    await signOut();
    navigate("/login", { replace: true });
  };

  const toggleFeature = (feature: string) => {
    setInterestedFeatures((prev) =>
      prev.includes(feature) ? prev.filter((f) => f !== feature) : [...prev, feature],
    );
  };

  const slideVariants = {
    enter: (dir: number) => ({
      x: dir > 0 ? 30 : -30,
      opacity: 0,
    }),
    center: {
      x: 0,
      opacity: 1,
    },
    exit: (dir: number) => ({
      x: dir > 0 ? -30 : 30,
      opacity: 0,
    }),
  };

  return (
    <div className="flex min-h-screen flex-col bg-[#FAF9F6] text-[#20211F]">
      {/* Top Header */}
      <header className="border-b border-[#E4E4DF] bg-white px-4 py-3 sm:px-6">
        <div className="mx-auto flex max-w-4xl items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#242824] text-white">
              <svg
                width="18"
                height="18"
                viewBox="0 0 24 24"
                fill="none"
                xmlns="http://www.w3.org/2000/svg"
                aria-hidden="true"
              >
                <circle cx="12" cy="12" r="8" stroke="currentColor" strokeWidth="2.2" />
                <circle cx="12" cy="12" r="3.2" fill="#52765F" />
                <path d="M12 4V8" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
              </svg>
            </div>
            <span className="font-heading text-xl font-bold tracking-tight text-[#20211F]">
              Girvii
            </span>
          </div>

          <div className="flex items-center gap-3">
            <span className="hidden text-xs text-[#696D68] sm:inline-block">{user?.email}</span>
            <button
              type="button"
              onClick={handleSignOut}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#E4E4DF] bg-white px-3 py-1.5 text-xs font-semibold text-[#20211F] transition-colors hover:bg-[#FAF9F6]"
            >
              <LogOut className="h-3.5 w-3.5 text-[#696D68]" />
              <span>Sign out</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Container */}
      <main className="flex flex-1 items-center justify-center px-4 py-10 sm:px-6">
        <div className="w-full max-w-[540px]">
          {/* Step Indicator Header */}
          <div className="mb-6">
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold uppercase tracking-wider text-[#52765F]">
                Early Access Onboarding
              </span>
              <span className="font-medium text-[#696D68]">Step {step} of 4</span>
            </div>
            <div className="mt-2 flex h-1.5 w-full gap-1.5 overflow-hidden rounded-full bg-[#E4E4DF]">
              {[1, 2, 3, 4].map((s) => (
                <div
                  key={s}
                  className={`h-full flex-1 rounded-full transition-all duration-300 ${
                    s <= step ? "bg-[#52765F]" : "bg-transparent"
                  }`}
                />
              ))}
            </div>
          </div>

          {generalError && (
            <div className="mb-5">
              <AuthAlert type="error" message={generalError} />
            </div>
          )}

          {/* Form Card */}
          <div className="rounded-xl border border-[#E4E4DF] bg-white p-6 shadow-sm sm:p-8">
            <AnimatePresence mode="wait" custom={direction}>
              {/* STEP 1: YOUR BUSINESS */}
              {step === 1 && (
                <motion.div
                  key="step-1"
                  custom={direction}
                  variants={slideVariants}
                  initial="enter"
                  animate="center"
                  exit="exit"
                  transition={{ duration: 0.2 }}
                  className="space-y-6"
                >
                  <div className="space-y-1">
                    <h1 className="font-heading text-xl font-bold tracking-tight text-[#20211F]">
                      Tell us about your pawnshop.
                    </h1>
                    <p className="text-xs text-[#696D68]">
                      This will be your primary shop identity and loan receipt header.
                    </p>
                  </div>

                  <div className="space-y-4">
                    <FormInput
                      id="onboarding-business-name"
                      label="Pawnshop or business name"
                      type="text"
                      required
                      value={businessName}
                      onChange={(e) => {
                        setBusinessName(e.target.value);
                        if (nameError) setNameError(null);
                      }}
                      placeholder="e.g. Sri Lakshmi Pawn Brokers"
                      error={nameError ?? undefined}
                    />

                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                      <FormInput
                        id="onboarding-city"
                        label="City / Town"
                        type="text"
                        required
                        value={city}
                        onChange={(e) => {
                          setCity(e.target.value);
                          if (cityError) setCityError(null);
                        }}
                        placeholder="e.g. Madurai"
                        error={cityError ?? undefined}
                      />

                      <div className="space-y-1.5">
                        <label
                          htmlFor="onboarding-state"
                          className="block text-sm font-medium text-[#20211F]"
                        >
                          State / Territory <span className="text-[#52765F]">*</span>
                        </label>
                        <select
                          id="onboarding-state"
                          value={state}
                          onChange={(e) => setState(e.target.value)}
                          className="w-full rounded-lg border border-[#E4E4DF] bg-white px-3.5 py-2.5 text-sm text-[#20211F] transition-colors focus:border-[#52765F] focus:outline-none focus:ring-1 focus:ring-[#52765F]"
                        >
                          {INDIAN_STATES.map((st) => (
                            <option key={st} value={st}>
                              {st}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>

                    <div className="space-y-1">
                      <FormInput
                        id="onboarding-code"
                        label="Shop code (optional)"
                        type="text"
                        maxLength={8}
                        value={shopCode}
                        onChange={(e) => setShopCode(e.target.value.toUpperCase())}
                        placeholder="e.g. SLP"
                      />
                      <p className="text-[12px] text-[#696D68]">
                        Used as receipt & ticket prefix (e.g.,{" "}
                        <span className="font-mono">
                          {shopCode ? `${shopCode}-2026-001` : "SLP-2026-001"}
                        </span>
                        ).
                      </p>
                    </div>
                  </div>

                  <div className="pt-2">
                    <AuthButton type="button" onClick={handleStep1Next} className="w-full">
                      Continue to operations
                      <ArrowRight className="ml-2 h-4 w-4" />
                    </AuthButton>
                  </div>
                </motion.div>
              )}

              {/* STEP 2: YOUR OPERATIONS */}
              {step === 2 && (
                <motion.div
                  key="step-2"
                  custom={direction}
                  variants={slideVariants}
                  initial="enter"
                  animate="center"
                  exit="exit"
                  transition={{ duration: 0.2 }}
                  className="space-y-6"
                >
                  <div className="space-y-1">
                    <h1 className="font-heading text-xl font-bold tracking-tight text-[#20211F]">
                      How does your shop operate?
                    </h1>
                    <p className="text-xs text-[#696D68]">
                      Helps us tailor collateral vault parameters and team permissions.
                    </p>
                  </div>

                  <div className="space-y-5">
                    {/* Number of branches */}
                    <div className="space-y-2">
                      <label className="block text-sm font-medium text-[#20211F]">
                        Number of shop branches
                      </label>
                      <div className="grid grid-cols-4 gap-2">
                        {(["1", "2-5", "6-10", "10+"] as const).map((count) => (
                          <button
                            key={count}
                            type="button"
                            onClick={() => setShopsCount(count)}
                            className={`rounded-lg border px-3 py-2 text-center text-xs font-semibold transition-colors ${
                              shopsCount === count
                                ? "border-[#52765F] bg-[#EAF0E8] text-[#52765F]"
                                : "border-[#E4E4DF] bg-white text-[#20211F] hover:bg-[#FAF9F6]"
                            }`}
                          >
                            {count} {count === "1" ? "Branch" : "Branches"}
                          </button>
                        ))}
                      </div>
                    </div>

                    {/* Team size */}
                    <div className="space-y-2">
                      <label className="block text-sm font-medium text-[#20211F]">
                        Team size across all branches
                      </label>
                      <div className="grid grid-cols-4 gap-2">
                        {(["1", "2-5", "6-10", "10+"] as const).map((size) => (
                          <button
                            key={size}
                            type="button"
                            onClick={() => setTeamSize(size)}
                            className={`rounded-lg border px-3 py-2 text-center text-xs font-semibold transition-colors ${
                              teamSize === size
                                ? "border-[#52765F] bg-[#EAF0E8] text-[#52765F]"
                                : "border-[#E4E4DF] bg-white text-[#20211F] hover:bg-[#FAF9F6]"
                            }`}
                          >
                            {size} {size === "1" ? "Person" : "Staff"}
                          </button>
                        ))}
                      </div>
                    </div>

                    {/* Current Record Method */}
                    <div className="space-y-2">
                      <label className="block text-sm font-medium text-[#20211F]">
                        How do you currently record pledges & loans?
                      </label>
                      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                        {RECORD_METHODS.map((method) => (
                          <button
                            key={method.value}
                            type="button"
                            onClick={() => setRecordMethod(method.value)}
                            className={`flex flex-col items-start rounded-lg border p-3 text-left transition-colors ${
                              recordMethod === method.value
                                ? "border-[#52765F] bg-[#EAF0E8]"
                                : "border-[#E4E4DF] bg-white hover:bg-[#FAF9F6]"
                            }`}
                          >
                            <span className="text-xs font-semibold text-[#20211F]">
                              {method.label}
                            </span>
                            <span className="mt-0.5 text-[11px] text-[#696D68]">{method.desc}</span>
                          </button>
                        ))}
                      </div>
                    </div>

                    {/* Estimated Monthly Volume */}
                    <div className="space-y-2">
                      <label className="block text-sm font-medium text-[#20211F]">
                        Estimated monthly loan tickets (optional)
                      </label>
                      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                        {[
                          { val: "<500", label: "< 500" },
                          { val: "500-2000", label: "500 – 2k" },
                          { val: "2000-5000", label: "2k – 5k" },
                          { val: "5000+", label: "5,000+" },
                        ].map((vol) => (
                          <button
                            key={vol.val}
                            type="button"
                            onClick={() =>
                              setPawnVolume(vol.val as "<500" | "500-2000" | "2000-5000" | "5000+")
                            }
                            className={`rounded-lg border px-3 py-2 text-center text-xs font-semibold transition-colors ${
                              pawnVolume === vol.val
                                ? "border-[#52765F] bg-[#EAF0E8] text-[#52765F]"
                                : "border-[#E4E4DF] bg-white text-[#20211F] hover:bg-[#FAF9F6]"
                            }`}
                          >
                            {vol.label}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-3 pt-2">
                    <button
                      type="button"
                      onClick={handleBack}
                      className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-[#E4E4DF] bg-white px-4 py-2.5 text-xs font-semibold text-[#20211F] transition-colors hover:bg-[#FAF9F6]"
                    >
                      <ArrowLeft className="h-4 w-4" />
                      Back
                    </button>
                    <AuthButton type="button" onClick={handleStep2Next} className="flex-1">
                      Continue to features
                      <ArrowRight className="ml-2 h-4 w-4" />
                    </AuthButton>
                  </div>
                </motion.div>
              )}

              {/* STEP 3: SURVEY & INTERESTS */}
              {step === 3 && (
                <motion.div
                  key="step-3"
                  custom={direction}
                  variants={slideVariants}
                  initial="enter"
                  animate="center"
                  exit="exit"
                  transition={{ duration: 0.2 }}
                  className="space-y-6"
                >
                  <div className="space-y-1">
                    <h1 className="font-heading text-xl font-bold tracking-tight text-[#20211F]">
                      What matters most to your shop?
                    </h1>
                    <p className="text-xs text-[#696D68]">
                      Select the features and automations you plan to use first.
                    </p>
                  </div>

                  <div className="space-y-5">
                    {/* Feature Pills */}
                    <div className="space-y-2">
                      <label className="block text-sm font-medium text-[#20211F]">
                        Key capabilities of interest
                      </label>
                      <div className="flex flex-wrap gap-2">
                        {FEATURE_OPTIONS.map((feat) => {
                          const isSelected = interestedFeatures.includes(feat);
                          return (
                            <button
                              key={feat}
                              type="button"
                              onClick={() => toggleFeature(feat)}
                              className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium transition-colors ${
                                isSelected
                                  ? "border-[#52765F] bg-[#EAF0E8] text-[#52765F]"
                                  : "border-[#E4E4DF] bg-white text-[#696D68] hover:border-[#696D68] hover:text-[#20211F]"
                              }`}
                            >
                              {isSelected && <Check className="h-3 w-3" />}
                              <span>{feat}</span>
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    {/* Discovery Source */}
                    <div className="space-y-1.5">
                      <label
                        htmlFor="discovery-source"
                        className="block text-sm font-medium text-[#20211F]"
                      >
                        How did you hear about Girvii?
                      </label>
                      <select
                        id="discovery-source"
                        value={discoverySource}
                        onChange={(e) =>
                          setDiscoverySource(
                            e.target.value as
                              "google" | "referral" | "social" | "whatsapp" | "other",
                          )
                        }
                        className="w-full rounded-lg border border-[#E4E4DF] bg-white px-3.5 py-2.5 text-sm text-[#20211F] transition-colors focus:border-[#52765F] focus:outline-none focus:ring-1 focus:ring-[#52765F]"
                      >
                        <option value="referral">Word of mouth / Another jeweller</option>
                        <option value="google">Search / Google</option>
                        <option value="whatsapp">WhatsApp / Jeweller association</option>
                        <option value="social">Social media</option>
                        <option value="other">Other</option>
                      </select>
                    </div>

                    {/* Operational Challenges */}
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between">
                        <label
                          htmlFor="challenges"
                          className="block text-sm font-medium text-[#20211F]"
                        >
                          Biggest operational challenge (optional)
                        </label>
                        <span className="text-[11px] text-[#696D68]">{challenges.length}/500</span>
                      </div>
                      <textarea
                        id="challenges"
                        rows={3}
                        maxLength={500}
                        value={challenges}
                        onChange={(e) => setChallenges(e.target.value)}
                        placeholder="e.g., tracking complex compound interest, managing misplaced pawn vouchers, notifying borrowers..."
                        className="w-full rounded-lg border border-[#E4E4DF] bg-white px-3 py-2 text-xs text-[#20211F] transition-colors placeholder:text-[#696D68] focus:border-[#52765F] focus:outline-none focus:ring-1 focus:ring-[#52765F]"
                      />
                    </div>
                  </div>

                  <div className="flex items-center gap-3 pt-2">
                    <button
                      type="button"
                      onClick={handleBack}
                      className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-[#E4E4DF] bg-white px-4 py-2.5 text-xs font-semibold text-[#20211F] transition-colors hover:bg-[#FAF9F6]"
                    >
                      <ArrowLeft className="h-4 w-4" />
                      Back
                    </button>
                    <AuthButton type="button" onClick={handleStep3Next} className="flex-1">
                      Review & request access
                      <ArrowRight className="ml-2 h-4 w-4" />
                    </AuthButton>
                  </div>
                </motion.div>
              )}

              {/* STEP 4: REVIEW & CONFIRM */}
              {step === 4 && (
                <motion.div
                  key="step-4"
                  custom={direction}
                  variants={slideVariants}
                  initial="enter"
                  animate="center"
                  exit="exit"
                  transition={{ duration: 0.2 }}
                  className="space-y-6"
                >
                  <div className="space-y-1">
                    <h1 className="font-heading text-xl font-bold tracking-tight text-[#20211F]">
                      Confirm your business details.
                    </h1>
                    <p className="text-xs text-[#696D68]">
                      Verify your request before sending it to platform administrators.
                    </p>
                  </div>

                  {/* Summary Overview */}
                  <div className="divide-y divide-[#E4E4DF] rounded-lg border border-[#E4E4DF] bg-[#FAF9F6] p-4 text-xs">
                    <div className="flex items-center justify-between pb-3">
                      <div>
                        <span className="font-semibold text-[#20211F]">{businessName}</span>
                        <p className="text-[11px] text-[#696D68]">
                          {city}, {state} {shopCode && `• Code: ${shopCode}`}
                        </p>
                      </div>
                      <Building2 className="h-4 w-4 text-[#52765F]" />
                    </div>

                    <div className="grid grid-cols-2 gap-3 py-3 text-[11px]">
                      <div>
                        <span className="text-[#696D68]">Branches</span>
                        <p className="font-semibold text-[#20211F]">{shopsCount}</p>
                      </div>
                      <div>
                        <span className="text-[#696D68]">Staff Size</span>
                        <p className="font-semibold text-[#20211F]">{teamSize}</p>
                      </div>
                      <div>
                        <span className="text-[#696D68]">Current Method</span>
                        <p className="font-semibold capitalize text-[#20211F]">{recordMethod}</p>
                      </div>
                      <div>
                        <span className="text-[#696D68]">Est. Tickets</span>
                        <p className="font-semibold text-[#20211F]">{pawnVolume || "Standard"}</p>
                      </div>
                    </div>

                    {interestedFeatures.length > 0 && (
                      <div className="pt-3">
                        <span className="text-[11px] text-[#696D68]">Priority Features:</span>
                        <div className="mt-1 flex flex-wrap gap-1">
                          {interestedFeatures.map((feat) => (
                            <span
                              key={feat}
                              className="rounded border border-[#E4E4DF] bg-white px-2 py-0.5 text-[10px] font-medium text-[#20211F]"
                            >
                              {feat}
                            </span>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Cohort Onboarding Notice */}
                  <div className="rounded-lg border border-[#B5C8BC] bg-[#EAF0E8] p-4 text-xs">
                    <div className="flex items-start gap-2.5">
                      <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[#52765F]" />
                      <div className="space-y-1">
                        <p className="font-semibold text-[#20211F]">Controlled Cohort Review</p>
                        <p className="text-[11px] leading-relaxed text-[#696D68]">
                          Girvii is initially rolling out in controlled groups to provide direct
                          setup assistance and ensure safe loan data migration. You will receive an
                          email as soon as your workspace is provisioned.
                        </p>
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-3 pt-2">
                    <button
                      type="button"
                      onClick={handleBack}
                      disabled={isSubmitting}
                      className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-[#E4E4DF] bg-white px-4 py-2.5 text-xs font-semibold text-[#20211F] transition-colors hover:bg-[#FAF9F6] disabled:opacity-50"
                    >
                      <ArrowLeft className="h-4 w-4" />
                      Back
                    </button>
                    <AuthButton
                      type="button"
                      onClick={handleSubmitEarlyAccess}
                      isLoading={isSubmitting}
                      loadingText="Submitting request..."
                      className="flex-1"
                    >
                      Request early access
                      <Sparkles className="ml-2 h-4 w-4" />
                    </AuthButton>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </div>
      </main>
    </div>
  );
}
