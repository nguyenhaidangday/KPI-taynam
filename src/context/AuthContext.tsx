import React, { createContext, useContext, useEffect, useState } from 'react';
import { 
  onAuthStateChanged, 
  User, 
  signInWithPopup, 
  signOut,
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword
} from 'firebase/auth';
import { doc, getDoc, setDoc, serverTimestamp, collection, query, where, getDocs, deleteDoc } from 'firebase/firestore';
import { auth, db, googleProvider } from '../lib/firebase';
import { UserProfile, UserRole } from '../types';

interface AuthContextType {
  user: User | null;
  profile: UserProfile | null;
  loading: boolean;
  loginWithGoogle: () => Promise<void>;
  logout: () => Promise<void>;
  register: (email: string, pass: string, data: Partial<UserProfile>) => Promise<void>;
  login: (email: string, pass: string) => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      setUser(user);
      if (user) {
        const docRef = doc(db, 'users', user.uid);
        let docSnap = await getDoc(docRef);
        let currentProfileData = docSnap.exists() ? docSnap.data() as UserProfile : null;
        
        if (user.email) {
          // Always check if there's an "orphaned" doc with this email (created by admin or with different ID)
          try {
            const q = query(collection(db, 'users'), where('email', '==', user.email));
            const querySnap = await getDocs(q);
            
            let betterDoc = null;
            for (const d of querySnap.docs) {
              if (d.id !== user.uid) {
                const dData = d.data() as UserProfile;
                // If this orphaned doc is active or has more data than current UID-based doc
                if (dData.status === 'active' || (!currentProfileData || currentProfileData.status === 'pending')) {
                   betterDoc = { id: d.id, data: dData };
                   break; 
                }
              }
            }

            if (betterDoc) {
              console.log("Merging orphaned profile for:", user.email);
              // Merge: Prefer betterDoc data but keep correct UID
              const mergedData = { 
                ...currentProfileData, 
                ...betterDoc.data, 
                uid: user.uid, 
                updatedAt: serverTimestamp() 
              };
              await setDoc(docRef, mergedData);
              // Delete Old/Orphaned Doc
              try { await deleteDoc(doc(db, 'users', betterDoc.id)); } catch(e) { console.error("Clean up error:", e); }
              docSnap = await getDoc(docRef);
            }
          } catch (e) {
            console.error("Error looking up orphaned profile:", e);
          }
        }

        if (docSnap.exists()) {
          setProfile({ uid: user.uid, ...docSnap.data() } as UserProfile);
        } else {
          // If authenticated but no profile, create a default one
          // This handles the case where loginWithGoogle might have a race condition
          const isInitialAdmin = user.email === 'nguyen.haidangday@gmail.com';
          const profileData = {
            uid: user.uid,
            fullName: user.displayName || '',
            email: user.email,
            unitId: isInitialAdmin ? 'u1' : '', 
            role: isInitialAdmin ? 'admin' : 'officer',
            status: isInitialAdmin ? 'active' : 'pending',
            position: isInitialAdmin ? 'Chưa cập nhật' : '',
            createdAt: serverTimestamp(),
          };
          await setDoc(docRef, profileData);
          setProfile(profileData as any);
        }
      } else {
        setProfile(null);
      }
      setLoading(false);
    });

    return () => unsubscribe();
  }, []);

  const loginWithGoogle = async () => {
    await signInWithPopup(auth, googleProvider);
    // Profile creation is handled by onAuthStateChanged
  };

  const logout = async () => {
    await signOut(auth);
  };

  const register = async (email: string, pass: string, data: Partial<UserProfile>) => {
    const res = await createUserWithEmailAndPassword(auth, email, pass);
    const user = res.user;
    const profileData = {
      uid: user.uid,
      fullName: data.fullName,
      email: user.email,
      unitId: data.unitId || '',
      role: 'officer' as UserRole, // Default low role
      status: 'pending',
      position: data.position || '',
      proposedRole: data.proposedRole || 'officer',
      createdAt: serverTimestamp(),
    };
    await setDoc(doc(db, 'users', user.uid), profileData);
  };

  const login = async (email: string, pass: string) => {
    await signInWithEmailAndPassword(auth, email, pass);
  };

  return (
    <AuthContext.Provider value={{ user, profile, loading, loginWithGoogle, logout, register, login }}>
      {children}
    </AuthContext.Provider>
  );
}

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};
