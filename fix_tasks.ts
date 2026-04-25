import { initializeApp } from 'firebase/app';
import { getFirestore, collection, getDocs, updateDoc, doc, getDoc } from 'firebase/firestore';
import * as fs from 'fs';

const config = JSON.parse(fs.readFileSync('./firebase-applet-config.json', 'utf-8'));

const app = initializeApp(config);
const db = getFirestore(app, config.firestoreDatabaseId);

async function run() {
  const usersRef = collection(db, 'users');
  const usersSnap = await getDocs(usersRef);
  
  const userMap: Record<string, any> = {};
  usersSnap.forEach(d => { userMap[d.id] = { id: d.id, ...d.data() }; });
  
  // also find users by fullName
  const usersByFullName: Record<string, any> = {};
  usersSnap.forEach(d => { if (d.data().fullName) usersByFullName[d.data().fullName] = d.data(); });

  const tasksRef = collection(db, 'tasks');
  const tasksSnap = await getDocs(tasksRef);
  
  let count = 0;
  for (const t of tasksSnap.docs) {
    const data = t.data();
    if (!data.assigneeEmail && data.assigneeId) {
       // Look up user by assigneeId
       let user = userMap[data.assigneeId];
       if (!user && data.assigneeName) {
         // Maybe matched by name
         user = usersByFullName[data.assigneeName];
       }
       if (user && user.email) {
         await updateDoc(t.ref, { assigneeEmail: user.email, assigneeName: user.fullName });
         count++;
         console.log(`Updated task ${t.id} with email ${user.email}`);
       }
    }
  }
  console.log(`Fixed ${count} tasks`);
}

run().catch(console.error);
