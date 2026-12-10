import { registerPlugin } from '@capacitor/core';

/** Android app only (android/.../phone/PhoneToolsPlugin.java): what the web view lacks. */
interface PhoneToolsPlugin {
  /** Android's contact picker for one number; no contacts permission. */
  pickContact(): Promise<{ cancelled?: true; name?: string; phone?: string }>;
  copyText(o: { text: string; label?: string }): Promise<void>;
}
export const PhoneTools = registerPlugin<PhoneToolsPlugin>('PhoneTools');

/** Android app only (android/.../auth/GoogleSignInPlugin.java): the phone's Google account picker. */
interface GoogleSignInPlugin {
  signIn(o: { clientId: string }): Promise<{ idToken: string }>;
}
export const GoogleSignIn = registerPlugin<GoogleSignInPlugin>('GoogleSignIn');
