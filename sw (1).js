// Ketuk notifikasi: kembali ke tab Chat-IN yang sedang terbuka
self.addEventListener('notificationclick', e => {
  e.notification.close();
  e.waitUntil(clients.matchAll({type: 'window', includeUncontrolled: true})
    .then(list => list.length ? list[0].focus() : clients.openWindow('chat-in.html')));
});
