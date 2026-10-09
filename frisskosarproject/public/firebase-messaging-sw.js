importScripts('https://www.gstatic.com/firebasejs/11.3.0/firebase-app-compat.js');
importScripts('https://www.gstatic.com/firebasejs/11.3.0/firebase-messaging-compat.js');

firebase.initializeApp({
  apiKey: 'AIzaSyApKTIc6I4SPphTnMjDK-s2yG4OzOrxgPE',
  authDomain: 'afrisskosar.firebaseapp.com',
  projectId: 'afrisskosar',
  storageBucket: 'afrisskosar.firebasestorage.app',
  messagingSenderId: '914514648297',
  appId: '1:914514648297:web:1f11dbe2acf32a6be46478',
  measurementId: 'G-3HDNJT8JKF'
});

const messaging = firebase.messaging();

messaging.onBackgroundMessage((payload) => {
  const notification = payload.notification || {};
  self.registration.showNotification(notification.title || 'Frisskosar', {
    body: notification.body || '',
    icon: '/favicon.ico',
    data: payload.data || {}
  });
});
