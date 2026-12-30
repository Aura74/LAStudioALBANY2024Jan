/* Albany har ingen service worker.

   Den här filen finns kvar av ett enda skäl: den gamla sidan (LA-Studio) registrerade
   en service worker på samma adress. Webbläsare som har den kvar hämtar den här filen
   som en uppdatering. Den tar då bort den gamla sidans sparade filer och avregistrerar
   sig själv. Ingen sida registrerar den längre, och den fångar inga anrop. */

self.addEventListener('install', () => self.skipWaiting());

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      // Bara den gamla sidans egna cachar: andra projekt på samma adress rörs inte
      const keys = await caches.keys();
      await Promise.all(keys.filter((key) => key.startsWith('lastudio-')).map((key) => caches.delete(key)));
      await self.registration.unregister();
    })(),
  );
});
