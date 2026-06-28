import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react'
import {
  createUserWithEmailAndPassword,
  deleteUser,
  onAuthStateChanged,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signOut,
} from 'firebase/auth'
import {
  collection,
  doc,
  getDoc,
  serverTimestamp,
  setDoc,
  updateDoc,
  writeBatch,
} from 'firebase/firestore'
import { auth, db } from '../services/firebase'
import { COLLECTIONS, ROLES } from '../utils/constants'
import { isEmailInSuperAdminList, parseSuperAdminEmailList } from '../utils/authHelpers'

const AuthContext = createContext(null)

function superAdminEmails() {
  return parseSuperAdminEmailList(import.meta.env.VITE_SUPER_ADMIN_EMAILS)
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null)
  const [profile, setProfile] = useState(null)
  const [loading, setLoading] = useState(true)

  const loadProfile = useCallback(async (firebaseUser) => {
    if (!firebaseUser) {
      setProfile(null)
      return
    }
    const ref = doc(db, COLLECTIONS.USERS, firebaseUser.uid)
    const snap = await getDoc(ref)
    if (snap.exists()) {
      setProfile(snap.data())
      return
    }
    setProfile(null)
  }, [])

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (u) => {
      setUser(u)
      if (u) await loadProfile(u)
      else setProfile(null)
      setLoading(false)
    })
    return unsub
  }, [loadProfile])

  const login = useCallback(async (email, password) => {
    await signInWithEmailAndPassword(auth, email, password)
  }, [])

  const logout = useCallback(async () => {
    await signOut(auth)
  }, [])

  const resetPassword = useCallback(async (email) => {
    await sendPasswordResetEmail(auth, email)
  }, [])

  /**
   * Company registration: Database Auth user + company doc + admin profile.
   */
  const registerCompany = useCallback(
    async ({ email, password, fullName, companyName, industry }) => {
      const cred = await createUserWithEmailAndPassword(auth, email, password)
      const { user: fu } = cred
      const isSuper = isEmailInSuperAdminList(email, superAdminEmails())

      try {
        if (isSuper) {
          await setDoc(doc(db, COLLECTIONS.USERS, fu.uid), {
            uid: fu.uid,
            companyId: null,
            role: ROLES.SUPER_ADMIN,
            fullName,
            email,
            department: 'Platform',
            createdAt: serverTimestamp(),
          })
          await loadProfile(fu)
          return { companyId: null, role: ROLES.SUPER_ADMIN }
        }

        const companyRef = doc(collection(db, COLLECTIONS.COMPANIES))
        const userRef = doc(db, COLLECTIONS.USERS, fu.uid)
        const batch = writeBatch(db)
        /* Database rules: companies/* must precede users/* so company exists when user create is checked */
        batch.set(companyRef, {
          companyId: companyRef.id,
          companyName: companyName?.trim() || 'Unnamed company',
          industry: industry || 'Manufacturing',
          subscriptionPlan: 'trial',
          createdAt: serverTimestamp(),
        })
        batch.set(userRef, {
          uid: fu.uid,
          companyId: companyRef.id,
          role: ROLES.COMPANY_ADMIN,
          fullName,
          email,
          department: 'Administration',
          createdAt: serverTimestamp(),
        })
        await batch.commit()
        await loadProfile(fu)
        return { companyId: companyRef.id, role: ROLES.COMPANY_ADMIN }
      } catch (err) {
        try {
          await deleteUser(fu)
        } catch {
          /* cleanup best-effort */
        }
        throw err
      }
    },
    [loadProfile],
  )

  /**
   * Invite-based registration for operators / supervisors.
   */
  const registerWithInvite = useCallback(
    async ({ email, password, fullName, invite }) => {
      const cred = await createUserWithEmailAndPassword(auth, email, password)
      const { user: fu } = cred
      try {
        await setDoc(doc(db, COLLECTIONS.USERS, fu.uid), {
          uid: fu.uid,
          companyId: invite.companyId,
          role: invite.role || ROLES.OPERATOR,
          fullName,
          email,
          department: invite.department || 'Operations',
          createdAt: serverTimestamp(),
          invitedBy: invite.invitedBy || null,
        })
        await updateDoc(doc(db, COLLECTIONS.INVITES, invite.token), {
          used: true,
          usedAt: serverTimestamp(),
          usedByUid: fu.uid,
        })
        await loadProfile(fu)
      } catch (err) {
        try {
          await deleteUser(fu)
        } catch {
          /* noop */
        }
        throw err
      }
    },
    [loadProfile],
  )

  const refreshProfile = useCallback(async () => {
    if (auth.currentUser) await loadProfile(auth.currentUser)
  }, [loadProfile])

  const value = useMemo(
    () => ({
      user,
      profile,
      loading,
      login,
      logout,
      resetPassword,
      registerCompany,
      registerWithInvite,
      refreshProfile,
      isAuthenticated: !!user,
      role: profile?.role || null,
      companyId: profile?.companyId ?? null,
    }),
    [
      user,
      profile,
      loading,
      login,
      logout,
      resetPassword,
      registerCompany,
      registerWithInvite,
      refreshProfile,
    ],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth() {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be used within AuthProvider')
  return ctx
}
