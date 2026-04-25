import { initializeApp } from 'firebase/app';
import { getFirestore, collection, doc, setDoc } from 'firebase/firestore';
import firebaseConfig from './firebase-applet-config.json' assert { type: 'json' };

const app = initializeApp(firebaseConfig);
const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);

async function seed() {
  console.log("Seeding Units of Measure...");

  const uoms = [
    { name: 'Tỷ lệ (%)', description: 'Đơn vị tính phần trăm' },
    { name: 'Hồ sơ', description: 'Số lượng hồ sơ' },
    { name: 'Văn bản', description: 'Số lượng văn bản' },
    { name: 'Tỷ đồng', description: 'Đơn vị tiền tệ (tỷ đồng)' },
    { name: 'Lượt', description: 'Số lượt thực hiện' },
    { name: 'Người', description: 'Số lượng người' },
    { name: 'Sản phẩm', description: 'Số lượng sản phẩm' },
  ];

  for (const u of uoms) {
    const id = u.name.toLowerCase().replace(/[^a-z0-9]/g, '_');
    await setDoc(doc(db, 'unit_of_measures', id), u);
  }

  console.log("Seeding UOM completed!");
  process.exit(0);
}

seed().catch(err => {
  console.error(err);
  process.exit(1);
});
