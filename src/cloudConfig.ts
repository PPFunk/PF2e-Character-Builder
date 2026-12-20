// The free Firebase project that holds player accounts and their saved characters and campaigns
// (project "PF2e Character Builder", Spark plan, set up Dec 2026 in Will's Google account).
// These values are meant to be public (every Firebase web app ships them); the database rules in
// firestore.rules are what keep each player's things private.
// null = accounts are switched off and the Account button stays hidden.
import type { FirebaseOptions } from 'firebase/app';

export const CLOUD_CONFIG: FirebaseOptions | null = {
  apiKey: 'AIzaSyCMQ946hvyfn4JCsRDx3mGC8BJsa43F2lU',
  authDomain: 'pf2e-character-builder-76b61.firebaseapp.com',
  projectId: 'pf2e-character-builder-76b61',
  storageBucket: 'pf2e-character-builder-76b61.firebasestorage.app',
  messagingSenderId: '192950922708',
  appId: '1:192950922708:web:f07a407ca1bc4b13cb3a41',
};
