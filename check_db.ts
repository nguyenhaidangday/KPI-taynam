import { db } from './src/lib/firebase';
import { collection, getDocs } from 'firebase/firestore';

async function checkDb() {
  const collections = ['users', 'units', 'periods', 'indicators', 'tasks'];
  for (const c of collections) {
    const snap = await getDocs(collection(db, c));
    console.log(`Collection ${c}: ${snap.size} documents`);
    if (c === 'users') {
      snap.docs.forEach(d => {
        const u = d.data();
        console.log(`  User: ${u.email} - Status: ${u.status} - Role: ${u.role}`);
      });
    }
  }
}

checkDb().catch(console.error);
