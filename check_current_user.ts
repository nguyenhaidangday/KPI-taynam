
import { initializeApp } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';

const app = initializeApp({
  projectId: "gen-lang-client-0560513542"
});

const db = getFirestore(app, "ai-studio-e28f2d78-fea4-44fe-9ba6-3b0b19a8c469");

async function checkUser(email: string) {
  const snapshot = await db.collection('users').where('email', '==', email).get();
  if (snapshot.empty) {
    console.log('No user found with email:', email);
    return;
  }
  snapshot.forEach(doc => {
    console.log('User found:', doc.id, doc.data());
  });
}

checkUser('nguyen.haidangday@gmail.com');
