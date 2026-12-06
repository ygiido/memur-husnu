const {
    EmbedBuilder,
    ActionRowBuilder,
    ButtonBuilder,
    ButtonStyle
} = require('discord.js');
const { XP_LEVELS, calculateLevel, formatVoiceDuration } = require('../config');

function buildLeaderboardView(guild, guildDb, type = 'xp', targetUserId = null) {
    const isXP = (type === 'xp');

    if (isXP) {
        const list = Object.entries(guildDb.users || {})
            .filter(([_, u]) => (u.xp || 0) > 0 && !u.xpDisabled)
            .sort((a, b) => (b[1].xp || 0) - (a[1].xp || 0));

        let userRank = null;
        if (targetUserId) {
            const idx = list.findIndex(([uid]) => uid === targetUserId);
            if (idx !== -1) {
                userRank = { pos: idx + 1, data: list[idx][1] };
            }
        }

        const top10 = list.slice(0, 10);
        let desc = `### 🏆 ${guild.name} — XP & Seviye Liderlik Sıralaması\n` +
            `*Ses odalarında ve metin kanallarında en aktif olan ilk 10 üyemiz.*\n\n`;

        if (top10.length === 0) {
            desc += `> ℹ️ *Henüz sunucuda XP kazanmış bir üye bulunmuyor.*\n`;
        } else {
            top10.forEach(([uid, u], index) => {
                const rankNum = index + 1;
                let medal = `\`#${rankNum}\``;
                if (rankNum === 1) medal = '🥇 **#1**';
                else if (rankNum === 2) medal = '🥈 **#2**';
                else if (rankNum === 3) medal = '🥉 **#3**';

                const lvl = calculateLevel(u.xp || 0);
                const title = XP_LEVELS.find(l => l.level === lvl)?.title || 'Gezgin';
                desc += `${medal} <@${uid}> — **${(u.xp || 0).toLocaleString('tr-TR')} XP**\n> 🔰 \`Seviye ${lvl}\` • *${title}*\n\n`;
            });
        }

        if (userRank) {
            const lvl = calculateLevel(userRank.data.xp || 0);
            desc += `━━━━━━━━━━━━━━━━━━━━━━━━━\n` +
                `🎯 **Sizin Sıranız:** **#${userRank.pos.toLocaleString('tr-TR')}** • **${(userRank.data.xp || 0).toLocaleString('tr-TR')} XP** *(Seviye ${lvl})*`;
        }

        const embed = new EmbedBuilder()
            .setColor(0x5865f2)
            .setDescription(desc)
            .setThumbnail(guild.iconURL({ dynamic: true }) || null)
            .setFooter({ text: `${guild.name} • Toplam ${list.length} sıralanan aktif üye`, iconURL: guild.iconURL({ dynamic: true }) || undefined })
            .setTimestamp();

        const row = new ActionRowBuilder().addComponents(
            new ButtonBuilder().setCustomId('lb_show_xp').setLabel('XP Sıralaması').setStyle(ButtonStyle.Primary).setDisabled(true),
            new ButtonBuilder().setCustomId('lb_show_papel').setLabel('Papel Sıralaması').setStyle(ButtonStyle.Secondary),
            new ButtonBuilder().setCustomId('lb_show_voice').setLabel('Ses Sıralaması').setEmoji('🎙️').setStyle(ButtonStyle.Secondary),
            new ButtonBuilder().setCustomId('lb_refresh_xp').setLabel('Yenile').setStyle(ButtonStyle.Secondary)
        );

        return { embeds: [embed], components: [row] };
    } else if (type === 'voice') {
        const list = Object.entries(guildDb.users || {})
            .filter(([_, u]) => (u.voiceSeconds || 0) > 0)
            .sort((a, b) => (b[1].voiceSeconds || 0) - (a[1].voiceSeconds || 0));

        let userRank = null;
        if (targetUserId) {
            const idx = list.findIndex(([uid]) => uid === targetUserId);
            if (idx !== -1) {
                userRank = { pos: idx + 1, data: list[idx][1] };
            }
        }

        const top10 = list.slice(0, 10);
        let desc = `### 🎙️ ${guild.name} — Ses Aktiflik Sıralaması\n` +
            `*Ses kanallarında en fazla vakit geçiren ilk 10 üyemiz.*\n\n`;

        if (top10.length === 0) {
            desc += `> ℹ️ *Henüz kayıtlı ses süresi bulunan bir üye yok.*\n`;
        } else {
            top10.forEach(([uid, u], index) => {
                const rankNum = index + 1;
                let medal = `\`#${rankNum}\``;
                if (rankNum === 1) medal = '🥇 **#1**';
                else if (rankNum === 2) medal = '🥈 **#2**';
                else if (rankNum === 3) medal = '🥉 **#3**';

                desc += `${medal} <@${uid}> — **${formatVoiceDuration(u.voiceSeconds || 0)}** 🎧\n\n`;
            });
        }

        if (userRank) {
            desc += `━━━━━━━━━━━━━━━━━━━━━━━━━\n` +
                `🎯 **Sizin Sıranız:** **#${userRank.pos.toLocaleString('tr-TR')}** • Toplam Ses: **${formatVoiceDuration(userRank.data.voiceSeconds || 0)}** 🎧`;
        }

        const embed = new EmbedBuilder()
            .setColor(0x06b6d4)
            .setDescription(desc)
            .setThumbnail(guild.iconURL({ dynamic: true }) || null)
            .setFooter({ text: `${guild.name} • Toplam ${list.length} ses aktif üye`, iconURL: guild.iconURL({ dynamic: true }) || undefined })
            .setTimestamp();

        const row = new ActionRowBuilder().addComponents(
            new ButtonBuilder().setCustomId('lb_show_xp').setLabel('XP Sıralaması').setStyle(ButtonStyle.Secondary),
            new ButtonBuilder().setCustomId('lb_show_papel').setLabel('Papel Sıralaması').setStyle(ButtonStyle.Secondary),
            new ButtonBuilder().setCustomId('lb_show_voice').setLabel('Ses Sıralaması').setEmoji('🎙️').setStyle(ButtonStyle.Primary).setDisabled(true),
            new ButtonBuilder().setCustomId('lb_refresh_voice').setLabel('Yenile').setStyle(ButtonStyle.Secondary)
        );

        return { embeds: [embed], components: [row] };
    } else {
        const list = Object.entries(guildDb.users || {})
            .filter(([_, u]) => (u.papel || 0) > 0)
            .sort((a, b) => (b[1].papel || 0) - (a[1].papel || 0));

        let userRank = null;
        if (targetUserId) {
            const idx = list.findIndex(([uid]) => uid === targetUserId);
            if (idx !== -1) {
                userRank = { pos: idx + 1, data: list[idx][1] };
            }
        }

        const top10 = list.slice(0, 10);
        let desc = `### 💰 ${guild.name} — Papel Zenginlik Liderlik Sıralaması\n` +
            `*Cüzdanında en yüksek Papel bakiyesi bulunduran en zengin ilk 10 üyemiz.*\n\n`;

        if (top10.length === 0) {
            desc += `> ℹ️ *Henüz sunucuda cüzdanında Papel bulunan bir üye yok.*\n`;
        } else {
            top10.forEach(([uid, u], index) => {
                const rankNum = index + 1;
                let medal = `\`#${rankNum}\``;
                if (rankNum === 1) medal = '🥇 **#1**';
                else if (rankNum === 2) medal = '🥈 **#2**';
                else if (rankNum === 3) medal = '🥉 **#3**';

                const spent = u.spentPapel ? ` *(💸 ${u.spentPapel.toLocaleString('tr-TR')} harcandı)*` : '';
                desc += `${medal} <@${uid}> — **${(u.papel || 0).toLocaleString('tr-TR')} Papel** 💵${spent}\n\n`;
            });
        }

        if (userRank) {
            desc += `━━━━━━━━━━━━━━━━━━━━━━━━━\n` +
                `🎯 **Sizin Sıranız:** **#${userRank.pos.toLocaleString('tr-TR')}** • Bakiye: **${(userRank.data.papel || 0).toLocaleString('tr-TR')} Papel** 💵`;
        }

        const embed = new EmbedBuilder()
            .setColor(0x2ecc71)
            .setDescription(desc)
            .setThumbnail(guild.iconURL({ dynamic: true }) || null)
            .setFooter({ text: `${guild.name} • Toplam ${list.length} Papel sahibi`, iconURL: guild.iconURL({ dynamic: true }) || undefined })
            .setTimestamp();

        const row = new ActionRowBuilder().addComponents(
            new ButtonBuilder().setCustomId('lb_show_xp').setLabel('XP Sıralaması').setStyle(ButtonStyle.Secondary),
            new ButtonBuilder().setCustomId('lb_show_papel').setLabel('Papel Sıralaması').setStyle(ButtonStyle.Success).setDisabled(true),
            new ButtonBuilder().setCustomId('lb_show_voice').setLabel('Ses Sıralaması').setEmoji('🎙️').setStyle(ButtonStyle.Secondary),
            new ButtonBuilder().setCustomId('lb_refresh_papel').setLabel('Yenile').setStyle(ButtonStyle.Secondary)
        );

        return { embeds: [embed], components: [row] };
    }
}

module.exports = { buildLeaderboardView };
