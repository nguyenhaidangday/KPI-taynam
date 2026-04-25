import * as admin from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';
import * as fs from 'fs';

const config = JSON.parse(fs.readFileSync('./firebase-applet-config.json', 'utf-8'));

try {
  admin.initializeApp({ projectId: config.projectId });
} catch (e) {}

const db = getFirestore(config.firestoreDatabaseId);

async function run() {
  const usersRef = db.collection('users');
  const usersSnap = await usersRef.get();
  
  const userMap: Record<string, any> = {};
  usersSnap.forEach(d => { userMap[d.id] = { id: d.id, ...d.data() }; });
  
  const usersByFullName: Record<string, any> = {};
  usersSnap.forEach(d => { if (d.data().fullName) usersByFullName[d.data().fullName] = d.data(); });

  const tasksRef = db.collection('tasks');
  const tasksSnap = await tasksRef.get();
  
  let count = 0;
  for (const t of tasksSnap.docs) {
    const data = t.data();
    if (!data.assigneeEmail && data.assigneeId) {
       let user = userMap[data.assigneeId];
       if (!user && data.assigneeName) {
         user = usersByFullName[data.assigneeName];
       }
       if (user && user.email) {
         await t.ref.update({ assigneeEmail: user.email, assigneeName: user.fullName });
         count++;
         console.log(`Updated task ${t.id} with email ${user.email}`);
       }
    }
  }
  console.log(`Fixed ${count} tasks`);
}

run().catch(console.error);
