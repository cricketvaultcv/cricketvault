export type SignupVerificationMethod = "phone" | "email";

/**
 * Email is the sole required account-verification channel. Phone numbers remain
 * optional profile/contact data and never determine community eligibility.
 */
export function getSignupVerificationMethod(_templateId?: string): SignupVerificationMethod {
  return "email";
}
