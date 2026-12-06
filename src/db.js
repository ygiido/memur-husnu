const fs = require('fs');
const path = require('path');
const { MongoClient } = require('mongodb');

const dbPath = path.join(__dirname, '..', 'database.json');
if (!fs.existsSync(dbPath)) {
    try { fs.writeFileSync(dbPath, JSON.stringify({})); } catch (e) { }
}

let memoryDB = {};
try {
    memoryDB = JSON.parse(fs.readFileSync(dbPath, 'utf8'));
} catch (e) {
    memoryDB = {};
}

let mongoClient = null;
let metaCol = null;
let guildsCol = null;
let usersCol = null;
let legacyCol = null;
let mongoConnected = false;
let mongoSyncTimeout = null;
let diskSyncTimeout = null;
let isPushingMongo = false;
let pendingMongoPush = false;
let loggerFn = (msg) => console.log(msg);

// Atomik delta senkronizasyon özet haritaları (Sadece değişen dokümanlar MongoDB'ye yazılır)
let lastSyncedMetaJson = '';
const lastSyncedGuildHashes = new Map(); // guildId -> json string (users hariç)
const lastSyncedUserHashes = new Map();  // `${guildId}:${userId}` -> json string

function setLogger(fn) {
    if (typeof fn === 'function') loggerFn = fn;
}

const getDB = () => memoryDB;
const isMongoConnected = () => mongoConnected;

function isGuildKey(key) {
    return /^\d{15,22}$/.test(key);
}

function splitMetaAndGuilds(data) {
    const meta = {};
    const guilds = {};
    for (const [k, v] of Object.entries(data || {})) {
        if (isGuildKey(k) && v && typeof v === 'object') {
            guilds[k] = v;
        } else {
            meta[k] = v;
        }
    }
    return { meta, guilds };
}

function snapshotCurrentState(data) {
    const { meta, guilds } = splitMetaAndGuilds(data);
    lastSyncedMetaJson = JSON.stringify(meta);
    lastSyncedGuildHashes.clear();
    lastSyncedUserHashes.clear();

    for (const [gid, gObj] of Object.entries(guilds)) {
        const { users, ...settings } = gObj;
        lastSyncedGuildHashes.set(gid, JSON.stringify(settings));
        if (users && typeof users === 'object') {
            for (const [uid, uObj] of Object.entries(users)) {
                lastSyncedUserHashes.set(`${gid}:${uid}`, JSON.stringify(uObj));
            }
        }
    }
}

/**
 * Sadece değişen sunucu ayarlarını ve değişen/silinen kullanıcı dokümanlarını
 * atomik bulkWrite ile MongoDB koleksiyonlarına (bot_meta, guilds, users) yazar.
 */
async function pushToMongo(data) {
    if (!mongoConnected || !guildsCol || !usersCol || !metaCol) return;
    if (isPushingMongo) {
        pendingMongoPush = true;
        return;
    }
    isPushingMongo = true;

    try {
        const { meta, guilds } = splitMetaAndGuilds(data);
        const now = new Date();

        // 1. Global Meta (botStatus vb.)
        const metaJson = JSON.stringify(meta);
        if (metaJson !== lastSyncedMetaJson) {
            await metaCol.updateOne(
                { _id: 'global' },
                { $set: { data: meta, updatedAt: now } },
                { upsert: true }
            );
            lastSyncedMetaJson = metaJson;
        }

        // 2. Guild Settings (users alanı hariç) & Users (her kullanıcı ayrı doküman)
        const guildOps = [];
        const userOps = [];
        const currentUserKeys = new Set();

        for (const [gid, gObj] of Object.entries(guilds)) {
            const { users, ...settings } = gObj;
            const settingsJson = JSON.stringify(settings);
            if (lastSyncedGuildHashes.get(gid) !== settingsJson) {
                guildOps.push({
                    updateOne: {
                        filter: { _id: gid },
                        update: { $set: { settings, updatedAt: now } },
                        upsert: true
                    }
                });
                lastSyncedGuildHashes.set(gid, settingsJson);
            }

            if (users && typeof users === 'object') {
                for (const [uid, uObj] of Object.entries(users)) {
                    const key = `${gid}:${uid}`;
                    currentUserKeys.add(key);
                    const uJson = JSON.stringify(uObj);
                    if (lastSyncedUserHashes.get(key) !== uJson) {
                        userOps.push({
                            updateOne: {
                                filter: { _id: key },
                                update: { $set: { guildId: gid, userId: uid, data: uObj, updatedAt: now } },
                                upsert: true
                            }
                        });
                        lastSyncedUserHashes.set(key, uJson);
                    }
                }
            }
        }

        // Silinen kullanıcı dokümanlarını buluttan da temizle
        for (const oldKey of Array.from(lastSyncedUserHashes.keys())) {
            if (!currentUserKeys.has(oldKey)) {
                userOps.push({ deleteOne: { filter: { _id: oldKey } } });
                lastSyncedUserHashes.delete(oldKey);
            }
        }

        const writes = [];
        if (guildOps.length > 0) writes.push(guildsCol.bulkWrite(guildOps, { ordered: false }));
        if (userOps.length > 0) writes.push(usersCol.bulkWrite(userOps, { ordered: false }));
        if (writes.length > 0) await Promise.all(writes);
    } catch (err) {
        loggerFn(`[MONGODB KAYIT HATASI]: ${err.message}`);
    } finally {
        isPushingMongo = false;
        if (pendingMongoPush) {
            pendingMongoPush = false;
            setImmediate(() => pushToMongo(memoryDB));
        }
    }
}

const saveDB = (data) => {
    memoryDB = data;

    // Yerel disk yedeklemesini bloklamadan asenkron ve toplu (debounced) yaz
    if (diskSyncTimeout) clearTimeout(diskSyncTimeout);
    diskSyncTimeout = setTimeout(() => {
        diskSyncTimeout = null;
        fs.promises.writeFile(dbPath, JSON.stringify(memoryDB)).catch(() => { });
    }, 2500);

    // MongoDB atomik delta senkronizasyonu (1.5 sn debounce)
    if (mongoSyncTimeout) clearTimeout(mongoSyncTimeout);
    mongoSyncTimeout = setTimeout(() => {
        mongoSyncTimeout = null;
        pushToMongo(memoryDB);
    }, 1500);
};

async function flushMongoBeforeShutdown() {
    if (diskSyncTimeout) {
        clearTimeout(diskSyncTimeout);
        diskSyncTimeout = null;
    }
    try { fs.writeFileSync(dbPath, JSON.stringify(memoryDB)); } catch (e) { }

    if (mongoSyncTimeout) {
        clearTimeout(mongoSyncTimeout);
        mongoSyncTimeout = null;
    }
    if (mongoConnected) {
        await pushToMongo(memoryDB);
    }
}

async function initMongoDB() {
    const mongoUri = process.env.MONGO_URI ? process.env.MONGO_URI.trim() : '';
    if (!mongoUri) {
        mongoConnected = false;
        loggerFn('⚠️ [MONGODB]: MONGO_URI ortam değişkeni tanımlı değil! Render Environment veya .env dosyasına MONGO_URI ekleyin.');
        return;
    }

    try {
        loggerFn('MongoDB Atlas bağlantısı kuruluyor (Çok Koleksiyonlu Atomik Mimari)...');
        mongoClient = new MongoClient(mongoUri);
        await mongoClient.connect();
        const db = mongoClient.db('memur_husnu');
        metaCol = db.collection('bot_meta');
        guildsCol = db.collection('guilds');
        usersCol = db.collection('users');
        legacyCol = db.collection('bot_data');
        mongoConnected = true;
        loggerFn('✅ [MONGODB]: Atlas bulut veritabanına başarıyla bağlanıldı!');

        // Yeni koleksiyonlarda veri var mı kontrol et
        const guildCount = await guildsCol.countDocuments();

        if (guildCount > 0) {
            const [metaDoc, guildDocs, userDocs] = await Promise.all([
                metaCol.findOne({ _id: 'global' }),
                guildsCol.find({}).toArray(),
                usersCol.find({}).toArray()
            ]);

            const assembled = { ...(metaDoc?.data || {}) };
            for (const gDoc of guildDocs) {
                assembled[gDoc._id] = { ...(gDoc.settings || {}), users: {} };
            }
            for (const uDoc of userDocs) {
                if (!assembled[uDoc.guildId]) assembled[uDoc.guildId] = { users: {} };
                if (!assembled[uDoc.guildId].users) assembled[uDoc.guildId].users = {};
                assembled[uDoc.guildId].users[uDoc.userId] = uDoc.data || {};
            }

            memoryDB = assembled;
            snapshotCurrentState(memoryDB);
            try { fs.writeFileSync(dbPath, JSON.stringify(memoryDB, null, 2)); } catch (e) { }
            loggerFn(`✅ [MONGODB]: ${guildDocs.length} sunucu ve ${userDocs.length} kullanıcı atomik koleksiyonlardan yüklendi.`);
        } else {
            // Otomatik Göç (Legacy bot_data -> yeni bot_meta, guilds, users koleksiyonları)
            const remoteLegacy = await legacyCol.findOne({ _id: 'server_database' });
            if (remoteLegacy && remoteLegacy.data && Object.keys(remoteLegacy.data).length > 0) {
                memoryDB = remoteLegacy.data;
                loggerFn('🔄 [MONGODB GÖÇ]: Eski tek-doküman veritabanı yeni çok-koleksiyonlu yapıya aktarılıyor...');
            } else {
                loggerFn('🔄 [MONGODB]: İlk kurulum — yerel veriler yeni koleksiyonlara aktarılıyor...');
            }
            // Hash'leri boş bırak ki pushToMongo tüm veriyi yeni koleksiyonlara yazsın
            lastSyncedMetaJson = '';
            lastSyncedGuildHashes.clear();
            lastSyncedUserHashes.clear();
            await pushToMongo(memoryDB);
            try { fs.writeFileSync(dbPath, JSON.stringify(memoryDB, null, 2)); } catch (e) { }
            loggerFn('✅ [MONGODB GÖÇ]: Tüm sunucu ve kullanıcı verileri yeni atomik koleksiyonlara başarıyla taşındı!');
        }
    } catch (err) {
        mongoConnected = false;
        loggerFn(`⚠️ [MONGODB BAĞLANTI HATASI]: ${err.message} (15 sn sonra tekrar denenecek)`);
        setTimeout(initMongoDB, 15000);
    }
}

function ensureGuildDB(db, guildId) {
    if (!db[guildId]) db[guildId] = {};
    if (!db[guildId].users) db[guildId].users = {};
    if (!db[guildId].tempRooms) db[guildId].tempRooms = {};
    if (!db[guildId].tickets) db[guildId].tickets = {};
    if (!db[guildId].ticketPanels) db[guildId].ticketPanels = {};
    if (!db[guildId].trackers) db[guildId].trackers = [];
    if (!db[guildId].customKufurler) db[guildId].customKufurler = [];
    if (!Array.isArray(db[guildId].botWhitelist)) db[guildId].botWhitelist = [];
    if (db[guildId].antiBot === undefined) db[guildId].antiBot = true;
    if (db[guildId].antiNuke === undefined) db[guildId].antiNuke = true;
    if (db[guildId].antiRaid === undefined) db[guildId].antiRaid = true;
    if (db[guildId].altYetkiliRol === undefined) db[guildId].altYetkiliRol = null;
    if (db[guildId].ustYetkiliRol === undefined) db[guildId].ustYetkiliRol = null;
    if (!db[guildId].levelRoles) db[guildId].levelRoles = {};
    if (!Array.isArray(db[guildId].marketRoles)) db[guildId].marketRoles = [];
    if (!Array.isArray(db[guildId].tempUserRoles)) db[guildId].tempUserRoles = [];
    if (!db[guildId].giveaways) db[guildId].giveaways = {};
    if (!db[guildId].buttonRoles) db[guildId].buttonRoles = {};
    if (db[guildId].xpEnabled === undefined) db[guildId].xpEnabled = true;
    if (db[guildId].gamesEnabled === undefined) db[guildId].gamesEnabled = true;
    if (db[guildId].otoRol === undefined) db[guildId].otoRol = null;
    if (db[guildId].oneriKanal === undefined) db[guildId].oneriKanal = null;
    if (db[guildId].botKomutKanal === undefined) db[guildId].botKomutKanal = null;
    if (db[guildId].marketShowcaseChannelId === undefined) db[guildId].marketShowcaseChannelId = null;
    if (db[guildId].kickLinkWhitelistKanal === undefined) db[guildId].kickLinkWhitelistKanal = null;
    if (!db[guildId].yilbasiAgac) db[guildId].yilbasiAgac = { level: 1, exp: 0, totalGelistirme: 0 };
    if (!db[guildId].piyango) db[guildId].piyango = { aktif: true, biletFiyati: 100, biletler: {} };
    if (!Array.isArray(db[guildId].etkinlikRolSahipleri)) db[guildId].etkinlikRolSahipleri = [];
    if (db[guildId].doubleXpUntil === undefined) db[guildId].doubleXpUntil = 0;
    if (db[guildId].kickKanal && !db[guildId].duyuruKanal) {
        db[guildId].duyuruKanal = db[guildId].kickKanal;
        delete db[guildId].kickKanal;
    }
    if (db[guildId].kickBot) {
        delete db[guildId].kickBot;
    }
}

module.exports = {
    setLogger,
    getDB,
    saveDB,
    initMongoDB,
    pushToMongo,
    flushMongoBeforeShutdown,
    isMongoConnected,
    ensureGuildDB
};
