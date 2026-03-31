import {
  User,
  createUserWithEmailAndPassword,
  initializeAuth,
  getReactNativePersistence,
  onAuthStateChanged,
  signInWithEmailAndPassword,
  signOut,
} from 'firebase/auth';
import { firebaseApp } from '../config/firebase';
import ReactNativeAsyncStorage from '@react-native-async-storage/async-storage';

export const auth = initializeAuth(firebaseApp, {
  persistence: getReactNativePersistence(ReactNativeAsyncStorage),
});

export const watchAuth = (onChange: (user: User | null) => void): (() => void) => {
  return onAuthStateChanged(auth, onChange);
};

export const loginWithEmail = async (email: string, password: string): Promise<void> => {
  await signInWithEmailAndPassword(auth, email.trim(), password);
};

export const registerWithEmail = async (email: string, password: string): Promise<void> => {
  await createUserWithEmailAndPassword(auth, email.trim(), password);
};

export const logout = async (): Promise<void> => {
  await signOut(auth);
};