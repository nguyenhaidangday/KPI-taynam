import { initializeApp } from 'firebase/app';
import { getFirestore, collection, doc, setDoc } from 'firebase/firestore';
import firebaseConfig from './firebase-applet-config.json' assert { type: 'json' };

const app = initializeApp(firebaseConfig);
const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);

async function seed() {
  console.log("Seeding more data...");

  const indicators = [
    { id: 'i1', title: 'Thu ngân sách nhà nước', target: '500 tỷ đồng', type: 'Chỉ tiêu số', domain: 'Kinh tế', unitId: 'u3', periodId: 'p1', progress: 85, status: 'in_progress' },
    { id: 'i2', title: 'Giải ngân vốn đầu tư công', target: '1000 tỷ đồng', type: 'Chỉ tiêu số', domain: 'Đầu tư', unitId: 'u2', periodId: 'p1', progress: 40, status: 'in_progress' },
    { id: 'i3', title: 'Cấp giấy chứng nhận đầu tư', target: '20 dự án', type: 'Chỉ tiêu số', domain: 'Đầu tư', unitId: 'u2', periodId: 'p1', progress: 100, status: 'completed' },
  ];

  for (const i of indicators) {
    await setDoc(doc(db, 'indicators', i.id), i);
  }

  const tasks = [
    { id: 't1', title: 'Soạn thảo báo cáo quý I', basis: 'Kế hoạch 123', unitId: 'u1', assigneeId: 'SYSTEM', progress: 100, deadline: new Date('2024-03-31'), periodId: 'p1', status: 'confirmed', confirmationResult: 'Đạt' },
    { id: 't2', title: 'Thẩm định hồ sơ dự án X', basis: 'Văn bản 456', unitId: 'u2', assigneeId: 'SYSTEM', progress: 80, deadline: new Date('2024-04-15'), periodId: 'p1', status: 'in_progress' },
    { id: 't3', title: 'Tổ chức hội nghị đối thoại', basis: 'Chỉ đạo UBND', unitId: 'u1', assigneeId: 'SYSTEM', progress: 100, deadline: new Date('2024-02-28'), periodId: 'p1', status: 'confirmed', confirmationResult: 'Đạt' },
  ];

  for (const t of tasks) {
    await setDoc(doc(db, 'tasks', t.id), t);
  }

  console.log("Seeding completed!");
  process.exit(0);
}

seed().catch(err => {
  console.error(err);
  process.exit(1);
});
