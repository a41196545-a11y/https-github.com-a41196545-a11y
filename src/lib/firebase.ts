import { initializeApp } from "firebase/app";
import { getFirestore, collection, doc, getDoc, getDocs, setDoc, updateDoc, deleteDoc, query, orderBy } from "firebase/firestore";

// These values are safe to expose on the client-side as they are public Firebase configuration fields
const firebaseConfig = {
  projectId: "jumping-hologram-2sjh2",
  appId: "1:105741915438:web:104ac5de3852b5462316bf",
  apiKey: "AIzaSyBEOgsxRJrl3hgCEto_RpdxptqWH3Da33A",
  authDomain: "jumping-hologram-2sjh2.firebaseapp.com",
  storageBucket: "jumping-hologram-2sjh2.firebasestorage.app",
  messagingSenderId: "105741915438"
};

// Initialize Firebase
const app = initializeApp(firebaseConfig);

// Initialize Firestore with the specific custom database ID
export const db = getFirestore(app, "ai-studio-740d44c2-3a3a-4585-a447-c145df1de6e4");

export {
  collection,
  doc,
  getDoc,
  getDocs,
  setDoc,
  updateDoc,
  deleteDoc,
  query,
  orderBy
};
