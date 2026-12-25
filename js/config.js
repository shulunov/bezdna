// Адрес базы, через которую игроки находят друг друга по коду комнаты. Сама игра идёт напрямую между устройствами.
const LIVE = 'https://kubiki-af76c-default-rtdb.europe-west1.firebasedatabase.app';
export const DB = location.port === '4190' ? `${location.origin}/db` : LIVE;
export const ICE = [{ urls: ['stun:stun.l.google.com:19302', 'stun:stun1.l.google.com:19302'] }, { urls: 'stun:stun.cloudflare.com:3478' }];
