import { initializeApp } from 'firebase/app';
import { 
  getAuth, 
  createUserWithEmailAndPassword, 
  signInWithEmailAndPassword, 
  signOut,
  sendPasswordResetEmail,
  onAuthStateChanged,
  setPersistence,
  browserLocalPersistence
} from 'firebase/auth';
import { 
  getFirestore, 
  doc, 
  setDoc, 
  getDoc, 
  collection, 
  query, 
  where, 
  getDocs,
  updateDoc,
  deleteDoc,
  writeBatch,
  onSnapshot,
  Unsubscribe,
  QueryConstraint,
  orderBy
} from 'firebase/firestore';
import { Speler, Wedstrijd, CoachInvite, LeeftijdId } from '../types';

// Firebase Config
const firebaseConfig = {
  apiKey: "AIzaSyDOsTcZJr-8zfHd09adRKIw0GSe4YWj3zg",
  authDomain: "opstelling-manager.firebaseapp.com",
  projectId: "opstelling-manager",
  storageBucket: "opstelling-manager.firebasestorage.app",
  messagingSenderId: "891892185139",
  appId: "1:891892185139:web:ef03940adaa260df620b46",
  measurementId: "G-5PRWDN6BRG"
};

// Initialize Firebase
const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const db = getFirestore(app);

// Zet persistence zodat user ingelogd blijft
setPersistence(auth, browserLocalPersistence);

// ============================================
// TYPES & INTERFACES
// ============================================

export interface Coach {
  uid: string;
  email: string;
  naam: string;
  teamIds: string[];  // MULTI-TEAM SUPPORT
  standaardTeamId?: string;  // Team dat na inloggen opent
  rol: 'admin' | 'coach' | 'viewer';
  createdAt: string;
}

export interface Team {
  teamId: string;
  clubNaam: string;
  teamNaam: string;
  coaches: string[];
  vasteKeeperId?: number | null;  // Speler die standaard in het doel staat
  leeftijd?: LeeftijdId | null;  // Bepaalt het standaard speelveld en de speeltijd
  agendaUrl?: string | null;  // iCal-link met wedstrijden, bijv. van Sportlink
  createdAt: string;
  updatedAt: string;
}

export interface CoachInvite {
  inviteId: string;
  teamId: string;
  email: string;
  invitedBy: string;
  createdAt: string;
  status: 'pending' | 'accepted' | 'rejected';
}

// ============================================
// AUTHENTICATION FUNCTIES
// ============================================

export const registerCoach = async (email: string, password: string, naam: string): Promise<Coach> => {
  try {
    const userCredential = await createUserWithEmailAndPassword(auth, email, password);
    const user = userCredential.user;

    // Maak nieuw team aan
    const teamId = `team_${Date.now()}`;
    const now = new Date().toISOString();
    
    const team: Team = {
      teamId,
      clubNaam: 'Mijn Club',
      teamNaam: 'Team A',
      coaches: [user.uid],
      createdAt: now,
      updatedAt: now
    };

    await setDoc(doc(db, 'teams', teamId), team);

    // Maak coach profiel met multi-team support
    const coach: Coach = {
      uid: user.uid,
      email,
      naam,
      teamIds: [teamId],  // ARRAY voor meerdere teams
      rol: 'admin',
      createdAt: now
    };

    await setDoc(doc(db, 'coaches', user.uid), coach);

    return coach;
  } catch (error: any) {
    throw new Error(error.message);
  }
};

export const loginCoach = async (email: string, password: string): Promise<Coach> => {
  try {
    const userCredential = await signInWithEmailAndPassword(auth, email, password);
    const user = userCredential.user;

    let coachDoc = await getDoc(doc(db, 'coaches', user.uid));
    
    // Als coach document niet bestaat, maak het aan met DEFAULT TEAM
    if (!coachDoc.exists()) {
      // Maak default team aan voor deze coach
      const teamId = `team_${Date.now()}`;
      const now = new Date().toISOString();
      
      const defaultTeam: Team = {
        teamId,
        clubNaam: 'Mijn Club',
        teamNaam: 'Team A',
        coaches: [user.uid],
        createdAt: now,
        updatedAt: now
      };

      await setDoc(doc(db, 'teams', teamId), defaultTeam);

      // Maak coach profiel met het nieuwe team
      const coach: Coach = {
        uid: user.uid,
        email,
        naam: email.split('@')[0], // Default naam
        teamIds: [teamId],  // ✅ ASSIGN DEFAULT TEAM!
        rol: 'admin',
        createdAt: now
      };
      await setDoc(doc(db, 'coaches', user.uid), coach);
      return coach;
    }

    return coachDoc.data() as Coach;
  } catch (error: any) {
    throw new Error(error.message);
  }
};

export const saveStandaardTeam = async (uid: string, teamId: string): Promise<void> => {
  await updateDoc(doc(db, 'coaches', uid), { standaardTeamId: teamId });
};

export const resetWachtwoord = async (email: string): Promise<void> => {
  auth.languageCode = 'nl';
  await sendPasswordResetEmail(auth, email);
};

export const logoutCoach = async (): Promise<void> => {
  try {
    await signOut(auth);
  } catch (error: any) {
    throw new Error(error.message);
  }
};

export const getCurrentCoach = (callback: (coach: Coach | null) => void) => {
  return onAuthStateChanged(auth, async (user) => {
    if (user) {
      const coachDoc = await getDoc(doc(db, 'coaches', user.uid));
      if (coachDoc.exists()) {
        callback(coachDoc.data() as Coach);
      } else {
        callback(null);
      }
    } else {
      callback(null);
    }
  });
};

// ============================================
// TEAM FUNCTIES
// ============================================

export const getTeam = async (teamId: string): Promise<Team | null> => {
  try {
    const teamDoc = await getDoc(doc(db, 'teams', teamId));
    if (teamDoc.exists()) {
      return teamDoc.data() as Team;
    }
    return null;
  } catch (error) {
    console.error('Error getting team:', error);
    return null;
  }
};

export const updateTeam = async (teamId: string, updates: Partial<Team>): Promise<void> => {
  try {
    console.log('🔵 updateTeam called with teamId:', teamId, 'updates:', updates);
    await updateDoc(doc(db, 'teams', teamId), {
      ...updates,
      updatedAt: new Date().toISOString()
    });
    console.log('✅ updateTeam SUCCESS');
  } catch (error) {
    console.error('❌ Error updating team:', error);
    throw error;
  }
};

export const saveVasteKeeper = async (teamId: string, spelerId: number | null): Promise<void> => {
  await updateTeam(teamId, { vasteKeeperId: spelerId });
};

export const saveLeeftijd = async (teamId: string, leeftijd: LeeftijdId | null): Promise<void> => {
  await updateTeam(teamId, { leeftijd });
};

// Niet via updateTeam: die logt de gegevens, en in de link zit een persoonlijke code
export const saveAgendaUrl = async (teamId: string, agendaUrl: string | null): Promise<void> => {
  await updateDoc(doc(db, 'teams', teamId), { agendaUrl, updatedAt: new Date().toISOString() });
};

export const updateTeamInfo = async (teamId: string, clubNaam: string, teamNaam: string): Promise<void> => {
  try {
    await updateTeam(teamId, { clubNaam, teamNaam });
    console.log('✅ Team info opgeslagen:', clubNaam, teamNaam);
  } catch (error) {
    console.error('Error updating team info:', error);
    throw error;
  }
};

// ============================================
// SPELER FUNCTIES
// ============================================

export const addSpeler = async (teamId: string, speler: Speler): Promise<string> => {
  try {
    const spelerId = `speler_${speler.id}`;
    const docRef = doc(db, 'teams', teamId, 'spelers', spelerId);
    
    await setDoc(docRef, {
      ...speler,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    });
    
    return spelerId;
  } catch (error) {
    console.error('Error adding speler:', error);
    throw error;
  }
};

export const updateSpeler = async (teamId: string, spelerId: string, updates: Partial<Speler>): Promise<void> => {
  try {
    await updateDoc(doc(db, 'teams', teamId, 'spelers', spelerId), {
      ...updates,
      updatedAt: new Date().toISOString()
    });
  } catch (error) {
    console.error('Error updating speler:', error);
    throw error;
  }
};

export const deleteSpeler = async (teamId: string, spelerId: string): Promise<void> => {
  try {
    await deleteDoc(doc(db, 'teams', teamId, 'spelers', spelerId));
  } catch (error) {
    console.error('Error deleting speler:', error);
    throw error;
  }
};

export const getSpelers = async (teamId: string): Promise<Speler[]> => {
  try {
    const q = query(collection(db, 'teams', teamId, 'spelers'));
    const querySnapshot = await getDocs(q);
    return querySnapshot.docs.map(doc => doc.data() as Speler);
  } catch (error) {
    console.error('Error getting spelers:', error);
    return [];
  }
};

export const onSpelersChange = (teamId: string, callback: (spelers: Speler[]) => void): Unsubscribe => {
  const q = query(collection(db, 'teams', teamId, 'spelers'));
  return onSnapshot(q, (querySnapshot) => {
    const spelers = querySnapshot.docs.map(doc => doc.data() as Speler);
    callback(spelers);
  });
};

export const saveSpelersInBatch = async (teamId: string, spelers: Speler[]): Promise<void> => {
  try {
    const batch = writeBatch(db);
    
    spelers.forEach(speler => {
      const spelerId = `speler_${speler.id}`;
      const docRef = doc(db, 'teams', teamId, 'spelers', spelerId);
      
      // Verwijder undefined velden
      const spelerData: any = {
        id: speler.id,
        naam: speler.naam,
        type: speler.type || 'vast',
        updatedAt: new Date().toISOString()
      };
      
      // Voeg team toe als het bestaat
      if (speler.team) {
        spelerData.team = speler.team;
      }
      
      batch.set(docRef, spelerData, { merge: true });
    });
    
    await batch.commit();
    console.log('✅ Batch saved:', spelers.length, 'spelers');
  } catch (error) {
    console.error('Error saving spelers in batch:', error);
    throw error;
  }
};

// ============================================
// WEDSTRIJD FUNCTIES (DIRECT ONDER TEAM!)
// ============================================

export const addWedstrijd = async (teamId: string, wedstrijd: Wedstrijd): Promise<string> => {
  try {
    const wedstrijdId = `wedstrijd_${wedstrijd.id}`;
    const docRef = doc(db, 'teams', teamId, 'wedstrijden', wedstrijdId);
    
    await setDoc(docRef, {
      ...wedstrijd,
      isAfgelast: false,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    });
    
    return wedstrijdId;
  } catch (error) {
    console.error('Error adding wedstrijd:', error);
    throw error;
  }
};

export const updateWedstrijd = async (teamId: string, wedstrijdId: string, updates: Partial<Wedstrijd>): Promise<void> => {
  try {
    await updateDoc(doc(db, 'teams', teamId, 'wedstrijden', wedstrijdId), {
      ...updates,
      updatedAt: new Date().toISOString()
    });
  } catch (error) {
    console.error('Error updating wedstrijd:', error);
    throw error;
  }
};

export const deleteWedstrijd = async (teamId: string, wedstrijdId: string): Promise<void> => {
  try {
    const batch = writeBatch(db);
    batch.delete(doc(db, 'teams', teamId, 'wedstrijden', wedstrijdId));
    await batch.commit();
  } catch (error) {
    console.error('Error deleting wedstrijd:', error);
    throw error;
  }
};

export const getWedstrijden = async (
  teamId: string,
  type?: 'competitie' | 'oefenwedstrijd',
  sortOrder: 'asc' | 'desc' = 'desc'
): Promise<Wedstrijd[]> => {
  try {
    let constraints: QueryConstraint[] = [
      orderBy('datum', sortOrder === 'asc' ? 'asc' : 'desc')
    ];
    
    if (type) {
      constraints.push(where('type', '==', type));
    }
    
    const q = query(
      collection(db, 'teams', teamId, 'wedstrijden'),
      ...constraints
    );
    
    const querySnapshot = await getDocs(q);
    return querySnapshot.docs.map(doc => doc.data() as Wedstrijd);
  } catch (error) {
    console.error('Error getting wedstrijden:', error);
    return [];
  }
};

export const onWedstrijdenChange = (teamId: string, callback: (wedstrijden: Wedstrijd[]) => void): Unsubscribe => {
  const q = query(
    collection(db, 'teams', teamId, 'wedstrijden'),
    orderBy('datum', 'desc')
  );
  
  return onSnapshot(q, (querySnapshot) => {
    const wedstrijden = querySnapshot.docs.map(doc => doc.data() as Wedstrijd);
    callback(wedstrijden);
  });
};

export const saveWedstrijdenInBatch = async (teamId: string, wedstrijden: Wedstrijd[]): Promise<void> => {
  try {
    const batch = writeBatch(db);
    
    wedstrijden.forEach(wedstrijd => {
      const wedstrijdId = `wedstrijd_${wedstrijd.id}`;
      const docRef = doc(db, 'teams', teamId, 'wedstrijden', wedstrijdId);
      batch.set(docRef, {
        ...wedstrijd,
        updatedAt: new Date().toISOString()
      }, { merge: true });
    });
    
    await batch.commit();
    console.log('✅ Batch saved:', wedstrijden.length, 'wedstrijden');
  } catch (error) {
    console.error('Error saving wedstrijden in batch:', error);
    throw error;
  }
};

// ============================================
// KWARTEN FUNCTIES (DIRECT ONDER WEDSTRIJD!)
// ============================================

export const updateKwart = async (teamId: string, wedstrijdId: string, kwartNum: number, updates: any): Promise<void> => {
  try {
    await updateDoc(doc(db, 'teams', teamId, 'wedstrijden', wedstrijdId, 'kwarten', kwartNum.toString()), {
      ...updates,
      updatedAt: new Date().toISOString()
    });
  } catch (error) {
    console.error('Error updating kwart:', error);
    throw error;
  }
};

// ============================================
// STATISTIEKEN FUNCTIES (DIRECT ONDER TEAM!)
// ============================================

export const updateStatistieken = async (teamId: string, statistieken: any): Promise<void> => {
  try {
    await updateDoc(doc(db, 'statistieken', teamId), {
      ...statistieken,
      updatedAt: new Date().toISOString()
    });
  } catch (error) {
    console.error('Error updating statistieken:', error);
    throw error;
  }
};

export const getStatistieken = async (teamId: string): Promise<any> => {
  try {
    const docSnap = await getDoc(doc(db, 'statistieken', teamId));
    if (docSnap.exists()) {
      return docSnap.data();
    }
    return null;
  } catch (error) {
    console.error('Error getting statistieken:', error);
    return null;
  }
};

// ============================================
// COACH UITNODIGING FUNCTIES
// ============================================

export const inviteCoach = async (teamId: string, email: string, invitedByUid: string): Promise<string> => {
  try {
    const team = await getTeam(teamId);
    if (!team) throw new Error('Team not found');

    const now = new Date().toISOString();
    const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString(); // 7 days
    
    const inviteId = `invite_${Date.now()}`;
    
    const invite: CoachInvite = {
      inviteId,
      teamId,
      email,
      invitedBy: invitedByUid,
      createdAt: now,
      expiresAt,
      status: 'pending',
      teamNaam: team.teamNaam,
      clubNaam: team.clubNaam
    };

    await setDoc(doc(db, 'invites', inviteId), invite);
    console.log('✅ Invite created:', inviteId);
    
    return inviteId;
  } catch (error: any) {
    console.error('❌ Error creating invite:', error);
    throw new Error(error.message);
  }
};

export const getPendingInvites = async (email: string): Promise<CoachInvite[]> => {
  try {
    const q = query(
      collection(db, 'invites'),
      where('email', '==', email),
      where('status', '==', 'pending')
    );
    const querySnapshot = await getDocs(q);
    return querySnapshot.docs.map(doc => doc.data() as CoachInvite);
  } catch (error) {
    console.error('Error getting invites:', error);
    return [];
  }
};

/**
 * Get invite by ID and check if expired
 */
export const getInviteById = async (inviteId: string): Promise<CoachInvite | null> => {
  try {
    const inviteDoc = await getDoc(doc(db, 'invites', inviteId));
    
    if (!inviteDoc.exists()) {
      return null;
    }

    const invite = inviteDoc.data() as CoachInvite;
    
    // Check if expired
    const now = new Date();
    const expiresAt = new Date(invite.expiresAt);
    
    if (now > expiresAt) {
      console.log('⏰ Invite expired');
      return null; // Return null if expired
    }

    return invite;
  } catch (error: any) {
    console.error('❌ Error getting invite:', error);
    throw new Error(error.message);
  }
};

export const acceptInvite = async (inviteId: string, userUid: string, teamId: string): Promise<void> => {
  try {
    await updateDoc(doc(db, 'invites', inviteId), {
      status: 'accepted'
    });

    const team = await getTeam(teamId);
    if (team) {
      await updateTeam(teamId, {
        coaches: [...team.coaches, userUid]
      });
    }

    // Add teamId to coach's teamIds array
    const coachDoc = await getDoc(doc(db, 'coaches', userUid));
    if (coachDoc.exists()) {
      const coach = coachDoc.data() as Coach;
      if (!coach.teamIds.includes(teamId)) {
        await updateDoc(doc(db, 'coaches', userUid), {
          teamIds: [...coach.teamIds, teamId]
        });
      }
    }
  } catch (error) {
    console.error('Error accepting invite:', error);
    throw error;
  }
};

// ============================================
// LEGACY COMPATIBILITY
// ============================================

export const getTeamData = async (teamId: string) => {
  try {
    const team = await getTeam(teamId);
    const spelers = await getSpelers(teamId);
    const wedstrijden = await getWedstrijden(teamId);
    
    return {
      spelers,
      wedstrijden,
      clubNaam: team?.clubNaam || 'Mijn Club',
      teamNaam: team?.teamNaam || 'Team A'
    };
  } catch (error) {
    console.error('Error getting team data:', error);
    return {
      spelers: [],
      wedstrijden: [],
      clubNaam: 'Mijn Club',
      teamNaam: 'Team A'
    };
  }
};

export const saveSpelers = async (teamId: string, spelers: any[]): Promise<void> => {
  return saveSpelersInBatch(teamId, spelers);
};

export const saveWedstrijden = async (teamId: string, wedstrijden: any[]): Promise<void> => {
  return saveWedstrijdenInBatch(teamId, wedstrijden);
};

export const saveTeamInfo = async (teamId: string, clubNaam: string, teamNaam: string): Promise<void> => {
  return updateTeamInfo(teamId, clubNaam, teamNaam);
};

// ============================================
// CREATE NEW TEAM (voor TeamBeheer)
// ============================================

export const createTeam = async (uid: string, clubNaam: string, teamNaam: string): Promise<string> => {
  try {
    const teamId = `team_${Date.now()}`;
    const now = new Date().toISOString();
    
    const team: Team = {
      teamId,
      clubNaam,
      teamNaam,
      coaches: [uid],
      createdAt: now,
      updatedAt: now
    };

    // Maak team document aan
    await setDoc(doc(db, 'teams', teamId), team);
    console.log('✅ Team aangemaakt:', teamId, clubNaam, teamNaam);

    // Update coach profiel - voeg team toe aan teamIds
    const coachRef = doc(db, 'coaches', uid);
    const coachDoc = await getDoc(coachRef);
    
    if (coachDoc.exists()) {
      const currentTeamIds = coachDoc.data().teamIds || [];
      await updateDoc(coachRef, {
        teamIds: [...currentTeamIds, teamId]
      });
      console.log('✅ Coach profiel bijgewerkt met nieuw team');
    }

    return teamId;
  } catch (error) {
    console.error('❌ Error creating team:', error);
    throw error;
  }
};

// ✅ UPDATED: Delete team functie - verwijdert ALLES (spelers, wedstrijden, etc.)
export const deleteTeam = async (uid: string, teamId: string): Promise<void> => {
  try {
    console.log('🔵 Deleting team and all subcollections:', teamId);

    // Stap 1: Verwijder alle spelers
    try {
      const spelersSnapshot = await getDocs(collection(db, 'teams', teamId, 'spelers'));
      const spelersDeletePromises = spelersSnapshot.docs.map(doc => deleteDoc(doc.ref));
      await Promise.all(spelersDeletePromises);
      console.log('✅ Alle spelers verwijderd');
    } catch (error) {
      console.warn('⚠️ Error deleting spelers:', error);
    }

    // Stap 2: Verwijder alle wedstrijden (met kwarten en statistieken erin)
    try {
      const wedstrijdenSnapshot = await getDocs(collection(db, 'teams', teamId, 'wedstrijden'));
      
      for (const wedstrijdDoc of wedstrijdenSnapshot.docs) {
        const wedstrijdId = wedstrijdDoc.id;
        
        // Verwijder kwarten subcollection
        try {
          const kwartenSnapshot = await getDocs(
            collection(db, 'teams', teamId, 'wedstrijden', wedstrijdId, 'kwarten')
          );
          const kwartenDeletePromises = kwartenSnapshot.docs.map(doc => deleteDoc(doc.ref));
          await Promise.all(kwartenDeletePromises);
        } catch (err) {
          console.warn('⚠️ Error deleting kwarten:', err);
        }

        // Verwijder statistieken subcollection
        try {
          const statsSnapshot = await getDocs(
            collection(db, 'teams', teamId, 'wedstrijden', wedstrijdId, 'statistieken')
          );
          const statsDeletePromises = statsSnapshot.docs.map(doc => deleteDoc(doc.ref));
          await Promise.all(statsDeletePromises);
        } catch (err) {
          console.warn('⚠️ Error deleting statistieken:', err);
        }

        // Verwijder het wedstrijd document zelf
        await deleteDoc(wedstrijdDoc.ref);
      }
      console.log('✅ Alle wedstrijden en subcollections verwijderd');
    } catch (error) {
      console.warn('⚠️ Error deleting wedstrijden:', error);
    }

    // Stap 3: Verwijder team document zelf
    await deleteDoc(doc(db, 'teams', teamId));
    console.log('✅ Team document verwijderd');

    // Stap 4: Verwijder team uit coach profiel
    const coachRef = doc(db, 'coaches', uid);
    const coachDoc = await getDoc(coachRef);
    
    if (coachDoc.exists()) {
      const currentTeamIds = coachDoc.data().teamIds || [];
      const updatedTeamIds = currentTeamIds.filter((tId: string) => tId !== teamId);
      
      await updateDoc(coachRef, {
        teamIds: updatedTeamIds
      });
      console.log('✅ Coach profiel bijgewerkt - team verwijderd');
    }

    console.log('✅ Team volledig verwijderd (inclusief alle data)');
  } catch (error) {
    console.error('❌ Error deleting team:', error);
    throw error;
  }
};

/**
 * Revoke/delete an invite
 */
export const revokeInvite = async (inviteId: string): Promise<void> => {
  try {
    await deleteDoc(doc(db, 'invites', inviteId));
    console.log('✅ Invite revoked');
  } catch (error: any) {
    console.error('❌ Error revoking invite:', error);
    throw new Error(error.message);
  }
};

/**
 * Get all coaches for a team
 */
export const getTeamCoaches = async (teamId: string): Promise<Coach[]> => {
  try {
    const teamDoc = await getDoc(doc(db, 'teams', teamId));
    if (!teamDoc.exists()) {
      console.log('⚠️ Team not found');
      return [];
    }

    const team = teamDoc.data() as Team;
    if (!team.coaches || team.coaches.length === 0) {
      return [];
    }

    const coaches: Coach[] = [];
    for (const coachUid of team.coaches) {
      const coachDoc = await getDoc(doc(db, 'coaches', coachUid));
      if (coachDoc.exists()) {
        coaches.push(coachDoc.data() as Coach);
      }
    }

    console.log('✅ Loaded coaches:', coaches.length);
    return coaches;
  } catch (error: any) {
    console.error('❌ Error getting team coaches:', error);
    return []; // Return empty instead of throwing
  }
};

/**
 * Remove a coach from a team
 * Prevents self-removal
 */
export const removeCoachFromTeam = async (
  teamId: string,
  coachUid: string,
  currentUserUid: string
): Promise<void> => {
  try {
    // Prevent self-removal
    if (coachUid === currentUserUid) {
      throw new Error('Je kan jezelf niet uit het team verwijderen');
    }

    const batch = writeBatch(db);

    // 1. Remove from team.coaches
    const teamDoc = await getDoc(doc(db, 'teams', teamId));
    if (teamDoc.exists()) {
      const team = teamDoc.data() as Team;
      const updatedCoaches = team.coaches.filter(uid => uid !== coachUid);
      batch.update(doc(db, 'teams', teamId), {
        coaches: updatedCoaches
      });
    }

    // 2. Remove from coach.teamIds
    const coachDoc = await getDoc(doc(db, 'coaches', coachUid));
    if (coachDoc.exists()) {
      const coach = coachDoc.data() as Coach;
      const updatedTeamIds = coach.teamIds.filter(id => id !== teamId);
      batch.update(doc(db, 'coaches', coachUid), {
        teamIds: updatedTeamIds
      });
    }

    await batch.commit();
    console.log('✅ Coach removed from team');
  } catch (error: any) {
    console.error('❌ Error removing coach:', error);
    throw new Error(error.message);
  }
};

/**
 * Get all pending invites for a team
 */
export const getPendingInvitesByTeam = async (teamId: string): Promise<CoachInvite[]> => {
  try {
    const q = query(
      collection(db, 'invites'),
      where('teamId', '==', teamId),
      where('status', '==', 'pending')
    );
    
    const querySnapshot = await getDocs(q);
    const invites: CoachInvite[] = [];
    
    querySnapshot.forEach(doc => {
      const invite = doc.data() as CoachInvite;
      // Only include if not expired
      const now = new Date();
      const expiresAt = new Date(invite.expiresAt);
      if (now < expiresAt) {
        invites.push(invite);
      }
    });

    return invites;
  } catch (error: any) {
    console.error('❌ Error getting pending invites:', error);
    throw new Error(error.message);
  }
};


// ============================================
// COACH INVITES FUNCTIES (v3.1)
// ============================================

/**
 * Create a coach invite link
 * Returns the invite ID (voor link construction)
 */
