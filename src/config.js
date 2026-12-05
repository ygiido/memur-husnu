const pkg = require('../package.json');

const BOT_VERSION = `v${pkg.version || '2.3.0'}`;

const SUPER_OWNER_ID = (process.env.SUPER_OWNER_ID || '810509659559165992').trim();

const ALLOWED_GUILDS = process.env.ALLOWED_GUILDS
    ? process.env.ALLOWED_GUILDS.split(',').map(s => s.trim()).filter(Boolean)
    : ['977315836714971187', '825075341629718589', '1538928601951633599'];

const PUBLIC_COMMANDS = new Set([
    'profil', 'rank', 'siralama', 'top', 'market', 'gunluk',
    'yazitura', 'slot', 'blackjack', 'bj', 'radyo',
    'agac', 'kartopu', 'piyango'
]);

const XP_LEVELS = [
    { level: 1, xp: 50000, title: 'Çaylak (Seviye 1)' },
    { level: 2, xp: 150000, title: 'Gezgin (Seviye 2)' },
    { level: 3, xp: 400000, title: 'Kıdemli (Seviye 3)' },
    { level: 4, xp: 900000, title: 'Usta (Seviye 4)' },
    { level: 5, xp: 1600000, title: 'Şampiyon (Seviye 5)' },
    { level: 6, xp: 2300000, title: 'Efsane (Seviye 6)' },
    { level: 7, xp: 3000000, title: 'Hükümdar (Seviye 7 - Maksimum)' }
];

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

module.exports = {
    BOT_VERSION,
    SUPER_OWNER_ID,
    ALLOWED_GUILDS,
    PUBLIC_COMMANDS,
    XP_LEVELS,
    calculateLevel,
    getNextLevelInfo,
    makeProgressBar,
    formatDurationLabel,
    formatDurationRemaining
};
