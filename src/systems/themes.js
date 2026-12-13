const {
    EmbedBuilder,
    ActionRowBuilder,
    ButtonBuilder,
    ButtonStyle,
    StringSelectMenuBuilder,
    AttachmentBuilder
} = require('discord.js');
const { ensureGuildDB, saveDB } = require('../db');

const PROFILE_THEMES = [
    {
        id: 'classic',
        name: 'Klasik Martians',
        shortName: 'KLASİK',
        emoji: '🌌',
        price: 0,
        embedColor: 0x38BDF8,
        tagline: 'Obsidyen uzay & neon mavi',
        bgStops: ['#090d16', '#11182a', '#0a0f1c'],
        pattern: 'dots',
        patternColor: 'rgba(255, 255, 255, 0.035)',
        orb1: null, // uses role accentHex
        orb2: 'rgba(139, 92, 246, 0.24)',
        glassFill: 'rgba(15, 23, 42, 0.58)',
        glassStroke: 'rgba(255, 255, 255, 0.10)',
        cardFill: 'rgba(255, 255, 255, 0.045)',
        cardStroke: 'rgba(255, 255, 255, 0.09)',
        ringStops: [null, '#a855f7'],
        lvStops: [null, '#8b5cf6'],
        barStops: ['#06b6d4', '#6366f1', '#a855f7'],
        barGlow: '#38bdf8',
        xpRightColor: '#38bdf8',
        primaryAccent: '#38bdf8',
        secondaryAccent: '#a855f7',
        statAccents: ['#facc15', null, '#a855f7', '#06b6d4']
    },
    {
        id: 'arctic',
        name: 'Buzul (Arctic)',
        shortName: 'ARCTIC',
        emoji: '❄️',
        price: 250,
        embedColor: 0x38BDF8,
        tagline: 'Buz mavisi kristal parlaklık',
        bgStops: ['#030d19', '#09223a', '#041224'],
        pattern: 'crystal',
        patternColor: 'rgba(125, 211, 252, 0.075)',
        orb1: 'rgba(56, 189, 248, 0.32)',
        orb2: 'rgba(103, 232, 249, 0.22)',
        glassFill: 'rgba(7, 25, 44, 0.62)',
        glassStroke: 'rgba(125, 211, 252, 0.24)',
        cardFill: 'rgba(125, 211, 252, 0.055)',
        cardStroke: 'rgba(125, 211, 252, 0.16)',
        ringStops: ['#e0f2fe', '#0284c7'],
        lvStops: ['#38bdf8', '#0284c7'],
        barStops: ['#bae6fd', '#38bdf8', '#0284c7'],
        barGlow: '#38bdf8',
        xpRightColor: '#7dd3fc',
        primaryAccent: '#7dd3fc',
        secondaryAccent: '#38bdf8',
        statAccents: ['#bae6fd', '#38bdf8', '#67e8f9', '#0ea5e9']
    },
    {
        id: 'emerald',
        name: 'Zümrüt Matrix',
        shortName: 'MATRIX',
        emoji: '🌿',
        price: 350,
        embedColor: 0x10B981,
        tagline: 'Dijital ızgara & neon zümrüt',
        bgStops: ['#020c08', '#062016', '#03110b'],
        pattern: 'grid',
        patternColor: 'rgba(52, 211, 153, 0.075)',
        orb1: 'rgba(16, 185, 129, 0.30)',
        orb2: 'rgba(52, 211, 153, 0.20)',
        glassFill: 'rgba(5, 24, 18, 0.64)',
        glassStroke: 'rgba(52, 211, 153, 0.24)',
        cardFill: 'rgba(52, 211, 153, 0.05)',
        cardStroke: 'rgba(52, 211, 153, 0.16)',
        ringStops: ['#6ee7b7', '#059669'],
        lvStops: ['#34d399', '#059669'],
        barStops: ['#a7f3d0', '#10b981', '#047857'],
        barGlow: '#10b981',
        xpRightColor: '#34d399',
        primaryAccent: '#34d399',
        secondaryAccent: '#10b981',
        statAccents: ['#6ee7b7', '#10b981', '#2dd4bf', '#34d399']
    },
    {
        id: 'crimson',
        name: 'Kızıl Alev',
        shortName: 'CRIMSON',
        emoji: '🔥',
        price: 450,
        communityOnly: true,
        embedColor: 0xF43F5E,
        tagline: 'Koyu karbon & yakut alev',
        bgStops: ['#140407', '#26080f', '#120306'],
        pattern: 'stripes',
        patternColor: 'rgba(251, 113, 133, 0.06)',
        orb1: 'rgba(244, 63, 94, 0.34)',
        orb2: 'rgba(251, 146, 60, 0.22)',
        glassFill: 'rgba(28, 9, 13, 0.64)',
        glassStroke: 'rgba(251, 113, 133, 0.26)',
        cardFill: 'rgba(244, 63, 94, 0.06)',
        cardStroke: 'rgba(251, 113, 133, 0.17)',
        ringStops: ['#fb923c', '#e11d48'],
        lvStops: ['#f43f5e', '#be123c'],
        barStops: ['#fdba74', '#f43f5e', '#be123c'],
        barGlow: '#f43f5e',
        xpRightColor: '#fda4af',
        primaryAccent: '#fb7185',
        secondaryAccent: '#fb923c',
        statAccents: ['#fb923c', '#f43f5e', '#fb7185', '#f97316']
    },
    {
        id: 'cyberpunk',
        name: 'Siberpunk Neon',
        shortName: 'CYBERPUNK',
        emoji: '⚡',
        price: 600,
        communityOnly: true,
        embedColor: 0xEC4899,
        tagline: 'Synthwave mor & neon pembe',
        bgStops: ['#0d041a', '#1d0938', '#08071b'],
        pattern: 'cyber',
        patternColor: 'rgba(236, 72, 153, 0.09)',
        orb1: 'rgba(236, 72, 153, 0.34)',
        orb2: 'rgba(34, 211, 238, 0.28)',
        glassFill: 'rgba(20, 9, 39, 0.62)',
        glassStroke: 'rgba(236, 72, 153, 0.30)',
        cardFill: 'rgba(236, 72, 153, 0.055)',
        cardStroke: 'rgba(34, 211, 238, 0.20)',
        ringStops: ['#22d3ee', '#ec4899'],
        lvStops: ['#ec4899', '#8b5cf6'],
        barStops: ['#22d3ee', '#a855f7', '#ec4899'],
        barGlow: '#ec4899',
        xpRightColor: '#22d3ee',
        primaryAccent: '#ec4899',
        secondaryAccent: '#22d3ee',
        statAccents: ['#22d3ee', '#ec4899', '#c084fc', '#f472b6']
    },
    {
        id: 'gold',
        name: 'Altın Hükümdar',
        shortName: 'GOLD LUX',
        emoji: '👑',
        price: 1000,
        communityOnly: true,
        embedColor: 0xF59E0B,
        tagline: 'Siyah mermer & şampanya altın',
        bgStops: ['#0d0a04', '#1d1607', '#0a0803'],
        pattern: 'luxury',
        patternColor: 'rgba(251, 191, 36, 0.085)',
        orb1: 'rgba(251, 191, 36, 0.30)',
        orb2: 'rgba(245, 158, 11, 0.22)',
        glassFill: 'rgba(22, 17, 8, 0.66)',
        glassStroke: 'rgba(251, 191, 36, 0.36)',
        cardFill: 'rgba(251, 191, 36, 0.055)',
        cardStroke: 'rgba(251, 191, 36, 0.22)',
        ringStops: ['#fef08a', '#d97706'],
        lvStops: ['#fbbf24', '#b45309'],
        barStops: ['#fef08a', '#f59e0b', '#b45309'],
        barGlow: '#f59e0b',
        xpRightColor: '#fde047',
        primaryAccent: '#fbbf24',
        secondaryAccent: '#f59e0b',
        statAccents: ['#fef08a', '#fbbf24', '#f59e0b', '#fcd34d']
    }
];

const THEME_MAP = new Map(PROFILE_THEMES.map(t => [t.id, t]));
const COMMUNITY_ROLE_ID = '1566248945309454376';
const COMMUNITY_MARKET_DISCOUNT = 0.20;
const COMMUNITY_DAILY_BONUS = 0.10;
const COMMUNITY_GAME_WIN_BONUS = 0.15;
const COMMUNITY_GAME_LOSS_INSURANCE = 0.20;
const COMMUNITY_GAME_DAILY_CAP = 100;

function getCommunityRole(guild) {
    if (!guild?.roles?.cache) return null;
    return guild.roles.cache.get(COMMUNITY_ROLE_ID)
        || guild.roles.cache.find(r => (r.name || '').toLowerCase().includes('community'))
        || null;
}

function hasCommunityRole(member, guild) {
    if (!member?.roles?.cache) return false;
    if (member.roles.cache.has(COMMUNITY_ROLE_ID)) return true;
    const found = getCommunityRole(guild);
    if (found && member.roles.cache.has(found.id)) return true;
    return member.roles.cache.some(r => (r.name || '').toLowerCase().includes('community'));
}

function getEffectiveMarketPrice(basePrice, isCommunity) {
    const p = Math.max(0, Number(basePrice) || 0);
    if (p === 0) return 0;
    if (!isCommunity) return p;
    return Math.max(1, Math.round(p * (1 - COMMUNITY_MARKET_DISCOUNT)));
}

function getTrDateKey() {
    return new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Istanbul' }).format(new Date());
}

/**
 * Community mini oyun avantajı: Kazançta +%15 bonus, kayıpta %20 sigorta (günlük toplam maks 100 Papel).
 */
function applyCommunityGamePerk(uData, isCommunity, type, amount) {
    if (!isCommunity || !uData || !amount || amount <= 0) {
        return { extra: 0, remaining: 0, note: '' };
    }
    const today = getTrDateKey();
    if (!uData.communityGameCap || uData.communityGameCap.date !== today) {
        uData.communityGameCap = { date: today, used: 0 };
    }
    const used = Math.max(0, Number(uData.communityGameCap.used) || 0);
    const remainingBefore = Math.max(0, COMMUNITY_GAME_DAILY_CAP - used);
    if (remainingBefore <= 0) {
        return {
            extra: 0,
            remaining: 0,
            note: `\n*(🌐 Community günlük ${COMMUNITY_GAME_DAILY_CAP} Papel mini oyun limitin doldu — yarın yenilenir.)*`
        };
    }

    const rate = type === 'win' ? COMMUNITY_GAME_WIN_BONUS : COMMUNITY_GAME_LOSS_INSURANCE;
    const rawExtra = Math.max(1, Math.round(amount * rate));
    const extra = Math.min(rawExtra, remainingBefore);

    uData.papel = (uData.papel || 0) + extra;
    uData.communityGameCap.used = used + extra;
    const remainingAfter = Math.max(0, COMMUNITY_GAME_DAILY_CAP - uData.communityGameCap.used);

    const note = type === 'win'
        ? `\n🌐 **Community Bonusu (+%15):** +${extra.toLocaleString('tr-TR')} Papel *(Günlük kalan limit: ${remainingAfter}/${COMMUNITY_GAME_DAILY_CAP})*`
        : `\n🛡️ **Community Sigortası (%20):** +${extra.toLocaleString('tr-TR')} Papel iade *(Günlük kalan limit: ${remainingAfter}/${COMMUNITY_GAME_DAILY_CAP})*`;

    return { extra, remaining: remainingAfter, note };
}

function getThemeById(themeId) {
    return THEME_MAP.get(themeId) || PROFILE_THEMES[0];
}

function getUserOwnedThemes(uData) {
    const owned = new Set(['classic']);
    if (uData && Array.isArray(uData.ownedThemes)) {
        for (const id of uData.ownedThemes) {
            if (THEME_MAP.has(id)) owned.add(id);
        }
    }
    return owned;
}

function getUserActiveThemeId(uData) {
    const active = uData?.profileTheme || 'classic';
    const owned = getUserOwnedThemes(uData);
    return owned.has(active) ? active : 'classic';
}

function buildThemeShopView(guild, guildDb, user, renderCatalogFn, member = null) {
    const uData = (guildDb.users && guildDb.users[user.id]) || {};
    const currentPapel = uData.papel || 0;
    const ownedSet = getUserOwnedThemes(uData);
    const activeId = getUserActiveThemeId(uData);
    const activeTheme = getThemeById(activeId);
    const isCommunity = hasCommunityRole(member, guild);
    const communityRole = getCommunityRole(guild);
    const communityMention = communityRole ? `<@&${communityRole.id}>` : '**Community**';

    const listLines = PROFILE_THEMES.map(t => {
        const isActive = t.id === activeId;
        const isOwned = ownedSet.has(t.id);
        const locked = Boolean(t.communityOnly && !isCommunity);
        const effPrice = getEffectiveMarketPrice(t.price, isCommunity);
        const lockPrefix = t.communityOnly ? (locked ? '🔒 ' : '✨ ') : '';
        let statusTag = isCommunity && effPrice < t.price
            ? `~~${t.price.toLocaleString('tr-TR')}~~ **${effPrice.toLocaleString('tr-TR')} papel** 🪙`
            : `**${t.price.toLocaleString('tr-TR')} papel** 🪙`;
        if (isActive) statusTag = '`Aktif` ✅';
        else if (isOwned) statusTag = '`Sahipsin`';
        else if (t.communityOnly) {
            statusTag = locked
                ? `**${t.price.toLocaleString('tr-TR')} papel** 🪙 *(Community Özel)*`
                : `~~${t.price.toLocaleString('tr-TR')}~~ **${effPrice.toLocaleString('tr-TR')} papel** 🪙 *(-%20 Community)*`;
        }
        return `${lockPrefix}${t.emoji} **${t.name}** · ${statusTag}`;
    });

    const embed = new EmbedBuilder()
        .setTitle('Profil kartı temaları')
        .setColor(activeTheme.embedColor)
        .setDescription(
            `${listLines.join('\n')}\n\n` +
            `Bakiyen: **${currentPapel.toLocaleString('tr-TR')} papel** · Aktif tema: **${activeTheme.name}**\n` +
            `${isCommunity ? `✅ ${communityMention} aktif — tüm temalarda **%20 indirim** ve özel temalar açık.` : `🔒 Kızıl Alev, Siberpunk Neon ve Altın Hükümdar temaları ${communityMention} rolüne özeldir.`}`
        )
        .setImage('attachment://profil-tema-katalogu.png');

    const options = PROFILE_THEMES.map(t => {
        const isActive = t.id === activeId;
        const isOwned = ownedSet.has(t.id);
        const locked = Boolean(t.communityOnly && !isCommunity);
        const effPrice = getEffectiveMarketPrice(t.price, isCommunity);
        let description = isCommunity && effPrice < t.price
            ? `${effPrice.toLocaleString('tr-TR')} papel (-%20 Community) · Kalıcı`
            : `${t.price.toLocaleString('tr-TR')} papel · Kalıcı satın al`;
        if (isActive) description = 'Şu an aktif teman';
        else if (locked) description = `Community rolüne özel · ${t.price.toLocaleString('tr-TR')} papel`;
        else if (isOwned) description = 'Sahipsin · Ücretsiz kuşan';
        return {
            label: `${locked ? '🔒 ' : ''}${t.name}`.slice(0, 100),
            description: description.slice(0, 100),
            value: t.id,
            emoji: t.emoji,
            default: isActive
        };
    });

    const components = [
        new ActionRowBuilder().addComponents(
            new StringSelectMenuBuilder()
                .setCustomId('user_select_profile_theme')
                .setPlaceholder('Tema seç (kuşan veya satın al)')
                .addOptions(options)
        ),
        new ActionRowBuilder().addComponents(
            new ButtonBuilder().setCustomId('btn_market_my_profile').setLabel('Profilini aç').setStyle(ButtonStyle.Success)
        )
    ];

    const files = [];
    if (typeof renderCatalogFn === 'function') {
        const buf = renderCatalogFn(PROFILE_THEMES);
        files.push(new AttachmentBuilder(buf, { name: 'profil-tema-katalogu.png' }));
    }

    return {
        content: '',
        embeds: [embed],
        files,
        attachments: [],
        components,
        ephemeral: true
    };
}

function buildThemePurchaseConfirm(guild, guildDb, user, themeId, member = null) {
    const theme = THEME_MAP.get(themeId);
    if (!theme) {
        return { error: '❌ Böyle bir profil teması bulunamadı.' };
    }

    if (theme.communityOnly && !hasCommunityRole(member, guild)) {
        const communityRole = getCommunityRole(guild);
        const communityMention = communityRole ? `<@&${communityRole.id}>` : '**Community**';
        return {
            error: `🔒 **${theme.emoji} ${theme.name}** teması sadece ${communityMention} rolüne sahip üyelere özeldir!\nMarketten **Community** rolünü alarak Kızıl Alev, Siberpunk Neon ve Altın Hükümdar temalarının kilidini açabilirsin.`
        };
    }

    const uData = (guildDb.users && guildDb.users[user.id]) || {};
    const owned = getUserOwnedThemes(uData);
    if (owned.has(theme.id)) {
        return { alreadyOwned: true, theme };
    }

    const isCommunity = hasCommunityRole(member, guild);
    const finalPrice = getEffectiveMarketPrice(theme.price, isCommunity);
    const currentPapel = uData.papel || 0;
    if (currentPapel < finalPrice) {
        return {
            error: `❌ Yetersiz bakiye! **${theme.name}** teması için **${finalPrice.toLocaleString('tr-TR')} papel** gerekiyor. Mevcut bakiyen: **${currentPapel.toLocaleString('tr-TR')} papel** *(+${(finalPrice - currentPapel).toLocaleString('tr-TR')} papel daha lazım)*.`
        };
    }

    const remaining = currentPapel - finalPrice;
    const priceDisplay = isCommunity && finalPrice < theme.price
        ? `~~${theme.price.toLocaleString('tr-TR')}~~ **\`${finalPrice.toLocaleString('tr-TR')} papel\`** *(-%20 Community İndirimi)*`
        : `\`${finalPrice.toLocaleString('tr-TR')} papel\``;
    const embed = new EmbedBuilder()
        .setTitle('🎨 Tema Satın Alma Onayı')
        .setColor(theme.embedColor)
        .setDescription(
            `**${theme.emoji} ${theme.name}** temasını kalıcı olarak satın almak üzeresin.\n` +
            `*${theme.tagline}*\n\n` +
            `• **Fiyat:** ${priceDisplay}\n` +
            `• **Kullanım:** ♾️ **Kalıcı** *(İstediğin zaman temaların arasında ücretsiz geçebilirsin)*\n` +
            `• **Bakiye:** \`${currentPapel.toLocaleString('tr-TR')}\` ➔ **\`${remaining.toLocaleString('tr-TR')} papel\`**`
        );

    const row = new ActionRowBuilder().addComponents(
        new ButtonBuilder()
            .setCustomId(`btn_confirm_buy_theme_${theme.id}`)
            .setLabel(`Onayla ve Al (${finalPrice.toLocaleString('tr-TR')} papel)`)
            .setEmoji('✅')
            .setStyle(ButtonStyle.Success),
        new ButtonBuilder()
            .setCustomId('btn_cancel_buy_theme')
            .setLabel('Vazgeç')
            .setEmoji('❌')
            .setStyle(ButtonStyle.Danger)
    );

    return { payload: { embeds: [embed], components: [row], ephemeral: true } };
}

async function executeThemePurchase(interaction, db, guildId, themeId) {
    ensureGuildDB(db, guildId);
    const theme = THEME_MAP.get(themeId);
    if (!theme) {
        return interaction.update({ content: '❌ Tema bulunamadı.', embeds: [], components: [] }).catch(() => { });
    }

    if (theme.communityOnly && !hasCommunityRole(interaction.member, interaction.guild)) {
        const communityRole = getCommunityRole(interaction.guild);
        const communityMention = communityRole ? `<@&${communityRole.id}>` : '**Community**';
        return interaction.update({
            content: `🔒 **${theme.emoji} ${theme.name}** teması sadece ${communityMention} rolüne özeldir. Önce marketten Community rolünü almalısın.`,
            embeds: [],
            components: []
        }).catch(() => { });
    }

    if (!db[guildId].users[interaction.user.id]) {
        db[guildId].users[interaction.user.id] = { jailCount: 0, minorJailCount: 0, sicilli: false, kufurUyari: 0, spamWarn: 0 };
    }
    const uData = db[guildId].users[interaction.user.id];
    if (uData.papel === undefined) uData.papel = 0;
    if (uData.spentPapel === undefined) uData.spentPapel = 0;
    if (!Array.isArray(uData.ownedThemes)) uData.ownedThemes = ['classic'];
    if (!uData.ownedThemes.includes('classic')) uData.ownedThemes.push('classic');

    if (uData.ownedThemes.includes(theme.id)) {
        uData.profileTheme = theme.id;
        saveDB(db);
        return interaction.update({
            content: `✅ **${theme.emoji} ${theme.name}** zaten sende vardı ve profiline aktif edildi!`,
            embeds: [],
            components: [
                new ActionRowBuilder().addComponents(
                    new ButtonBuilder().setCustomId('btn_market_my_profile').setLabel('Profilini aç').setStyle(ButtonStyle.Success)
                )
            ]
        }).catch(() => { });
    }

    const isCommunity = hasCommunityRole(interaction.member, interaction.guild);
    const finalPrice = getEffectiveMarketPrice(theme.price, isCommunity);

    if (uData.papel < finalPrice) {
        return interaction.update({
            content: `❌ Yetersiz bakiye! **${finalPrice.toLocaleString('tr-TR')} papel** gerekiyor, bakiyen: **${uData.papel.toLocaleString('tr-TR')} papel**.`,
            embeds: [],
            components: []
        }).catch(() => { });
    }

    uData.papel -= finalPrice;
    uData.spentPapel += finalPrice;
    uData.ownedThemes.push(theme.id);
    uData.profileTheme = theme.id;
    saveDB(db);

    const discountNote = isCommunity && finalPrice < theme.price ? ' *(-%20 Community İndirimi)*' : '';
    return interaction.update({
        content: `🎉 **${theme.emoji} ${theme.name}** temasını **${finalPrice.toLocaleString('tr-TR')} papel**${discountNote} karşılığında kalıcı olarak aldın ve profiline otomatik uygulandı!\n💵 Kalan bakiyen: **${uData.papel.toLocaleString('tr-TR')} papel**`,
        embeds: [],
        components: [
            new ActionRowBuilder().addComponents(
                new ButtonBuilder().setCustomId('btn_market_my_profile').setLabel('Yeni Profilini Gör').setEmoji('✨').setStyle(ButtonStyle.Success),
                new ButtonBuilder().setCustomId('btn_open_theme_shop').setLabel('Temalara Dön').setStyle(ButtonStyle.Secondary)
            )
        ]
    }).catch(() => { });
}

module.exports = {
    PROFILE_THEMES,
    COMMUNITY_ROLE_ID,
    COMMUNITY_MARKET_DISCOUNT,
    COMMUNITY_DAILY_BONUS,
    COMMUNITY_GAME_WIN_BONUS,
    COMMUNITY_GAME_LOSS_INSURANCE,
    COMMUNITY_GAME_DAILY_CAP,
    getCommunityRole,
    hasCommunityRole,
    getEffectiveMarketPrice,
    applyCommunityGamePerk,
    getThemeById,
    getUserOwnedThemes,
    getUserActiveThemeId,
    buildThemeShopView,
    buildThemePurchaseConfirm,
    executeThemePurchase
};
