/** Shapes shared by the account API routes, the server backend and the browser. */

export type OAuthProviderId = "google" | "discord";

export interface AccountUser {
  id: number;
  email: string;
  displayName: string;
  createdAt: string;
  /** Linked sign-in providers besides the email link. */
  providers: OAuthProviderId[];
}

export interface AccountMeResponse {
  user: AccountUser | null;
  /** Which social sign-in buttons are configured on this deployment. */
  providers: Record<OAuthProviderId, boolean>;
}

export interface MapProgressResponse {
  found: string[];
}

export interface MapProgressPatch {
  add?: string[];
  remove?: string[];
}

export const DISPLAY_NAME_MIN = 2;
export const DISPLAY_NAME_MAX = 32;
