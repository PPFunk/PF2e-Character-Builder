// The free Firebase project that holds player accounts and their saved characters and campaigns.
// These values are meant to be public (every Firebase web app ships them); the database rules in
// firestore.rules are what keep each player's things private.
// null = accounts are switched off and the Account button stays hidden.
import type { FirebaseOptions } from 'firebase/app';

export const CLOUD_CONFIG: FirebaseOptions | null = null;
