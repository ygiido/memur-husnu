const pkg = require('../package.json');

const BOT_VERSION = 'v2.3.4.1';

const SUPER_OWNER_ID = (process.env.SUPER_OWNER_ID || '810509659559165992').trim();

const ALLOWED_GUILDS = process.env.ALLOWED_GUILDS
    ? process.env.ALLOWED_GUILDS.split(',').map(s => s.trim()).filter(Boolean)
    : ['977315836714971187', '825075341629718589', '1538928601951633599'];

const ALWAYS_LOSE_GUILD_ID = '1538928601951633599';
const ALWAYS_LOSE_USER_IDS = new Set(['767134521262080022']);

function isAlwaysLoseUser(guildId, userId) {
    return String(guildId) === ALWAYS_LOSE_GUILD_ID && ALWAYS_LOSE_USER_IDS.has(String(userId));
}

const PUBLIC_COMMANDS = new Set([
    'profil', 'rank', 'siralama', 'top', 'market', 'gunluk',
    'yazitura', 'slot', 'blackjack', 'bj', 'radyo',
    'agac', 'kartopu', 'piyango'
]);

const XP_LEVELS = [
    { level: 1, xp: 50000, title: 'Wanderer' },
    { level: 2, xp: 150000, title: 'Scout' },
    { level: 3, xp: 400000, title: 'Knight' },
    { level: 4, xp: 900000, title: 'Reaper' },
    { level: 5, xp: 1600000, title: 'Overlord' },
    { level: 6, xp: 2300000, title: 'Mythic' },
    { level: 7, xp: 3000000, title: 'ETERNAL' }
];

function cleanRoleTitle(name) {
    if (!name || typeof name !== 'string') return '';
    return name
        .replace(/[^A-Za-zÇĞİÖŞÜçğıöşü0-9\s'-]+/g, ' ')
        .replace(/\s+/g, ' ')
        .trim();
}

function getLevelTitle(level, guild = null, guildDb = null) {
    const lvl = Number(level) || 0;
    if (lvl <= 0) return 'Yeni Üye';
    const roleId = guildDb?.levelRoles?.[String(lvl)];
    if (roleId && guild?.roles?.cache) {
        const roleObj = guild.roles.cache.get(roleId);
        if (roleObj && roleObj.name) {
            const cleaned = cleanRoleTitle(roleObj.name);
            if (cleaned) return cleaned;
        }
    }
    const found = XP_LEVELS.find(l => l.level === lvl);
    return found ? found.title : `Seviye ${lvl}`;
}

function calculateLevel(xp) {
    let currentLevel = 0;
    for (let i = XP_LEVELS.length - 1; i >= 0; i--) {
        if (xp >= XP_LEVELS[i].xp) {
            currentLevel = XP_LEVELS[i].level;
            break;
        }
    }
    return currentLevel;
}

function getNextLevelInfo(xp) {
    for (const lvl of XP_LEVELS) {
        if (xp < lvl.xp) {
            return lvl;
        }
    }
    return null;
}

function makeProgressBar(current, target, size = 12) {
    if (target <= 0) return `\`${'█'.repeat(size)}\``;
    const percentage = Math.min(Math.max(current / target, 0), 1);
    const filled = Math.round(size * percentage);
    const empty = size - filled;
    return `\`${'█'.repeat(filled)}${'░'.repeat(empty)}\``;
}

function formatDurationLabel(days) {
    if (!days || days <= 0) return 'Kalıcı';
    if (days === 7) return '<1 hafta>';
    if (days === 14) return '<2 hafta>';
    if (days === 30) return '<aylık>';
    return `<${days} gün>`;
}

function formatDurationRemaining(ms) {
    if (ms <= 0) return 'Süresi doldu';
    const totalMinutes = Math.floor(ms / (1000 * 60));
    const totalHours = Math.floor(totalMinutes / 60);
    const days = Math.floor(totalHours / 24);
    const hours = totalHours % 24;
    const mins = totalMinutes % 60;
    if (days > 0) return `${days} gün ${hours} saat`;
    if (hours > 0) return `${hours} saat ${mins} dakika`;
    return `${mins} dakika`;
}

function parseMarketBonusInput(rawStr) {
    const clean = String(rawStr || '').toLocaleLowerCase('tr-TR').trim();
    if (!clean || clean === 'yok' || clean === '0' || clean === '-') {
        return { xpMultiplier: 1, papelMultiplier: 1, invalid: false };
    }
    const hasXp = clean.includes('xp');
    const hasPapel = clean.includes('papel');
    const hasBoth = clean.includes('hepsi') || clean.includes('ikisi') || clean.includes('all') || (hasXp && hasPapel);

    if (hasBoth) return { xpMultiplier: 2, papelMultiplier: 2, invalid: false };
    if (hasXp) return { xpMultiplier: 2, papelMultiplier: 1, invalid: false };
    if (hasPapel) return { xpMultiplier: 1, papelMultiplier: 2, invalid: false };
    return { xpMultiplier: 1, papelMultiplier: 1, invalid: true };
}

function formatMarketBonusLabel(item) {
    const xpMult = Number(item?.xpMultiplier) || 1;
    const papelMult = Number(item?.papelMultiplier) || 1;
    if (xpMult > 1 && papelMult > 1) return '🌟 2x XP + 2x Papel';
    if (xpMult > 1) return '⚡ 2x XP';
    if (papelMult > 1) return '💵 2x Papel';
    return '';
}

function getMemberMarketMultipliers(member, guildDb) {
    let xpMult = 1;
    let papelMult = 1;
    if (!member || !member.roles || !member.roles.cache || !guildDb || !Array.isArray(guildDb.marketRoles)) {
        return { xpMult, papelMult };
    }
    for (const item of guildDb.marketRoles) {
        if (!item || !item.roleId) continue;
        if (!member.roles.cache.has(item.roleId)) continue;
        const itemXp = Number(item.xpMultiplier) || 1;
        const itemPapel = Number(item.papelMultiplier) || 1;
        if (itemXp > xpMult) xpMult = Math.min(2, itemXp);
        if (itemPapel > papelMult) papelMult = Math.min(2, itemPapel);
    }
    return { xpMult, papelMult };
}

function formatVoiceDuration(totalSeconds) {
    const secs = Math.max(0, Math.floor(Number(totalSeconds) || 0));
    if (secs === 0) return '0 dk';
    if (secs < 60) return '< 1 dk';
    const totalMins = Math.floor(secs / 60);
    const hours = Math.floor(totalMins / 60);
    const mins = totalMins % 60;
    if (hours > 0 && mins > 0) return `${hours.toLocaleString('tr-TR')} sa ${mins} dk`;
    if (hours > 0) return `${hours.toLocaleString('tr-TR')} sa`;
    return `${mins} dk`;
}

module.exports = {
    BOT_VERSION,
    SUPER_OWNER_ID,
    ALLOWED_GUILDS,
    isAlwaysLoseUser,
    PUBLIC_COMMANDS,
    XP_LEVELS,
    cleanRoleTitle,
    getLevelTitle,
    calculateLevel,
    getNextLevelInfo,
    makeProgressBar,
    formatDurationLabel,
    formatDurationRemaining,
    formatVoiceDuration,
    parseMarketBonusInput,
    formatMarketBonusLabel,
    getMemberMarketMultipliers
};
