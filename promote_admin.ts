import { initializeApp } from 'firebase/app';
import { getFirestore, collection, query, where, getDocs, updateDoc, doc } from 'firebase/firestore';
import firebaseConfig from './firebase-applet-config.json' assert { type: 'json' };

const app = initializeApp(firebaseConfig);
const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);

async function promote(email: string) {
  console.log(`Đang tìm kiếm tài khoản: ${email}...`);
  const q = query(collection(db, 'users'), where('email', '==', email));
  const snap = await getDocs(q);

  if (snap.empty) {
    console.log("Không tìm thấy tài khoản. Vui lòng đăng ký trên giao diện trước!");
    return;
  }

  const userDoc = snap.docs[0];
  await updateDoc(doc(db, 'users', userDoc.id), {
    status: 'active',
    role: 'admin'
  });

  console.log(`THÀNH CÔNG: Tài khoản ${email} đã được nâng cấp thành Admin và Kích hoạt.`);
  process.exit(0);
}

const targetEmail = process.argv[2] || 'nguyen.haidangday@gmail.com';
promote(targetEmail).catch(err => {
  console.error(err);
  process.exit(1);
});
