import * as admin from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';
import * as fs from 'fs';

const config = JSON.parse(fs.readFileSync('./firebase-applet-config.json', 'utf-8'));

// Initialize with default credentials
try {
  admin.initializeApp({
    projectId: config.projectId,
  });
} catch (e) {
  // Already initialized
}

const db = getFirestore(config.firestoreDatabaseId);

async function run() {
  const email = 'nguyen999tai@gmail.com';
  console.log(`Searching for email: ${email} in database: ${config.firestoreDatabaseId}`);
  
  const snap = await db.collection('users').where('email', '==', email).get();
  
  if (snap.empty) {
    console.log("No user found with email:", email);
  } else {
    snap.forEach(doc => {
      console.log(JSON.stringify({ id: doc.id, ...doc.data() }, null, 2));
    });
  }
}

run().catch(console.error);
