import { initializeApp } from 'firebase/app';
import { getFirestore, collection, doc, setDoc, getDocs } from 'firebase/firestore';
import firebaseConfig from './firebase-applet-config.json' assert { type: 'json' };

const app = initializeApp(firebaseConfig);
const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);

async function seed() {
  console.log("Seeding data...");

  const units = [
    { id: 'u1', name: 'Văn phòng UBND', level: 1, status: 'active' },
    { id: 'u2', name: 'Sở Kế hoạch và Đầu tư', level: 1, status: 'active' },
    { id: 'u3', name: 'Sở Tài chính', level: 1, status: 'active' },
    { id: 'u4', name: 'Phòng Tổng hợp (VP UBND)', level: 2, parentId: 'u1', status: 'active' },
  ];

  for (const u of units) {
    await setDoc(doc(db, 'units', u.id), u);
  }

  const periods = [
    { id: 'p1', name: 'Quý I / 2024', year: 2024, quarter: 1, status: 'open', startDate: new Date('2024-01-01'), endDate: new Date('2024-03-31') },
    { id: 'p2', name: 'Quý II / 2024', year: 2024, quarter: 2, status: 'open', startDate: new Date('2024-04-01'), endDate: new Date('2024-06-30') },
  ];

  for (const p of periods) {
    await setDoc(doc(db, 'periods', p.id), p);
  }

  console.log("Seeding completed!");
  process.exit(0);
}

seed().catch(err => {
  console.error(err);
  process.exit(1);
});
