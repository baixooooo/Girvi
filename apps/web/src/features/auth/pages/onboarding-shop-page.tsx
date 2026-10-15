import { useUser } from "@clerk/clerk-react";
import { useQueryClient } from "@tanstack/react-query";
import * as React from "react";
import { useNavigate } from "react-router-dom";

import { apiClient } from "../../../lib/api-client.js";
import { AuthAlert } from "../components/auth-alert.js";
import { AuthButton } from "../components/auth-button.js";
import { AuthLayout } from "../components/auth-layout.js";
import { FormInput } from "../components/form-input.js";

export function OnboardingShopPage() {
  const { user: clerkUser } = useUser();
  const queryClient = useQueryClient();
  const navigate = useNavigate();

  const [shopName, setShopName] = React.useState("");
  const [shopCode, setShopCode] = React.useState("");

  const [generalError, setGeneralError] = React.useState<string | null>(null);
  const [nameError, setNameError] = React.useState<string | null>(null);
  const [shakeName, setShakeName] = React.useState(false);
  const [isSubmitting, setIsSubmitting] = React.useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setGeneralError(null);
    setNameError(null);

    if (!shopName.trim() || shopName.trim().length < 2) {
      setNameError("Enter a shop name (at least 2 characters).");
      setShakeName(true);
      setTimeout(() => setShakeName(false), 400);
      return;
    }

    setIsSubmitting(true);

    try {
      await apiClient.post("/api/v1/auth/shops", {
        name: shopName.trim(),
        code: shopCode.trim() ? shopCode.trim().toUpperCase() : undefined,
      });

      // Refresh current user and shop memberships in query cache
      await queryClient.invalidateQueries({ queryKey: ["auth", "me"] });

      navigate("/app", { replace: true });
    } catch (err: unknown) {
      const errorObj = err as {
        response?: { data?: { error?: { message?: string } } };
        message?: string;
      };
      setGeneralError(
        errorObj.response?.data?.error?.message ||
          errorObj.message ||
          "Failed to create pawnshop. Please verify your shop details.",
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <AuthLayout
      heading="Set up your pawnshop."
      supportingText="Add your shop details to get started."
    >
      <form onSubmit={handleSubmit} className="space-y-5" noValidate>
        {generalError && <AuthAlert type="error" message={generalError} />}

        {clerkUser?.primaryEmailAddress?.emailAddress && (
          <p className="text-center text-[13px] text-[#696D68]">
            Setting up primary shop for{" "}
            <strong className="text-[#20211F]">{clerkUser.primaryEmailAddress.emailAddress}</strong>
          </p>
        )}

        <FormInput
          id="shop-name"
          label="Shop name"
          type="text"
          required
          value={shopName}
          onChange={(e) => {
            setShopName(e.target.value);
            if (nameError) setNameError(null);
          }}
          placeholder="Enter your shop name"
          error={nameError ?? undefined}
          shake={shakeName}
          disabled={isSubmitting}
        />

        <div className="space-y-1.5">
          <FormInput
            id="shop-code"
            label="Shop code (optional)"
            type="text"
            maxLength={10}
            value={shopCode}
            onChange={(e) => setShopCode(e.target.value.toUpperCase())}
            placeholder="e.g. SLJ"
            disabled={isSubmitting}
            className="font-mono uppercase placeholder:font-sans placeholder:normal-case"
          />
          <p className="text-[13px] text-[#696D68]">
            Used as a prefix for pawn ticket numbers and pouches.
          </p>
        </div>

        <AuthButton
          type="submit"
          isLoading={isSubmitting}
          loadingText="Creating shop..."
          disabled={isSubmitting || !shopName.trim()}
          className="mt-2"
        >
          Create shop
        </AuthButton>
      </form>
    </AuthLayout>
  );
}
